import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { iniciar } from '../src/servidor.js';
import { CASAS, NOMES, GRUPOS, LINHAS } from '../docs/tabuleiro.js';
import { doGrupo, valorHipoteca } from '../docs/motor.js';

// Gerador fixo, para a partida ser sempre a mesma.
const semente = (s) => (n) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 2 ** 32) * n); };

async function ambiente(t) {
  const pasta = mkdtempSync(join(tmpdir(), 'rua-sete-'));
  const banco = join(pasta, 'jogo.db');
  const opcoes = { porta: 0, banco, rng: semente(7), log() {}, relogio: () => a.agora };
  const a = { banco, agora: 1e12 };
  a.srv = await iniciar(opcoes);
  a.reiniciar = async () => { await a.srv.fechar(); a.srv = await iniciar(opcoes); };
  t.after(async () => { await a.srv.fechar(); rmSync(pasta, { recursive: true, force: true }); });
  a.aparelho = () => {
    const p = { chave: randomBytes(32).toString('base64url') };
    p.pedir = async (rota, corpo = {}) => {
      const r = await fetch(a.srv.url + rota, { method: 'POST', body: JSON.stringify({ chave: p.chave, ...corpo }) });
      return { status: r.status, ...(await r.json()) };
    };
    p.entrar = (nome) => p.pedir('/api/entrar', { nome });
    p.estado = async () => (await p.pedir('/api/estado')).estado;
    p.jogar = async (tipo, extra = {}, id = randomUUID(), versao) =>
      p.pedir('/api/jogar', { id, versao: versao ?? (await p.estado())?.versao, acao: { tipo, ...extra } });
    p.admin = (tipo, extra = {}, id = randomUUID()) => p.pedir('/api/admin', { id, acao: { tipo, ...extra } });
    p.ouvir = async () => {
      const corte = new AbortController();
      const r = await fetch(a.srv.url + '/api/eventos', { method: 'POST', body: JSON.stringify({ chave: p.chave }), signal: corte.signal });
      p.ultimo = null; p.saiu = false; p.reacoes = []; p.desligar = () => corte.abort();
      (async () => {
        let resto = '';
        try {
          for await (const pedaco of r.body.pipeThrough(new TextDecoderStream())) {
            const blocos = (resto + pedaco).split('\n\n'); resto = blocos.pop();
            for (const b of blocos) {
              if (b.startsWith('event: estado')) p.ultimo = JSON.parse(b.split('\ndata: ')[1]);
              if (b.startsWith('event: reacao')) p.reacoes.push(JSON.parse(b.split('\ndata: ')[1]));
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

test('vários aparelhos no mesmo nome: todos entram, jogam e veem o mesmo estado', async (t) => {
  const a = await ambiente(t);
  const ps = Array.from({ length: 10 }, () => a.aparelho());
  const r = await Promise.all(ps.map((p) => p.entrar('Carol')));
  assert.deepEqual(r.map((x) => x.status), Array(10).fill(200));
  const [um, dois] = ps;
  assert.equal((await um.entrar('Bruno')).status, 409);
  const g = await a.grupo(['Miguel', 'Bruno']);
  await g.Miguel.admin('criar', { participantes: ['Carol', 'Bruno'] }); await g.Miguel.admin('iniciar');
  await um.ouvir(); await dois.ouvir(); await ate(() => um.ultimo && dois.ultimo, 'os dois receberem');
  const e = await um.estado(); const daVez = e.jogadores[e.vez].nome === 'Carol' ? [um, dois] : [g.Bruno, g.Bruno];
  // A mesma jogada pedida pelos dois aparelhos ao mesmo tempo só vale uma vez.
  const s = await Promise.all(daVez.map((p) => p.jogar('rolar', {}, randomUUID(), e.versao)));
  assert.deepEqual(s.map((x) => x.status).sort(), [200, 409]);
  await ate(() => um.ultimo.estado.versao === e.versao + 1 && dois.ultimo.estado.versao === e.versao + 1, 'os dois verem a jogada');
  assert.deepEqual(um.ultimo.estado, dois.ultimo.estado);
  // Trocar de nome num aparelho não mexe no outro.
  assert.equal((await um.pedir('/api/sair')).status, 200);
  assert.equal((await um.pedir('/api/entrada')).eu, null);
  assert.equal((await um.entrar('Geovana')).status, 200);
  assert.equal((await dois.pedir('/api/entrada')).eu, 'Carol'); assert.equal(dois.saiu, false);
  um.desligar(); dois.desligar();
});

test('a chave do aparelho é a única credencial', async (t) => {
  const a = await ambiente(t);
  const p = a.aparelho();
  await p.entrar('Carol');
  for (const chave of [undefined, null, '', 'Carol', 'x'.repeat(43), { toString: 1 }]) assert.notEqual((await p.pedir('/api/entrada', { chave })).eu, 'Carol');
  const r = await fetch(a.srv.url + '/api/entrada', { method: 'POST', body: JSON.stringify({ chave: p.chave }) });
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://maniaadesivosltda.github.io');
  assert.equal(r.headers.get('set-cookie'), null);
  for (const f of ['/../src/servidor.js', '/dados/jogo.db', '/endereco.json', '/api/estado']) assert.equal((await fetch(a.srv.url + f)).status, 404, f);
});

test('jogador comum não usa poderes do Miguel, não mexe em saldo e não joga fora da vez', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(['Miguel', 'Bruno', 'Carol']);
  for (const [tipo, extra] of [['criar', { participantes: ['Bruno', 'Carol'] }], ['iniciar'], ['pausar'], ['encerrar'], ['liberar', { nome: 'Carol' }], ['retirar', { nome: 'Carol' }], ['corrigir', { nome: 'Bruno', valor: 999, motivo: 'quero mais' }]])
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
    await g[e.jogadores[e.vez].nome].jogar(e.dividas.length ? 'pagar' : e.fase === 'carta' ? 'virarCarta' : e.fase !== 'rolar' ? 'encerrarVez' : e.jogadores[e.vez].preso === 3 ? 'pagarFianca' : 'rolar');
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

test('emotes: chegam a todos, só os da lista, com intervalo por nome em todos os aparelhos', async (t) => {
  const a = await ambiente(t); const g = await a.grupo(['Carol', 'Bruno']); const outro = a.aparelho(); await outro.entrar('Carol'); await g.Bruno.ouvir(); await ate(() => g.Bruno.ultimo, 'Bruno ligar');
  const r = (p, emote, para) => p.pedir('/api/reagir', { emote, para });
  for (const x of ['<b>', '', null, 'oi', { a: 1 }]) assert.equal((await r(g.Carol, x)).status, 400);
  for (const x of ['Carol', 'Zé', 7]) assert.equal((await r(g.Carol, '😂', x)).status, 400);
  assert.equal((await a.aparelho().pedir('/api/reagir', { emote: '😂' })).status, 401);
  const s = await Promise.all([r(g.Carol, '😂', 'Bruno'), r(outro, '🔥'), r(g.Carol, '😡')]);
  assert.deepEqual(s.map((x) => x.status).sort(), [200, 429, 429]);
  assert.equal((await r(g.Bruno, '👏')).status, 200);
  await ate(() => g.Bruno.reacoes.length === 2, 'os dois emotes chegarem'); assert.equal(g.Bruno.reacoes[0].de, 'Carol'); assert.deepEqual(g.Bruno.reacoes[1], { de: 'Bruno', para: null, emote: '👏' });
  a.agora += 6001; assert.equal((await r(outro, '🔥')).status, 200);
  g.Bruno.desligar();
});

test('automático: 40 segundos por jogada, só com gente na mesa, e Miguel desliga; leilão tem tempo próprio e lance secreto', async (t) => {
  const a = await ambiente(t); const g = await a.grupo(['Miguel', 'Carol']); await g.Miguel.admin('criar', { participantes: ['Miguel', 'Carol'] }); await g.Miguel.admin('iniciar');
  const db = new DatabaseSync(a.banco); const ver = () => g.Miguel.estado(); const falta = async () => (await g.Miguel.pedir('/api/estado')).passaEm;
  const bate = () => new Promise((r) => setTimeout(r, 1100)); const liga = async () => { for (const p of Object.values(g)) await p.ouvir(); };
  const por = async (x) => { const e = { ...JSON.parse(db.prepare('SELECT estado FROM partida').get().estado), vez: 0, fase: 'rolar', dividas: [], ...x }; e.versao++; db.prepare('UPDATE partida SET estado = ?').run(JSON.stringify(e)); await a.reiniciar(); await liga(); return e; };
  a.agora += 41000; await bate(); assert.equal((await ver()).vez, 0, 'sem ninguém conectado não corre');
  let e = await por({}); assert.equal(await falta(), 40000); const [dono, outro] = e.jogadores.map((j) => j.nome);
  a.agora += 39000; await bate(); assert.equal((await ver()).vez, 0); a.agora += 1001; await bate(); assert.equal((await ver()).vez, 1);
  a.agora += 40001; await bate(); e = await ver(); assert.equal(e.vez, 0); assert.equal(await falta(), null, 'uma volta sem ninguém jogar para o relógio');
  for (const x of [{ dividas: [{ de: dono, para: null, valor: 5, motivo: 'x' }] }, { status: 'pausada' }, { auto: false }]) { await por({ status: 'ativa', auto: true, ...x }); assert.equal(await falta(), null); }
  await por({ status: 'ativa', auto: true }); assert.equal((await g.Carol.admin('automatico', { ligado: false })).status, 403);
  await g.Miguel.admin('automatico', { ligado: false }); assert.equal(await falta(), null); await g.Miguel.admin('automatico', { ligado: true }); assert.equal(await falta(), 40000);
  // Leilão corre mesmo com o automático desligado, e um lance não recomeça o tempo.
  e = await por({ fase: 'comprar', auto: false, jogadores: e.jogadores.map((j, i) => ({ ...j, pos: i ? 0 : 3 })) });
  await g[dono].jogar('recusar'); const { id } = (await ver()).leilao; a.agora += 30000;
  const s = await Promise.all([g[outro].jogar('lance', { leilao: id, valor: 1234 }, undefined, 0), g[outro].jogar('lance', { leilao: id, valor: 4321 }, undefined, 0)]); assert.deepEqual(s.map((x) => x.status).sort(), [200, 409]);
  await ate(() => g.Miguel.ultimo?.estado.leilao?.responderam.length === 1, 'o lance chegar'); assert.equal(await falta(), 10000);
  for (const x of [g.Miguel.ultimo, await g.Miguel.pedir('/api/estado'), await g.Carol.pedir('/api/estado')]) { assert.deepEqual(x.estado.leilao, { id, pos: 3, responderam: [outro] }); assert.ok(!/1234|4321/.test(JSON.stringify(x))); }
  a.agora += 10001; await bate(); e = await ver(); assert.deepEqual([e.fase, e.leilao, e.props[3].dono], ['fim', null, outro]);
  db.close();
});

test('banco antigo: quem já tinha entrado continua dentro, e desconectado não volta', async (t) => {
  const a = await ambiente(t); const p = a.aparelho(); const { createHash } = await import('node:crypto'); const { DatabaseSync } = await import('node:sqlite');
  const d = new DatabaseSync(a.banco); d.prepare('INSERT INTO sessoes (nome, chave) VALUES (?, ?)').run('Carol', createHash('sha256').update(p.chave).digest('hex')); d.exec('PRAGMA user_version = 0'); d.close();
  await a.reiniciar(); assert.equal((await p.pedir('/api/entrada')).eu, 'Carol');
  const g = await a.grupo(['Miguel']); await g.Miguel.admin('liberar', { nome: 'Carol' });
  await a.reiniciar(); assert.equal((await p.pedir('/api/entrada')).eu, null);
});

test('desconectar: Miguel solta qualquer nome e mantém o próprio aparelho; o comando solta todos', async (t) => {
  const a = await ambiente(t);
  const g = await a.grupo(['Miguel', 'Bruno']);
  await g.Bruno.ouvir();
  const outro = a.aparelho(); assert.equal((await outro.entrar('Miguel')).status, 200);
  assert.equal((await g.Miguel.admin('liberar', { nome: 'Miguel' })).status, 200);
  assert.equal((await outro.pedir('/api/estado')).status, 401); assert.equal((await g.Miguel.pedir('/api/estado')).status, 200);
  assert.equal((await g.Miguel.admin('liberar', { nome: 'Bruno' })).status, 200);
  await ate(() => g.Bruno.saiu, 'Bruno ser desconectado');
  assert.equal((await g.Bruno.pedir('/api/estado')).status, 401);
  assert.equal((await a.aparelho().entrar('Bruno')).status, 200);
  execFileSync(process.execPath, [fileURLToPath(new URL('../src/liberar-miguel.js', import.meta.url))], { env: { ...process.env, BANCO: a.banco } });
  assert.equal((await g.Miguel.admin('pausar')).status, 401);
  assert.equal((await a.aparelho().entrar('Miguel')).status, 200);
});

// Robô simples: joga pela pessoa usando só a sessão dela.
async function passo(g, e) {
  const dono = (i) => e.props[i]?.dono;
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
  if (e.fase === 'comprar') return p.jogar(j.saldo >= CASAS[j.pos].preco ? 'comprar' : 'recusar');
  if (e.fase === 'leilao') { const x = e.jogadores.find((y) => !y.falido && !e.leilao.responderam.includes(y.nome)); return g[x.nome].jogar('lance', { leilao: e.leilao.id, valor: Math.max(0, Math.min(x.saldo - 3000, CASAS[e.leilao.pos].preco - 100 * e.jogadores.indexOf(x))) }); }
  if (e.credito) return p.jogar('emprestar', { valor: 5000 });
  if (e.fase === 'carta') return p.jogar('virarCarta');
  if (e.fase === 'rolar') return p.jogar(j.preso === 3 ? 'pagarFianca' : 'rolar');
  if (Number.isInteger(e.melhoria) && e.props[e.melhoria].casas < 5 && !e.props[e.melhoria].hipotecada && j.saldo > GRUPOS[CASAS[e.melhoria].grupo].obra + 1500) return p.jogar('melhorar');
  for (const grupo of Object.keys(GRUPOS)) {
    const ps = doGrupo(grupo); const meus = ps.filter((i) => dono(i) === j.nome);
    if (meus.length === ps.length - 1) {
      const pos = ps.find((i) => dono(i) !== j.nome); const preco = CASAS[pos].preco * 2;
      if (dono(pos) && !ps.some((i) => dono(i) === dono(pos) && e.props[i].casas) && j.saldo > preco + 1000)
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
    if (e.leilao) vistos.add('leilão'); if (e.jogadores.some((j) => j.emprestimo)) vistos.add('empréstimo');
    if (e.dividas.length) vistos.add('dívida'); if (e.trocas.length) vistos.add('troca');
    if (n % 25 === 0) await iguais();
    if (n === 30) { g.Carol.desligar(); await g.Carol.ouvir(); await iguais(); }
    if (n === 45) {
      await a.reiniciar();
      for (const p of Object.values(g)) await p.ouvir();
      assert.deepEqual(await g.Daniel.estado(), e);
      assert.equal((await g.Daniel.pedir('/api/entrada')).eu, 'Daniel');
      await iguais();
    }
  }
  await iguais();
  assert.ok(n > 45, 'a partida acabou antes da queda e do reinício');
  if (e.linha) assert.ok(LINHAS.find((l) => l.nome === e.linha).casas.every((i) => e.props[i].dono === e.vencedor));
  else assert.deepEqual(e.jogadores.filter((j) => !j.falido).map((j) => j.nome), [e.vencedor]);
  t.diagnostic(`${n} jogadas, venceu ${e.vencedor}; apareceram: ${[...vistos].join(', ')}`);
});

test('cor: cada um troca a sua, sem repetir, e ela vale para todos e depois de reiniciar', async (t) => {
  const a = await ambiente(t); const g = await a.grupo(['Miguel', 'Carol']); await g.Carol.ouvir(); const cor = (n, c) => g[n].pedir('/api/cor', { cor: c });
  assert.equal((await g.Miguel.pedir('/api/estado')).cores.Miguel, '#e0141c');
  for (const c of ['#123456', null, 'toString', '#fff;x']) assert.equal((await cor('Miguel', c)).status, 400);
  assert.equal((await cor('Miguel', '#ff5cb8')).status, 409); assert.equal((await cor('Miguel', '#00b8c9')).status, 200);
  await ate(() => g.Carol.ultimo?.cores.Miguel === '#00b8c9', 'a cor chegar'); assert.equal((await cor('Carol', '#00b8c9')).status, 409); assert.equal((await cor('Carol', '#e0141c')).status, 200);
  await a.reiniciar(); const { cores } = await g.Carol.pedir('/api/estado'); assert.deepEqual([cores.Miguel, cores.Carol], ['#00b8c9', '#e0141c']); assert.equal((await a.aparelho().pedir('/api/estado')).status, 401); assert.equal((await a.aparelho().pedir('/api/cor', { cor: '#1d2127' })).status, 401);
});
