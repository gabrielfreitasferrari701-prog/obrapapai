// Leitura da planilha do Google. Só mostra dados, nunca grava.
import { criarServico } from '../lib/servico.js';
import { armazem } from '../lib/armazem.js';

export const GET = criarServico({ armazem, codigo: process.env.OBRA_CODIGO, google: process.env.PLANILHA_GOOGLE }).planilha;
