import { criarServico } from '../lib/servico.js';
import { armazem } from '../lib/armazem.js';

const servico = criarServico({ armazem, codigo: process.env.OBRA_CODIGO });
export const GET = servico.verWhats;
export const POST = servico.mudarWhats;
