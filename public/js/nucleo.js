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

// Etapa da obra saiu das telas (24/12/2026). A lista fica para não perder o que já estava gravado.
const ETAPAS = [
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

export const nomeForma = id => nomeEm(FORMAS, id, '');
export const nomeEntrada = id => nomeEm(TIPOS_ENTRADA, id, 'Entrada');

export const estadoVazio = () => ({ v: 1, obras: [], gastos: [], entradas: [], avisos: [], lixeira: [] });
// Gasto apagado fica guardado por 30 dias.
export const DIAS_LIXEIRA = 30;
// Dados gravados antes de existirem entradas, avisos ou lixeira continuam valendo.
export function completar(e) {
  const c = { ...estadoVazio(), ...e };
  if (!c.lixeira.length) return c;
  const limite = somarDias(dataIso(), -DIAS_LIXEIRA);
  return { ...c, lixeira: c.lixeira.filter(g => g.apagadoEm >= limite) };
}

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
    area: limparArea(o.area), casas: limparCasas(o.casas), combinados: limparCombinados(o.combinados),
  };
}

function limparArea(v) {
  const n = Number(v || 0);
  exigir(n >= 0 && n <= 1_000_000, 'Metros quadrados inválidos.');
  return Math.round(n * 100) / 100;
}

const lista = (v, max, msg) => {
  exigir(!v || (Array.isArray(v) && v.length <= max), msg);
  return v || [];
};
// O número da casa (c1, c2...) não muda quando ela troca de nome.
function limparCasas(casas) {
  const limpas = lista(casas, 50, 'Número de casas inválido.').map((c, i) => {
    exigir(/^c\d{1,2}$/.test(c?.id), 'Casa inválida.');
    return { id: c.id, nome: texto(c.nome, 40) || `Casa ${i + 1}`, venda: valorOpcional(c.venda, 'Preço de venda inválido.') };
  });
  exigir(new Set(limpas.map(c => c.id)).size === limpas.length, 'Casa repetida.');
  return limpas.length > 1 ? limpas : [];
}
function limparCombinados(combinados) {
  return lista(combinados, 200, 'Lista de pedreiros inválida.').map(c => {
    exigir(ID.test(c?.id), 'Combinado inválido.');
    const nome = texto(c.nome, 60), valor = valorOpcional(c.valor, 'Valor combinado inválido.');
    exigir(nome, 'Escreva o nome da pessoa.');
    exigir(valor, 'Digite o valor combinado.');
    return { id: c.id, nome, servico: texto(c.servico, 80), valor };
  });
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
  // Campo que não veio (celular ainda na versão antiga) mantém o que já estava gravado.
  g = { ...estado.gastos.find(x => x.id === g.id), ...g };
  const obra = estado.obras.find(o => o.id === g.obraId);
  exigir(obra, 'Obra não encontrada.');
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
    casa: obra.casas?.some(c => c.id === g.casa) ? g.casa : '',
    pagoEm: pago && dataValida(g.pagoEm) ? g.pagoEm : '',
    por: texto(g.por, 30), em: /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(g.em) ? g.em : '',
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
    return { valor: p.valor, vence: p.vence, pago: !!p.pago, ...(p.pago && dataValida(p.pagoEm) && { pagoEm: p.pagoEm }) };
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

// Conta atrasada volta a ser avisada no 1º, no 3º e no 7º dia, e depois uma vez por semana, até tocar em Paguei.
function lembrarAtraso(vence, hoje) {
  const dias = Math.round((Date.parse(hoje) - Date.parse(vence)) / 864e5);
  return dias === 1 || dias === 3 || dias % 7 === 0;
}

// Mensagem com o que está atrasado, o que cai hoje e amanhã. Vazia quando não há nada.
export function avisoDoDia(estado, hoje) {
  const g = separarAvisos(pendencias(estado), hoje), MAXIMO = 8;
  const linha = c => (c.aviso ? `- ${c.aviso.texto}`
    : `- Pagar ${dinheiro(c.valor)}: ${c.g.descricao || nomeCategoria(c.g.categoria)}${c.i >= 0 ? ` (parcela ${c.i + 1} de ${c.g.parcelas.length})` : ''}`);
  const parte = (titulo, l, dizer = linha) => (l.length
    ? [`*${titulo}*\n${l.slice(0, MAXIMO).map(dizer).join('\n')}${l.length > MAXIMO ? `\n- E mais ${l.length - MAXIMO}. Veja no site.` : ''}`] : []);
  const dia = iso => dataBr(iso).slice(0, 5);
  return [
    ...parte('Hoje, ' + dia(hoje), g.hoje),
    ...parte('Atrasado', g.atrasadas.filter(c => lembrarAtraso(c.vence, hoje)), c => `${linha(c)}. ${c.aviso ? 'Era para' : 'Venceu'} ${dia(c.vence)}`),
    ...parte('Amanhã, ' + dia(somarDias(hoje, 1)), g.amanha),
  ].join('\n\n');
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

export function pagar(g, i, pagoEm = dataIso()) {
  if (i < 0) return { ...g, pago: true, vence: '', pagoEm };
  return { ...g, parcelas: g.parcelas.map((p, n) => (n === i ? { ...p, pago: true, pagoEm } : p)) };
}

/* ---------- Dois celulares mudando a mesma coisa ---------- */

const semVazio = v => (!v || v.length === 0 ? '' : v);
const igual = (a, b) => JSON.stringify(semVazio(a)) === JSON.stringify(semVazio(b));

// Casas e combinados: cada um tem seu id, então o que o outro celular colocou ou tirou também vale.
function juntarLista(atual = [], antes = [], novo = []) {
  const achar = (lista, x) => lista.find(y => y.id === x.id);
  const meus = novo.filter(x => achar(atual, x) || !achar(antes, x) || !igual(x, achar(antes, x)));
  return [...meus.map(x => juntar(achar(atual, x), achar(antes, x), x)), ...atual.filter(x => !achar(novo, x) && !achar(antes, x))];
}

// Fica com o que este celular mudou (antes -> novo) e mantém o que o outro mudou enquanto isso (antes -> atual).
export function juntar(atual, antes, novo) {
  if (!atual || !antes) return novo;
  const r = { ...novo };
  for (const k of Object.keys(atual)) if (!(k in novo) || igual(novo[k], antes[k])) r[k] = atual[k];
  for (const k of ['casas', 'combinados']) if (novo[k]) r[k] = juntarLista(atual[k], antes[k], novo[k]);
  const [pAtual, pAntes, pNovo] = [atual, antes, novo].map(x => x.parcelas || []);
  if (pNovo.length && pNovo.length === pAtual.length && pNovo.length === pAntes.length) r.parcelas = pNovo.map((p, i) => juntar(pAtual[i], pAntes[i], p));
  // Valor e parcelas andam juntos: se a mistura não fecha, vale o conjunto que acabou de ser salvo.
  if (r.parcelas?.length && somar(r.parcelas) !== r.valor) { r.valor = novo.valor; r.parcelas = pNovo; }
  return r;
}

const gravar = (lista, item) =>
  lista.some(x => x.id === item.id) ? lista.map(x => (x.id === item.id ? item : x)) : [...lista, item];

// Aplica uma alteração e devolve um estado novo. Repetir a mesma alteração não duplica nada.
export function aplicar(estado, op) {
  estado = completar(estado);
  // op.antes é como o item estava quando a pessoa abriu a tela para mudar.
  const comOutros = (itens, novo) => juntar(itens.find(x => x.id === novo?.id), op.antes, novo);
  switch (op?.tipo) {
    case 'obra.salvar': return { ...estado, obras: gravar(estado.obras, limparObra(comOutros(estado.obras, op.obra), estado)) };
    case 'obra.apagar':
      exigir(![...estado.gastos, ...estado.entradas].some(g => g.obraId === op.id), 'Essa obra tem lançamentos e não pode ser apagada.');
      // Sem a obra, o gasto apagado não teria para onde voltar.
      exigir(!estado.lixeira.some(g => g.obraId === op.id), `Essa obra tem gastos apagados que ainda podem voltar. Depois de ${DIAS_LIXEIRA} dias ela pode ser apagada.`);
      return { ...estado, obras: estado.obras.filter(o => o.id !== op.id) };
    case 'gasto.salvar': {
      const gasto = limparGasto(comOutros(estado.gastos, op.gasto), estado);
      return { ...estado, gastos: gravar(estado.gastos, gasto), lixeira: estado.lixeira.filter(g => g.id !== gasto.id) };
    }
    case 'gasto.apagar': {
      const g = estado.gastos.find(x => x.id === op.id);
      if (!g) return estado;
      return { ...estado, gastos: estado.gastos.filter(x => x !== g), lixeira: [...estado.lixeira, { ...g, apagadoEm: dataIso(), apagadoPor: texto(op.por, 30) }] };
    }
    case 'gasto.trazer': {
      const g = estado.lixeira.find(x => x.id === op.id);
      return g ? { ...estado, gastos: gravar(estado.gastos, limparGasto(g, estado)), lixeira: estado.lixeira.filter(x => x !== g) } : estado;
    }
    case 'entrada.salvar': return { ...estado, entradas: gravar(estado.entradas, limparEntrada(comOutros(estado.entradas, op.entrada), estado)) };
    case 'entrada.apagar': return { ...estado, entradas: estado.entradas.filter(e => e.id !== op.id) };
    case 'aviso.salvar': return { ...estado, avisos: gravar(estado.avisos, limparAviso(comOutros(estado.avisos, op.aviso))) };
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

// Quando todas as casas têm preço de venda, a soma delas vale como o que a obra vai receber.
export const contratoDe = o => o.contrato || (o.casas?.length && o.casas.every(c => c.venda) ? o.casas.reduce((t, c) => t + c.venda, 0) : 0);

export function resumoObra(obra, estado) {
  obra = { ...obra, contrato: contratoDe(obra) };
  const gastos = estado.gastos.filter(g => g.obraId === obra.id), entradas = estado.entradas.filter(e => e.obraId === obra.id);
  const gasto = somar(gastos), recebido = somar(entradas.filter(e => e.recebido));
  const aPagar = gastos.reduce((t, g) => t + devendo(g), 0);
  // Se o cliente pagou serviço extra, as entradas podem passar do valor combinado.
  const receita = Math.max(obra.contrato || 0, somar(entradas));
  const custoFinal = obra.terminada ? gasto : Math.max(obra.orcamento || 0, gasto);
  return {
    gasto, recebido, receita,
    pago: gasto - aPagar, aPagar, faltaReceber: receita - recebido,
    caixa: recebido - (gasto - aPagar), sobrou: recebido - gasto,
    porMetro: obra.area ? Math.round(gasto / obra.area) : null,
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

// Sem acento e em minúsculas, para comparar o que foi digitado de jeitos diferentes.
export const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Quanto cada pedreiro combinou, já recebeu e ainda falta. Junta os combinados da obra com os gastos de mão de obra.
export function porPessoa(obra, gastos) {
  const pessoas = new Map(), pegar = nome => {
    const k = plano(nome);
    if (!pessoas.has(k)) pessoas.set(k, { nome, servico: '', combinado: 0, combinados: [], recebeu: 0, pagamentos: 0 });
    return pessoas.get(k);
  };
  for (const c of obra.combinados || []) {
    const p = pegar(c.nome);
    p.combinado += c.valor;
    p.combinados.push(c);
    p.servico = [p.servico, c.servico].filter(Boolean).join(', ');
  }
  for (const g of gastos) if (g.categoria === 'mao' && g.loja) {
    const p = pegar(g.loja);
    p.recebeu += g.valor - devendo(g);
    p.pagamentos++;
  }
  return [...pessoas.values()].map(p => ({ ...p, falta: p.combinado ? p.combinado - p.recebeu : null }))
    .sort((a, b) => (b.falta || 0) - (a.falta || 0) || b.recebeu - a.recebeu);
}

// O gasto que não é de uma casa só é dividido por igual entre todas, sem perder centavo.
export function porCasa(obra, gastos) {
  const { casas } = obra, tem = id => casas.some(c => c.id === id);
  const geral = somar(gastos.filter(g => !tem(g.casa))), cada = Math.floor(geral / casas.length), resto = geral - cada * casas.length;
  return casas.map((c, i) => {
    const so = somar(gastos.filter(g => g.casa === c.id)), parte = cada + (i < resto ? 1 : 0);
    return { ...c, so, parte, custo: so + parte, sobra: c.venda ? c.venda - so - parte : null };
  });
}
export const nomeCasa = (obra, id) => obra?.casas?.find(c => c.id === id)?.nome || '';

/* ---------- Sugestões ---------- */

const TIPO_PELA_PALAVRA = [
  ['mao', /mao de obra|pedreiro|\bpeao|ajudante|servente|diaria|eletricista|encanador|pintor|marceneiro|azulejista|instalacao|montagem|empreit/],
  ['comida', /almoco|marmita|refrigerante|lanche|\bagua mineral/],
  ['combustivel', /gasolina|diesel|etanol|combustivel/],
  ['frete', /\bfrete|cacamba|entulho/],
  ['ferramenta', /aluguel|locacao|betoneira|andaime|furadeira/],
  ['taxa', /imposto|projeto|alvara|\btaxa|cartorio|documento/],
  ['terreno', /\bterreno|\blote\b/],
  ['material', /cimento|areia|brita|\bferro|ferragem|tijol|\bfio|fiacao|\bcano|telha|\bpiso|ceramica|tinta|pintura|madeira|\bporta|portao|janela|calha|gesso|forro|pedra|paver|estrutura|tomada|aterro|concreto|argamassa|rejunte|\bcal\b|material/],
];
// Primeiro pela palavra. Sem palavra conhecida, o tipo que essa loja mais teve até hoje.
export function sugerirTipo(descricao, loja, gastos) {
  const achou = TIPO_PELA_PALAVRA.find(([, r]) => r.test(plano(descricao)));
  if (achou) return achou[0];
  const daLoja = plano(loja) ? gastos.filter(g => plano(g.loja) === plano(loja)) : [];
  if (daLoja.length < 2) return '';
  const vezes = c => daLoja.filter(g => g.categoria === c).length;
  return [...new Set(daLoja.map(g => g.categoria))].sort((a, b) => vezes(b) - vezes(a))[0];
}

const UNIDADE = '(saco|metro|barra|lata|milheiro|caixa|rolo|balde|litro|peca|unidade|diaria|kg|m2|m²|m3|m³)s?';
const DEPOIS = new RegExp(`^(.+?),? (\\d[\\d.,]*) ?${UNIDADE}$`), ANTES = new RegExp(`^(\\d[\\d.,]*) ?${UNIDADE} (?:de )?(.+)$`);
// "Cimento, 100 sacos" ou "100 sacos de cimento" -> { item: 'cimento', qtd: 100, unidade: 'saco' }. Só quando é um item sozinho.
export function lerQuantidade(descricao) {
  const t = plano(descricao).replace(/\(.*$/, '').trim();
  let m = t.match(DEPOIS), item = m?.[1], qtd = m?.[2], unidade = m?.[3];
  if (!m && (m = t.match(ANTES))) [, qtd, unidade, item] = m;
  if (!m || /,| e |\+/.test(item)) return null;
  const n = Number(qtd.replace(/\.(?=\d{3})/g, '').replace(',', '.'));
  return n > 0 ? { item: item.trim(), qtd: n, unidade } : null;
}
// Preço médio que já pagou pelo mesmo item, na mesma unidade. Zero quando nunca comprou.
export function precoMedio({ item, unidade }, gastos) {
  let valor = 0, qtd = 0;
  for (const g of gastos) {
    const q = lerQuantidade(g.descricao);
    if (q?.item === item && q.unidade === unidade) { valor += g.valor; qtd += q.qtd; }
  }
  return qtd ? Math.round(valor / qtd) : 0;
}

// Mesma loja escrita com ou sem acento e maiúscula conta como uma só.
export function porLoja(gastos) {
  const chave = plano;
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
      : [...base, 'Saiu', valor(x.valor), nomeCategoria(x.categoria), x.descricao, x.loja, nomeCasa(o, x.casa), nomeForma(x.forma),
        x.parcelas?.length ? `${x.parcelas.filter(p => p.pago).length} de ${x.parcelas.length} parcelas pagas` : x.pago ? 'Pago' : 'Falta pagar', valor(devendo(x)), dataBr(x.vence)];
  });
  const cab = ['Data', 'Obra', 'Local', 'Entrou ou saiu', 'Valor', 'Tipo', 'Descrição', 'Loja ou pessoa', 'Casa', 'Forma', 'Situação', 'Em aberto', 'Próximo vencimento'];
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
      devendo(x), nomeForma(x.forma), nomeCasa(obra(x.obraId), x.casa), obra(x.obraId).local || '']));
  const parcelas = estado.gastos.flatMap(g => (g.parcelas || []).map((p, i) =>
    [p.vence, nomeDe(g), g.descricao || nomeCategoria(g.categoria), g.loja, `${i + 1} de ${g.parcelas.length}`, p.valor, nomeForma(g.forma), p.pago ? 'Pago' : 'Falta pagar']))
    .sort((a, b) => a[0].localeCompare(b[0]));
  return [
    { id: 'lancamentos', nome: 'Lançamentos', linhas: lancamentos, colunas: [col('Data', 'data'), col('Obra'), col('Entrou ou saiu'), col('Valor', 'dinheiro'), col('Descrição'), col('Foto', 'foto'),
      col('Tipo'), col('Loja ou pessoa'), col('Situação'), col('Em aberto', 'dinheiro'), col('Forma'), col('Casa'), col('Local')] },
    { id: 'parcelas', nome: 'Parcelas', linhas: parcelas, colunas: [col('Vence', 'data'), col('Obra'), col('Compra'), col('Loja ou pessoa'), col('Parcela'), col('Valor', 'dinheiro'), col('Forma'), col('Situação')] },
    { id: 'obras', nome: 'Obras', linhas: estado.obras.map(o => {
      const r = resumoObra(o, estado);
      return [o.nome, o.local, o.cliente, contratoDe(o) || '', r.recebido, o.orcamento || '', r.gasto, r.aPagar, r.lucro ?? '', `${o.pronto || 0}%`, r.situacao.titulo, o.terminada ? 'Terminada' : 'Em andamento'];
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
