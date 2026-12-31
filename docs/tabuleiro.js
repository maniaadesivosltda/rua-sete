// Dados do tabuleiro. Alguns nomes são lugares que a turma conhece.
export const NOMES = ['Miguel', 'Bruno', 'Carol', 'Douglas', 'Maressa', 'Daniel', 'Geovana'];
export const ADMIN = 'Miguel';
export const REGRAS = { saldoInicial: 2500, bonus: 200, fianca: 50, detencao: 10, pecas: 80 };

export const GRUPOS = {
  telha: { nome: 'Becos', obra: 50 },
  ceu: { nome: 'Ruas', obra: 50 },
  rosa: { nome: 'Ladeiras', obra: 100 },
  laranja: { nome: 'Travessas', obra: 100 },
  vermelho: { nome: 'Largos', obra: 150 },
  amarelo: { nome: 'Avenidas', obra: 150 },
  verde: { nome: 'Pontos da turma', obra: 200 },
  roxo: { nome: 'Points', obra: 200 },
};

const rua = (nome, grupo, preco, base) => ({
  tipo: 'rua', nome, grupo, preco,
  aluguel: [1, 5, 15, 38, 50, 62].map((m, i) => (i ? Math.round((base * m) / 5) * 5 : base)),
});
const transporte = (nome) => ({ tipo: 'transporte', nome, preco: 200, taxa: 50 });
const servico = (nome) => ({ tipo: 'servico', nome, preco: 150, taxa: 40 });
const carta = (baralho, icone) => ({ tipo: 'carta', nome: 'Sorte ou Azar', baralho, icone });

export const CASAS = [
  { tipo: 'largada', nome: 'Largada' },
  rua('Beco do Varal', 'telha', 60, 4),
  carta('fofoca', 'speech-balloon'),
  rua('Beco da Goiaba', 'telha', 70, 5),
  { tipo: 'imposto', nome: 'Imposto do 9 Dedos', valor: 200 },
  transporte('Bonde'),
  rua('Rua da Gangorra', 'ceu', 100, 7),
  carta('correio', 'envelope'),
  rua('Rua do Pipoqueiro', 'ceu', 100, 7),
  rua('Rua do Sabiá', 'ceu', 120, 9),
  { tipo: 'detencao', nome: 'Detenção' },
  rua('Ladeira do Fuxico', 'rosa', 140, 11),
  servico('Usina de Luz'),
  rua('Ladeira do Bolo', 'rosa', 140, 11),
  rua('Ladeira da Lua', 'rosa', 160, 13),
  transporte('Balsa'),
  rua('Travessa do Caju', 'laranja', 180, 15),
  carta('fofoca', 'megaphone'),
  rua('Travessa do Forró', 'laranja', 180, 15),
  rua('Travessa da Rede', 'laranja', 200, 17),
  { tipo: 'descanso', nome: 'Praça do Descanso' },
  rua('Largo do Coreto', 'vermelho', 220, 19),
  carta('correio', 'package'),
  rua('Largo do Cordel', 'vermelho', 220, 19),
  rua('Largo da Feira', 'vermelho', 240, 21),
  transporte('Jardineira'),
  rua('Avenida do Sol', 'amarelo', 260, 23),
  rua('Avenida do Ipê', 'amarelo', 260, 23),
  servico("Caixa-d'Água"),
  rua('Avenida da Brisa', 'amarelo', 280, 25),
  { tipo: 'va-detencao', nome: 'Vá para a Detenção' },
  rua('Casa do Ladico', 'verde', 300, 27),
  rua('Leobela', 'verde', 300, 27),
  carta('fofoca', 'newspaper'),
  rua('Geraldinho', 'verde', 320, 29),
  transporte('Teleférico'),
  carta('correio', 'postbox'),
  rua('Outback', 'roxo', 350, 35),
  { tipo: 'restituicao', nome: 'Restituição do Imposto', valor: 200 },
  rua('Iatu Power Shopping', 'roxo', 400, 45),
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
    { icone: 'package', texto: 'A turma fez uma vaquinha para você.', cada: 25 },
    { icone: 'beer-mug', texto: 'Você organizou o churrasco. Agora todo mundo acerta a parte dele.', cada: 15 },
    { icone: 'bus', texto: 'Imposto da calçada: você estacionou em cima dela.', valor: -40 },
    { icone: 'house', texto: 'Imposto das obras: 25 por casa e 100 por hotel.', reparo: [25, 100] },
    { icone: 'circus-tent', texto: 'Você perdeu a aposta do bolão. Pague a todos.', cada: -25 },
    { icone: 'kite', texto: 'Você ganhou o campeonato de pipa da rua.', cada: 20 },
    { icone: 'office-building', texto: 'Imposto do condomínio, vencido ontem.', valor: -50 },
    { icone: 'playground-slide', texto: 'Venderam sua bicicleta velha pela internet.', valor: 45 },
    { icone: 'light-bulb', texto: 'Imposto da luz, com bandeira vermelha.', valor: -30 },
  ],
  fofoca: [
    { icone: 'chequered-flag', texto: 'Dizem que você volta para a Largada hoje.', ir: 0 },
    { icone: 'police-car', texto: 'Contaram tudo para o guarda. Vá para a Detenção.', deter: true },
    { icone: 'locked', texto: 'A vizinha conhece o delegado. Guarde para sair da Detenção.', livre: true },
    { icone: 'cherry-blossom', texto: 'Seu brigadeiro fez sucesso na quermesse. Todo mundo comprou.', cada: 15 },
    { icone: 'jeans', texto: 'Acharam sua carteira, com tudo dentro.', valor: 80 },
    { icone: 'accordion', texto: 'Você tocou no forró e passou o chapéu.', cada: 10 },
    { icone: 'birthday-cake', texto: 'É seu aniversário! Cada um traz um presente.', cada: 20 },
    { icone: 'deciduous-tree', texto: 'Imposto do quintal: o cachorro cavou a praça.', valor: -60 },
    { icone: 'bank', texto: 'Caiu na malha fina. Pague o imposto atrasado.', valor: -100 },
    { icone: 'speech-balloon', texto: 'A rifa da turma era sua.', cada: 30 },
    { icone: 'houses', texto: 'Imposto das fachadas: 40 por casa e 115 por hotel.', reparo: [40, 115] },
    { icone: 'megaphone', texto: 'Imposto do barulho: a festa passou das dez.', valor: -50 },
    { icone: 'popcorn', texto: 'Seu time ganhou. Os outros pagam a pipoca.', cada: 15 },
    { icone: 'newspaper', texto: 'Saiu no jornal: imposto novo sobre a garagem.', valor: -100 },
    { icone: 'potable-water', texto: 'Lavou o carro do vizinho e ganhou um trocado.', valor: 25 },
    { icone: 'books', texto: 'Imposto sobre livro que você nunca leu.', valor: -45 },
  ],
};
export const deSorte = (c) => !(c.valor < 0 || c.cada < 0 || c.reparo || c.deter || c.voltar);
