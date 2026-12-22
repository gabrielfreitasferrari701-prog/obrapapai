// A versão é tirada do conteúdo do site: mudou um arquivo, muda a versão. Para gravar: npm run versao
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const pasta = new URL('../public/', import.meta.url), arquivo = new URL('js/versao.js', pasta);
export function versaoCerta() {
  const h = createHash('sha256');
  for (const f of ['index.html', 'estilo.css', 'sw.js', ...readdirSync(new URL('js/', pasta)).filter(n => n !== 'versao.js').sort().map(n => 'js/' + n)]) h.update(readFileSync(new URL(f, pasta)));
  return h.digest('hex').slice(0, 6);
}
export const versaoGravada = () => readFileSync(arquivo, 'utf8').match(/'(\w+)'/)?.[1];
if (process.argv[2] === 'gravar') writeFileSync(arquivo, `// Gerado por npm run versao.\nexport const VERSAO = '${versaoCerta()}';\n`);
