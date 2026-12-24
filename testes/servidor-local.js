// Roda o sistema no computador, com os dados só na memória: node testes/servidor-local.js
// Depois abra http://localhost:4173/#entrar=teste
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { criarServico } from '../lib/servico.js';
import { criarWhats } from '../lib/whats.js';
import { criarPush } from '../lib/push.js';
import { criarLeitor } from '../lib/nota.js';
import { lerLetras } from '../lib/letras.js';

const { headers: [{ headers: seguranca }] } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
const m = new Map();
let n = 0;
const armazem = {
  ler: async c => m.get(c) ?? null,
  lerArquivo: async c => m.get(c)?.texto ?? null,
  gravarSempre: async (c, texto) => { m.set(c, { texto, etag: String(++n) }); },
  gravarSeIgual: async (c, texto, etag) => (m.get(c)?.etag ?? null) === etag && !!m.set(c, { texto, etag: String(++n) }),
};
// O robô do WhatsApp aqui é de mentira: mostra a mensagem no terminal. A chave "errada" é recusada.
const buscar = async url => {
  const q = new URL(url).searchParams;
  console.log(`[WhatsApp]\n${q.get('text')}`);
  return new Response(q.get('apikey') === 'errada' ? 'APIKey is invalid' : 'Message queued.');
};
const s = criarServico({ codigo: 'teste', segredo: 'teste', google: 'https://docs.google.com/spreadsheets/', armazem, leitor: criarLeitor(lerLetras), whats: criarWhats({ armazem, buscar }),
  push: criarPush({ armazem, enviar: async (_, texto) => console.log(`[Notificação]\n${texto}`) }) });
const rotas = { 'GET /api/dados': s.lerDados, 'POST /api/dados': s.alterar, 'GET /api/foto': s.lerFoto, 'POST /api/foto': s.gravarFoto, 'POST /api/nota': s.lerNota,
  'GET /api/whats': s.verWhats, 'POST /api/whats': s.mudarWhats, 'POST /api/push': s.mudarPush, 'GET /api/planilha': s.planilha, 'GET /api/avisar': s.avisarDoDia };
const tipos = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

http.createServer(async (req, res) => {
  for (const h of seguranca) res.setHeader(h.key, h.value);
  const u = new URL(req.url, 'http://localhost');
  const rota = rotas[`${req.method} ${u.pathname}`];
  if (rota) {
    const corpo = req.method === 'POST' ? Buffer.concat(await Array.fromAsync(req)) : undefined;
    const r = await rota(new Request(u, { method: req.method, headers: req.headers, body: corpo }));
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(Buffer.from(await r.arrayBuffer()));
  }
  const arq = u.pathname === '/' ? '/index.html' : u.pathname;
  try {
    const corpo = await readFile(new URL('../public' + arq, import.meta.url));
    res.setHeader('Content-Type', tipos[arq.split('.').pop()] || 'application/octet-stream');
    res.end(corpo);
  } catch { res.writeHead(404).end(); }
}).listen(process.env.PORT || 4173, function () { console.log(`http://localhost:${this.address().port}/#entrar=teste`); });
