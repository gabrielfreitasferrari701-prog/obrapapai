// Atende o site: confere o código de acesso, lê e grava. O armazém vem de fora para poder testar sem a nuvem.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { aplicar, completar, estadoVazio, dataIso, abasPlanilha, csvGoogle } from '../public/js/nucleo.js';
import { exemplo } from '../public/js/exemplo.js';
import { criarWhats, ErroWhats } from './whats.js';
import { criarPush, ErroPush } from './push.js';
import { ErroNota } from './nota.js';

const ARQUIVO = 'dados.json';
const FOTO_MAX = 2_000_000, NOTA_MAX = 4_000_000;
const ID_FOTO = /^[a-z0-9-]{6,40}$/;

const responder = (corpo, status = 200) =>
  Response.json(corpo, { status, headers: { 'Cache-Control': 'private, no-store' } });
const erro = (mensagem, status) => responder({ erro: mensagem }, status);

function confere(recebido, certo) {
  if (!certo) return false;
  const h = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(recebido || ''), h(certo));
}

export function criarServico({ armazem, codigo, segredo, google = '', whats = criarWhats({ armazem }), push = criarPush({ armazem }), leitor = null }) {
  const protegido = fn => async req => {
    if (!confere(req.headers.get('x-codigo'), codigo)) return erro('Código de acesso inválido.', 401);
    try {
      return await fn(req);
    } catch (e) {
      console.error(e);
      return erro('O servidor não respondeu direito. Tente de novo.', 503);
    }
  };

  async function ler() {
    const r = await armazem.ler(ARQUIVO);
    return r ? { estado: completar(JSON.parse(r.texto)), etag: r.etag } : { estado: estadoVazio(), etag: null };
  }

  // Chave só de leitura, tirada do código de acesso: quem vê a planilha não consegue lançar nem apagar.
  const chaveLeitura = codigo ? createHmac('sha256', codigo).update('planilha').digest('hex').slice(0, 40) : '';
  async function mandarFoto(id, cabecalhos) {
    const foto = ID_FOTO.test(id) && await armazem.lerArquivo(`fotos/${id}.jpg`);
    if (!foto) return erro('Foto não encontrada.', 404);
    return new Response(foto, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable', ...cabecalhos } });
  }

  async function receberFoto(req, maximo) {
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > maximo) return { problema: 'Foto grande demais.' };
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return { problema: 'O arquivo não é uma foto.' };
    return { bytes };
  }

  return {
    // O Google não manda cabeçalho, então aqui a chave de leitura vai no endereço.
    async planilha(req) {
      const u = new URL(req.url), q = u.searchParams, demo = q.get('chave') === 'exemplo';
      try {
        if (!q.has('chave')) {
          if (!confere(req.headers.get('x-codigo'), codigo)) return erro('Código de acesso inválido.', 401);
          return responder({ google, ligacao: `${u.origin}/api/planilha?chave=${chaveLeitura}` });
        }
        if (!demo && !confere(q.get('chave'), chaveLeitura)) return erro('Ligação inválida.', 401);
        if (q.has('foto')) return demo ? erro('Foto não encontrada.', 404) : await mandarFoto(q.get('foto'));
        // Cópia inteira, para o Google guardar fora do Vercel uma vez por semana.
        if (q.get('aba') === 'copia' && !demo) return responder((await ler()).estado);
        const aba = abasPlanilha(demo ? exemplo() : (await ler()).estado).find(a => a.id === q.get('aba'));
        if (!aba) return erro('Aba não encontrada.', 404);
        const enderecoFoto = id => `${u.origin}/api/planilha?chave=${encodeURIComponent(q.get('chave'))}&foto=${id}`;
        return new Response(csvGoogle(aba, enderecoFoto), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'private, no-store' } });
      } catch (e) {
        console.error(e);
        return erro('O servidor não respondeu direito. Tente de novo.', 503);
      }
    },

    lerDados: protegido(async () => responder((await ler()).estado)),

    alterar: protegido(async req => {
      const op = await req.json().catch(() => null);
      // Se outro aparelho gravar no meio, lê de novo e reaplica em cima do que ele gravou.
      for (let tentativa = 0; tentativa < 5; tentativa++) {
        const { estado, etag } = await ler();
        let novo;
        try { novo = aplicar(estado, op); } catch (e) { return erro(e.message, 400); }
        const hoje = dataIso();
        if (etag && estado.copia !== hoje) await armazem.gravarSempre(`copias/${hoje}.json`, JSON.stringify(estado), 'application/json');
        novo = { ...novo, copia: hoje };
        if (await armazem.gravarSeIgual(ARQUIVO, JSON.stringify(novo), etag)) return responder(novo);
      }
      return erro('Muita gente gravando ao mesmo tempo. Tente de novo.', 503);
    }),

    lerFoto: protegido(async req => mandarFoto(new URL(req.url).searchParams.get('id') || '', { Vary: 'x-codigo' })),

    gravarFoto: protegido(async req => {
      const id = new URL(req.url).searchParams.get('id') || '';
      if (!ID_FOTO.test(id)) return erro('Foto inválida.', 400);
      const { bytes, problema } = await receberFoto(req, FOTO_MAX);
      if (problema) return erro(problema, 400);
      await armazem.gravarSempre(`fotos/${id}.jpg`, bytes, 'image/jpeg');
      return responder({ ok: true });
    }),

    // Só lê e devolve o que achou. Quem confere e salva é a pessoa.
    lerNota: protegido(async req => {
      const { bytes, problema } = await receberFoto(req, NOTA_MAX);
      if (problema) return erro(problema, 400);
      try {
        return responder(await leitor.ler(bytes));
      } catch (e) {
        if (e instanceof ErroNota) return erro(e.message, 422);
        throw e;
      }
    }),

    verWhats: protegido(async () => responder(await whats.situacao())),

    mudarWhats: protegido(async req => {
      const { acao, ...dados } = await req.json().catch(() => ({}));
      if (!['ligar', 'testar', 'desligar'].includes(acao)) return erro('Pedido inválido.', 400);
      try {
        await whats[acao](dados);
      } catch (e) {
        if (e instanceof ErroWhats) return erro(e.message, 400);
        throw e;
      }
      return responder(await whats.situacao());
    }),

    mudarPush: protegido(async req => {
      const { acao, ...dados } = await req.json().catch(() => ({}));
      if (!['ver', 'ligar', 'testar', 'desligar'].includes(acao)) return erro('Pedido inválido.', 400);
      try {
        if (acao !== 'ver') await push[acao](dados);
      } catch (e) {
        if (e instanceof ErroPush) return erro(e.message, 400);
        throw e;
      }
      return responder(await push.situacao(dados.endpoint));
    }),

    async avisarDoDia(req) {
      if (!confere(req.headers.get('authorization'), segredo && `Bearer ${segredo}`)) return erro('Não autorizado.', 401);
      try {
        const { estado } = await ler();
        // Um caminho que falha não pode segurar o outro.
        const [w, p] = await Promise.allSettled([whats.mandarDoDia(estado), push.mandarDoDia(estado)]);
        const dizer = r => (r.status === 'fulfilled' ? r.value : 'falhou');
        console.log('Avisos do dia: WhatsApp', dizer(w), '| celulares', dizer(p));
        for (const { reason: e } of [w, p]) if (e && !(e instanceof ErroWhats)) console.error(e.message);
        if (w.reason || p.reason) return erro('Não consegui mandar todos os avisos.', 502);
        return responder({ resultado: w.value, celulares: p.value });
      } catch (e) {
        console.error(e);
        return erro('Não consegui mandar os avisos.', 502);
      }
    },
  };
}
