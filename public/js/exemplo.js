// Dados inventados, só para mostrar como o sistema fica cheio. Abre com ?exemplo e não grava nada.
import { dataIso, somarDias } from './nucleo.js';

export function exemplo() {
  const hoje = dataIso();
  const linhas = [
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
    [47, 540000, 'material', 'Madeira e telha', 'Madeireira Bom Jesus', 'telhado'],
    [52, 250000, 'mao', 'Montagem do telhado', 'Carlos', 'telhado'],
    [66, 62000, 'ferramenta', 'Aluguel de betoneira e andaime', 'Loca Tudo', 'estrutura'],
    [70, 415000, 'material', 'Tijolo, areia e ferro', 'Depósito São José', 'estrutura'],
    [78, 320000, 'mao', 'Levantar as paredes', 'Carlos', 'estrutura'],
    [95, 365000, 'material', 'Concreto da fundação', 'Concreteira Forte', 'fundacao'],
    [99, 88000, 'taxa', 'Alvará e projeto', 'Prefeitura', 'fundacao'],
    [102, 145000, 'frete', 'Máquina para limpar o terreno', 'Terraplan', 'fundacao'],
  ];
  return {
    v: 1,
    obras: [{ id: 'exemplo-casa', nome: 'Casa de exemplo', orcamento: 4500000, terminada: false }],
    gastos: linhas.map(([dias, valor, categoria, descricao, loja, etapa, pago = true, vence], i) => ({
      id: 'exemplo-' + i, obraId: 'exemplo-casa', valor, categoria, descricao, loja, etapa, pago,
      data: somarDias(hoje, -dias), vence: vence === undefined ? '' : somarDias(hoje, vence), foto: '',
    })),
  };
}
