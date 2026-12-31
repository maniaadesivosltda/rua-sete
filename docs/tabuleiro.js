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
const carta = (baralho, icone) => ({ tipo: 'carta', nome: baralho === 'correio' ? 'Correio' : 'Fofoca', baralho, icone });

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

export const CARTAS = {
  correio: [
    { texto: 'Chegou um cartão-postal da Largada. Vá até lá.', ir: 0 },
    { texto: 'Liquidação! Corra para o Iatu Power Shopping.', ir: 39 },
    { texto: 'A feira precisa de ajuda. Vá ao Largo da Feira.', ir: 24 },
    { texto: 'Seu bilhete vale para o próximo transporte.', irProximo: 'transporte' },
    { texto: 'O carteiro errou o endereço. Volte 3 casas.', voltar: 3 },
    { texto: 'Intimação: vá direto para a Detenção.', deter: true },
    { texto: 'Habeas corpus pelo correio. Guarde para sair da Detenção.', livre: true },
    { texto: 'A tia mandou um envelope gordo.', valor: 150 },
    { texto: 'Reembolso de uma compra que você nem lembrava.', valor: 50 },
    { texto: 'Multa por estacionar em cima da calçada.', valor: -40 },
    { texto: 'Vistoria nas obras: 25 por casa e 100 por hotel.', reparo: [25, 100] },
    { texto: 'Você perdeu a aposta do bolão. Pague 25 a cada um.', cada: -25 },
    { texto: 'Chegou o décimo terceiro.', valor: 100 },
    { texto: 'O boleto do condomínio venceu ontem.', valor: -50 },
    { texto: 'Venderam sua bicicleta velha pela internet.', valor: 45 },
    { texto: 'Conta de luz com bandeira vermelha.', valor: -30 },
  ],
  fofoca: [
    { texto: 'Dizem que você volta para a Largada hoje.', ir: 0 },
    { texto: 'Contaram tudo para o guarda. Vá para a Detenção.', deter: true },
    { texto: 'A vizinha conhece o delegado. Guarde para sair da Detenção.', livre: true },
    { texto: 'Seu brigadeiro fez sucesso na quermesse.', valor: 100 },
    { texto: 'Acharam sua carteira, com tudo dentro.', valor: 80 },
    { texto: 'Você ganhou o concurso de fantasia.', valor: 25 },
    { texto: 'É seu aniversário: receba 20 de cada um.', cada: 20 },
    { texto: 'O cachorro comeu o tapete do vizinho.', valor: -60 },
    { texto: 'Dentista de emergência.', valor: -100 },
    { texto: 'A rifa da escola era sua.', valor: 200 },
    { texto: 'Pintura das fachadas: 40 por casa e 115 por hotel.', reparo: [40, 115] },
    { texto: 'Vaquinha para o som da festa.', valor: -50 },
    { texto: 'Seu time ganhou e o bolão também.', valor: 100 },
    { texto: 'Bateu o carro na garagem.', valor: -100 },
    { texto: 'Lavou o carro do vizinho e ganhou um trocado.', valor: 25 },
    { texto: 'Derrubou o bolo do casamento. Compre outro.', valor: -45 },
  ],
};
