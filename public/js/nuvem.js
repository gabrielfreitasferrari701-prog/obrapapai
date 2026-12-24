// Conversa com o servidor. O que não consegue enviar fica guardado no celular e vai quando a internet voltar.
import { aplicar, completar, estadoVazio } from './nucleo.js';

const CHAVE = 'obra.codigo', DADOS = 'obra.dados', FILA = 'obra.fila', HORA = 'obra.hora';
const lerLocal = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };

export function criarNuvem({ demo = null, avisar }) {
  let base = completar(demo || lerLocal(DADOS, estadoVazio()));
  let fila = demo ? [] : lerLocal(FILA, []);
  let enviando = false, semRede = false, gravados = 0;
  const fotosDemo = new Map(), fotosAbertas = new Map();

  const codigo = () => localStorage.getItem(CHAVE) || '';
  const chamar = (url, opcoes = {}) =>
    fetch(url, { ...opcoes, headers: { ...opcoes.headers, 'x-codigo': codigo() }, signal: AbortSignal.timeout(25000) });

  function estado() {
    return fila.reduce((e, item) => {
      if (!item.op) return e;
      try { return aplicar(e, item.op); } catch { return e; }
    }, base);
  }

  function guardar() {
    if (demo) return;
    localStorage.setItem(FILA, JSON.stringify(fila));
    localStorage.setItem(DADOS, JSON.stringify(base));
  }

  async function enviar() {
    if (demo || enviando || !codigo()) return;
    enviando = true;
    try {
      while (fila.length) {
        const item = fila[0];
        const r = item.op
          ? await chamar('/api/dados', { method: 'POST', body: JSON.stringify(item.op) })
          : await chamar('/api/foto?id=' + item.foto, { method: 'POST', body: await (await fetch(item.dados)).blob() });
        if (r.status === 401) return avisar('codigo');
        if (r.status >= 500 || r.status === 429) throw new Error('servidor');
        const corpo = await r.json().catch(() => null);
        // Resposta que não veio do nosso servidor: guarda e tenta de novo. Só foto grande demais não tem jeito.
        if (!corpo && r.status !== 413) throw new Error('servidor');
        fila.shift();
        gravados++;
        if (r.ok && item.op) base = completar(corpo);
        guardar();
        semRede = false;
        if (!r.ok) avisar('recusado', corpo?.erro || 'A foto era grande demais e não foi guardada. Tire outra.');
        avisar('mudou');
      }
    } catch {
      semRede = true;
      avisar('mudou');
    } finally {
      enviando = false;
    }
  }

  function enfileirar(...itens) {
    if (demo) {
      for (const i of itens) i.op ? (base = aplicar(base, i.op)) : fotosDemo.set(i.foto, i.dados);
      return;
    }
    const antes = fila;
    fila = [...fila, ...itens];
    try { guardar(); } catch {
      fila = antes;
      throw new Error('O celular está sem espaço para guardar. Conecte na internet e tente de novo.');
    }
    enviar();
  }

  return {
    estado, enviar, codigo,
    situacao: () => ({ pendentes: fila.filter(i => i.op).length, semRede, hora: Number(localStorage.getItem(HORA)) || 0 }),
    definirCodigo: c => localStorage.setItem(CHAVE, c),
    alterar(op, foto) {
      // Leva junto como o item estava, para o servidor não passar por cima do que outro celular mudou.
      const [onde, acao] = op.tipo.split('.');
      if (acao === 'salvar' && !op.antes) op = { ...op, antes: estado()[onde + 's'].find(x => x.id === op[onde].id) };
      aplicar(estado(), op); // recusa na hora o que o servidor recusaria
      enfileirar(...(foto ? [{ foto: foto.id, dados: foto.dados }] : []), { op });
    },
    async atualizar() {
      if (demo) return;
      if (fila.length) await enviar();
      try {
        // Mesmo com lançamento esperando na fila, busca o que os outros aparelhos lançaram: a fila entra por cima.
        const antesDe = gravados;
        const r = await chamar('/api/dados');
        if (r.status === 401) return avisar('codigo');
        if (!r.ok) throw new Error('servidor');
        const novo = await r.json();
        const antes = JSON.stringify(base), estavaSemRede = semRede;
        // Se algo foi gravado durante a busca, esta resposta já está velha.
        if (gravados === antesDe) base = completar(novo);
        semRede = false;
        localStorage.setItem(HORA, Date.now());
        guardar();
        // Sem novidade não redesenha: a pessoa pode estar com uma lista ou pergunta aberta.
        if (JSON.stringify(base) === antes && !estavaSemRede) return;
      } catch {
        if (semRede) return;
        semRede = true;
      }
      avisar('mudou');
    },
    // Ligar os avisos precisa de resposta na hora, então não entra na fila. Quais: whats ou push.
    async ajuste(qual, pedido) {
      let r, corpo;
      try {
        r = await chamar('/api/' + qual, pedido && { method: 'POST', body: JSON.stringify(pedido) });
        corpo = await r.json();
      } catch { throw new Error('Não consegui falar com o servidor. Confira a internet.'); }
      if (!r.ok) throw new Error(corpo.erro);
      return corpo;
    },
    // Manda a foto da nota para ser lida. Nada é gravado: devolve o que preencher.
    async lerNota(dados) {
      if (demo) throw new Error('No exemplo a leitura da nota não funciona. Preencha à mão.');
      let r, corpo;
      try {
        r = await fetch('/api/nota', { method: 'POST', body: await (await fetch(dados)).blob(), headers: { 'x-codigo': codigo() }, signal: AbortSignal.timeout(70000) });
        corpo = await r.json();
      } catch { throw new Error(navigator.onLine ? 'A leitura demorou demais. Preencha à mão.' : 'Sem internet para ler a nota. Preencha à mão.'); }
      if (!r.ok) throw new Error(corpo.erro);
      return corpo;
    },
    async foto(id) {
      const local = demo ? fotosDemo.get(id) : fila.find(i => i.foto === id)?.dados;
      if (local) return local;
      // A mesma página do caderno serve a vários gastos: baixa uma vez só.
      if (!fotosAbertas.has(id)) {
        const r = await chamar('/api/foto?id=' + id);
        if (!r.ok) throw new Error('Foto não encontrada.');
        fotosAbertas.set(id, URL.createObjectURL(await r.blob()));
      }
      return fotosAbertas.get(id);
    },
  };
}
