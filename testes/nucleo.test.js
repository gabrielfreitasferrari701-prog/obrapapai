import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../public/js/nucleo.js';
import { criarServico } from '../lib/servico.js';

const obra = { id: 'obra-001', nome: 'Casa', orcamento: 100000 };
const gasto = (x = {}) => ({ id: 'gasto-001', obraId: 'obra-001', valor: 35000, categoria: 'material', data: '2026-12-20', ...x });

test('lê o valor do jeito que a pessoa digita', () => {
  for (const [t, v] of [['350', 35000], ['1.500', 150000], ['1500,5', 150050], ['12.50', 1250], ['R$ 1.234,56', 123456], ['350,', 35000]]) assert.equal(N.lerValor(t), v, t);
  for (const t of ['', 'abc', '1.23.4', '-5', '1,234,5', '99999999999']) assert.equal(N.lerValor(t), null, t);
});

test('repetir o mesmo envio não duplica; valor zero e obra inexistente são recusados', () => {
  let e = N.aplicar(N.estadoVazio(), { tipo: 'obra.salvar', obra });
  const op = { tipo: 'gasto.salvar', gasto: gasto() };
  e = N.aplicar(N.aplicar(e, op), op);
  assert.equal(e.gastos.length, 1);
  assert.throws(() => N.aplicar(e, { tipo: 'gasto.salvar', gasto: gasto({ valor: 0 }) }));
  assert.throws(() => N.aplicar(e, { tipo: 'gasto.salvar', gasto: gasto({ obraId: 'outra-obra' }) }));
  assert.throws(() => N.aplicar(e, { tipo: 'gasto.salvar', gasto: gasto({ data: '2026-02-31' }) }));
  assert.throws(() => N.aplicar(e, { tipo: 'obra.apagar', id: 'obra-001' }));
});

test('as contas fecham', () => {
  const l = [gasto(), gasto({ valor: 80000, pago: false, vence: '2026-12-30' }), gasto({ valor: 5000, data: '2026-11-02', loja: 'José' }), gasto({ valor: 1, loja: 'jose' })];
  const r = N.resumo(l.map(g => ({ pago: true, loja: '', ...g })), 100000, '2026-12-22');
  assert.equal(r.total, 120001); assert.equal(r.pago + r.aPagar, r.total); assert.equal(r.sobra, -20001); assert.equal(r.mes, 115001);
  const m = N.porMes(l, '2026-12-22', 3);
  assert.deepEqual(m.map(x => x.mes), ['2026-10', '2026-11', '2026-12']); assert.equal(m[1].total, 5000);
  assert.deepEqual(N.porMes(l, '2027-01-31', 3).map(x => x.mes), ['2026-11', '2026-12', '2027-01']);
  assert.equal(N.porLoja(l.map(g => ({ loja: '', ...g }))).length, 1);
  assert.match(N.planilha([gasto({ descricao: '=1+1', loja: '' })]), /"'=1\+1"/);
});

function memoria() {
  const m = new Map(); let n = 0;
  return {
    m, atraso: null,
    async ler(c) { const x = m.get(c); if (this.atraso) await this.atraso(); return x && { ...x }; },
    async lerArquivo(c) { return m.get(c)?.texto ?? null; },
    async gravarSempre(c, texto) { m.set(c, { texto, etag: String(++n) }); },
    async gravarSeIgual(c, texto, etag) { if ((m.get(c)?.etag ?? null) !== etag) return false; m.set(c, { texto, etag: String(++n) }); return true; },
  };
}
const pedir = (op, codigo = 'segredo') => new Request('http://x/api/dados', { method: 'POST', headers: { 'x-codigo': codigo }, body: JSON.stringify(op) });

test('servidor exige o código, e fica fechado se ele não foi configurado', async () => {
  const s = criarServico({ armazem: memoria(), codigo: 'segredo' });
  assert.equal((await s.lerDados(new Request('http://x'))).status, 401);
  assert.equal((await s.alterar(pedir({}, 'errado'))).status, 401);
  assert.equal((await criarServico({ armazem: memoria(), codigo: undefined }).lerDados(new Request('http://x'))).status, 401);
});

test('dois celulares gravando juntos: nenhum gasto se perde', async () => {
  const a = memoria(), s = criarServico({ armazem: a, codigo: 'segredo' });
  await s.alterar(pedir({ tipo: 'obra.salvar', obra }));
  a.atraso = () => new Promise(r => setTimeout(r, 5));
  const rs = await Promise.all([1, 2, 3].map(i => s.alterar(pedir({ tipo: 'gasto.salvar', gasto: gasto({ id: 'gasto-00' + i }) }))));
  assert.ok(rs.every(r => r.status === 200));
  assert.equal(JSON.parse(a.m.get('dados.json').texto).gastos.length, 3);
  assert.equal((await s.alterar(pedir({ tipo: 'gasto.salvar', gasto: gasto({ valor: -1 }) }))).status, 400);
});

test('foto: só aceita JPEG', async () => {
  const s = criarServico({ armazem: memoria(), codigo: 'segredo' });
  const env = (b, id = 'foto-001') => s.gravarFoto(new Request('http://x/api/foto?id=' + id, { method: 'POST', headers: { 'x-codigo': 'segredo' }, body: b }));
  assert.equal((await env(Buffer.from([0xff, 0xd8, 1]))).status, 200);
  assert.equal((await env(Buffer.from('<svg>'))).status, 400);
  assert.equal((await env(Buffer.from([0xff, 0xd8]), '../dados')).status, 400);
});
