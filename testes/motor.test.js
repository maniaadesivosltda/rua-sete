import test from 'node:test';
import assert from 'node:assert/strict';
import { jogar, administrar, calcularAluguel, custoQuitar, Recusa } from '../docs/motor.js';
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
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 3 }), /hipoteca/);
  recusa(() => faz({ ...e, vez: 1 }, 'Miguel', 'quitar', { pos: 1 }), /sua vez/);
  e = faz(e, 'Miguel', 'quitar', { pos: 1 });
  assert.equal(custoQuitar(1), 360);
  assert.deepEqual([e.jogadores[0].saldo, e.props[1].hipotecada], [24940, false]);
});

test('obras: grupo inteiro, por igual, até hotel, venda pela metade', () => {
  let e = mesa(); dar(e, 'Miguel', 1);
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /grupo inteiro/);
  dar(e, 'Miguel', 3);
  e = faz(e, 'Miguel', 'construir', { pos: 1 });
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /por igual/);
  for (const p of [3, 1, 3, 1, 3, 1, 3, 1, 3]) e = faz(e, 'Miguel', 'construir', { pos: p });
  assert.deepEqual([e.props[1].casas, e.props[3].casas, e.jogadores[0].saldo], [5, 5, 20000]);
  recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /hotel/);
  e = faz(e, 'Miguel', 'venderObra', { pos: 1 });
  recusa(() => faz(e, 'Miguel', 'venderObra', { pos: 1 }), /por igual/);
  assert.equal(e.jogadores[0].saldo, 20250);
});

test('não comprar deixa vaga e segue o jogo', () => {
  const e = faz(mesa(), 'Miguel', 'rolar', {}, dados(1, 2));
  recusa(() => faz(e, 'Bruno', 'recusar'), /sua vez/);
  const f = faz(e, 'Miguel', 'recusar');
  assert.deepEqual([f.fase, f.props[3], f.jogadores[0].saldo], ['fim', undefined, 25000]);
  const d = mesa(); d.jogadores[0].pos = 1;
  assert.equal(faz(faz(d, 'Miguel', 'rolar', {}, dados(1, 1)), 'Miguel', 'recusar').fase, 'rolar');
});

test('restituição paga; banco tem 80 peças; dinheiro não se dá de graça', () => {
  const r = mesa(); r.jogadores[0].pos = 35;
  assert.equal(faz(r, 'Miguel', 'rolar', {}, dados(1, 2)).jogadores[0].saldo, 27000);
  const c = mesa(); dar(c, 'Miguel', 1, 3);
  for (const i of CASAS.keys()) if (CASAS[i].grupo && i > 3 && i < 30) { dar(c, 'Bruno', i); c.props[i].casas = 5; }
  assert.equal(faz(c, 'Miguel', 'construir', { pos: 1 }).props[1].casas, 1);
  dar(c, 'Carol', 31); c.props[31].casas = 5;
  recusa(() => faz(c, 'Miguel', 'construir', { pos: 1 }), /Acabaram/);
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
  recusa(() => faz(e, 'Bruno', 'melhorar'), /sua vez/); recusa(() => faz(e, 'Miguel', 'construir', { pos: 1 }), /grupo inteiro/);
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
