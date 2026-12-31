import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const CAMINHO = process.env.BANCO ?? 'dados/jogo.db';

export function abrir(caminho = CAMINHO) {
  mkdirSync(dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS sessoes (nome TEXT PRIMARY KEY, chave TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS partida (id INTEGER PRIMARY KEY CHECK (id = 1), estado TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS jogadas (nome TEXT, id TEXT, PRIMARY KEY (nome, id));
    CREATE TABLE IF NOT EXISTS extrato (n INTEGER PRIMARY KEY, partida INTEGER, hora INTEGER, de TEXT, para TEXT,
      valor INTEGER, motivo TEXT, saldo_de INTEGER, saldo_para INTEGER);`);
  return db;
}

export function transacao(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (erro) { db.exec('ROLLBACK'); throw erro; }
}
