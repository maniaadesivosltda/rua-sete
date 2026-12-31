// Comando administrativo: solta o nome do Miguel. Só roda na máquina do servidor.
import { abrir } from './banco.js';
import { ADMIN } from '../docs/tabuleiro.js';

const { changes } = abrir().prepare('DELETE FROM sessoes WHERE nome = ?').run(ADMIN);
console.log(changes ? `${ADMIN} foi liberado. Entre de novo agora, antes de outra pessoa.` : `${ADMIN} já estava livre.`);
