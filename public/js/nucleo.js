// Regras do sistema, sem tela nem rede. O site e o servidor usam este mesmo arquivo.

export const CATEGORIAS = [
  ['material', 'Material'],
  ['mao', 'Mão de obra'],
  ['ferramenta', 'Ferramenta e aluguel'],
  ['frete', 'Frete e entulho'],
  ['combustivel', 'Combustível'],
  ['comida', 'Comida'],
  ['taxa', 'Taxa e documento'],
  ['outro', 'Outros'],
];

export const ETAPAS = [
  ['fundacao', 'Terreno e fundação'],
  ['estrutura', 'Paredes e laje'],
  ['telhado', 'Telhado'],
  ['hidraulica', 'Encanamento'],
  ['eletrica', 'Elétrica'],
  ['reboco', 'Reboco e piso'],
  ['esquadria', 'Portas e janelas'],
  ['pintura', 'Pintura'],
  ['externa', 'Muro e área de fora'],
];

const nomeEm = (lista, id, padrao) => lista.find(([k]) => k === id)?.[1] ?? padrao;
export const nomeCategoria = id => nomeEm(CATEGORIAS, id, 'Outros');
export const nomeEtapa = id => nomeEm(ETAPAS, id, 'Sem etapa');

export const estadoVazio = () => ({ v: 1, obras: [], gastos: [] });

// "1.234,56" -> 123456 centavos. Devolve null quando o texto não é um valor claro.
export function lerValor(texto) {
  const t = String(texto ?? '').replace(/R\$|\s/g, '');
  let m = t.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{0,2}))?$/);
  if (!m) m = t.match(/^(\d+)\.(\d{1,2})$/);
  if (!m) return null;
  const centavos = Number(m[1].replace(/\./g, '')) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return centavos <= VALOR_MAXIMO ? centavos : null;
}
const VALOR_MAXIMO = 10_000_000_000; // R$ 100 milhões

export const dinheiro = c => (Number(c || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const paraCampo = c => (c ? (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: c % 100 ? 2 : 0 }) : '');
export function dinheiroCurto(c) {
  const r = c / 100;
  if (r >= 1e6) return (r / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (r >= 1e3) return (r / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return Math.round(r).toLocaleString('pt-BR');
}

export const dataIso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function somarDias(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  return dataIso(new Date(a, m - 1, d + n, 12));
}
export const dataBr = iso => String(iso || '').split('-').reverse().join('/');

/* ---------- Alterações ---------- */

const ID = /^[a-z0-9-]{6,40}$/;
const dataValida = s => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1, d));
  return a >= 2000 && a <= 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d;
};
const texto = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const exigir = (ok, msg) => { if (!ok) throw new Error(msg); };

function limparObra(o) {
  exigir(ID.test(o?.id), 'Obra inválida.');
  const nome = texto(o.nome, 60);
  exigir(nome, 'Escreva o nome da obra.');
  const orcamento = Number(o.orcamento || 0);
  exigir(Number.isSafeInteger(orcamento) && orcamento >= 0 && orcamento <= VALOR_MAXIMO, 'Valor previsto inválido.');
  return { id: o.id, nome, orcamento, terminada: !!o.terminada };
}

function limparGasto(g, estado) {
  exigir(ID.test(g?.id), 'Gasto inválido.');
  exigir(estado.obras.some(o => o.id === g.obraId), 'Obra não encontrada.');
  exigir(Number.isSafeInteger(g.valor) && g.valor > 0 && g.valor <= VALOR_MAXIMO, 'Digite o valor do gasto.');
  exigir(CATEGORIAS.some(([k]) => k === g.categoria), 'Escolha com o que foi o gasto.');
  exigir(dataValida(g.data), 'Data inválida.');
  const pago = g.pago !== false;
  exigir(pago || !g.vence || dataValida(g.vence), 'Data para pagar inválida.');
  exigir(!g.foto || ID.test(g.foto), 'Foto inválida.');
  return {
    id: g.id, obraId: g.obraId, valor: g.valor, categoria: g.categoria, data: g.data,
    descricao: texto(g.descricao, 120), loja: texto(g.loja, 60),
    etapa: ETAPAS.some(([k]) => k === g.etapa) ? g.etapa : '',
    pago, vence: pago ? '' : g.vence || '', foto: g.foto || '',
  };
}

const gravar = (lista, item) =>
  lista.some(x => x.id === item.id) ? lista.map(x => (x.id === item.id ? item : x)) : [...lista, item];

// Aplica uma alteração e devolve um estado novo. Repetir a mesma alteração não duplica nada.
export function aplicar(estado, op) {
  switch (op?.tipo) {
    case 'obra.salvar': return { ...estado, obras: gravar(estado.obras, limparObra(op.obra)) };
    case 'obra.apagar':
      exigir(!estado.gastos.some(g => g.obraId === op.id), 'Essa obra tem gastos lançados e não pode ser apagada.');
      return { ...estado, obras: estado.obras.filter(o => o.id !== op.id) };
    case 'gasto.salvar': return { ...estado, gastos: gravar(estado.gastos, limparGasto(op.gasto, estado)) };
    case 'gasto.apagar': return { ...estado, gastos: estado.gastos.filter(g => g.id !== op.id) };
    default: throw new Error('Alteração desconhecida.');
  }
}

/* ---------- Contas ---------- */

export const somar = lista => lista.reduce((t, g) => t + g.valor, 0);
export const maisNovos = lista => [...lista].sort((a, b) => b.data.localeCompare(a.data));

export function agrupar(lista, chave) {
  const m = new Map();
  for (const g of lista) m.set(chave(g), (m.get(chave(g)) || 0) + g.valor);
  return [...m].map(([id, total]) => ({ id, total })).sort((a, b) => b.total - a.total);
}

export function resumo(gastos, orcamento, hoje) {
  const total = somar(gastos);
  const aPagar = gastos.filter(g => !g.pago);
  const ordem = g => g.vence || '9999';
  return {
    total,
    pago: total - somar(aPagar),
    aPagar: somar(aPagar),
    contas: aPagar.sort((a, b) => ordem(a).localeCompare(ordem(b))),
    mes: somar(gastos.filter(g => g.data.slice(0, 7) === hoje.slice(0, 7))),
    parte: orcamento ? total / orcamento : null,
    sobra: orcamento ? orcamento - total : null,
  };
}

// Últimos meses em sequência, inclusive os que não tiveram gasto.
export function porMes(gastos, hoje, quantos = 6) {
  const [a, m] = hoje.split('-').map(Number);
  return Array.from({ length: quantos }, (_, i) => {
    const mes = dataIso(new Date(a, m - quantos + i, 1, 12)).slice(0, 7);
    return { mes, total: somar(gastos.filter(g => g.data.startsWith(mes))) };
  });
}

// Mesma loja escrita com ou sem acento e maiúscula conta como uma só.
export function porLoja(gastos) {
  const chave = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nomes = new Map();
  const com = gastos.filter(g => g.loja);
  for (const g of com) if (!nomes.has(chave(g.loja))) nomes.set(chave(g.loja), g.loja);
  return agrupar(com, g => chave(g.loja)).map(x => ({ ...x, nome: nomes.get(x.id) }));
}

export function planilha(gastos) {
  // Aspas simples na frente impedem que o Excel execute um texto como fórmula.
  const cel = v => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const linhas = maisNovos(gastos).map(g => [
    dataBr(g.data), (g.valor / 100).toFixed(2).replace('.', ','), nomeCategoria(g.categoria),
    g.descricao, g.loja, g.etapa ? nomeEtapa(g.etapa) : '', g.pago ? 'Pago' : 'Falta pagar', dataBr(g.vence),
  ]);
  const cab = ['Data', 'Valor', 'Com o quê', 'O que foi', 'Loja ou pessoa', 'Etapa', 'Situação', 'Pagar até'];
  return '\ufeff' + [cab, ...linhas].map(l => l.map(cel).join(';')).join('\r\n');
}

export function textoWhats(obra, gastos, hoje) {
  const r = resumo(gastos, obra.orcamento, hoje);
  const l = [`*${obra.nome}*`, `Resumo até ${dataBr(hoje)}`, '', `*Total gasto: ${dinheiro(r.total)}*`,
    `Já pago: ${dinheiro(r.pago)}`, `Falta pagar: ${dinheiro(r.aPagar)}`];
  if (r.sobra !== null) l.push(r.sobra >= 0 ? `Ainda pode gastar: ${dinheiro(r.sobra)}` : `Passou do previsto: ${dinheiro(-r.sobra)}`);
  l.push('', '*Onde foi o dinheiro*', ...agrupar(gastos, g => g.categoria).map(x => `${nomeCategoria(x.id)}: ${dinheiro(x.total)}`));
  return l.join('\n');
}
