import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iniciar } from '../src/servidor.js';
import { CASAS, NOMES, GRUPOS } from '../src/tabuleiro.js';
import { doGrupo, valorHipoteca } from '../src/motor.js';

// Gerador fixo, para a partida ser sempre a mesma.
const semente = (s) => (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 2 ** 32) * n); };

async function ambiente(t) {
  const pasta = mkdtempSync(join(tmpdir(), 'rua-sete-'));
  const banco = join(pasta, 'jogo.db');
  const opcoes = { porta: 0, banco, rng: semente(7), log() {} };
  const a = { banco, srv: await iniciar(opcoes) };
  a.reiniciar = async () => { await a.srv.fechar(); a.srv = await iniciar(opcoes); };
  t.after(async () => { await a.srv.fechar(); rmSync(pasta, { recursive: true, force: true }); });
  a.aparelho = () => {
    const p = { cookie: '' };
    p.pedir = async (rota, corpo, cab = { 'x-rua-sete': '1' }) => {
      const r = await fetch(a.srv.url + rota, { method: corpo ? 'POST' : 'GET', headers: { cookie: p.cookie, ...(corpo ? cab : {}) }, body: corpo && JSON.stringify(corpo) });
      const c = r.headers.get('set-cookie');
      if (c) { p.cookie = c.split(';')[0]; p.setCookie = c; }
      return { status: r.status, ...(await r.json()) };
    };
    p.entrar = (nome) => p.pedir('/api/entrar', { nome });
    p.estado = async () => (await p.pedir('/api/estado')).estado;
    p.jogar = async (tipo, extra = {}, id = randomUUID(), versao) =>
      p.pedir('/api/jogar', { id, versao: versao ?? (await p.estado())?.versao, acao: { tipo, ...extra } });
    p.admin = (tipo, extra = {}, id = randomUUID()) => p.pedir('/api/admin', { id, acao: { tipo, ...extra } });
    p.ouvir = async () => {
      const corte = new AbortController();
      const r = await fetch(a.srv.url + '/api/eventos', { headers: { cookie: p.cookie }, signal: corte.signal });
      p.ultimo = null; p.saiu = false; p.desligar = () => corte.abort();
      (async () => {
        let resto = '';
        try {
          for await (const pedaco of r.body.pipeThrough(new TextDecoderStream())) {
            const blocos = (resto + pedaco).split('\n\n'); resto = blocos.pop();
            for (const b of blocos) {
              if (b.startsWith('event: estado')) p.ultimo = JSON.parse(b.split('\ndata: ')[1]);
              if (b.startsWith('event: sair')) p.saiu = true;
            }
          }
        } catch { /* conexão cortada de propósito */ }
      })();
    };
    return p;
  };
  a.grupo = async (nomes) => {
    const g = {};
    for (const n of nomes) { g[n] = a.aparelho(); assert.equal((await g[n].entrar(n)).status, 200); }
    return g;
  };
  return a;
}
const ate = async (cond, oque) => { for (let i = 0; i < 200; i++) { if (cond()) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail(`não aconteceu: ${oque}`); };

test('dois aparelhos no mesmo nome ao mesmo tempo: só um entra', async (t) => {
  const a = await ambiente(t);
  const ps = Array.from({ length: 10 }, () => a.aparelho());
  const r = await Promise.all(ps.map((p) => p.entrar('Carol')));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, ...Array(9).fill(409)]);
  const dono = ps[r.findIndex((x) => x.status === 200)];
  assert.match(dono.setCookie, /HttpOnly; SameSite=Lax/);
  assert.equal((await dono.entrar('Bruno')).status, 409);
  assert.equal((await dono.pedir('/api/entrada')).eu, 'Carol');
});

test('endereço novo: a chave do aparelho recupera o nome, e só o dela', async (t) => {
  const a = await ambiente(t);
  const chave = 'k'.repeat(43);
  assert.equal((await a.aparelho().pedir('/api/entrar', { nome: 'Carol', chave })).status, 200);
  const novo = a.aparelho();
  assert.equal((await novo.pedir('/api/retomar', { chave: 'x'.repeat(43) })).status, 401);
  assert.equal((await novo.pedir('/api/retomar', { chave: 'Carol' })).status, 401);
  assert.equal((await novo.pedir('/api/entrada')).eu, null);
  assert.equal((await a.aparelho().pedir('/api/entrar', { nome: 'Bruno', chave })).status, 409);
  assert.equal((await novo.pedir('/api/retomar', { chave })).status, 200);
  assert.equal((await novo.pedir('/api/entrada')).eu, 'Carol');
});

test('jogador comum não usa poderes do Miguel, não mexe em saldo e não joga fora da vez', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(['Miguel', 'Bruno', 'Carol']);
  for (const [tipo, extra] of [['criar', { participantes: ['Bruno', 'Carol'] }], ['iniciar'], ['pausar'], ['encerrar'], ['liberar', { nome: 'Carol' }], ['corrigir', { nome: 'Bruno', valor: 999, motivo: 'quero mais' }]])
    assert.equal((await g.Bruno.admin(tipo, extra)).status, 403, tipo);
  assert.equal((await g.Bruno.pedir('/api/admin', { nome: 'Miguel', id: randomUUID(), acao: { tipo: 'pausar' } })).status, 403);
  await g.Miguel.admin('criar', { participantes: ['Miguel', 'Bruno', 'Carol'] });
  await g.Miguel.admin('iniciar');
  const antes = await g.Miguel.estado();
  assert.equal(antes.baralhos, undefined);
  const fora = antes.jogadores[1].nome;
  assert.match((await g[fora].jogar('rolar')).erro, /sua vez/);
  assert.match((await g[fora].jogar('rolar', { nome: antes.jogadores[0].nome })).erro, /sua vez/);
  for (const tipo of ['corrigir', 'saldo', 'constructor', '__proto__']) assert.equal((await g.Bruno.jogar(tipo, { valor: 999 })).status, 409, tipo);
  const anonimo = a.aparelho();
  assert.equal((await anonimo.pedir('/api/estado')).status, 401);
  assert.equal((await anonimo.jogar('rolar')).status, 401);
  assert.equal((await g.Miguel.pedir('/api/admin', { id: randomUUID(), acao: { tipo: 'pausar' } }, {})).status, 403, 'sem cabeçalho próprio');
  assert.deepEqual(await g.Miguel.estado(), antes);
});

test('compra enviada duas vezes: só uma vale', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(['Miguel', 'Bruno']);
  await g.Miguel.admin('criar', { participantes: ['Miguel', 'Bruno'] });
  await g.Miguel.admin('iniciar');
  let e = await g.Miguel.estado();
  for (let i = 0; e.fase !== 'comprar'; i++) {
    assert.ok(i < 40);
    await g[e.jogadores[e.vez].nome].jogar(e.dividas.length ? 'pagar' : e.fase === 'rolar' ? 'rolar' : 'encerrarVez');
    e = await g.Miguel.estado();
  }
  const j = e.jogadores[e.vez];
  const id = randomUUID();
  const mesmas = await Promise.all([g[j.nome].jogar('comprar', {}, id, e.versao), g[j.nome].jogar('comprar', {}, id, e.versao)]);
  assert.deepEqual(mesmas.map((r) => [r.status, r.repetida]).sort((x, y) => x[1] - y[1]), [[200, false], [200, true]]);
  assert.equal((await g[j.nome].jogar('comprar', {}, randomUUID(), e.versao)).status, 409);
  const f = await g.Miguel.estado();
  assert.equal(f.jogadores[e.vez].saldo, j.saldo - CASAS[j.pos].preco);
  assert.equal((await g.Miguel.pedir('/api/extrato').then((r) => Object.values(r).filter((x) => x?.motivo?.startsWith('Compra')))).length, 1);
});

test('liberar nomes: Miguel solta os outros; o dele só pelo comando', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(['Miguel', 'Bruno']);
  await g.Bruno.ouvir();
  assert.equal((await g.Miguel.admin('liberar', { nome: 'Miguel' })).status, 403);
  assert.equal((await g.Miguel.admin('liberar', { nome: 'Bruno' })).status, 200);
  await ate(() => g.Bruno.saiu, 'Bruno ser desconectado');
  assert.equal((await g.Bruno.pedir('/api/estado')).status, 401);
  assert.equal((await a.aparelho().entrar('Bruno')).status, 200);
  assert.equal((await a.aparelho().entrar('Miguel')).status, 409);
  execFileSync(process.execPath, [fileURLToPath(new URL('../src/liberar-miguel.js', import.meta.url))], { env: { ...process.env, BANCO: a.banco } });
  assert.equal((await g.Miguel.admin('pausar')).status, 401);
  assert.equal((await a.aparelho().entrar('Miguel')).status, 200);
});

// Robô simples: joga pela pessoa usando só a sessão dela.
async function passo(g, e) {
  const dono = (i) => e.props[i]?.dono;
  if (e.leilao) {
    const l = e.leilao;
    const j = e.jogadores.find((x) => !x.falido && x.nome !== l.de && !l.passaram.includes(x.nome));
    const teto = Math.min(CASAS[l.pos].preco, j.saldo - 200);
    return l.lance + 20 <= teto ? g[j.nome].jogar('lance', { valor: l.lance + 20 }) : g[j.nome].jogar('passar');
  }
  if (e.dividas.length) {
    const d = e.dividas[0]; const j = e.jogadores.find((x) => x.nome === d.de); const p = g[d.de];
    if (j.saldo >= d.valor) return p.jogar('pagar');
    const minhas = Object.keys(e.props).map(Number).filter((i) => dono(i) === d.de);
    const obra = minhas.filter((i) => e.props[i].casas).sort((x, y) => e.props[y].casas - e.props[x].casas)[0];
    if (obra !== undefined) return p.jogar('venderObra', { pos: obra });
    const h = minhas.find((i) => !e.props[i].hipotecada && valorHipoteca(i));
    return h !== undefined ? p.jogar('hipotecar', { pos: h }) : p.jogar('falir');
  }
  if (e.trocas.length) return g[e.trocas[0].para].jogar('responderTroca', { troca: e.trocas[0].id, aceitar: true });
  const j = e.jogadores[e.vez]; const p = g[j.nome];
  if (e.fase === 'comprar') return p.jogar(j.saldo >= CASAS[j.pos].preco ? 'comprar' : 'leiloar');
  if (e.fase === 'rolar') return p.jogar('rolar');
  for (const grupo of Object.keys(GRUPOS)) {
    const ps = doGrupo(grupo); const meus = ps.filter((i) => dono(i) === j.nome);
    if (meus.length === ps.length && ps.every((i) => !e.props[i].hipotecada)) {
      const pos = ps.reduce((x, y) => (e.props[y].casas < e.props[x].casas ? y : x));
      if (e.props[pos].casas < 5 && j.saldo > GRUPOS[grupo].obra + 150) return p.jogar('construir', { pos });
    } else if (meus.length === ps.length - 1) {
      const pos = ps.find((i) => dono(i) !== j.nome); const preco = CASAS[pos].preco * 2;
      if (dono(pos) && j.saldo > preco + 100)
        return p.jogar('proporTroca', { para: dono(pos), dou: { dinheiro: preco, cartas: 0, props: [] }, quero: { dinheiro: 0, cartas: 0, props: [pos] } });
    }
  }
  return p.jogar('encerrarVez');
}

test('7 sessões vão da entrada à vitória vendo o mesmo estado, com queda e reinício no meio', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(NOMES);
  for (const p of Object.values(g)) await p.ouvir();
  await g.Miguel.admin('criar', { participantes: NOMES });
  await g.Miguel.admin('iniciar');
  let e = await g.Miguel.estado(); let n = 0; const vistos = new Set();
  const iguais = async () => {
    await ate(() => Object.values(g).every((p) => p.ultimo?.estado?.versao === e.versao), `todos na versão ${e.versao}`);
    for (const p of Object.values(g)) assert.deepEqual(p.ultimo.estado, e);
  };
  while (e.status !== 'encerrada') {
    assert.ok(++n < 20000, 'partida longa demais');
    const r = await passo(g, e);
    assert.equal(r.status, 200, r.erro);
    e = await g.Miguel.estado();
    assert.ok(e.jogadores.every((j) => j.saldo >= 0));
    if (e.leilao) vistos.add('leilão'); if (e.dividas.length) vistos.add('dívida'); if (e.trocas.length) vistos.add('troca');
    if (n % 25 === 0) await iguais();
    if (n === 60) { g.Carol.desligar(); await g.Carol.ouvir(); await iguais(); }
    if (n === 90) {
      await a.reiniciar();
      for (const p of Object.values(g)) await p.ouvir();
      assert.deepEqual(await g.Daniel.estado(), e);
      assert.equal((await g.Daniel.pedir('/api/entrada')).eu, 'Daniel');
      await iguais();
    }
  }
  await iguais();
  assert.equal(e.jogadores.filter((j) => !j.falido).length, 1);
  assert.equal(e.vencedor, e.jogadores.find((j) => !j.falido).nome);
  t.diagnostic(`${n} jogadas, venceu ${e.vencedor}; apareceram: ${[...vistos].join(', ')}`);
});
