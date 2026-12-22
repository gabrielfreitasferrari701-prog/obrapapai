// Regras do sistema, sem tela nem rede. O site e o servidor usam este mesmo arquivo.

export const CATEGORIAS = [
  ['material', 'Material'],
  ['mao', 'Mão de obra'],
  ['ferramenta', 'Ferramenta e aluguel'],
  ['frete', 'Frete e entulho'],
  ['combustivel', 'Combustível'],
  ['comida', 'Comida'],
  ['taxa', 'Taxa e documento'],
  ['terreno', 'Terreno'],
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

export const TIPOS_ENTRADA = [
  ['sinal', 'Sinal'],
  ['parcela', 'Parcela'],
  ['final', 'Acerto final'],
  ['outra', 'Outra entrada'],
];

export const FORMAS = [
  ['cartao', 'Cartão'],
  ['boleto', 'Boleto'],
  ['pix', 'Pix'],
  ['dinheiro', 'Dinheiro'],
  ['cheque', 'Cheque'],
  ['fiado', 'Fiado na loja'],
];

const nomeEm = (lista, id, padrao) => lista.find(([k]) => k === id)?.[1] ?? padrao;
export const nomeCategoria = id => nomeEm(CATEGORIAS, id, 'Outros');
export const nomeEtapa = id => nomeEm(ETAPAS, id, 'Sem etapa');

export const nomeForma = id => nomeEm(FORMAS, id, '');
export const nomeEntrada = id => nomeEm(TIPOS_ENTRADA, id, 'Entrada');

export const estadoVazio = () => ({ v: 1, obras: [], gastos: [], entradas: [], avisos: [] });
// Dados gravados antes de existirem entradas ou avisos continuam valendo.
export const completar = e => ({ ...estadoVazio(), ...e });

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
// Mesmo dia nos outros meses. Quando o mês não tem o dia (31), usa o último dele.
export function somarMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  const ultimo = new Date(a, m + n, 0, 12).getDate();
  return dataIso(new Date(a, m - 1 + n, Math.min(d, ultimo), 12));
}
export const SEM_DATA = 'Sem data';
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

const valorOpcional = (v, msg) => {
  const n = Number(v || 0);
  exigir(Number.isSafeInteger(n) && n >= 0 && n <= VALOR_MAXIMO, msg);
  return n;
};

function limparObra(o, estado) {
  exigir(ID.test(o?.id), 'Obra inválida.');
  // Campo que não veio mantém o que já estava gravado.
  o = { ...estado.obras.find(x => x.id === o.id), ...o };
  const nome = texto(o.nome, 60);
  exigir(nome, 'Escreva o nome da obra.');
  const pronto = Number(o.pronto || 0);
  exigir(Number.isInteger(pronto) && pronto >= 0 && pronto <= 100, 'Andamento inválido.');
  exigir(!o.inicio || dataValida(o.inicio), 'Dia de começo inválido.');
  return {
    id: o.id, nome, local: texto(o.local, 80), cliente: texto(o.cliente, 60),
    contrato: valorOpcional(o.contrato, 'Valor a receber inválido.'),
    orcamento: valorOpcional(o.orcamento, 'Limite de gasto inválido.'),
    pronto, inicio: o.inicio || '', terminada: !!o.terminada,
  };
}

function limparEntrada(e, estado) {
  exigir(ID.test(e?.id), 'Entrada inválida.');
  exigir(estado.obras.some(o => o.id === e.obraId), 'Obra não encontrada.');
  exigir(Number.isSafeInteger(e.valor) && e.valor > 0 && e.valor <= VALOR_MAXIMO, 'Digite o valor que entrou.');
  exigir(TIPOS_ENTRADA.some(([k]) => k === e.tipo), 'Escolha o que é essa entrada.');
  exigir(dataValida(e.data), 'Data inválida.');
  const recebido = e.recebido !== false;
  return { id: e.id, obraId: e.obraId, valor: e.valor, tipo: e.tipo, data: e.data, descricao: texto(e.descricao, 120), recebido,
    forma: FORMAS.some(([k]) => k === e.forma) ? e.forma : '' };
}

function limparAviso(a) {
  exigir(ID.test(a?.id), 'Aviso inválido.');
  const escrito = texto(a.texto, 120);
  exigir(escrito, 'Escreva o que é para lembrar.');
  exigir(dataValida(a.vence), 'Escolha o dia do aviso.');
  return { id: a.id, texto: escrito, vence: a.vence, feito: !!a.feito };
}

function limparGasto(g, estado) {
  exigir(ID.test(g?.id), 'Gasto inválido.');
  exigir(estado.obras.some(o => o.id === g.obraId), 'Obra não encontrada.');
  exigir(Number.isSafeInteger(g.valor) && g.valor > 0 && g.valor <= VALOR_MAXIMO, 'Digite o valor do gasto.');
  exigir(CATEGORIAS.some(([k]) => k === g.categoria), 'Escolha com o que foi o gasto.');
  // Gasto antigo, do caderno, pode não ter dia: fica vazio e aparece como "Sem data".
  exigir(!g.data || dataValida(g.data), 'Data inválida.');
  const parcelas = limparParcelas(g.parcelas, g.valor), aberta = parcelas.find(p => !p.pago);
  const pago = parcelas.length ? !aberta : g.pago !== false;
  exigir(pago || !g.vence || dataValida(g.vence), 'Data para pagar inválida.');
  exigir(!g.foto || ID.test(g.foto), 'Foto inválida.');
  return {
    id: g.id, obraId: g.obraId, valor: g.valor, categoria: g.categoria, data: g.data || '',
    descricao: texto(g.descricao, 120), loja: texto(g.loja, 60),
    etapa: ETAPAS.some(([k]) => k === g.etapa) ? g.etapa : '',
    pago, vence: pago ? '' : aberta?.vence || g.vence || '', parcelas,
    forma: FORMAS.some(([k]) => k === g.forma) ? g.forma : '', foto: g.foto || '',
  };
}

/* ---------- Parcelas ---------- */

// Divide sem perder centavo: a sobra vai para as primeiras parcelas.
export function dividir(valor, vezes, primeira, primeiraPaga = false) {
  const cada = Math.floor(valor / vezes), sobra = valor - cada * vezes;
  return Array.from({ length: vezes }, (_, i) => ({ valor: cada + (i < sobra ? 1 : 0), vence: somarMeses(primeira, i), pago: primeiraPaga && i === 0 }));
}

function limparParcelas(parcelas, total) {
  if (!parcelas?.length) return [];
  exigir(Array.isArray(parcelas) && parcelas.length >= 2 && parcelas.length <= 60, 'Número de parcelas inválido.');
  const limpas = parcelas.map(p => {
    exigir(Number.isSafeInteger(p?.valor) && p.valor > 0, 'Confira o valor de cada parcela.');
    exigir(dataValida(p.vence), 'Confira o dia de cada parcela.');
    return { valor: p.valor, vence: p.vence, pago: !!p.pago };
  });
  exigir(somar(limpas) === total, 'As parcelas não somam o valor do gasto.');
  return limpas;
}

// Quanto ainda falta pagar deste gasto.
export const devendo = g => (g.parcelas?.length ? somar(g.parcelas.filter(p => !p.pago)) : g.pago ? 0 : g.valor);

// Tudo que ainda vai ser pago, uma linha por conta ou parcela, da mais próxima para a mais distante.
export const contasAPagar = gastos => gastos.flatMap(g => (g.parcelas?.length
  ? g.parcelas.map((p, i) => ({ g, i, valor: p.valor, vence: p.vence, pago: p.pago }))
  : [{ g, i: -1, valor: g.valor, vence: g.vence, pago: g.pago }])).filter(c => !c.pago)
  .sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));

// Contas e avisos que ainda não foram resolvidos, juntos, em ordem de dia.
export const pendencias = estado => [
  ...contasAPagar(estado.gastos),
  ...estado.avisos.filter(a => !a.feito).map(a => ({ aviso: a, valor: 0, vence: a.vence })),
].sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));

// Mensagem do WhatsApp com o que cai hoje e amanhã. Vazia quando não há nada.
export function avisoDoDia(estado, hoje) {
  const g = separarAvisos(pendencias(estado), hoje), MAXIMO = 8;
  const linha = c => (c.aviso ? `- ${c.aviso.texto}`
    : `- Pagar ${dinheiro(c.valor)}: ${c.g.descricao || nomeCategoria(c.g.categoria)}${c.i >= 0 ? ` (parcela ${c.i + 1} de ${c.g.parcelas.length})` : ''}`);
  const parte = (titulo, dia, l) => (l.length
    ? [`*${titulo}, ${dataBr(dia).slice(0, 5)}*\n${l.slice(0, MAXIMO).map(linha).join('\n')}${l.length > MAXIMO ? `\n- E mais ${l.length - MAXIMO}. Veja no site.` : ''}`] : []);
  return [...parte('Hoje', hoje, g.hoje), ...parte('Amanhã', somarDias(hoje, 1), g.amanha)].join('\n\n');
}

// Separa as contas pelo que a pessoa precisa fazer agora. Recebe a lista já em ordem de dia.
export function separarAvisos(contas, hoje) {
  const amanha = somarDias(hoje, 1), semana = somarDias(hoje, 7), mes = somarDias(hoje, 30);
  const grupos = { atrasadas: [], hoje: [], amanha: [], semana: [], mes: [], depois: [], semDia: [] };
  for (const c of contas) {
    const v = c.vence;
    grupos[!v ? 'semDia' : v < hoje ? 'atrasadas' : v === hoje ? 'hoje' : v === amanha ? 'amanha' : v <= semana ? 'semana' : v <= mes ? 'mes' : 'depois'].push(c);
  }
  return grupos;
}

export function pagar(g, i) {
  if (i < 0) return { ...g, pago: true, vence: '' };
  return { ...g, parcelas: g.parcelas.map((p, n) => (n === i ? { ...p, pago: true } : p)) };
}

const gravar = (lista, item) =>
  lista.some(x => x.id === item.id) ? lista.map(x => (x.id === item.id ? item : x)) : [...lista, item];

// Aplica uma alteração e devolve um estado novo. Repetir a mesma alteração não duplica nada.
export function aplicar(estado, op) {
  estado = completar(estado);
  switch (op?.tipo) {
    case 'obra.salvar': return { ...estado, obras: gravar(estado.obras, limparObra(op.obra, estado)) };
    case 'obra.apagar':
      exigir(![...estado.gastos, ...estado.entradas].some(g => g.obraId === op.id), 'Essa obra tem lançamentos e não pode ser apagada.');
      return { ...estado, obras: estado.obras.filter(o => o.id !== op.id) };
    case 'gasto.salvar': return { ...estado, gastos: gravar(estado.gastos, limparGasto(op.gasto, estado)) };
    case 'gasto.apagar': return { ...estado, gastos: estado.gastos.filter(g => g.id !== op.id) };
    case 'entrada.salvar': return { ...estado, entradas: gravar(estado.entradas, limparEntrada(op.entrada, estado)) };
    case 'entrada.apagar': return { ...estado, entradas: estado.entradas.filter(e => e.id !== op.id) };
    case 'aviso.salvar': return { ...estado, avisos: gravar(estado.avisos, limparAviso(op.aviso)) };
    case 'aviso.apagar': return { ...estado, avisos: estado.avisos.filter(a => a.id !== op.id) };
    // Várias alterações de uma vez, como as páginas de um caderno: ou entram todas, ou nenhuma.
    case 'lote':
      exigir(Array.isArray(op.itens) && op.itens.length <= 1000 && op.itens.every(i => i?.tipo !== 'lote'), 'Lista de alterações inválida.');
      return op.itens.reduce(aplicar, estado);
    default: throw new Error('Alteração desconhecida.');
  }
}

/* ---------- Contas ---------- */

export const somar = lista => lista.reduce((t, g) => t + g.valor, 0);
// Gasto sem data vai para o fim.
export const maisNovos = lista => [...lista].sort((a, b) => b.data.localeCompare(a.data));

export function agrupar(lista, chave) {
  const m = new Map();
  for (const g of lista) m.set(chave(g), (m.get(chave(g)) || 0) + g.valor);
  return [...m].map(([id, total]) => ({ id, total })).sort((a, b) => b.total - a.total);
}

export function resumo(gastos, orcamento, hoje) {
  const total = somar(gastos), contas = contasAPagar(gastos), aPagar = somar(contas);
  return {
    total, aPagar, contas,
    pago: total - aPagar,
    mes: somar(gastos.filter(g => g.data.slice(0, 7) === hoje.slice(0, 7))),
    parte: orcamento ? total / orcamento : null,
    sobra: orcamento ? orcamento - total : null,
  };
}

const porcento = (parte, todo) => Math.floor((parte * 100) / todo);

// Meta = limite de gasto da obra. Quem fica dentro do limite garante o lucro combinado.
function situacao(obra, gasto, receita) {
  const limite = obra.orcamento, pct = limite ? porcento(gasto, limite) : 0;
  if (obra.contrato && gasto > receita) return { nivel: 'fora', titulo: 'Dando prejuízo', texto: `Já gastou ${dinheiro(gasto - receita)} a mais do que vai receber.` };
  if (!limite) return { nivel: 'sem', titulo: 'Sem meta', texto: 'Diga quanto pode gastar nesta obra para saber se está indo bem.' };
  if (gasto > limite) return { nivel: 'fora', titulo: 'Fora da meta', texto: `Passou ${dinheiro(gasto - limite)} do limite de gasto.` };
  if (obra.terminada) return { nivel: 'dentro', titulo: 'Terminou dentro da meta', texto: `Gastou ${pct}% do limite.` };
  if (obra.pronto && pct > obra.pronto + 10) return { nivel: 'atencao', titulo: 'Atenção', texto: `Já gastou ${pct}% do limite, mas a obra está ${obra.pronto}% pronta.` };
  if (pct >= 90 && obra.pronto < 90) return { nivel: 'atencao', titulo: 'Atenção', texto: `Está perto do limite. Só pode gastar mais ${dinheiro(limite - gasto)}.` };
  return { nivel: 'dentro', titulo: 'Dentro da meta', texto: `Gastou ${pct}% do limite${obra.pronto ? ` e a obra está ${obra.pronto}% pronta` : ''}.` };
}

export function resumoObra(obra, estado) {
  const gastos = estado.gastos.filter(g => g.obraId === obra.id), entradas = estado.entradas.filter(e => e.obraId === obra.id);
  const gasto = somar(gastos), recebido = somar(entradas.filter(e => e.recebido));
  const aPagar = gastos.reduce((t, g) => t + devendo(g), 0);
  // Se o cliente pagou serviço extra, as entradas podem passar do valor combinado.
  const receita = Math.max(obra.contrato || 0, somar(entradas));
  const custoFinal = obra.terminada ? gasto : Math.max(obra.orcamento || 0, gasto);
  return {
    gasto, recebido, receita,
    pago: gasto - aPagar, aPagar, faltaReceber: receita - recebido,
    caixa: recebido - (gasto - aPagar),
    lucro: obra.contrato ? receita - custoFinal : null,
    parte: obra.orcamento ? gasto / obra.orcamento : null,
    situacao: situacao(obra, gasto, receita),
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

export function planilha(estado, obras) {
  // Aspas simples na frente impedem que o Excel execute um texto como fórmula.
  const cel = v => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const obra = id => obras.find(o => o.id === id);
  const valor = c => (c / 100).toFixed(2).replace('.', ',');
  const linhas = maisNovos([...estado.gastos, ...estado.entradas].filter(x => obra(x.obraId))).map(x => {
    const o = obra(x.obraId), base = [dataBr(x.data) || SEM_DATA, o.nome, o.local];
    return x.tipo
      ? [...base, 'Entrou', valor(x.valor), nomeEntrada(x.tipo), x.descricao, '', '', nomeForma(x.forma), x.recebido ? 'Recebido' : 'Falta receber', valor(x.recebido ? 0 : x.valor), '']
      : [...base, 'Saiu', valor(x.valor), nomeCategoria(x.categoria), x.descricao, x.loja, x.etapa ? nomeEtapa(x.etapa) : '', nomeForma(x.forma),
        x.parcelas?.length ? `${x.parcelas.filter(p => p.pago).length} de ${x.parcelas.length} parcelas pagas` : x.pago ? 'Pago' : 'Falta pagar', valor(devendo(x)), dataBr(x.vence)];
  });
  const cab = ['Data', 'Obra', 'Local', 'Entrou ou saiu', 'Valor', 'Tipo', 'Descrição', 'Loja ou pessoa', 'Etapa', 'Forma', 'Situação', 'Em aberto', 'Próximo vencimento'];
  return '\ufeff' + [cab, ...linhas].map(l => l.map(cel).join(';')).join('\r\n');
}

// Tudo que foi lançado, em tabelas prontas para a planilha ao vivo e para o Excel. Dinheiro em centavos.
export function abasPlanilha(estado) {
  const col = (nome, tipo = 'texto') => ({ nome, tipo });
  const obra = id => estado.obras.find(o => o.id === id) || {};
  const nomeDe = x => obra(x.obraId).nome || '';
  const lancamentos = maisNovos([...estado.gastos, ...estado.entradas].reverse()).map(x => (x.tipo
    ? [x.data, nomeDe(x), 'Entrou', x.valor, x.descricao, '', nomeEntrada(x.tipo), '', x.recebido ? 'Recebido' : 'Falta receber', x.recebido ? 0 : x.valor, nomeForma(x.forma), '', obra(x.obraId).local || '']
    : [x.data, nomeDe(x), 'Saiu', x.valor, x.descricao, x.foto || '', nomeCategoria(x.categoria), x.loja,
      x.parcelas?.length ? `${x.parcelas.filter(p => p.pago).length} de ${x.parcelas.length} parcelas pagas` : x.pago ? 'Pago' : 'Falta pagar',
      devendo(x), nomeForma(x.forma), x.etapa ? nomeEtapa(x.etapa) : '', obra(x.obraId).local || '']));
  const parcelas = estado.gastos.flatMap(g => (g.parcelas || []).map((p, i) =>
    [p.vence, nomeDe(g), g.descricao || nomeCategoria(g.categoria), g.loja, `${i + 1} de ${g.parcelas.length}`, p.valor, nomeForma(g.forma), p.pago ? 'Pago' : 'Falta pagar']))
    .sort((a, b) => a[0].localeCompare(b[0]));
  return [
    { id: 'lancamentos', nome: 'Lançamentos', linhas: lancamentos, colunas: [col('Data', 'data'), col('Obra'), col('Entrou ou saiu'), col('Valor', 'dinheiro'), col('Descrição'), col('Foto', 'foto'),
      col('Tipo'), col('Loja ou pessoa'), col('Situação'), col('Em aberto', 'dinheiro'), col('Forma'), col('Etapa'), col('Local')] },
    { id: 'parcelas', nome: 'Parcelas', linhas: parcelas, colunas: [col('Vence', 'data'), col('Obra'), col('Compra'), col('Loja ou pessoa'), col('Parcela'), col('Valor', 'dinheiro'), col('Forma'), col('Situação')] },
    { id: 'obras', nome: 'Obras', linhas: estado.obras.map(o => {
      const r = resumoObra(o, estado);
      return [o.nome, o.local, o.cliente, o.contrato || '', r.recebido, o.orcamento || '', r.gasto, r.aPagar, r.lucro ?? '', `${o.pronto || 0}%`, r.situacao.titulo, o.terminada ? 'Terminada' : 'Em andamento'];
    }), colunas: [col('Obra'), col('Local'), col('Cliente'), col('Vai receber', 'dinheiro'), col('Já recebeu', 'dinheiro'), col('Limite de gasto', 'dinheiro'), col('Gastou', 'dinheiro'), col('Falta pagar', 'dinheiro'),
      col('Lucro que pode vir', 'dinheiro'), col('Pronto'), col('Meta'), col('Situação')] },
    { id: 'avisos', nome: 'Avisos', linhas: [...estado.avisos].sort((a, b) => b.vence.localeCompare(a.vence)).map(a => [a.vence, a.texto, a.feito ? 'Feito' : 'Falta fazer']), colunas: [col('Dia', 'data'), col('Aviso'), col('Situação')] },
  ];
}

// Formato que o IMPORTDATA do Google entende numa planilha em português.
export function csvGoogle({ colunas, linhas }, enderecoFoto) {
  const cel = (v, tipo) => {
    if (tipo === 'data') v ||= SEM_DATA;
    if (v === '' || v === null || v === undefined) return '';
    if (tipo === 'dinheiro') v = (v / 100).toFixed(2).replace('.', ',');
    if (tipo === 'foto') v = enderecoFoto(v);
    return `"${String(v).replace(/"/g, '""')}"`;
  };
  return [colunas.map(c => cel(c.nome)), ...linhas.map(l => l.map((v, i) => cel(v, colunas[i].tipo)))].map(l => l.join(',')).join('\n');
}

export function textoWhats(obra, gastos, hoje) {
  const r = resumo(gastos, obra.orcamento, hoje);
  const l = [`*${obra.nome}*`, `Resumo até ${dataBr(hoje)}`, '', `*Total gasto: ${dinheiro(r.total)}*`,
    `Já pago: ${dinheiro(r.pago)}`, `Falta pagar: ${dinheiro(r.aPagar)}`];
  if (r.sobra !== null) l.push(r.sobra >= 0 ? `Ainda pode gastar: ${dinheiro(r.sobra)}` : `Passou do previsto: ${dinheiro(-r.sobra)}`);
  l.push('', '*Onde foi o dinheiro*', ...agrupar(gastos, g => g.categoria).map(x => `${nomeCategoria(x.id)}: ${dinheiro(x.total)}`));
  return l.join('\n');
}
