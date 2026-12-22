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

const comObra = (extra, gastos = [], entradas = []) => {
  let e = N.aplicar(N.estadoVazio(), { tipo: 'obra.salvar', obra: { ...obra, ...extra } });
  gastos.forEach((g, i) => { e = N.aplicar(e, { tipo: 'gasto.salvar', gasto: gasto({ id: 'gasto-10' + i, ...g }) }); });
  entradas.forEach((x, i) => { e = N.aplicar(e, { tipo: 'entrada.salvar', entrada: { id: 'entra-10' + i, obraId: obra.id, tipo: 'parcela', data: '2026-12-01', ...x } }); });
  return e;
};
const ver = e => N.resumoObra(e.obras[0], e);

test('lucro, caixa e o que falta receber fecham', () => {
  const r = ver(comObra({ contrato: 150000 }, [{ valor: 30000 }, { valor: 20000, pago: false, data: '2026-11-02' }], [{ valor: 60000 }, { valor: 10000, recebido: false }]));
  assert.equal(r.gasto, 50000); assert.equal(r.pago, 30000); assert.equal(r.aPagar, 20000);
  assert.equal(r.recebido, 60000); assert.equal(r.faltaReceber, 90000); assert.equal(r.caixa, 30000);
  assert.equal(r.lucro, 50000); // recebe 1.500, limite de gasto 1.000
  assert.equal(ver(comObra({ contrato: 150000 }, [{ valor: 120000 }])).lucro, 30000); // passou do limite: vale o gasto real
  assert.equal(ver(comObra({ contrato: 150000, terminada: true }, [{ valor: 80000 }])).lucro, 70000);
  assert.equal(ver(comObra({}, [{ valor: 80000 }])).lucro, null);
  assert.equal(ver(comObra({ contrato: 150000 }, [], [{ valor: 170000 }])).lucro, 70000); // serviço extra
});

test('meta: dentro, atenção, fora, prejuízo e sem meta', () => {
  const nivel = (o, valor) => ver(comObra(o, [{ valor }])).situacao;
  assert.equal(nivel({}, 50000).nivel, 'dentro');
  assert.equal(nivel({ pronto: 45 }, 50000).nivel, 'dentro');
  assert.equal(nivel({ pronto: 30 }, 50000).nivel, 'atencao');
  assert.equal(nivel({}, 95000).nivel, 'atencao');
  assert.equal(nivel({ pronto: 100 }, 100000).nivel, 'dentro');
  assert.equal(nivel({}, 100001).nivel, 'fora');
  assert.equal(nivel({ contrato: 90000 }, 95000).titulo, 'Dando prejuízo');
  assert.equal(nivel({ orcamento: 0 }, 5000).nivel, 'sem');
});

test('dados da primeira versão continuam abrindo', () => {
  const velho = { v: 1, obras: [{ ...obra, terminada: false }], gastos: [{ ...gasto(), pago: true, loja: '', descricao: '', etapa: '', vence: '', foto: '' }], copia: '2026-12-22' };
  const e = N.completar(velho);
  assert.equal(ver(e).gasto, 35000);
  const novo = N.aplicar(velho, { tipo: 'obra.salvar', obra: { ...obra, contrato: 500, local: 'Rua 7' } });
  assert.equal(novo.gastos.length, 1); assert.equal(novo.copia, '2026-12-22');
  // aparelho ainda na versão antiga não apaga os campos novos
  const o = N.aplicar(novo, { tipo: 'obra.salvar', obra: { ...obra, nome: 'Outra' } }).obras[0];
  assert.equal(o.local, 'Rua 7'); assert.equal(o.contrato, 500);
});

test('meses, lojas e planilha', () => {
  const e = comObra({ local: '=1+1' }, [{ loja: 'José' }, { loja: 'jose' }, { valor: 5000, data: '2026-11-02' }], [{ valor: 100 }]);
  const m = N.porMes(e.gastos, '2026-12-22', 3);
  assert.deepEqual(m.map(x => x.mes), ['2026-10', '2026-11', '2026-12']); assert.equal(m[1].total, 5000);
  assert.deepEqual(N.porMes([], '2027-01-31', 3).map(x => x.mes), ['2026-11', '2026-12', '2027-01']);
  assert.equal(N.porLoja(e.gastos).length, 1);
  const csv = N.planilha(e, e.obras);
  assert.equal(csv.split('\r\n').length, 5); assert.match(csv, /"'=1\+1"/); assert.match(csv, /"Entrou";"1,00";"Parcela"/);
  const r = N.resumo(e.gastos, 100000, '2026-12-22');
  assert.equal(r.total, 75000); assert.equal(r.pago + r.aPagar, r.total); assert.equal(r.sobra, 25000);
  assert.match(N.textoWhats(e.obras[0], e.gastos, '2026-12-22'), /Total gasto/);
});

test('parcelas: não perdem centavo, caem no mesmo dia e só contam como pagas quando pagas', () => {
  const p = N.dividir(100000, 3, '2026-01-31', true);
  assert.deepEqual(p.map(x => x.valor), [33334, 33333, 33333]);
  assert.deepEqual(p.map(x => x.vence), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(N.somarMeses('2026-12-22', 1), '2027-01-22');
  let e = comObra({}, [{ valor: 100000, parcelas: p, forma: 'cartao' }, { valor: 500, pago: false }]);
  let g = e.gastos[0];
  assert.equal(g.pago, false); assert.equal(g.vence, '2026-02-28'); assert.equal(N.devendo(g), 66666);
  assert.deepEqual(N.contasAPagar(e.gastos).map(c => c.i), [1, 2, -1]);
  const r = N.resumo(e.gastos, 0, '2026-12-22');
  assert.equal(r.total, 100500); assert.equal(r.aPagar, 67166); assert.equal(r.pago, 33334); assert.equal(ver(e).aPagar, 67166);
  for (const i of [1, 2]) e = N.aplicar(e, { tipo: 'gasto.salvar', gasto: N.pagar(e.gastos[0], i) });
  assert.equal(e.gastos[0].pago, true); assert.equal(e.gastos[0].vence, '');
  assert.throws(() => comObra({}, [{ valor: 100001, parcelas: p }]), /somam/);
  assert.throws(() => comObra({}, [{ valor: 33334, parcelas: p.slice(0, 1) }]));
});

test('avisos: cada conta cai no grupo certo, inclusive na virada do ano', () => {
  const dias = ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-06', '2027-01-07', '2027-01-29', '2027-01-30', ''];
  const g = N.separarAvisos(dias.map(vence => ({ vence })), '2026-12-30');
  const so = k => g[k].map(c => c.vence);
  assert.deepEqual(so('atrasadas'), ['2026-12-29']); assert.deepEqual(so('hoje'), ['2026-12-30']); assert.deepEqual(so('amanha'), ['2026-12-31']);
  assert.deepEqual(so('semana'), ['2027-01-01', '2027-01-06']); assert.deepEqual(so('mes'), ['2027-01-07', '2027-01-29']);
  assert.deepEqual(so('depois'), ['2027-01-30']); assert.deepEqual(so('semDia'), ['']);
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
