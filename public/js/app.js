import {
  CATEGORIAS, TIPOS_ENTRADA, FORMAS, nomeForma, nomeCategoria, nomeEntrada, lerValor, SEM_DATA, dinheiro, dinheiroCurto, paraCampo, dataIso, somarDias, somarMeses, dataBr, dividir, devendo, contasAPagar, pendencias, separarAvisos, pagar,
  somar, maisNovos, agrupar, resumo, resumoObra, porMes, porLoja, planilha, textoWhats,
  plano, sugerirTipo, lerQuantidade, precoMedio, porPessoa, porCasa, nomeCasa, contratoDe, DIAS_LIXEIRA,
} from './nucleo.js';
import { criarNuvem } from './nuvem.js';
import { criarCelular, zerarNumero } from './celular.js';
import { exemplo } from './exemplo.js';
import { relatorioPdf } from './pdf.js';
import { VERSAO } from './versao.js';

const app = document.getElementById('app');
const caixaAviso = document.getElementById('aviso');
const MODO_EXEMPLO = new URLSearchParams(location.search).has('exemplo');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const $ = (s, raiz = app) => raiz.querySelector(s);

/* ---------- Ícones ---------- */
const TRACOS = {
  material: '<path d="M3 7h18v10H3zM3 12h18M9 7v5M15 12v5"/>',
  mao: '<path d="M4 16a8 8 0 0 1 16 0M2.5 16h19v3h-19zM10 8.3V13M14 8.3V13"/>',
  ferramenta: '<path d="M4 5h11v5H4zM15 6h3l2 3M8 10h3v10H8z"/>',
  frete: '<path d="M2 6h12v10H2zM14 10h4l4 3v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="17.500" cy="18" r="2"/>',
  combustivel: '<path d="M4 20V4h9v16M3 20h11M6.500 7h4v4h-4zM13 12h3v5a2 2 0 0 0 4 0V9l-3-3"/>',
  comida: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1-6 3-6z"/>',
  taxa: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  terreno: '<path d="M3 9l9-5 9 5-9 5zM3 9v6l9 5 9-5V9M12 14v6"/>',
  outro: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
  inicio: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  tabela: '<path d="M3 5h18v14H3zM3 10h18M3 14.500h18M9 10v9"/>',
  mais: '<path d="M12 4v16M4 12h16"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  trocar: '<path d="M6 9l6 6 6-6"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>',
  aviso: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21.500h4"/>',
  lucro: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
  local: '<path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  alerta: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  certo: '<path d="M5 12.500 10 17.500 19.500 7"/>',
};
const icone = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[n] || TRACOS.outro}</svg>`;

/* ---------- Estado da tela ---------- */
const nuvem = criarNuvem({ demo: MODO_EXEMPLO ? exemplo() : null, avisar: aoMudarNuvem });
const celular = criarCelular(pedido => nuvem.ajuste('push', pedido));
let avisosNoCelular = ''; // vazio até descobrir
let tela = { nome: 'avisos' };
let filtro = { busca: '', categoria: '', mes: '', soAPagar: false };
let periodo = 'tudo';
let instalar = null; // pedido de instalação que o Android oferece
let obraId = localStorage.getItem('obra.atual') || '';

const obras = () => nuvem.estado().obras;
const obraAtual = () => obras().find(o => o.id === obraId) || obras().find(o => !o.terminada) || obras()[0];
const gastosDaObra = () => nuvem.estado().gastos.filter(g => g.obraId === obraAtual()?.id);

function ir(nome, extra = {}) {
  tela = { nome, ...extra };
  history.pushState(tela, '');
  caixaAviso.classList.remove('visivel');
  desenhar();
  scrollTo(0, 0);
}
addEventListener('popstate', e => { tela = e.state || { nome: 'avisos' }; desenhar(); });
const voltar = () => history.back();

function aoMudarNuvem(o, msg) {
  if (o === 'codigo') { tela = { nome: 'entrar', errado: !!nuvem.codigo() }; return desenhar(); }
  if (o === 'recusado') avisar(msg || 'Um lançamento foi recusado.');
  // Não redesenha por cima de quem está digitando.
  if (['avisos', 'inicio', 'contas', 'gastos', 'graficos', 'lucro', 'obras'].includes(tela.nome) && !['busca', 'pronto'].includes(document.activeElement?.id) && !document.querySelector('dialog')) manter();
}

let relogioAviso;
function avisar(texto, acao, aoTocar) {
  caixaAviso.innerHTML = `<span>${esc(texto)}</span>${acao ? `<button type="button">${esc(acao)}</button>` : ''}`;
  caixaAviso.classList.add('visivel');
  const fechar = () => caixaAviso.classList.remove('visivel');
  if (acao) $('button', caixaAviso).onclick = () => { fechar(); aoTocar(); };
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(fechar, 6000);
}

// Pergunta de confirmação com botões que dizem o que fazem.
function perguntar(titulo, texto, sim) {
  return new Promise(ok => {
    const d = document.createElement('dialog');
    d.innerHTML = `<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><button class="perigo" value="sim">${esc(sim)}</button><button class="claro" value="nao">Não, voltar</button>`;
    d.onclick = e => e.target.value && d.close(e.target.value);
    d.onclose = () => { d.remove(); ok(d.returnValue === 'sim'); };
    document.body.append(d);
    d.showModal();
  });
}

// Fotos das páginas do caderno têm o número no nome: caderno-mansoes-p06.
const doCaderno = id => Number(id.match(/^caderno-.*-p(\d+)$/)?.[1]) || 0;

// Foto na tela toda. Um toque aumenta, outro diminui.
async function abrirFoto(id) {
  const d = document.createElement('dialog');
  d.className = 'foto-cheia';
  d.innerHTML = '<button class="principal">Fechar</button><div><p>Abrindo a foto...</p></div>';
  $('button', d).onclick = () => d.close();
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  try {
    const src = await nuvem.foto(id);
    $('div', d).innerHTML = `<img src="${src}" alt="Foto. Toque para aumentar">`;
    $('img', d).onclick = e => e.target.classList.toggle('grande');
  } catch { $('div', d).innerHTML = '<p>A foto não abriu agora. Tente com internet.</p>'; }
}

function tentar(fn) {
  try { fn(); return true; } catch (e) { avisar(e.message); return false; }
}

// Nome de quem usa este aparelho, para saber quem lançou cada gasto. Pergunta uma vez só, depois de salvar.
const quem = () => localStorage.getItem('obra.quem') || '';
function perguntarQuem() {
  if (MODO_EXEMPLO || localStorage.getItem('obra.quem') !== null) return;
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>Quem usa este celular?</h2><p>Assim dá para saber quem lançou cada gasto. É só desta vez.</p>
    <form method="dialog"><label for="quem">Nome</label><input id="quem" maxlength="30" autocomplete="off" placeholder="Ex.: Pai"><button class="principal">Salvar</button></form><button class="claro">Agora não</button>`;
  const guardar = nome => { localStorage.setItem('obra.quem', nome); d.close(); };
  $('form', d).onsubmit = () => guardar($('#quem', d).value.trim());
  $('.claro', d).onclick = () => guardar('');
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

/* ---------- Pedaços ---------- */
const cabecalho = titulo => `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${titulo}</h1></header>`;
const quando = iso => {
  if (!iso) return SEM_DATA;
  const hoje = dataIso();
  return iso === hoje ? 'Hoje' : iso === somarDias(hoje, -1) ? 'Ontem' : dataBr(iso);
};
// Gastos sem data formam um grupo próprio, para não cair num mês errado.
const SEM = 'sem';
const mesDe = g => g.data.slice(0, 7) || SEM;
const nomeMes = (mes, curto) => {
  if (mes === SEM) return SEM_DATA;
  const [a, m] = mes.split('-').map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', curto ? { month: 'short' } : { month: 'long', year: 'numeric' }).replace('.', '');
  return s[0].toUpperCase() + s.slice(1);
};

function linhaReceber(x, hoje, comObra) {
  const dia = x.data < hoje ? 'Era para receber ' + dataBr(x.data) : x.data === hoje ? 'Receber hoje' : `Receber ${comObra ? diaSemana(x.data) + ',' : 'até'} ${dataBr(x.data)}`;
  const origem = [nomeForma(x.forma), comObra && 'Obra: ' + obras().find(o => o.id === x.obraId)?.nome].filter(Boolean).map(esc).join(' · ');
  return `<div class="conta"><button class="nome" data-entrada="${x.id}"><b>${esc(x.descricao || nomeEntrada(x.tipo))}</b>
    ${origem ? `<small>${origem}</small>` : ''}<small class="${x.data < hoje ? 'atrasada' : ''}"><strong>${dinheiro(x.valor)}</strong> · ${dia}</small></button>
    <button class="paguei verde-cheio" data-recebi="${x.id}">${icone('certo')}Recebi</button></div>`;
}

const pagas = g => g.parcelas.filter(p => p.pago).length;

// Uma conta a pagar, dizendo de que compra veio, qual parcela é e quando cai.
const diaSemana = iso => new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '');

function linhaConta(c, hoje, comObra) {
  const { g } = c, tarde = c.vence && c.vence < hoje;
  const dia = !c.vence ? 'Sem dia marcado' : tarde ? 'Venceu ' + dataBr(c.vence) : c.vence === hoje ? 'Vence hoje' : comObra ? `Pagar ${diaSemana(c.vence)}, ${dataBr(c.vence)}` : 'Pagar até ' + dataBr(c.vence);
  const origem = [c.i >= 0 && `Parcela ${c.i + 1} de ${g.parcelas.length}`, nomeForma(g.forma), g.loja, comObra && obras().length > 1 && 'Obra: ' + obras().find(o => o.id === g.obraId)?.nome].filter(Boolean).map(esc).join(' · ');
  return `<div class="conta"><button class="nome" data-gasto="${g.id}"><b>${esc(g.descricao || nomeCategoria(g.categoria))}</b>
    ${origem ? `<small>${origem}</small>` : ''}<small class="${tarde ? 'atrasada' : ''}"><strong>${dinheiro(c.valor)}</strong> · ${dia}</small></button>
    <button class="paguei" data-paguei="${g.id}" data-parcela="${c.i}">${icone('certo')}Paguei</button></div>`;
}

const linhaAviso = (a, hoje) => `<div class="conta"><button class="nome" data-aviso="${a.id}"><b>${esc(a.texto)}</b>
    <small class="${a.vence < hoje ? 'atrasada' : ''}">${a.vence < hoje ? 'Era para ' + dataBr(a.vence) : a.vence === hoje ? 'Aviso para hoje' : `Aviso para ${diaSemana(a.vence)}, ${dataBr(a.vence)}`}</small></button>
    <button class="paguei" data-feito="${a.id}">${icone('certo')}Feito</button></div>`;

const linhaGasto = g => `
  <button class="gasto" data-gasto="${g.id}">
    <span class="bola">${icone(g.categoria)}</span>
    <span class="meio"><b>${esc(g.descricao || nomeCategoria(g.categoria))}</b>
      <small>${quando(g.data)}${g.loja ? ' · ' + esc(g.loja) : ''}${g.foto ? ' · com foto' : ''}</small></span>
    <span class="fim"><b>${dinheiro(g.valor)}</b>${g.parcelas?.length ? `<small class="${g.pago ? 'quieto' : 'falta'}">${pagas(g)} de ${g.parcelas.length} pagas</small>` : g.pago ? '' : '<small class="falta">Falta pagar</small>'}</span>
  </button>`;

function barras(itens, nome, total, acao) {
  const maior = itens[0]?.total || 1;
  return `<div class="barras">${itens.map(x => {
    const pct = total ? Math.round((x.total * 100) / total) : 0;
    const miolo = `<span class="rotulo"><span>${esc(nome(x))}</span><b>${dinheiro(x.total)}</b></span>
      <span class="trilho"><i style="width:${Math.max(1, (x.total * 100) / maior)}%"></i></span>
      <small>${pct < 1 ? 'menos de 1' : pct}% do total</small>`;
    return acao ? `<button class="barra" data-${acao}="${x.id}">${miolo}</button>` : `<div class="barra">${miolo}</div>`;
  }).join('')}</div>`;
}

const horaBr = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// Mostra se este aparelho está em dia com a nuvem.
const emDia = () => { const { hora, semRede } = nuvem.situacao(); return MODO_EXEMPLO || semRede || !hora ? '' : `<p class="em-dia">Salvo na nuvem. Atualizado às ${horaBr(hora)}. Versão ${VERSAO}</p>`; };

function avisoRede() {
  if (MODO_EXEMPLO) return '<div class="faixa exemplo"><b>Este não é o site de verdade.</b> É só um exemplo, com obras inventadas. Nada fica salvo. <a href="/">Abrir o site de verdade</a></div>';
  const { pendentes, semRede, hora } = nuvem.situacao();
  if (!semRede) return '';
  const desde = hora ? ` Mostrando os dados de ${quando(dataIso(new Date(hora))).toLowerCase()}, ${horaBr(hora)}.` : '';
  return `<div class="faixa">${navigator.onLine ? 'Não consegui falar com a nuvem.' : 'Sem internet.'}${desde} ${pendentes ? `${pendentes === 1 ? '1 lançamento está guardado' : pendentes + ' lançamentos estão guardados'} no celular e ${pendentes === 1 ? 'vai' : 'vão'} sozinho${pendentes === 1 ? '' : 's'} quando voltar.` : 'Pode lançar assim mesmo.'} <button data-tentar>Tentar de novo</button></div>`;
}

// Nome da obra aberta e, ao lado, o botão para escolher outra.
const nomeETrocar = (rotulo, nome) => `<span class="qual"><small>${rotulo}</small><b>${esc(nome)}</b></span><span class="trocar">Trocar obra${icone('trocar')}</span>`;

function moldura(miolo, topo) {
  const o = obraAtual();
  const urgentes = pendencias(nuvem.estado()).filter(c => c.vence && c.vence <= dataIso()).length;
  const aba = (n, i, t) => `<button data-ir="${n}" ${tela.nome === n || (n === 'inicio' && tela.nome === 'contas') ? 'aria-current="page"' : ''}>${icone(i)}<span>${t}</span></button>`;
  return `
    <header>${topo || `<button class="obra" data-ir="obras">${nomeETrocar('Você está na obra', o.nome)}</button>`}</header>
    ${avisoRede()}
    <main>${miolo}${tela.nome === 'avisos' ? emDia() : ''}</main>
    <div class="rodape">
      ${tela.nome === 'lucro' ? `<button class="lancar verde-cheio" data-ir="entrada">${icone('mais')}Lançar o que recebi</button>` : `<button class="lancar" data-ir="lancar">${icone('mais')}Lançar gasto</button>`}
      <nav aria-label="Telas">${aba('avisos', 'aviso', `Avisos${urgentes ? `<em class="conte" aria-label="${urgentes} para ver hoje">${urgentes}</em>` : ''}`)}${aba('inicio', 'inicio', 'Início')}${aba('gastos', 'lista', 'Gastos')}${aba('graficos', 'grafico', 'Gráficos')}${aba('lucro', 'lucro', 'Lucro')}${MODO_EXEMPLO ? '' : `<a href="/planilha.html">${icone('tabela')}<span>Planilhas</span></a>`}</nav>
    </div>`;
}

/* ---------- Pedaços da aba Lucro ---------- */
const SELO = { dentro: 'certo', atencao: 'alerta', fora: 'alerta', sem: 'alvo' };
const selo = s => `<span class="selo ${s.nivel}">${icone(SELO[s.nivel])}${s.titulo}</span>`;
const linhaValor = (nome, valor, classe = '') => `<div class="${classe}"><dt>${nome}</dt><dd>${dinheiro(valor)}</dd></div>`;
const opcaoObra = (o, marcada) => `<option value="${o.id}" ${marcada ? 'selected' : ''}>${esc(o.nome)}${o.terminada ? ' (terminada)' : ''}</option>`;
const emOrdem = l => [...l].sort((a, b) => a.terminada - b.terminada);
const cor = c => (c < 0 ? 'vermelho' : 'verde');

function convite() {
  if (MODO_EXEMPLO || matchMedia('(display-mode: standalone)').matches || navigator.standalone || localStorage.getItem('obra.sem-convite')) return '';
  const iphone = /iPhone|iPad/.test(navigator.userAgent);
  if (!instalar && !iphone) return '';
  return `<div class="convite"><p><b>Deixe na tela do celular</b>${iphone ? 'Toque no botão de compartilhar do Safari e depois em "Adicionar à Tela de Início".' : 'Assim abre com um toque, igual aos outros aplicativos.'}</p>
    ${instalar ? '<button class="principal" data-instalar>Colocar na tela</button>' : ''}<button class="claro" data-sem-convite>${iphone ? 'Já fiz' : 'Agora não'}</button></div>`;
}

/* ---------- Telas ---------- */
const telas = {
  entrar() {
    app.innerHTML = `<main class="sozinha"><img src="/icone.svg" alt="" width="88" height="88"><h1>Gastos da Obra</h1>
      <p>${tela.errado ? 'Esse código não funcionou. Confira se copiou inteiro.' : 'Para entrar, toque no link que você recebeu. Se preferir, cole o link ou o código aqui.'}</p>
      <form><label for="cod">Link ou código</label><input id="cod" autocomplete="off" autocapitalize="off" required><button class="principal">Entrar</button>${navigator.clipboard?.readText ? '<button type="button" class="claro" id="colar">Colar o link copiado</button>' : ''}</form></main>`;
    if ($('#colar')) $('#colar').onclick = async () => {
      const t = await navigator.clipboard.readText().catch(() => '');
      if (!t.trim()) return avisar('Não achei nada copiado. Copie o link que você recebeu e toque aqui de novo.');
      $('#cod').value = t.trim();
      $('form').requestSubmit();
    };
    $('form').onsubmit = e => {
      e.preventDefault();
      const v = $('#cod').value.trim();
      entrar(v.includes('entrar=') ? v.split('entrar=')[1] : v);
    };
  },

  // Junta as contas e os avisos de todas as obras: é a primeira tela, para saber o que fazer hoje.
  avisos() {
    const hoje = dataIso(), e = nuvem.estado(), itens = pendencias(e), g = separarAvisos(itens, hoje);
    const receber = e.entradas.filter(x => !x.recebido && x.data <= somarDias(hoje, 7)).sort((a, b) => a.data.localeCompare(b.data));
    const ja = [...g.atrasadas, ...g.hoje];
    const linhas = l => `<div class="contas">${l.map(c => (c.aviso ? linhaAviso(c.aviso, hoje) : linhaConta(c, hoje, true))).join('')}</div>`;
    const soma = l => (somar(l) ? dinheiro(somar(l)) : '');
    const grupo = (titulo, l, classe = '') => (l.length ? `<section class="grupo-aviso ${classe}"><h2 class="mes"><span>${titulo}</span><span>${soma(l)}</span></h2>${linhas(l)}</section>` : '');
    const n = (q, um, varios) => (q === 1 ? '1 ' + um : `${q} ${varios}`);
    const contas = l => l.filter(c => !c.aviso).length, lembretes = l => l.length - contas(l);
    const frases = [contas(g.atrasadas) && n(contas(g.atrasadas), 'conta atrasada', 'contas atrasadas'), contas(g.hoje) && n(contas(g.hoje), 'conta vence hoje', 'contas vencem hoje'),
      lembretes(ja) && n(lembretes(ja), 'aviso para ver', 'avisos para ver')].filter(Boolean);
    const proxima = itens.find(c => c.vence);
    app.innerHTML = moldura(`
      ${ja.length ? `<div class="situacao fora">${icone('alerta')}<div><b>${new Intl.ListFormat('pt-BR').format(frases)}</b>${somar(ja) ? `<p>Para pagar já: ${dinheiro(somar(ja))}</p>` : ''}</div></div>`
        : `<div class="situacao dentro">${icone('certo')}<div><b>Nada para hoje</b><p>${proxima ? `${proxima.aviso ? 'O próximo aviso' : 'A próxima conta'} é ${proxima.vence === somarDias(hoje, 1) ? 'amanhã' : `${diaSemana(proxima.vence)}, ${dataBr(proxima.vence)}`}.` : itens.length ? 'As contas em aberto estão sem dia marcado.' : 'Quando lançar um gasto para pagar depois ou parcelado, ele aparece aqui.'}</p></div></div>`}
      ${avisosNoCelular && avisosNoCelular !== 'ligado' && avisosNoCelular !== 'semSuporte' ? `<button class="principal" ${avisosNoCelular === 'desligado' ? 'data-ligar-celular' : 'data-ir="celular"'}>${icone('aviso')}Receber avisos neste celular</button>` : ''}
      ${grupo('Atrasadas', g.atrasadas, 'urgente')}${grupo('Hoje', g.hoje, 'urgente')}${grupo('Amanhã', g.amanha)}${grupo('Nos próximos 7 dias', g.semana)}${grupo('Nos próximos 30 dias', g.mes)}
      ${g.semDia.length ? grupo('Sem dia marcado', g.semDia) + '<p class="ajuda">Toque na conta para dizer que dia vai pagar.</p>' : ''}
      ${g.depois.length ? `<details><summary>Ver mais para frente: ${n(g.depois.length, 'item', 'itens')}${somar(g.depois) ? ', ' + soma(g.depois) : ''}</summary>${linhas(g.depois)}</details>` : ''}
      <button class="claro" data-ir="aviso">Colocar um aviso</button>
      ${receber.length ? `<section class="grupo-aviso"><h2 class="mes"><span>Dinheiro para receber</span><span>${dinheiro(somar(receber))}</span></h2><div class="contas">${receber.map(x => linhaReceber(x, hoje, true)).join('')}</div></section>` : ''}
      ${avisosNoCelular === 'ligado' ? `<button class="claro" data-ir="celular">${icone('certo')}Avisos ligados neste celular</button>` : ''}
      ${MODO_EXEMPLO ? '' : '<button class="claro" data-ir="whats">Avisos no WhatsApp</button>'}`,
      `<div class="topo-avisos"><h1>Avisos</h1><span>${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>`);
  },

  aviso() {
    const antigo = tela.id && nuvem.estado().avisos.find(a => a.id === tela.id);
    if (tela.id && !antigo) { tela = { nome: 'avisos' }; return desenhar(); }
    app.innerHTML = `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antigo ? 'Mudar aviso' : 'Colocar aviso'}</h1></header>
      <main><form novalidate autocomplete="off">
        <label class="grande" for="texto">O que é para lembrar?</label>
        <input id="texto" maxlength="120" placeholder="Ex.: Ligar para o eletricista" value="${esc(antigo?.texto)}">
        <label class="grande" for="dia">Que dia?</label>
        <input type="date" id="dia" max="2100-12-31" value="${antigo?.vence || ''}">
        <p class="ajuda">Para conta com valor, use Lançar gasto e marque "Vou pagar depois". Ela já aparece nos avisos.</p>
        <button class="principal">Salvar aviso</button>
        ${antigo ? '<button type="button" class="apagar" data-apagar>Apagar este aviso</button>' : ''}</form></main>`;
    $('form').onsubmit = ev => {
      ev.preventDefault();
      const aviso = { ...antigo, id: antigo?.id || novoId(), texto: $('#texto').value, vence: $('#dia').value };
      if (!tentar(() => nuvem.alterar({ tipo: 'aviso.salvar', aviso, antes: antigo }))) return;
      voltar();
      avisar(`Aviso salvo para ${dataBr(aviso.vence)}.`);
    };
    if (antigo) $('[data-apagar]').onclick = async () => {
      if (!await perguntar('Apagar este aviso?', antigo.texto, 'Sim, apagar') || !tentar(() => nuvem.alterar({ tipo: 'aviso.apagar', id: antigo.id }))) return;
      voltar();
      avisar('Aviso apagado.', 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'aviso.salvar', aviso: antigo })); desenhar(); });
    };
  },

  celular() {
    const passos = l => `<ol class="passos">${l.map(p => `<li>${p}</li>`).join('')}</ol>`;
    const corpo = {
      ligado: `<div class="situacao dentro">${icone('certo')}<div><b>Ligado neste celular</b><p>O aviso chega de manhã, um dia antes e no dia de cada conta ou aviso. Quando não tem nada, não chega nada.</p></div></div>
        <button class="principal" data-testar-celular>Mandar um teste</button><button class="apagar" data-desligar-celular>Desligar neste celular</button>`,
      desligado: `<p class="ajuda">O aviso chega de manhã, um dia antes e no dia de cada conta ou aviso.</p><button class="principal" data-ligar-celular>Receber avisos neste celular</button>`,
      instalar: `<p class="ajuda">No iPhone, o aviso só chega se o site estiver na Tela de Início. É uma vez só:</p>${passos(['Abra este site no <b>Safari</b>.', 'Toque no botão de <b>compartilhar</b>, o quadrado com a seta para cima.',
        'Toque em <b>Adicionar à Tela de Início</b> e depois em <b>Adicionar</b>.', 'Abra pelo ícone novo, <b>Obra</b>.', 'Toque em <b>Receber avisos neste celular</b> e depois em <b>Permitir</b>.'])}
        <p class="ajuda">Se ele pedir o código ao abrir, cole o link que você recebeu.</p>`,
      bloqueado: `<p class="ajuda">Os avisos deste site estão bloqueados no celular. Para liberar:</p>${passos(['Abra os <b>Ajustes</b> ou <b>Configurações</b> do celular.', 'Entre em <b>Notificações</b>.', 'Procure <b>Obra</b> ou o navegador, como o Chrome, e ligue.', 'Volte aqui e abra o site de novo.'])}
        <p class="ajuda">No Chrome, também dá para tocar no desenho ao lado do endereço do site e liberar as notificações.</p>`,
      antigo: `<p class="ajuda">Este iPhone precisa ser atualizado para receber os avisos (iOS 16.4 ou mais novo).</p>${passos(['Abra os <b>Ajustes</b>.', 'Toque em <b>Geral</b> e depois em <b>Atualização de Software</b>.', 'Atualize e abra o site de novo.'])}`,
      semSuporte: '<p class="vazio">Este navegador não recebe avisos. Abra o site no Chrome.</p>',
    }[avisosNoCelular] || '<p class="ajuda">Carregando...</p>';
    app.innerHTML = `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>Avisos no celular</h1></header><main>${corpo}</main>`;
  },

  async whats() {
    const minha = tela;
    app.innerHTML = `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>Avisos no WhatsApp</h1></header><main id="corpo"><p class="ajuda">Carregando...</p></main>`;
    const pedir = async (pedido, certo) => {
      const botoes = app.querySelectorAll('main button');
      botoes.forEach(b => { b.disabled = true; });
      try {
        const s = await nuvem.ajuste('whats', pedido);
        if (tela !== minha) return;
        pintar(s);
        if (certo) avisar(certo);
      } catch (e) {
        if (tela !== minha) return;
        if (!pedido) $('#corpo').innerHTML = `<p class="vazio">${esc(e.message)}</p>`;
        else avisar(e.message);
        botoes.forEach(b => { b.disabled = false; });
      }
    };
    const pintar = s => {
      if (s.ligado) {
        $('#corpo').innerHTML = `<div class="situacao ${s.falhouHoje ? 'fora' : 'dentro'}">${icone(s.falhouHoje ? 'alerta' : 'certo')}<div><b>${s.falhouHoje ? 'O aviso de hoje não foi enviado' : 'Ligado'}</b><p>${s.falhouHoje ? 'Mande um teste para ver se o robô está funcionando.' : `Vai para o telefone com final ${s.final}.`}</p></div></div>
          <p class="ajuda">A mensagem chega de manhã, um dia antes e no dia de cada conta ou aviso.</p>
          <button class="principal" id="teste">Mandar um teste</button><button class="apagar" id="desligar">Desligar</button>`;
        $('#teste').onclick = () => pedir({ acao: 'testar' }, 'Teste enviado. Olhe o WhatsApp.');
        $('#desligar').onclick = async () => { if (await perguntar('Desligar os avisos no WhatsApp?', 'Eles continuam aparecendo aqui no site.', 'Sim, desligar')) pedir({ acao: 'desligar' }); };
        return;
      }
      $('#corpo').innerHTML = `<p class="ajuda">A mensagem chega de manhã, um dia antes e no dia de cada conta ou aviso. Primeiro peça a chave ao robô CallMeBot, pelo WhatsApp que vai receber. O texto dos avisos passa por esse serviço gratuito.</p>
        <form novalidate autocomplete="off"><label for="fone">Telefone com DDD</label><input id="fone" inputmode="tel" placeholder="Ex.: 65 99999-9999">
          <label for="chave">Chave que o robô mandou (APIKEY)</label><input id="chave" autocapitalize="off" spellcheck="false">
          <button class="principal">Ligar e mandar um teste</button></form>`;
      $('form').onsubmit = ev => { ev.preventDefault(); pedir({ acao: 'ligar', telefone: $('#fone').value, chave: $('#chave').value }, 'Ligado. Olhe o WhatsApp.'); };
    };
    await pedir();
  },

  inicio() {
    const hoje = dataIso(), o = obraAtual(), lista = gastosDaObra(), r = resumo(lista, o.orcamento, hoje);
    // De cada compra parcelada, mostra só a próxima parcela.
    const proximas = r.contas.filter((c, i) => r.contas.findIndex(x => x.g === c.g) === i);
    let medidor = '';
    if (r.parte !== null) {
      const pct = Math.floor(r.parte * 100);
      const nivel = r.parte > 1 ? 'passou' : r.parte >= 0.9 ? 'perto' : '';
      medidor = `<div class="medidor ${nivel}"><i style="width:${Math.min(100, pct)}%"></i></div>
        <p class="sobra">${r.sobra >= 0 ? `Ainda pode gastar <b>${dinheiro(r.sobra)}</b>` : `Passou <b>${dinheiro(-r.sobra)}</b> do previsto`}
        <small>${pct}% de ${dinheiro(o.orcamento)}${nivel === 'perto' ? '. Está perto do limite' : ''}</small></p>`;
    }
    app.innerHTML = moldura(`
      <section class="total"><h1>Total gasto na obra</h1><strong>${dinheiro(r.total)}</strong>${medidor}</section>
      <dl class="numeros">
        <div><dt>Este mês</dt><dd>${dinheiro(r.mes)}</dd></div>
        <div><dt>Já pago</dt><dd>${dinheiro(r.pago)}</dd></div>
        <div><dt>Falta pagar</dt><dd>${dinheiro(r.aPagar)}</dd></div>
      </dl>
      ${!lista.length ? '<p class="vazio">Nenhum gasto ainda. Toque em <b>Lançar gasto</b> para começar.</p>' : ''}
      ${proximas.length ? `<section><h2>Falta pagar</h2>${proximas.slice(0, 5).map(c => linhaConta(c, hoje)).join('')}
        ${r.contas.length > Math.min(5, proximas.length) ? `<button class="claro" data-ir="contas">Ver todas as ${r.contas.length} contas, mês a mês</button>` : ''}</section>` : ''}
      ${lista.length ? `<section><h2>Onde foi o dinheiro</h2>${barras(agrupar(lista, g => g.categoria).slice(0, 4), x => nomeCategoria(x.id), r.total, 'categoria')}
        <button class="claro" data-ir="graficos">Ver todos os gráficos</button></section>
      <section><h2>Últimos gastos</h2>${maisNovos([...lista].reverse()).slice(0, 5).map(linhaGasto).join('')}</section>
      <button class="whats" data-whats>Mandar resumo no WhatsApp</button>` : ''}`);
  },

  contas() {
    const hoje = dataIso(), contas = contasAPagar(gastosDaObra());
    const grupos = new Map();
    for (const c of contas) {
      const k = !c.vence ? 'Sem dia marcado' : c.vence < hoje ? 'Atrasadas' : nomeMes(c.vence.slice(0, 7));
      grupos.set(k, [...(grupos.get(k) || []), c]);
    }
    app.innerHTML = moldura(`<h1 class="titulo">Contas a pagar</h1><p class="soma"><span>Falta pagar</span><b>${dinheiro(somar(contas))}</b></p>
      ${contas.length ? [...grupos].map(([k, l]) => `<h2 class="mes"><span>${k}</span><span>${dinheiro(somar(l))}</span></h2><div class="contas">${l.map(c => linhaConta(c, hoje)).join('')}</div>`).join('') : '<p class="vazio">Nenhuma conta em aberto.</p>'}`);
  },

  gastos() {
    const todos = maisNovos([...gastosDaObra()].reverse());
    const pintar = () => {
      const q = plano(filtro.busca.trim());
      const lista = todos.filter(g => (!filtro.categoria || g.categoria === filtro.categoria) && (!filtro.mes || mesDe(g) === filtro.mes) &&
        (!filtro.soAPagar || !g.pago) && (!q || plano(`${g.descricao} ${g.loja} ${nomeCategoria(g.categoria)} ${nomeCasa(obraAtual(), g.casa)}`).includes(q)));
      const meses = [...new Set(lista.map(mesDe))];
      $('#lista').innerHTML = `<p class="soma"><span>${lista.length === 1 ? '1 gasto' : lista.length + ' gastos'}</span><b>${dinheiro(filtro.soAPagar ? lista.reduce((t, g) => t + devendo(g), 0) : somar(lista))}</b></p>` +
        (lista.length ? meses.map(m => {
          const doMes = lista.filter(g => mesDe(g) === m);
          return `<h2 class="mes"><span>${nomeMes(m)}</span><span>${dinheiro(filtro.soAPagar ? doMes.reduce((t, g) => t + devendo(g), 0) : somar(doMes))}</span></h2>${doMes.map(linhaGasto).join('')}`;
        }).join('') : '<p class="vazio">Nenhum gasto aqui.</p>');
    };
    const opc = (v, t, atual) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${esc(t)}</option>`;
    const meses = [...new Set([...todos.map(mesDe), ...(filtro.mes ? [filtro.mes] : [])])];
    app.innerHTML = moldura(`<h1 class="titulo">Gastos</h1>
      <div class="filtros"><input id="busca" type="search" placeholder="Procurar" aria-label="Procurar" value="${esc(filtro.busca)}">
        <select id="fcat" aria-label="Com o quê">${opc('', 'Todos os tipos', filtro.categoria)}${CATEGORIAS.map(([k, t]) => opc(k, t, filtro.categoria)).join('')}</select>
        <select id="fmes" aria-label="Mês">${opc('', 'Todos os meses', filtro.mes)}${meses.map(m => opc(m, nomeMes(m), filtro.mes)).join('')}</select>
        <label class="marca"><input type="checkbox" id="fpagar" ${filtro.soAPagar ? 'checked' : ''}>Só o que falta pagar</label></div>
      <div id="lista"></div>
      ${todos.length ? '<button class="claro" data-planilha>Baixar planilha para Excel</button>' : ''}
      ${nuvem.estado().lixeira.length ? `<button class="claro" data-ir="lixeira">Ver gastos apagados (${nuvem.estado().lixeira.length})</button>` : ''}`);
    $('#busca').oninput = e => { filtro.busca = e.target.value; pintar(); };
    $('#fcat').onchange = e => { filtro.categoria = e.target.value; pintar(); };
    $('#fmes').onchange = e => { filtro.mes = e.target.value; pintar(); };
    $('#fpagar').onchange = e => { filtro.soAPagar = e.target.checked; pintar(); };
    pintar();
  },

  graficos() {
    const hoje = dataIso(), todos = gastosDaObra();
    const desde = { tudo: '', mes: hoje.slice(0, 8) + '01', d30: somarDias(hoje, -29) }[periodo];
    const lista = todos.filter(g => g.data >= desde && (!desde || g.data <= hoje));
    const total = somar(lista), meses = porMes(todos, hoje), maior = Math.max(...meses.map(m => m.total), 1), semData = somar(todos.filter(g => !g.data));
    const lojas = porLoja(lista).slice(0, 5);
    const chip = (v, t) => `<button data-periodo="${v}" aria-pressed="${periodo === v}">${t}</button>`;
    app.innerHTML = moldura(`<h1 class="titulo">Gráficos</h1>
      ${!todos.length ? '<p class="vazio">Os gráficos aparecem depois do primeiro gasto.</p>' : `
      <section><h2>Gasto por mês</h2>${meses.every(m => !m.total) && semData ? '<p class="ajuda">Nenhum gasto com data nos últimos 6 meses.</p>' : `<p class="ajuda">Toque num mês para ver os gastos dele.</p>
        <div class="colunas">${meses.map(m => `<button data-mes="${m.mes}" aria-label="${nomeMes(m.mes)}: ${dinheiro(m.total)}">
          <span class="topo">${m.total ? dinheiroCurto(m.total) : ''}</span><i style="height:${m.total ? Math.max(2, (m.total * 150) / maior) : 0}px"></i><span class="pe">${nomeMes(m.mes, true)}</span></button>`).join('')}</div>`}
        ${semData ? `<button class="claro" data-mes="${SEM}">Sem data: ${dinheiro(semData)}</button>` : ''}</section>
      <div class="periodo" role="group" aria-label="Período">${chip('tudo', 'Obra toda')}${chip('mes', 'Este mês')}${chip('d30', '30 dias')}</div>
      <p class="soma"><span>Total</span><b>${dinheiro(total)}</b></p>
      ${lista.length ? `<section><h2>Com o que foi</h2>${barras(agrupar(lista, g => g.categoria), x => nomeCategoria(x.id), total)}</section>
        ${lojas.length ? `<section><h2>Quem mais recebeu</h2>${barras(lojas, x => x.nome, total)}</section>` : ''}`
        : '<p class="vazio">Nenhum gasto nesse período.</p>'}
      ${semData && desde ? '<p class="ajuda">Os gastos sem data só entram em Obra toda.</p>' : ''}`}`);
  },

  lancar() {
    const antigo = tela.id && nuvem.estado().gastos.find(g => g.id === tela.id);
    if (tela.id && !antigo) { tela = { nome: 'inicio' }; return desenhar(); }
    const hoje = dataIso(), ontem = somarDias(hoje, -1);
    const g = antigo ? { ...antigo } : { id: novoId(), obraId: tela.obraId || obraAtual().id, valor: 0, categoria: tela.categoria || '', data: hoje, descricao: '', loja: tela.loja || '', casa: '', pago: true, vence: '', foto: '' };
    let fotoNova = null, escolheuTipo = !!g.categoria;
    const outros = nuvem.estado().gastos.filter(x => x.id !== g.id);
    // A forma de pagamento já vem com a última usada nesta obra.
    if (!antigo) g.forma = outros.filter(x => x.obraId === g.obraId && x.em).at(-1)?.forma || '';
    const escolhas = obras().filter(o => !o.terminada || o.id === g.obraId);
    const lojas = [...new Set(nuvem.estado().gastos.map(x => x.loja).filter(Boolean))].slice(-40);
    app.innerHTML = `
      <header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antigo ? 'Mudar gasto' : 'Lançar gasto'}</h1></header>
      <main><form id="fg" novalidate autocomplete="off">
        ${g.foto ? `<button type="button" class="claro ver-foto" id="verFoto">${icone('camera')}${doCaderno(g.foto) ? `Ver a página ${doCaderno(g.foto)} do caderno` : 'Ver a foto da nota'}</button>` : ''}
        ${antigo ? '' : campoFoto('Tirar foto da nota', 'Preenche sozinho e você confere')}
        <div id="lida" aria-live="polite"></div>
        ${campoObra(escolhas, g.obraId)}
        <div id="caixaCasa"></div>
        <label class="grande" for="valor">Quanto foi?</label>
        <div class="valor"><span>R$</span><input id="valor" inputmode="decimal" placeholder="0" value="${paraCampo(g.valor)}"></div>
        <p class="eco" id="eco"></p>
        <label for="descricao">O que foi? <em>se quiser</em></label>
        <input id="descricao" maxlength="120" placeholder="Ex.: Cimento, 10 sacos" value="${esc(g.descricao)}">
        <p class="dica" id="preco"></p>
        <label for="loja">Loja ou pessoa <em>se quiser</em></label>
        <input id="loja" maxlength="60" list="lojas" placeholder="Ex.: Depósito São José" value="${esc(g.loja)}">
        <datalist id="lojas">${lojas.map(l => `<option value="${esc(l)}">`).join('')}</datalist>
        <fieldset><legend class="grande">Com o quê?</legend><p class="dica" id="dicaTipo"></p><div class="tipos">${CATEGORIAS.map(([k, t]) =>
          `<label><input type="radio" name="categoria" value="${k}" ${g.categoria === k ? 'checked' : ''}><span>${icone(k)}${t}</span></label>`).join('')}</div></fieldset>
        <fieldset><legend>Quando?</legend><div class="opcoes" id="dias">
          <label><input type="radio" name="dia" value="${hoje}" ${g.data === hoje ? 'checked' : ''}><span>Hoje</span></label>
          <label><input type="radio" name="dia" value="${ontem}" ${g.data === ontem ? 'checked' : ''}><span>Ontem</span></label>
          <label><input type="radio" name="dia" value="outro" ${g.data && g.data !== hoje && g.data !== ontem ? 'checked' : ''}><span>Outro dia</span></label>
          <label><input type="radio" name="dia" value="" ${g.data ? '' : 'checked'}><span>Não sei</span></label></div>
          <input type="date" id="data" aria-label="Dia do gasto" value="${g.data}" max="2100-12-31"></fieldset>
        <fieldset><legend>Já pagou?</legend><div class="opcoes">
          <label><input type="radio" name="pago" value="sim" ${g.pago && !g.parcelas?.length ? 'checked' : ''}><span>Já paguei</span></label>
          <label><input type="radio" name="pago" value="nao" ${g.pago || g.parcelas?.length ? '' : 'checked'}><span>Vou pagar depois</span></label>
          <label><input type="radio" name="pago" value="parcelado" ${g.parcelas?.length ? 'checked' : ''}><span>Foi parcelado</span></label></div>
          <div id="caixaVence"><label for="vence">Pagar até que dia? <em>se quiser</em></label><input type="date" id="vence" value="${g.vence}"></div>
          <div id="parcelas"></div>
          <div id="caixaForma">${campoForma(g.forma)}</div></fieldset>
        ${antigo ? campoFoto(g.foto ? 'Trocar a foto da nota' : 'Tirar foto da nota') : ''}
        <div id="previa"></div>
        ${antigo ? historico(g) : ''}
        ${antigo ? '<button type="button" class="apagar" data-apagar>Apagar este gasto</button>' : ''}
        <div class="salvar"><button class="principal" id="salvar">Salvar</button></div>
      </form></main>`;

    const f = $('#fg'), marcado = n => f.querySelector(`[name=${n}]:checked`)?.value;
    const atualizar = () => {
      const v = lerValor($('#valor').value), cheio = $('#valor').value.trim();
      $('#eco').textContent = cheio && v === null ? 'Não entendi o valor. Digite assim: 1500 ou 1500,50' : '';
      $('#salvar').textContent = v ? `Salvar ${dinheiro(v)}` : 'Salvar';
      $('#data').hidden = marcado('dia') !== 'outro';
      $('#caixaVence').hidden = marcado('pago') !== 'nao';
      $('#parcelas').hidden = marcado('pago') !== 'parcelado';
      parcelas.mudouValor(v || 0);
      ajudar(v);
      mostrarCasas();
    };
    // Preço de cada unidade e o tipo mais provável. Depois que a pessoa escolhe o tipo, não mexe mais.
    const ajudar = v => {
      const q = lerQuantidade($('#descricao').value), media = q && precoMedio(q, outros);
      $('#preco').textContent = q && v ? `${dinheiro(Math.round(v / q.qtd))} cada ${q.unidade}.${media ? ` Você costuma pagar ${dinheiro(media)}.` : ''}` : '';
      const tipo = escolheuTipo ? '' : sugerirTipo($('#descricao').value, $('#loja').value, outros);
      if (!escolheuTipo) f.querySelectorAll('[name=categoria]').forEach(b => { b.checked = b.value === tipo; });
      $('#dicaTipo').textContent = tipo ? 'Já marquei pelo que você escreveu. Pode trocar.' : '';
    };
    const mostrarCasas = () => {
      const o = obras().find(x => x.id === ($('#qual')?.value || g.obraId)), caixa = $('#caixaCasa');
      if (caixa.dataset.obra === o.id) return;
      caixa.dataset.obra = o.id;
      const atual = nomeCasa(o, g.casa) ? g.casa : '';
      caixa.innerHTML = o.casas?.length ? `<fieldset><legend>De qual casa?</legend><div class="formas">${[...o.casas, { id: '', nome: 'Todas' }].map(c =>
        `<label><input type="radio" name="casa" value="${c.id}" ${atual === c.id ? 'checked' : ''}><span>${esc(c.nome)}</span></label>`).join('')}</div></fieldset>` : '';
    };
    const parcelas = quadroParcelas($('#parcelas'), { valor: g.valor, atuais: g.parcelas, feito: 'Paguei', aoTrocarTotal: t => { $('#valor').value = paraCampo(t); $('.valor').classList.remove('veio', 'duvida'); atualizar(); } });
    const mexeu = new Set();
    f.oninput = e => {
      mexeu.add(e.target.name || e.target.id);
      if (e.target.id === 'data') $('#dias').classList.remove('veio', 'duvida');
      if (e.target.name === 'pago') $('#vence').classList.remove('veio', 'duvida');
      if (e.target.name === 'categoria') escolheuTipo = true;
      // Campo que a pessoa mexeu já foi conferido: perde a borda amarela.
      (e.target.closest('.veio') || e.target).classList.remove('veio', 'duvida');
      atualizar();
    };
    atualizar();
    const mostrarFoto = src => { $('#previa').innerHTML = `<img src="${src}" alt="Foto da nota">`; };
    if (g.foto) $('#verFoto').onclick = () => abrirFoto(g.foto);
    if (g.foto) nuvem.foto(g.foto).then(s => $('#previa') && mostrarFoto(s)).catch(() => { if ($('#previa')) $('#previa').textContent = 'A foto não abriu agora. Tente com internet.'; });
    const marcar = (nome, valor) => { const b = [...f.querySelectorAll(`[name=${nome}]`)].find(x => x.value === valor); if (b) b.checked = true; return b; };
    // Outra foto: tira o que a anterior preencheu e a pessoa não mexeu, para não salvar o valor de uma nota com a foto de outra.
    const esquecer = () => {
      const tirar = alvo => { const tinha = alvo.classList.contains('veio'); alvo.classList.remove('veio', 'duvida'); return tinha; };
      if (tirar($('.valor'))) $('#valor').value = '';
      for (const id of ['descricao', 'loja']) if (tirar($('#' + id))) $('#' + id).value = '';
      if (tirar($('#dias'))) { marcar('dia', hoje); $('#data').value = hoje; }
      if (tirar($('#caixaForma .formas'))) { f.querySelectorAll('[name=forma]').forEach(b => { b.checked = b.value === g.forma; }); }
      if (tirar($('#vence'))) { $('#vence').value = ''; marcar('pago', 'sim'); }
      atualizar();
    };
    // Põe no formulário o que veio da foto. Não passa por cima do que a pessoa já digitou.
    const preencher = n => {
      const veio = (alvo, campo) => alvo.classList.add('veio', ...(n.incertos.includes(campo) ? ['duvida'] : []));
      const conhecida = lojas.findLast(l => plano(l).length > 3 && plano(n.loja).includes(plano(l)));
      if (!$('#valor').value.trim()) { $('#valor').value = paraCampo(n.valor); veio($('.valor'), 'valor'); }
      for (const [id, texto] of [['descricao', n.descricao], ['loja', conhecida || n.loja]]) if (texto && !$('#' + id).value.trim()) { $('#' + id).value = texto; veio($('#' + id), id); }
      if (n.data && !mexeu.has('dia') && !mexeu.has('data')) {
        if (!marcar('dia', n.data)) { marcar('dia', 'outro'); $('#data').value = n.data; }
        veio($('#dias'), 'data');
      }
      if (n.forma && !mexeu.has('forma') && marcar('forma', n.forma)) veio($('#caixaForma .formas'), 'forma');
      if (n.vence > hoje && !mexeu.has('pago')) { marcar('pago', 'nao'); $('#vence').value = n.vence; veio($('#vence'), 'vence'); }
      atualizar();
    };
    const lida = (classe, titulo, texto) => { $('#lida').innerHTML = `<div class="lida ${classe}"><img src="${fotoNova.dados}" alt="Foto da nota"><div><b>${titulo}</b><p>${texto}</p></div></div>`; };
    $('#arquivo').onchange = async e => {
      const arq = e.target.files[0];
      if (!arq) return;
      e.target.value = ''; // senão escolher a mesma foto de novo não faz nada
      const minha = { id: novoId() };
      try { minha.dados = await encolher(arq); } catch { return avisar('Não consegui abrir essa foto. Tente outra.'); }
      if (!f.isConnected) return;
      fotoNova = minha;
      $('#textoFoto').textContent = antigo ? 'Trocar a foto da nota' : 'Tirar outra foto';
      if (antigo) return mostrarFoto(fotoNova.dados);
      esquecer();
      lida('lendo', 'Lendo a nota...', 'Leva alguns segundos. Se preferir, já pode ir preenchendo.');
      try {
        const nota = await nuvem.lerNota(await encolher(arq, 2000, 0.8));
        if (!f.isConnected || fotoNova !== minha) return;
        preencher(nota);
        lida('', 'Li a nota. Confira tudo.', nota.incertos.includes('valor') ? '<strong>Não tenho certeza do valor.</strong> Olhe na nota antes de salvar.' : 'O que está com a borda amarela veio da foto.');
      } catch (erro) {
        if (f.isConnected && fotoNova === minha) lida('', 'A foto está guardada', esc(erro.message));
      }
    };
    f.onsubmit = e => {
      e.preventDefault();
      const valor = lerValor($('#valor').value);
      if (!valor) { avisar('Digite quanto foi o gasto.'); return $('#valor').focus(); }
      const categoria = marcado('categoria');
      if (!categoria) { avisar('Escolha com o que foi o gasto.'); return $('.tipos').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const pago = marcado('pago') === 'sim', parcelado = marcado('pago') === 'parcelado';
      if (parcelado && !parcelas.confere()) return;
      if (marcado('dia') === 'outro' && !$('#data').value) { avisar('Escolha o dia do gasto, ou toque em Não sei.'); return $('#data').focus(); }
      const data = marcado('dia') === 'outro' ? $('#data').value : marcado('dia');
      const gasto = { ...g, obraId: $('#qual')?.value || g.obraId, valor, categoria, pago, descricao: $('#descricao').value, loja: $('#loja').value, data, casa: marcado('casa') || '',
        vence: marcado('pago') === 'nao' ? $('#vence').value : '', forma: marcado('forma') || '', pagoEm: pago ? (antigo?.pago ? g.pagoEm : antigo ? hoje : data) : '',
        por: antigo ? g.por : quem(), em: antigo ? g.em : new Date().toISOString(),
        parcelas: parcelado ? parcelas.ler() : [], foto: fotoNova?.id || g.foto };
      if (!tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto, antes: antigo }, fotoNova))) return;
      guardarObra(gasto.obraId);
      // Espera a tela anterior voltar, porque ela fecha qualquer pergunta aberta.
      if (!antigo) addEventListener('popstate', perguntarQuem, { once: true });
      voltar();
      avisar(`Salvo: ${dinheiro(valor)} em ${nomeCategoria(categoria)}`, 'Desfazer', () => {
        tentar(() => nuvem.alterar(antigo ? { tipo: 'gasto.salvar', gasto: antigo, antes: gasto } : { tipo: 'gasto.apagar', id: g.id, por: quem() }));
        desenhar();
      });
    };
    if (antigo) $('[data-apagar]').onclick = async () => {
      if (!await perguntar('Apagar este gasto?', `${dinheiro(g.valor)} · ${g.descricao || nomeCategoria(g.categoria)}`, 'Sim, apagar')) return;
      if (!tentar(() => nuvem.alterar({ tipo: 'gasto.apagar', id: g.id, por: quem() }))) return;
      voltar();
      avisar('Gasto apagado.', 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'gasto.trazer', id: g.id })); desenhar(); });
    };
    if (!antigo) $('#valor').focus({ preventScroll: true });
  },

  lucro() {
    const e = nuvem.estado(), hoje = dataIso(), abertas = obras().filter(o => !o.terminada);
    const todas = tela.todas ?? abertas.length > 1, o = obraAtual();
    const topo = `<label class="obra">${nomeETrocar('Lucro de', todas ? 'Todas as obras' : o.nome)}
      <select data-escolha aria-label="Escolher a obra"><option value="" ${todas ? 'selected' : ''}>Todas as obras</option>${emOrdem(e.obras).map(x => opcaoObra(x, !todas && x.id === o.id)).join('')}</select></label>`;
    app.innerHTML = moldura(todas ? lucroGeral(e) : lucroDaObra(e, o, hoje), topo);
    const p = $('#pronto');
    if (!p) return;
    p.oninput = () => { $('output').textContent = p.value + '%'; };
    p.onchange = () => { if (tentar(() => nuvem.alterar({ tipo: 'obra.salvar', obra: { ...o, pronto: +p.value }, antes: o }))) manter(); };
  },

  entrada() {
    const e = nuvem.estado(), antiga = tela.id && e.entradas.find(x => x.id === tela.id);
    if (tela.id && !antiga) { tela = { nome: 'lucro' }; return desenhar(); }
    const hoje = dataIso(), ontem = somarDias(hoje, -1), abertas = e.obras.filter(o => !o.terminada);
    const x = antiga || { id: novoId(), obraId: (obraAtual().terminada && abertas[0] || obraAtual()).id, valor: 0, tipo: '', data: hoje, descricao: '', recebido: true };
    const opcao = (nome, valor, texto, marcada) => `<label><input type="radio" name="${nome}" value="${valor}" ${marcada ? 'checked' : ''}><span>${texto}</span></label>`;
    app.innerHTML = `
      <header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antiga ? 'Mudar entrada' : 'Lançar o que recebi'}</h1></header>
      <main><form id="fe" novalidate autocomplete="off">
        ${campoObra(e.obras.filter(o => !o.terminada || o.id === x.obraId), x.obraId)}
        <label class="grande" for="valor">Quanto entrou?</label>
        <div class="valor"><span>R$</span><input id="valor" inputmode="decimal" enterkeyhint="done" placeholder="0" value="${paraCampo(x.valor)}"></div>
        <p class="eco" id="eco"></p>
        <fieldset><legend class="grande">O que é?</legend><div class="tipos">${TIPOS_ENTRADA.map(([k, t]) => opcao('tipo', k, t, x.tipo === k)).join('')}</div></fieldset>
        <fieldset><legend>Já recebeu?</legend><div class="opcoes">${opcao('recebido', 'sim', 'Já recebi', x.recebido)}${opcao('recebido', 'nao', 'Vou receber', !x.recebido)}${antiga ? '' : opcao('recebido', 'parcelado', 'Em parcelas', false)}</div>
          <div id="parcelas"></div><div id="caixaForma">${campoForma(x.forma, FORMAS.filter(([k]) => k !== 'fiado'))}</div></fieldset>
        <fieldset id="caixaDia"><legend id="rotuloDia">Quando?</legend><div class="opcoes" id="dias">
          ${opcao('dia', hoje, 'Hoje', x.data === hoje)}${opcao('dia', ontem, 'Ontem', x.data === ontem)}${opcao('dia', 'outro', 'Outro dia', x.data !== hoje && x.data !== ontem)}</div>
          <input type="date" id="data" aria-label="Dia" value="${x.data}" max="2100-12-31"></fieldset>
        <label for="descricao">Anotação <em>se quiser</em></label>
        <input id="descricao" maxlength="120" enterkeyhint="done" placeholder="Ex.: segunda parcela, no Pix" value="${esc(x.descricao)}">
        ${antiga ? '<button type="button" class="apagar" data-apagar>Apagar esta entrada</button>' : ''}
        <div class="salvar"><button class="principal verde-cheio" id="salvar">Salvar</button></div>
      </form></main>`;
    const f = $('#fe'), marcado = n => f.querySelector(`[name=${n}]:checked`)?.value, futuro = () => marcado('recebido') === 'nao', parcelado = () => marcado('recebido') === 'parcelado';
    const parcelas = quadroParcelas($('#parcelas'), { valor: x.valor, feito: 'Recebi', aoTrocarTotal: t => { $('#valor').value = paraCampo(t); atualizar(); } });
    const atualizar = () => {
      const v = lerValor($('#valor').value);
      $('#eco').textContent = $('#valor').value.trim() && v === null ? 'Não entendi o valor. Digite assim: 1500 ou 1500,50' : '';
      $('#salvar').textContent = v ? `Salvar ${dinheiro(v)}` : 'Salvar';
      $('#parcelas').hidden = !parcelado();
      $('#caixaDia').hidden = parcelado();
      parcelas.mudouValor(v || 0);
      $('#dias').hidden = futuro();
      $('#data').hidden = !futuro() && marcado('dia') !== 'outro';
      $('#rotuloDia').textContent = futuro() ? 'Que dia deve receber?' : 'Quando?';
    };
    f.oninput = atualizar;
    atualizar();
    const apagar = { tipo: 'entrada.apagar', id: x.id };
    const desfazer = op => () => { tentar(() => nuvem.alterar(op)); desenhar(); };
    f.onsubmit = ev => {
      ev.preventDefault();
      const valor = lerValor($('#valor').value), tipo = marcado('tipo') || (parcelado() ? 'parcela' : '');
      if (!valor) { avisar('Digite quanto entrou.'); return $('#valor').focus(); }
      if (!tipo) { avisar('Escolha o que é essa entrada.'); return $('.tipos').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const forma = marcado('forma') || '';
      if (parcelado()) {
        if (!parcelas.confere()) return;
        // Cada parcela vira uma entrada com o seu dia, para ir marcando "Recebi" uma por uma.
        const obra = $('#qual')?.value || x.obraId, nome = $('#descricao').value.trim() || nomeEntrada(tipo), lista = parcelas.ler();
        const novas = lista.map((p, i) => ({ id: `${x.id}-${i + 1}`, obraId: obra, valor: p.valor, tipo, forma, data: p.vence, recebido: p.pago, descricao: `${nome}: ${i + 1} de ${lista.length}` }));
        if (!novas.every(entrada => tentar(() => nuvem.alterar({ tipo: 'entrada.salvar', entrada })))) return;
        voltar();
        return avisar(`Salvo: ${lista.length} parcelas, total ${dinheiro(valor)}`, 'Desfazer', () => { for (const n of novas) tentar(() => nuvem.alterar({ tipo: 'entrada.apagar', id: n.id })); desenhar(); });
      }
      const entrada = { ...x, forma, obraId: $('#qual')?.value || x.obraId, valor, tipo, recebido: !futuro(), descricao: $('#descricao').value,
        data: futuro() || marcado('dia') === 'outro' ? $('#data').value : marcado('dia') };
      if (!tentar(() => nuvem.alterar({ tipo: 'entrada.salvar', entrada, antes: antiga }))) return;
      voltar();
      avisar(`Salvo: ${dinheiro(valor)} em ${obras().find(o => o.id === entrada.obraId).nome}`, 'Desfazer', desfazer(antiga ? { tipo: 'entrada.salvar', entrada: antiga, antes: entrada } : apagar));
    };
    if (antiga) $('[data-apagar]').onclick = async () => {
      if (!await perguntar('Apagar esta entrada?', `${dinheiro(x.valor)} · ${x.descricao || nomeEntrada(x.tipo)}`, 'Sim, apagar')) return;
      if (!tentar(() => nuvem.alterar(apagar))) return;
      voltar();
      avisar('Entrada apagada.', 'Desfazer', desfazer({ tipo: 'entrada.salvar', entrada: antiga }));
    };
    else $('#valor').focus({ preventScroll: true });
  },

  pessoas() {
    const o = obraAtual(), mao = gastosDaObra().filter(g => g.categoria === 'mao'), semNome = mao.filter(g => !g.loja), linha = (t, v, c = '') => `<div class="${c}"><dt>${t}</dt><dd>${v}</dd></div>`;
    app.innerHTML = `${cabecalho('Pedreiros e ajudantes')}<main><p class="ajuda">${esc(o.nome)}</p>
      <p class="soma"><span>Mão de obra</span><b>${dinheiro(somar(mao))}</b></p>
      ${porPessoa(o, mao).map(p => `<div class="pessoa"><b class="n">${esc(p.nome)}</b>${p.servico ? `<small>${esc(p.servico)}</small>` : ''}
        <dl>${p.combinado ? linha('Combinado', dinheiro(p.combinado)) : ''}${linha('Já recebeu', dinheiro(p.recebeu))}
          ${p.falta === null ? '' : linha(p.falta < 0 ? 'Recebeu a mais' : 'Falta pagar', p.falta ? dinheiro(Math.abs(p.falta)) : 'Nada, está quitado', p.falta < 0 ? 'f vermelho' : 'f')}</dl>
        ${p.falta > 0 ? `<button class="principal" data-pagar-pessoa="${esc(p.nome)}">Pagar agora</button>` : ''}
        ${p.combinados.map(c => `<button class="claro" data-combinado="${c.id}">Mudar o combinado${p.combinados.length > 1 ? ` de ${dinheiro(c.valor)}` : ''}</button>`).join('') || `<button class="claro" data-combinar="${esc(p.nome)}">Dizer quanto combinou</button>`}</div>`).join('')
        || '<p class="vazio">Aqui aparece cada pessoa que recebeu por mão de obra: quanto combinou, quanto já recebeu e quanto falta.</p>'}
      ${semNome.length ? `<p class="ajuda sem-nome">${semNome.length === 1 ? '1 pagamento está' : semNome.length + ' pagamentos estão'} sem o nome da pessoa: ${dinheiro(somar(semNome))}. Para entrar na conta dela, abra o gasto e escreva o nome em "Loja ou pessoa".</p>` : ''}
      <button class="claro" data-combinar="">Combinar com outra pessoa</button></main>`;
  },

  combinado() {
    const o = obraAtual(), lista = o.combinados || [], antigo = tela.id && lista.find(c => c.id === tela.id);
    if (tela.id && !antigo) { tela = { nome: 'pessoas' }; return desenhar(); }
    app.innerHTML = `${cabecalho(antigo ? 'Mudar o combinado' : 'Quanto combinou?')}<main><form novalidate autocomplete="off">
        <label class="grande" for="nome">Com quem?</label><input id="nome" maxlength="60" placeholder="Ex.: Carlos" value="${esc(antigo?.nome || tela.pessoa)}">
        <label class="grande" for="valor">Quanto combinou no total?</label>
        <div class="valor"><span>R$</span><input id="valor" inputmode="decimal" placeholder="0" value="${paraCampo(antigo?.valor)}"></div>
        <label for="servico">Que serviço? <em>se quiser</em></label><input id="servico" maxlength="80" placeholder="Ex.: Reboco da casa toda" value="${esc(antigo?.servico)}">
        <p class="ajuda">O que ele já recebeu sai dos gastos de mão de obra com esse mesmo nome.</p>
        <button class="principal">Salvar</button>${antigo ? '<button type="button" class="apagar" data-apagar>Apagar este combinado</button>' : ''}</form></main>`;
    const gravar = combinados => tentar(() => nuvem.alterar({ tipo: 'obra.salvar', obra: { ...o, combinados }, antes: o }));
    $('form').onsubmit = ev => {
      ev.preventDefault();
      const novo = { id: antigo?.id || novoId(), nome: $('#nome').value, valor: lerValor($('#valor').value) || 0, servico: $('#servico').value };
      if (!gravar(antigo ? lista.map(c => (c === antigo ? novo : c)) : [...lista, novo])) return;
      voltar();
      avisar('Combinado salvo.');
    };
    if (antigo) $('[data-apagar]').onclick = async () => {
      if (await perguntar('Apagar este combinado?', `${antigo.nome}, ${dinheiro(antigo.valor)}. Os pagamentos continuam guardados.`, 'Sim, apagar') && gravar(lista.filter(c => c !== antigo))) voltar();
    };
  },

  casas() {
    const o = obraAtual();
    if (!o.casas?.length) { tela = { nome: 'lucro' }; return desenhar(); }
    app.innerHTML = `${cabecalho('Cada casa')}<main><p class="ajuda">${esc(o.nome)}. O gasto marcado em Todas é dividido por igual.</p>${porCasa(o, gastosDaObra()).map(c => `<div class="pessoa"><b class="n">${esc(c.nome)}</b><dl>
        ${linhaValor('Gasto só dela', c.so)}${linhaValor('Parte do que é de todas', c.parte)}${linhaValor('Custo da casa', c.custo, 'f')}
        ${c.venda ? linhaValor('Vai vender por', c.venda) + linhaValor('Venda menos o custo até hoje', c.sobra, 'f ' + cor(c.sobra)) : ''}</dl></div>`).join('')}
      <button class="claro" data-completar="${o.id}">Mudar nomes e preços de venda</button></main>`;
  },

  lixeira() {
    app.innerHTML = `${cabecalho('Gastos apagados')}<main><p class="ajuda">Ficam guardados por ${DIAS_LIXEIRA} dias e não entram em nenhuma soma.</p>${[...nuvem.estado().lixeira].reverse().map(g => `<div class="conta"><span class="nome"><b>${esc(g.descricao || nomeCategoria(g.categoria))}</b>
        <small><strong>${dinheiro(g.valor)}</strong></small><small>${esc([obras().find(o => o.id === g.obraId)?.nome, `Apagado ${quando(g.apagadoEm).toLowerCase()}${g.apagadoPor ? ' por ' + g.apagadoPor : ''}`].filter(Boolean).join(' · '))}</small></span>
        <button class="paguei" data-trazer="${g.id}">Trazer de volta</button></div>`).join('') || '<p class="vazio">Nenhum gasto apagado.</p>'}</main>`;
  },

  relatorio() {
    const o = obraAtual(), lista = maisNovos([...gastosDaObra()].reverse()), fotos = [...new Set(lista.map(g => g.foto).filter(Boolean))];
    app.innerHTML = `${cabecalho('Relatório em PDF')}<main><p class="ajuda">${esc(o.nome)}: o resumo da obra e todos os ${lista.length} gastos, para guardar ou mandar ao contador.</p>
      <button class="principal" data-pdf>Fazer o relatório</button>
      ${fotos.length ? `<button class="claro" data-pdf="fotos">Fazer com as fotos das notas (${fotos.length})</button>` : ''}<div id="pronta" aria-live="polite"></div></main>`;
    app.querySelectorAll('[data-pdf]').forEach(b => { b.onclick = () => fazerRelatorio(o, lista, b.dataset.pdf ? fotos : []); });
  },

  obras() {
    const e = nuvem.estado(), atual = obraAtual();
    app.innerHTML = `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>Trocar obra</h1></header>${avisoRede()}
      <main><p class="ajuda">Toque na obra que você quer ver.</p>${[...e.obras].sort((a, b) => a.terminada - b.terminada).map(o => `<div class="cartao ${o.id === atual.id ? 'atual' : ''}">
        <button class="escolher" data-obra="${o.id}"><b>${esc(o.nome)}</b>${o.id === atual.id ? `<em>${icone('certo')}Aberta agora</em>` : ''}<small>${o.terminada ? 'Terminada · ' : ''}Gastou ${dinheiro(somar(e.gastos.filter(g => g.obraId === o.id)))}</small></button>
        <button class="mudar" data-editar="${o.id}" aria-label="Editar ${esc(o.nome)}">Editar</button></div>`).join('')}
      <button class="principal" data-ir="obra">${icone('mais')}Nova obra</button></main>`;
  },

  obra() {
    const antiga = tela.id && obras().find(o => o.id === tela.id), primeira = !obras().length, completo = tela.completo;
    const vazia = antiga && ![...nuvem.estado().gastos, ...nuvem.estado().entradas].some(g => g.obraId === antiga.id);
    app.innerHTML = `${primeira ? '' : `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antiga ? 'Mudar obra' : 'Nova obra'}</h1></header>`}
      <main>${primeira ? '<h1 class="titulo">Vamos começar</h1><p class="ajuda">Dê um nome para a obra. Depois é só lançar os gastos.</p>' : ''}
      <form autocomplete="off"><label for="nome">Nome da obra</label><input id="nome" maxlength="60" placeholder="Ex.: Casa da rua 7" value="${esc(antiga?.nome)}">
        ${completo ? `<label for="local">Onde fica? <em>se quiser</em></label><input id="local" maxlength="80" placeholder="Ex.: Rua 7, 120, Centro" value="${esc(antiga?.local)}">
        <label for="cliente">Cliente <em>se quiser</em></label><input id="cliente" maxlength="60" placeholder="Ex.: Antônio" value="${esc(antiga?.cliente)}">
        <label for="inicio">Quando começou? <em>se quiser</em></label><input type="date" id="inicio" max="2100-12-31" value="${antiga?.inicio || ''}">
        <label for="contrato">Quanto vai receber, ou por quanto vai vender? <em>se souber</em></label>
        <div class="valor menor"><span>R$</span><input id="contrato" inputmode="decimal" placeholder="0" value="${paraCampo(antiga?.contrato)}"></div>
        <label for="area">Quantos metros quadrados construídos? <em>se souber</em></label><input id="area" inputmode="decimal" placeholder="Ex.: 70" value="${antiga?.area ? String(antiga.area).replace('.', ',') : ''}">
        <label for="ncasas">Quantas casas tem nesta obra?</label><input id="ncasas" inputmode="numeric" maxlength="2" placeholder="1" value="${antiga?.casas?.length || ''}">
        <div id="casas"></div>` : ''}
        <label for="orc">Quanto pretende gastar no total? <em>se quiser</em></label>
        <div class="valor menor"><span>R$</span><input id="orc" inputmode="decimal" placeholder="0" value="${paraCampo(antiga?.orcamento)}"></div>
        <p class="ajuda">Com esse valor, o sistema avisa quanto ainda dá para gastar.${completo ? ' Ele é a meta da obra.' : ''}</p>
        ${completo ? '<p class="conta-lucro" id="previsao" aria-live="polite"></p>' : ''}
        ${antiga ? `<label class="marca"><input type="checkbox" id="fim" ${antiga.terminada ? 'checked' : ''}>Esta obra já terminou</label>` : ''}
        <button class="principal">Salvar</button>${vazia && obras().length > 1 ? '<button type="button" class="apagar" data-apagar>Apagar esta obra</button>' : ''}</form></main>`;
    const lido = id => { const t = $(id)?.value.trim(); return t ? lerValor(t) : 0; };
    let lerCasas = () => [];
    if (completo) {
      const prever = () => {
        const a = lido('#contrato'), b = lido('#orc'), p = $('#previsao');
        p.hidden = !a || !b;
        p.className = 'conta-lucro ' + (a < b ? 'ruim' : 'bom');
        p.textContent = a >= b ? `Ficando na meta, o lucro é de ${dinheiro(a - b)}.` : `Assim dá prejuízo de ${dinheiro(b - a)}.`;
      };
      const casas = (antiga?.casas || []).map(c => ({ ...c }));
      const pintarCasas = () => {
        const n = Math.min(50, parseInt($('#ncasas').value, 10) || 0);
        for (let i = casas.length; i < n; i++) casas.push({ id: `c${i + 1}`, nome: `Casa ${i + 1}`, venda: 0 });
        $('#casas').innerHTML = n < 2 ? '' : casas.slice(0, n).map((c, i) => `<div class="casa"><label for="cn${i}">Nome da casa ${i + 1}</label><input id="cn${i}" maxlength="40" value="${esc(c.nome)}">
          <label for="cv${i}">Vai vender por quanto? <em>se souber</em></label><div class="valor menor"><span>R$</span><input id="cv${i}" inputmode="decimal" placeholder="0" value="${esc(c.digitado ?? paraCampo(c.venda))}"></div></div>`).join('');
      };
      lerCasas = () => [...app.querySelectorAll('.casa')].map((_, i) => ({ id: casas[i].id, nome: $('#cn' + i).value, venda: lido('#cv' + i) }));
      $('#ncasas').onchange = () => { lerCasas().forEach((c, i) => { casas[i] = { ...c, digitado: $('#cv' + i).value }; }); pintarCasas(); };
      pintarCasas();
      $('form').oninput = prever;
      prever();
    }
    $('form').onsubmit = ev => {
      ev.preventDefault();
      const orcamento = lido('#orc'), contrato = lido('#contrato');
      if (completo) $('#ncasas').onchange();
      const casas = lerCasas(), area = Number(($('#area')?.value || '').trim().replace(/\.(?=\d{3})/g, '').replace(',', '.') || 0);
      if (orcamento === null || contrato === null || casas.some(c => c.venda === null)) return avisar('Não entendi o valor. Digite assim: 50000');
      if (Number.isNaN(area)) { avisar('Não entendi os metros quadrados. Digite assim: 70 ou 70,5'); return $('#area').focus(); }
      const obra = { ...antiga, id: antiga?.id || novoId(), nome: $('#nome').value, orcamento, terminada: !!$('#fim')?.checked,
        ...(completo && { local: $('#local').value, cliente: $('#cliente').value, inicio: $('#inicio').value, contrato, area, casas }) };
      if (!tentar(() => nuvem.alterar({ tipo: 'obra.salvar', obra, antes: antiga }))) return;
      if (completo) { guardarObra(obra.id); ir('lucro', { todas: false }); } else escolherObra(obra.id);
    };
    if ($('[data-apagar]')) $('[data-apagar]').onclick = async () => {
      if (await perguntar('Apagar esta obra?', antiga.nome, 'Sim, apagar') && tentar(() => nuvem.alterar({ tipo: 'obra.apagar', id: antiga.id }))) voltar();
    };
  },
};

/* ---------- Aba Lucro ---------- */
// Só aparece quando há mais de uma obra para escolher.
const campoForma = (atual, lista = FORMAS) => `<label>De que jeito? <em>se quiser</em></label><div class="formas">${lista.map(([k, t]) =>
  `<label><input type="radio" name="forma" value="${k}" ${atual === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;

/* Quadro das parcelas: escolhe em quantas vezes e quando cai a primeira; o resto se preenche sozinho e pode ser corrigido. */
function quadroParcelas(caixa, { valor, atuais, feito, aoTrocarTotal }) {
  const hoje = dataIso();
  let total = valor, lista = atuais?.length ? atuais.map(p => ({ ...p })) : [];
  let vezes = lista.length || 3, inicio = lista[0]?.vence || somarMeses(hoje, 1), primeiraPaga = false;
  caixa.innerHTML = `<label for="vezes">Em quantas vezes?</label>
    <div class="vezes"><button type="button" data-menos aria-label="Uma parcela a menos">−</button><output id="vezes"></output><button type="button" data-mais aria-label="Uma parcela a mais">+</button></div>
    <label for="primeira">Quando cai a primeira?</label>
    <input type="date" id="primeira" max="2100-12-31" value="${inicio}">
    ${lista.length ? '' : `<button type="button" class="claro" data-agora>A primeira foi hoje, já ${feito === 'Paguei' ? 'paguei' : 'recebi'}</button>`}
    <div id="linhas"></div><div id="soma"></div>`;
  const q = s => caixa.querySelector(s);

  const conferir = () => {
    const soma = somar(lista.map(p => ({ valor: p.valor || 0 }))), diferente = total && lista.length && soma !== total;
    q('#soma').innerHTML = diferente ? `<p class="eco">As parcelas somam ${dinheiro(soma)}, mas o valor total está ${dinheiro(total)}.</p><button type="button" class="claro" data-usar>Usar ${dinheiro(soma)} como total</button>` : '';
    if (diferente) q('[data-usar]').onclick = () => { total = soma; aoTrocarTotal(soma); conferir(); };
    return !diferente;
  };
  const pintar = () => {
    q('#vezes').textContent = vezes + ' vezes';
    q('#linhas').innerHTML = !total ? '<p class="ajuda">Digite o valor total lá em cima para ver as parcelas.</p>' : lista.map((p, i) => `<div class="parcela">
      <b>${i + 1}ª</b><input type="date" data-dia="${i}" aria-label="Dia da parcela ${i + 1}" value="${p.vence}">
      <input inputmode="decimal" data-quanto="${i}" aria-label="Valor da parcela ${i + 1}" value="${paraCampo(p.valor)}">
      <label class="marca"><input type="checkbox" data-pago="${i}" ${p.pago ? 'checked' : ''}>${feito}</label></div>`).join('');
    conferir();
  };
  const refazer = () => {
    const antes = lista;
    lista = total >= vezes ? dividir(total, vezes, inicio, primeiraPaga).map((p, i) => ({ ...p, pago: p.pago || !!antes[i]?.pago })) : [];
    pintar();
  };
  q('[data-menos]').onclick = () => { vezes = Math.max(2, vezes - 1); refazer(); };
  q('[data-mais]').onclick = () => { vezes = Math.min(60, vezes + 1); refazer(); };
  q('#primeira').onchange = e => { if (e.target.value) { inicio = e.target.value; primeiraPaga = false; refazer(); } };
  if (q('[data-agora]')) q('[data-agora]').onclick = () => { inicio = q('#primeira').value = hoje; primeiraPaga = true; refazer(); };
  q('#linhas').oninput = e => {
    const { dia, quanto, pago } = e.target.dataset;
    if (dia) lista[dia].vence = e.target.value;
    if (quanto) lista[quanto].valor = lerValor(e.target.value);
    if (pago) lista[pago].pago = e.target.checked;
    conferir();
  };
  if (lista.length) pintar(); else refazer();
  return {
    mudouValor(v) { if (v !== total) { total = v; refazer(); } },
    ler: () => lista,
    confere() {
      if (lista.length && conferir()) return true;
      avisar(lista.length ? 'As parcelas não batem com o total. Confira os valores.' : 'Confira o valor e o número de parcelas.');
      caixa.scrollIntoView({ block: 'end', behavior: 'smooth' });
      return false;
    },
  };
}

// A foto da nota. No lançamento novo fica em cima de tudo, porque preenche o resto.
const campoFoto = (titulo, ajuda) => `<label class="foto ${ajuda ? 'primeira' : ''}">${icone('camera')}<span><span id="textoFoto">${titulo}</span>${ajuda ? `<small>${ajuda}</small>` : ''}</span><input type="file" id="arquivo" accept="image/*"></label>`;

// Quem lançou e quando pagou, no pé do gasto.
function historico(g) {
  const quando = g.em && new Date(g.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
  const frases = [quando && `Lançado${g.por ? ` por ${g.por}` : ''} em ${quando}.`, g.pagoEm && `Pago em ${dataBr(g.pagoEm)}.`].filter(Boolean);
  return frases.length ? `<p class="ajuda quem">${esc(frases.join(' '))}</p>` : '';
}

async function fazerRelatorio(o, lista, idsFotos) {
  const minha = tela, botoes = app.querySelectorAll('[data-pdf]'), dizer = t => { if (tela === minha) $('#pronta').innerHTML = `<p class="ajuda">${t}</p>`; };
  botoes.forEach(b => { b.disabled = true; });
  try {
    const fotos = [];
    for (const [i, id] of idsFotos.entries()) {
      dizer(`Buscando as fotos: ${i + 1} de ${idsFotos.length}...`);
      fotos.push({ src: await nuvem.foto(id), titulo: doCaderno(id) ? `Página ${doCaderno(id)} do caderno` : lista.filter(g => g.foto === id).map(g => `${dinheiro(g.valor)}, ${g.descricao || nomeCategoria(g.categoria)}`).join('; ') });
      if (tela !== minha) return;
    }
    const nome = `relatorio-${plano(o.nome).replace(/[^a-z0-9]+/g, '-')}-${dataIso()}.pdf`;
    const arquivo = new File([await relatorioPdf(o, nuvem.estado(), lista, fotos)], nome, { type: 'application/pdf' });
    if (tela !== minha) return;
    // O iPhone só abre a tela de mandar logo depois de um toque: por isso o botão, em vez de abrir sozinho.
    $('#pronta').innerHTML = `<div class="situacao dentro">${icone('certo')}<div><b>Relatório pronto</b></div></div>${navigator.canShare?.({ files: [arquivo] }) ? '<button class="whats" id="mandar">Mandar ou guardar</button>' : ''}<a class="claro" id="baixar" download="${nome}">Baixar o PDF</a>`;
    $('#baixar').href = URL.createObjectURL(arquivo);
    if ($('#mandar')) $('#mandar').onclick = () => navigator.share({ files: [arquivo] }).catch(() => {});
  } catch { dizer('Não consegui fazer o relatório. Confira a internet e tente de novo.'); }
  botoes.forEach(b => { b.disabled = false; });
}

const campoObra = (lista, id) => (lista.length < 2 ? '' :
  `<label class="grande" for="qual">Em qual obra?</label><select id="qual">${lista.map(o => opcaoObra(o, o.id === id)).join('')}</select>`);

const medidorMeta = r => `<div class="medidor ${r.situacao.nivel}" role="img" aria-label="${r.situacao.texto}"><i style="width:${Math.min(100, r.parte * 100)}%"></i></div>`;

function lucroGeral(e) {
  const todas = emOrdem(e.obras).map(o => ({ o, r: resumoObra(o, e) }));
  const abertas = todas.filter(x => !x.o.terminada), comLucro = abertas.filter(x => x.r.lucro !== null);
  const total = c => abertas.reduce((t, x) => t + (x.r[c] || 0), 0);
  return `${abertas.length > 1 ? `<section><h2>${abertas.length} obras em andamento</h2><dl class="numeros">
      ${linhaValor('Já recebeu', total('recebido'))}${linhaValor('Já gastou', total('gasto'))}
      ${comLucro.length ? linhaValor('Lucro que pode vir', total('lucro'), 'forte ' + cor(total('lucro'))) : ''}</dl>
      ${comLucro.length && comLucro.length < abertas.length ? `<p class="ajuda">O lucro conta só ${comLucro.length === 1 ? 'a obra' : `as ${comLucro.length} obras`} com valor a receber preenchido.</p>` : ''}</section>` : ''}
    ${todas.map(({ o, r }) => `<button class="cartao-obra" data-lucro="${o.id}">
      <span class="nome"><b>${esc(o.nome)}</b>${o.local ? `<small>${icone('local')}${esc(o.local)}</small>` : ''}</span>
      ${selo(r.situacao)}${r.parte !== null ? medidorMeta(r) : ''}
      <span class="par"><span><small>Gastou</small><b>${dinheiro(r.gasto)}</b></span>
        <span><small>${r.lucro === null ? 'Sobrou até agora' : o.terminada ? 'Lucro' : 'Lucro que pode vir'}</small><b class="${cor(r.lucro ?? r.sobrou)}">${dinheiro(r.lucro ?? r.sobrou)}</b></span></span></button>`).join('')}
    <button class="claro" data-nova-completa>Cadastrar outra obra</button>
    <button class="claro" data-planilha-geral>Baixar planilha de todas as obras</button>${convite()}`;
}

function lucroDaObra(e, o, hoje) {
  const r = resumoObra(o, e), s = r.situacao;
  const entradas = maisNovos(e.entradas.filter(x => x.obraId === o.id).reverse());
  const abertas = entradas.filter(x => !x.recebido).reverse(), recebidas = entradas.filter(x => x.recebido);
  const saiu = porMes(e.gastos.filter(g => g.obraId === o.id), hoje), entrou = porMes(recebidas, hoje);
  const maior = Math.max(...saiu.map(m => m.total), ...entrou.map(m => m.total));
  const barra = (m, qual) => `<i class="${qual}" style="height:${m.total ? Math.max(2, (m.total * 140) / maior) : 0}px"></i>`;
  const nome = x => esc(x.descricao || nomeEntrada(x.tipo));
  const semData = somar(e.gastos.filter(g => g.obraId === o.id && !g.data));
  const deTipo = c => somar(e.gastos.filter(g => g.obraId === o.id && g.categoria === c));
  const contrato = contratoDe(o), atalho = (tela, desenho, titulo, texto) => `<button data-ir="${tela}">${icone(desenho)}<span><b>${titulo}</b><small>${texto}</small></span></button>`;
  const foraDaConta = [!deTipo('terreno') && 'O valor do terreno', !contrato && 'Por quanto a obra foi combinada ou vai ser vendida', 'O imposto da venda'].filter(Boolean);
  const situacaoDaMeta = `<div class="situacao ${s.nivel}">${icone(SELO[s.nivel])}<div><b>${s.titulo}</b><p>${s.texto}</p>${r.parte !== null ? medidorMeta(r) : ''}</div></div>`;
  const falta = [!contrato && 'quanto vai receber', !o.orcamento && 'quanto pode gastar'].filter(Boolean);
  return `
    ${o.local ? `<a class="local" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.local)}" target="_blank" rel="noopener">${icone('local')}<span>${esc(o.local)}</span></a>` : ''}
    ${o.inicio ? `<p class="ajuda">Começou em ${dataBr(o.inicio)}</p>` : ''}
    ${r.lucro === null ? `<section class="total"><h1>Sobrou até agora</h1><strong class="${cor(r.sobrou)}">${dinheiro(r.sobrou)}</strong>
        <p class="ajuda">O que já recebeu, menos tudo o que a obra gastou.</p></section>
      <div class="situacao atencao">${icone('alerta')}<div><b>Ainda não é o lucro final</b><p>Falta entrar na conta:</p><ul>${foraDaConta.map(t => `<li>${t}</li>`).join('')}</ul></div></div>
      ${r.parte === null ? '' : situacaoDaMeta}` : `<section class="total"><h1>${o.terminada ? 'Lucro da obra' : 'Lucro que pode vir'}</h1><strong class="${cor(r.lucro)}">${dinheiro(r.lucro)}</strong>
        <p class="ajuda">${o.terminada ? 'O que recebeu e vai receber, menos o que gastou.' : !o.orcamento ? 'Conta só o que já gastou. Diminui a cada gasto novo.' : r.gasto > o.orcamento ? 'Se não gastar mais nada daqui para a frente.' : 'Se gastar até o limite. Gastando menos, sobra mais.'}</p></section>
      ${situacaoDaMeta}`}
    ${falta.length ? `<button class="principal" data-completar="${o.id}">Preencher ${falta.join(' e ')}</button>` : ''}
    ${o.terminada ? '' : `<section><h2><label for="pronto">Quanto da obra está pronto?</label></h2>
      <div class="andamento"><input type="range" id="pronto" min="0" max="100" step="5" value="${o.pronto || 0}"><output for="pronto">${o.pronto || 0}%</output></div></section>`}
    <section><h2>Contas da obra</h2><dl class="numeros">
      ${r.receita ? linhaValor('Vai receber no total', r.receita) : ''}${linhaValor('Já recebeu', r.recebido)}${r.receita ? linhaValor('Falta receber', r.faltaReceber) : ''}
      ${linhaValor('Já pagou', r.pago)}${linhaValor('Falta pagar', r.aPagar)}${linhaValor('Dinheiro em mãos', r.caixa, 'forte ' + cor(r.caixa))}${r.porMetro ? linhaValor(`Custo por m² (${String(o.area).replace('.', ',')} m²)`, r.porMetro) : ''}</dl>
      ${r.caixa < 0 ? '<p class="ajuda">Está negativo: já pagou mais do que recebeu nesta obra.</p>' : ''}</section>
    <section><h2>Ver mais desta obra</h2><div class="atalhos">${atalho('pessoas', 'mao', 'Pedreiros e ajudantes', 'Combinado, pago e o que falta')}
      ${o.casas?.length ? atalho('casas', 'inicio', 'Cada casa', 'Gasto e lucro de cada uma') : ''}${atalho('relatorio', 'taxa', 'Relatório em PDF', 'Para guardar ou mandar ao contador')}</div></section>
    <section><h2>Terreno e documentos</h2><dl class="numeros">
      ${linhaValor('Terreno', deTipo('terreno'))}${linhaValor('Documentos', deTipo('taxa'))}${linhaValor('Total', deTipo('terreno') + deTipo('taxa'), 'forte')}</dl>
      <p class="ajuda">Já está dentro do que a obra gastou, e diminui o lucro.</p>
      <div class="dois"><button class="claro" data-lancar-em="terreno">Lançar terreno</button><button class="claro" data-lancar-em="taxa">Lançar documento</button></div>
      ${deTipo('terreno') + deTipo('taxa') ? `<div class="dois">${deTipo('terreno') ? '<button class="claro" data-categoria="terreno">Ver terreno</button>' : ''}${deTipo('taxa') ? '<button class="claro" data-categoria="taxa">Ver documentos</button>' : ''}</div>` : ''}</section>
    ${abertas.length ? `<section><h2>Falta receber</h2>${abertas.map(x => linhaReceber(x, hoje)).join('')}</section>` : ''}
    ${maior ? `<section><h2>Entrou e saiu por mês</h2><p class="chaves"><span><i class="entrou"></i>Entrou</span><span><i></i>Saiu</span></p>
      <div class="duplas">${saiu.map((m, i) => `<div><span>${barra(entrou[i], 'entrou')}${barra(m, 'saiu')}</span><b>${nomeMes(m.mes, true)}</b></div>`).join('')}</div>
      <details><summary>Ver os valores de cada mês</summary><table><thead><tr><th>Mês</th><th>Entrou</th><th>Saiu</th></tr></thead><tbody>${saiu.map((m, i) =>
        `<tr><th>${nomeMes(m.mes, true)}</th><td>${dinheiro(entrou[i].total)}</td><td>${dinheiro(m.total)}</td></tr>`).join('')}</tbody></table></details>
      ${semData ? `<p class="ajuda">Fora daqui: ${dinheiro(semData)} em gastos sem data.</p>` : ''}</section>` : ''}
    <section><h2>Entradas</h2>${recebidas.length ? recebidas.map(x => `<button class="gasto" data-entrada="${x.id}"><span class="meio"><b>${nome(x)}</b><small>${[quando(x.data), nomeForma(x.forma)].filter(Boolean).join(' · ')}</small></span>
      <span class="fim"><b class="verde">+ ${dinheiro(x.valor)}</b></span></button>`).join('') : '<p class="ajuda">Nenhum dinheiro recebido ainda. Toque em Lançar o que recebi.</p>'}</section>
    <button class="claro" data-completar="${o.id}">Mudar local e valores da obra</button>
    <button class="claro" data-planilha-geral="${o.id}">Baixar planilha com entradas e gastos</button>`;
}

function manter() { const y = scrollY; desenhar(); scrollTo(0, y); }

function desenhar() {
  document.querySelectorAll('dialog').forEach(d => d.close());
  if (!MODO_EXEMPLO && !nuvem.codigo()) tela = { nome: 'entrar' };
  else if (tela.nome !== 'entrar' && !obras().length) {
    if (!carregou) return;
    if (nuvem.situacao().semRede && !nuvem.situacao().pendentes) {
      app.innerHTML = '<main class="sozinha"><h1>Sem internet</h1><p>Na primeira vez é preciso estar com internet.</p><button class="principal" data-recarregar>Tentar de novo</button></main>';
      return;
    }
    tela = { nome: 'obra' };
  }
  (telas[tela.nome] || telas.avisos)();
  verNotificacoes();
}

function guardarObra(id) {
  obraId = id;
  if (!MODO_EXEMPLO) localStorage.setItem('obra.atual', id);
}
function escolherObra(id) {
  guardarObra(id);
  filtro = { busca: '', categoria: '', mes: '', soAPagar: false };
  ir('inicio');
}

// Diminui a foto antes de guardar: nota legível em cerca de 200 KB.
async function encolher(arquivo, lado = 1400, qualidade = 0.65) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', qualidade);
}

async function verCelular() {
  if (MODO_EXEMPLO || !nuvem.codigo()) return;
  const agora = await celular.situacao().catch(() => 'semSuporte');
  if (agora === avisosNoCelular) return;
  avisosNoCelular = agora;
  if (tela.nome === 'celular') desenhar();
  else if (tela.nome === 'avisos' && !document.querySelector('dialog')) manter();
}

async function noCelular(botao, acao, certo) {
  botao.disabled = true;
  try { await celular[acao](); avisar(certo); } catch (e) { avisar(e.message); }
  botao.disabled = false;
  await verCelular();
}

app.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.ir) ir(d.ir);
  else if ('voltar' in d) voltar();
  else if (d.gasto) ir('lancar', { id: d.gasto });
  else if (d.lancarEm) ir('lancar', { categoria: d.lancarEm, obraId: obraAtual().id });
  else if (d.lucro) { guardarObra(d.lucro); ir('lucro', { todas: false }); }
  else if (d.entrada) ir('entrada', { id: d.entrada });
  else if ('novaCompleta' in d) ir('obra', { completo: true });
  else if (d.combinado) ir('combinado', { id: d.combinado });
  else if ('combinar' in d) ir('combinado', { pessoa: d.combinar });
  else if (d.pagarPessoa) ir('lancar', { categoria: 'mao', loja: d.pagarPessoa, obraId: obraAtual().id });
  else if (d.trazer) { if (tentar(() => nuvem.alterar({ tipo: 'gasto.trazer', id: d.trazer }))) { manter(); avisar('O gasto voltou para a lista.'); } }
  else if (d.completar) ir('obra', { id: d.completar, completo: true });
  else if (d.recebi) {
    const x = nuvem.estado().entradas.find(y => y.id === d.recebi);
    if (!x || !tentar(() => nuvem.alterar({ tipo: 'entrada.salvar', entrada: { ...x, recebido: true, data: dataIso() } }))) return;
    manter();
    avisar(`Recebido: ${dinheiro(x.valor)}`, 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'entrada.salvar', entrada: x, antes: { ...x, recebido: true, data: dataIso() } })); manter(); });
  } else if ('ligarCelular' in d) noCelular(b, 'ligar', 'Ligado. O teste chega em alguns segundos.');
  else if ('tentar' in d) { b.disabled = true; b.textContent = 'Tentando...'; nuvem.atualizar().then(() => { if (nuvem.situacao().semRede) { b.disabled = false; b.textContent = 'Tentar de novo'; } }); }
  else if ('testarCelular' in d) noCelular(b, 'testar', 'Teste enviado. Ele chega em alguns segundos.');
  else if ('desligarCelular' in d) noCelular(b, 'desligar', 'Avisos desligados neste celular.');
  else if ('instalar' in d) { instalar.prompt(); instalar = null; desenhar(); }
  else if ('semConvite' in d) { localStorage.setItem('obra.sem-convite', '1'); manter(); }
  else if (d.obra) escolherObra(d.obra);
  else if (d.editar) ir('obra', { id: d.editar });
  else if (d.periodo) { periodo = d.periodo; manter(); }
  else if (d.mes || d.categoria) {
    filtro = { busca: '', categoria: d.categoria || '', mes: d.mes || '', soAPagar: false };
    ir('gastos');
  } else if (d.paguei) {
    const i = +d.parcela;
    const g = nuvem.estado().gastos.find(x => x.id === d.paguei);
    if (!g || !tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto: pagar(g, i) }))) return;
    manter();
    avisar(`Pago: ${dinheiro(i < 0 ? g.valor : g.parcelas[i].valor)}`, 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto: g, antes: pagar(g, i) })); desenhar(); });
  } else if (d.aviso) ir('aviso', { id: d.aviso });
  else if (d.feito) {
    const a = nuvem.estado().avisos.find(x => x.id === d.feito);
    if (!a || !tentar(() => nuvem.alterar({ tipo: 'aviso.salvar', aviso: { ...a, feito: true } }))) return;
    manter();
    avisar('Aviso feito.', 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'aviso.salvar', aviso: a, antes: { ...a, feito: true } })); desenhar(); });
  } else if ('whats' in d) open('https://wa.me/?text=' + encodeURIComponent(textoWhats(obraAtual(), gastosDaObra(), dataIso())), '_blank', 'noopener');
  else if ('planilha' in d || 'planilhaGeral' in d) {
    const e2 = nuvem.estado(), quais = d.planilhaGeral ? [obraAtual()] : 'planilhaGeral' in d ? e2.obras : [obraAtual()];
    const dados = 'planilha' in d ? { ...e2, entradas: [] } : e2;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([planilha(dados, quais)], { type: 'text/csv;charset=utf-8' }));
    a.download = `gastos-${dataIso()}.csv`;
    a.click();
  } else if ('recarregar' in d) location.reload();
});

app.addEventListener('change', ev => {
  if (!ev.target.matches('[data-escolha]')) return;
  if (ev.target.value) guardarObra(ev.target.value);
  ir('lucro', { todas: !ev.target.value });
});
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); instalar = ev; });

/* ---------- Começo ---------- */
let carregou = MODO_EXEMPLO || obras().length > 0;

// O código fica no endereço de propósito: assim o atalho na tela inicial do iPhone já abre dentro do sistema.
const fixarEndereco = () => { if (!MODO_EXEMPLO && nuvem.codigo()) history.replaceState(tela, '', '#entrar=' + nuvem.codigo()); };

async function entrar(codigo) {
  nuvem.definirCodigo(decodeURIComponent(codigo.trim()));
  tela = { nome: 'avisos' };
  fixarEndereco();
  await nuvem.atualizar();
  carregou = true;
  desenhar();
  verCelular();
}

// Atalho criado no exemplo: se este aparelho já tem acesso, vai direto para o site de verdade. E o exemplo não se instala como se fosse ele.
if (MODO_EXEMPLO) {
  if (nuvem.codigo() && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) location.replace('/');
  document.querySelectorAll('link[rel=manifest], link[rel=apple-touch-icon]').forEach(l => l.remove());
  document.title = 'EXEMPLO, não é o site';
}

const doLink = location.hash.match(/entrar=([^&]+)/)?.[1];
if (MODO_EXEMPLO) desenhar();
else if (doLink || nuvem.codigo()) { if (carregou) desenhar(); entrar(doLink || nuvem.codigo()); }
else desenhar();

// Busca o que foi lançado em outro aparelho: ao voltar para o site e de tempos em tempos durante o uso. Cada busca gasta um pouco do plano grátis do Vercel.
let ultima = Date.now();
const USANDO = 5 * 60_000;
// Se já saiu versão nova do site, recarrega. Nunca por cima de quem está digitando.
let conferida = 0;
async function conferirVersao() {
  if (MODO_EXEMPLO || Date.now() - conferida < 30000) return;
  conferida = Date.now();
  try {
    const nova = (await (await fetch('/js/versao.js', { cache: 'no-store', signal: AbortSignal.timeout(10000) })).text()).match(/'(\w+)'/)?.[1];
    const livre = ['avisos', 'inicio', 'contas', 'gastos', 'graficos', 'lucro', 'obras'].includes(tela.nome) && !document.querySelector('dialog') && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName);
    // Uma vez por versão, para nunca ficar recarregando sem parar.
    if (!nova || nova === VERSAO || !livre || sessionStorage.getItem('obra.recarregou') === nova) return;
    sessionStorage.setItem('obra.recarregou', nova);
    location.reload();
  } catch { /* sem internet: fica como está */ }
}
const buscarNovidades = espera => {
  if (document.visibilityState !== 'visible' || !nuvem.codigo() || Date.now() - ultima < espera) return;
  ultima = Date.now();
  nuvem.atualizar();
  conferirVersao();
};
// Olhar a tela de avisos conta como ver as notificações.
function verNotificacoes() {
  if (!MODO_EXEMPLO && tela.nome === 'avisos' && document.visibilityState === 'visible') zerarNumero();
}
document.addEventListener('visibilitychange', verNotificacoes);
navigator.serviceWorker?.addEventListener('message', e => {
  if (MODO_EXEMPLO) return;
  // Tocou na notificação: vai para os avisos, sem perder o que estiver preenchendo.
  if (e.data === 'abrir' && ['inicio', 'contas', 'gastos', 'graficos', 'lucro', 'obras', 'celular'].includes(tela.nome) && !document.querySelector('dialog')) ir('avisos');
  else verNotificacoes();
});
document.addEventListener('visibilitychange', () => { buscarNovidades(30_000); if (document.visibilityState === 'visible' && avisosNoCelular === 'bloqueado') verCelular(); });
addEventListener('pointerdown', () => buscarNovidades(USANDO), { passive: true });
addEventListener('online', () => nuvem.atualizar());
// O iPhone às vezes traz a tela congelada de volta, sem carregar de novo.
addEventListener('pageshow', e => { if (e.persisted) buscarNovidades(0); });
conferirVersao();
setInterval(() => { if (nuvem.situacao().pendentes) nuvem.enviar(); }, 20000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
addEventListener('hashchange', () => { const c = location.hash.match(/entrar=([^&]+)/)?.[1]; if (c && decodeURIComponent(c) !== nuvem.codigo()) entrar(c); });
