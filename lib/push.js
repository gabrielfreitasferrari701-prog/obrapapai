// Manda os avisos do dia como notificação no celular, direto do site, sem serviço pago no meio.
import { generateVAPIDKeys, sendNotification } from 'web-push';
import { avisoDoDia } from '../public/js/nucleo.js';

const APARELHOS = 'push.json', CHAVES = 'push-chaves.json', MAXIMO = 20;
// Só os serviços de notificação dos navegadores: o endereço vem do celular e não pode apontar para outro lugar.
const SERVICOS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

export class ErroPush extends Error {}

function lerAparelho({ endpoint, keys }) {
  let u;
  try { u = new URL(endpoint); } catch { /* cai no erro abaixo */ }
  const texto = (v, max) => typeof v === 'string' && v.length <= max && /^[\w-]+=*$/.test(v);
  if (u?.protocol !== 'https:' || u.port || !SERVICOS.test(u.hostname) || endpoint.length > 1000 || !texto(keys?.p256dh, 200) || !texto(keys?.auth, 100)) {
    throw new ErroPush('Este navegador não mandou um endereço de aviso válido.');
  }
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

export function criarPush({ armazem, enviar = sendNotification, agora = () => new Date() }) {
  const hoje = () => agora().toLocaleDateString('en-CA', { timeZone: 'America/Cuiaba' });
  const lerJson = async caminho => {
    const r = await armazem.ler(caminho);
    return r ? { valor: JSON.parse(r.texto), etag: r.etag } : { valor: null, etag: null };
  };

  // As chaves nascem no primeiro uso e ficam só no armazém privado.
  async function chaves() {
    const { valor } = await lerJson(CHAVES);
    if (valor) return valor;
    const novas = generateVAPIDKeys();
    return await armazem.gravarSeIgual(CHAVES, JSON.stringify(novas), null) ? novas : (await lerJson(CHAVES)).valor;
  }

  async function mudar(fn) {
    for (let i = 0; i < 5; i++) {
      const { valor, etag } = await lerJson(APARELHOS), lista = fn(valor || []);
      if (!lista || await armazem.gravarSeIgual(APARELHOS, JSON.stringify(lista), etag)) return;
    }
    throw new ErroPush('Muita gente gravando ao mesmo tempo. Tente de novo.');
  }

  const mandar = async (aparelho, mensagem) => enviar({ endpoint: aparelho.endpoint, keys: aparelho.keys }, JSON.stringify(mensagem),
    { vapidDetails: { subject: 'https://obrapapai.vercel.app', ...await chaves() }, TTL: 12 * 3600, urgency: 'high', timeout: 15000 });
  // O navegador responde assim quando a pessoa desligou os avisos ou tirou o aplicativo.
  const sumiu = e => e?.statusCode === 404 || e?.statusCode === 410;
  const tirar = endpoint => mudar(l => (l.some(a => a.endpoint === endpoint) ? l.filter(a => a.endpoint !== endpoint) : null));

  // Teste mandado de fora, para todos os celulares ligados.
  async function testarTodos() {
    const lista = (await lerJson(APARELHOS)).valor || [];
    if (!lista.length) throw new ErroPush('Nenhum celular ligou os avisos ainda.');
    const mensagem = { titulo: 'Teste', texto: 'Os avisos da obra estão funcionando.', id: `teste-${agora().getTime()}` };
    const respostas = await Promise.allSettled(lista.map(a => mandar(a, mensagem)));
    const falhas = respostas.filter(r => r.status === 'rejected');
    for (const { reason: e } of falhas) console.error(`Notificação: teste recusado (código ${e?.statusCode ?? 'sem resposta'}).`);
    if (falhas.length) throw new ErroPush(`${falhas.length} de ${lista.length} celulares não receberam o teste.`);
  }

  async function testar({ endpoint, todos }) {
    if (todos === true) return testarTodos();
    const a = (await lerJson(APARELHOS)).valor?.find(x => x.endpoint === endpoint);
    if (!a) throw new ErroPush('Os avisos não estão ligados neste celular.');
    try {
      await mandar(a, { titulo: 'Avisos ligados', texto: 'As contas e os avisos vão chegar assim, um dia antes e no dia.', id: `teste-${agora().getTime()}` });
    } catch (e) {
      console.error(`Notificação: teste recusado (código ${e?.statusCode ?? 'sem resposta'}).`);
      if (sumiu(e)) await tirar(endpoint);
      throw new ErroPush('Não consegui mandar o teste. Tente de novo daqui a pouco.');
    }
  }

  return {
    async situacao(endpoint) {
      const lista = (await lerJson(APARELHOS)).valor || [];
      const nome = a => (/apple/.test(a.endpoint) ? 'iPhone' : /google/.test(a.endpoint) ? 'Android ou Chrome' : 'Outro');
      return { chave: (await chaves()).publicKey, ligado: lista.some(a => a.endpoint === endpoint), aparelhos: lista.map(a => ({ tipo: nome(a), ultimo: a.ultimo || '' })) };
    },

    async ligar(dados) {
      const a = lerAparelho(dados);
      await mudar(l => [...l.filter(x => x.endpoint !== a.endpoint), a].slice(-MAXIMO));
      await testar(a);
    },
    testar,
    desligar: ({ endpoint }) => tirar(endpoint),

    // Pode ser chamado várias vezes no dia: cada celular recebe uma vez, e quem falhou é tentado de novo.
    async mandarDoDia(estado) {
      const { valor } = await lerJson(APARELHOS), dia = hoje();
      if (!valor?.length) return 'nenhum celular ligado';
      const texto = avisoDoDia(estado, dia).replace(/^\*(.*)\*$/gm, '$1').slice(0, 1000);
      if (!texto) return 'nada para avisar';
      const faltam = valor.filter(a => a.ultimo !== dia);
      const respostas = await Promise.allSettled(faltam.map(a => mandar(a, { titulo: 'Avisos da obra', texto, id: dia })));
      const quais = passou => new Set(faltam.filter((_, i) => passou(respostas[i])).map(a => a.endpoint));
      const foram = quais(r => r.status === 'fulfilled'), sairam = quais(r => sumiu(r.reason));
      if (foram.size || sairam.size) await mudar(l => l.filter(a => !sairam.has(a.endpoint)).map(a => (foram.has(a.endpoint) ? { ...a, ultimo: dia } : a)));
      const falhas = faltam.length - foram.size - sairam.size;
      if (falhas) throw new ErroPush(`${falhas} de ${faltam.length} celulares não receberam.`);
      return `${foram.size} enviados`;
    },
  };
}
