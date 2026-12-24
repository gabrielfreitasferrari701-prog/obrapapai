import { criarServico } from '../lib/servico.js';
import { armazem } from '../lib/armazem.js';
import { criarLeitor } from '../lib/nota.js';
import { lerLetras } from '../lib/letras.js';

export const POST = criarServico({ armazem, codigo: process.env.OBRA_CODIGO, leitor: criarLeitor(lerLetras) }).lerNota;
