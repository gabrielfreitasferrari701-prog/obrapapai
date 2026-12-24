import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { criarLeitor, entenderNota, ErroNota } from '../lib/nota.js';
import { lerLetras } from '../lib/letras.js';
import { criarServico } from '../lib/servico.js';

const HOJE = '2026-12-24';
// Cada linha é uma lista de [texto, posição]. Assim dá para montar uma nota sem precisar de foto.
const papel = linhas => linhas.flatMap((l, i) => (Array.isArray(l) ? l : [[l, 100]]).map(([texto, x0]) => ({ texto, certeza: 0.99, w: texto.length * 12, h: 24, x: x0 + texto.length * 6, y: 40 + i * 40, ang: 0 })));

test('cupom: usa o valor a pagar, não o total antes do desconto', () => {
  const n = entenderNota(papel(['TODIMO MATERIAIS LTDA', 'CNPJ: 12.345.678/0001-90', 'DESCRICAO QTD UN', ['00123 CIMENTO CP II 50KG'].map(t => [t, 100]), [['20 SC X 39,90', 150], ['798,00', 600]],
    [['VALOR TOTAL R$', 100], ['798,00', 600]], [['DESCONTO R$', 100], ['48,00', 600]], [['VALOR A PAGAR R$', 100], ['750,00', 600]], [['Cartao de Credito', 100], ['750,00', 600]], '15/12/2026 14:32']), HOJE);
  assert.deepEqual(n, { valor: 75000, descricao: 'Cimento, 20 sacos', loja: 'Todimo Materiais', data: '2026-12-15', vence: '', forma: 'cartao', incertos: [] });
});

test('na dúvida sobre o valor, avisa', () => {
  // Total com desconto e sem "a pagar"; total menor que um item; e nenhum total escrito.
  assert.deepEqual(entenderNota(papel([[['TOTAL', 100], ['500,00', 400]], [['DESCONTO', 100], ['50,00', 400]]]), HOJE).incertos, ['valor']);
  assert.deepEqual(entenderNota(papel([[['PORTA', 100], ['900,00', 400]], [['TOTAL', 100], ['90,00', 400]]]), HOJE).incertos, ['valor']);
  assert.deepEqual(entenderNota(papel([[['Areia', 100], ['100,00', 400]], [['Brita', 100], ['250,00', 400]]]), HOJE).incertos, ['valor']);
  // Sem a palavra total, mas o último é a soma dos outros.
  const soma = entenderNota(papel([[['Areia', 100], ['100,00', 400]], [['Brita', 100], ['250,00', 400]], [['350,00', 400]]]), HOJE);
  assert.deepEqual([soma.valor, soma.incertos], [35000, []]);
});

test('dinheiro entregue e troco não confundem o total', () => {
  const n = entenderNota(papel([[['TOTAL', 100], ['445,00', 400]], [['DINHEIRO', 100], ['500,00', 400]], [['TROCO', 100], ['55,00', 400]]]), HOJE);
  assert.deepEqual([n.valor, n.forma, n.incertos], [44500, 'dinheiro', []]);
});

test('data que não existe ou que ainda não chegou é ignorada; foto sem valor dá erro', () => {
  assert.equal(entenderNota(papel(['31/02/2026', '10/01/2027', 'TOTAL 10,00']), HOJE).data, '');
  assert.throws(() => entenderNota(papel(['Bom dia']), HOJE), ErroNota);
});

test('lê uma foto de verdade, do começo ao fim', async () => {
  const n = await criarLeitor(lerLetras).ler(await readFile(new URL('./nota-inventada.jpg', import.meta.url)));
  assert.deepEqual([n.valor, n.loja, n.data, n.forma, n.incertos], [130000, 'Todimo Materiais para Construcao', '2026-12-15', 'cartao', []]);
});

test('servidor: pede o código, recusa o que não é foto e não grava nada', async () => {
  let gravou = 0;
  const armazem = { ler: async () => null, lerArquivo: async () => null, gravarSempre: async () => { gravou++; }, gravarSeIgual: async () => { gravou++; return true; } };
  const s = criarServico({ armazem, codigo: 'segredo', leitor: criarLeitor(async () => papel(['TOTAL 12,50'])) });
  const mandar = (corpo, codigo = 'segredo') => s.lerNota(new Request('http://x/api/nota', { method: 'POST', body: corpo, headers: { 'x-codigo': codigo } }));
  assert.equal((await mandar(new Uint8Array([0xff, 0xd8]), 'errado')).status, 401);
  assert.equal((await mandar('texto')).status, 400);
  const r = await mandar(new Uint8Array([0xff, 0xd8, 0xff]));
  assert.deepEqual([r.status, (await r.json()).valor, gravou], [200, 1250, 0]);
});
