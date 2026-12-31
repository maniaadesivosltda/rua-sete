import test from 'node:test';
import assert from 'node:assert/strict';
import { jogar, administrar, vencerPrazo, calcularAluguel, custoQuitar, Recusa } from '../docs/motor.js';
import { CASAS } from '../docs/tabuleiro.js';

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
  assert.equal(calcularAluguel(e, 1, 7), 4);
  dar(e, 'Bruno', 3);
  assert.equal(calcularAluguel(e, 1, 7), 8);
  e.props[1].casas = 1; assert.equal(calcularAluguel(e, 1, 7), 20);
  e.props[1].casas = 5; assert.equal(calcularAluguel(e, 1, 7), 250);
  dar(e, 'Bruno', 5, 15); assert.equal(calcularAluguel(e, 5, 7), 50);
  dar(e, 'Bruno', 25, 35); assert.equal(calcularAluguel(e, 5, 7), 200);
  dar(e, 'Bruno', 12); assert.equal(calcularAluguel(e, 12, 7), 28);
  dar(e, 'Bruno', 28); assert.equal(calcularAluguel(e, 12, 7), 70);
  e.props[5].hipotecada = true; assert.equal(calcularAluguel(e, 5, 7), 0);
});

test('aluguel é cobrado ao cair na casa', () => {
  const e = mesa(); dar(e, 'Bruno', 3);
  const f = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.deepEqual([f.jogadores[0].saldo, f.jogadores[1].saldo, f.fase], [1495, 1505, 'fim']);
});

test('compra vale uma vez e respeita a vez', () => {
  let e = faz(mesa(), 'Miguel', 'rolar', {}, dados(1, 2));
  recusa(() => faz(e, 'Bruno', 'comprar'), /sua vez/);
  e = faz(e, 'Miguel', 'comprar');
  assert.equal(e.jogadores[0].saldo, 1430);
  recusa(() => faz(e, 'Miguel', 'comprar'), /comprar/);
});

test('bônus ao passar pela Largada', () => {
  const e = mesa(); e.jogadores[0].pos = 39;
  const f = faz(e, 'Miguel', 'rolar', {}, dados(6, 5));
  assert.deepEqual([f.jogadores[0].pos, f.jogadores[0].saldo], [10, 1700]);
});

test('hipoteca: recebe metade, zera aluguel, quita com 10%', () => {
  let e = mesa(); dar(e, 'Miguel', 1, 3);
  e.props[3].casas = 1;
  recusa(() => faz(e, 'Miguel', 'hipotecar', { pos: 1 }), /obras/);
  e.props[3].casas = 0;
  recusa(() => faz(e, 'Bruno', 'hipotecar', { pos: 1 }), /hipotecar/);
  e = faz(e, 'Miguel', 'hipotecar', { pos: 1 });
  assert.equal(e.jogadores[0].saldo, 1530);
  recusa(() => faz(e, 'Miguel', 'hipotecar', { pos: 1 }), /hipotecar/);
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 3 }), /hipoteca/);
  e = faz(e, 'Miguel', 'quitar', { pos: 1 });
  assert.equal(custoQuitar(1), 33);
  assert.deepEqual([e.jogadores[0].saldo, e.props[1].hipotecada], [1497, false]);
});

test('obras: grupo inteiro, por igual, até hotel, venda pela metade', () => {
  let e = mesa(); dar(e, 'Miguel', 1);
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /grupo inteiro/);
  dar(e, 'Miguel', 3);
  e = faz(e, 'Miguel', 'construir', { pos: 1 });
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /por igual/);
  for (const p of [3, 1, 3, 1, 3, 1, 3, 1, 3]) e = faz(e, 'Miguel', 'construir', { pos: p });
  assert.deepEqual([e.props[1].casas, e.props[3].casas, e.jogadores[0].saldo], [5, 5, 1000]);
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /hotel/);
  e = faz(e, 'Miguel', 'venderObra', { pos: 1 });
  recusa(() => faz(e, 'Miguel', 'venderObra', { pos: 1 }), /por igual/);
  assert.equal(e.jogadores[0].saldo, 1025);
});

test('leilão: lances, limites, saída e prazo', () => {
  let e = faz(mesa(), 'Miguel', 'rolar', {}, dados(1, 2));
  e = faz(e, 'Miguel', 'leiloar');
  recusa(() => faz(e, 'Miguel', 'encerrarVez'), /leilão/);
  e = faz(e, 'Bruno', 'lance', { valor: 10 });
  recusa(() => faz(e, 'Carol', 'lance', { valor: 10 }), /maior/);
  recusa(() => faz(e, 'Carol', 'lance', { valor: 1501 }), /Saldo/);
  recusa(() => faz(e, 'Carol', 'lance', { valor: 10.5 }), /maior/);
  recusa(() => faz(e, 'Carol', 'lance', { valor: 11 }, { rng: zero.rng, agora: 20000 }), /terminou/);
  assert.equal(vencerPrazo(e, { rng: zero.rng, agora: 19999 }), null);
  const porPrazo = vencerPrazo(e, { rng: zero.rng, agora: 20000 }).estado;
  assert.equal(porPrazo.props[3].dono, 'Bruno');
  e = faz(faz(e, 'Carol', 'passar'), 'Miguel', 'passar');
  assert.deepEqual([e.leilao, e.props[3].dono, e.jogadores[1].saldo], [null, 'Bruno', 1490]);
});

test('leilão sem lances devolve ao banco; pausa congela o prazo', () => {
  let e = faz(faz(mesa(2), 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'leiloar');
  e = administrar(e, { tipo: 'pausar' }, { rng: zero.rng, agora: 5000 }).estado;
  assert.equal(vencerPrazo(e, { rng: zero.rng, agora: 99999 }), null);
  recusa(() => faz(e, 'Bruno', 'lance', { valor: 5 }), /pausada/);
  e = administrar(e, { tipo: 'retomar' }, { rng: zero.rng, agora: 100000 }).estado;
  assert.equal(e.leilao.prazo, 115000);
  e = faz(faz(e, 'Miguel', 'passar'), 'Bruno', 'passar');
  assert.deepEqual([e.leilao, e.props[3]], [null, undefined]);
});

test('prisão: casa, três duplas, fiança, carta, dupla e terceira tentativa', () => {
  let e = mesa(); e.jogadores[0].pos = 27;
  e = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.deepEqual([e.jogadores[0].pos, e.jogadores[0].preso, e.fase], [10, 1, 'fim']);
  const t = mesa(); t.duplas = 2;
  assert.equal(faz(t, 'Miguel', 'rolar', {}, dados(2, 2)).jogadores[0].preso, 1);

  const p = mesa(); Object.assign(p.jogadores[0], { pos: 10, preso: 1 });
  const f = faz(p, 'Miguel', 'fianca');
  assert.deepEqual([f.jogadores[0].saldo, f.jogadores[0].preso, f.fase], [1450, 0, 'rolar']);
  recusa(() => faz(p, 'Miguel', 'usarCarta'), /carta/);
  p.jogadores[0].cartas = ['correio'];
  assert.equal(faz(p, 'Miguel', 'usarCarta').jogadores[0].preso, 0);
  const d = faz(p, 'Miguel', 'rolar', {}, dados(5, 5));
  assert.deepEqual([d.jogadores[0].pos, d.jogadores[0].preso, d.rolarDeNovo], [20, 0, false]);
  assert.deepEqual([faz(p, 'Miguel', 'rolar', {}, dados(1, 2)).jogadores[0].preso], [2]);
  p.jogadores[0].preso = 3;
  const s = faz(p, 'Miguel', 'rolar', {}, dados(4, 6));
  assert.deepEqual([s.jogadores[0].pos, s.jogadores[0].saldo], [20, 1450]);
});

test('dívida bloqueia a vez e pode ser paga com hipoteca', () => {
  let e = mesa(); dar(e, 'Bruno', 37, 39); dar(e, 'Miguel', 5);
  e.props[39].casas = 1; Object.assign(e.jogadores[0], { pos: 36, saldo: 150 });
  e = faz(e, 'Miguel', 'rolar', {}, dados(1, 2));
  assert.equal(e.dividas[0].valor, 225);
  recusa(() => faz(e, 'Miguel', 'encerrarVez'), /dívida/);
  recusa(() => faz(e, 'Miguel', 'pagar'), /falta/);
  e = faz(faz(e, 'Miguel', 'hipotecar', { pos: 5 }), 'Miguel', 'pagar');
  assert.deepEqual([e.jogadores[0].saldo, e.jogadores[1].saldo, e.dividas.length], [25, 1725, 0]);
});

test('falência para jogador: bens vão ao credor e a vez passa', () => {
  let e = mesa(); dar(e, 'Bruno', 39); dar(e, 'Miguel', 1, 3);
  e.props[1].casas = 1; Object.assign(e.jogadores[0], { pos: 36, saldo: 10 });
  recusa(() => faz(e, 'Miguel', 'falir'), /dívida/);
  e = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([e.props[1], e.props[3].dono], [{ dono: 'Bruno', casas: 0, hipotecada: false }, 'Bruno']);
  assert.deepEqual([e.jogadores[0].falido, e.jogadores[0].saldo, e.jogadores[1].saldo, e.vez], [true, 0, 1535, 1]);
  recusa(() => faz(e, 'Miguel', 'rolar'), /não está jogando/);
});

test('falência para o banco leiloa os bens; último que sobra vence', () => {
  let e = mesa(); dar(e, 'Miguel', 1, 3); Object.assign(e.jogadores[0], { pos: 1, saldo: 10 });
  e = faz(faz(e, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([e.leilao.pos, e.filaLeilao, e.vez], [1, [3], 1]);
  let v = mesa(2); Object.assign(v.jogadores[0], { pos: 1, saldo: 10 });
  v = faz(faz(v, 'Miguel', 'rolar', {}, dados(1, 2)), 'Miguel', 'falir');
  assert.deepEqual([v.status, v.vencedor], ['encerrada', 'Bruno']);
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
  assert.deepEqual([e.props[1].dono, e.jogadores[0].saldo, e.jogadores[1].saldo], ['Miguel', 1400, 1600]);
  recusa(() => faz(e, 'Bruno', 'responderTroca', { troca: 1, aceitar: true }), /não existe/);
});

test('correção de saldo exige motivo', () => {
  const e = mesa();
  recusa(() => administrar(e, { tipo: 'corrigir', nome: 'Carol', valor: 50, motivo: ' ' }, zero), /motivo/);
  const r = administrar(e, { tipo: 'corrigir', nome: 'Carol', valor: 50, motivo: 'erro de conta' }, zero);
  assert.equal(r.estado.jogadores[2].saldo, 1550);
  assert.match(r.eventos[0].motivo, /erro de conta/);
});
