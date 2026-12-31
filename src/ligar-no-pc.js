// Liga o jogo neste computador, abre um endereço público e o coloca na página do grupo.
// Usa o ssh do sistema (túnel localhost.run) e o gh já logado. Para desligar: Ctrl+C.
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { iniciar } from './servidor.js';

const REPO = 'maniaadesivosltda/rua-sete';
const RAMO = 'endereco'; // ramo só do endereço: mudar nele não republica o site
const ROTA = `repos/${REPO}/contents/endereco.json`;
const PORTA = Number(process.env.PORT ?? 3000);
const gh = async (...args) => (await promisify(execFile)('gh', ['api', ...args], { windowsHide: true })).stdout;

const jogo = await iniciar({ porta: PORTA });
console.log(`Rua Sete no ar em ${jogo.url}`);

// Dois túneis ao mesmo tempo: o endereço grátis troca sozinho, e o outro segura o jogo.
const tuneis = [null, null]; const ssh = []; let saindo = false; let publicado = null; let espera = null;
async function publicar() {
  const texto = `${JSON.stringify({ urls: tuneis.filter(Boolean) })}\n`;
  if (texto === publicado) return;
  try {
    const { sha } = JSON.parse(await gh(`${ROTA}?ref=${RAMO}`));
    await gh('-X', 'PUT', ROTA, '-f', `branch=${RAMO}`, '-f', 'message=Atualiza o endereço do jogo', '-f', `sha=${sha}`, '-f', `content=${Buffer.from(texto).toString('base64')}`);
    publicado = texto;
  } catch {
    console.error('Não consegui publicar o endereço. Tento de novo em 10 s.');
    if (!saindo) { clearTimeout(espera); espera = setTimeout(publicar, 10000); }
  }
}
function mudou(n, url) {
  if (tuneis[n] === url) return;
  tuneis[n] = url;
  console.log(`${new Date().toLocaleTimeString('pt-BR')} túnel ${n + 1}: ${url ?? 'caiu'}`);
  jogo.mudarEnderecos(tuneis.filter(Boolean));
  clearTimeout(espera); espera = setTimeout(publicar, 1500);
}
function tunel(n) {
  // Sem chaves pessoais: o serviço aceita conexão anônima.
  const p = ssh[n] = spawn('ssh', ['-T', '-o', 'PubkeyAuthentication=no', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'UserKnownHostsFile=dados/hosts-conhecidos',
    '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=2', '-o', 'ExitOnForwardFailure=yes', '-R', `80:127.0.0.1:${PORTA}`, 'nokey@localhost.run'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  let resto = ''; let repetido = false; // endereço igual ao do outro túnel não protege: fecha e pede outro
  p.stdout.on('data', (pedaco) => {
    const linhas = (resto + pedaco).split('\n'); resto = linhas.pop();
    for (const l of linhas) { const url = /https:\/\/[\w-]+(?:\.[\w-]+)*\.lhr\.life\b/.exec(l)?.[0]; if (url && url === tuneis[1 - n]) { repetido = true; p.kill(); } else if (url) mudou(n, url); }
  });
  p.on('error', (erro) => console.error(erro.message));
  p.on('close', () => { if (!saindo) { mudou(n, null); setTimeout(() => tunel(n), repetido ? 10000 : 3000); } });
}
process.on('SIGINT', async () => { saindo = true; ssh.forEach((p) => p?.kill()); tuneis.fill(null); try { await publicar(); } finally { process.exit(); } });

tunel(0);
setTimeout(() => tunel(1), 4000);
