// Dados do tabuleiro. Alguns nomes são lugares que a turma conhece.
export const NOMES = ['Miguel', 'Bruno', 'Carol', 'Douglas', 'Maressa', 'Daniel', 'Geovana'];
export const ADMIN = 'Miguel';
export const REGRAS = { saldoInicial: 25000, bonus: 2000, fianca: 500, detencao: 10, pecas: 80 };
// Tempo para cada jogada, com o automático ligado, e para os lances do leilão.
export const LIMITE_VEZ = 40_000;
// Cor de cada jogador. Cada um pode trocar por outra da paleta que esteja livre.
export const CORES = { Miguel: '#e0141c', Bruno: '#0b5cff', Carol: '#ffd60a', Douglas: '#6d1fa8', Maressa: '#00893a', Daniel: '#ff7a00', Geovana: '#ff5cb8' };
export const PALETA = { ...Object.fromEntries(['Vermelho', 'Azul', 'Amarelo', 'Roxo', 'Verde', 'Laranja', 'Rosa'].map((n, i) => [Object.values(CORES)[i], n])), '#00b8c9': 'Turquesa', '#8fdc00': 'Verde-limão', '#7b4320': 'Marrom', '#1d2127': 'Preto', '#f5f5f5': 'Branco', '#8a949e': 'Cinza', '#8c0f3c': 'Vinho' };
export const LIMITE_LEILAO = 40_000;
// Banco: só empresta a quem chega com menos que o teto. Plano: valor -> parcelas. Juros em % sobre o valor.
export const EMPRESTIMO = { teto: 5000, juros: 7, planos: { 5000: 5, 10000: 10 } };
export const parcelaDe = (valor) => valor * (100 + EMPRESTIMO.juros) / 100 / EMPRESTIMO.planos[valor];

export const GRUPOS = {
  telha: { nome: 'Becos', obra: 500 },
  ceu: { nome: 'Ruas', obra: 500 },
  rosa: { nome: 'Ladeiras', obra: 1000 },
  laranja: { nome: 'Travessas', obra: 1000 },
  vermelho: { nome: 'Largos', obra: 1500 },
  amarelo: { nome: 'Avenidas', obra: 1500 },
  verde: { nome: 'Pontos da turma', obra: 2000 },
  roxo: { nome: 'Points', obra: 2000 },
};

// Terreno, 1 a 4 casas e hotel: a tabela do jogo clássico, vezes 10.
const ALUGUEL = {
  600: [20, 100, 300, 900, 1600, 2500], 1000: [60, 300, 900, 2700, 4000, 5500], 1200: [80, 400, 1000, 3000, 4500, 6000],
  1400: [100, 500, 1500, 4500, 6250, 7500], 1600: [120, 600, 1800, 5000, 7000, 9000], 1800: [140, 700, 2000, 5500, 7500, 9500], 2000: [160, 800, 2200, 6000, 8000, 10000],
  2200: [180, 900, 2500, 7000, 8750, 10500], 2400: [200, 1000, 3000, 7500, 9250, 11000], 2600: [220, 1100, 3300, 8000, 9750, 11500], 2800: [240, 1200, 3600, 8500, 10250, 12000],
  3000: [260, 1300, 3900, 9000, 11000, 12750], 3200: [280, 1500, 4500, 10000, 12000, 14000], 3500: [350, 1750, 5000, 11000, 13000, 15000], 4000: [500, 2000, 6000, 14000, 17000, 20000],
};
const rua = (nome, grupo, preco, aluguel = ALUGUEL[preco]) => ({ tipo: 'rua', nome, grupo, preco, aluguel });
const transporte = (nome) => ({ tipo: 'transporte', nome, preco: 2000, taxa: 500 });
const servico = (nome) => ({ tipo: 'servico', nome, preco: 1500, taxa: 400 });
const carta = (baralho, icone) => ({ tipo: 'carta', nome: 'Sorte ou Azar', baralho, icone });

export const CASAS = [
  { tipo: 'largada', nome: 'Largada', valor: REGRAS.bonus },
  rua('Quartinho do Nizete', 'telha', 600),
  carta('fofoca', 'speech-balloon'),
  rua('Beco da Goiaba', 'telha', 600, [40, 200, 600, 1800, 3200, 4500]),
  { tipo: 'imposto', nome: 'Imposto do 9 Dedos', valor: 2000 },
  transporte('Bonde'),
  rua('Rua da Gangorra', 'ceu', 1000),
  carta('correio', 'envelope'),
  rua('Rua do Pipoqueiro', 'ceu', 1000),
  rua('Rua do Sabiá', 'ceu', 1200),
  { tipo: 'detencao', nome: 'Detenção' },
  rua('Ladeira do Fuxico', 'rosa', 1400),
  servico('Usina de Luz'),
  rua('Ladeira do Bolo', 'rosa', 1400),
  rua('Ladeira da Lua', 'rosa', 1600),
  transporte('Balsa'),
  rua('Travessa do Caju', 'laranja', 1800),
  carta('fofoca', 'megaphone'),
  rua('Travessa do Forró', 'laranja', 1800),
  rua('Travessa da Rede', 'laranja', 2000),
  { tipo: 'descanso', nome: 'Praça do Descanso' },
  rua('Largo do Coreto', 'vermelho', 2200),
  carta('correio', 'package'),
  rua('Largo do Cordel', 'vermelho', 2200),
  rua('Largo da Feira', 'vermelho', 2400),
  transporte('Jardineira'),
  rua('Avenida do Sol', 'amarelo', 2600),
  rua('Avenida do Ipê', 'amarelo', 2600),
  servico("Caixa-d'Água"),
  rua('Brilhante', 'amarelo', 2800),
  { tipo: 'va-detencao', nome: 'Vá para a Detenção' },
  rua('Casa do Ladico', 'verde', 3000),
  rua('Leobela', 'verde', 3000),
  carta('fofoca', 'newspaper'),
  rua('Geraldinho', 'verde', 3200),
  transporte('Teleférico'),
  carta('correio', 'postbox'),
  rua('Outback', 'roxo', 3500),
  { tipo: 'restituicao', nome: 'Banco', valor: 2000 },
  rua('Iatu Power Shopping', 'roxo', 4000),
];

// Uma linha é um lado do tabuleiro, de canto a canto. Quem tem todas as propriedades dela vence.
export const LINHAS = ['de baixo', 'da esquerda', 'de cima', 'da direita'].map((nome, lado) => ({
  nome, casas: CASAS.flatMap((c, i) => (c.preco && Math.floor(i / 10) === lado ? [i] : [])),
}));

// "cada" é o valor recebido de cada jogador (ou pago a cada um, se negativo).
export const CARTAS = {
  correio: [
    { icone: 'chequered-flag', texto: 'Chegou um cartão-postal da Largada. Vá até lá.', ir: 0 },
    { icone: 'shopping-bags', texto: 'Liquidação! Corra para o Iatu Power Shopping.', ir: 39 },
    { icone: 'convenience-store', texto: 'A feira precisa de ajuda. Vá ao Largo da Feira.', ir: 24 },
    { icone: 'tram-car', texto: 'Seu bilhete vale para o próximo transporte.', irProximo: 'transporte' },
    { icone: 'postbox', texto: 'O carteiro errou o endereço. Volte 3 casas.', voltar: 3 },
    { icone: 'police-car', texto: 'Intimação: vá direto para a Detenção.', deter: true },
    { icone: 'envelope', texto: 'Habeas corpus pelo correio. Guarde para sair da Detenção.', livre: true },
    { icone: 'package', texto: 'A turma fez uma vaquinha para você.', cada: 600 },
    { icone: 'beer-mug', texto: 'Você organizou o churrasco. Agora todo mundo acerta a parte dele.', cada: 500 },
    { icone: 'bus', texto: 'Imposto da calçada: você estacionou em cima dela.', valor: -1000 },
    { icone: 'house', texto: 'Imposto das obras: R$ 400 por casa e R$ 1.500 por hotel.', reparo: [400, 1500] },
    { icone: 'circus-tent', texto: 'Você perdeu a aposta do bolão. Pague a todos.', cada: -500 },
    { icone: 'kite', texto: 'Você ganhou o campeonato de pipa da rua.', cada: 500 },
    { icone: 'office-building', texto: 'Imposto do condomínio, vencido ontem.', valor: -1500 },
    { icone: 'playground-slide', texto: 'Venderam sua bicicleta velha pela internet.', valor: 1500 },
    { icone: 'light-bulb', texto: 'Imposto da luz, com bandeira vermelha.', valor: -800 },
  ],
  fofoca: [
    { icone: 'chequered-flag', texto: 'Dizem que você volta para a Largada hoje.', ir: 0 },
    { icone: 'police-car', texto: 'Contaram tudo para o guarda. Vá para a Detenção.', deter: true },
    { icone: 'locked', texto: 'A vizinha conhece o delegado. Guarde para sair da Detenção.', livre: true },
    { icone: 'cherry-blossom', texto: 'Seu brigadeiro fez sucesso na quermesse. Todo mundo comprou.', cada: 400 },
    { icone: 'jeans', texto: 'Acharam sua carteira, com tudo dentro.', valor: 2000 },
    { icone: 'accordion', texto: 'Você tocou no forró e passou o chapéu.', cada: 300 },
    { icone: 'birthday-cake', texto: 'É seu aniversário! Cada um traz um presente.', cada: 700 },
    { icone: 'deciduous-tree', texto: 'Imposto do quintal: o cachorro cavou a praça.', valor: -1200 },
    { icone: 'bank', texto: 'Caiu na malha fina. Pague o imposto atrasado.', valor: -2500 },
    { icone: 'speech-balloon', texto: 'A rifa da turma era sua.', cada: 800 },
    { icone: 'houses', texto: 'Imposto das fachadas: R$ 500 por casa e R$ 2.000 por hotel.', reparo: [500, 2000] },
    { icone: 'megaphone', texto: 'Imposto do barulho: a festa passou das dez.', valor: -1000 },
    { icone: 'popcorn', texto: 'Seu time ganhou. Os outros pagam a pipoca.', cada: 400 },
    { icone: 'newspaper', texto: 'Saiu no jornal: imposto novo sobre a garagem.', valor: -2000 },
    { icone: 'potable-water', texto: 'Lavou o carro do vizinho e ganhou um trocado.', valor: 1000 },
    { icone: 'books', texto: 'Imposto sobre livro que você nunca leu.', valor: -900 },
  ],
};
// Emotes que um jogador manda para outro ou para todos, com um intervalo mínimo entre um e outro.
export const EMOTES = ['😂', '😭', '😡', '😱', '🤑', '😴', '👏', '❤️', '🔥', '🖕', '🍅', '💩'];
export const PAUSA_EMOTE = 6000;
export const deSorte = (c) => !(c.valor < 0 || c.cada < 0 || c.reparo || c.deter || c.voltar);
