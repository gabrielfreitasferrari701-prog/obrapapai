// Acha e lê as linhas escritas numa foto, aqui mesmo no servidor: sem serviço de fora, sem chave e sem custo.
// Usa os modelos abertos PP-OCRv6 (licença Apache 2.0, em modelos/).
import { readFile } from 'node:fs/promises';
import ort from 'onnxruntime-node';
import sharp from 'sharp';

const modelo = nome => new URL(`../modelos/${nome}`, import.meta.url);
const LADO = 1600, ALTURA = 48, TINTA = 0.3, CERTEZA_CAIXA = 0.5, FOLGA = 1.6, CERTEZA_LINHA = 0.5;
// O modelo conhece 18 mil sinais, quase todos chineses. Só valem os que aparecem em nota brasileira.
const USADAS = /^[\x20-\x7eÀ-ÖØ-öø-ÿºª°²³·–—´`]$/;

let preparo;
const preparar = () => (preparo ||= (async () => {
  const opcoes = { enableCpuMemArena: false, intraOpNumThreads: 2 };
  const [achar, ler, letras] = await Promise.all([
    ort.InferenceSession.create(await readFile(modelo('PP-OCRv6_det_small.onnx')), opcoes),
    ort.InferenceSession.create(await readFile(modelo('PP-OCRv6_rec_small.onnx')), opcoes),
    readFile(modelo('letras.txt'), 'utf8'),
  ]);
  // Posição 0 é "nada" e a última é o espaço.
  const sinais = ['', ...letras.replace(/\n$/, '').split('\n'), ' '];
  return { achar, ler, sinais, uteis: sinais.flatMap((s, i) => (i === 0 || USADAS.test(s) ? [i] : [])) };
})().catch(e => { preparo = undefined; throw e; }));

const rodar = async (sessao, dados, dims) => (await sessao.run({ [sessao.inputNames[0]]: new ort.Tensor('float32', dados, dims) }))[sessao.outputNames[0]];

/* ---------- Achar as linhas ---------- */

async function mapaDeTinta(sessao, foto) {
  const escala = Math.min(1, LADO / Math.max(foto.width, foto.height));
  const w = Math.max(32, Math.round((foto.width * escala) / 32) * 32), h = Math.max(32, Math.round((foto.height * escala) / 32) * 32);
  const px = await sharp(foto.data, { raw: { width: foto.width, height: foto.height, channels: 3 } }).resize(w, h, { fit: 'fill' }).raw().toBuffer();
  const n = w * h, entrada = new Float32Array(n * 3);
  // O modelo foi treinado com as cores na ordem azul, verde, vermelho.
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) entrada[c * n + i] = px[i * 3 + 2 - c] / 127.5 - 1;
  return { mapa: (await rodar(sessao, entrada, [1, 3, h, w])).data, w, h };
}

const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function contorno(pontos) {
  pontos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const metade = lista => {
    const r = [];
    for (const p of lista) { while (r.length > 1 && cruz(r.at(-2), r.at(-1), p) <= 0) r.pop(); r.push(p); }
    return r.slice(0, -1);
  };
  return [...metade(pontos), ...metade([...pontos].reverse())];
}

// Menor retângulo, mesmo torto, em volta de um grupo de pontos. O ângulo fica entre -45 e 45 graus.
function retangulo(pontos) {
  const borda = contorno(pontos);
  let melhor;
  for (let i = 0; i < borda.length; i++) {
    const a = borda[i], b = borda[(i + 1) % borda.length];
    let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    ang -= Math.round(ang / (Math.PI / 2)) * (Math.PI / 2);
    const c = Math.cos(ang), s = Math.sin(ang);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of borda) {
      const u = x * c + y * s, v = y * c - x * s;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!melhor || area < melhor.area) melhor = { area, ang, w: u1 - u0, h: v1 - v0, x: ((u0 + u1) * c - (v0 + v1) * s) / 2, y: ((u0 + u1) * s + (v0 + v1) * c) / 2 };
  }
  return melhor;
}

function acharCaixas({ mapa, w, h }, foto) {
  const visto = new Uint8Array(w * h), caixas = [], fx = foto.width / w, fy = foto.height / h;
  for (let inicio = 0; inicio < mapa.length; inicio++) {
    if (visto[inicio] || mapa[inicio] <= TINTA) continue;
    const pilha = [inicio], pontos = [];
    let soma = 0, total = 0;
    visto[inicio] = 1;
    while (pilha.length) {
      const i = pilha.pop(), x = i % w, y = (i - x) / w;
      soma += mapa[i]; total++;
      let borda = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || mapa[j] <= TINTA) { borda = true; continue; }
        if (!visto[j]) { visto[j] = 1; pilha.push(j); }
      }
      if (borda) pontos.push([x * fx, y * fy]);
    }
    if (total < 12 || soma / total < CERTEZA_CAIXA || pontos.length < 4) continue;
    const r = retangulo(pontos);
    if (!r || r.w < 2 || r.h < 2) continue;
    // O modelo marca só o miolo da linha: abre a caixa para caber a letra inteira.
    const folga = (r.w * r.h * FOLGA) / (r.w + r.h);
    caixas.push({ x: r.x, y: r.y, w: r.w + folga, h: r.h + folga, ang: r.ang });
  }
  return caixas;
}

/* ---------- Ler cada linha ---------- */

function recortar(foto, { x, y, w, h, ang }, largura) {
  const n = largura * ALTURA, r = new Float32Array(n * 3), c = Math.cos(ang), s = Math.sin(ang), { data, width, height } = foto;
  for (let j = 0; j < ALTURA; j++) for (let i = 0; i < largura; i++) {
    const u = ((i + 0.5) / largura - 0.5) * w, v = ((j + 0.5) / ALTURA - 0.5) * h;
    const px = Math.min(width - 1.001, Math.max(0, x + u * c - v * s)), py = Math.min(height - 1.001, Math.max(0, y + u * s + v * c));
    const x0 = px | 0, y0 = py | 0, dx = px - x0, dy = py - y0, k = (y0 * width + x0) * 3, l = k + width * 3;
    for (let cor = 0; cor < 3; cor++) {
      const q = 2 - cor;
      const valor = (data[k + q] * (1 - dx) + data[k + 3 + q] * dx) * (1 - dy) + (data[l + q] * (1 - dx) + data[l + 3 + q] * dx) * dy;
      r[cor * n + j * largura + i] = valor / 127.5 - 1;
    }
  }
  return r;
}

async function lerCaixa({ ler, sinais, uteis }, foto, caixa) {
  const largura = Math.min(2400, Math.max(48, Math.round((ALTURA * caixa.w) / caixa.h)));
  const { data, dims: [, passos, classes] } = await rodar(ler, recortar(foto, caixa, largura), [1, 3, ALTURA, largura]);
  let texto = '', soma = 0, letras = 0, anterior = 0;
  for (let t = 0; t < passos; t++) {
    let melhor = 0, p = -1;
    for (const i of uteis) { const v = data[t * classes + i]; if (v > p) { p = v; melhor = i; } }
    if (melhor && melhor !== anterior) { texto += sinais[melhor]; soma += p; letras++; }
    anterior = melhor;
  }
  return { ...caixa, texto: texto.trim(), certeza: letras ? soma / letras : 0 };
}

const abrir = async (bytes, girar) => {
  const { data, info } = await sharp(bytes, { limitInputPixels: 50_000_000 }).rotate(girar).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};

async function lerFoto(m, foto) {
  const caixas = acharCaixas(await mapaDeTinta(m.achar, foto), foto).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 150);
  const trechos = [];
  for (const c of caixas) trechos.push(await lerCaixa(m, foto, c));
  return { deitada: caixas.filter(c => c.h > c.w * 1.5).length > caixas.length / 2, trechos: trechos.filter(t => t.texto && t.certeza >= CERTEZA_LINHA) };
}

const peso = r => r.trechos.reduce((t, x) => t + x.texto.length * x.certeza, 0);

// Devolve os trechos lidos: texto, certeza (0 a 1) e onde estão na foto.
export async function lerLetras(bytes) {
  const m = await preparar();
  const direita = await lerFoto(m, await abrir(bytes));
  if (!direita.deitada) return direita.trechos;
  // Foto tirada com a nota deitada: tenta virar para os dois lados e fica com o que se lê melhor.
  const viradas = [];
  for (const g of [90, 270]) viradas.push(await lerFoto(m, await abrir(bytes, g)));
  return viradas.sort((a, b) => peso(b) - peso(a))[0].trechos;
}
