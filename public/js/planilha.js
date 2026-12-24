// Planilha ao vivo: lê do servidor tudo que foi lançado, de qualquer aparelho. Só mostra, não muda nada.
import { abasPlanilha, completar, dataIso, dinheiro, dataBr, SEM_DATA, somar, devendo } from './nucleo.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHAVE = 'obra.codigo', ESPERA = 5 * 60_000, PARADO = 15 * 60_000;
let abas = [], qual = 0, anterior = '', ultimaMexida = Date.now(), ultimaLeitura = 0, lendo = false;

const chamar = url => fetch(url, { headers: { 'x-codigo': localStorage.getItem(CHAVE) || '' }, signal: AbortSignal.timeout(25000) });
const dizer = (texto, falha) => { $('#estado').textContent = texto; $('#estado').classList.toggle('falha', !!falha); };

/* ---------- Fotos: cada uma é buscada uma vez, quando aparece na tela ---------- */
const fotos = new Map();
function foto(id) {
  if (!fotos.has(id)) {
    const p = chamar('/api/foto?id=' + encodeURIComponent(id)).then(async r => {
      if (!r.ok) throw new Error('foto');
      return URL.createObjectURL(await r.blob());
    });
    p.catch(() => fotos.delete(id));
    fotos.set(id, p);
  }
  return fotos.get(id);
}
const vigia = new IntersectionObserver(vistas => {
  for (const { target: b, isIntersecting } of vistas) {
    if (!isIntersecting) continue;
    vigia.unobserve(b);
    foto(b.dataset.foto).then(f => { b.innerHTML = `<img src="${f}" alt="Foto da nota. Toque para ampliar">`; }, () => { b.textContent = 'A foto não abriu'; });
  }
}, { root: $('#tabela'), rootMargin: '300px' });

/* ---------- Tabela ---------- */
function celula(v, { tipo }) {
  if (tipo === 'dinheiro') return `<td class="dinheiro">${v === '' ? '' : dinheiro(v)}</td>`;
  if (tipo === 'data') return `<td>${dataBr(v) || SEM_DATA}</td>`;
  if (tipo === 'foto') return v ? `<td class="foto"><button type="button" data-foto="${esc(v)}">Abrindo…</button></td>` : '<td></td>';
  return `<td class="${String(v).length > 30 ? 'longo' : ''}">${esc(v)}</td>`;
}

function desenhar() {
  $('#abas').innerHTML = abas.map((a, i) => `<button type="button" data-aba="${i}" ${i === qual ? 'aria-current="page"' : ''}>${a.nome} (${a.linhas.length})</button>`).join('');
  const { colunas, linhas } = abas[qual];
  vigia.disconnect();
  $('#tabela').innerHTML = linhas.length
    ? `<table><thead><tr>${colunas.map(c => `<th scope="col">${c.nome}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((v, i) => celula(v, colunas[i])).join('')}</tr>`).join('')}</tbody></table>`
    : '<p class="vazio">Nada aqui ainda. O que for lançado no site aparece nesta tela.</p>';
  document.querySelectorAll('[data-foto]').forEach(b => vigia.observe(b));
}

async function atualizar() {
  if (lendo || !localStorage.getItem(CHAVE)) return;
  lendo = true;
  $('#atualizar').disabled = true;
  try {
    const r = await chamar('/api/dados');
    if (r.status === 401) return pedirCodigo(true);
    if (!r.ok) throw new Error('servidor');
    const corpo = await r.text();
    ultimaLeitura = Date.now();
    if (corpo !== anterior) {
      anterior = corpo;
      const e = completar(JSON.parse(corpo));
      abas = abasPlanilha(e);
      $('#somas').innerHTML = [['Saiu', somar(e.gastos)], ['Entrou', somar(e.entradas.filter(x => x.recebido))], ['Falta pagar', e.gastos.reduce((t, g) => t + devendo(g), 0)]]
        .map(([t, v]) => `<span>${t}: <b>${dinheiro(v)}</b></span>`).join('');
      desenhar();
    }
    prepararGoogle().catch(() => {});
    dizer('Atualizada às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  } catch {
    dizer(anterior ? 'Sem conexão. Mostrando o que já tinha carregado.' : 'Não consegui carregar. Confira a internet.', true);
  } finally {
    lendo = false;
    $('#atualizar').disabled = false;
  }
}

// O endereço da planilha do Google e a ligação só de leitura vêm do servidor.
let ligacao = '';
async function prepararGoogle() {
  if (ligacao) return;
  const r = await chamar('/api/planilha');
  if (!r.ok) return;
  const g = await r.json();
  ligacao = g.ligacao;
  $('#ligar').hidden = $('#google').hidden = !/^https:\/\/docs\.google\.com\//.test(g.google);
  if (!$('#google').hidden) $('#google').href = g.google;
}

function pedirCodigo(errado) {
  anterior = '';
  $('#abas').innerHTML = $('#somas').innerHTML = '';
  dizer('Falta entrar');
  $('#tabela').innerHTML = `<form><label for="cod">${errado ? 'Esse código não funcionou. Cole o link inteiro.' : 'Cole aqui o link de entrada do site'}</label><input id="cod" autocomplete="off" autocapitalize="off" required><button class="principal">Entrar</button></form>`;
  $('form').onsubmit = ev => { ev.preventDefault(); entrar($('#cod').value.trim().split('entrar=').pop()); };
}
function entrar(codigo) {
  try { codigo = decodeURIComponent(codigo); } catch { /* usa como veio */ }
  localStorage.setItem(CHAVE, codigo);
  atualizar();
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('button');
  if (b?.dataset.aba) { qual = +b.dataset.aba; desenhar(); $('#tabela').scrollTo(0, 0); }
  if (b?.dataset.foto) {
    const f = await foto(b.dataset.foto).catch(() => null);
    if (!f) return;
    const d = document.createElement('dialog');
    d.className = 'ampliada';
    d.innerHTML = `<img src="${f}" alt="Foto da nota"><button type="button">Fechar</button>`;
    d.onclick = () => d.close();
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  }
});
$('#atualizar').onclick = atualizar;
$('#copia').onclick = async () => {
  if (!anterior) await atualizar();
  if (!anterior) return dizer('Entre primeiro para baixar a cópia.', true);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([anterior], { type: 'application/json' }));
  a.download = `copia-obras-${dataIso()}.json`;
  a.click();
};
$('#copiar').onclick = async () => {
  try { await navigator.clipboard.writeText(ligacao); dizer('Ligação copiada. Agora cole na planilha do Google.'); } catch { prompt('Copie a ligação:', ligacao); }
};

// Lê sozinha a cada 5 minutos, mas descansa se ninguém está olhando, para não gastar o plano grátis.
for (const t of ['pointermove', 'keydown', 'scroll', 'touchstart']) addEventListener(t, () => {
  const estavaParado = Date.now() - ultimaMexida > PARADO;
  ultimaMexida = Date.now();
  if (estavaParado) atualizar();
}, { passive: true, capture: true });
setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - ultimaMexida < PARADO) atualizar(); }, ESPERA);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  ultimaMexida = Date.now();
  if (Date.now() - ultimaLeitura > 30_000) atualizar();
});

const doLink = location.hash.match(/entrar=([^&]+)/)?.[1];
if (doLink) entrar(doLink); else if (localStorage.getItem(CHAVE)) atualizar(); else pedirCodigo();
