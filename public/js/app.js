import {
  CATEGORIAS, ETAPAS, nomeCategoria, nomeEtapa, lerValor, dinheiro, dinheiroCurto, paraCampo, dataIso, somarDias, dataBr,
  somar, maisNovos, agrupar, resumo, porMes, porLoja, planilha, textoWhats,
} from './nucleo.js';
import { criarNuvem } from './nuvem.js';
import { exemplo } from './exemplo.js';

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
  outro: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
  inicio: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  mais: '<path d="M12 4v16M4 12h16"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  trocar: '<path d="M6 9l6 6 6-6"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>',
  certo: '<path d="M5 12.500 10 17.500 19.500 7"/>',
};
const icone = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[n] || TRACOS.outro}</svg>`;

/* ---------- Estado da tela ---------- */
const nuvem = criarNuvem({ demo: MODO_EXEMPLO ? exemplo() : null, avisar: aoMudarNuvem });
let tela = { nome: 'inicio' };
let filtro = { busca: '', categoria: '', mes: '', soAPagar: false };
let periodo = 'tudo';
let obraId = localStorage.getItem('obra.atual') || '';

const obras = () => nuvem.estado().obras;
const obraAtual = () => obras().find(o => o.id === obraId) || obras().find(o => !o.terminada) || obras()[0];
const gastosDaObra = () => nuvem.estado().gastos.filter(g => g.obraId === obraAtual()?.id);

function ir(nome, extra = {}) {
  tela = { nome, ...extra };
  history.pushState(tela, '');
  desenhar();
  scrollTo(0, 0);
}
addEventListener('popstate', e => { tela = e.state || { nome: 'inicio' }; desenhar(); });
const voltar = () => history.back();

function aoMudarNuvem(o, msg) {
  if (o === 'codigo') { tela = { nome: 'entrar', errado: !!nuvem.codigo() }; return desenhar(); }
  if (o === 'recusado') avisar(msg || 'Um lançamento foi recusado.');
  // Não redesenha por cima de quem está digitando.
  if (['inicio', 'gastos', 'graficos', 'obras'].includes(tela.nome) && document.activeElement?.id !== 'busca') desenhar();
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

function tentar(fn) {
  try { fn(); return true; } catch (e) { avisar(e.message); return false; }
}

/* ---------- Pedaços ---------- */
const quando = iso => {
  const hoje = dataIso();
  return iso === hoje ? 'Hoje' : iso === somarDias(hoje, -1) ? 'Ontem' : dataBr(iso);
};
const nomeMes = (mes, curto) => {
  const [a, m] = mes.split('-').map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', curto ? { month: 'short' } : { month: 'long', year: 'numeric' }).replace('.', '');
  return s[0].toUpperCase() + s.slice(1);
};

const linhaGasto = g => `
  <button class="gasto" data-gasto="${g.id}">
    <span class="bola">${icone(g.categoria)}</span>
    <span class="meio"><b>${esc(g.descricao || nomeCategoria(g.categoria))}</b>
      <small>${quando(g.data)}${g.loja ? ' · ' + esc(g.loja) : ''}</small></span>
    <span class="fim"><b>${dinheiro(g.valor)}</b>${g.pago ? '' : '<small class="falta">Falta pagar</small>'}</span>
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

function avisoRede() {
  if (MODO_EXEMPLO) return '<div class="faixa">Exemplo com dados inventados. Nada aqui fica salvo.</div>';
  const { pendentes, semRede } = nuvem.situacao();
  if (!semRede) return '';
  return `<div class="faixa">Sem internet. ${pendentes ? `${pendentes === 1 ? '1 lançamento está guardado' : pendentes + ' lançamentos estão guardados'} no celular e ${pendentes === 1 ? 'vai' : 'vão'} sozinho${pendentes === 1 ? '' : 's'} quando voltar.` : 'Pode lançar assim mesmo.'}</div>`;
}

function moldura(miolo) {
  const o = obraAtual();
  const aba = (n, i, t) => `<button data-ir="${n}" ${tela.nome === n ? 'aria-current="page"' : ''}>${icone(i)}<span>${t}</span></button>`;
  return `
    <header><button class="obra" data-ir="obras"><small>Obra</small><b>${esc(o.nome)}</b>${icone('trocar')}</button></header>
    ${avisoRede()}
    <main>${miolo}</main>
    <div class="rodape">
      <button class="lancar" data-ir="lancar">${icone('mais')}Lançar gasto</button>
      <nav aria-label="Telas">${aba('inicio', 'inicio', 'Início')}${aba('gastos', 'lista', 'Gastos')}${aba('graficos', 'grafico', 'Gráficos')}</nav>
    </div>`;
}

/* ---------- Telas ---------- */
const telas = {
  entrar() {
    app.innerHTML = `<main class="sozinha"><img src="/icone.svg" alt="" width="88" height="88"><h1>Gastos da Obra</h1>
      <p>${tela.errado ? 'Esse código não funcionou. Confira se copiou inteiro.' : 'Para entrar, toque no link que você recebeu. Se preferir, cole o link ou o código aqui.'}</p>
      <form><label for="cod">Link ou código</label><input id="cod" autocomplete="off" autocapitalize="off" required><button class="principal">Entrar</button></form></main>`;
    $('form').onsubmit = e => {
      e.preventDefault();
      const v = $('#cod').value.trim();
      entrar(v.includes('entrar=') ? v.split('entrar=')[1] : v);
    };
  },

  inicio() {
    const hoje = dataIso(), o = obraAtual(), lista = gastosDaObra(), r = resumo(lista, o.orcamento, hoje);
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
      ${r.contas.length ? `<section><h2>Falta pagar</h2>${r.contas.slice(0, 5).map(g => `
        <div class="conta"><button class="nome" data-gasto="${g.id}"><b>${esc(g.descricao || nomeCategoria(g.categoria))}</b>
          <small class="${g.vence && g.vence < hoje ? 'atrasada' : ''}">${dinheiro(g.valor)}${g.vence ? (g.vence < hoje ? ' · venceu ' : g.vence === hoje ? ' · vence ' : ' · até ') + (g.vence === hoje ? 'hoje' : dataBr(g.vence)) : ''}</small></button>
          <button class="paguei" data-paguei="${g.id}">${icone('certo')}Paguei</button></div>`).join('')}
        ${r.contas.length > 5 ? `<button class="claro" data-apagar-todas>Ver as ${r.contas.length} contas</button>` : ''}</section>` : ''}
      ${lista.length ? `<section><h2>Onde foi o dinheiro</h2>${barras(agrupar(lista, g => g.categoria).slice(0, 4), x => nomeCategoria(x.id), r.total, 'categoria')}
        <button class="claro" data-ir="graficos">Ver todos os gráficos</button></section>
      <section><h2>Últimos gastos</h2>${maisNovos([...lista].reverse()).slice(0, 5).map(linhaGasto).join('')}</section>
      <button class="whats" data-whats>Mandar resumo no WhatsApp</button>` : ''}`);
  },

  gastos() {
    const todos = maisNovos([...gastosDaObra()].reverse());
    const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const pintar = () => {
      const q = plano(filtro.busca.trim());
      const lista = todos.filter(g => (!filtro.categoria || g.categoria === filtro.categoria) && (!filtro.mes || g.data.startsWith(filtro.mes)) &&
        (!filtro.soAPagar || !g.pago) && (!q || plano(`${g.descricao} ${g.loja} ${nomeCategoria(g.categoria)} ${nomeEtapa(g.etapa)}`).includes(q)));
      const meses = [...new Set(lista.map(g => g.data.slice(0, 7)))];
      $('#lista').innerHTML = `<p class="soma"><span>${lista.length === 1 ? '1 gasto' : lista.length + ' gastos'}</span><b>${dinheiro(somar(lista))}</b></p>` +
        (lista.length ? meses.map(m => {
          const doMes = lista.filter(g => g.data.startsWith(m));
          return `<h2 class="mes"><span>${nomeMes(m)}</span><span>${dinheiro(somar(doMes))}</span></h2>${doMes.map(linhaGasto).join('')}`;
        }).join('') : '<p class="vazio">Nenhum gasto aqui.</p>');
    };
    const opc = (v, t, atual) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${esc(t)}</option>`;
    const meses = [...new Set([...todos.map(g => g.data.slice(0, 7)), ...(filtro.mes ? [filtro.mes] : [])])];
    app.innerHTML = moldura(`<h1 class="titulo">Gastos</h1>
      <div class="filtros"><input id="busca" type="search" placeholder="Procurar" aria-label="Procurar" value="${esc(filtro.busca)}">
        <select id="fcat" aria-label="Com o quê">${opc('', 'Todos os tipos', filtro.categoria)}${CATEGORIAS.map(([k, t]) => opc(k, t, filtro.categoria)).join('')}</select>
        <select id="fmes" aria-label="Mês">${opc('', 'Todos os meses', filtro.mes)}${meses.map(m => opc(m, nomeMes(m), filtro.mes)).join('')}</select>
        <label class="marca"><input type="checkbox" id="fpagar" ${filtro.soAPagar ? 'checked' : ''}>Só o que falta pagar</label></div>
      <div id="lista"></div>
      ${todos.length ? '<button class="claro" data-planilha>Baixar planilha para Excel</button>' : ''}`);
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
    const total = somar(lista), meses = porMes(todos, hoje), maior = Math.max(...meses.map(m => m.total), 1);
    const etapas = agrupar(lista, g => g.etapa), lojas = porLoja(lista).slice(0, 5);
    const chip = (v, t) => `<button data-periodo="${v}" aria-pressed="${periodo === v}">${t}</button>`;
    app.innerHTML = moldura(`<h1 class="titulo">Gráficos</h1>
      ${!todos.length ? '<p class="vazio">Os gráficos aparecem depois do primeiro gasto.</p>' : `
      <section><h2>Gasto por mês</h2><p class="ajuda">Toque num mês para ver os gastos dele.</p>
        <div class="colunas">${meses.map(m => `<button data-mes="${m.mes}" aria-label="${nomeMes(m.mes)}: ${dinheiro(m.total)}">
          <span class="topo">${m.total ? dinheiroCurto(m.total) : ''}</span><i style="height:${m.total ? Math.max(2, (m.total * 150) / maior) : 0}px"></i><span class="pe">${nomeMes(m.mes, true)}</span></button>`).join('')}</div></section>
      <div class="periodo" role="group" aria-label="Período">${chip('tudo', 'Obra toda')}${chip('mes', 'Este mês')}${chip('d30', '30 dias')}</div>
      <p class="soma"><span>Total</span><b>${dinheiro(total)}</b></p>
      ${lista.length ? `<section><h2>Com o que foi</h2>${barras(agrupar(lista, g => g.categoria), x => nomeCategoria(x.id), total)}</section>
        ${etapas.some(e => e.id) ? `<section><h2>Por etapa da obra</h2>${barras(etapas, x => nomeEtapa(x.id), total)}</section>` : ''}
        ${lojas.length ? `<section><h2>Quem mais recebeu</h2>${barras(lojas, x => x.nome, total)}</section>` : ''}`
        : '<p class="vazio">Nenhum gasto nesse período.</p>'}`}`);
  },

  lancar() {
    const antigo = tela.id && nuvem.estado().gastos.find(g => g.id === tela.id);
    if (tela.id && !antigo) { tela = { nome: 'inicio' }; return desenhar(); }
    const hoje = dataIso(), ontem = somarDias(hoje, -1);
    const g = antigo ? { ...antigo } : { id: novoId(), obraId: obraAtual().id, valor: 0, categoria: '', data: hoje, descricao: '', loja: '', etapa: '', pago: true, vence: '', foto: '' };
    let fotoNova = null;
    const lojas = [...new Set(nuvem.estado().gastos.map(x => x.loja).filter(Boolean))].slice(-40);
    app.innerHTML = `
      <header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antigo ? 'Mudar gasto' : 'Lançar gasto'}</h1></header>
      <main><form id="fg" novalidate autocomplete="off">
        <label class="grande" for="valor">Quanto foi?</label>
        <div class="valor"><span>R$</span><input id="valor" inputmode="decimal" placeholder="0" value="${paraCampo(g.valor)}"></div>
        <p class="eco" id="eco"></p>
        <fieldset><legend class="grande">Com o quê?</legend><div class="tipos">${CATEGORIAS.map(([k, t]) =>
          `<label><input type="radio" name="categoria" value="${k}" ${g.categoria === k ? 'checked' : ''}><span>${icone(k)}${t}</span></label>`).join('')}</div></fieldset>
        <label for="descricao">O que foi? <em>se quiser</em></label>
        <input id="descricao" maxlength="120" placeholder="Ex.: 10 sacos de cimento" value="${esc(g.descricao)}">
        <label for="loja">Loja ou pessoa <em>se quiser</em></label>
        <input id="loja" maxlength="60" list="lojas" placeholder="Ex.: Depósito São José" value="${esc(g.loja)}">
        <datalist id="lojas">${lojas.map(l => `<option value="${esc(l)}">`).join('')}</datalist>
        <fieldset><legend>Quando?</legend><div class="opcoes">
          <label><input type="radio" name="dia" value="${hoje}" ${g.data === hoje ? 'checked' : ''}><span>Hoje</span></label>
          <label><input type="radio" name="dia" value="${ontem}" ${g.data === ontem ? 'checked' : ''}><span>Ontem</span></label>
          <label><input type="radio" name="dia" value="outro" ${g.data !== hoje && g.data !== ontem ? 'checked' : ''}><span>Outro dia</span></label></div>
          <input type="date" id="data" aria-label="Dia do gasto" value="${g.data}" max="2100-12-31"></fieldset>
        <fieldset><legend>Já pagou?</legend><div class="opcoes">
          <label><input type="radio" name="pago" value="sim" ${g.pago ? 'checked' : ''}><span>Já paguei</span></label>
          <label><input type="radio" name="pago" value="nao" ${g.pago ? '' : 'checked'}><span>Vou pagar depois</span></label></div>
          <div id="caixaVence"><label for="vence">Pagar até que dia? <em>se quiser</em></label><input type="date" id="vence" value="${g.vence}"></div></fieldset>
        <label for="etapa">Etapa da obra <em>se quiser</em></label>
        <select id="etapa"><option value="">Não sei / geral</option>${ETAPAS.map(([k, t]) => `<option value="${k}" ${g.etapa === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <label class="foto">${icone('camera')}<span id="textoFoto">${g.foto ? 'Trocar a foto da nota' : 'Tirar foto da nota'}</span><input type="file" id="arquivo" accept="image/*"></label>
        <div id="previa"></div>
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
    };
    f.oninput = atualizar;
    atualizar();
    const mostrarFoto = src => { $('#previa').innerHTML = `<img src="${src}" alt="Foto da nota">`; };
    if (g.foto) nuvem.foto(g.foto).then(s => $('#previa') && mostrarFoto(s)).catch(() => { if ($('#previa')) $('#previa').textContent = 'A foto não abriu agora. Tente com internet.'; });
    $('#arquivo').onchange = async e => {
      const arq = e.target.files[0];
      if (!arq) return;
      try {
        fotoNova = { id: novoId(), dados: await encolher(arq) };
        mostrarFoto(fotoNova.dados);
        $('#textoFoto').textContent = 'Trocar a foto da nota';
      } catch { avisar('Não consegui abrir essa foto. Tente outra.'); }
    };
    f.onsubmit = e => {
      e.preventDefault();
      const valor = lerValor($('#valor').value);
      if (!valor) { avisar('Digite quanto foi o gasto.'); return $('#valor').focus(); }
      const categoria = marcado('categoria');
      if (!categoria) { avisar('Escolha com o que foi o gasto.'); return $('.tipos').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      const pago = marcado('pago') === 'sim';
      const gasto = { ...g, valor, categoria, pago, descricao: $('#descricao').value, loja: $('#loja').value, etapa: $('#etapa').value,
        data: marcado('dia') === 'outro' ? $('#data').value : marcado('dia'), vence: pago ? '' : $('#vence').value, foto: fotoNova?.id || g.foto };
      if (!tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto }, fotoNova))) return;
      voltar();
      avisar(`Salvo: ${dinheiro(valor)} em ${nomeCategoria(categoria)}`, 'Desfazer', () => {
        tentar(() => nuvem.alterar(antigo ? { tipo: 'gasto.salvar', gasto: antigo } : { tipo: 'gasto.apagar', id: g.id }));
        desenhar();
      });
    };
    if (antigo) $('[data-apagar]').onclick = async () => {
      if (!await perguntar('Apagar este gasto?', `${dinheiro(g.valor)} · ${g.descricao || nomeCategoria(g.categoria)}`, 'Sim, apagar')) return;
      if (!tentar(() => nuvem.alterar({ tipo: 'gasto.apagar', id: g.id }))) return;
      voltar();
      avisar('Gasto apagado.', 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto: antigo })); desenhar(); });
    };
    if (!antigo) $('#valor').focus();
  },

  obras() {
    const e = nuvem.estado(), atual = obraAtual();
    app.innerHTML = `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>Minhas obras</h1></header>${avisoRede()}
      <main>${[...e.obras].sort((a, b) => a.terminada - b.terminada).map(o => `<div class="cartao ${o.id === atual.id ? 'atual' : ''}">
        <button class="escolher" data-obra="${o.id}"><b>${esc(o.nome)}</b><small>${o.terminada ? 'Terminada · ' : ''}Gastou ${dinheiro(somar(e.gastos.filter(g => g.obraId === o.id)))}</small></button>
        <button class="mudar" data-editar="${o.id}" aria-label="Mudar ${esc(o.nome)}">Mudar</button></div>`).join('')}
      <button class="principal" data-ir="obra">${icone('mais')}Nova obra</button></main>`;
  },

  obra() {
    const antiga = tela.id && obras().find(o => o.id === tela.id), primeira = !obras().length;
    const vazia = antiga && !nuvem.estado().gastos.some(g => g.obraId === antiga.id);
    app.innerHTML = `${primeira ? '' : `<header class="simples"><button data-voltar>${icone('voltar')}Voltar</button><h1>${antiga ? 'Mudar obra' : 'Nova obra'}</h1></header>`}
      <main>${primeira ? '<h1 class="titulo">Vamos começar</h1><p class="ajuda">Dê um nome para a obra. Depois é só lançar os gastos.</p>' : ''}
      <form autocomplete="off"><label for="nome">Nome da obra</label><input id="nome" maxlength="60" placeholder="Ex.: Casa da rua 7" value="${esc(antiga?.nome)}">
        <label for="orc">Quanto pretende gastar no total? <em>se quiser</em></label>
        <div class="valor menor"><span>R$</span><input id="orc" inputmode="decimal" placeholder="0" value="${paraCampo(antiga?.orcamento)}"></div>
        <p class="ajuda">Com esse valor, o sistema avisa quanto ainda dá para gastar.</p>
        ${antiga ? `<label class="marca"><input type="checkbox" id="fim" ${antiga.terminada ? 'checked' : ''}>Esta obra já terminou</label>` : ''}
        <button class="principal">Salvar</button>${vazia && obras().length > 1 ? '<button type="button" class="apagar" data-apagar>Apagar esta obra</button>' : ''}</form></main>`;
    $('form').onsubmit = ev => {
      ev.preventDefault();
      const txt = $('#orc').value.trim(), orcamento = txt ? lerValor(txt) : 0;
      if (orcamento === null) return avisar('Não entendi o valor. Digite assim: 50000');
      const obra = { id: antiga?.id || novoId(), nome: $('#nome').value, orcamento, terminada: !!$('#fim')?.checked };
      if (!tentar(() => nuvem.alterar({ tipo: 'obra.salvar', obra }))) return;
      escolherObra(obra.id);
    };
    if ($('[data-apagar]')) $('[data-apagar]').onclick = async () => {
      if (await perguntar('Apagar esta obra?', antiga.nome, 'Sim, apagar') && tentar(() => nuvem.alterar({ tipo: 'obra.apagar', id: antiga.id }))) voltar();
    };
  },
};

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
  (telas[tela.nome] || telas.inicio)();
}

function escolherObra(id) {
  obraId = id;
  localStorage.setItem('obra.atual', id);
  filtro = { busca: '', categoria: '', mes: '', soAPagar: false };
  ir('inicio');
}

// Diminui a foto antes de guardar: nota legível em cerca de 200 KB.
async function encolher(arquivo) {
  const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.65);
}

app.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.ir) ir(d.ir);
  else if ('voltar' in d) voltar();
  else if (d.gasto) ir('lancar', { id: d.gasto });
  else if (d.obra) escolherObra(d.obra);
  else if (d.editar) ir('obra', { id: d.editar });
  else if (d.periodo) { periodo = d.periodo; const y = scrollY; desenhar(); scrollTo(0, y); }
  else if (d.mes || d.categoria || 'apagarTodas' in d) {
    filtro = { busca: '', categoria: d.categoria || '', mes: d.mes || '', soAPagar: 'apagarTodas' in d };
    ir('gastos');
  } else if (d.paguei) {
    const g = nuvem.estado().gastos.find(x => x.id === d.paguei);
    if (!g || !tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto: { ...g, pago: true, vence: '' } }))) return;
    desenhar();
    avisar(`Pago: ${dinheiro(g.valor)}`, 'Desfazer', () => { tentar(() => nuvem.alterar({ tipo: 'gasto.salvar', gasto: g })); desenhar(); });
  } else if ('whats' in d) open('https://wa.me/?text=' + encodeURIComponent(textoWhats(obraAtual(), gastosDaObra(), dataIso())), '_blank', 'noopener');
  else if ('planilha' in d) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([planilha(gastosDaObra())], { type: 'text/csv;charset=utf-8' }));
    a.download = `gastos-${dataIso()}.csv`;
    a.click();
  } else if ('recarregar' in d) location.reload();
});

/* ---------- Começo ---------- */
let carregou = MODO_EXEMPLO || obras().length > 0;

// O código fica no endereço de propósito: assim o atalho na tela inicial do iPhone já abre dentro do sistema.
const fixarEndereco = () => { if (!MODO_EXEMPLO && nuvem.codigo()) history.replaceState(tela, '', '#entrar=' + nuvem.codigo()); };

async function entrar(codigo) {
  nuvem.definirCodigo(decodeURIComponent(codigo.trim()));
  tela = { nome: 'inicio' };
  fixarEndereco();
  await nuvem.atualizar();
  carregou = true;
  desenhar();
}

const doLink = location.hash.match(/entrar=([^&]+)/)?.[1];
if (MODO_EXEMPLO) desenhar();
else if (doLink || nuvem.codigo()) { if (carregou) desenhar(); entrar(doLink || nuvem.codigo()); }
else desenhar();

let ultima = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !nuvem.codigo() || Date.now() - ultima < 60000) return;
  ultima = Date.now();
  nuvem.atualizar();
});
addEventListener('online', () => nuvem.atualizar());
setInterval(() => { if (nuvem.situacao().pendentes) nuvem.enviar(); }, 20000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
addEventListener('hashchange', () => { const c = location.hash.match(/entrar=([^&]+)/)?.[1]; if (c && decodeURIComponent(c) !== nuvem.codigo()) entrar(c); });
