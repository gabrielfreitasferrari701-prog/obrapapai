// Relatório da obra em PDF, montado no próprio celular, sem mandar nada para fora.
import { agrupar, contratoDe, dataBr, dataIso, devendo, dinheiro, nomeCasa, nomeCategoria, nomeForma, porCasa, porLoja, porPessoa, resumoObra, SEM_DATA } from './nucleo.js';

const LARGURA = 595, ALTURA = 842, MARGEM = 42, FIM = LARGURA - MARGEM;
const regua = document.createElement('canvas').getContext('2d');
const medir = (t, tam, forte) => { regua.font = `${forte ? 'bold ' : ''}${tam}px Helvetica, Arial, sans-serif`; return regua.measureText(t).width; };
const n2 = n => Number(n.toFixed(2));

// O PDF usa a tabela de letras do Windows. O que não existe nela vira letra parecida ou some.
const TROCAS = { '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '\u00a0': ' ', '\u202f': ' ' };
const limpar = t => String(t).replace(/[^\x20-\x7e\xa1-\xff]/g, c => TROCAS[c] ?? '');
const paraPdf = t => limpar(t).replace(/[\\()]/g, '\\$&');

function caber(t, largura, tam, forte) {
  t = limpar(t);
  if (medir(t, tam, forte) <= largura) return t;
  while (t && medir(t + '...', tam, forte) > largura) t = t.slice(0, -1);
  return t.trimEnd() + '...';
}

function criarPaginas(rodape) {
  const paginas = [];
  let y = 0, atual;
  const p = {
    paginas,
    nova() { atual = { itens: [] }; paginas.push(atual); y = ALTURA - MARGEM; return atual; },
    espaco(h) { if (y - h < MARGEM + 20) { p.nova(); return true; } return false; },
    desce(h) { y -= h; },
    texto(t, x, { tam = 10, forte, direita, largura = FIM - x, cinza } = {}) {
      const s = caber(t, largura, tam, forte);
      atual.itens.push(`${cinza ? '0.35' : '0.1'} g BT /${forte ? 'F2' : 'F1'} ${tam} Tf ${n2(direita ? x - medir(s, tam, forte) : x)} ${n2(y)} Td (${paraPdf(s)}) Tj ET`);
    },
    risco() { atual.itens.push(`0.8 G 0.6 w ${MARGEM} ${n2(y)} m ${FIM} ${n2(y)} l S`); },
    titulo(t) { p.espaco(60); p.desce(26); p.texto(t, MARGEM, { tam: 13, forte: true }); p.desce(6); p.risco(); p.desce(4); },
    linha(nome, valor, { forte } = {}) { p.espaco(16); p.desce(13); p.texto(nome, MARGEM, { forte, largura: 360 }); p.texto(valor, FIM, { forte, direita: true, largura: 140 }); p.desce(3); },
    fechar() { paginas.forEach((pg, i) => pg.itens.push(`0.35 g BT /F1 8 Tf ${MARGEM} 26 Td (${paraPdf(`${rodape} - página ${i + 1} de ${paginas.length}`)}) Tj ET`)); },
  };
  return p;
}

async function abrirImagem(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const escala = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { w: c.width, h: c.height, dados: atob(c.toDataURL('image/jpeg', 0.7).split(',')[1]) };
}

export async function relatorioPdf(obra, estado, lista, fotos = []) {
  const p = criarPaginas(`${obra.nome}, relatório de ${dataBr(dataIso())}`), r = resumoObra(obra, estado);
  p.nova();
  p.desce(16);
  p.texto(obra.nome, MARGEM, { tam: 22, forte: true });
  p.desce(18);
  p.texto(['Relatório da obra até ' + dataBr(dataIso()), obra.local].filter(Boolean).join('. '), MARGEM, { cinza: true });

  p.titulo('Resumo');
  p.linha('Total gasto', dinheiro(r.gasto), { forte: true });
  p.linha('Já pago', dinheiro(r.pago));
  p.linha('Falta pagar', dinheiro(r.aPagar));
  p.linha('Já recebido', dinheiro(r.recebido));
  if (contratoDe(obra)) p.linha('Vai receber no total', dinheiro(r.receita));
  p.linha('Sobrou até agora (recebido menos gasto)', dinheiro(r.sobrou), { forte: true });
  if (r.porMetro) p.linha(`Custo por m² (${String(obra.area).replace('.', ',')} m²)`, dinheiro(r.porMetro));

  p.titulo('Com o que foi');
  for (const x of agrupar(lista, g => g.categoria)) p.linha(nomeCategoria(x.id), dinheiro(x.total));
  const lojas = porLoja(lista).slice(0, 10);
  if (lojas.length) p.titulo('Quem mais recebeu');
  for (const x of lojas) p.linha(x.nome, dinheiro(x.total));
  const combinados = porPessoa(obra, lista).filter(x => x.combinado);
  if (combinados.length) p.titulo('Combinados de mão de obra');
  for (const x of combinados) p.linha(`${x.nome}: combinado ${dinheiro(x.combinado)}, recebeu ${dinheiro(x.recebeu)}`, x.falta >= 0 ? `falta ${dinheiro(x.falta)}` : `a mais ${dinheiro(-x.falta)}`);
  if (obra.casas?.length) {
    p.titulo('Custo de cada casa');
    for (const c of porCasa(obra, lista)) p.linha(c.nome, dinheiro(c.custo));
  }

  p.titulo(`Todos os gastos (${lista.length})`);
  const colunas = () => {
    p.desce(12);
    for (const [t, x] of [['Dia', MARGEM], ['O que foi', 104], ['Loja ou pessoa', 280], ['Tipo e pagamento', 380]]) p.texto(t, x, { tam: 8, forte: true });
    p.texto('Valor', FIM, { tam: 8, forte: true, direita: true, largura: 80 });
    p.desce(4);
  };
  colunas();
  for (const g of lista) {
    if (p.espaco(14)) colunas();
    p.desce(10);
    const falta = devendo(g), tipo = [nomeCategoria(g.categoria), nomeForma(g.forma), falta && 'falta pagar'].filter(Boolean).join(', ');
    p.texto(dataBr(g.data) || SEM_DATA, MARGEM, { tam: 8.5, largura: 58 });
    p.texto([g.descricao || nomeCategoria(g.categoria), nomeCasa(obra, g.casa)].filter(Boolean).join(' - '), 104, { tam: 8.5, largura: 170 });
    p.texto(g.loja || '', 280, { tam: 8.5, largura: 94 });
    p.texto(tipo, 380, { tam: 8.5, largura: 98 });
    p.texto(dinheiro(g.valor), FIM, { tam: 8.5, direita: true, largura: 72 });
    p.desce(4);
  }

  const imagens = [];
  for (const f of fotos) {
    const img = await abrirImagem(f.src), pg = p.nova();
    p.desce(12);
    p.texto(f.titulo, MARGEM, { tam: 10, forte: true });
    const lw = LARGURA - 2 * MARGEM, lh = ALTURA - 2 * MARGEM - 50, e = Math.min(lw / img.w, lh / img.h);
    pg.itens.push(`q ${n2(img.w * e)} 0 0 ${n2(img.h * e)} ${n2(MARGEM + (lw - img.w * e) / 2)} ${n2(ALTURA - MARGEM - 24 - img.h * e)} cm /I${imagens.length} Do Q`);
    pg.imagem = imagens.push(img) - 1;
  }
  p.fechar();
  return montar(p.paginas, imagens);
}

// Escreve o arquivo: cada objeto numerado e, no fim, a tabela dizendo onde cada um começa.
function montar(paginas, imagens) {
  const objetos = [], fluxo = (dic, dados) => `<<${dic}/Length ${dados.length}>>\nstream\n${dados}\nendstream`;
  const nImagem = i => 5 + i, nPagina = i => 5 + imagens.length + i * 2;
  objetos[1] = '<</Type/Catalog/Pages 2 0 R>>';
  objetos[2] = `<</Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${nPagina(i)} 0 R`).join(' ')}]>>`;
  objetos[3] = '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>';
  objetos[4] = '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>';
  imagens.forEach((im, i) => { objetos[nImagem(i)] = fluxo(`/Type/XObject/Subtype/Image/Width ${im.w}/Height ${im.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, im.dados); });
  paginas.forEach((pg, i) => {
    const im = pg.imagem === undefined ? '' : `/XObject<</I${pg.imagem} ${nImagem(pg.imagem)} 0 R>>`;
    objetos[nPagina(i)] = `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${LARGURA} ${ALTURA}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>${im}>>/Contents ${nPagina(i) + 1} 0 R>>`;
    objetos[nPagina(i) + 1] = fluxo('', pg.itens.join('\n'));
  });
  let s = '%PDF-1.4\n';
  const onde = [];
  for (let i = 1; i < objetos.length; i++) { onde[i] = s.length; s += `${i} 0 obj\n${objetos[i]}\nendobj\n`; }
  const tabela = s.length;
  s += `xref\n0 ${objetos.length}\n0000000000 65535 f \n${onde.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objetos.length}/Root 1 0 R>>\nstartxref\n${tabela}\n%%EOF`;
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
