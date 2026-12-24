import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../public/js/nucleo.js';
import { criarServico } from '../lib/servico.js';
import { versaoCerta, versaoGravada } from './versao.js';
import { criarPush } from '../lib/push.js';
import { criarWhats, lerContato } from '../lib/whats.js';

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

const comAvisos = () => {
  let e = comObra({}, [{ valor: 100000, descricao: 'Telha', parcelas: N.dividir(100000, 2, '2026-12-30') }]);
  e = N.aplicar(e, { tipo: 'aviso.salvar', aviso: { id: 'aviso-01', texto: 'Ligar para o vidraceiro', vence: '2026-12-30' } });
  return N.aplicar(e, { tipo: 'aviso.salvar', aviso: { id: 'aviso-02', texto: 'Já resolvido', vence: '2026-12-30', feito: true } });
};

test('WhatsApp avisa na véspera e no dia, e só o que falta', () => {
  const e = comAvisos();
  assert.equal(N.avisoDoDia(e, '2026-12-28'), '');
  const vespera = N.avisoDoDia(e, '2026-12-29'), dia = N.avisoDoDia(e, '2026-12-30');
  assert.match(vespera, /^\*Amanhã, 30\/12\*/); assert.match(dia, /^\*Hoje, 30\/12\*/);
  for (const t of [vespera, dia]) {
    assert.match(t, /Pagar R\$\s500,00: Telha \(parcela 1 de 2\)/); assert.match(t, /Ligar para o vidraceiro/); assert.doesNotMatch(t, /resolvido/);
  }
  assert.match(N.avisoDoDia(e, '2026-12-31'), /^\*Atrasado\*\n/);
  assert.throws(() => N.aplicar(e, { tipo: 'aviso.salvar', aviso: { id: 'aviso-03', texto: ' ', vence: '2026-12-30' } }));
  assert.throws(() => N.aplicar(e, { tipo: 'aviso.salvar', aviso: { id: 'aviso-03', texto: 'x', vence: '' } }));
});

test('WhatsApp: manda uma vez por dia, tenta de novo se falhar e usa o dia de Cuiabá', async () => {
  const a = memoria(), enviados = []; let resposta = 'Message queued', hora = new Date('2026-12-30T02:00:00Z'); // ainda 29 em Cuiabá
  const w = criarWhats({ armazem: a, agora: () => hora, buscar: async u => { enviados.push(new URL(u).searchParams); return new Response(resposta); } });
  const e = comAvisos();
  assert.equal(await w.mandarDoDia(e), 'desligado');
  resposta = 'APIKey is invalid';
  await assert.rejects(w.ligar({ telefone: '65 99999-0000', chave: '123456' }), /não aceitou/);
  assert.equal((await w.situacao()).ligado, false);
  resposta = 'Message queued';
  await w.ligar({ telefone: '65 99999-0000', chave: '123456' });
  assert.deepEqual(await w.situacao(), { ligado: true, final: '0000', falhouHoje: false });
  assert.equal(enviados.at(-1).get('phone'), '+5565999990000');
  resposta = 'APIKey is invalid';
  await assert.rejects(w.mandarDoDia(e));
  assert.equal((await w.situacao()).falhouHoje, true);
  resposta = 'Message queued';
  const antes = enviados.length;
  const juntos = await Promise.all([w.mandarDoDia(e), w.mandarDoDia(e)]);
  assert.equal(juntos.filter(r => r === 'enviado').length, 1); assert.equal(enviados.length, antes + 1);
  assert.match(enviados.at(-1).get('text'), /Amanhã, 30/);
  assert.equal(await w.mandarDoDia(e), 'já enviado');
  hora = new Date('2026-12-30T10:20:00Z');
  assert.equal(await w.mandarDoDia(e), 'enviado'); assert.match(enviados.at(-1).get('text'), /Hoje, 30/);
  await w.desligar();
  assert.equal(await w.mandarDoDia(e), 'desligado');
  assert.throws(() => lerContato({ telefone: '9999', chave: '123456' })); assert.throws(() => lerContato({ telefone: '65999990000', chave: 'a&b=c' }));
});

test('o envio do dia só roda com o segredo, e o site nunca devolve telefone ou chave', async () => {
  const a = memoria(), whats = criarWhats({ armazem: a, buscar: async () => new Response('Message queued') });
  const s = criarServico({ armazem: a, codigo: 'segredo', segredo: 'relogio', whats });
  const chamar = (serv, auth) => serv.avisarDoDia(new Request('http://x/api/avisar', { headers: auth ? { authorization: auth } : {} }));
  assert.equal((await chamar(s)).status, 401); assert.equal((await chamar(s, 'Bearer undefined')).status, 401);
  assert.equal((await chamar(criarServico({ armazem: a, whats }), 'Bearer undefined')).status, 401);
  assert.equal((await chamar(s, 'Bearer relogio')).status, 200);
  assert.equal((await s.mudarWhats(pedir({ acao: 'ligar' }, 'errado'))).status, 401);
  assert.equal((await s.mudarWhats(pedir({ acao: 'mandarDoDia' }))).status, 400);
  const r = await (await s.mudarWhats(pedir({ acao: 'ligar', telefone: '65999990000', chave: 'chave777' }))).text();
  assert.doesNotMatch(r, /chave777|99999/);
});

test('planilha ao vivo: tem tudo, com foto, e cada linha tem uma célula por coluna', () => {
  let e = comObra({ local: 'Rua 7', contrato: 200000 }, [{ foto: 'foto-001', loja: 'José' }, { valor: 100000, data: '2026-12-21', parcelas: N.dividir(100000, 2, '2026-12-21', true) }], [{ valor: 5000 }]);
  e = N.aplicar(e, { tipo: 'aviso.salvar', aviso: { id: 'aviso-01', texto: 'Ligar', vence: '2026-12-30' } });
  const abas = N.abasPlanilha(e);
  assert.deepEqual(abas.map(a => a.linhas.length), [3, 2, 1, 1]);
  for (const a of abas) for (const l of a.linhas) assert.equal(l.length, a.colunas.length, a.nome);
  assert.deepEqual(abas[0].linhas.map(l => l[3]), [100000, 35000, 5000]);
  assert.equal(abas[0].linhas[1][5], 'foto-001'); assert.equal(abas[0].linhas[0][9], 50000);
  assert.deepEqual(N.abasPlanilha(N.estadoVazio()).map(a => a.linhas.length), [0, 0, 0, 0]);
});

test('planilha do Google: chave só de leitura, com foto, e nada sem ela', async () => {
  const a = memoria(), s = criarServico({ armazem: a, codigo: 'segredo', google: 'https://docs.google.com/x' });
  await s.alterar(pedir({ tipo: 'obra.salvar', obra }));
  await s.alterar(pedir({ tipo: 'gasto.salvar', gasto: gasto({ foto: 'foto-001', descricao: 'Tijolo "6 furos", mil' }) }));
  await a.gravarSempre('fotos/foto-001.jpg', 'imagem');
  const ver = (q, h = {}) => s.planilha(new Request('http://x/api/planilha' + q, { headers: h }));
  assert.equal((await ver('')).status, 401); assert.equal((await ver('?chave=')).status, 401); assert.equal((await ver('?chave=segredo&aba=obras')).status, 401);
  const { ligacao } = await (await ver('', { 'x-codigo': 'segredo' })).json(), q = new URL(ligacao).search;
  assert.doesNotMatch(ligacao, /segredo/);
  const csv = await (await ver(q + '&aba=lancamentos')).text();
  assert.match(csv, /"350,00","Tijolo ""6 furos"", mil","http:\/\/x\/api\/planilha\?chave=/);
  assert.equal(await (await ver(q + '&foto=foto-001')).text(), 'imagem');
  assert.equal((await ver(q + '&foto=../dados')).status, 404); assert.equal((await ver('?chave=errada&foto=foto-001')).status, 401);
  assert.equal((await s.alterar(pedir({ tipo: 'obra.apagar', id: 'x' }, new URL(ligacao).searchParams.get('chave')))).status, 401);
  // sem código configurado nada abre
  assert.equal((await criarServico({ armazem: a }).planilha(new Request('http://x/api/planilha?chave='))).status, 401);
});

test('gasto sem data: entra no total e fica fora dos meses', () => {
  const e = comObra({ inicio: '2025-06-01' }, [{ data: '', valor: 7000 }, { data: '2026-12-20', valor: 3000 }], []);
  assert.equal(e.obras[0].inicio, '2025-06-01');
  assert.deepEqual(N.maisNovos(e.gastos).map(g => g.data), ['2026-12-20', '']);
  const r = N.resumo(e.gastos, 0, '2026-12-22');
  assert.equal(r.total, 10000); assert.equal(r.pago, 10000); assert.equal(r.mes, 3000);
  assert.equal(N.porMes(e.gastos, '2026-12-22').reduce((t, m) => t + m.total, 0), 3000);
  assert.match(N.planilha(e, e.obras), /"Sem data"/);
  assert.match(N.csvGoogle(N.abasPlanilha(e)[0], x => x), /"Sem data"/);
  assert.equal(N.avisoDoDia(e, '2026-12-22'), '');
  assert.throws(() => comObra({}, [{ data: '2026-02-31' }], []), /Data inválida/);
});

test('lote: entra tudo ou nada, e repetir não duplica', () => {
  const e = comObra({}), itens = [1, 2, 3].map(i => ({ tipo: 'gasto.salvar', gasto: gasto({ id: 'caderno-' + i, valor: i * 100, data: '' }) }));
  const uma = N.aplicar(e, { tipo: 'lote', itens }), duas = N.aplicar(uma, { tipo: 'lote', itens });
  assert.equal(N.somar(duas.gastos), 600); assert.equal(duas.gastos.length, 3);
  assert.throws(() => N.aplicar(e, { tipo: 'lote', itens: [...itens, { tipo: 'gasto.salvar', gasto: gasto({ valor: 0 }) }] }));
  assert.throws(() => N.aplicar(e, { tipo: 'lote', itens: [{ tipo: 'lote', itens: [] }] }), /inválida/);
});

test('notificação no celular: liga, manda uma vez por dia, tenta de novo quem falhou e esquece quem saiu', async () => {
  const a = memoria(), idas = [], problema = {};
  const push = criarPush({ armazem: a, agora: () => new Date('2026-12-29T11:00:00Z'), enviar: async (s, corpo, o) => {
    const nome = s.endpoint.split('/').pop();
    if (problema[nome]) throw Object.assign(new Error('x'), { statusCode: problema[nome] });
    idas.push([nome, JSON.parse(corpo), o.vapidDetails.publicKey]);
  } });
  const cel = n => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/' + n, keys: { p256dh: 'abc', auth: 'def' } });
  for (const ruim of ['http://fcm.googleapis.com/x', 'https://exemplo.com/x', 'https://fcm.googleapis.com.exemplo.com/x', 'https://fcm.googleapis.com:8443/x', 'nada']) {
    await assert.rejects(push.ligar({ ...cel('x'), endpoint: ruim }), /válido/);
  }
  const estado = { ...N.estadoVazio(), avisos: [{ id: 'aviso-01', texto: 'Ligar', vence: '2026-12-30', feito: false }] };
  assert.equal(await push.mandarDoDia(estado), 'nenhum celular ligado');
  for (const n of ['um', 'dois', 'tres']) await push.ligar(cel(n));
  await push.ligar(cel('um')); // repetir não duplica
  assert.equal(new Set(idas.map(i => i[2])).size, 1);
  assert.equal(await push.mandarDoDia(N.estadoVazio()), 'nada para avisar');
  idas.length = 0; problema.dois = 500; problema.tres = 410;
  await assert.rejects(push.mandarDoDia(estado), /1 de 3/);
  assert.deepEqual(idas.map(i => i[0]), ['um']); assert.match(idas[0][1].texto, /^Amanhã, 30\/12\n- Ligar$/);
  delete problema.dois; delete problema.tres;
  assert.equal(await push.mandarDoDia(estado), '1 enviados'); assert.equal(await push.mandarDoDia(estado), '0 enviados');
  assert.deepEqual(idas.map(i => i[0]), ['um', 'dois']);
  await push.desligar(cel('um')); assert.equal((await push.situacao(cel('um').endpoint)).ligado, false);

  const s = criarServico({ armazem: a, codigo: 'segredo', push });
  assert.equal((await s.mudarPush(pedir({ acao: 'ver' }, 'errado'))).status, 401);
  assert.equal((await s.mudarPush(pedir({ acao: 'mandarDoDia' }))).status, 400);
  assert.doesNotMatch(await (await s.mudarPush(pedir({ acao: 'ver' }))).text(), /private/i);
});

test('conta atrasada volta a avisar no 1º, 3º e 7º dia e depois toda semana, até pagar', () => {
  const e = comObra({}, [{ pago: false, vence: '2026-12-10', descricao: 'Areia' }]);
  const dias = Array.from({ length: 25 }, (_, i) => N.somarDias('2026-12-11', i)).filter(d => N.avisoDoDia(e, d));
  assert.deepEqual(dias, ['2026-12-11', '2026-12-13', '2026-12-17', '2026-12-24', '2026-12-31']);
  assert.match(N.avisoDoDia(e, '2026-12-13'), /Areia.*Venceu 10\/12/);
  const pago = N.aplicar(e, { tipo: 'gasto.salvar', gasto: N.pagar(e.gastos[0], -1, '2026-12-12') });
  assert.equal(pago.gastos[0].pagoEm, '2026-12-12');
  assert.equal(N.avisoDoDia(pago, '2026-12-13'), '');
});

test('dois celulares mudam o mesmo gasto: cada mudança fica', () => {
  let e = comObra({}, [{ descricao: 'Areia', loja: '' }]);
  const antes = e.gastos[0];
  e = N.aplicar(e, { tipo: 'gasto.salvar', antes, gasto: { ...antes, loja: 'Todimo' } });
  e = N.aplicar(e, { tipo: 'gasto.salvar', antes, gasto: { ...antes, valor: 40000 } });
  assert.deepEqual([e.gastos[0].loja, e.gastos[0].valor], ['Todimo', 40000]);
  // Um aumenta o total das parcelas e o outro marca a primeira como paga: a conta tem que fechar.
  let p = comObra({}, [{ valor: 30000, pago: false, parcelas: N.dividir(30000, 3, '2026-12-01') }]);
  const a = p.gastos[0];
  p = N.aplicar(p, { tipo: 'gasto.salvar', antes: a, gasto: N.pagar(a, 0, '2026-12-01') });
  p = N.aplicar(p, { tipo: 'gasto.salvar', antes: a, gasto: { ...a, valor: 60000, parcelas: N.dividir(60000, 3, '2026-12-01') } });
  assert.equal(p.gastos[0].valor, 60000);
  assert.deepEqual(p.gastos[0].parcelas.map(x => [x.valor, x.pago]), [[20000, true], [20000, false], [20000, false]]);
});

test('apagado vai para a lixeira, volta igual e some depois de 30 dias', () => {
  let e = comObra({}, [{ descricao: 'Areia' }]);
  const g = e.gastos[0];
  e = N.aplicar(e, { tipo: 'gasto.apagar', id: g.id, por: 'Pai' });
  assert.deepEqual([e.gastos.length, e.lixeira[0].apagadoPor], [0, 'Pai']);
  assert.deepEqual(N.aplicar(e, { tipo: 'gasto.apagar', id: g.id }), e);
  const volta = N.aplicar(e, { tipo: 'gasto.trazer', id: g.id });
  assert.deepEqual([volta.gastos, volta.lixeira], [[g], []]);
  assert.equal(N.completar({ ...e, lixeira: [{ ...g, apagadoEm: N.somarDias(N.dataIso(), -31) }] }).lixeira.length, 0);
});

test('celular na versão antiga não apaga os campos novos, nem a etapa antiga', () => {
  let e = comObra({ area: 70, casas: [{ id: 'c1', nome: 'A', venda: 0 }, { id: 'c2', nome: 'B', venda: 0 }], combinados: [{ id: 'comb-0001', nome: 'Carlos', servico: '', valor: 50000 }] },
    [{ casa: 'c2', etapa: 'reboco', por: 'Pai', em: '2026-12-20T10:00:00.000Z' }]);
  const { casa, por, em, pagoEm, etapa, ...velho } = e.gastos[0], { area, casas, combinados, ...obraVelha } = e.obras[0];
  e = N.aplicar(e, { tipo: 'gasto.salvar', gasto: { ...velho, valor: 1000 } });
  e = N.aplicar(e, { tipo: 'obra.salvar', obra: obraVelha });
  assert.deepEqual([e.gastos[0].casa, e.gastos[0].por, e.gastos[0].etapa, e.gastos[0].valor], ['c2', 'Pai', 'reboco', 1000]);
  assert.deepEqual([e.obras[0].area, e.obras[0].casas.length, e.obras[0].combinados.length], [70, 2, 1]);
});

test('pedreiro, casa e metro quadrado', () => {
  const e = comObra({ area: 100, combinados: [{ id: 'comb-0001', nome: 'Carlos', servico: 'Reboco', valor: 90000 }], casas: [1, 2, 3].map(i => ({ id: 'c' + i, nome: 'Casa ' + i, venda: 100000 })) }, [
    { categoria: 'mao', loja: 'carlos', valor: 20000 }, { categoria: 'mao', loja: 'Carlos', valor: 30000, pago: false }, { categoria: 'mao', loja: 'José', valor: 5000 }, { valor: 10000, casa: 'c2' }]);
  const [c, j] = N.porPessoa(e.obras[0], e.gastos);
  assert.deepEqual([c.combinado, c.recebeu, c.falta, j.falta], [90000, 20000, 70000, null]);
  const casas = N.porCasa(e.obras[0], e.gastos);
  assert.equal(casas.reduce((t, x) => t + x.custo, 0), 65000);
  assert.equal(casas[1].so, 10000);
  const r = N.resumoObra(e.obras[0], e);
  assert.deepEqual([r.porMetro, r.receita, r.sobrou], [650, 300000, -65000]);
  assert.throws(() => N.aplicar(e, { tipo: 'obra.salvar', obra: { ...e.obras[0], casas: [{ id: '<b>', nome: 'x' }] } }));
});

test('preço de cada unidade e tipo sugerido', () => {
  assert.deepEqual(N.lerQuantidade('Cimento, 100 sacos'), { item: 'cimento', qtd: 100, unidade: 'saco' });
  assert.deepEqual(N.lerQuantidade('100 sacos de cimento'), { item: 'cimento', qtd: 100, unidade: 'saco' });
  assert.equal(N.lerQuantidade('Cimento, 10 sacos, e areia, 3 metros'), null);
  assert.equal(N.precoMedio({ item: 'cimento', unidade: 'saco' }, [gasto({ descricao: 'Cimento, 10 sacos', valor: 40000 }), gasto({ descricao: 'cimento 30 sacos', valor: 140000 })]), 4500);
  assert.equal(N.sugerirTipo('10 sacos de cimento', '', []), 'material');
  assert.equal(N.sugerirTipo('', 'posto', [gasto({ loja: 'Posto', categoria: 'combustivel' }), gasto({ loja: 'Posto', categoria: 'combustivel' })]), 'combustivel');
});

test('dois celulares mudam a mesma obra: casas e combinados dos dois ficam', () => {
  const c = (id, valor) => ({ id, nome: id, servico: '', valor }), base = { ...obra, combinados: [c('comb-0001', 100), c('comb-0002', 200)], casas: [{ id: 'c1', nome: 'Casa 1', venda: 1 }, { id: 'c2', nome: 'Casa 2', venda: 2 }] };
  let e = N.aplicar(N.estadoVazio(), { tipo: 'obra.salvar', obra: base });
  const antes = e.obras[0], salvar = mudou => { e = N.aplicar(e, { tipo: 'obra.salvar', antes, obra: { ...antes, ...mudou } }); };
  salvar({ combinados: [...antes.combinados, c('comb-0003', 300)], casas: [antes.casas[0], { ...antes.casas[1], venda: 9 }] });
  salvar({ combinados: [{ ...antes.combinados[1], valor: 250 }, c('comb-0004', 400)], casas: [{ ...antes.casas[0], nome: 'Esquina' }, antes.casas[1]] });
  assert.deepEqual(e.obras[0].combinados.map(x => [x.id, x.valor]), [['comb-0002', 250], ['comb-0004', 400], ['comb-0003', 300]]);
  assert.deepEqual(e.obras[0].casas.map(x => [x.nome, x.venda]), [['Esquina', 1], ['Casa 2', 9]]);
});

test('obra com gasto na lixeira não some, para o gasto poder voltar', () => {
  let e = N.aplicar(N.aplicar(N.estadoVazio(), { tipo: 'obra.salvar', obra }), { tipo: 'gasto.salvar', gasto: gasto() });
  e = N.aplicar(e, { tipo: 'gasto.apagar', id: 'gasto-001' });
  assert.throws(() => N.aplicar(e, { tipo: 'obra.apagar', id: obra.id }), /ainda podem voltar/);
  assert.equal(N.aplicar(e, { tipo: 'gasto.trazer', id: 'gasto-001' }).gastos.length, 1);
});

test('versão do site está em dia (se falhar: npm run versao)', () => assert.equal(versaoGravada(), versaoCerta()));
