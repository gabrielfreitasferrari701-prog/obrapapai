# Gastos da Obra

Site simples, feito para celular, para controlar o dinheiro de cada obra: o que saiu, o que entrou, o lucro e a meta.

- **Avisos:** a primeira tela. Junta as contas de todas as obras: atrasadas, de hoje, de amanhã e dos próximos dias. Também aceita avisos avulsos, com texto e dia.
- **WhatsApp:** manda as contas e os avisos um dia antes e no dia, de manhã. Liga em Avisos > Avisos no WhatsApp.
- **Início, Gastos e Gráficos:** o dia a dia. Lançar gasto, ver o total, as contas a pagar e para onde foi o dinheiro.
- **Aba Lucro:** cada obra com local, cliente, entradas, lucro e meta, e a visão de todas juntas.
- **Parcelado:** em quantas vezes, de que jeito e quando cai cada parcela. As que faltam aparecem em "Contas a pagar", mês a mês, com a compra de origem.
- **Meta:** é o limite de gasto da obra. O aviso compara o gasto com o limite e com o quanto da obra está pronto.
- **Lucro que pode vir:** o que vai receber, menos o limite de gasto (ou menos o gasto real, se já passou do limite).
- **Foto da nota:** em Lançar gasto, a foto preenche valor, loja, dia, forma de pagamento e o que foi. A pessoa confere e salva. Nada é gravado antes disso.
- **Pedreiros e ajudantes, Cada casa e Relatório em PDF:** ficam na aba Lucro, em "Ver mais desta obra".
- **Gastos apagados:** ficam 30 dias guardados e podem voltar, no fim da aba Gastos.
- **Conta atrasada:** volta a ser avisada no 1º, no 3º e no 7º dia, e depois uma vez por semana, até tocar em Paguei.
- **Sem internet:** o lançamento fica no celular e é enviado quando a conexão volta.
- **Planilhas:** a última aba abre `/planilha.html`, uma tabela ao vivo com tudo que foi lançado em qualquer aparelho, com as fotos.
- **Planilha do Google:** lê `/api/planilha` com `IMPORTDATA`, usando uma chave só de leitura. O endereço dela fica na variável `PLANILHA_GOOGLE`.
- **Exemplo:** abra o site com `?exemplo` no endereço para ver as telas com dados inventados.

## Como funciona

| Parte | Onde |
|---|---|
| Telas | `public/` (HTML, CSS e JavaScript, sem etapa de build) |
| Regras e contas | `public/js/nucleo.js`, usado pelo site e pelo servidor |
| Servidor | `api/` e `lib/`, funções do Vercel |
| Leitura da nota | `modelos/`, usado só por `api/nota.js` |
| Dados e fotos | Vercel Blob privado. `dados.json` tem tudo, `copias/` guarda uma cópia por dia de uso e `fotos/` guarda as notas |

O acesso é por um código, guardado na variável `OBRA_CODIGO` do projeto no Vercel. O link de entrada é
`https://SEU-SITE/#entrar=CODIGO`. Quem tem o link entra, então ele não deve ir para este repositório, que é público.
Para trocar o acesso, mude a variável e publique de novo.

## Avisos no WhatsApp

O `vercel.json` chama `api/avisar.js` todo dia entre 6h e 7h (horário de Cuiabá), e de novo entre 7h e 8h, que só envia se a primeira
tentativa falhou. O envio usa o [CallMeBot](https://www.callmebot.com/blog/free-api-whatsapp-messages/), gratuito e só para uso pessoal.
O telefone e a chave são digitados no site e ficam no Blob privado (`whats.json`), nunca neste repositório.
A variável `CRON_SECRET` do Vercel impede que outra pessoa dispare o envio.

## Notificação no celular

O mesmo horário manda também uma notificação para cada celular ligado em Avisos > Receber avisos neste celular (`lib/push.js`).
Cada celular recebe no máximo uma por dia, e nada quando não há o que avisar. As chaves de envio são criadas no primeiro uso e
ficam no Blob privado (`push-chaves.json`). No iPhone, só funciona com o site na Tela de Início e iOS 16.4 ou mais novo.

## Leitura da foto da nota

`lib/letras.js` acha e lê as linhas da foto dentro da própria função do Vercel, com os modelos abertos PP-OCRv6 (`modelos/`, licença
Apache 2.0). Não usa serviço de fora, chave nem cartão. `lib/nota.js` entende o que foi lido: total, loja, dia e forma de pagamento.
Quando não tem certeza do valor, a tela pede para olhar na nota. Letra de mão muitas vezes sai errada.

## Cópia de segurança fora do Vercel

Na página Planilhas, o botão "Baixar cópia de segurança" baixa tudo num arquivo. Para o Google guardar uma cópia por semana sozinho,
abra script.google.com, cole o código abaixo com a ligação de leitura da página Planilhas e crie um acionador semanal para `copiar`:

```js
const LIGACAO = 'COLE AQUI A LIGAÇÃO';
function copiar() {
  const nome = 'copia-obras-' + Utilities.formatDate(new Date(), 'America/Cuiaba', 'yyyy-MM-dd') + '.json';
  DriveApp.createFile(nome, UrlFetchApp.fetch(LIGACAO + '&aba=copia').getContentText(), 'application/json');
}
```

## Mexer no projeto

```
npm install
npm test
node testes/servidor-local.js   # http://localhost:4173/#entrar=teste
```

Tipos de gasto e tipos de entrada ficam no começo de `public/js/nucleo.js`.
