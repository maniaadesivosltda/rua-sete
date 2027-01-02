import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomInt, createHash } from 'node:crypto';
import { createGzip, constants } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { abrir, transacao } from './banco.js';
import { jogar, administrar, esgotar, Recusa, SEM_VERSAO } from '../docs/motor.js';
import { NOMES, ADMIN, CORES, PALETA, EMOTES, PAUSA_EMOTE, LIMITE_VEZ, LIMITE_LEILAO } from '../docs/tabuleiro.js';

// O site é estático e mora em docs/, para o GitHub Pages. Este servidor também o entrega, para rodar no próprio PC.
const PAGINA = 'https://maniaadesivosltda.github.io';
const TIPOS = { webp: 'image/webp', png: 'image/png', html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
const ARQUIVOS = new Set(['index.html', 'app.js', 'arte.js', 'som.js', 'motor.js', 'tabuleiro.js', 'estilo.css', 'icone.svg', 'som.svg']);
const SEGURANCA = {
  'Access-Control-Allow-Origin': PAGINA,
  'Vary': 'Origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};
const resumo = (chave) => createHash('sha256').update(chave).digest('hex');
const CHAVE = /^[\w-]{43}$/;
class Falha extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export function iniciar({ porta = 3000, host = '127.0.0.1', banco, rng = (n) => randomInt(n), relogio = Date.now, log = console.log } = {}) {
  const db = abrir(banco);
  const q = {
    sessao: db.prepare('SELECT nome FROM aparelhos WHERE chave = ?'),
    ocupados: db.prepare('SELECT DISTINCT nome FROM aparelhos'),
    entrar: db.prepare('INSERT OR IGNORE INTO aparelhos (nome, chave) VALUES (?, ?)'),
    sair: db.prepare('DELETE FROM aparelhos WHERE chave = ?'),
    desconectar: db.prepare('DELETE FROM aparelhos WHERE nome = ? AND chave <> ?'),
    ler: db.prepare('SELECT estado FROM partida WHERE id = 1'),
    gravar: db.prepare('INSERT INTO partida (id, estado) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET estado = excluded.estado'),
    jaFoi: db.prepare('SELECT 1 FROM jogadas WHERE nome = ? AND id = ?'),
    marcar: db.prepare('INSERT INTO jogadas (nome, id) VALUES (?, ?)'),
    lancar: db.prepare('INSERT INTO extrato (partida, hora, de, para, valor, motivo, saldo_de, saldo_para) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    extrato: db.prepare('SELECT * FROM extrato WHERE partida = ? ORDER BY n DESC LIMIT 400'),
  };
  q.cores = db.prepare('SELECT nome, cor FROM cores');
  q.pintar = db.prepare('INSERT INTO cores (nome, cor) VALUES (?, ?) ON CONFLICT (nome) DO UPDATE SET cor = excluded.cor');
  const cores = () => ({ ...CORES, ...Object.fromEntries(q.cores.all().map((x) => [x.nome, x.cor])) });
  const ler = () => { const l = q.ler.get(); return l ? JSON.parse(l.estado) : null; };
  const conexoes = new Set();
  let enderecos = [];
  const ultimoEmote = new Map();

  // O relógio da jogada recomeça a cada mudança na mesa; o do leilão, não. Com dívida em aberto ou pausa, não corre.
  // Depois de uma volta inteira só no automático, espera alguém jogar: não há ninguém na mesa.
  let prazo = null; let sozinhas = 0;
  const marcarPrazo = (e) => {
    const parado = e?.status !== 'ativa' || (!e.leilao && (e.auto === false || e.dividas.length || sozinhas >= e.jogadores.filter((j) => !j.falido).length));
    if (parado) { prazo = null; return; }
    const qual = `${e.partida}:${e.leilao ? `leilao ${e.leilao.id}` : e.versao}`;
    if (prazo?.qual !== qual) prazo = { qual, ate: relogio() + (e.leilao ? LIMITE_LEILAO : LIMITE_VEZ) };
  };
  marcarPrazo(ler());

  const pacote = (estado, eventos = []) => {
    // A ordem das cartas e os lances do leilão ficam só no servidor.
    const { baralhos, ...publico } = estado ?? {};
    if (publico.leilao) { const { lances, ...l } = publico.leilao; publico.leilao = { ...l, responderam: Object.keys(lances).sort() }; }
    return {
      agora: relogio(), passaEm: prazo ? Math.max(0, prazo.ate - relogio()) : null, eventos, enderecos, cores: cores(), estado: estado ? publico : null,
      ocupados: q.ocupados.all().map((x) => x.nome),
      online: [...new Set([...conexoes].map((c) => c.nome))],
    };
  };
  const enviar = (c, tipo, dados) => { c.saida.write(`event: ${tipo}\ndata: ${JSON.stringify(dados)}\n\n`); c.saida.flush(constants.Z_SYNC_FLUSH); };
  const conferir = () => {
    for (const c of conexoes) if (q.sessao.get(c.chave)?.nome !== c.nome) { enviar(c, 'sair', {}); c.saida.end(); conexoes.delete(c); }
  };
  const avisar = (eventos) => {
    conferir();
    const estado = ler(); marcarPrazo(estado);
    const p = pacote(estado, eventos);
    for (const c of conexoes) enviar(c, 'estado', p);
  };
  const salvar = ({ estado, eventos }) => {
    q.gravar.run(JSON.stringify(estado));
    for (const e of eventos) if (e.t === 'dinheiro')
      q.lancar.run(estado.partida, relogio(), e.de, e.para, e.valor, e.motivo, e.saldoDe ?? null, e.saldoPara ?? null);
    return eventos;
  };
  const ctx = () => ({ rng });

  // Uma jogada inteira por transação. O mesmo id nunca vale duas vezes.
  const umaVez = (nome, id, fn) => {
    if (typeof id !== 'string' || !/^[\w-]{8,64}$/.test(id)) throw new Falha(400, 'Pedido sem identificação.');
    const eventos = transacao(db, () => {
      if (q.jaFoi.get(nome, id)) return null;
      const r = fn();
      q.marcar.run(nome, id);
      return r;
    });
    if (eventos) avisar(eventos);
    return { ok: true, repetida: !eventos };
  };

  // A chave do aparelho vem no corpo, nunca no endereço. Sem cookie, outro site não consegue jogar em nome de ninguém.
  const corpo = async (req) => {
    const partes = []; let n = 0;
    for await (const p of req) { if ((n += p.length) > 10_000) throw new Falha(413, 'Pedido grande demais.'); partes.push(p); }
    try {
      const j = JSON.parse(Buffer.concat(partes).toString());
      if (j && typeof j === 'object') return j;
    } catch { /* cai na recusa abaixo */ }
    throw new Falha(400, 'Pedido inválido.');
  };
  const json = (res, status, dados, extra = {}) => {
    res.writeHead(status, { ...SEGURANCA, 'Content-Type': 'application/json; charset=utf-8', ...extra });
    res.end(JSON.stringify(dados));
  };

  async function atender(req, res) {
    const rota = `${req.method} ${new URL(req.url, 'http://x').pathname}`;
    const arquivo = rota === 'GET /' ? 'index.html' : rota.slice(5);
    // Quem abrir o endereço do túnel vai para a página do grupo, que é rápida e não muda.
    if (req.method === 'GET' && /\.lhr\.life$/.test(req.headers['x-forwarded-host'] ?? req.headers.host)) {
      res.writeHead(302, { Location: `${PAGINA}/rua-sete/?v=${Date.now()}` });
      return res.end();
    }
    if (req.method === 'GET' && (ARQUIVOS.has(arquivo) || /^(icones\/[a-z-]+\.png|cenas\/[a-z-]+\.webp)$/.test(arquivo))) {
      const dados = await readFile(new URL(`../docs/${arquivo}`, import.meta.url));
      res.writeHead(200, { ...SEGURANCA, 'Content-Type': `${TIPOS[arquivo.split('.')[1]]}; charset=utf-8` });
      return res.end(dados);
    }
    if (req.method !== 'POST') throw new Falha(404, 'Não encontrado.');
    const pedido = await corpo(req);
    if (typeof pedido.chave !== 'string' || !CHAVE.test(pedido.chave)) throw new Falha(401, 'Escolha seu nome para entrar.');
    const chave = resumo(pedido.chave);
    const nome = q.sessao.get(chave)?.nome;
    if (rota === 'POST /api/entrada') return json(res, 200, { eu: nome ?? null, cores: cores(), ocupados: q.ocupados.all().map((x) => x.nome) });

    if (rota === 'POST /api/entrar') {
      if (!NOMES.includes(pedido.nome)) throw new Falha(400, 'Nome desconhecido.');
      if (nome === pedido.nome) return json(res, 200, { ok: true });
      if (nome) throw new Falha(409, `Este aparelho já entrou como ${nome}.`);
      // O mesmo nome pode estar em vários aparelhos; cada aparelho tem um nome só.
      q.entrar.run(pedido.nome, chave);
      json(res, 200, { ok: true });
      log(`${pedido.nome} entrou`);
      return avisar([]);
    }

    if (!nome) throw new Falha(401, 'Escolha seu nome para entrar.');

    if (rota === 'POST /api/sair') {
      q.sair.run(chave);
      for (const c of conexoes) if (c.chave === chave) { conexoes.delete(c); c.saida.end(); }
      json(res, 200, { ok: true });
      log(`${nome} trocou de nome`);
      return avisar([]);
    }

    if (rota === 'POST /api/estado') return json(res, 200, pacote(ler()));
    if (rota === 'POST /api/extrato') return json(res, 200, q.extrato.all(ler()?.partida ?? 0));
    if (rota === 'POST /api/eventos') {
      const minhas = [...conexoes].filter((c) => c.nome === nome);
      if (minhas.length >= 5) { minhas[0].saida.end(); conexoes.delete(minhas[0]); }
      // Comprimido em fluxo: cada estado repete quase tudo do anterior e vira poucos bytes.
      res.writeHead(200, { ...SEGURANCA, 'Content-Type': 'text/event-stream', 'Content-Encoding': 'gzip', 'X-Accel-Buffering': 'no' });
      const saida = createGzip(); saida.pipe(res); saida.on('error', () => {});
      const c = { nome, chave, saida };
      conexoes.add(c);
      res.on('close', () => { conexoes.delete(c); saida.destroy(); });
      return enviar(c, 'estado', pacote(ler()));
    }

    // A cor é da pessoa, não da partida. Duas pessoas nunca ficam com a mesma.
    if (rota === 'POST /api/cor') {
      if (typeof pedido.cor !== 'string' || !Object.hasOwn(PALETA, pedido.cor)) throw new Falha(400, 'Cor desconhecida.');
      const dono = Object.entries(cores()).find(([n, c]) => c === pedido.cor && n !== nome);
      if (dono) throw new Falha(409, `Essa cor já é de ${dono[0]}.`);
      q.pintar.run(nome, pedido.cor);
      json(res, 200, { ok: true });
      return avisar([]);
    }

    // O intervalo vale por nome, em todos os aparelhos dele. Nada disso toca na partida.
    if (rota === 'POST /api/reagir') {
      const { emote, para = null } = pedido;
      if (!EMOTES.includes(emote)) throw new Falha(400, 'Emote desconhecido.');
      if (para !== null && (!NOMES.includes(para) || para === nome)) throw new Falha(400, 'Escolha outra pessoa.');
      const falta = (ultimoEmote.get(nome) ?? -Infinity) + PAUSA_EMOTE - relogio();
      if (falta > 0) throw new Falha(429, `Calma! Espere ${Math.ceil(falta / 1000)} s para mandar outro.`);
      ultimoEmote.set(nome, relogio());
      for (const c of conexoes) enviar(c, 'reacao', { de: nome, para, emote });
      return json(res, 200, { ok: true });
    }

    if (rota === 'POST /api/jogar') {
      const { id, versao, acao } = pedido;
      const r = umaVez(nome, id, () => {
        const estado = ler();
        if (!SEM_VERSAO.has(acao?.tipo) && estado && versao !== estado.versao) throw new Falha(409, 'A mesa mudou. Confira e tente de novo.');
        const feito = salvar(jogar(estado, nome, acao, ctx())); sozinhas = 0;
        return feito;
      });
      log(`${nome}: ${acao.tipo}`);
      return json(res, 200, r);
    }

    if (rota === 'POST /api/admin') {
      if (nome !== ADMIN) throw new Falha(403, `Só ${ADMIN} pode fazer isso.`);
      const { id, acao } = pedido;
      const r = umaVez(nome, id, () => {
        sozinhas = 0;
        if (acao?.tipo !== 'liberar') return salvar(administrar(ler(), acao ?? {}, ctx()));
        if (!NOMES.includes(acao.nome)) throw new Falha(400, 'Nome desconhecido.');
        // O aparelho que deu a ordem continua dentro.
        q.desconectar.run(acao.nome, chave);
        return [];
      });
      log(`${nome} (admin): ${acao.tipo}`);
      return json(res, 200, r);
    }
    throw new Falha(404, 'Não encontrado.');
  }

  const servidor = createServer((req, res) => {
    atender(req, res).catch((erro) => {
      const status = erro instanceof Falha ? erro.status : erro instanceof Recusa ? 409 : 500;
      if (status === 500) console.error(erro);
      if (res.headersSent) return res.end();
      json(res, status, { erro: status === 500 ? 'Erro no servidor.' : erro.message });
    });
  });

  const passarVencida = () => {
    if (!prazo || relogio() < prazo.ate) return;
    // Sem ninguém conectado, o tempo não corre.
    if (!conexoes.size) { prazo.ate = relogio() + LIMITE_VEZ; return; }
    const { qual } = prazo; prazo = null;
    const eventos = transacao(db, () => {
      const e = ler();
      if (qual !== `${e?.partida}:${e?.leilao ? `leilao ${e.leilao.id}` : e?.versao}`) return [];
      log(e.leilao ? 'leilão encerrado' : `${e.jogadores[e.vez].nome}: tempo esgotado (${e.fase})`);
      if (!e.leilao) sozinhas++;
      return salvar(esgotar(e, ctx()));
    });
    avisar(eventos);
  };

  let batida = 0;
  const timer = setInterval(() => {
    try {
      passarVencida();
      if (++batida % 10 === 0) { conferir(); for (const c of conexoes) enviar(c, 'ping', {}); }
    } catch (erro) { console.error(erro); }
  }, 500);

  return new Promise((ok, falhou) => {
    servidor.once('error', falhou);
    servidor.listen(porta, host, () => ok({
      url: `http://${host}:${servidor.address().port}`,
      // Avisa quem está jogando por onde seguir quando um túnel troca de endereço.
      mudarEnderecos: (lista) => { enderecos = lista; avisar([]); },
      fechar: () => new Promise((fim) => {
        clearInterval(timer);
        for (const c of conexoes) c.saida.end();
        servidor.close(() => { db.close(); fim(); });
        servidor.closeAllConnections();
      }),
    }));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { url } = await iniciar({ porta: Number(process.env.PORT ?? 3000), host: process.env.HOST ?? '127.0.0.1' });
  console.log(`Rua Sete no ar em ${url}`);
}
