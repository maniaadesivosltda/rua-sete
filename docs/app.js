import { CASAS, GRUPOS, NOMES, ADMIN, LINHAS, REGRAS } from './tabuleiro.js?v=20261231e';
import { calcularAluguel, taxaAtual, doGrupo, patrimonio, valorHipoteca, custoQuitar } from './motor.js?v=20261231e';
import { ilustrar, cena, construcao } from './arte.js?v=20261231e';
import { efeito, gosto, mudar, musicaLigada, prepararSom, acertar } from './som.js?v=20261231e';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = (n) => `R$ ${Number(n).toLocaleString('pt-BR')}`;
const CORES = { Miguel: '#d64532', Bruno: '#0c6aa8', Carol: '#fec235', Douglas: '#624299', Maressa: '#0c7355', Daniel: '#e2456f', Geovana: '#a8d528' };
const pinta = (n) => `--cor:${CORES[n]};--letra:${['Carol', 'Geovana'].includes(n) ? '#122b2c' : '#fff'}`;
const cor = (c) => (c.grupo ? `--g:var(--${c.grupo});--gl:${['ceu', 'amarelo', 'laranja', 'rosa'].includes(c.grupo) ? '#122b2c' : '#fff'}` : c.tipo === 'carta' ? `--g:${c.baralho === 'correio' ? '#4fb3d9' : '#f59ab5'}` : '');
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
// Segue o sistema, a não ser que a pessoa escolha no botão Som.
const sistemaCalmo = matchMedia('(prefers-reduced-motion: reduce)');
const poucoMovimento = { get matches() { const g = localStorage.getItem('animacoes'); return g ? g === '0' : sistemaCalmo.matches; } };
const acalmar = () => document.documentElement.classList.toggle('calmo', poucoMovimento.matches);
acalmar(); sistemaCalmo.addEventListener('change', acalmar);

let eu = null, estado = null, info = { ocupados: [], online: [] }, ultimoSinal = 0;
let enviando = false, animando = false, vista = { pos: {}, saldo: {} };
const fila = [];
const PONTOS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const bolinhas = (n) => PONTOS[n].map((p) => `<i style="grid-area:${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}"></i>`).join('');
// Miguel vê a mesa; os outros usam o aparelho como controle. Cada um pode trocar.
const modo = () => document.body.dataset.modo;
// No monitor, a mesa tem o controle ao lado, que pode ser escondido. Em tela estreita, os painéis ficam embaixo do tabuleiro.
const larga = matchMedia('(min-width: 900px)');
const comLateral = () => modo() === 'mesa' && larga.matches;
let lateral = localStorage.getItem('lateral') !== '0';
function arrumarLateral() {
  document.body.dataset.painel = modo() === 'controle' || larga.matches ? 'controle' : 'lista';
  $('#lateral').hidden = comLateral() && !lateral;
  $('#ver-lateral').hidden = !comLateral(); $('#ver-modo').hidden = comLateral();
  chamarLateral();
}
// Com o controle escondido, o botão avisa quando a partida espera por você.
function chamarLateral() {
  const espera = eu === ADMIN && (!estado || estado.status === 'preparada') || estado?.status === 'ativa' && (minhaVez() || estado.dividas.some((d) => d.de === eu) || estado.trocas.some((t) => t.para === eu));
  const chama = !lateral && espera; const o = $('#ver-lateral');
  o.className = chama ? '' : 'leve'; o.setAttribute('aria-expanded', lateral);
  o.textContent = lateral ? 'Esconder controle' : chama ? 'Sua vez: mostrar controle' : 'Mostrar controle';
}
function alternarLateral() {
  lateral = !lateral; localStorage.setItem('lateral', lateral ? '1' : '0'); arrumarLateral();
  enquadrar(cam, false); if (!animando && estado) pintarPeoes();
}
larga.addEventListener('change', () => { if (eu) { arrumarLateral(); enquadrar(); } });
function trocarModo(m) {
  document.body.dataset.modo = m; localStorage.setItem('modo', m); arrumarLateral();
  $('#ver-modo').textContent = m === 'mesa' ? 'Usar como controle' : 'Ver tabuleiro'; acertar();
  if (m === 'mesa') enquadrar(); pintar();
}
const abrirAba = (a) => { document.body.dataset.aba = a; document.querySelectorAll('[data-aba]').forEach((x) => { if (x !== document.body) x.setAttribute('aria-current', x.dataset.aba === a); }); };
const dizer = (texto) => { $('#situacao').textContent = texto; const f = $('.visor .frase'); if (f) f.textContent = texto; };
// Só troca o conteúdo se mudou: refazer um botão entre apertar e soltar engole o clique.
const desenhado = new WeakMap();
const por = (el, html) => { if (desenhado.get(el) !== html) { el.innerHTML = html; desenhado.set(el, html); } };
const jog = (n) => estado?.jogadores.find((j) => j.nome === n);
const minhaVez = () => estado?.status === 'ativa' && estado.jogadores[estado.vez].nome === eu;

/* ---------- rede ---------- */
// A chave identifica este aparelho. Fica só aqui e no servidor (lá, apenas o resumo dela).
let chave = localStorage.getItem('rua-sete-chave');
if (!chave) {
  chave = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  localStorage.setItem('rua-sete-chave', chave);
}
// No GitHub Pages, o servidor pode ter mais de um endereço, e eles mudam durante o jogo.
let servidor = location.hostname.endsWith('.github.io') ? null : '';
let conhecidos = JSON.parse(localStorage.getItem('enderecos') ?? '[]'); let ultimaBusca = 0; let buscas = 0;
const guardar = (lista) => {
  const bons = [].concat(lista ?? []).filter((u) => /^https:\/\/[\w-]+(-3000\.app\.github\.dev|(\.[\w-]+)*\.lhr\.life)$/.test(u));
  if (bons.length) { conhecidos = bons; localStorage.setItem('enderecos', JSON.stringify(bons)); }
};
// Fica com o primeiro endereço que responder de verdade.
const primeiroVivo = () => Promise.any(conhecidos.map(async (u) => {
  const r = await fetch(`${u}/api/entrada`, { method: 'POST', body: JSON.stringify({ chave }), signal: AbortSignal.timeout(8000) });
  if (!r.ok || !Array.isArray((await r.json()).ocupados)) throw new Error('não é a mesa'); return u;
})).catch(() => null);
let procura = null;
const acharServidor = () => (procura ??= (async () => {
  if (servidor === '') return true;
  servidor = await primeiroVivo();
  // A lista pública tem limite de consultas por hora: espaça as buscas quando a mesa está fechada.
  if (!servidor && Date.now() - ultimaBusca > Math.min(60000, 5000 * buscas)) {
    ultimaBusca = Date.now(); buscas++;
    const ler = (u, cab) => fetch(u, { cache: 'no-store', headers: cab }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const r = await ler('https://api.github.com/repos/maniaadesivosltda/rua-sete/contents/endereco.json?ref=endereco', { Accept: 'application/vnd.github.raw+json' })
      ?? await ler('https://raw.githubusercontent.com/maniaadesivosltda/rua-sete/endereco/endereco.json') ?? await ler(`endereco.json?t=${Date.now()}`);
    guardar(r?.urls ?? r?.url); servidor = await primeiroVivo();
  }
  if (servidor) buscas = 0;
  return !!servidor;
})().finally(() => { procura = null; }));
// Texto simples no corpo evita a consulta extra do navegador (CORS) antes de cada pedido.
async function pedir(rota, corpo = {}) {
  if (servidor === null) throw new Error('Mesa fechada.');
  const r = await fetch(servidor + rota, { method: 'POST', body: JSON.stringify({ chave, ...corpo }) });
  const dados = await r.json();
  if (!r.ok) throw Object.assign(new Error(dados.erro ?? 'Algo deu errado.'), { status: r.status });
  return dados;
}
async function mandar(rota, acao) {
  if (enviando) return false;
  enviando = true; pintarAcoes();
  // O mesmo id vai em todas as tentativas: se a resposta se perder, a jogada não se repete.
  const pedido = { id: crypto.randomUUID(), versao: estado?.versao, acao };
  try {
    for (let i = 0; ; i++) {
      try { await pedir(rota, pedido); return true; } catch (erro) {
        if (erro.status || i === 4) throw erro;
        await espera(700 * (i + 1)); await acharServidor();
      }
    }
  } catch (erro) {
    if (erro.status === 401) entrada(); else avisar(erro.status ? erro.message : 'Sem conexão. Tente de novo.');
    return false;
  } finally { enviando = false; pintarAcoes(); }
}
const jogar = (tipo, extra = {}) => mandar('/api/jogar', { tipo, ...extra });
const admin = (tipo, extra = {}) => mandar('/api/admin', { tipo, ...extra });

let ligacao = 0; let corte = null;
async function conectar() {
  const minha = ++ligacao; corte?.abort();
  while (minha === ligacao) {
    corte = new AbortController();
    try {
      const r = await fetch(`${servidor}/api/eventos`, { method: 'POST', body: JSON.stringify({ chave }), signal: corte.signal });
      if (r.status === 401) return entrada();
      if (!r.ok) throw new Error('sem fluxo');
      const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader(); let resto = '';
      for (;;) {
        const { done, value } = await leitor.read(); if (done || minha !== ligacao) break;
        ultimoSinal = Date.now(); $('#rede').textContent = '';
        const blocos = (resto + value).split('\n\n'); resto = blocos.pop();
        for (const b of blocos) {
          const [, tipo, dados] = /^event: (\w+)\ndata: (.*)$/s.exec(b) ?? [];
          if (tipo === 'estado') receber(JSON.parse(dados));
          if (tipo === 'sair') return entrada('Seu nome foi liberado. Escolha de novo para entrar.');
        }
      }
    } catch { /* tenta de novo abaixo */ }
    if (minha !== ligacao) return;
    $('#rede').textContent = 'Reconectando…'; if (!await acharServidor()) await espera(2500); ultimoSinal = Date.now();
  }
}
// Sem notícia do servidor há 12 s, ou celular voltando do descanso: refaz a conexão.
const conferirSinal = () => { if (eu && !document.hidden && Date.now() - ultimoSinal > 12000) corte?.abort(); };
setInterval(conferirSinal, 3000); document.addEventListener('visibilitychange', conferirSinal);

let relogioAviso;
function avisar(texto) {
  $('#aviso').textContent = texto; $('#aviso').classList.add('on');
  clearTimeout(relogioAviso); relogioAviso = setTimeout(() => $('#aviso').classList.remove('on'), 4500);
}

/* ---------- entrada ---------- */
let relogioEntrada;
async function entrada(msg) {
  eu = null; ligacao++; corte?.abort(); estado = null; fila.length = 0; tirarCarta();
  $('#janela').close(); $('#jogo').hidden = true; $('#entrada').hidden = false;
  if (msg) avisar(msg);
  clearInterval(relogioEntrada); relogioEntrada = setInterval(verNomes, 3000);
  await verNomes();
}
async function verNomes() {
  const recado = $('#entrada p'); let r;
  if (servidor === null && !await acharServidor()) { recado.textContent = 'Procurando a mesa… Se demorar, ela pode estar fechada.'; $('#nomes').inert = true; }
  else {
    try { r = await pedir('/api/entrada'); } catch { recado.textContent = 'Procurando a mesa…'; $('#nomes').inert = true; await acharServidor(); }
  }
  if (r?.eu) return eu ? undefined : abrirJogo(r.eu);
  if (r) { recado.textContent = 'Toque no seu nome para entrar.'; $('#nomes').inert = false; }
  const html = NOMES.map((n) => { const o = r?.ocupados.includes(n); return `<button class="fachada" style="${pinta(n)};--casa:url(cenas/fachada-${n.toLowerCase()}.webp)" data-entrar="${n}" ${o ? 'disabled' : ''}><span>${n}</span>${o ? '<small>Ocupado</small>' : ''}</button>`; }).join('');
  if ($('#nomes').dataset.html !== html) { $('#nomes').innerHTML = html; $('#nomes').dataset.html = html; }
}
function abrirJogo(nome) {
  clearInterval(relogioEntrada);
  eu = nome; $('#entrada').hidden = true; $('#jogo').hidden = false; $('#ver-admin').hidden = nome !== ADMIN;
  ultimoSinal = Date.now(); abrirAba('jogar');
  trocarModo(localStorage.getItem('modo') ?? (nome === ADMIN ? 'mesa' : 'controle')); conectar();
}

/* ---------- estado e fila de animações ---------- */
function receber(p) {
  if (servidor && p.enderecos?.length) {
    guardar(p.enderecos);
    // O endereço em uso saiu da lista: passa para o outro sem esperar a conexão cair.
    if (!p.enderecos.includes(servidor)) { servidor = conhecidos[0]; setTimeout(() => corte?.abort(), 50); }
  }
  if (estado && p.estado && p.estado.versao < Math.max(estado.versao, ...fila.map((x) => x.estado?.versao ?? 0))) return;
  fila.push(p); if (!animando) andarFila();
}
// Espera soltar o botão antes de redesenhar, para o clique não se perder.
let apertado = 0;
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) apertado = Date.now(); }, true);
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => setTimeout(() => { apertado = 0; }, 30), true);
async function andarFila() {
  animando = true;
  while (fila.length) {
    while (apertado && Date.now() - apertado < 1500) await espera(20);
    const p = fila.shift();
    const seguido = estado && p.estado && p.estado.versao === estado.versao + 1 && p.estado.partida === estado.partida;
    info = p;
    if (seguido && p.eventos.length && !document.hidden && fila.length < 3) {
      pintarAcoes();
      // Pagamentos do mesmo motivo (como os da carta de sorte) voam juntos.
      const passos = [];
      for (const ev of p.eventos) {
        const u = passos.at(-1);
        if (ev.t !== 'dinheiro') passos.push(ev); else if (u?.t === 'dinheiro' && u.evs[0].motivo === ev.motivo) u.evs.push(ev); else passos.push({ t: 'dinheiro', evs: [ev] });
      }
      for (const ev of passos) { try { await animar(ev); } catch (erro) { console.error(erro); } }
    }
    const eraMinha = minhaVez(); estado = p.estado;
    if (minhaVez() && !eraMinha) { abrirAba('jogar'); efeito('vez'); if (modo() === 'controle') navigator.vibrate?.(120); }
    if (estado?.dividas.some((d) => d.de === eu)) abrirAba('jogar');
    vista = { pos: {}, saldo: {} };
    for (const j of estado?.jogadores ?? []) { vista.pos[j.nome] = j.pos; vista.saldo[j.nome] = j.saldo; }
    pintar();
  }
  animando = false; pintarAcoes();
}

/* ---------- desenho ---------- */
const lugar = (i) => i <= 10 ? [11, 11 - i] : i <= 20 ? [21 - i, 1] : i <= 30 ? [1, i - 19] : [i - 29, 11];
const medida = (k) => (k === 1 ? 0.75 : k === 11 ? 11.25 : k) / 12 * 100;
const ponto = (i) => { const [l, c] = lugar(i); return [medida(c), medida(l)]; };
// O peão fica na beirada de dentro da casa, para não tapar o nome.
const pouso = (i) => { const [x, y] = ponto(i); if (i % 10 === 0) return [x, y - 1.5]; const d = 4.7; return [[x, y - d], [x + d, y], [x, y + d], [x - d, y]][Math.floor(i / 10)]; };

function montarTabuleiro() {
  CASAS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = `casa ${i % 10 ? ['baixo', 'esquerda', 'cima', 'direita'][Math.floor(i / 10)] : 'canto'}`; b.dataset.casa = i;
    b.style.cssText = `grid-area:${lugar(i).join('/')};${cor(c)}`;
    b.innerHTML = `<span class="arte">${ilustrar(c)}${c.tipo === 'rua' ? '<span class="frente"></span>' : ''}</span><span class="texto"><span class="nome">${esc(c.nome)}</span>${c.preco || c.valor ? `<span class="preco">${c.tipo === 'restituicao' ? '+ ' : ''}R$ ${c.preco ?? c.valor}</span>` : ''}</span><span class="dono"></span>`;
    $('#centro').before(b);
  });
  const giro = { 1: '', 2: 'rotateY(90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)', 5: 'rotateY(-90deg)', 6: 'rotateY(180deg)' };
  const face = (n) => `<span style="transform:${giro[n]} translateZ(calc(var(--l) / 2))">${bolinhas(n)}</span>`;
  $('#dados').innerHTML = `<div class="dado">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div>`.repeat(2);
  porDados([3, 4]);
  $('#cena').innerHTML = cena();
}
/* ---------- câmera ---------- */
let cam = { z: 1, x: 0, y: 0 }; let seguir = localStorage.getItem('seguir') === '1';
function enquadrar({ z, x, y } = { z: 1, x: 0, y: 0 }, suave = true) {
  const m = $('#mesa'); const { offsetWidth: larg, offsetHeight: alt } = $('#tabuleiro');
  z = Math.min(4, Math.max(0.5, z));
  const lim = (lado, total) => Math.max(0, (lado * z - total) / 2 + (z > 1 ? 40 : 0));
  const [lx, ly] = [lim(larg, m.clientWidth), lim(alt, m.clientHeight)];
  cam = { z, x: Math.min(lx, Math.max(-lx, x)), y: Math.min(ly, Math.max(-ly, y)) };
  $('#camera').classList.toggle('suave', suave); m.classList.toggle('perto', z >= 1.7);
  $('#camera').style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`;
  $('#quanto').textContent = `${Math.round(cam.z * 100)}%`;
}
// Mantém parado o ponto da mesa que está debaixo do cursor ou dos dedos.
function aproximar(fator, px = 0, py = 0, suave = true) {
  const z = Math.min(4, Math.max(0.5, cam.z * fator)); const k = z / cam.z;
  enquadrar({ z, x: px - (px - cam.x) * k, y: py - (py - cam.y) * k }, suave);
}
function focar(i) {
  const [x, y] = ponto(i); const { offsetWidth: larg, offsetHeight: alt } = $('#tabuleiro'); const z = Math.max(1.8, cam.z);
  enquadrar({ z, x: -(x / 100 - 0.5) * larg * z, y: -(y / 100 - 0.5) * alt * z });
}
function ligarCamera() {
  const m = $('#mesa'); const dedos = new Map(); let arrastou = false; let inicio = null;
  const relativo = (e) => { const r = m.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  m.addEventListener('wheel', (e) => { e.preventDefault(); aproximar(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), ...relativo(e), false); }, { passive: false });
  m.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') dedos.clear(); // o botão pode ter sido solto fora da janela
    if (e.target.closest('#zoom, .cartao, .carta')) { arrastou = false; return; }
    if (!dedos.size) { arrastou = false; inicio = relativo(e); }
    dedos.set(e.pointerId, relativo(e));
  });
  addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId)) return;
    const antes = [...dedos.values()]; const agora = relativo(e);
    if (!arrastou && dedos.size === 1 && Math.hypot(agora[0] - inicio[0], agora[1] - inicio[1]) < 7) return;
    arrastou = true; m.classList.add('arrastando');
    const [ax, ay] = dedos.get(e.pointerId); dedos.set(e.pointerId, agora);
    if (dedos.size === 1) return enquadrar({ z: cam.z, x: cam.x + agora[0] - ax, y: cam.y + agora[1] - ay }, false);
    const dist = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]); const meioDe = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const depois = [...dedos.values()]; const [mx, my] = meioDe(depois); const [nx, ny] = meioDe(antes);
    cam.x += mx - nx; cam.y += my - ny; aproximar(dist(depois) / Math.max(1, dist(antes)), mx, my, false);
  });
  const soltar = (e) => { dedos.delete(e.pointerId); if (!dedos.size) m.classList.remove('arrastando'); };
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
  // Depois de arrastar, soltar em cima de uma casa não deve abri-la.
  m.addEventListener('click', (e) => { if (arrastou && !e.target.closest('#zoom')) { e.stopPropagation(); e.preventDefault(); } arrastou = false; }, true);
  const botaoSeguir = $('[data-zoom=seguir]'); botaoSeguir.setAttribute('aria-pressed', seguir);
  $('#zoom').addEventListener('click', (e) => {
    const q = e.target.closest('button')?.dataset.zoom;
    if (q === 'mais') aproximar(1.3); if (q === 'menos') aproximar(1 / 1.3); if (q === 'ajustar') enquadrar();
    if (q === 'seguir') { seguir = !seguir; localStorage.setItem('seguir', seguir ? '1' : '0'); botaoSeguir.setAttribute('aria-pressed', seguir); if (!seguir) enquadrar(); else if (estado) focar(estado.jogadores[estado.vez].pos); }
    if (q === 'cheia') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => avisar('Este navegador não deixou abrir em tela cheia.')); }
  });
  document.addEventListener('fullscreenchange', () => { $('[data-zoom=cheia]').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; });
  addEventListener('keydown', (e) => {
    if (modo() !== 'mesa' || $('#janela').open || e.ctrlKey || e.metaKey || e.target.closest('input, select')) return;
    if (e.key === '+' || e.key === '=') aproximar(1.3); if (e.key === '-') aproximar(1 / 1.3); if (e.key === '0') enquadrar();
    if (e.key.toLowerCase() === 'c' && !e.repeat && comLateral()) alternarLateral();
  });
}

const VIRAR = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const pose = (n, voltas = 0) => `rotateX(${VIRAR[n][0] - 14 + voltas * 360}deg) rotateY(${VIRAR[n][1] + voltas * 360}deg)`;
const porDados = (d) => document.querySelectorAll('.dado').forEach((el, i) => { el.style.transform = pose(d[i]); });

function pintar() {
  CASAS.forEach((c, i) => {
    const el = $(`[data-casa="${i}"]`); const p = estado?.props[i];
    el.classList.toggle('hipotecada', !!p?.hipotecada); el.classList.toggle('minha', p?.dono === eu);
    el.querySelector('.dono').style.setProperty('--d', p ? CORES[p.dono] : 'transparent');
    if (c.tipo === 'rua') pintarObras(i, p?.casas ?? 0);
    el.setAttribute('aria-label', `${c.nome}${c.preco ? `, ${reais(c.preco)}` : ''}${p ? `, de ${p.dono}` : ''}${p?.hipotecada ? ', hipotecada' : ''}${p?.casas ? `, ${p.casas === 5 ? 'hotel' : `${p.casas} casas`}` : ''}`);
  });
  if (estado) porDados(estado.dados);
  document.querySelectorAll('.casa.aqui').forEach((x) => x.classList.remove('aqui'));
  if (estado?.status === 'ativa') $(`[data-casa="${estado.jogadores[estado.vez].pos}"]`).classList.add('aqui');
  pintarJogadores(); pintarEu(); pintarPeoes(); pintarPosses(); pintarAcoes();
  const aberta = $('#janela').dataset.casa;
  if ($('#janela').open && aberta) abrirCasa(Number(aberta));
  if ($('#janela').open && $('#janela').dataset.admin && !$('#conteudo').contains(document.activeElement?.closest('input,select'))) abrirAdmin();
}
const pintarObras = (i, n) => { const f = $(`[data-casa="${i}"] .frente`); if (f.dataset.n !== String(n)) { f.innerHTML = construcao(n); f.dataset.n = n; } };
const boneco = (n) => `<span class="peao" style="${pinta(n)}">${n.slice(0, 2)}</span>`;
function pintarJogadores() {
  por($('#jogadores'), (estado?.jogadores ?? []).map((j, i) => {
    const vez = estado.status !== 'encerrada' && i === estado.vez;
    const nota = j.falido ? 'Faliu' : j.preso ? 'Na Detenção' : !info.online.includes(j.nome) ? 'Sem conexão' : vez ? 'Jogando agora' : '';
    const grupos = Object.keys(estado.props).filter((k) => estado.props[k].dono === j.nome).map((k) => `<i style="${cor(CASAS[k])}"></i>`).join('');
    return `<div class="pessoa ${vez ? 'vez' : ''} ${j.falido ? 'fora' : ''}" data-pessoa="${j.nome}" style="${pinta(j.nome)}">${boneco(j.nome)}<b>${j.nome}${j.nome === eu ? ' (você)' : ''}${nota ? `<small>${nota}</small>` : ''}</b><span class="saldo">${reais(vista.saldo[j.nome])}</span>${grupos ? `<div class="grupos">${grupos}</div>` : ''}<img class="lar" src="cenas/casa-${j.nome.toLowerCase()}.webp" alt=""></div>`;
  }).join(''));
}
const retrato = (c) => `<span class="retrato">${ilustrar(c)}</span>`;
const ondeEstou = (c) => `${retrato(c)}<span>Você está em<br>${esc(c.nome)}</span>`;
function pintarEu() {
  const j = jog(eu); const c = j && CASAS[j.pos]; const jogando = estado && estado.status !== 'preparada';
  $('#eu').className = minhaVez() ? 'minha-vez' : '';
  $('#eu').innerHTML = `<div class="topo" style="${pinta(eu)}">${boneco(eu)}<b>${eu}</b>${j ? `<img src="cenas/moedas.webp" alt=""><span class="saldo">${reais(vista.saldo[eu])}</span>` : ''}</div><div class="visor"><p class="frase"></p>${jogando ? `<div class="pares">${estado.dados.map((n) => `<span>${bolinhas(n)}</span>`).join('')}</div>` : ''}${jogando && j && !j.falido ? `<p class="onde" style="${cor(c)}">${ondeEstou(c)}</p>` : ''}</div>`;
}
function pintarPeoes() {
  const casa = {};
  $('#peoes').innerHTML = (estado?.jogadores ?? []).filter((j) => !j.falido).map((j) => `<div class="peao ${j.nome === estado.jogadores[estado.vez].nome ? 'vez' : ''}" data-peao="${j.nome}" style="${pinta(j.nome)}">${j.nome.slice(0, 2)}</div>`).join('');
  document.querySelectorAll('#peoes .peao').forEach((el) => {
    const i = vista.pos[el.dataset.peao]; const k = casa[i] = (casa[i] ?? -1) + 1;
    el.style.transform = emPonto(i, k);
  });
}
// Posição em pixels, para mover só com transform.
function emPonto(i, k = 0, sobe = 0) {
  const { clientWidth: w, clientHeight: h } = $('#tabuleiro'); const t = $('#peoes .peao')?.offsetWidth || 17; const [x, y] = pouso(i);
  const dx = ((k % 3) - 1) * t * 0.55 * (k ? 1 : 0); const dy = Math.floor(k / 3) * t * 0.6 - (k ? t * 0.15 : 0);
  return `translate(${x / 100 * w - t / 2 + dx}px, ${y / 100 * h - t / 2 + dy - sobe * t}px)`;
}
addEventListener('resize', () => { enquadrar(cam, false); if (!animando && estado) pintarPeoes(); });

// Quanto falta para vencer por linha
const linhasMinhas = () => `<h2>Vencer por linha</h2><ul class="linhas">${LINHAS.map((l) => { const n = l.casas.filter((i) => estado.props[i]?.dono === eu).length; return `<li><span>Linha ${l.nome}</span><meter min="0" max="${l.casas.length}" value="${n}"></meter><b>${n} de ${l.casas.length}</b></li>`; }).join('')}</ul>`;
function pintarPosses() {
  const minhas = Object.keys(estado?.props ?? {}).filter((i) => estado.props[i].dono === eu);
  por($('#posses'), !jog(eu) ? '' : `<h2>Suas propriedades</h2><div class="lista">${minhas.map((i) => `<button class="ficha ${estado.props[i].hipotecada ? 'hipotecada' : ''}" style="${cor(CASAS[i])}" data-casa-ver="${i}"><span>${esc(CASAS[i].nome)}</span><small>${estado.props[i].hipotecada ? 'Hipotecada' : CASAS[i].taxa ? `Dados × ${reais(taxaAtual(estado, i))}` : `Aluguel ${reais(calcularAluguel(estado, i, 0))}`}</small><span class="feitas">${estado.props[i].casas ? construcao(estado.props[i].casas) : ilustrar(CASAS[i])}</span></button>`).join('') || 'Nenhuma ainda. Caia em uma casa à venda para comprar.'}</div>${linhasMinhas()}`);
}

const b = (acao, texto, { classe = '', desliga = false } = {}) => `<button data-jogar='${esc(JSON.stringify(acao))}' class="${classe}" ${desliga || enviando || animando ? 'disabled' : ''}>${texto}</button>`;
function pintarAcoes() {
  const caixa = $('#acoes');
  const [frase, html] = situacao();
  if (!animando) dizer(frase);
  por(caixa, html); caixa.hidden = !html; pintarCarta();
  chamarLateral();
}
function resumoTroca(l) {
  return [l.dinheiro && reais(l.dinheiro), ...l.props.map((i) => esc(CASAS[i].nome)), l.cartas && `${l.cartas} carta(s) de saída`].filter(Boolean).join(', ') || 'nada';
}
function situacao() {
  if (!estado) return [eu === ADMIN ? 'Crie a partida para começar.' : 'Esperando Miguel criar a partida.', eu === ADMIN ? '<button class="principal" data-abrir="admin">Criar partida</button>' : ''];
  const e = estado; const j = jog(eu); const atual = e.jogadores[e.vez].nome;
  if (e.status === 'preparada') return ['A mesa está pronta.', eu === ADMIN ? '<button class="principal" data-abrir="iniciar">Iniciar partida</button>' : '<p>Esperando Miguel iniciar.</p>'];
  if (e.status === 'pausada') return ['Partida pausada.', eu === ADMIN ? '<button data-abrir="retomar">Retomar</button>' : ''];
  if (e.status === 'encerrada') return [e.vencedor ? `${e.vencedor} venceu a Rua Sete!${e.linha ? ` Completou a linha ${e.linha}.` : ''}` : 'Partida encerrada.', `<button data-abrir="ranking">Ver resultado</button>${eu === ADMIN ? '<button data-abrir="admin">Nova partida</button>' : ''}`];
  const jogo = j && !j.falido;
  const trocas = !jogo ? '' : e.trocas.filter((t) => t.para === eu || t.de === eu).map((t) => t.para === eu
    ? `<div class="proposta"><p>${t.de} oferece ${resumoTroca(t.dou)} e quer ${resumoTroca(t.quero)}.</p>${b({ tipo: 'responderTroca', troca: t.id, aceitar: true }, 'Aceitar')}${b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Recusar', { classe: 'leve' })}</div>`
    : `<div class="proposta"><p>Proposta enviada para ${t.para}.</p>${b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Cancelar', { classe: 'leve' })}</div>`).join('');
  const trocar = jogo ? `<button class="leve trocar" data-abrir="troca" ${animando ? 'disabled' : ''}>Propor troca</button>` : '';
  const d = e.dividas.find((x) => x.de === eu);
  if (d) return [`Você deve ${reais(d.valor)}.`, `${trocas}<p>${esc(d.motivo)}. ${j.saldo < d.valor ? `Faltam ${reais(d.valor - j.saldo)}. Venda obras, hipoteque, troque ou venda ao banco em Minhas casas.` : ''}</p>${b({ tipo: 'pagar' }, `Pagar ${reais(d.valor)}`, { classe: 'principal', desliga: j.saldo < d.valor })}${trocar}<button class="perigo" data-abrir="falir" ${animando ? 'disabled' : ''}>Declarar falência</button>`];
  if (e.dividas.length) return [`${e.dividas[0].de} precisa pagar uma dívida.`, trocas + trocar];
  if (!minhaVez()) return [`Vez de ${atual}`, trocas + trocar];
  const casa = CASAS[j.pos];
  if (e.fase === 'comprar') return [`${casa.nome} está à venda.`, `${trocas}${b({ tipo: 'comprar' }, `Comprar por ${reais(casa.preco)}`, { classe: 'principal', desliga: j.saldo < casa.preco })}${b({ tipo: 'recusar' }, 'Não comprar', { classe: 'leve' })}${trocar}`];
  if (e.fase === 'carta') return ['Sorte ou azar? Vire a carta.', `${trocas}${b({ tipo: 'virarCarta' }, 'Virar carta', { classe: 'principal' })}${trocar}`];
  if (e.fase === 'rolar') {
    if (j.preso) {
      const ultima = j.preso >= 3; const carta = j.cartas.length ? b({ tipo: 'usarCarta' }, 'Usar carta de saída', { classe: 'leve' }) : '';
      return [ultima ? `Última rodada na Detenção: pague ${reais(REGRAS.fianca)} para sair.` : `Detenção, rodada ${j.preso} de 3. Pague para sair ou fique.`,
        `${trocas}${b({ tipo: 'pagarFianca' }, `Pagar ${reais(REGRAS.fianca)} e sair`, { classe: 'principal' })}${ultima ? '' : b({ tipo: 'rolar' }, 'Ficar e tentar uma dupla', { classe: 'leve' })}${carta}${trocar}`];
    }
    return [e.duplas ? 'Deu dupla! Jogue de novo.' : 'É a sua vez!', `${trocas}${b({ tipo: 'rolar' }, 'Rolar os dados', { classe: 'principal rolar' })}${trocar}`];
  }
  return ['Construa, troque ou passe a vez.', `${trocas}${b({ tipo: 'encerrarVez' }, 'Passar a vez', { classe: 'principal' })}${trocar}`];
}
/* ---------- janelas ---------- */
function abrir(html, marca = {}) {
  const d = $('#janela'); delete d.dataset.casa; delete d.dataset.admin; Object.assign(d.dataset, marca);
  if (!d.open) desenhado.delete($('#conteudo'));
  por($('#conteudo'), html); if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
function abrirCasa(i) {
  const c = CASAS[i]; const p = estado?.props[i]; const j = jog(eu); const linhas = [];
  if (c.tipo === 'rua') {
    c.aluguel.forEach((v, n) => linhas.push([n === 0 ? 'Aluguel do terreno' : n === 5 ? 'Com hotel' : `Com ${n} casa${n > 1 ? 's' : ''}`, reais(v)]));
    linhas.push(['Cada obra', reais(GRUPOS[c.grupo].obra)]);
  }
  if (c.taxa) linhas.push(['Taxa', `${reais(c.taxa)} × dados`], ['Com as 6 companhias', `${reais(c.taxa * 2)} × dados`]);
  if (c.preco) linhas.push(['Hipoteca', reais(valorHipoteca(i))], ['Para quitar', reais(custoQuitar(i))]);
  const TEXTO = { largada: 'Receba R$ 200 ao passar ou parar aqui.', detencao: `Só de visita? Nada acontece. Quem está preso fica até 3 rodadas: em cada uma, paga ${reais(REGRAS.fianca)} para sair ou fica e tenta uma dupla. Na última, tem que pagar.`, descanso: 'Descanse. Nada acontece aqui.', 'va-detencao': 'Vá direto para a Detenção, sem bônus.', imposto: `Pague ${reais(c.valor)} ao banco.`, restituicao: `Receba ${reais(c.valor)} do banco.`, carta: 'Vire uma carta. Sorte costuma trazer dinheiro dos outros; azar costuma ser imposto.' };
  let botoes = '';
  if (p?.dono === eu && estado.status === 'ativa' && !j.falido) {
    const grupo = c.grupo ? doGrupo(c.grupo).map((k) => estado.props[k]) : [];
    const temObra = grupo.some((x) => x?.casas);
    if (c.grupo && minhaVez() && grupo.every((x) => x?.dono === eu)) botoes += b({ tipo: 'construir', pos: i }, `Construir por ${reais(GRUPOS[c.grupo].obra)}`, { desliga: p.casas === 5 || j.saldo < GRUPOS[c.grupo].obra });
    if (p.casas) botoes += b({ tipo: 'venderObra', pos: i }, `Vender obra por ${reais(GRUPOS[c.grupo].obra / 2)}`, { classe: 'leve' });
    if (!p.hipotecada && !temObra) botoes += b({ tipo: 'hipotecar', pos: i }, `Hipotecar por ${reais(valorHipoteca(i))}`, { classe: 'leve' });
    if (!p.hipotecada && !temObra && estado.dividas.some((d) => d.de === eu)) botoes += b({ tipo: 'venderBanco', pos: i }, `Vender ao banco por ${reais(c.preco)}`, { classe: 'leve' });
    if (p.hipotecada) botoes += b({ tipo: 'quitar', pos: i }, `Quitar por ${reais(custoQuitar(i))}`, { desliga: !minhaVez() || estado.dividas.length || j.saldo < custoQuitar(i) });
  }
  const dono = !c.preco ? TEXTO[c.tipo] : !p ? `À venda por ${reais(c.preco)}.` : `De ${p.dono}${p.hipotecada ? ', hipotecada: não cobra aluguel' : c.taxa ? `. Cobra ${reais(taxaAtual(estado, i))} × dados` : `. Aluguel agora: ${reais(calcularAluguel(estado, i, 0))}`}.`;
  const obras = p?.casas ? `<div class="obras" aria-label="${p.casas === 5 ? '1 hotel' : `${p.casas} casas`}">${construcao(p.casas)}</div>` : '';
  const vale = (n) => (p && c.tipo === 'rua' && !p.hipotecada && n === p.casas ? ' class="atual"' : '');
  abrir(`<div class="${c.preco ? 'titulo' : ''}" style="${cor(c)}"><div class="placa">${c.preco ? '<small>Título de posse</small>' : ''}<h2>${esc(c.nome)}</h2></div><div class="retrato">${ilustrar(c)}${obras}</div><p>${dono}</p><table>${linhas.map(([a, v], n) => `<tr${vale(n)}><td>${a}</td><td>${v}</td></tr>`).join('')}</table></div><div class="botoes">${botoes}</div>`, { casa: i });
}
function abrirTroca(para) {
  const outros = estado.jogadores.filter((j) => !j.falido && j.nome !== eu); para ??= outros[0].nome;
  const lado = (n, id) => `<div><h3>${n === eu ? 'Você dá' : `${n} dá`}</h3><input type="number" inputmode="numeric" min="0" id="${id}-dinheiro" placeholder="R$ 0" aria-label="Dinheiro de ${n}">${jog(n).cartas.length ? `<label><input type="checkbox" id="${id}-carta"> Carta de saída</label>` : ''}${Object.keys(estado.props).filter((i) => estado.props[i].dono === n).map((i) => `<label><input type="checkbox" name="${id}" value="${i}"><span class="ficha" style="${cor(CASAS[i])}">${esc(CASAS[i].nome)}</span></label>`).join('')}</div>`;
  abrir(`<h2>Propor troca</h2><label>Com <select id="troca-para">${outros.map((j) => `<option ${j.nome === para ? 'selected' : ''}>${j.nome}</option>`).join('')}</select></label><div class="lados">${lado(eu, 'dou')}${lado(para, 'quero')}</div><div class="botoes"><button data-abrir="enviar-troca">Enviar proposta</button></div>`);
}
async function abrirExtrato() {
  let linhas; try { linhas = await pedir('/api/extrato'); } catch (erro) { return avisar(erro.message); }
  const mostrar = (n) => {
    const l = linhas.filter((x) => !n || x.de === n || x.para === n);
    $('#linhas').innerHTML = l.map((x) => `<tr><td>${esc(x.motivo)}<br><small>${new Date(x.hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${x.de ?? 'Banco'} → ${x.para ?? 'Banco'}</small></td><td>${n ? (x.de === n ? '−' : '+') : ''}${reais(x.valor)}${n ? `<br><small>ficou ${reais(x.de === n ? x.saldo_de : x.saldo_para)}</small>` : ''}</td></tr>`).join('') || '<tr><td>Nada por aqui ainda.</td></tr>';
  };
  abrir(`<h2>Extrato</h2><label>De <select id="de-quem"><option value="">todos</option>${(estado?.jogadores ?? []).map((j) => `<option ${j.nome === eu ? 'selected' : ''}>${j.nome}</option>`).join('')}</select></label><table id="linhas"></table>`);
  $('#de-quem').onchange = (e) => mostrar(e.target.value);
  mostrar(jog(eu) ? eu : '');
}
function abrirAdmin() {
  const e = estado; const aberta = e && e.status !== 'encerrada'; const bt = (t, x, c = '') => `<button data-admin='${esc(JSON.stringify(t))}' class="${c}">${x}</button>`;
  const partida = !aberta
    ? `<h3>Quem joga?</h3><div class="marcar">${NOMES.map((n) => `<label><input type="checkbox" name="participa" value="${n}" checked> ${n}</label>`).join('')}</div><div class="botoes"><button data-abrir="criar">Criar partida</button></div>`
    : `<div class="botoes">${{ preparada: bt({ tipo: 'iniciar' }, 'Iniciar'), ativa: bt({ tipo: 'pausar' }, 'Pausar'), pausada: bt({ tipo: 'retomar' }, 'Retomar') }[e.status]}<button class="perigo" data-abrir="encerrar">Encerrar partida</button></div>
      <h3>Corrigir saldo</h3><div class="botoes"><select id="corrigir-quem" aria-label="Quem">${e.jogadores.filter((j) => !j.falido).map((j) => `<option>${j.nome}</option>`).join('')}</select><input id="corrigir-valor" type="number" placeholder="50 ou -50" aria-label="Valor"><input id="corrigir-motivo" maxlength="120" placeholder="Motivo" aria-label="Motivo"><button data-abrir="corrigir">Corrigir</button></div>`;
  const presos = info.ocupados.filter((n) => n !== ADMIN);
  abrir(`<h2>Administrar</h2>${partida}<h3>Liberar nome</h3><div class="botoes">${presos.map((n) => bt({ tipo: 'liberar', nome: n }, `Liberar ${n}`, 'leve')).join('') || 'Ninguém mais entrou ainda.'}</div>`, { admin: 1 });
}
function abrirRanking() {
  const l = estado.jogadores.map((j) => [j.nome, j.falido ? -1 : patrimonio(estado, j.nome)]).sort((x, y) => y[1] - x[1]);
  abrir(`<h2>${estado.vencedor ? `${estado.vencedor} venceu!` : 'Resultado por patrimônio'}</h2><table>${l.map(([n, v], i) => `<tr><td>${i + 1}. ${n}</td><td>${v < 0 ? 'faliu' : reais(v)}</td></tr>`).join('')}</table>`);
}
function abrirSom() {
  abrir(`<h2>Som e animações</h2><div class="som"><label><input type="checkbox" id="som-musica" ${musicaLigada() ? 'checked' : ''}> Música</label><label><input type="checkbox" id="som-efeitos" ${gosto.efeitos ? 'checked' : ''}> Efeitos sonoros</label><label><input type="checkbox" id="ver-animacoes" ${poucoMovimento.matches ? '' : 'checked'}> Animações</label><label>Volume <input type="range" id="som-volume" min="0" max="100" value="${gosto.volume}"></label></div>`);
}
const confirmar = (texto, botao, acao, rota) => abrir(`<h2>Tem certeza?</h2><p>${texto}</p><div class="botoes"><button class="perigo" data-${rota}='${esc(JSON.stringify(acao))}'>${botao}</button><button class="leve" data-abrir="fechar">Voltar</button></div>`);

const num = (s) => Number($(s).value || 0);
const ABRIR = {
  admin: abrirAdmin, ranking: abrirRanking, troca: () => abrirTroca(), fechar: () => $('#janela').close(),
  iniciar: () => admin('iniciar'), retomar: () => admin('retomar'),
  falir: () => confirmar('Você sai da partida e perde tudo. Não dá para desfazer.', 'Declarar falência', { tipo: 'falir' }, 'jogar'),
  encerrar: () => confirmar('A partida termina agora para todos. Não dá para desfazer.', 'Encerrar partida', { tipo: 'encerrar' }, 'admin'),
  criar: async () => { if (await admin('criar', { participantes: [...document.querySelectorAll('[name=participa]:checked')].map((x) => x.value) })) $('#janela').close(); },
  corrigir: async () => { if (await admin('corrigir', { nome: $('#corrigir-quem').value, valor: num('#corrigir-valor'), motivo: $('#corrigir-motivo').value })) $('#janela').close(); },
  'enviar-troca': async () => {
    const lado = (id) => ({ dinheiro: num(`#${id}-dinheiro`), cartas: $(`#${id}-carta`)?.checked ? 1 : 0, props: [...document.querySelectorAll(`[name=${id}]:checked`)].map((x) => Number(x.value)) });
    if (await jogar('proporTroca', { para: $('#troca-para').value, dou: lado('dou'), quero: lado('quero') })) $('#janela').close();
  },
};
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('button'); if (!el || el.disabled) return; const d = el.dataset; efeito('clique');
  if (d.jogar?.includes('virarCarta')) pedirGiro();
  if (d.entrar) { try { await pedir('/api/entrar', { nome: d.entrar }); abrirJogo(d.entrar); } catch (erro) { avisar(erro.message); verNomes(); } }
  else if (d.jogar) { const a = JSON.parse(d.jogar); const { tipo, ...resto } = a; if (await jogar(tipo, resto) && tipo === 'falir') $('#janela').close(); }
  else if (d.admin) { const { tipo, ...resto } = JSON.parse(d.admin); if (await admin(tipo, resto) && tipo !== 'liberar') $('#janela').close(); }
  else if (d.abrir) ABRIR[d.abrir]();
  else if (d.aba) abrirAba(d.aba);
  else if (d.casa || d.casaVer) abrirCasa(Number(d.casa ?? d.casaVer));
  else if (el.classList.contains('fechar')) $('#janela').close();
});
document.addEventListener('input', (ev) => { if (ev.target.id === 'som-volume') mudar('volume', ev.target.value); });
document.addEventListener('change', (ev) => {
  const s = /^som-(musica|efeitos)$/.exec(ev.target.id)?.[1]; if (s) { mudar(s, ev.target.checked); efeito('moeda'); }
  if (ev.target.id === 'ver-animacoes') { localStorage.setItem('animacoes', ev.target.checked ? '1' : '0'); acalmar(); }
  if (ev.target.id === 'troca-para') abrirTroca(ev.target.value); });
$('#ver-modo').onclick = () => trocarModo(modo() === 'mesa' ? 'controle' : 'mesa');
// Clicar fora da janela fecha, se o clique começou fora.
const fora = (e) => { const r = $('#janela').getBoundingClientRect(); return e.target === $('#janela') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
let comecouFora = false;
$('#janela').addEventListener('pointerdown', (e) => { comecouFora = fora(e); });
$('#janela').addEventListener('click', (e) => { if (comecouFora && fora(e)) $('#janela').close(); });
$('#ver-lateral').onclick = alternarLateral;
$('#ver-extrato').onclick = abrirExtrato; $('#ver-som').onclick = abrirSom; $('#ver-admin').onclick = abrirAdmin;

/* ---------- animações (Web Animations API, só transform e opacity) ---------- */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// O limite de tempo evita travar a mesa se o navegador suspender a animação.
const tocar = (el, quadros, opcoes) => { const a = el.animate(quadros, { fill: 'both', ...opcoes }); return Promise.race([a.finished.catch(() => {}), espera((opcoes.duration ?? 0) + (opcoes.delay ?? 0) + 40)]).then(() => a); };
const surgir = (el) => tocar(el, poucoMovimento.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });

async function mostrarCartao(html, estilo, ms) {
  const c = document.createElement('button'); c.className = 'cartao'; c.style.cssText = estilo; c.innerHTML = html; $(modo() === 'mesa' ? '#palco' : '#palco-controle').append(c);
  await surgir(c);
  await Promise.race([espera(ms), new Promise((r) => { c.onclick = r; })]);
  await tocar(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE_OUT }); c.remove();
}

/* ---------- carta de sorte ou azar ---------- */
// Profundidade como a Cena Espacial do iOS: cada camada anda um tanto quando o aparelho inclina ou o cursor se move.
let mesaCarta = null; const alvo = { x: 0, y: 0, ate: 0 }; let zeroGiro = null;
const olhar = (x, y) => { const c = (v) => Math.max(-1, Math.min(1, v)); alvo.x = c(x); alvo.y = c(y); alvo.ate = performance.now() + 1500; };
addEventListener('deviceorientation', (e) => {
  if (!mesaCarta || e.gamma === null) return;
  zeroGiro ??= [e.gamma, e.beta]; olhar((e.gamma - zeroGiro[0]) / 22, (e.beta - zeroGiro[1]) / 22);
});
addEventListener('pointermove', (e) => {
  if (!mesaCarta) return; const r = mesaCarta.getBoundingClientRect(); olhar((e.clientX - r.left - r.width / 2) / r.width, (e.clientY - r.top - r.height / 2) / r.height);
});
// No iPhone, o sensor só funciona depois de um toque e de a pessoa permitir.
let pediuGiro = false;
function pedirGiro() {
  if (pediuGiro || poucoMovimento.matches) return; pediuGiro = true;
  try { globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); } catch { /* sem sensor */ }
}
function darVida(el) {
  if (poucoMovimento.matches) return;
  let x = 0; let y = 0;
  const quadro = (t) => {
    if (!el.isConnected) return;
    // Sem inclinar nem mexer, a cena passeia sozinha, devagar.
    const [ax, ay] = t < alvo.ate ? [alvo.x, alvo.y] : [Math.sin(t / 1100) * 0.6, Math.cos(t / 1500) * 0.45];
    x += (ax - x) * 0.09; y += (ay - y) * 0.09;
    el.style.setProperty('--x', x.toFixed(4)); el.style.setProperty('--y', y.toFixed(4)); requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}
const palcoDaVez = () => $(modo() === 'mesa' ? '#palco' : '#palco-controle');
const VERSO = '<div class="verso"><div class="moldura"><b>Sorte</b><span>?</span><b>Azar</b></div></div>';
function porCarta() {
  tirarCarta(); zeroGiro = null;
  const el = document.createElement('div'); el.className = 'carta'; el.innerHTML = `<div class="corpo"><div class="giro">${VERSO}<div class="rosto"></div></div></div><div class="pe"></div>`;
  palcoDaVez().append(el); mesaCarta = el; darVida(el); surgir(el); return el;
}
function tirarCarta() { mesaCarta?.remove(); mesaCarta = null; }
// A carta fica virada para baixo até a pessoa da vez apertar o botão.
function pintarCarta() {
  if (animando) { mesaCarta?.querySelectorAll('button').forEach((x) => { x.disabled = true; }); return; }
  const deve = estado?.status === 'ativa' && estado.fase === 'carta' && (modo() === 'mesa' || minhaVez());
  if (!deve) return tirarCarta();
  const el = mesaCarta?.parentElement === palcoDaVez() ? mesaCarta : porCarta();
  por(el.querySelector('.pe'), minhaVez() ? (estado.dividas.length ? '' : b({ tipo: 'virarCarta' }, 'Virar carta')) : `<span>${estado.jogadores[estado.vez].nome} vai virar</span>`);
}
const rostoCarta = ({ quem, texto, icone, sorte, valor, cada }) => {
  const conta = cada ? `${cada > 0 ? '+' : '−'} ${reais(Math.abs(cada))}<small>${cada > 0 ? 'de cada jogador' : 'para cada jogador'}</small>` : valor ? `${valor > 0 ? '+' : '−'} ${reais(Math.abs(valor))}` : '';
  const soltos = Array.from({ length: 9 }, (_, i) => `<i style="left:${(i * 37 + 6) % 94}%;top:${(i * 23 + 5) % 62}%;--p:${1 + i % 3};--a:${i * -0.7}s"></i>`).join('');
  return `<div class="cena-carta"><div class="fundo"></div><div class="raios"></div><img class="figura" src="icones/${icone}.png" alt=""><div class="soltos">${soltos}</div></div><div class="tarja">${sorte ? 'Sorte' : 'Azar'}</div><div class="letra"><small>${quem}</small><p>${esc(texto)}</p>${conta ? `<strong>${conta}</strong>` : ''}</div><div class="brilho"></div>`;
};
async function virarCarta(ev) {
  const el = mesaCarta?.parentElement === palcoDaVez() ? mesaCarta : porCarta();
  const rosto = el.querySelector('.rosto'); rosto.innerHTML = rostoCarta(ev); el.classList.add(ev.sorte ? 'sorte' : 'azar'); el.querySelector('.pe').innerHTML = '';
  await Promise.race([Promise.all([...rosto.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))), espera(600)]);
  const giro = el.querySelector('.giro');
  if (poucoMovimento.matches) { giro.style.transform = 'rotateY(180deg)'; (await tocar(el.querySelector('.corpo'), [{ opacity: 0 }, { opacity: 1 }], { duration: 250 })).cancel(); }
  else {
    await tocar(giro, [{ transform: 'none' }, { transform: 'translateY(-6%) scale(1.06) rotateY(-14deg)', offset: 0.22, easing: EASE_IN_OUT }, { transform: 'translateY(-3%) scale(1.09) rotateY(192deg)', offset: 0.8, easing: EASE_OUT }, { transform: 'rotateY(180deg)' }], { duration: 1000, easing: EASE_OUT });
    if (!ev.sorte) tocar(el.querySelector('.corpo'), [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 }).then((a) => a.cancel());
  }
  el.classList.add('aberta'); dizer(`${ev.sorte ? 'Sorte' : 'Azar'} para ${ev.quem}`); efeito(ev.sorte ? 'sorte' : 'azar');
  el.querySelector('.pe').innerHTML = '<button>Continuar</button>';
  await Promise.race([espera(6000), new Promise((r) => { el.onclick = r; })]);
  await tocar(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: EASE_OUT }); tirarCarta();
}
const meio = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// Se o placar não estiver à vista, o dinheiro sai do peão.
const ficha = (n) => (!n ? $('#dados') : [$(`[data-pessoa="${n}"]`), $(`[data-peao="${n}"]`)].find((x) => x?.offsetWidth) ?? $('#dados'));
const visorDados = (d) => document.querySelectorAll('.pares span').forEach((el, i) => { el.innerHTML = bolinhas(d[i]); });
function visorOnde(quem, i) { const o = $('.visor .onde'); if (quem === eu && o) { o.style.cssText = cor(CASAS[i]); o.innerHTML = ondeEstou(CASAS[i]); } }

const ANIMA = {
  async dados({ quem, dados }) {
    dizer(`${quem} tirou ${dados[0]} e ${dados[1]}`);
    if (!poucoMovimento.matches) await Promise.all([...document.querySelectorAll('.dado')].map((el, i) =>
      tocar(el, [{ transform: el.style.transform }, { transform: pose(dados[i], 2) }], { duration: 850 + i * 130, easing: EASE_OUT }).then((a) => { porDados(dados); a.cancel(); })));
    porDados(dados); visorDados(dados); await espera(300);
  },
  async mover({ quem, de, para, passos }) {
    const el = $(`[data-peao="${quem}"]`); el.style.zIndex = 2;
    if (seguir) { focar(de); await espera(380); }
    if (poucoMovimento.matches) { el.style.transform = emPonto(para); await tocar(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: EASE_OUT }); }
    else {
      const lado = Math.sign(passos); const ms = Math.abs(passos) > 12 ? 70 : 190;
      for (let i = de, n = Math.abs(passos); n > 0; n--) {
        efeito('passo', Math.abs(passos) - n, ms / 1000 * 0.8);
        const prox = (i + lado + 40) % 40; const a = emPonto(i); const z = emPonto(prox); const [xa, ya] = a.match(/-?[\d.]+/g).map(Number); const [xz, yz] = z.match(/-?[\d.]+/g).map(Number);
        const alto = `translate(${(xa + xz) / 2}px, ${(ya + yz) / 2 - el.offsetWidth * 0.7}px)`;
        const an = await tocar(el, [{ transform: a, easing: EASE_OUT }, { transform: alto, easing: 'linear' }, { transform: z }], { duration: ms });
        el.style.transform = z; an.cancel(); i = prox;
      }
    }
    vista.pos[quem] = para; visorOnde(quem, para); el.style.zIndex = ''; if (seguir) focar(para);
  },
  async detido({ quem, de }) {
    dizer(`${quem} foi para a Detenção`);
    const el = $(`[data-peao="${quem}"]`); const z = emPonto(10);
    const a = await tocar(el, poucoMovimento.matches ? [{ opacity: 0, transform: z }, { opacity: 1, transform: z }] : [{ transform: emPonto(de) }, { transform: z }], { duration: 650, easing: EASE_IN_OUT });
    el.style.transform = z; a.cancel(); vista.pos[quem] = 10; visorOnde(quem, 10);
  },
  async dinheiro(evs) {
    dizer(evs[0].motivo); efeito(evs.some((e) => e.para) ? 'moeda' : 'pagar', evs.reduce((t, e) => t + e.valor, 0));
    const alvoDe = evs[0].para && ficha(evs[0].para); if (alvoDe && alvoDe.matches('.pessoa')) alvoDe.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await Promise.all(evs.map(async ({ de, para, valor, saldoDe, saldoPara }, i) => {
      await espera(i * 110);
      const a = meio(ficha(de)); const z = meio(ficha(para));
      if (de) { saldo(de, saldoDe, 700); marcar(ficha(de), 'perdeu'); }
      const pilula = etiqueta(reais(valor), !!para); const w = pilula.offsetWidth / 2; const h = pilula.offsetHeight / 2;
      const t = ([x, y], k = 1) => `translate(${Math.max(8, Math.min(innerWidth - w * 2 - 8, x - w))}px, ${y - h}px) scale(${k})`;
      if (poucoMovimento.matches) await tocar(pilula, [{ opacity: 0, transform: t(z) }, { opacity: 1, transform: t(z), offset: 0.2 }, { opacity: 1, transform: t(z), offset: 0.8 }, { opacity: 0, transform: t(z) }], { duration: 800 });
      else {
        const voo = voar(a, z, evs.length > 1 ? 4 : quantas(valor));
        const topo = [(a[0] + z[0]) / 2, Math.min(a[1], z[1]) * 0.5 + (a[1] + z[1]) * 0.25 - 30];
        const chega = tocar(pilula, [{ opacity: 0, transform: t(a, 0.5) }, { opacity: 1, transform: t(a, 1.15), offset: 0.18 }, { opacity: 1, transform: t(topo, 1.25), offset: 0.55 }, { opacity: 1, transform: t(z, 1), offset: 0.88 }, { opacity: 0, transform: t(z, 0.7) }], { duration: 1050, easing: EASE_IN_OUT });
        await espera(720); if (para) { saldo(para, saldoPara, 600); marcar(ficha(para), 'ganhou'); }
        await Promise.all([voo, chega]);
      }
      pilula.remove(); if (para) saldo(para, saldoPara);
    }));
  },
  async compra({ quem, pos }) {
    const c = CASAS[pos]; const el = $(`[data-casa="${pos}"] .dono`); el.style.setProperty('--d', CORES[quem]);
    if (!poucoMovimento.matches) tocar(el, [{ transform: 'scaleX(.1)' }, { transform: 'none' }], { duration: 500, easing: EASE_OUT }).then((a) => a.cancel());
    await mostrarCartao(`<h3>${esc(c.nome)}</h3>${retrato(c)}<p>Agora é de <b>${quem}</b></p>`, cor(c), 1000);
  },
  carta: virarCarta,
  async obra({ quem, pos, casas }) {
    dizer(`${quem} mexeu nas obras de ${CASAS[pos].nome}`); pintarObras(pos, casas);
    const el = $(`[data-casa="${pos}"] .frente`).lastElementChild; if (el) (await surgir(el)).cancel();
  },
  async divida({ quem, valor }) { dizer(`${quem} deve ${reais(valor)}`); await espera(700); },
  async falencia({ quem, credor }) { await mostrarCartao(`<h3>Falência</h3><p><b>${quem}</b> saiu da partida. ${credor ? `Os bens vão para ${credor}; o que estava hipotecado volta ao banco.` : 'As propriedades voltam ao banco.'}</p>`, '--g:var(--brasa);--gl:#fff', 2200); },
  async vitoria({ quem, linha }) {
    if (!poucoMovimento.matches) for (let i = 0; i < 60; i++) {
      const c = document.createElement('i'); c.className = 'confete'; c.style.background = `var(--${Object.keys(GRUPOS)[i % 8]})`; $('#palco').append(c);
      const ang = i * 2.4; const r = 18 + (i * 37) % 32; const w = $('#tabuleiro').clientWidth / 100;
      tocar(c, [{ opacity: 1, transform: 'translate(0, 0) scale(.9)' }, { opacity: 1, transform: `translate(${Math.cos(ang) * r * w}px, ${Math.sin(ang) * r * w}px) rotate(${i * 47}deg)`, offset: 0.55 }, { opacity: 0, transform: `translate(${Math.cos(ang) * r * w}px, ${(Math.sin(ang) * r + 22) * w}px) rotate(${i * 70}deg)` }], { duration: 2800, delay: (i % 6) * 60, easing: EASE_OUT }).then(() => c.remove());
    }
    await mostrarCartao(`<h3>Fim de jogo</h3><p style="font-size:1.6rem"><b>${quem}</b> ${linha ? `completou a linha ${linha}` : 'é dono da rua'}!</p>`, '', 5000);
  },
};
// O saldo conta até o valor novo; uma mudança seguinte assume a contagem.
const contagem = {};
function saldo(n, v, ms = 0) {
  const de = contagem[n]?.agora ?? vista.saldo[n]; const c = contagem[n] = { agora: de }; vista.saldo[n] = v;
  const escreve = (x) => { c.agora = x; for (const el of [$(`[data-pessoa="${n}"] .saldo`), n === eu && $('#eu .saldo')]) if (el) el.textContent = reais(x); };
  if (!ms || poucoMovimento.matches || document.hidden) { delete contagem[n]; return escreve(v); }
  const t0 = performance.now();
  const quadro = (t) => {
    if (contagem[n] !== c) return;
    const q = Math.min(1, Math.max(0, (t - t0) / ms)); escreve(Math.round(de + (v - de) * (1 - (1 - q) ** 3)));
    if (q < 1) requestAnimationFrame(quadro); else delete contagem[n];
  };
  requestAnimationFrame(quadro);
}
/* ---------- dinheiro voando ---------- */
const quantas = (valor) => Math.min(12, 4 + Math.round(valor / 50));
function etiqueta(texto, ganhou, classe = '') { const n = document.createElement('div'); n.className = `nota ${ganhou ? '' : 'saiu'} ${classe}`; n.textContent = texto; $('#voo').append(n); return n; }
function marcar(el, classe) { el.classList.remove('ganhou', 'perdeu'); void el.offsetWidth; el.classList.add(classe); setTimeout(() => el.classList.remove(classe), 900); }
// Notas e moedas saem espalhadas e chegam uma atrás da outra.
function voar([xa, ya], [xz, yz], n, espalha = 90) {
  return Promise.all(Array.from({ length: n }, async (_, i) => {
    const el = document.createElement('img'); el.src = `cenas/${i % 3 ? 'notas' : 'moedas'}.webp`; el.alt = ''; el.className = 'voa'; $('#voo').append(el);
    const lado = ((i * 0.618) % 1 - 0.5) * espalha; const gira = (i % 2 ? 1 : -1) * (120 + i * 25); const longe = espalha > 90;
    const t = (x, y, g, k) => `translate(${x - 22}px, ${y - 22}px) rotate(${g}deg) scale(${k})`; const sai = longe && ya > yz === false && ya < 0;
    await tocar(el, [{ opacity: 0, transform: t(xa + (sai ? lado : 0), ya, 0, 0.5) }, { opacity: 1, transform: t(xa + lado * (sai ? 1 : 0.5), ya + (sai ? 60 : -22), gira * 0.3, 1.1), offset: 0.2 },
      { opacity: 1, transform: t((xa + xz) / 2 + lado, (ya + yz) / 2 - (longe ? 0 : 50), gira * 0.7, 1.25), offset: 0.55 }, { opacity: 1, transform: t(xz + (longe && !sai ? lado : 0), yz, gira, 0.7), offset: 0.94 }, { opacity: 0, transform: t(xz + (longe && !sai ? lado : 0), yz, gira, 0.4) }],
    { duration: 850, delay: i * 45, easing: EASE_IN_OUT }); el.remove();
  }));
}
// No controle não há tabuleiro: as mesmas etapas viram texto, dados e cartões, no ritmo da mesa.
const passoMs = (n) => (poucoMovimento.matches ? 250 : Math.abs(n) * (Math.abs(n) > 12 ? 70 : 190));
const CONTROLE = {
  ...ANIMA,
  async dados({ quem, dados }) {
    const p = [...document.querySelectorAll('.pares span')]; dizer(quem === eu ? 'Rolando…' : `${quem} rolou os dados`);
    if (!poucoMovimento.matches) {
      const giros = p.map((el, i) => tocar(el, [{ transform: 'none' }, { transform: `translateY(-18px) rotate(${i ? -200 : 200}deg)` }, { transform: `rotate(${i ? -360 : 360}deg)` }], { duration: 850, easing: EASE_OUT }));
      for (let k = 0; k < 6; k++) { p.forEach((el, i) => { el.innerHTML = bolinhas((k * 2 + i * 3) % 6 + 1); }); await espera(120); }
      (await Promise.all(giros)).forEach((a) => a.cancel());
    }
    visorDados(dados);
    dizer(`${quem === eu ? 'Você' : quem} tirou ${dados[0] + dados[1]}`); await espera(400);
  },
  async mover({ quem, para, passos }) {
    await espera(passoMs(passos)); vista.pos[quem] = para;
    dizer(`${quem === eu ? 'Você' : quem} parou em ${CASAS[para].nome}`);
    visorOnde(quem, para);
    await espera(300);
  },
  async detido({ quem }) { dizer(`${quem === eu ? 'Você' : quem} foi para a Detenção`); await espera(700); },
  // No aparelho, só anima o dinheiro da própria pessoa: entra do alto para o saldo, sai do saldo para fora.
  async dinheiro(evs) {
    const meu = evs.reduce((t, e) => t + (e.para === eu ? e.valor : 0) - (e.de === eu ? e.valor : 0), 0);
    for (const { de, para, saldoDe, saldoPara } of evs) { if (de) saldo(de, saldoDe, de === eu ? 900 : 0); if (para && para !== eu) saldo(para, saldoPara); }
    if (!meu) { for (const e of evs) if (e.para === eu) saldo(eu, e.saldoPara); return espera(700); }
    const ganhou = meu > 0; dizer(evs[0].motivo); efeito(ganhou ? 'moeda' : 'pagar', Math.abs(meu)); navigator.vibrate?.(ganhou ? [30, 50, 30, 50, 60] : 160);
    const pilula = etiqueta(`${ganhou ? '+' : '−'} ${reais(Math.abs(meu))}`, ganhou, 'grande');
    const aura = document.createElement('div'); aura.className = `aura ${ganhou ? 'ganhou' : 'perdeu'}`; $('#voo').prepend(aura);
    const s = meio($('#eu .saldo')); const c = [innerWidth / 2, Math.min(innerHeight * 0.42, 340)]; const w = pilula.offsetWidth / 2; const h = pilula.offsetHeight / 2;
    const t = ([x, y], k = 1) => `translate(${x - w}px, ${y - h}px) scale(${k})`; const fim = evs.findLast((e) => e.para === eu)?.saldoPara;
    const luz = tocar(aura, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 1500 });
    if (poucoMovimento.matches) { if (ganhou) saldo(eu, fim); await tocar(pilula, [{ opacity: 0, transform: t(c) }, { opacity: 1, transform: t(c), offset: 0.15 }, { opacity: 1, transform: t(c), offset: 0.85 }, { opacity: 0, transform: t(c) }], { duration: 1500 }); }
    else {
      const fora = [innerWidth / 2, innerHeight + 60]; const voo = ganhou ? voar([innerWidth / 2, -50], s, quantas(meu) + 4, innerWidth * 0.8) : voar(s, fora, quantas(-meu) + 4, innerWidth * 0.7);
      const quadros = ganhou
        ? [{ opacity: 0, transform: t(c, 0.4) }, { opacity: 1, transform: t(c, 1.18), offset: 0.16 }, { opacity: 1, transform: t(c), offset: 0.28 }, { opacity: 1, transform: t(c), offset: 0.7 }, { opacity: 0, transform: t(s, 0.5) }]
        : [{ opacity: 0, transform: t(s, 0.5) }, { opacity: 1, transform: t(c, 1.18), offset: 0.24 }, { opacity: 1, transform: t(c), offset: 0.34 }, { opacity: 1, transform: t(c), offset: 0.75 }, { opacity: 0, transform: t([c[0], c[1] + 90], 0.8) }];
      const anda = tocar(pilula, quadros, { duration: 1500, easing: EASE_IN_OUT }); marcar($('#eu .topo'), ganhou ? 'ganhou' : 'perdeu');
      if (ganhou) { await espera(450); saldo(eu, fim, 900); }
      await Promise.all([voo, anda]);
    }
    await luz; aura.remove(); pilula.remove(); if (ganhou) saldo(eu, fim);
  },
  async compra({ quem, pos }) { if (quem === eu) return ANIMA.compra({ quem, pos }); dizer(`${quem} comprou ${CASAS[pos].nome}`); await espera(1000); },
  async carta(ev) { if (ev.quem === eu) return ANIMA.carta(ev); dizer(`${ev.quem} tirou ${ev.sorte ? 'sorte' : 'azar'}: ${ev.texto}`); await espera(4000); },
};
// O tabuleiro toca tudo; o celular só o que acontece com o dono dele.
const SONS = { dados: 'dados', detido: 'detido', compra: 'compra', carta: 'carta', troca: 'troca', falencia: 'falencia', vitoria: 'vitoria', solto: 'vez' };
function animar(ev) {
  if (ev.t === 'dinheiro') return (modo() === 'mesa' ? ANIMA : CONTROLE).dinheiro(ev.evs);
  if (modo() === 'mesa' || ev.t === 'vitoria' || [ev.quem, ev.de, ev.para].includes(eu)) {
    const nome = ev.t === 'obra' ? (ev.casas === 5 ? 'hotel' : 'obra') : SONS[ev.t];
    if (nome) efeito(nome);
  }
  return (modo() === 'mesa' ? ANIMA : CONTROLE)[ev.t]?.(ev);
}

montarTabuleiro();
ligarCamera();
// Por padrão, a música toca só no tabuleiro: sete celulares tocando juntos viraria bagunça.
prepararSom(() => !!eu && modo() === 'mesa');
entrada();
