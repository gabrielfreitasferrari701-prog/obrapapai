import { criarServico } from '../lib/servico.js';
import { armazem } from '../lib/armazem.js';

export const POST = criarServico({ armazem, codigo: process.env.OBRA_CODIGO }).mudarPush;
