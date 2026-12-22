// Dados inventados, só para mostrar como o sistema fica cheio. Abre com ?exemplo e não grava nada.
import { dataIso, somarDias, dividir } from './nucleo.js';

const OBRAS = [
  { id: 'exemplo-casa', nome: 'Casa do Sr. Antônio', local: 'Rua das Flores, 120, Jardim Bela Vista', cliente: 'Antônio', contrato: 6200000, orcamento: 4500000, pronto: 75, terminada: false },
  { id: 'exemplo-muro', nome: 'Muro e calçada', local: 'Av. Brasil, 45, Centro', cliente: 'Dona Lúcia', contrato: 1400000, orcamento: 900000, pronto: 40, terminada: false },
  { id: 'exemplo-banheiro', nome: 'Reforma do banheiro', local: 'Rua 7, casa 12, Vila Nova', cliente: 'Pedro', contrato: 850000, orcamento: 550000, pronto: 100, terminada: true },
];

// dias atrás, valor, tipo, descrição, loja, etapa, pago, vence em (dias)
const GASTOS = {
  'exemplo-casa': [
    [0, 38650, 'material', 'Cimento, 10 sacos', 'Depósito São José', 'reboco'],
    [1, 120000, 'mao', 'Semana do ajudante', 'Carlos', 'reboco'],
    [2, 9500, 'comida', 'Marmita da equipe', 'Restaurante da Ana', ''],
    [4, 184000, 'material', 'Piso da sala e cozinha', 'Casa do Piso', 'reboco', false, 6],
    [6, 42000, 'frete', 'Caçamba de entulho', 'Leva Entulho', ''],
    [9, 15000, 'combustivel', 'Gasolina', 'Posto Avenida', ''],
    [15, 230000, 'mao', 'Eletricista, metade', 'Marcos', 'eletrica'],
    [18, 96500, 'material', 'Fio, disjuntor e tomada', 'Elétrica Central', 'eletrica'],
    [24, 280000, 'material', 'Portas e janelas, entrada', 'Esquadrias Lima', 'esquadria', false, -2],
    [34, 118000, 'material', 'Cano, caixa d’água e registro', 'Depósito São José', 'hidraulica'],
    [38, 160000, 'mao', 'Encanador', 'Paulo', 'hidraulica'],
    [47, 540000, 'material', 'Madeira e telha', 'Madeireira Bom Jesus', 'telhado', false, undefined, 4, 'cartao'],
    [52, 250000, 'mao', 'Montagem do telhado', 'Carlos', 'telhado'],
    [66, 62000, 'ferramenta', 'Aluguel de betoneira e andaime', 'Loca Tudo', 'estrutura'],
    [70, 415000, 'material', 'Tijolo, areia e ferro', 'Depósito São José', 'estrutura'],
    [78, 320000, 'mao', 'Levantar as paredes', 'Carlos', 'estrutura'],
    [95, 365000, 'material', 'Concreto da fundação', 'Concreteira Forte', 'fundacao'],
    [99, 88000, 'taxa', 'Alvará e projeto', 'Prefeitura', 'fundacao'],
    [102, 145000, 'frete', 'Máquina para limpar o terreno', 'Terraplan', 'fundacao'],
  ],
  'exemplo-muro': [
    [3, 210000, 'material', 'Bloco e cimento', 'Depósito São José', 'externa'],
    [5, 180000, 'mao', 'Ajudante, duas semanas', 'Carlos', 'externa'],
    [12, 165000, 'material', 'Ferro e concreto', 'Concreteira Forte', 'externa'],
    [13, 48000, 'frete', 'Caçamba de entulho', 'Leva Entulho', 'externa', false, 0],
  ],
  'exemplo-banheiro': [
    [60, 235000, 'material', 'Piso, louça e metais', 'Casa do Piso', 'reboco'],
    [58, 190000, 'mao', 'Azulejista', 'Jonas', 'reboco'],
    [62, 62000, 'mao', 'Encanador', 'Paulo', 'hidraulica'],
  ],
};

// dias atrás, valor, tipo, descrição, recebido
const ENTRADAS = {
  'exemplo-casa': [[100, 1500000, 'sinal', ''], [55, 1500000, 'parcela', 'Segunda parcela'], [20, 1000000, 'parcela', 'Terceira parcela'], [-8, 1200000, 'parcela', 'Quarta parcela', false]],
  'exemplo-muro': [[14, 600000, 'sinal', '']],
  'exemplo-banheiro': [[65, 400000, 'sinal', ''], [50, 450000, 'final', '']],
};

export function exemplo() {
  const dia = n => somarDias(dataIso(), n);
  const cada = (grupos, fn) => Object.entries(grupos).flatMap(([obraId, linhas]) => linhas.map((l, i) => fn(obraId, l, i)));
  return {
    v: 1,
    obras: OBRAS,
    gastos: cada(GASTOS, (obraId, [dias, valor, categoria, descricao, loja, etapa, pago = true, vence, vezes, forma = ''], i) => ({
      id: `${obraId}-g${i}`, obraId, valor, categoria, descricao, loja, etapa, pago, data: dia(-dias), vence: vence === undefined ? '' : dia(vence), foto: '', forma,
      // Compra parcelada: a primeira caiu no dia da compra e já foi paga.
      parcelas: vezes ? dividir(valor, vezes, dia(-dias), true).map(p => ({ ...p, pago: p.vence < dataIso() })) : [],
    })),
    avisos: [
      { id: 'exemplo-aviso-1', texto: 'Ligar para o vidraceiro', vence: dia(1), feito: false },
      { id: 'exemplo-aviso-2', texto: 'Renovar o alvará do muro', vence: dia(12), feito: false },
    ],
    entradas: cada(ENTRADAS, (obraId, [dias, valor, tipo, descricao, recebido = true], i) => ({
      id: `${obraId}-e${i}`, obraId, valor, tipo, descricao, recebido, data: dia(-dias),
    })),
  };
}
