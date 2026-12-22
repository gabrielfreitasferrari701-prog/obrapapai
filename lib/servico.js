// Atende o site: confere o código de acesso, lê e grava. O armazém vem de fora para poder testar sem a nuvem.
import { createHash, timingSafeEqual } from 'node:crypto';
import { aplicar, completar, estadoVazio, dataIso } from '../public/js/nucleo.js';

const ARQUIVO = 'dados.json';
const FOTO_MAX = 2_000_000;
const ID_FOTO = /^[a-z0-9-]{6,40}$/;

const responder = (corpo, status = 200) =>
  Response.json(corpo, { status, headers: { 'Cache-Control': 'private, no-store' } });
const erro = (mensagem, status) => responder({ erro: mensagem }, status);

function autorizado(req, codigo) {
  if (!codigo) return false;
  const h = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(req.headers.get('x-codigo') || ''), h(codigo));
}

export function criarServico({ armazem, codigo }) {
  const protegido = fn => async req => {
    if (!autorizado(req, codigo)) return erro('Código de acesso inválido.', 401);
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

  return {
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

    lerFoto: protegido(async req => {
      const id = new URL(req.url).searchParams.get('id') || '';
      const foto = ID_FOTO.test(id) && await armazem.lerArquivo(`fotos/${id}.jpg`);
      if (!foto) return erro('Foto não encontrada.', 404);
      return new Response(foto, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
    }),

    gravarFoto: protegido(async req => {
      const id = new URL(req.url).searchParams.get('id') || '';
      if (!ID_FOTO.test(id)) return erro('Foto inválida.', 400);
      const bytes = Buffer.from(await req.arrayBuffer());
      if (bytes.length > FOTO_MAX) return erro('Foto grande demais.', 400);
      if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return erro('O arquivo não é uma foto.', 400);
      await armazem.gravarSempre(`fotos/${id}.jpg`, bytes, 'image/jpeg');
      return responder({ ok: true });
    }),
  };
}
