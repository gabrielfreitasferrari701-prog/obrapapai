// Chamado todo dia de manhã pelo agendamento do vercel.json.
import { criarServico } from '../lib/servico.js';
import { armazem } from '../lib/armazem.js';

export const GET = criarServico({ armazem, segredo: process.env.CRON_SECRET }).avisarDoDia;
