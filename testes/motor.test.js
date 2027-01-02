import test from 'node:test';
import assert from 'node:assert/strict';
import { jogar, administrar, esgotar, patrimonio, calcularAluguel, custoQuitar, Recusa } from '../docs/motor.js';
import { CASAS, CARTAS, LINHAS, deSorte } from '../docs/tabuleiro.js';

const zero = { rng: () => 0, agora: 0 };
const dados = (...d) => ({ rng: () => d.shift() - 1, agora: 0 });
function mesa(n = 3) {
  const nomes = ['Miguel', 'Bruno', 'Carol'].slice(0, n);
  let e = administrar(null, { tipo: 'criar', participantes: nomes }, { rng: (k) => k - 1, agora: 0 }).estado;
  e = administrar(e, { tipo: 'iniciar' }, zero).estado;
  assert.deepEqual(e.jogadores.map((j) => j.nome), nomes);
  return e;
}
const dar = (e, dono, ...ps) => ps.forEach((p) => { e.props[p] = { dono, casas: 0, hipotecada: false }; });
const faz = (e, nome, tipo, extra = {}, ctx = zero) => jogar(e, nome, { tipo, ...extra }, ctx).estado;
const recusa = (fn, re) => assert.throws(fn, (x) => x instanceof Recusa && re.test(x.message));

test('tabuleiro tem 40 casas, 22 ruas, 4 transportes e 2 serviços', () => {
  const n = (t) => CASAS.filter((c) => c.tipo === t).length;
  assert.deepEqual([CASAS.length, n('rua'), n('transporte'), n('servico')], [40, 22, 4, 2]);
});

test('aluguel: simples, grupo, casas, hotel, transporte, serviço e hipoteca', () => {
  const e = mesa();
  dar(e, 'Bruno', 1);
  assert.equal(calcularAluguel(e, 1, 7), 20);
  dar(e, 'Bruno', 3);
  assert.equal(calcularAluguel(e, 1, 7), 20);
  e.props[1].casas = 1; assert.equal(calcularAluguel(e, 1, 7), 100);
  e.props[1].casas = 5; assert.equal(calcularAluguel(e, 1, 7), 2500);
  dar(e, 'Bruno', 5, 15); assert.equal(calcularAluguel(e, 5, 7), 3500);
  dar(e, 'Bruno', 25, 35); assert.equal(calcularAluguel(e, 5, 7), 3500);
  dar(e, 'Bruno', 12); assert.equal(calcularAluguel(e, 12, 7), 2800);
  dar(e, 'Bruno', 28); assert.equal(calcularAluguel(e, 12, 7), 5600); assert.equal(calcularAluguel(e, 5, 7), 7000);
  e.props[5].hipotecada = true; assert.equal(calcularAluguel(e, 5, 7), 0);
});

test('aluguel é cobrado ao cair na casa', () => {
  const e = mesa(); dar(e, 'Bruno', 3);
  const f = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.deepEqual([f.jogadores[0].saldo, f.jogadores[1].saldo, f.fase], [24960, 25040, 'fim']);
});

test('compra vale uma vez e respeita a vez', () => {
  let e = faz(mesa(), 'Miguel', 'rolar', {}, dados(1, 2));
  recusa(() => faz(e, 'Bruno', 'comprar'), /sua vez/);
  e = faz(e, 'Miguel', 'comprar');
  assert.equal(e.jogadores[0].saldo, 24400);
  recusa(() => faz(e, 'Miguel', 'comprar'), /comprar/);
});

test('bônus ao passar pela Largada', () => {
  const e = mesa(); e.jogadores[0].pos = 39;
  const f = faz(e, 'Miguel', 'rolar', {}, dados(6, 5));
  assert.deepEqual([f.jogadores[0].pos, f.jogadores[0].saldo], [10, 27000]);
});

test('hipoteca: recebe metade, zera aluguel, quita com 20% na própria vez', () => {
  let e = mesa(); dar(e, 'Miguel', 1, 3);
  e.props[3].casas = 1;
  recusa(() => faz(e, 'Miguel', 'hipotecar', { pos: 1 }), /obras/);
  e.props[3].casas = 0;
  recusa(() => faz(e, 'Bruno', 'hipotecar', { pos: 1 }), /hipotecar/);
  e = faz(e, 'Miguel', 'hipotecar', { pos: 1 });
  assert.equal(e.jogadores[0].saldo, 25300);
  recusa(() => faz(e, 'Miguel', 'hipotecar', { pos: 1 }), /hipotecar/);
  recusa(() => faz({ ...e, vez: 1 }, 'Miguel', 'quitar', { pos: 1 }), /sua vez/);
  e = faz(e, 'Miguel', 'quitar', { pos: 1 });
  assert.equal(custoQuitar(1), 360);
  assert.deepEqual([e.jogadores[0].saldo, e.props[1].hipotecada], [24940, false]);
});

test('obras: só onde o peão caiu, mesmo com a cor inteira; venda por igual e pela metade', () => {
  const e = mesa(); dar(e, 'Miguel', 1, 3);
  for (const fase of ['rolar', 'fim']) for (const pos of [1, 3]) { recusa(() => faz({ ...e, fase }, 'Miguel', 'construir', { pos }), /desconhecida/); recusa(() => faz({ ...e, fase }, 'Miguel', 'melhorar', { pos }), /cair/); }
  // Caiu na 3 com a cor inteira: sobe a 3; a 1 não muda, nem pedindo por ela.
  let f = faz(e, 'Miguel', 'rolar', {}, dados(1, 2)); f = faz(f, 'Miguel', 'melhorar', { niveis: 4, pos: 1 }); f = faz(f, 'Miguel', 'melhorar');
  assert.deepEqual([f.props[1].casas, f.props[3].casas, f.jogadores[0].saldo], [0, 5, 22500]); recusa(() => faz(f, 'Miguel', 'melhorar'), /hotel/);
  f.props[1].casas = 5; f = faz(f, 'Miguel', 'venderObra', { pos: 1 }); recusa(() => faz(f, 'Miguel', 'venderObra', { pos: 1 }), /por igual/);
  assert.equal(f.jogadores[0].saldo, 22750);
});

test('dívida: propriedade entregue ao credor abate o valor; com outro jogador, não', () => {
  const nada = { dinheiro: 0, cartas: 0, props: [] };
  // Caso da partida: aluguel de 8.500, a pessoa tem 5.600 e faltam 2.900.
  const e = mesa(); dar(e, 'Miguel', 31, 1, 3); dar(e, 'Bruno', 29); e.jogadores[0].saldo = 5600; e.dividas = [{ de: 'Miguel', para: 'Bruno', valor: 8500, motivo: 'Aluguel: Brilhante' }];
  const propor = (x, mais = {}, quem = 'Miguel', para = 'Bruno') => faz(x, quem, 'proporTroca', { para, dou: { ...nada, props: [31] }, quero: nada, ...mais });
  const aceita = (x, quem = 'Bruno') => faz(x, quem, 'responderTroca', { troca: x.trocas[0].id, aceitar: true });
  recusa(() => faz(e, 'Miguel', 'pagar'), /falta/);
  let f = propor(e); assert.equal(f.trocas[0].abate, 3000); f = aceita(f);
  assert.deepEqual([f.props[31].dono, f.dividas[0].valor, f.jogadores[0].saldo], ['Bruno', 5500, 5600]); f = faz(f, 'Miguel', 'pagar'); assert.deepEqual([f.dividas, f.jogadores[0].saldo, f.jogadores[1].saldo], [[], 100, 30500]);
  assert.deepEqual(aceita(propor(e, { abate: 8500 })).dividas, []); assert.equal(aceita(propor(e, { abate: 0 })).dividas[0].valor, 8500);
  for (const abate of [-1, 1.5, '5']) recusa(() => propor(e, { abate }), /inválido/); recusa(() => propor(e, { abate: 8501 }), /mudou/); recusa(() => propor(e, { dou: nada, abate: 100 }), /quem deve/);
  // O credor também pode propor; o que ele devolve é descontado. Dívida já paga derruba a proposta.
  const c = faz(e, 'Bruno', 'proporTroca', { para: 'Miguel', dou: { ...nada, dinheiro: 1000 }, quero: { ...nada, props: [31] } }); assert.equal(c.trocas[0].abate, 2000); assert.equal(aceita(c, 'Miguel').dividas[0].valor, 6500);
  const velha = propor(e); velha.dividas = []; recusa(() => aceita(velha), /mudou/);
  const rica = propor(e); rica.jogadores[0].saldo = 9000; assert.deepEqual(faz(rica, 'Miguel', 'pagar').trocas, []);
  const outro = propor(e, { quero: { ...nada, dinheiro: 2900 } }, 'Miguel', 'Carol'); assert.equal(outro.trocas[0].abate, 0); const g = aceita(outro, 'Carol'); assert.deepEqual([g.dividas[0].valor, g.jogadores[0].saldo], [8500, 8500]);
  recusa(() => propor(e, { abate: 10 }, 'Miguel', 'Carol'), /mudou/);
});

test('leilão: quem não compra leva a leilão; maior lance leva, empate é de quem mandou antes', () => {
  const e = faz(mesa(), 'Miguel', 'rolar', {}, dados(1, 2));
  recusa(() => faz(e, 'Bruno', 'recusar'), /sua vez/);
  let f = faz(e, 'Miguel', 'recusar'); const leilao = f.leilao.id; const lance = (x, n, valor) => faz(x, n, 'lance', { leilao, valor });
  assert.deepEqual([f.fase, f.leilao.pos, f.props[3]], ['leilao', 3, undefined]);
  for (const t of ['rolar', 'encerrarVez', 'hipotecar', 'proporTroca']) recusa(() => faz(f, 'Miguel', t), /leilão/);
  for (const v of [-1, 1.5, '5', null, undefined, NaN]) recusa(() => lance(f, 'Bruno', v), /inválido/);
  recusa(() => lance(f, 'Bruno', 25001), /saldo/); recusa(() => faz(f, 'Bruno', 'lance', { leilao: 1, valor: 5 }), /acabou/); recusa(() => faz(e, 'Bruno', 'lance', { leilao, valor: 5 }), /acabou/);
  f = lance(f, 'Carol', 700); recusa(() => lance(f, 'Carol', 900), /já respondeu/); f = lance(f, 'Miguel', 0); assert.equal(f.fase, 'leilao');
  const r = jogar(f, 'Bruno', { tipo: 'lance', leilao, valor: 700 }, zero);
  assert.deepEqual([r.estado.fase, r.estado.leilao, r.estado.props[3].dono, r.estado.jogadores[2].saldo, r.estado.jogadores[1].saldo], ['fim', null, 'Carol', 24300, 25000]);
  assert.deepEqual(r.eventos[0], { t: 'arrematou', quem: 'Carol', pos: 3, valor: 700 });
  assert.equal(lance(f, 'Bruno', 701).props[3].dono, 'Bruno');
  // O tempo acaba com quem respondeu; sem lance, continua vaga.
  assert.equal(esgotar(f, zero).estado.props[3].dono, 'Carol');
  const nada = esgotar(faz(e, 'Miguel', 'recusar'), zero); assert.deepEqual([nada.estado.fase, nada.estado.props[3], nada.eventos[0].t], ['fim', undefined, 'semLance']);
  const pobre = structuredClone(f); pobre.jogadores[2].saldo = 10; assert.equal(esgotar(pobre, zero).estado.props[3], undefined);
  const d = mesa(); d.jogadores[0].pos = 1;
  assert.equal(esgotar(faz(faz(d, 'Miguel', 'rolar', {}, dados(1, 1)), 'Miguel', 'recusar'), zero).estado.fase, 'rolar');
  // Retirar alguém no meio: o lance some; se era a vez dele, o leilão é cancelado.
  const sem = administrar(f, { tipo: 'retirar', nome: 'Carol' }, zero).estado; assert.deepEqual([sem.fase, sem.leilao.lances], ['leilao', { Miguel: 0 }]);
  const fora = administrar(f, { tipo: 'retirar', nome: 'Miguel' }, zero).estado; assert.deepEqual([fora.fase, fora.leilao, fora.jogadores[fora.vez].nome], ['rolar', null, 'Bruno']);
  assert.equal(administrar(f, { tipo: 'encerrar' }, zero).estado.leilao, null);
});

test('Banco: empréstimo para quem chega com menos de 5 mil, parcela a cada passagem, saldo negativo e acerto no fim', () => {
  const chega = (saldo) => { const e = mesa(); Object.assign(e.jogadores[0], { pos: 35, saldo }); return faz(e, 'Miguel', 'rolar', {}, dados(1, 2)); };
  assert.deepEqual([chega(5000).credito, chega(5000).jogadores[0].saldo], [null, 7000]); recusa(() => faz(chega(5000), 'Miguel', 'emprestar', { valor: 5000 }), /Banco/);
  const c = chega(4999); assert.equal(c.credito, true);
  for (const valor of [1, '5000', 20000, null, 'toString']) recusa(() => faz(c, 'Miguel', 'emprestar', { valor }), /valores/); recusa(() => faz(c, 'Bruno', 'emprestar', { valor: 5000 }), /sua vez/);
  let e = faz(c, 'Miguel', 'emprestar', { valor: 5000 }); assert.deepEqual([e.jogadores[0].saldo, e.jogadores[0].emprestimo], [11999, { valor: 5000, parcela: 1070, parcelas: 5, pagas: 0 }]);
  recusa(() => faz(e, 'Miguel', 'emprestar', { valor: 5000 }), /Banco/); assert.equal(patrimonio(e, 'Miguel'), 11999 - 5350);
  assert.deepEqual(faz(c, 'Miguel', 'emprestar', { valor: 10000 }).jogadores[0].emprestimo, { valor: 10000, parcela: 1070, parcelas: 10, pagas: 0 });
  assert.equal(faz(faz(c, 'Miguel', 'encerrarVez'), 'Bruno', 'rolar', {}, dados(4, 6)).credito, null);
  const volta = (x, pos, saldo, ds, extra = {}) => { const y = structuredClone(x); Object.assign(y, { vez: 0, fase: 'rolar' }); Object.assign(y.jogadores[0], { pos, saldo }, extra); return faz(y, 'Miguel', 'rolar', {}, dados(...ds)); };
  // Parar paga e recebe; passar direto paga; não passar não paga; sem saldo fica negativo.
  const parou = volta(e, 35, 3000, [1, 2]).jogadores[0]; assert.deepEqual([parou.saldo, parou.emprestimo.pagas], [3930, 1]);
  const passou = volta(e, 36, 500, [1, 3]).jogadores[0]; assert.deepEqual([passou.saldo, passou.emprestimo.pagas, passou.pos], [500 - 1070 + 2000, 1, 0]);
  assert.equal(volta(e, 38, 500, [1, 3]).jogadores[0].emprestimo.pagas, 0); assert.equal(volta(e, 30, 500, [1, 4]).jogadores[0].emprestimo.pagas, 0);
  const neg = volta(e, 37, 100, [1, 1]); assert.deepEqual([neg.jogadores[0].saldo, neg.fase], [-970, 'comprar']); recusa(() => faz(neg, 'Miguel', 'comprar'), /Saldo/);
  // Com saldo negativo, ainda participa do leilão só como quem não quer, e pode trocar sem dar dinheiro.
  const l = faz(neg, 'Miguel', 'recusar'); recusa(() => faz(l, 'Miguel', 'lance', { leilao: l.leilao.id, valor: 1 }), /saldo/); assert.ok(faz(l, 'Miguel', 'lance', { leilao: l.leilao.id, valor: 0 }));
  const t = structuredClone(neg); t.fase = 'fim'; dar(t, 'Miguel', 1); assert.equal(faz(t, 'Miguel', 'proporTroca', { para: 'Bruno', dou: { dinheiro: 0, cartas: 0, props: [1] }, quero: { dinheiro: 500, cartas: 0, props: [] } }).trocas.length, 1);
  const ultima = structuredClone(e); ultima.jogadores[0].emprestimo.pagas = 4; assert.equal(volta(ultima, 36, 5000, [1, 3]).jogadores[0].emprestimo, null);
  // No fim, o que falta sai do saldo e fica anotado.
  const fim = administrar(neg, { tipo: 'encerrar' }, zero).estado.jogadores[0]; assert.deepEqual([fim.saldo, fim.emprestimo, fim.acerto], [-970 - 4280, null, 4280]);
  const sai = administrar(neg, { tipo: 'retirar', nome: 'Miguel' }, zero).estado.jogadores[0]; assert.deepEqual([sai.saldo, sai.emprestimo], [0, null]);
});

test('automático: resolve cada fase parada e Miguel liga e desliga', () => {
  const e = mesa(); let r = esgotar(e, zero); assert.deepEqual([r.estado.vez, r.estado.fase, r.eventos[0]], [1, 'rolar', { t: 'tempo', quem: 'Miguel', fase: 'rolar' }]);
  const c = faz(e, 'Miguel', 'rolar', {}, dados(1, 2)); assert.equal(esgotar(c, zero).estado.fase, 'leilao');
  const k = structuredClone(e); k.fase = 'carta'; k.jogadores[0].pos = 7; assert.ok(esgotar(k, zero).eventos.some((x) => x.t === 'carta'));
  const p = structuredClone(e); Object.assign(p.jogadores[0], { pos: 10, preso: 1 }); r = esgotar(p, zero); assert.deepEqual([r.estado.jogadores[0].preso, r.estado.vez], [2, 1]);
  const d = structuredClone(e); d.dividas = [{ de: 'Miguel', para: null, valor: 9, motivo: 'x' }]; recusa(() => esgotar(d, zero), /resolver/);
  const x = administrar(e, { tipo: 'automatico', ligado: false }, zero).estado; assert.equal(x.auto, false); assert.equal(administrar(x, { tipo: 'automatico', ligado: true }, zero).estado.auto, true);
  recusa(() => administrar(e, { tipo: 'automatico', ligado: 'sim' }, zero), /ligar/);
  const y = administrar(administrar(x, { tipo: 'encerrar' }, zero).estado, { tipo: 'criar', participantes: ['Miguel', 'Bruno'] }, zero).estado; assert.equal(y.auto, false);
});

test('Banco paga a quem para; banco tem 80 peças; dinheiro não se dá de graça', () => {
  const r = mesa(); r.jogadores[0].pos = 35;
  assert.equal(faz(r, 'Miguel', 'rolar', {}, dados(1, 2)).jogadores[0].saldo, 27000);
  const c = mesa(); dar(c, 'Miguel', 1, 3);
  for (const i of CASAS.keys()) if (CASAS[i].grupo && i > 3 && i < 30) { dar(c, 'Bruno', i); c.props[i].casas = 5; }
  c.melhoria = 1; c.jogadores[0].pos = 1;
  assert.equal(faz(c, 'Miguel', 'melhorar').props[1].casas, 1);
  dar(c, 'Carol', 31); c.props[31].casas = 5;
  recusa(() => faz(c, 'Miguel', 'melhorar'), /Acabaram/);
  recusa(() => faz(mesa(), 'Miguel', 'proporTroca', { para: 'Bruno', dou: { dinheiro: 50, cartas: 0, props: [] }, quero: { dinheiro: 0, cartas: 0, props: [] } }), /emprestar/);
});

test('venda ao banco: só devendo, pelo preço do tabuleiro', () => {
  let e = mesa(); dar(e, 'Bruno', 39); dar(e, 'Miguel', 5);
  recusa(() => faz(e, 'Miguel', 'venderBanco', { pos: 5 }), /devendo/);
  e.props[39].casas = 1; Object.assign(e.jogadores[0], { pos: 36, saldo: 300 });
  e = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'venderBanco', { pos: 5 });
  assert.deepEqual([e.jogadores[0].saldo, e.props[5]], [2300, undefined]);
});

test('prisão: casa, três duplas, carta, dupla, pagar em qualquer rodada e ser obrigado na terceira', () => {
  let e = mesa(); e.jogadores[0].pos = 27;
  e = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.deepEqual([e.jogadores[0].pos, e.jogadores[0].preso, e.fase], [10, 1, 'fim']);
  const t = mesa(); t.duplas = 2;
  assert.equal(faz(t, 'Miguel', 'rolar', {}, dados(2, 2)).jogadores[0].preso, 1);

  const p = mesa(); Object.assign(p.jogadores[0], { pos: 10, preso: 1 });
  recusa(() => faz(p, 'Miguel', 'usarCarta'), /carta/);
  p.jogadores[0].cartas = ['correio'];
  assert.equal(faz(p, 'Miguel', 'usarCarta').jogadores[0].preso, 0);
  const d = faz(p, 'Miguel', 'rolar', {}, dados(5, 5));
  assert.deepEqual([d.jogadores[0].pos, d.jogadores[0].preso, d.rolarDeNovo], [20, 0, false]);
  assert.deepEqual([faz(p, 'Miguel', 'rolar', {}, dados(1, 2)).jogadores[0].preso], [2]);
  for (const preso of [1, 2, 3]) {
    p.jogadores[0].preso = preso;
    const s = faz(p, 'Miguel', 'pagarFianca');
    assert.deepEqual([s.jogadores[0].preso, s.jogadores[0].saldo, s.fase], [0, 24500, 'rolar']);
    assert.equal(faz(s, 'Miguel', 'rolar', {}, dados(4, 6)).jogadores[0].pos, 20);
  }
  recusa(() => faz(p, 'Miguel', 'rolar', {}, dados(5, 5)), /Última rodada/);
  recusa(() => faz(mesa(), 'Miguel', 'pagarFianca'), /Detenção/);
  p.jogadores[0].saldo = 200;
  const q = faz(p, 'Miguel', 'pagarFianca');
  assert.deepEqual([q.dividas[0].valor, q.jogadores[0].saldo], [500, 200]);
  recusa(() => faz(q, 'Miguel', 'rolar'), /dívida/);
});

test('carta: só vira no botão, sorte recebe dos outros, azar paga', () => {
  const e = mesa(); e.jogadores[0].pos = 4;
  const c = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.deepEqual([c.jogadores[0].pos, c.fase, c.jogadores[0].saldo], [7, 'carta', 25000]);
  recusa(() => faz(c, 'Miguel', 'encerrarVez'), /Termine/);
  recusa(() => faz(c, 'Bruno', 'virarCarta'), /sua vez/);
  recusa(() => faz(e, 'Miguel', 'virarCarta'), /carta/);
  const tira = (teste) => {
    const n = CARTAS.correio.findIndex(teste); const x = structuredClone(c);
    x.baralhos.correio = [n, ...x.baralhos.correio.filter((k) => k !== n)];
    return jogar(x, 'Miguel', { tipo: 'virarCarta' }, zero);
  };
  const s = tira((k) => k.cada === 600);
  assert.deepEqual(s.estado.jogadores.map((j) => j.saldo), [26200, 24400, 24400]);
  assert.deepEqual([s.estado.fase, s.eventos[0].sorte], ['fim', true]);
  const a = tira((k) => k.valor === -1500);
  assert.deepEqual([a.estado.jogadores[0].saldo, a.eventos[0].sorte], [23500, false]);
  recusa(() => faz(a.estado, 'Miguel', 'virarCarta'), /carta/);
  const todas = Object.values(CARTAS).flat(); const conta = (f) => todas.filter(f).length;
  assert.deepEqual([todas.length, conta(deSorte), conta((k) => k.cada > 0), conta((k) => k.valor < 0)], [32, 18, 8, 8]);
  const d = structuredClone(c); d.rolarDeNovo = true;
  assert.equal(faz(d, 'Miguel', 'virarCarta', {}, zero).versao, d.versao + 1);
});

test('completar uma linha vence na hora; com dívida aberta, espera', () => {
  assert.deepEqual(LINHAS.map((l) => l.casas.length), [6, 8, 8, 6]);
  const e = mesa(); dar(e, 'Miguel', ...LINHAS[0].casas.filter((i) => i !== 3));
  const v = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'comprar');
  assert.deepEqual([v.status, v.vencedor, v.linha], ['encerrada', 'Miguel', 'de baixo']);
  recusa(() => faz(v, 'Miguel', 'encerrarVez'), /andamento/);
  const d = mesa(); dar(d, 'Bruno', ...LINHAS[3].casas); d.fase = 'fim';
  d.dividas = [{ de: 'Miguel', para: 'Bruno', valor: 10, motivo: 'x' }, { de: 'Carol', para: null, valor: 10, motivo: 'x' }];
  const p = faz(d, 'Miguel', 'pagar');
  assert.equal(p.status, 'ativa');
  assert.equal(faz(p, 'Carol', 'pagar').vencedor, 'Bruno');
});

test('dívida bloqueia a vez e pode ser paga com hipoteca', () => {
  let e = mesa(); dar(e, 'Bruno', 37, 39); dar(e, 'Miguel', 5);
  e.props[39].casas = 1; Object.assign(e.jogadores[0], { pos: 36, saldo: 1500 });
  e = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.equal(e.dividas[0].valor, 2000);
  recusa(() => faz(e, 'Miguel', 'encerrarVez'), /dívida/);
  recusa(() => faz(e, 'Miguel', 'pagar'), /falta/);
  e = faz(faz(e, 'Miguel', 'hipotecar', { pos: 5 }), 'Miguel', 'pagar');
  assert.deepEqual([e.jogadores[0].saldo, e.jogadores[1].saldo, e.dividas.length], [500, 27000, 0]);
});

test('falência para jogador: bens vão ao credor, hipotecada volta ao banco e a vez passa', () => {
  let e = mesa(); dar(e, 'Bruno', 39); dar(e, 'Miguel', 1, 3, 5);
  e.props[5].hipotecada = true; e.props[1].casas = 1; Object.assign(e.jogadores[0], { pos: 36, saldo: 100 });
  recusa(() => faz(e, 'Miguel', 'falir'), /dívida/);
  e = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([e.props[1], e.props[3].dono, e.props[5]], [{ dono: 'Bruno', casas: 0, hipotecada: false }, 'Bruno', undefined]);
  assert.deepEqual([e.jogadores[0].falido, e.jogadores[0].saldo, e.jogadores[1].saldo, e.vez], [true, 0, 26150, 1]);
  recusa(() => faz(e, 'Miguel', 'rolar'), /não está jogando/);
});

test('falência para o banco deixa os bens vagos; último que sobra vence', () => {
  let e = mesa(); dar(e, 'Miguel', 1, 3); Object.assign(e.jogadores[0], { pos: 1, saldo: 10 });
  e = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([e.props, e.vez], [{}, 1]);
  let v = mesa(2); Object.assign(v.jogadores[0], { pos: 1, saldo: 10 });
  v = faz(faz(v, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([v.status, v.vencedor], ['encerrada', 'Bruno']);
});

test('melhorar: ao cair na própria rua sobe um ou vários níveis, mesmo com a cor dividida', () => {
  let e = mesa(); dar(e, 'Miguel', 1); dar(e, 'Bruno', 3, 6); e.jogadores[0].pos = 38;
  recusa(() => faz(e, 'Miguel', 'melhorar'), /própria rua/);
  e = faz(e, 'Miguel', 'rolar', {}, dados(1, 2)); assert.deepEqual([e.melhoria, e.fase, e.jogadores[0].pos], [1, 'fim', 1]);
  recusa(() => faz(e, 'Bruno', 'melhorar'), /sua vez/);
  const pobre = structuredClone(e); pobre.jogadores[0].saldo = 499; recusa(() => faz(pobre, 'Miguel', 'melhorar'), /Saldo/);
  const presa = structuredClone(e); presa.props[1].hipotecada = true; recusa(() => faz(presa, 'Miguel', 'melhorar'), /hipoteca/);
  const cheia = structuredClone(e); cheia.props[1].casas = 5; recusa(() => faz(cheia, 'Miguel', 'melhorar'), /hotel/);
  const antes = e.jogadores[0].saldo; e = faz(e, 'Miguel', 'melhorar');
  assert.deepEqual([e.props[1].casas, e.jogadores[0].saldo, e.melhoria, calcularAluguel(e, 1, 0)], [1, antes - 500, 1, 100]);
  // Vários níveis na mesma parada, num pagamento só.
  for (const niveis of [0, -1, 1.5, 5, '2', null]) recusa(() => faz(e, 'Miguel', 'melhorar', { niveis }), /hotel/);
  const curto = structuredClone(e); curto.jogadores[0].saldo = 1999; recusa(() => faz(curto, 'Miguel', 'melhorar', { niveis: 4 }), /Saldo/);
  const r = jogar(e, 'Miguel', { tipo: 'melhorar', niveis: 4 }, zero); assert.deepEqual([r.estado.props[1].casas, r.estado.jogadores[0].saldo, r.eventos.filter((x) => x.t === 'dinheiro').length], [5, antes - 2500, 1]);
  recusa(() => faz(r.estado, 'Miguel', 'melhorar'), /hotel/);
  const cheio = structuredClone(e); for (let i = 0; i < 16; i++) cheio.props[100 + i] = { dono: 'Carol', casas: i < 15 ? 5 : 3, hipotecada: false };
  recusa(() => faz(cheio, 'Miguel', 'melhorar', { niveis: 2 }), /banco/); assert.equal(faz(cheio, 'Miguel', 'melhorar').props[1].casas, 2);
  // A obra de um não prende a propriedade do outro na mesma cor, e dá para vender a própria.
  recusa(() => faz(e, 'Miguel', 'hipotecar', { pos: 1 }), /obras/);
  assert.equal(faz(e, 'Bruno', 'hipotecar', { pos: 3 }).props[3].hipotecada, true);
  assert.equal(faz(e, 'Miguel', 'venderObra', { pos: 1 }).props[1].casas, 0);
  e = faz(e, 'Miguel', 'encerrarVez'); assert.equal(e.melhoria, null);
  // Partida salva antes desta regra não tem o campo.
  delete e.melhoria; recusa(() => faz(e, 'Bruno', 'melhorar'), /própria rua/); assert.equal(faz(e, 'Bruno', 'rolar', {}, dados(4, 2)).melhoria, 6);
});

test('retirar: antes de começar sai da lista; no meio, tudo volta ao banco, dívidas e vez seguem', () => {
  const tira = (e, nome) => administrar(e, { tipo: 'retirar', nome }, zero).estado;
  let p = administrar(null, { tipo: 'criar', participantes: ['Miguel', 'Bruno', 'Carol'] }, zero).estado;
  p = tira(p, 'Bruno'); assert.equal(p.jogadores.length, 2); recusa(() => tira(p, 'Carol'), /pelo menos 2/);
  let e = mesa(); dar(e, 'Miguel', 1, 3, 5); e.props[1].casas = 2; e.props[5].hipotecada = true;
  e.dividas = [{ de: 'Bruno', para: 'Miguel', valor: 30000, motivo: 'x' }, { de: 'Miguel', para: 'Carol', valor: 9, motivo: 'y' }]; e.fase = 'carta';
  e = tira(e, 'Miguel');
  assert.deepEqual([e.props, e.vez, e.fase, e.status], [{}, 1, 'rolar', 'ativa']);
  assert.deepEqual([e.jogadores[0].falido, e.jogadores[0].retirado, e.jogadores[0].saldo, e.jogadores[2].saldo], [true, true, 0, 25000]);
  assert.deepEqual(e.dividas, [{ de: 'Bruno', para: null, valor: 30000, motivo: 'x' }]);
  recusa(() => tira(e, 'Miguel'), /Escolha alguém/); recusa(() => tira(e, 'Zé'), /Escolha alguém/);
  const v = tira({ ...e, status: 'pausada' }, 'Carol'); assert.deepEqual([v.status, v.vencedor], ['encerrada', 'Bruno']);
});

test('troca: valida posse, só o destinatário aceita', () => {
  let e = mesa(); dar(e, 'Bruno', 1);
  const nada = { dinheiro: 0, cartas: 0, props: [] };
  recusa(() => faz(e, 'Miguel', 'proporTroca', { para: 'Carol', dou: nada, quero: { ...nada, props: [1] } }), /dono/);
  recusa(() => faz(e, 'Miguel', 'proporTroca', { para: 'Bruno', dou: { ...nada, dinheiro: -5 }, quero: nada }), /inválida/);
  e = faz(e, 'Miguel', 'proporTroca', { para: 'Bruno', dou: { ...nada, dinheiro: 100 }, quero: { ...nada, props: [1] } });
  recusa(() => faz(e, 'Carol', 'responderTroca', { troca: 1, aceitar: true }), /para você/);
  recusa(() => faz(e, 'Miguel', 'responderTroca', { troca: 1, aceitar: true }), /para você/);
  e = faz(e, 'Bruno', 'responderTroca', { troca: 1, aceitar: true });
  assert.deepEqual([e.props[1].dono, e.jogadores[0].saldo, e.jogadores[1].saldo], ['Miguel', 24900, 25100]);
  recusa(() => faz(e, 'Bruno', 'responderTroca', { troca: 1, aceitar: true }), /não existe/);
});

test('correção de saldo exige motivo', () => {
  const e = mesa();
  recusa(() => administrar(e, { tipo: 'corrigir', nome: 'Carol', valor: 50, motivo: ' ' }, zero), /motivo/);
  const r = administrar(e, { tipo: 'corrigir', nome: 'Carol', valor: 50, motivo: 'erro de conta' }, zero);
  assert.equal(r.estado.jogadores[2].saldo, 25050);
  assert.match(r.eventos[0].motivo, /erro de conta/);
});
