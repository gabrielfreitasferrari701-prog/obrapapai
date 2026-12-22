// Manda os avisos do dia no WhatsApp pelo robô CallMeBot. Telefone e chave ficam só no armazém privado.
import { avisoDoDia } from '../public/js/nucleo.js';

const AJUSTE = 'whats.json';
const PRESO = 10 * 60_000; // envio que começou e não terminou pode ser refeito depois disso

export class ErroWhats extends Error {}

export function lerContato({ telefone, chave }) {
  let fone = String(telefone ?? '').replace(/\D/g, '');
  if (fone.length === 10 || fone.length === 11) fone = '55' + fone;
  if (!/^\d{12,15}$/.test(fone)) throw new ErroWhats('Confira o telefone. Digite com o DDD.');
  const c = String(chave ?? '').trim();
  if (!/^[A-Za-z0-9]{4,40}$/.test(c)) throw new ErroWhats('Confira a chave que o robô mandou.');
  return { telefone: fone, chave: c };
}

export function criarWhats({ armazem, buscar = fetch, agora = () => new Date() }) {
  const hoje = () => agora().toLocaleDateString('en-CA', { timeZone: 'America/Cuiaba' });
  const marca = dia => `whats/${dia}.json`;
  const lerJson = async caminho => {
    const r = await armazem.ler(caminho);
    return r ? { valor: JSON.parse(r.texto), etag: r.etag } : { valor: null, etag: null };
  };
  const contato = async () => {
    const { valor } = await lerJson(AJUSTE);
    return valor?.telefone ? valor : null;
  };

  async function enviar({ telefone, chave }, texto) {
    const q = new URLSearchParams({ phone: '+' + telefone, text: texto, apikey: chave });
    let r, corpo;
    try {
      r = await buscar('https://api.callmebot.com/whatsapp.php?' + q, { signal: AbortSignal.timeout(20000) });
      corpo = await r.text();
    } catch {
      // O erro original pode trazer o endereço com a chave, então ele não vai para o registro.
      console.error('WhatsApp: o robô não respondeu.');
      throw new ErroWhats('O robô do WhatsApp não respondeu. Tente de novo daqui a pouco.');
    }
    // O robô responde "invalid" com código de sucesso quando a chave está errada.
    if (r.status !== 200 || /invalid|not activated|not allowed|error/i.test(corpo)) {
      console.error(`WhatsApp: o robô recusou o envio (código ${r.status}).`);
      throw new ErroWhats('O robô não aceitou. Confira o telefone e a chave.');
    }
  }

  return {
    async situacao() {
      const c = await contato();
      if (!c) return { ligado: false };
      const dia = hoje();
      const { valor } = await lerJson(marca(dia));
      return { ligado: true, final: c.telefone.slice(-4), falhouHoje: valor?.situacao === 'falhou' };
    },

    // Só guarda depois que o teste foi aceito pelo robô.
    async ligar(dados) {
      const c = lerContato(dados);
      await enviar(c, 'Gastos da Obra: avisos ligados. Você vai receber as contas e os avisos um dia antes e no dia.');
      await armazem.gravarSempre(AJUSTE, JSON.stringify(c), 'application/json');
    },

    async testar() {
      const c = await contato();
      if (!c) throw new ErroWhats('O WhatsApp ainda não foi ligado.');
      await enviar(c, 'Gastos da Obra: teste. Os avisos estão funcionando.');
    },

    desligar: () => armazem.gravarSempre(AJUSTE, '{}', 'application/json'),

    // Pode ser chamado várias vezes no dia: manda uma vez só, e tenta de novo se falhou.
    async mandarDoDia(estado) {
      const c = await contato();
      if (!c) return 'desligado';
      const dia = hoje(), texto = avisoDoDia(estado, dia);
      if (!texto) return 'nada para avisar';
      const { valor, etag } = await lerJson(marca(dia));
      if (valor?.situacao === 'enviado') return 'já enviado';
      if (valor?.situacao === 'enviando' && agora() - new Date(valor.em) < PRESO) return 'já enviando';
      const registro = situacao => JSON.stringify({ situacao, em: agora().toISOString() });
      if (!await armazem.gravarSeIgual(marca(dia), registro('enviando'), etag)) return 'já enviando';
      try {
        await enviar(c, texto);
      } catch (e) {
        await armazem.gravarSempre(marca(dia), registro('falhou'), 'application/json');
        throw e;
      }
      await armazem.gravarSempre(marca(dia), registro('enviado'), 'application/json');
      return 'enviado';
    },
  };
}
