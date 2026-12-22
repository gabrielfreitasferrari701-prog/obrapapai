# Gastos da Obra

Site simples, feito para celular, para lançar os gastos de uma obra e ver totais e gráficos.

- **Lançar gasto:** valor e tipo são obrigatórios. Descrição, loja, data, etapa, "pagar depois" e foto da nota são opcionais.
- **Início:** total da obra, quanto ainda dá para gastar, contas a pagar e últimos gastos.
- **Gráficos:** por mês, por tipo, por etapa e por loja ou pessoa.
- **Sem internet:** o lançamento fica no celular e é enviado quando a conexão volta.
- **Exemplo:** abra o site com `?exemplo` no endereço para ver as telas com dados inventados.

## Como funciona

| Parte | Onde |
|---|---|
| Telas | `public/` (HTML, CSS e JavaScript, sem etapa de build) |
| Regras e contas | `public/js/nucleo.js`, usado pelo site e pelo servidor |
| Servidor | `api/` e `lib/`, funções do Vercel |
| Dados e fotos | Vercel Blob privado. `dados.json` tem tudo, `copias/` guarda uma cópia por dia de uso e `fotos/` guarda as notas |

O acesso é por um código, guardado na variável `OBRA_CODIGO` do projeto no Vercel. O link de entrada é
`https://SEU-SITE/#entrar=CODIGO`. Quem tem o link entra, então ele não deve ir para este repositório, que é público.
Para trocar o acesso, mude a variável e publique de novo.

## Mexer no projeto

```
npm install
npm test
node testes/servidor-local.js   # http://localhost:4173/#entrar=teste
```

Tipos de gasto e etapas da obra ficam no começo de `public/js/nucleo.js`.
