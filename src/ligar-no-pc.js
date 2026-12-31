// Liga o jogo neste computador, abre um endereço público e o coloca na página do grupo.
// Usa o ssh do sistema (túnel localhost.run) e o gh já logado. Para desligar: Ctrl+C.
import { spawn, execFileSync } from 'node:child_process';
import { iniciar } from './servidor.js';

const REPO = 'maniaadesivosltda/rua-sete';
const ROTA = `repos/${REPO}/contents/docs/endereco.json`;
const PORTA = Number(process.env.PORT ?? 3000);
const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8' });

let publicado = null;
function publicar(url) {
  if (url === publicado) return;
  const atual = JSON.parse(gh(ROTA));
  const texto = `${JSON.stringify({ url })}\n`;
  if (Buffer.from(atual.content, 'base64').toString() !== texto)
    gh('-X', 'PUT', ROTA, '-f', 'message=Atualiza o endereço do jogo', '-f', `sha=${atual.sha}`, '-f', `content=${Buffer.from(texto).toString('base64')}`);
  publicado = url;
  console.log(`Endereço público: ${url || '(fechado)'}`);
}

let ssh; let saindo = false;
function tunel() {
  // Sem chaves pessoais: o serviço aceita conexão anônima.
  ssh = spawn('ssh', ['-T', '-o', 'PubkeyAuthentication=no', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'UserKnownHostsFile=dados/hosts-conhecidos',
    '-o', 'ServerAliveInterval=30', '-o', 'ExitOnForwardFailure=yes', '-R', `80:127.0.0.1:${PORTA}`, 'nokey@localhost.run'], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  let resto = '';
  const ler = (pedaco) => {
    const linhas = (resto + pedaco).split('\n'); resto = linhas.pop();
    for (const l of linhas) {
      const url = /https:\/\/[\w-]+(?:\.[\w-]+)*\.lhr\.life\b/.exec(l)?.[0];
      if (url) try { publicar(url); } catch (erro) { console.error(`Não consegui atualizar a página. Endereço: ${url}\n${erro.message}`); }
    }
  };
  ssh.stdout.on('data', ler); ssh.stderr.on('data', (d) => { ler(d); process.stderr.write(d); });
  ssh.on('error', (erro) => console.error(erro.message));
  ssh.on('close', () => { if (!saindo) { console.log('Túnel caiu. Tentando de novo em 5 s.'); setTimeout(tunel, 5000); } });
}
process.on('SIGINT', () => { saindo = true; ssh?.kill(); try { publicar(''); } finally { process.exit(); } });

const { url } = await iniciar({ porta: PORTA, sempreHttps: true });
console.log(`Rua Sete no ar em ${url}`);
tunel();
