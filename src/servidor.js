import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomInt, createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { abrir, transacao } from './banco.js';
import { jogar, administrar, vencerPrazo, Recusa, SEM_VERSAO } from './motor.js';
import { NOMES, ADMIN } from './tabuleiro.js';

const ARQUIVOS = {
  '/': ['../public/index.html', 'text/html'],
  '/app.js': ['../public/app.js', 'text/javascript'],
  '/estilo.css': ['../public/estilo.css', 'text/css'],
  '/icone.svg': ['../public/icone.svg', 'image/svg+xml'],
  '/motor.js': ['./motor.js', 'text/javascript'],
  '/tabuleiro.js': ['./tabuleiro.js', 'text/javascript'],
};
const SEGURANCA = {
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' https://maniaadesivosltda.github.io; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};
const resumo = (chave) => createHash('sha256').update(chave).digest('hex');
const CHAVE = /^[\w-]{43}$/;
class Falha extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export function iniciar({ porta = 3000, host = '127.0.0.1', sempreHttps = false, banco, rng = (n) => randomInt(n), relogio = Date.now, log = console.log } = {}) {
  const db = abrir(banco);
  const q = {
    sessao: db.prepare('SELECT nome FROM sessoes WHERE chave = ?'),
    ocupados: db.prepare('SELECT nome FROM sessoes'),
    entrar: db.prepare('INSERT OR IGNORE INTO sessoes (nome, chave) VALUES (?, ?)'),
    liberar: db.prepare('DELETE FROM sessoes WHERE nome = ?'),
    ler: db.prepare('SELECT estado FROM partida WHERE id = 1'),
    gravar: db.prepare('INSERT INTO partida (id, estado) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET estado = excluded.estado'),
    jaFoi: db.prepare('SELECT 1 FROM jogadas WHERE nome = ? AND id = ?'),
    marcar: db.prepare('INSERT INTO jogadas (nome, id) VALUES (?, ?)'),
    lancar: db.prepare('INSERT INTO extrato (partida, hora, de, para, valor, motivo, saldo_de, saldo_para) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    extrato: db.prepare('SELECT * FROM extrato WHERE partida = ? ORDER BY n DESC LIMIT 400'),
  };
  const ler = () => { const l = q.ler.get(); return l ? JSON.parse(l.estado) : null; };
  const conexoes = new Set();

  const pacote = (estado, eventos = []) => {
    // A ordem das cartas fica só no servidor.
    const { baralhos, ...publico } = estado ?? {};
    return {
      agora: relogio(), eventos, estado: estado ? publico : null,
      ocupados: q.ocupados.all().map((x) => x.nome),
      online: [...new Set([...conexoes].map((c) => c.nome))],
    };
  };
  const enviar = (c, tipo, dados) => c.res.write(`event: ${tipo}\ndata: ${JSON.stringify(dados)}\n\n`);
  const conferir = () => {
    for (const c of conexoes) if (q.sessao.get(c.chave)?.nome !== c.nome) { enviar(c, 'sair', {}); c.res.end(); conexoes.delete(c); }
  };
  const avisar = (eventos) => {
    conferir();
    const p = pacote(ler(), eventos);
    for (const c of conexoes) enviar(c, 'estado', p);
  };
  const salvar = ({ estado, eventos }) => {
    q.gravar.run(JSON.stringify(estado));
    for (const e of eventos) if (e.t === 'dinheiro')
      q.lancar.run(estado.partida, relogio(), e.de, e.para, e.valor, e.motivo, e.saldoDe ?? null, e.saldoPara ?? null);
    return eventos;
  };
  const ctx = () => ({ rng, agora: relogio() });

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

  const chaveDe = (req) => {
    const c = /(?:^|;\s*)sessao=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '');
    return c && resumo(c[1]);
  };
  const quem = (req) => { const k = chaveDe(req); return k ? q.sessao.get(k)?.nome : undefined; };
  const corpo = async (req) => {
    // Cabeçalho próprio: outro site não consegue enviar jogadas em nome da pessoa.
    if (req.headers['x-rua-sete'] !== '1') throw new Falha(403, 'Pedido recusado.');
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
    const arquivo = req.method === 'GET' && ARQUIVOS[rota.slice(4)];
    if (arquivo) {
      const dados = await readFile(new URL(arquivo[0], import.meta.url));
      res.writeHead(200, { ...SEGURANCA, 'Content-Type': `${arquivo[1]}; charset=utf-8` });
      return res.end(dados);
    }
    const nome = quem(req);
    if (rota === 'GET /api/entrada') return json(res, 200, { eu: nome ?? null, ocupados: q.ocupados.all().map((x) => x.nome) });

    const cookie = (chave) => ({ 'Set-Cookie': `sessao=${chave}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${sempreHttps || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}` });

    // O endereço do túnel muda e leva o cookie junto. A página do grupo guarda a chave do aparelho e a devolve aqui.
    if (rota === 'POST /api/retomar') {
      const { chave } = await corpo(req);
      if (nome) return json(res, 200, { ok: true });
      if (!CHAVE.test(chave) || !q.sessao.get(resumo(chave))) throw new Falha(401, 'Escolha seu nome para entrar.');
      return json(res, 200, { ok: true }, cookie(chave));
    }

    if (rota === 'POST /api/entrar') {
      const { nome: pedido, chave: doAparelho } = await corpo(req);
      if (!NOMES.includes(pedido)) throw new Falha(400, 'Nome desconhecido.');
      if (nome === pedido) return json(res, 200, { ok: true });
      if (nome) throw new Falha(409, `Este aparelho já entrou como ${nome}.`);
      const chave = CHAVE.test(doAparelho) ? doAparelho : randomBytes(32).toString('base64url');
      if (q.sessao.get(resumo(chave))) throw new Falha(409, 'Este aparelho já entrou. Recarregue a página.');
      // A chave primária do banco garante um só dono, mesmo com cliques simultâneos.
      if (!q.entrar.run(pedido, resumo(chave)).changes) throw new Falha(409, 'Este nome acabou de ser ocupado.');
      json(res, 200, { ok: true }, cookie(chave));
      log(`${pedido} entrou`);
      return avisar([]);
    }

    if (!nome) throw new Falha(401, 'Escolha seu nome para entrar.');

    if (rota === 'GET /api/estado') return json(res, 200, pacote(ler()));
    if (rota === 'GET /api/extrato') return json(res, 200, q.extrato.all(ler()?.partida ?? 0));
    if (rota === 'GET /api/eventos') {
      const minhas = [...conexoes].filter((c) => c.nome === nome);
      if (minhas.length >= 5) { minhas[0].res.end(); conexoes.delete(minhas[0]); }
      res.writeHead(200, { ...SEGURANCA, 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' });
      const c = { nome, chave: chaveDe(req), res };
      conexoes.add(c);
      res.on('close', () => { conexoes.delete(c); });
      return enviar(c, 'estado', pacote(ler()));
    }

    if (rota === 'POST /api/jogar') {
      const { id, versao, acao } = await corpo(req);
      const r = umaVez(nome, id, () => {
        const estado = ler();
        if (!SEM_VERSAO.has(acao?.tipo) && estado && versao !== estado.versao) throw new Falha(409, 'A mesa mudou. Confira e tente de novo.');
        return salvar(jogar(estado, nome, acao, ctx()));
      });
      log(`${nome}: ${acao.tipo}`);
      return json(res, 200, r);
    }

    if (rota === 'POST /api/admin') {
      if (nome !== ADMIN) throw new Falha(403, `Só ${ADMIN} pode fazer isso.`);
      const { id, acao } = await corpo(req);
      const r = umaVez(nome, id, () => {
        if (acao?.tipo !== 'liberar') return salvar(administrar(ler(), acao ?? {}, ctx()));
        if (!NOMES.includes(acao.nome)) throw new Falha(400, 'Nome desconhecido.');
        if (acao.nome === ADMIN) throw new Falha(403, `O nome ${ADMIN} só é liberado pelo comando no servidor.`);
        q.liberar.run(acao.nome);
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

  let batida = 0;
  const timer = setInterval(() => {
    try {
      const eventos = transacao(db, () => { const r = vencerPrazo(ler(), ctx()); return r && salvar(r); });
      if (eventos) avisar(eventos);
      if (++batida % 10 === 0) { conferir(); for (const c of conexoes) enviar(c, 'ping', {}); }
    } catch (erro) { console.error(erro); }
  }, 500);

  return new Promise((ok, falhou) => {
    servidor.once('error', falhou);
    servidor.listen(porta, host, () => ok({
      url: `http://${host}:${servidor.address().port}`,
      fechar: () => new Promise((fim) => {
        clearInterval(timer);
        for (const c of conexoes) c.res.end();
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
