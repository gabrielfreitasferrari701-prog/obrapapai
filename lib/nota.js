// Entende o que foi lido na foto de uma nota e devolve o que dá para preencher no lançamento. Não grava nada.
import { plano, somarDias } from '../public/js/nucleo.js';

export class ErroNota extends Error {}

/* ---------- Juntar os trechos em linhas ---------- */

const mediana = l => [...l].sort((a, b) => a - b)[l.length >> 1];

// Trecho comprido sabe a própria inclinação. O curto copia a dos compridos mais perto, porque papel amassado entorta diferente em cada canto.
function inclinar(trechos) {
  const compridos = trechos.filter(t => t.w > t.h * 4);
  return trechos.map(t => {
    if (t.w > t.h * 4 || !compridos.length) return { ...t, ang: compridos.length ? t.ang : 0 };
    const perto = compridos.map(c => [Math.hypot(c.x - t.x, (c.y - t.y) * 2), c.ang]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    return { ...t, ang: mediana(perto.map(p => p[1])) };
  });
}

export function montarLinhas(trechos) {
  const itens = inclinar(trechos).map(t => ({ ...t, x0: t.x - (Math.cos(t.ang) * t.w) / 2, x1: t.x + (Math.cos(t.ang) * t.w) / 2 })).sort((a, b) => a.x0 - b.x0);
  const linhas = [];
  for (const t of itens) {
    let melhor, menor = Infinity;
    for (const l of linhas) {
      const u = l.at(-1);
      if (t.x0 < u.x1 - Math.min(t.h, u.h)) continue;
      // Segue a inclinação dos dois até o meio do caminho e vê se as alturas se encontram.
      const meio = (u.x + t.x) / 2, erro = Math.abs((u.y + Math.tan(u.ang) * (meio - u.x)) - (t.y - Math.tan(t.ang) * (t.x - meio)));
      if (erro < Math.min(u.h, t.h) * 0.55 && erro < menor) { melhor = l; menor = erro; }
    }
    if (melhor) melhor.push(t); else linhas.push([t]);
  }
  return linhas.map(l => ({ trechos: l, texto: l.map(t => t.texto).join(' '), y: l[0].y, x: l[0].x0, h: Math.max(...l.map(t => t.h)) })).sort((a, b) => a.y - b.y);
}

/* ---------- Valores e datas ---------- */

// 1.234,56 e também 1.234.56 ou 1 234,56, que é como a vírgula às vezes é lida.
const DINHEIRO = /(?<![\d.,/-])(\d{1,3}(?:[. ]\d{3})+|\d{1,7}) ?[.,] ?(\d{2})(?![\d/]|[.,-]\d)/g;
const valoresDe = texto => [...texto.replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0').matchAll(DINHEIRO)].map(m => Number(m[1].replace(/\D/g, '')) * 100 + Number(m[2]));

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function datasDe(texto) {
  const achadas = [...texto.matchAll(/(?<!\d)(\d{1,2}) ?[/.-] ?(\d{1,2}) ?[/.-] ?(20\d{2}|\d{2})(?![\d/])/g)].map(m => [m[1], m[2], m[3]]);
  for (const m of plano(texto).matchAll(/(?<!\d)(\d{1,2})(?: de |[ /.-])(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?: de |[ /.-])(20\d{2})/g)) achadas.push([m[1], MESES.indexOf(m[2]) + 1, m[3]]);
  return achadas.flatMap(([d, m, a]) => {
    const iso = `${a.length === 2 ? '20' + a : a}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`;
    return !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso) ? [iso] : [];
  });
}

// O que está na mesma linha, à direita da palavra, ou logo abaixo dela, como nos quadros da nota fiscal grande.
function pertoDe(linha, trecho, linhas) {
  const direita = linha.trechos.slice(linha.trechos.indexOf(trecho));
  const abaixo = linhas.flatMap(l => l.trechos).filter(t => t.y > trecho.y + trecho.h * 0.4 && t.y < trecho.y + trecho.h * 3.2 && t.x0 < trecho.x1 + trecho.h && t.x1 > trecho.x0 - trecho.h)
    .sort((a, b) => a.y - b.y);
  return { direita: direita.map(t => t.texto).join(' '), abaixo: abaixo.map(t => t.texto) };
}
function procurar(linhas, sim, nao, extrair, olharAbaixo = true) {
  for (const l of linhas) for (const t of l.trechos) {
    const p = plano(t.texto);
    if (!sim.test(p) || nao?.test(p)) continue;
    const { direita, abaixo } = pertoDe(l, t, linhas);
    const achou = extrair(direita).at(-1) ?? (olharAbaixo ? abaixo.map(x => extrair(x)[0]).find(x => x) : undefined);
    if (achou) return achou;
  }
}

/* ---------- Cada campo ---------- */

const NAO_E_TOTAL = /sub ?-?total|itens|produtos|tribut|impost|icms|ipi|desconto|aproximad|troco|qtd|base/;
const TOTAIS = [
  /(valor|total) (a|para) pagar|valor cobrado|valor do documento|total (da|de) nota|valor liquido|total liquido/,
  /valor total|total geral|total r ?\$?|^total\b|\btotal[: ]*$|total (da|do) (compra|venda|pedido)|valor (do pix|da transferencia|pago|do pagamento)/,
];
// Títulos de coluna: o "total" dali é o de cada item.
const TITULOS = /descri[cg]|discrimina|produto|quant|\bqtd|\bqtde|\bv?\.? ?l? ?\.?unit/;

function acharTotal(linhas) {
  const todos = linhas.flatMap(l => l.trechos.flatMap(t => valoresDe(t.texto).map(valor => ({ valor, certeza: t.certeza, linha: plano(l.texto) })))).filter(v => v.valor > 0);
  if (!todos.length) return null;
  const positivo = t => valoresDe(t).filter(v => v > 0);
  const vezes = v => todos.filter(t => t.valor === v).length;
  const lido = v => Math.max(...todos.filter(t => t.valor === v).map(t => t.certeza)) > 0.9;
  // Dinheiro entregue e troco podem passar do total sem problema.
  const maior = Math.max(...todos.map(t => t.valor)), maiorDaConta = Math.max(0, ...todos.filter(t => !/dinheiro|troco|recebido|entregue/.test(t.linha)).map(t => t.valor));
  const semColunas = linhas.filter(l => !TITULOS.test(plano(l.texto)) || valoresDe(l.texto).length);

  const aPagar = procurar(linhas, TOTAIS[0], NAO_E_TOTAL, positivo);
  if (aPagar) return { valor: aPagar, certo: lido(aPagar) };
  const total = procurar(semColunas, TOTAIS[1], NAO_E_TOTAL, positivo, false);
  // Total com desconto escrito, ou menor que outro valor da nota, precisa de uma olhada.
  if (total) return { valor: total, certo: lido(total) && total >= maiorDaConta && !linhas.some(l => /desconto/.test(plano(l.texto)) && positivo(l.texto).length) };

  // Sem a palavra "total": só dá certeza se é o único valor ou a soma exata dos outros.
  const soma = todos.reduce((s, t) => s + t.valor, 0) - maior;
  if (todos.length === 1 || soma === maior) return { valor: maior, certo: lido(maior) };
  const repetido = Math.max(0, ...todos.map(t => t.valor).filter(v => vezes(v) > 1 && v >= maior / 2));
  return { valor: repetido || maior, certo: false };
}

const NAO_E_LOJA = /cnpj|cpf|\bie\b|insc|danfe|documento|cupom|nota fiscal|nfc|nf-e|pedido|orcamento|recibo|comprovante|fone|telefone|whats|^(rua|r\.|av|avenida|rod|rodovia)\b|bairro|\bcep\b|data|hora|recebemos|folha|serie|protocolo|chave|emissao|auxiliar|eletronica|consumidor|boleto|banco|pagador|vencimento|\bpix\b/;
const CABECALHO = /\b(cnpj|cpf|cupom|nota|danfe|pedido|recibo|orcamento|fone|telefone|rua|av|avenida|rodovia|data|emissao)\b/;
const EMPRESA = /\b(ltda|eireli|epp|me|mei|s\/?a|cia)\b\.?/g;
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const semGritar = s => (s === s.toUpperCase() ? s.toLowerCase().split(' ').map(p => (/^(de|da|do|dos|das|e|para|em)$/.test(p) ? p : maiuscula(p))).join(' ') : s);
const limparNome = s => semGritar(s.replace(new RegExp(EMPRESA.source, 'gi'), '').replace(/[^\p{L}\d&.' -]/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .-]+|[ .-]+$/g, '')).slice(0, 60);
const temNome = s => (s.match(/\p{L}/gu) || []).length >= 4 && !valoresDe(s).length;

function acharLoja(linhas) {
  // Comprovante de Pix: quem recebeu vem depois de "Destino" ou "Para".
  const i = linhas.findIndex(l => /^(destino|para|recebedor|favorecido|beneficiario|quem recebeu|dados do recebedor|dados de quem recebeu)\b/.test(plano(l.texto)));
  if (i >= 0) {
    const mesma = linhas[i].texto.replace(/^[^\s:]+:?\s*/, '');
    const nome = [mesma, ...linhas.slice(i + 1, i + 4).map(l => l.texto.replace(/^nome:?\s*/i, ''))].find(t => temNome(t) && !/^(nome|do |de quem|dados|instituicao|cpf|cnpj|chave)/.test(plano(t)));
    if (nome) return limparNome(nome);
  }
  // Nota: o nome da loja está entre as primeiras linhas e quase sempre é a letra maior.
  const topo = linhas.slice(0, 7).flatMap((l, ordem) => l.trechos.filter(t => t.certeza > 0.75 && temNome(t.texto) && !NAO_E_LOJA.test(plano(t.texto))).map(t => ({ t, nota: t.h * (1 - ordem * 0.08) })));
  // Folha de caderno não tem cabeçalho: a primeira palavra já é um gasto.
  if (!linhas.slice(0, 12).some(l => CABECALHO.test(plano(l.texto)))) return '';
  return topo.length ? limparNome(topo.sort((a, b) => b.nota - a.nota)[0].t.texto) : '';
}

const UNIDADES = { sc: 'sacos', saco: 'sacos', sacos: 'sacos', br: 'barras', barra: 'barras', barras: 'barras', m: 'metros', mt: 'metros', metro: 'metros', metros: 'metros', m3: 'm³', m2: 'm²', kg: 'kg', cx: 'caixas', caixa: 'caixas', caixas: 'caixas', lt: 'latas', lata: 'latas', latas: 'latas', rl: 'rolos', rolo: 'rolos', rolos: 'rolos', ml: 'milheiros', milheiro: 'milheiros' };
const FIM_DOS_ITENS = /total|pagamento|desconto|qtd\. ?total|troco/;
function acharDescricao(linhas) {
  const inicio = linhas.findIndex(l => /descri[cg]|discrimina|produto|mercadoria/.test(plano(l.texto)) && !/total dos/.test(plano(l.texto)) && !valoresDe(l.texto).length);
  // Cupom simples não tem título: vale a linha que tem nome e preço.
  const possiveis = inicio >= 0 ? linhas.slice(inicio + 1) : linhas.filter(l => valoresDe(l.texto).length && !NAO_E_LOJA.test(plano(l.texto)));
  const itens = [];
  for (const l of possiveis) {
    const p = plano(l.texto);
    if (FIM_DOS_ITENS.test(p)) break;
    const nome = l.trechos.map(t => t.texto.replace(/^\d{2,}\s+/, '')).find(t => /\p{L}{3,}/u.test(t) && !valoresDe(t.replace(/\d+[.,]\d+ ?mm/i, '')).length);
    const qtd = p.match(/(\d+)(?:[.,]0+)? ?(sc|sacos?|br|barras?|mt?|metros?|m3|m2|kg|cx|caixas?|lt|latas?|rl|rolos?|ml|milheiro)\b(?= ?x| ?\d|$)/);
    if (nome) itens.push({ nome, qtd: null });
    if (qtd && itens.length && !itens.at(-1).qtd && !(nome && nome.toLowerCase().includes(qtd[0]))) itens.at(-1).qtd = `${Number(qtd[1])} ${UNIDADES[qtd[2]]}`;
  }
  // "CIMENTO CP II 50KG" vira "Cimento": é como se fala na obra.
  const curto = s => semGritar(s.toUpperCase()).toLowerCase().split(/\s+(?=\d|m[23]\b|cp\b|ac\d|[a-z]{1,2}\b)|[,(]/)[0].split(' ').slice(0, 3).join(' ').trim();
  // Sem título e com muitas linhas é folha de caderno: melhor a pessoa escrever.
  if (inicio < 0 && itens.length > 8) return '';
  const nomes = [...new Set(itens.map(i => curto(i.nome)))].filter(n => n.length > 2);
  if (!nomes.length) return '';
  if (nomes.length === 1) return maiuscula(nomes[0]) + (itens.length === 1 && itens[0].qtd ? `, ${itens[0].qtd}` : '');
  const mostra = nomes.slice(0, 3), sobra = nomes.length - 3;
  return maiuscula(sobra > 0 ? `${mostra.join(', ')} e mais ${sobra}` : `${mostra.slice(0, -1).join(', ')} e ${mostra.at(-1)}`).slice(0, 120);
}

function acharForma(linhas) {
  const t = linhas.map(l => plano(l.texto)).join('\n');
  return [['pix', /\bpix\b/], ['cartao', /cart[ao]+ ?(de|do)? ?(cred|deb)|\bcartao\b|\b(visa|mastercard|elo)\b/], ['boleto', /\bboleto\b|linha digitavel|nosso numero/], ['cheque', /\bcheque\b/], ['dinheiro', /\bdinheiro\b|\bem especie\b/]]
    .find(([, r]) => r.test(t))?.[0] || '';
}

/* ---------- Tudo junto ---------- */

export function entenderNota(trechos, hoje) {
  const linhas = montarLinhas(trechos), total = acharTotal(linhas);
  if (!total || total.valor > 10_000_000_000) throw new ErroNota('Não achei o valor nesta foto. Tire de novo, de perto e com luz, ou digite.');
  const passada = t => datasDe(t).filter(d => d <= hoje && d >= somarDias(hoje, -1095));
  const futura = t => datasDe(t).filter(d => d >= hoje && d <= somarDias(hoje, 730));
  const comData = linhas.filter(l => !/venc|validade|nasc/.test(plano(l.texto)));
  const rotulada = procurar(linhas, /emissao|\bdata\b|\bdt\b/, /venc|validade|saida/, passada);
  const soltas = comData.flatMap(l => passada(l.texto));
  const data = rotulada || soltas[0] || '';
  const nota = {
    valor: total.valor, descricao: acharDescricao(linhas), loja: acharLoja(linhas), data,
    vence: procurar(linhas, /\bvenc/, null, futura) || '', forma: acharForma(linhas),
  };
  return { ...nota, incertos: [...(total.certo ? [] : ['valor']), ...(data && !rotulada && new Set(soltas).size > 1 ? ['data'] : [])] };
}

// Lê a foto e entende a nota. A leitura das letras vem de fora para dar para testar sem os modelos.
export const criarLeitor = lerLetras => ({
  async ler(foto) {
    let trechos;
    try { trechos = await lerLetras(foto); } catch (e) {
      console.error('Leitura da foto falhou:', e);
      throw new ErroNota('Não consegui ler a nota agora. Preencha à mão.');
    }
    return entenderNota(trechos, new Date().toLocaleDateString('en-CA', { timeZone: 'America/Cuiaba' }));
  },
});
