// Comando administrativo: desconecta todos os aparelhos do Miguel. Só roda na máquina do servidor.
import { abrir } from './banco.js';
import { ADMIN } from '../docs/tabuleiro.js';

const { changes } = abrir().prepare('DELETE FROM aparelhos WHERE nome = ?').run(ADMIN);
console.log(changes ? `Aparelhos do ${ADMIN} desconectados: ${changes}. Entre de novo.` : `Nenhum aparelho estava como ${ADMIN}.`);
