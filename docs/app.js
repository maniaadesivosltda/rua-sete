import { CASAS, GRUPOS, NOMES, ADMIN, LINHAS, REGRAS, EMOTES, PAUSA_EMOTE, EMPRESTIMO, parcelaDe, CORES as PADRAO, PALETA } from './tabuleiro.js?v=20270101n';
import { calcularAluguel, taxaAtual, doGrupo, patrimonio, valorHipoteca, custoQuitar, temObra, deveAoBanco, valorLado, dividaEntre, abateSugerido } from './motor.js?v=20270101n';
import { ilustrar, cena, construcao, simbolo, nivel, COBRADOR, FAZ_O_L } from './arte.js?v=20270101n';
import { efeito, gosto, mudar, musicaLigada, prepararSom, acertar } from './som.js?v=20270101n';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const numero = (n) => Number(n).toLocaleString('pt-BR');
const reais = (n) => `${n < 0 ? '−' : ''}R$\u00a0${numero(Math.abs(n))}`;
// A cor de cada um vem do servidor, porque cada jogador pode trocar a sua.
const CORES = { ...PADRAO };
const letraDe = (c) => { const [r, g, a] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + a * 0.11 > 135 ? '#122b2c' : '#fff'; };
const pinta = (n) => `--cor:${CORES[n]};--letra:${letraDe(CORES[n])}`;
const cor = (c) => (c.grupo ? `--g:var(--${c.grupo});--gl:${['telha', 'laranja', 'vermelho', 'amarelo'].includes(c.grupo) ? '#122b2c' : '#fff'}` : c.tipo === 'carta' ? `--g:${c.baralho === 'correio' ? '#4fb3d9' : '#f59ab5'}` : '');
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
          if (tipo === 'reacao') reagiu(JSON.parse(dados));
          if (tipo === 'sair') return entrada('Este aparelho foi desconectado. Escolha seu nome para entrar.');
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
  Object.assign(CORES, r?.cores);
  if (r?.eu) return eu ? undefined : abrirJogo(r.eu);
  if (r) { recado.textContent = 'Toque no seu nome para entrar.'; $('#nomes').inert = false; }
  const html = NOMES.map((n) => `<button class="fachada" style="${pinta(n)};--casa:url(cenas/fachada-${n.toLowerCase()}.webp)" data-entrar="${n}"><span>${n}</span></button>`).join('');
  if ($('#nomes').dataset.html !== html) { $('#nomes').innerHTML = html; $('#nomes').dataset.html = html; }
}
function abrirJogo(nome) {
  clearInterval(relogioEntrada);
  eu = nome; $('#entrada').hidden = true; $('#jogo').hidden = false; $('#ver-admin').hidden = nome !== ADMIN;
  ultimoSinal = Date.now(); abrirAba('jogar');
  trocarModo(localStorage.getItem('modo') ?? (nome === ADMIN ? 'mesa' : 'controle')); conectar();
}

/* ---------- estado e fila de animações ---------- */
let passaAte = null;
function contarVez() {
  const s = !animando && passaAte && Math.ceil((passaAte - Date.now()) / 1000);
  for (const el of document.querySelectorAll('.passa-em')) { el.textContent = s > 0 ? `${el.dataset.t ?? 'Passa sozinha em'} ${s} s` : ''; el.classList.toggle('acabando', s > 0 && s <= 10); }
}
setInterval(contarVez, 500);
// Versão nova publicada: recarrega sozinho, sem interromper animação, janela aberta ou toque.
const VERSAO = new URL(import.meta.url).searchParams.get('v');
async function conferirVersao() {
  if (document.hidden || !VERSAO) return;
  const nova = await fetch(`index.html?t=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((t) => /app\.js\?v=(\w+)/.exec(t)?.[1]).catch(() => null);
  if (!nova || nova === VERSAO || sessionStorage.getItem('recarregou') === nova) return;
  while (animando || enviando || apertado || $('#janela').open || document.hidden) await espera(1000);
  sessionStorage.setItem('recarregou', nova); location.replace(`${location.pathname}?v=${nova}`);
}
setInterval(conferirVersao, 60000); document.addEventListener('visibilitychange', conferirVersao);
function receber(p) {
  passaAte = typeof p.passaEm === 'number' ? Date.now() + p.passaEm : null;
  if (servidor && p.enderecos?.length) {
    guardar(p.enderecos);
    // O endereço em uso saiu da lista: passa para o outro sem esperar a conexão cair.
    if (!p.enderecos.includes(servidor)) { servidor = conhecidos[0]; setTimeout(() => corte?.abort(), 50); }
  }
  if (estado && p.estado && p.estado.versao < Math.max(estado.versao, ...fila.map((x) => x.estado?.versao ?? 0))) return;
  fila.push(p); if (!animando) andarFila();
}
// Espera soltar o botão antes de redesenhar, para o clique não se perder.
let apertado = 0; let vistaTroca = 0; let chegouTroca = false;
addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) apertado = Date.now(); }, true);
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => setTimeout(() => { apertado = 0; }, 30), true);
async function andarFila() {
  animando = true;
  while (fila.length) {
    while (apertado && Date.now() - apertado < 1500) await espera(20);
    const p = fila.shift();
    const seguido = estado && p.estado && p.estado.versao === estado.versao + 1 && p.estado.partida === estado.partida;
    info = p; Object.assign(CORES, p.cores);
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
    // Proposta nova para mim: chama a atenção.
    const novas = (estado?.trocas ?? []).filter((t) => t.para === eu && t.id > vistaTroca);
    if (novas.length) { vistaTroca = Math.max(...novas.map((t) => t.id)); abrirAba('jogar'); chegouTroca = true; navigator.vibrate?.([60, 60, 60]); }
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
    b.innerHTML = `<span class="arte">${ilustrar(c)}${c.tipo === 'rua' ? '<span class="frente"></span><span class="andar"></span>' : ''}${c.preco ? `<span class="selo">${simbolo(c)}</span><span class="de"></span>` : ''}</span><span class="texto"><span class="nome">${esc(c.nome)}</span>${c.preco || c.valor ? `<span class="preco">${{ restituicao: '+\u00a0', largada: 'Ganhe ', imposto: '−\u00a0' }[c.tipo] ?? ''}${reais(c.preco ?? c.valor)}</span>` : ''}</span><span class="dono"></span>`;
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
    const de = el.querySelector('.de'); if (de) { de.style.cssText = p ? pinta(p.dono) : ''; de.textContent = p ? p.dono.slice(0, 2) : ''; }
    if (c.tipo === 'rua') pintarObras(i, p?.casas ?? 0);
    el.setAttribute('aria-label', `${c.nome}${c.preco ? `, ${reais(c.preco)}` : ''}${p ? `, de ${p.dono}` : ''}${p?.hipotecada ? ', hipotecada' : ''}${p?.casas ? `, ${p.casas === 5 ? 'hotel' : `nível ${p.casas}`}` : ''}`);
  });
  if (estado) porDados(estado.dados);
  document.querySelectorAll('.casa.aqui').forEach((x) => x.classList.remove('aqui'));
  if (estado?.status === 'ativa') $(`[data-casa="${estado.jogadores[estado.vez].pos}"]`).classList.add('aqui');
  pintarJogadores(); pintarEu(); pintarPeoes(); pintarPosses(); pintarAcoes();
}
// Refaz a janela aberta quando a partida muda ou os botões voltam a valer.
function pintarJanela() {
  const d = $('#janela'); if (!d.open || animando) return;
  if (d.dataset.casa) abrirCasa(Number(d.dataset.casa)); else if (d.dataset.obras) abrirObras(); else if (d.dataset.cor) abrirCor(); else if (d.dataset.ranking) abrirRanking();
  else if (d.dataset.troca) { if (!podeTrocar(d.dataset.troca)) d.close(); else avaliarTroca(); }
  else if (d.dataset.admin && !$('#conteudo').contains(document.activeElement?.closest('input,select'))) abrirAdmin();
}
const pintarObras = (i, n) => { const f = $(`[data-casa="${i}"] .frente`); if (f.dataset.n !== String(n)) { f.innerHTML = construcao(n); f.dataset.n = n; f.nextElementSibling.textContent = n === 5 ? 'H' : n || ''; } };
const boneco = (n) => `<span class="peao" style="${pinta(n)}">${n.slice(0, 2)}</span>`;
// Ordem pelo saldo. O total soma dinheiro, propriedades (a hipotecada vale metade) e obras.
const mudou = {}; const voltas = {};
const ordenados = () => (estado?.jogadores ?? []).map((j, i) => ({ j, i, valor: j.falido ? -Infinity : j.saldo, total: patrimonio(estado, j.nome) })).sort((a, b) => b.valor - a.valor || a.i - b.i);
function pintarJogadores() {
  const lista = ordenados();
  por($('#jogadores'), (lista.length ? '<h2 class="rank"><span>Ranking por saldo</span><button class="leve" data-abrir="ranking">Detalhes</button></h2>' : '') + lista.map(({ j, i, valor, total }) => {
    const vez = estado.status !== 'encerrada' && i === estado.vez; const lugar = 1 + lista.filter((x) => x.valor > valor).length;
    const deve = deveAoBanco(j); const nota = [j.retirado ? 'Saiu' : j.falido ? 'Faliu' : j.preso ? 'Na Detenção' : !info.online.includes(j.nome) ? 'Sem conexão' : vez ? 'Jogando agora' : '', deve && `Deve ${reais(deve)} ao Banco`].filter(Boolean).join(' · ');
    const grupos = Object.keys(estado.props).filter((k) => estado.props[k].dono === j.nome).map((k) => `<i style="${cor(CASAS[k])}">${simbolo(CASAS[k])}</i>`).join('');
    return `<div class="pessoa ${vez ? 'vez' : ''} ${j.falido ? 'fora' : ''}" data-pessoa="${j.nome}" style="${pinta(j.nome)}"><span class="lugar">${j.falido ? '–' : `${lugar}º`}</span>${boneco(j.nome)}<b>${j.nome}${j.nome === eu ? ' (você)' : ''}${nota ? `<small>${nota}</small>` : ''}</b><span class="saldo ${mudou[j.nome] ?? ''}">${numero(vista.saldo[j.nome])}</span><small class="vale">${j.falido ? '' : `total ${reais(total)}`}</small>${grupos ? `<div class="grupos">${grupos}</div>` : ''}<img class="lar" src="cenas/casa-${j.nome.toLowerCase()}.webp" alt=""></div>`;
  }).join(''));
}
const retrato = (c) => `<span class="retrato">${ilustrar(c)}</span>`;
const ondeEstou = (c) => `${retrato(c)}<span>Você está em<br>${esc(c.nome)}</span>`;
function pintarEu() {
  const j = jog(eu); const c = j && CASAS[j.pos]; const jogando = estado && estado.status !== 'preparada';
  $('#eu').className = minhaVez() ? 'minha-vez' : '';
  $('#eu').innerHTML = `<div class="topo" style="${pinta(eu)}">${boneco(eu)}<b>${eu}<button class="mudar-nome" data-abrir="nome">Trocar nome</button><button class="mudar-nome" data-abrir="cor">Minha cor</button></b>${j ? `<img src="cenas/moedas.webp" alt=""><span class="saldo ${mudou[eu] ?? ''}">${reais(vista.saldo[eu])}</span>` : ''}</div><div class="visor"><p class="frase"></p>${jogando ? `<div class="pares">${estado.dados.map((n) => `<span>${bolinhas(n)}</span>`).join('')}</div>` : ''}${jogando && j && !j.falido ? `<p class="onde" style="${cor(c)}">${ondeEstou(c)}</p>` : ''}${j?.emprestimo ? `<p class="deve-banco"><img src="icones/bank.png" alt=""><span>Deve <b>${reais(deveAoBanco(j))}</b> ao Banco<br><small>${j.emprestimo.pagas} de ${j.emprestimo.parcelas} pagas, ${reais(j.emprestimo.parcela)} por volta</small></span></p>` : ''}</div>`;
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
const porGrupo = (lista) => { const k = Object.keys(GRUPOS); return lista.map(Number).sort((x, y) => (k.indexOf(CASAS[x].grupo) + 1 || 99) - (k.indexOf(CASAS[y].grupo) + 1 || 99) || x - y); };
const minhasCasas = (n = eu) => porGrupo(Object.keys(estado?.props ?? {}).filter((i) => estado.props[i].dono === n));
function pintarPosses() {
  const ficha1 = (i) => { const c = CASAS[i]; const p = estado.props[i];
    return `<button class="ficha ${p.hipotecada ? 'hipotecada' : ''}" style="${cor(c)}" data-casa-ver="${i}"><span class="marca-cor">${simbolo(c)}</span><span class="qual"><b>${esc(c.nome)}</b><small>${p.hipotecada ? 'Hipotecada: não cobra' : c.taxa ? `Dados × ${reais(taxaAtual(estado, i))}` : `Aluguel ${reais(calcularAluguel(estado, i, 0))}`}</small>${c.grupo ? nivel(p.casas) : ''}</span><span class="feitas">${p.casas ? construcao(p.casas) : ilustrar(c)}</span></button>`; };
  const minhas = minhasCasas();
  por($('#posses'), !jog(eu) ? '' : `<h2>Suas propriedades</h2>${minhas.length ? `<p class="dica">${estado.dividas.some((d) => d.de === eu) ? 'Toque em uma para vender ao banco ou hipotecar.' : 'Toque em uma para ver o aluguel, vender ou hipotecar.'}</p>` : ''}${minhas.some((i) => estado.props[i].casas) ? '<button class="leve construir" data-abrir="obras">Ver e vender construções</button>' : ''}<div class="lista">${minhas.map(ficha1).join('') || '<p class="vazio">Nenhuma ainda. Caia em uma casa à venda para comprar.</p>'}</div>${linhasMinhas()}`);
}

const b = (acao, texto, { classe = '', desliga = false } = {}) => `<button data-jogar='${esc(JSON.stringify(acao))}' class="${classe}" ${desliga || enviando || animando ? 'disabled' : ''}>${texto}</button>`;
function pintarAcoes() {
  const caixa = $('#acoes');
  const [frase, html] = situacao();
  if (!animando) dizer(frase);
  por(caixa, html); caixa.hidden = !html; contarVez();
  const campo = $('#lance'); if (campo && !campo.value && rascunho.id === estado.leilao?.id) campo.value = rascunho.valor; pintarCarta(); pintarJanela();
  if (chegouTroca && !animando) { chegouTroca = false; const p = caixa.querySelector('.proposta'); if (p && !poucoMovimento.matches) tocar(p, [{ opacity: 0, transform: 'translateY(-26px) scale(.94)' }, { opacity: 1, transform: 'translateY(6px) scale(1.02)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 480, easing: EASE_OUT }).then((a) => a.cancel()); }
  chamarLateral();
}
const pecaTroca = (i) => `<span class="peca" style="${cor(CASAS[i])}"><span class="marca-cor">${simbolo(CASAS[i])}</span>${esc(CASAS[i].nome)}${estado.props[i]?.hipotecada ? ' (hipotecada)' : ''}</span>`;
const valeTroca = (l) => valorLado(estado, l);
const pecasTroca = (l) => `${l.dinheiro ? `<span class="peca grana">${reais(l.dinheiro)}</span>` : ''}${l.props.map(pecaTroca).join('')}${l.cartas ? '<span class="peca">Carta de saída</span>' : ''}` || '<span class="peca nada">Nada</span>';
function cartaoTroca(t) {
  const meu = t.de === eu; const outro = meu ? t.para : t.de; const [dou, recebo] = meu ? [t.dou, t.quero] : [t.quero, t.dou];
  const d = t.abate ? dividaEntre(estado, t.de, t.para) : null;
  const paga = d ? `<p class="abate">${t.abate >= d.valor ? `Paga toda a dívida de ${d.de}: <b>${reais(t.abate)}</b>` : `Paga <b>${reais(t.abate)}</b> da dívida de ${d.de}. Restam ${reais(d.valor - t.abate)}`}</p>` : '';
  const coluna = (classe, nome, l) => `<div class="coluna ${classe}"><h4>${nome}</h4>${pecasTroca(l)}<small>Vale ${reais(valeTroca(l))}</small></div>`;
  return `<div class="proposta"><p style="${pinta(outro)}">${boneco(outro)}<b>${meu ? `Você propôs para ${outro}` : `${outro} quer negociar`}</b></p><div class="colunas">${coluna('sai', 'Você dá', dou)}${coluna('entra', 'Você recebe', recebo)}</div>${paga}${meu
    ? b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Cancelar proposta', { classe: 'leve' })
    : b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Recusar', { classe: 'perigo' }) + b({ tipo: 'responderTroca', troca: t.id, aceitar: true }, 'Aceitar', { classe: 'sim' })}</div>`;
}
// Caiu na própria rua: pode subir um nível de cada vez ou vários de uma vez.
function podeMelhorar() {
  const j = jog(eu); const i = estado?.melhoria; const p = estado?.props[i];
  return estado?.status === 'ativa' && minhaVez() && !estado.dividas.length && Number.isInteger(i) && i === j.pos && p?.dono === eu && !p.hipotecada && p.casas < 5;
}
function botaoMelhorar() {
  if (!podeMelhorar()) return '';
  const i = estado.melhoria; const c = CASAS[i]; const n = estado.props[i].casas; const { obra } = GRUPOS[c.grupo]; const falta = obra - jog(eu).saldo;
  const sobram = REGRAS.pecas - Object.values(estado.props).reduce((t, x) => t + x.casas, 0); const acabou = sobram <= 0;
  const varios = Math.min(5 - n, Math.floor(jog(eu).saldo / obra), sobram);
  return b({ tipo: 'melhorar' }, `<span class="predio">${construcao(n + 1)}</span><span class="dizeres"><strong>${n ? 'Melhorar construção' : 'Construir aqui'}</strong><span>${n === 4 ? 'Hotel' : `Nível ${n + 1}`} por ${reais(obra)}</span><small>${acabou ? 'Acabaram as casas do banco' : falta > 0 ? `Faltam ${reais(falta)}` : `Aluguel: ${reais(c.aluguel[n])} → ${reais(c.aluguel[n + 1])}`}</small></span>`, { classe: 'melhorar', desliga: falta > 0 || acabou })
    + (varios < 2 ? '' : `<div class="varios" role="group" aria-label="Subir vários níveis">${Array.from({ length: varios - 1 }, (_, k) => { const q = k + 2; return b({ tipo: 'melhorar', niveis: q }, `<span>${n + q === 5 ? 'Hotel' : `Nível ${n + q}`}</span><small>${reais(obra * q)}</small>`, { classe: 'leve' }); }).join('')}</div>`);
}
/* ---------- leilão e Banco ---------- */
// O lance fica só neste aparelho e no servidor: nem a mesa mostra quanto cada um deu.
let rascunho = {}; let meuLance = {};
function cartaoLeilao() {
  const { id, pos, responderam } = estado.leilao; const c = CASAS[pos]; const j = jog(eu); const jogo = j && !j.falido;
  const lote = `<div class="lote">${retrato(c)}<div><small>Leilão fechado</small><b>${esc(c.nome)}</b><small>Preço de tabela ${reais(c.preco)}</small></div></div><p class="passa-em relogio" data-t="Termina em"></p>`;
  const faltam = estado.jogadores.filter((x) => !x.falido && !responderam.includes(x.nome)).map((x) => x.nome);
  const resto = !jogo ? '<p>Lances secretos em andamento.</p>'
    : responderam.includes(eu) ? `<p class="feito">${meuLance.id === id ? (meuLance.valor ? `Seu lance secreto: <b>${reais(meuLance.valor)}</b>` : 'Você ficou de fora.') : 'Você já respondeu.'}</p><p>Falta responder: ${faltam.join(', ')}</p>`
    : j.saldo > 0 ? `<label class="campo-lance">R$ <input id="lance" type="number" inputmode="numeric" min="1" max="${j.saldo}" step="1" placeholder="Seu lance" aria-label="Seu lance"></label><div class="somas">${[100, 500, 1000].map((v) => `<button type="button" class="leve" data-lance="${v}">+ ${numero(v)}</button>`).join('')}</div><p class="dica">Só um lance, sem troca. Ninguém vê o valor. O maior leva.</p><button class="sim" data-abrir="dar-lance" ${enviando || animando ? 'disabled' : ''}>Dar lance secreto</button>${b({ tipo: 'lance', leilao: id, valor: 0 }, 'Não quero', { classe: 'leve' })}`
    : `<p>Sem saldo para dar lance.</p>${b({ tipo: 'lance', leilao: id, valor: 0 }, 'Ficar de fora', { classe: 'leve' })}`;
  return `<div class="leilao" style="${cor(c)}">${lote}${resto}</div>`;
}
async function darLance() {
  const { id } = estado.leilao; const valor = num('#lance');
  if (!Number.isInteger(valor) || valor < 1) return avisar('Escreva o valor do lance.');
  if (valor > jog(eu).saldo) return avisar('O lance não pode passar do seu saldo.');
  const antes = meuLance; meuLance = { id, valor }; if (!await jogar('lance', { leilao: id, valor })) meuLance = antes;
}
const podeEmprestar = () => estado?.status === 'ativa' && minhaVez() && !estado.dividas.length && estado.credito && !jog(eu).emprestimo;
const cartaoBanco = () => (!podeEmprestar() ? '' : `<div class="banco"><p><img src="icones/bank.png" alt=""><span><b>Quer um empréstimo?</b><small>Juros de ${EMPRESTIMO.juros}%. Você paga uma parcela cada vez que passar pelo Banco.</small></span></p>${Object.entries(EMPRESTIMO.planos).map(([v, n]) => b({ tipo: 'emprestar', valor: Number(v) }, `<strong>${reais(v)}</strong><small>${n} × ${reais(parcelaDe(v))}</small>`, { classe: 'sim' })).join('')}</div>`);
// Dívida: a conta inteira à vista e um caminho por botão para juntar o que falta.
function cartaoDivida(d, j, trocas) {
  const falta = d.valor - j.saldo; const off = animando ? 'disabled' : '';
  const conta = `<div class="conta"><p><span>${esc(d.motivo)}</span><b>${reais(d.valor)}</b></p><p><span>Você tem</span><b>${reais(j.saldo)}</b></p>${falta > 0 ? `<p class="falta"><span>Falta conseguir</span><b>${reais(falta)}</b></p>` : '<p class="tem"><span>Dá para pagar</span><b>✓</b></p>'}</div>`;
  const bens = minhasCasas().length;
  const passos = falta <= 0 ? b({ tipo: 'pagar' }, `Pagar ${reais(d.valor)}`, { classe: 'principal' })
    : `${bens ? `${d.para ? `<button class="caminho principal" data-abrir="pagar-com" ${off}><span>Pagar com propriedade<small>${d.para} recebe e o valor sai da dívida</small></span></button>` : ''}<button class="caminho leve" data-abrir="ver-posses" ${off}><span>Vender ou hipotecar<small>O banco paga na hora</small></span></button><button class="caminho trocar" data-abrir="troca" ${off}><span>Negociar com outro jogador<small>Troque propriedade por dinheiro</small></span></button>` : ''}`;
  return [`Você deve ${reais(d.valor)} ${d.para ? `para ${d.para}` : 'ao banco'}.`, `${trocas}${conta}${passos}<button class="perigo desistir" data-abrir="falir" ${off}>Desistir e declarar falência</button>`];
}
function situacao() {
  if (!estado) return [eu === ADMIN ? 'Crie a partida para começar.' : 'Esperando Miguel criar a partida.', eu === ADMIN ? '<button class="principal" data-abrir="admin">Criar partida</button>' : ''];
  const e = estado; const j = jog(eu); const atual = e.jogadores[e.vez].nome;
  if (e.status === 'preparada') return ['A mesa está pronta.', eu === ADMIN ? '<button class="principal" data-abrir="iniciar">Iniciar partida</button>' : '<p>Esperando Miguel iniciar.</p>'];
  if (e.status === 'pausada') return ['Partida pausada.', eu === ADMIN ? '<button data-abrir="retomar">Retomar</button>' : ''];
  if (e.status === 'encerrada') return [e.vencedor ? `${e.vencedor} venceu a Rua Sete!${e.linha ? ` Completou a linha ${e.linha}.` : ''}` : 'Partida encerrada.', `<button data-abrir="ranking">Ver resultado</button>${eu === ADMIN ? '<button data-abrir="admin">Nova partida</button>' : ''}`];
  if (e.leilao) return [`Leilão: ${CASAS[e.leilao.pos].nome}`, cartaoLeilao()];
  const jogo = j && !j.falido;
  const trocas = !jogo ? '' : e.trocas.filter((t) => t.para === eu || t.de === eu).map(cartaoTroca).join('');
  const trocar = jogo ? `<button class="leve trocar" data-abrir="troca" ${animando ? 'disabled' : ''}>Propor troca</button>` : '';
  const d = e.dividas.find((x) => x.de === eu);
  if (d) return cartaoDivida(d, j, trocas);
  if (e.dividas.length) return [`${e.dividas[0].de} precisa pagar uma dívida.`, trocas + trocar];
  if (!minhaVez()) return [`Vez de ${atual}`, trocas + trocar];
  const casa = CASAS[j.pos];
  if (e.fase === 'comprar') return [`${casa.nome} está à venda.`, `${trocas}${b({ tipo: 'comprar' }, `<span>Comprar por ${reais(casa.preco)}</span><small class="passa-em" data-t="Vai a leilão em"></small>`, { classe: 'principal', desliga: j.saldo < casa.preco })}${b({ tipo: 'recusar' }, '<span>Não quero<small>Vai a leilão para todos</small></span>', { classe: 'leve' })}${trocar}`];
  if (e.fase === 'carta') return ['Sorte ou azar? Vire a carta.', `${trocas}${b({ tipo: 'virarCarta' }, '<span>Virar carta</span><small class="passa-em" data-t="Vira sozinha em"></small>', { classe: 'principal' })}${trocar}`];
  if (e.fase === 'rolar') {
    if (j.preso) {
      const ultima = j.preso >= 3; const carta = j.cartas.length ? b({ tipo: 'usarCarta' }, 'Usar carta de saída', { classe: 'leve' }) : '';
      return [ultima ? `Última rodada na Detenção: pague ${reais(REGRAS.fianca)} para sair.` : `Detenção, rodada ${j.preso} de 3. Pague para sair ou fique.`,
        `${trocas}${b({ tipo: 'pagarFianca' }, `<span>Pagar ${reais(REGRAS.fianca)} e sair</span><small class="passa-em"></small>`, { classe: 'principal' })}${ultima ? '' : b({ tipo: 'rolar' }, '<span>Tentar sair nos dados<small>Só sai se der dupla</small></span>', { classe: 'leve' })}${carta}${trocar}`];
    }
    return [e.duplas ? 'Deu dupla! Jogue de novo.' : 'É a sua vez!', `${trocas}${botaoMelhorar()}${cartaoBanco()}${b({ tipo: 'rolar' }, '<span>Rolar os dados<small class="passa-em"></small></span>', { classe: 'principal rolar' })}${trocar}`];
  }
  return [podeMelhorar() ? `${casa.nome} é sua! Quer melhorar?` : 'Jogada feita! Agora passe a vez.', `${trocas}${botaoMelhorar()}${cartaoBanco()}${b({ tipo: 'encerrarVez' }, '<span>Passar a vez</span><small class="passa-em"></small>', { classe: 'principal' })}${trocar}`];
}
/* ---------- janelas ---------- */
function abrir(html, marca = {}) {
  const d = $('#janela'); for (const k of Object.keys(d.dataset)) delete d.dataset[k]; Object.assign(d.dataset, marca);
  if (!d.open) desenhado.delete($('#conteudo'));
  por($('#conteudo'), html); if (!d.open) { d.showModal(); d.scrollTop = 0; }
}
// Só se constrói na propriedade em que o peão caiu. Vender é por igual: só a mais alta da cor desce.
const gruposMeus = () => (!jog(eu) ? [] : Object.keys(GRUPOS).filter((g) => doGrupo(g).some((i) => estado.props[i]?.dono === eu)));
function botoesObra(i) {
  const c = CASAS[i]; const p = estado.props[i]; if (!c.grupo || p?.dono !== eu || estado.status !== 'ativa' || !p.casas) return '';
  const ns = doGrupo(c.grupo).filter((k) => estado.props[k]?.dono === eu).map((k) => estado.props[k].casas);
  return b({ tipo: 'venderObra', pos: i }, `Vender um nível · ${reais(GRUPOS[c.grupo].obra / 2)}`, { classe: 'leve', desliga: p.casas < Math.max(...ns) });
}
function abrirObras() {
  abrir(`<h2>Construções</h2><p class="dica">Para construir, caia na propriedade e escolha o nível na hora. Aqui você vende níveis pela metade do preço, sempre do mais alto da cor.</p>${gruposMeus().map((g) => `<section class="grupo" style="--g:var(--${g})"><h3><span class="marca-cor">${simbolo({ grupo: g })}</span>${GRUPOS[g].nome}<small>${reais(GRUPOS[g].obra)} por nível</small></h3>${doGrupo(g).map((i) => { const p = estado.props[i]; const meu = p?.dono === eu; return `<div class="obra ${meu ? '' : 'alheia'}"><span class="qual"><b>${esc(CASAS[i].nome)}</b><small>${meu ? `Aluguel ${reais(calcularAluguel(estado, i, 0))}` : p ? `De ${p.dono}` : 'À venda'}</small>${meu ? nivel(p.casas) : ''}</span><span class="acao">${meu ? botoesObra(i) : ''}</span></div>`; }).join('')}</section>`).join('') || '<p class="vazio">Você ainda não tem nenhuma rua.</p>'}`, { obras: 1 });
}
function abrirCor() {
  const de = Object.fromEntries(Object.entries(CORES).map(([n, c]) => [c, n]));
  abrir(`<h2>Sua cor</h2><p class="dica">Muda seu peão, suas propriedades e seu placar para todo mundo.</p><div class="paleta">${Object.entries(PALETA).map(([c, nome]) => `<button style="--cor:${c};--letra:${letraDe(c)}" data-cor="${c}" aria-pressed="${de[c] === eu}" ${de[c] && de[c] !== eu ? 'disabled' : ''}><b>${nome}</b><small>${de[c] === eu ? 'É a sua' : de[c] ? `De ${de[c]}` : 'Livre'}</small></button>`).join('')}</div>`, { cor: 1 });
}
async function trocarCor(cor) {
  try { await pedir('/api/cor', { cor }); $('#janela').close(); avisar('Cor trocada!'); } catch (erro) { avisar(erro.message); }
}
function abrirCasa(i) {
  const c = CASAS[i]; const p = estado?.props[i]; const j = jog(eu); const meu = p?.dono === eu && estado.status === 'ativa' && !j.falido;
  const TEXTO = { largada: `Ganhe ${reais(REGRAS.bonus)} sempre que passar ou parar aqui.`, detencao: `Só de visita? Nada acontece. Quem está preso fica até 3 rodadas: em cada uma, paga ${reais(REGRAS.fianca)} para sair ou fica e tenta uma dupla. Na última, tem que pagar.`, descanso: 'Descanse. Nada acontece aqui.', 'va-detencao': 'Vá direto para a Detenção, sem ganhar na Largada.', imposto: `Pague ${reais(c.valor)} ao banco.`, restituicao: `Quem para aqui recebe ${reais(c.valor)}. Quem chega com menos de ${reais(EMPRESTIMO.teto)} pode pedir um empréstimo: ${Object.entries(EMPRESTIMO.planos).map(([v, n]) => `${reais(v)} em ${n} parcelas de ${reais(parcelaDe(v))}`).join(' ou ')}. A parcela sai a cada passagem pelo Banco, parando ou não, e o saldo pode ficar negativo.`, carta: 'Vire uma carta. Sorte costuma trazer dinheiro dos outros; azar costuma ser imposto.' };
  const topo = `<div class="placa">${c.preco ? `<span class="marca-cor">${simbolo(c)}</span><small>${c.grupo ? GRUPOS[c.grupo].nome : 'Companhia'}</small>` : ''}<h2>${esc(c.nome)}</h2></div>`;
  if (!c.preco) return abrir(`<div class="titulo simples" style="${cor(c)}">${topo}<div class="retrato">${ilustrar(c)}</div><p>${TEXTO[c.tipo]}</p></div>`, { casa: i });
  const linhas = [];
  if (c.grupo) c.aluguel.forEach((v, n) => linhas.push([n === 0 ? 'Só o terreno' : n === 5 ? '' : `Nível ${n}`, reais(v), p && !p.hipotecada && n === p.casas, n ? nivel(n) : '']));
  else linhas.push(['Taxa', `${reais(c.taxa)} × dados`, p && taxaAtual(estado, i) === c.taxa, ''], ['Com as 6 companhias', `${reais(c.taxa * 2)} × dados`, p && taxaAtual(estado, i) !== c.taxa, '']);
  const outras = c.grupo ? doGrupo(c.grupo).filter((k) => k !== i) : [];
  let botoes = '';
  if (meu) {
    const presa = temObra(estado, i, eu); botoes = (estado.melhoria === i ? botaoMelhorar() : '') + botoesObra(i);
    if (!p.hipotecada && !presa) botoes += b({ tipo: 'hipotecar', pos: i }, `Hipotecar · ${reais(valorHipoteca(i))}`, { classe: 'leve' });
    if (!p.hipotecada && !presa && estado.dividas.some((d) => d.de === eu)) botoes += b({ tipo: 'venderBanco', pos: i }, `Vender ao banco · ${reais(c.preco)}`, { classe: 'leve' });
    if (p.hipotecada) botoes += b({ tipo: 'quitar', pos: i }, `Quitar · ${reais(custoQuitar(i))}`, { desliga: !minhaVez() || estado.dividas.length || j.saldo < custoQuitar(i) });
  }
  const trava = !meu || !c.grupo || p.casas === 5 || estado.melhoria === i ? '' : p.hipotecada ? 'Quite a hipoteca para voltar a cobrar e poder construir.' : 'Para construir, caia aqui na sua vez.';
  const agora = !p ? `<small>À venda por</small><strong>${reais(c.preco)}</strong>` : p.hipotecada ? '<small>Hipotecada</small><strong>Não cobra</strong>' : `<small>Aluguel agora</small><strong>${c.taxa ? `${reais(taxaAtual(estado, i))} × dados` : reais(calcularAluguel(estado, i, 0))}</strong>`;
  abrir(`<div class="titulo" style="${cor(c)}">${topo}<div class="corpo-titulo"><div class="lado-a"><div class="retrato">${p?.casas ? construcao(p.casas) : ilustrar(c)}</div>${c.grupo && p ? nivel(p.casas) : ''}<div class="agora">${agora}</div><p class="dono-linha">${p ? `<span style="${pinta(p.dono)}">${boneco(p.dono)}</span><b>${p.dono === eu ? 'É sua' : `De ${p.dono}`}</b>` : '<b>Sem dono</b>'}</p></div>
    <div class="lado-b"><table>${linhas.map(([a, v, atual, d]) => `<tr${atual ? ' class="atual"' : ''}><td>${a}${d}</td><td>${v}</td></tr>`).join('')}</table><dl><div><dt>Preço</dt><dd>${reais(c.preco)}</dd></div>${c.grupo ? `<div><dt>Cada obra</dt><dd>${reais(GRUPOS[c.grupo].obra)}</dd></div>` : ''}<div><dt>Hipoteca</dt><dd>${reais(valorHipoteca(i))}</dd></div><div><dt>Quitar</dt><dd>${reais(custoQuitar(i))}</dd></div></dl>${outras.length ? `<p class="mesma">Mesma cor: ${outras.map((k) => `${esc(CASAS[k].nome)} (${estado?.props[k]?.dono ?? 'à venda'})`).join(', ')}</p>` : ''}</div></div>${trava ? `<p class="trava">${esc(trava)}</p>` : ''}${botoes ? `<div class="botoes">${botoes}</div>` : ''}</div>`, { casa: i });
}
/* ---------- proposta de troca ---------- */
const podeTrocar = (para) => estado?.status === 'ativa' && jog(eu) && !jog(eu).falido && jog(para) && !jog(para).falido;
const ladoTroca = (id) => ({ dinheiro: num(`#${id}-dinheiro`), cartas: $(`#${id}-carta`)?.checked ? 1 : 0, props: [...document.querySelectorAll(`[name=${id}]:checked`)].map((x) => Number(x.value)) });
function abrirTroca(para) {
  const outros = estado.jogadores.filter((j) => !j.falido && j.nome !== eu); para ??= outros[0].nome;
  const lado = (n, id) => {
    const presa = (i) => temObra(estado, i, n); const { saldo: tem, cartas } = jog(n);
    const item = (i) => `<label class="item" style="${cor(CASAS[i])}"><input type="checkbox" name="${id}" value="${i}" ${presa(i) ? 'disabled' : ''}><span class="marca-cor">${simbolo(CASAS[i])}</span><span class="qual"><b>${esc(CASAS[i].nome)}</b><small>${presa(i) ? 'Tem obra no grupo: venda antes' : estado.props[i].hipotecada ? `Hipotecada, vale ${reais(valorHipoteca(i))}` : reais(CASAS[i].preco)}</small></span></label>`;
    return `<section class="lado ${id}"><h3 style="${pinta(n)}">${boneco(n)}<span>${id === 'dou' ? 'Você dá' : 'Você recebe'}<small>${n} tem ${reais(tem)}</small></span></h3>
      <div class="quantia"><button type="button" class="leve" data-soma="${id}" data-mais="-500" aria-label="Tirar 500">−</button><label>R$ <input type="number" inputmode="numeric" min="0" max="${tem}" step="1" id="${id}-dinheiro" placeholder="0" aria-label="Dinheiro de ${n}"></label><button type="button" class="leve" data-soma="${id}" data-mais="500" aria-label="Somar 500">+</button></div>
      <div class="itens">${minhasCasas(n).map(item).join('')}${cartas.length ? `<label class="item"><input type="checkbox" id="${id}-carta"><span class="marca-cor"></span><span class="qual"><b>Carta de saída</b><small>Sai da Detenção de graça</small></span></label>` : ''}${minhasCasas(n).length || cartas.length ? '' : '<p class="vazio">Sem propriedades ainda.</p>'}</div></section>`;
  };
  const deve = dividaEntre(estado, eu, para);
  const campo = deve ? `<label class="abater"><span>${deve.de === eu ? 'Isto paga da sua dívida' : `Isto paga da dívida de ${deve.de}`}<small>Dívida de ${reais(deve.valor)}. Mude o valor se combinarem outro.</small></span><span class="cifra">R$ <input id="abate" type="number" inputmode="numeric" min="0" max="${deve.valor}" step="1" value="0"></span></label>` : '';
  abrir(`<h2>${deve?.de === eu ? `Pagar ${para} com propriedade` : 'Propor troca'}</h2><div class="com" role="group" aria-label="Com quem">${outros.map((j) => `<button class="leve" style="${pinta(j.nome)}" data-com="${j.nome}" aria-pressed="${j.nome === para}">${boneco(j.nome)}${j.nome}</button>`).join('')}</div><div class="negocio">${lado(eu, 'dou')}${lado(para, 'quero')}</div>${campo}<div class="fecho"><p id="saldo-troca" aria-live="polite"></p><button class="sim" data-abrir="enviar-troca">Enviar para ${para}</button></div>`, { troca: para });
  avaliarTroca();
}
// As mesmas regras do servidor, ditas antes de enviar.
function avaliarTroca() {
  const para = $('#janela').dataset.troca; if (!para || !$('#saldo-troca')) return;
  const [dou, quero] = [ladoTroca('dou'), ladoTroca('quero')]; const nada = (l) => !l.props.length && !l.cartas;
  const ruim = (l, n) => l.dinheiro < 0 || !Number.isInteger(l.dinheiro) || (l.dinheiro && l.dinheiro > jog(n).saldo); const deve = (n) => estado.dividas.some((d) => d.de === n);
  let erro = nada(dou) && nada(quero) ? (dou.dinheiro || quero.dinheiro ? 'Dinheiro só entra junto com propriedade ou carta.' : 'Marque o que você dá e o que você recebe.')
    : ruim(dou, eu) ? 'Você não tem esse dinheiro.' : ruim(quero, para) ? `${para} não tem esse dinheiro.`
    : dou.dinheiro && nada(quero) ? `Você está dando dinheiro: marque algo de ${para}.` : quero.dinheiro && nada(dou) ? 'Para receber dinheiro, marque algo seu.'
    : dou.dinheiro && deve(eu) ? 'Quem está devendo não pode dar dinheiro.' : quero.dinheiro && deve(para) ? `${para} está devendo e não pode dar dinheiro.` : '';
  const [a, z] = [valeTroca(dou), valeTroca(quero)]; const campo = $('#abate'); const d = dividaEntre(estado, eu, para);
  // Sugere o valor de tabela até a pessoa escrever outro.
  if (campo && d) { campo.max = d.valor; if (!campo.dataset.meu) campo.value = abateSugerido(estado, { de: eu, para, dou, quero }); }
  const abate = campo && d ? num('#abate') : 0; const doDevedor = d?.de === eu ? dou : quero;
  if (!erro && abate) erro = !Number.isInteger(abate) || abate < 0 || abate > d.valor ? `O valor vai até ${reais(d.valor)}.` : nada(doDevedor) ? 'Para pagar a dívida, quem deve precisa dar propriedade ou carta.' : '';
  if (!erro && abate) { $('#saldo-troca').className = 'bom'; $('#saldo-troca').innerHTML = abate === d.valor ? 'A dívida fica <b>toda paga</b>.' : `A dívida cai para <b>${reais(d.valor - abate)}</b>.`; $('[data-abrir="enviar-troca"]').disabled = enviando || animando; return; }
  $('#saldo-troca').className = erro ? 'falta' : z >= a ? 'bom' : 'ruim';
  $('#saldo-troca').innerHTML = erro || `Você dá <b>${reais(a)}</b> e recebe <b>${reais(z)}</b> em valor.`;
  $('[data-abrir="enviar-troca"]').disabled = !!erro || enviando || animando;
}
async function abrirExtrato() {
  let linhas; try { linhas = await pedir('/api/extrato'); } catch (erro) { return avisar(erro.message); }
  const mostrar = (n) => {
    const l = linhas.filter((x) => !n || x.de === n || x.para === n);
    $('#linhas').innerHTML = l.map((x) => `<tr class="${n ? (x.de === n ? 'sai' : 'entra') : ''}"><td>${esc(x.motivo)}<br><small>${new Date(x.hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${x.de ?? 'Banco'} → ${x.para ?? 'Banco'}</small></td><td>${n ? (x.de === n ? '− ' : '+ ') : ''}${reais(x.valor)}${n ? `<br><small>ficou ${reais(x.de === n ? x.saldo_de : x.saldo_para)}</small>` : ''}</td></tr>`).join('') || '<tr><td>Nada por aqui ainda.</td></tr>';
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
      <h3>Jogada automática</h3><p class="dica">${e.auto === false ? 'Desligada: a mesa espera cada um jogar.' : 'Ligada: quem demora 40 segundos perde a vez.'}</p><div class="botoes">${bt({ tipo: 'automatico', ligado: e.auto === false }, e.auto === false ? 'Ligar automático' : 'Desligar automático', e.auto === false ? 'sim' : 'leve')}</div>
      <h3>Corrigir saldo</h3><div class="botoes"><select id="corrigir-quem" aria-label="Quem">${e.jogadores.filter((j) => !j.falido).map((j) => `<option>${j.nome}</option>`).join('')}</select><input id="corrigir-valor" type="number" placeholder="500 ou -500" aria-label="Valor"><input id="corrigir-motivo" maxlength="120" placeholder="Motivo" aria-label="Motivo"><button data-abrir="corrigir">Corrigir</button></div>`;
  const dentro = info.ocupados.filter((n) => n !== ADMIN); const jogam = aberta ? e.jogadores.filter((j) => !j.falido) : [];
  const retirar = jogam.length && (e.status !== 'preparada' || jogam.length > 2) ? `<section class="bloco"><h3>Retirar da partida</h3><p class="dica">${e.status === 'preparada' ? 'A pessoa sai da lista antes de começar.' : 'As propriedades e o dinheiro da pessoa voltam ao banco.'}</p><div class="botoes">${jogam.map((j) => `<button class="leve" data-retirar="${j.nome}">Retirar ${j.nome}</button>`).join('')}</div></section>` : '';
  abrir(`<h2>Administrar</h2><section class="bloco">${partida}</section>${retirar}<section class="bloco"><h3>Desconectar aparelhos</h3><p class="dica">Cada nome pode estar em mais de um aparelho. Use se alguém entrou no nome errado.</p><div class="botoes">${dentro.map((n) => bt({ tipo: 'liberar', nome: n }, n, 'leve')).join('')}${bt({ tipo: 'liberar', nome: ADMIN }, 'Meus outros aparelhos', 'leve')}</div></section>`, { admin: 1 });
}
function abrirRanking() {
  const lista = ordenados(); const maior = Math.max(1, ...lista.map((x) => x.valor));
  const partes = (n) => { const ps = minhasCasas(n); return [jog(n).saldo, ps.reduce((t, i) => t + (estado.props[i].hipotecada ? valorHipoteca(i) : CASAS[i].preco), 0), ps.reduce((t, i) => t + estado.props[i].casas * (GRUPOS[CASAS[i].grupo]?.obra ?? 0), 0)]; };
  abrir(`<h2>${estado.vencedor ? `${estado.vencedor} venceu!` : 'Ranking por saldo'}</h2><ol class="podio">${lista.map(({ j, valor, total }) => { const [, p, o] = partes(j.nome); return `<li style="${pinta(j.nome)}" class="${j.falido ? 'fora' : ''}"><span class="lugar">${j.falido ? '–' : `${1 + lista.filter((x) => x.valor > valor).length}º`}</span>${boneco(j.nome)}<div><b>${j.nome}</b><strong>${j.retirado ? 'Saiu' : j.falido ? 'Faliu' : reais(valor)}</strong>${j.falido ? '' : `<span class="barra"><i style="width:${Math.max(2, valor / maior * 100)}%"></i></span><small>Propriedades ${reais(p)} · Obras ${reais(o)} · Total ${reais(total)}</small>${deveAoBanco(j) ? `<small class="deve">Deve ${reais(deveAoBanco(j))} ao Banco: ${j.emprestimo.pagas} de ${j.emprestimo.parcelas} parcelas pagas</small>` : j.acerto ? `<small class="deve">Terminou devendo ${reais(j.acerto)} ao Banco, já descontados do saldo</small>` : ''}`}</div></li>`; }).join('')}</ol>`, { ranking: 1 });
}
function abrirSom() {
  abrir(`<h2>Som e animações</h2><div class="som"><label><input type="checkbox" id="som-musica" ${musicaLigada() ? 'checked' : ''}> Música</label><label><input type="checkbox" id="som-efeitos" ${gosto.efeitos ? 'checked' : ''}> Efeitos sonoros</label><label><input type="checkbox" id="ver-animacoes" ${poucoMovimento.matches ? '' : 'checked'}> Animações</label><label>Volume <input type="range" id="som-volume" min="0" max="100" value="${gosto.volume}"></label></div>`);
}
const confirmar = (texto, botao, acao, rota) => abrir(`<h2>Tem certeza?</h2><p>${texto}</p><div class="botoes"><button class="perigo" data-${rota}='${esc(JSON.stringify(acao))}'>${botao}</button><button class="leve" data-abrir="fechar">Voltar</button></div>`);

const num = (s) => Number($(s).value || 0);
const ABRIR = {
  cor: abrirCor, 'ver-posses': () => abrirAba('posses'), 'pagar-com': () => abrirTroca(estado.dividas.find((d) => d.de === eu)?.para),
  'dar-lance': darLance,
  admin: abrirAdmin, obras: abrirObras, ranking: abrirRanking, troca: () => abrirTroca(), fechar: () => $('#janela').close(),
  iniciar: () => admin('iniciar'), retomar: () => admin('retomar'),
  falir: () => confirmar('Você sai da partida e perde tudo. Não dá para desfazer.', 'Declarar falência', { tipo: 'falir' }, 'jogar'),
  nome: async () => { try { await pedir('/api/sair'); await entrada(); } catch (erro) { avisar(erro.status ? erro.message : 'Sem conexão. Tente de novo.'); } },
  encerrar: () => confirmar('A partida termina agora para todos. Não dá para desfazer.', 'Encerrar partida', { tipo: 'encerrar' }, 'admin'),
  criar: async () => { if (await admin('criar', { participantes: [...document.querySelectorAll('[name=participa]:checked')].map((x) => x.value) })) $('#janela').close(); },
  corrigir: async () => { if (await admin('corrigir', { nome: $('#corrigir-quem').value, valor: num('#corrigir-valor'), motivo: $('#corrigir-motivo').value })) $('#janela').close(); },
  'enviar-troca': async () => {
    if (await jogar('proporTroca', { para: $('#janela').dataset.troca, dou: ladoTroca('dou'), quero: ladoTroca('quero'), ...($('#abate') && { abate: num('#abate') }) })) $('#janela').close();
  },
};
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('button'); if (!el || el.disabled) return; const d = el.dataset; efeito('clique');
  if (d.jogar?.includes('virarCarta')) pedirGiro();
  if (d.entrar) { try { await pedir('/api/entrar', { nome: d.entrar }); abrirJogo(d.entrar); } catch (erro) { avisar(erro.message); verNomes(); } }
  else if (d.jogar) { const a = JSON.parse(d.jogar); const { tipo, ...resto } = a; if (await jogar(tipo, resto) && tipo === 'falir') $('#janela').close(); }
  else if (d.admin) { const { tipo, ...resto } = JSON.parse(d.admin); if (await admin(tipo, resto) && !['liberar', 'automatico'].includes(tipo)) $('#janela').close(); }
  else if (d.retirar) confirmar(`${d.retirar} sai da partida.${estado.status === 'preparada' ? '' : ' As propriedades e o dinheiro voltam ao banco. Não dá para desfazer.'}`, `Retirar ${d.retirar}`, { tipo: 'retirar', nome: d.retirar }, 'admin');
  else if (d.abrir) ABRIR[d.abrir]();
  else if (d.aba) abrirAba(d.aba);
  else if (d.com) abrirTroca(d.com);
  else if (d.cor && d.cor !== '1') trocarCor(d.cor);
  else if (d.emote) reagir(d.emote);
  else if (d.lance) { const c = $('#lance'); c.value = Math.min(Number(c.max), num('#lance') + Number(d.lance)); rascunho = { id: estado.leilao.id, valor: c.value }; }
  else if (d.alvo !== undefined) { paraQuem = d.alvo; abrirReagir(); }
  else if (d.soma) { const c = $(`#${d.soma}-dinheiro`); c.value = Math.max(0, Math.min(Number(c.max), num(`#${d.soma}-dinheiro`) + Number(d.mais))) || ''; avaliarTroca(); }
  else if (d.casa || d.casaVer) abrirCasa(Number(d.casa ?? d.casaVer));
  else if (el.classList.contains('fechar')) $('#janela').close();
});
document.addEventListener('keydown', (ev) => { if (ev.target.id === 'lance' && ev.key === 'Enter') { ev.preventDefault(); $('[data-abrir=dar-lance]')?.click(); } });
document.addEventListener('input', (ev) => { if (ev.target.id === 'abate') { ev.target.dataset.meu = 1; avaliarTroca(); } if (ev.target.id === 'lance') rascunho = { id: estado?.leilao?.id, valor: ev.target.value }; if (ev.target.closest('.negocio')) avaliarTroca(); if (ev.target.id === 'som-volume') mudar('volume', ev.target.value); });
document.addEventListener('change', (ev) => {
  const s = /^som-(musica|efeitos)$/.exec(ev.target.id)?.[1]; if (s) { mudar(s, ev.target.checked); efeito('moeda'); }
  if (ev.target.id === 'ver-animacoes') { localStorage.setItem('animacoes', ev.target.checked ? '1' : '0'); acalmar(); }
});
$('#ver-modo').onclick = () => trocarModo(modo() === 'mesa' ? 'controle' : 'mesa');
// Clicar fora da janela fecha, se o clique começou fora.
const fora = (e) => { const r = $('#janela').getBoundingClientRect(); return e.target === $('#janela') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
let comecouFora = false;
$('#janela').addEventListener('pointerdown', (e) => { comecouFora = fora(e); });
$('#janela').addEventListener('click', (e) => { if (comecouFora && fora(e)) $('#janela').close(); });
$('#ver-lateral').onclick = alternarLateral;
$('#ver-extrato').onclick = abrirExtrato; $('#ver-som').onclick = abrirSom; $('#ver-reagir').onclick = abrirReagir; $('#ver-admin').onclick = abrirAdmin;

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
// Em tela estreita a carta não cabe no tabuleiro: abre por cima de tudo.
const palcoDaVez = () => $(comLateral() ? '#palco' : '#palco-controle');
const VERSO = '<div class="verso"><div class="moldura"><b>Sorte</b><span>?</span><b>Azar</b></div></div>';
function porCarta() {
  tirarCarta(); zeroGiro = null;
  const el = document.createElement('div'); el.className = 'carta'; el.innerHTML = `<div class="corpo"><div class="giro">${VERSO}<div class="rosto" hidden></div></div></div><div class="pe"></div>`;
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
// Azar: a mão faz o L, sobe na frente da carta, balança e vai embora.
function mostrarDedo(el) {
  const d = document.createElement('div'); d.className = 'dedo'; d.innerHTML = FAZ_O_L; d.setAttribute('aria-hidden', 'true'); el.querySelector('.corpo').append(d);
  const t = (y, k, g) => `translateY(${y}%) scale(${k}) rotate(${g}deg)`;
  tocar(d, poucoMovimento.matches ? [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.9 }, { opacity: 0 }]
    : [{ opacity: 0, transform: t(75, 0.3, 0) }, { opacity: 1, transform: t(-8, 1.15, -8), offset: 0.16 }, { opacity: 1, transform: t(0, 1, 8), offset: 0.28 }, { opacity: 1, transform: t(-3, 1.04, -7), offset: 0.42 }, { opacity: 1, transform: t(0, 1, 6), offset: 0.56 }, { opacity: 1, transform: t(0, 1, 0), offset: 0.82 }, { opacity: 0, transform: t(70, 0.6, 0) }], { duration: 2300, easing: 'ease-in-out' }).then(() => d.remove());
}
async function virarCarta(ev) {
  const el = mesaCarta?.parentElement === palcoDaVez() ? mesaCarta : porCarta();
  const rosto = el.querySelector('.rosto'); rosto.innerHTML = rostoCarta(ev); el.querySelector('.pe').innerHTML = '';
  await Promise.race([Promise.all([...rosto.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))), espera(600)]);
  const giro = el.querySelector('.giro'); const trocarFace = () => { el.querySelector('.verso').hidden = true; rosto.hidden = false; el.classList.add(ev.sorte ? 'sorte' : 'azar'); };
  if (poucoMovimento.matches) { trocarFace(); (await tocar(giro, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 })).cancel(); }
  else {
    const ida = await tocar(giro, [{ transform: 'translateY(0) scale(1) rotateY(0deg)' }, { transform: 'translateY(-5%) scale(1.06) rotateY(90deg)' }], { duration: 380, easing: 'cubic-bezier(0.55, 0, 0.9, 0.5)' });
    trocarFace(); ida.cancel();
    (await tocar(giro, [{ transform: 'translateY(-5%) scale(1.06) rotateY(-90deg)' }, { transform: 'translateY(-2%) scale(1.03) rotateY(12deg)', offset: 0.65 }, { transform: 'translateY(0) scale(1) rotateY(0deg)' }], { duration: 560, easing: EASE_OUT })).cancel();
    if (!ev.sorte) tocar(el.querySelector('.giro'), [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 }).then((a) => a.cancel());
  }
  if (!ev.sorte) mostrarDedo(el);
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
  // Leilão, empréstimo e tempo esgotado aparecem para todos, na mesa e no celular.
  async leilao({ quem, pos }) {
    if ($('#janela').open) $('#janela').close(); abrirAba('jogar'); navigator.vibrate?.([60, 60, 60]); dizer(`${quem} não comprou: vai a leilão`);
    await mostrarCartao(`<h3>Leilão!</h3>${retrato(CASAS[pos])}<p><b>${esc(CASAS[pos].nome)}</b><br>Dê seu lance secreto</p>`, cor(CASAS[pos]), 1300);
  },
  async arrematou({ quem, pos, valor }) {
    dizer(`${quem} arrematou ${CASAS[pos].nome} por ${reais(valor)}`); $(`[data-casa="${pos}"] .dono`).style.setProperty('--d', CORES[quem]);
    await mostrarCartao(`<h3>Vendido!</h3>${retrato(CASAS[pos])}<p class="arremate" style="${pinta(quem)}">${boneco(quem)}<span><b>${quem === eu ? 'Você' : quem}</b> arrematou<br>${esc(CASAS[pos].nome)}</span></p><strong class="martelo">${reais(valor)}</strong>`, cor(CASAS[pos]), 3200);
  },
  async semLance({ pos }) { dizer(`Ninguém quis ${CASAS[pos].nome}`); await mostrarCartao(`<h3>Sem lances</h3>${retrato(CASAS[pos])}<p><b>${esc(CASAS[pos].nome)}</b><br>continua à venda</p>`, cor(CASAS[pos]), 1600); },
  async emprestimo({ quem, valor }) { dizer(`${quem === eu ? 'Você' : quem} pegou ${reais(valor)} no Banco`); await espera(700); },
  async tempo({ quem, fase }) { const fez = { comprar: 'a compra vai a leilão', carta: 'a carta vira sozinha' }[fase] ?? 'a vez passou'; dizer(`Tempo esgotado: ${fez}`); if (quem === eu) avisar(`Seu tempo acabou: ${fez}.`); await espera(900); },
  carta: virarCarta,
  async obra({ quem, pos, casas, parada }) {
    dizer(`${quem} mexeu nas obras de ${CASAS[pos].nome}`); pintarObras(pos, casas);
    const el = $(`[data-casa="${pos}"] .frente`).lastElementChild; if (el) (await surgir(el)).cancel();
    if (parada && (modo() === 'mesa' || quem === eu)) await mostrarCartao(`<h3>${esc(CASAS[pos].nome)}</h3><span class="retrato subindo">${construcao(casas)}</span><p><b>${casas === 5 ? 'Virou hotel!' : `Nível ${casas}!`}</b><br>Aluguel agora: ${reais(CASAS[pos].aluguel[casas])}</p>`, cor(CASAS[pos]), 1500);
  },
  proposta: voarProposta, recusou: cairProposta, troca: fecharTroca,
  async divida({ quem, valor }) { dizer(`${quem} deve ${reais(valor)}`); await espera(700); },
  async falencia({ quem, credor, retirado }) { await mostrarCartao(`<h3>${retirado ? 'Saiu da partida' : 'Falência'}</h3><p><b>${quem}</b> saiu da partida. ${credor ? `Os bens vão para ${credor}; o que estava hipotecado volta ao banco.` : 'As propriedades voltam ao banco.'}</p>`, '--g:var(--brasa);--gl:#fff', 2200); },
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
  const de = contagem[n]?.agora ?? vista.saldo[n]; const c = contagem[n] = { agora: de }; vista.saldo[n] = v; if (v !== de) tingir(n, v > de);
  const escreve = (x) => { c.agora = x; for (const el of [$(`[data-pessoa="${n}"] .saldo`), n === eu && $('#eu .saldo')]) if (el) el.textContent = el.closest('.pessoa') ? numero(x) : reais(x); };
  if (!ms || poucoMovimento.matches || document.hidden) { delete contagem[n]; return escreve(v); }
  const t0 = performance.now();
  const quadro = (t) => {
    if (contagem[n] !== c) return;
    const q = Math.min(1, Math.max(0, (t - t0) / ms)); escreve(Math.round(de + (v - de) * (1 - (1 - q) ** 3)));
    if (q < 1) requestAnimationFrame(quadro); else delete contagem[n];
  };
  requestAnimationFrame(quadro);
}
// Imposto do 9 Dedos: o cobrador aparece e as notas caem na mão dele.
async function cobrarImposto({ de, valor }) {
  dizer(`${de} pagou o ${CASAS[4].nome}`); efeito('moeda', valor);
  const notas = Array.from({ length: 7 }, (_, i) => `<i style="--n:${i}"></i>`).join('');
  await mostrarCartao(`<h3>${CASAS[4].nome}</h3><div class="imposto">${COBRADOR}${notas}</div><p><b>${de === eu ? 'Você' : de}</b> pagou</p><strong class="martelo">${reais(valor)}</strong>`, '--g:#d81f26;--gl:#fff', 3000);
}
/* ---------- proposta voando ---------- */
// No tabuleiro, o bilhete sai de um placar e chega no outro. No celular, só quem está na conversa vê: sobe ao mandar, desce ao receber.
const centro = () => (modo() === 'mesa' && comLateral() ? meio($('#tabuleiro')) : [innerWidth / 2, Math.min(innerHeight * 0.42, 340)]);
const naTroca = (...nomes) => modo() === 'mesa' || nomes.includes(eu);
function bilhete(html, classe = '') {
  const el = document.createElement('div'); el.className = `bilhete ${classe}`; el.innerHTML = html; $('#voo').append(el); const w = el.offsetWidth / 2; const h = el.offsetHeight / 2;
  return [el, ([x, y], k = 1, g = 0) => `translate(${x - w}px, ${y - h}px) rotate(${g}deg) scale(${k})`];
}
const PARADO = (t, c) => [{ opacity: 0, transform: t(c) }, { opacity: 1, transform: t(c), offset: 0.15 }, { opacity: 1, transform: t(c), offset: 0.85 }, { opacity: 0, transform: t(c) }];
const conversa = (de, para) => `<div class="quem"><span style="${pinta(de)}">${boneco(de)}</span><i></i><span style="${pinta(para)}">${boneco(para)}</span></div>`;
async function voarProposta({ quem, para }) {
  dizer(quem === eu ? `Proposta enviada para ${para}` : `${quem} fez uma proposta para ${para === eu ? 'você' : para}`);
  if (!naTroca(quem, para)) return espera(600);
  const [el, t] = bilhete(`${conversa(quem, para)}<b>${para === eu ? 'Proposta para você!' : 'Proposta de troca'}</b>`); const c = centro();
  const [a, z] = modo() === 'mesa' ? [meio(ficha(quem)), meio(ficha(para))] : quem === eu ? [[c[0], innerHeight + 90], [c[0], -120]] : [[c[0], -120], [c[0], innerHeight * 0.62]];
  await tocar(el, poucoMovimento.matches ? PARADO(t, c) : [{ opacity: 0, transform: t(a, 0.4, -14) }, { opacity: 1, transform: t(c, 1.15, 5), offset: 0.3 }, { opacity: 1, transform: t(c, 1, -3), offset: 0.4 }, { opacity: 1, transform: t(c, 1.03, 2), offset: 0.5 }, { opacity: 1, transform: t(c, 1, 0), offset: 0.68 }, { opacity: 0, transform: t(z, 0.45, 12) }], { duration: 1700, easing: EASE_IN_OUT });
  el.remove(); if (modo() === 'mesa') marcar(ficha(para), 'ganhou');
}
async function cairProposta({ quem, de, para }) {
  const desistiu = quem === de; dizer(desistiu ? `${quem} cancelou a proposta` : `${quem} recusou a proposta`);
  if (!naTroca(de, para)) return espera(600);
  const [el, t] = bilhete(`${conversa(de, para)}<b>Proposta de troca</b><em>${desistiu ? 'Cancelada' : 'Recusada'}</em>`); const c = centro();
  if (!poucoMovimento.matches) tocar(el.querySelector('em'), [{ opacity: 0, transform: 'rotate(-12deg) scale(3)' }, { opacity: 0, transform: 'rotate(-12deg) scale(3)', offset: 0.4 }, { opacity: 1, transform: 'rotate(-12deg) scale(1)' }], { duration: 480, easing: EASE_OUT });
  await tocar(el, poucoMovimento.matches ? PARADO(t, c) : [{ opacity: 0, transform: t(c, 0.6) }, { opacity: 1, transform: t(c), offset: 0.12 }, { opacity: 1, transform: t(c), offset: 0.3 }, { opacity: 1, transform: t([c[0] - 10, c[1]], 1, -3), offset: 0.36 }, { opacity: 1, transform: t([c[0] + 9, c[1]], 1, 3), offset: 0.42 }, { opacity: 1, transform: t(c), offset: 0.48 }, { opacity: 1, transform: t(c), offset: 0.74 }, { opacity: 0, transform: t([c[0] + 30, c[1] + 220], 0.8, 24) }], { duration: 1700 });
  el.remove();
}
// Aceitou: o que cada um dá cruza a tela e a mão fecha no meio.
async function fecharTroca({ quem, para, dou, quero, abate, devedor, resta }) {
  if (abate && [quem, para].includes(eu)) avisar(resta ? `${reais(abate)} da dívida de ${devedor} pagos. Restam ${reais(resta)}.` : `Dívida de ${devedor} paga!`);
  dizer(`${quem} e ${para} fecharam negócio`); if (!naTroca(quem, para) || !dou) return espera(800);
  const c = centro(); const largo = Math.min(modo() === 'mesa' && comLateral() ? 250 : innerWidth * 0.3, 250);
  const [maos, m] = bilhete(`<img src="cenas/maos.webp" alt=""><b>Negócio fechado!</b>`, 'fechado');
  const lado = (n, l, x, y) => { const [el, t] = bilhete(`<div class="quem"><span style="${pinta(n)}">${boneco(n)}</span></div>${pecasTroca(l)}`, 'pacote'); const a = [c[0] + x, c[1] + y]; const z = [c[0] - x, c[1] + y];
    return tocar(el, poucoMovimento.matches ? PARADO(t, z) : [{ opacity: 0, transform: t(a, 0.6) }, { opacity: 1, transform: t(a), offset: 0.14 }, { opacity: 1, transform: t(a), offset: 0.34 }, { opacity: 1, transform: t([c[0], c[1] + y * 1.1], 1.08), offset: 0.52 }, { opacity: 1, transform: t(z), offset: 0.7 }, { opacity: 1, transform: t(z), offset: 0.9 }, { opacity: 0, transform: t(z, 0.8) }], { duration: 2500, easing: EASE_IN_OUT }).then(() => el.remove()); };
  const y = maos.offsetHeight / 2 + 74;
  await Promise.all([lado(quem, dou, -largo, -y), lado(para, quero, largo, y), tocar(maos, poucoMovimento.matches ? PARADO(m, c) : [{ opacity: 0, transform: m(c, 0.3, -20) }, { opacity: 0, transform: m(c, 0.3, -20), offset: 0.4 }, { opacity: 1, transform: m(c, 1.25, 6), offset: 0.54 }, { opacity: 1, transform: m(c), offset: 0.62 }, { opacity: 1, transform: m(c), offset: 0.9 }, { opacity: 0, transform: m(c, 0.9) }], { duration: 2500 }).then(() => maos.remove())]);
}

/* ---------- emotes ---------- */
let paraQuem = ''; let livreEm = 0; let relogioEmote;
function abrirReagir() {
  const outros = NOMES.filter((n) => n !== eu && (info.online.includes(n) || jog(n))); if (!outros.includes(paraQuem)) paraQuem = '';
  const botao = (n, x) => `<button class="leve" style="${n ? pinta(n) : '--cor:var(--noite-3);--letra:#fff'}" data-alvo="${n}" aria-pressed="${n === paraQuem}">${x}</button>`;
  abrir(`<h2>Reagir</h2><div class="com" role="group" aria-label="Para quem">${botao('', 'Todos')}${outros.map((n) => botao(n, boneco(n) + n)).join('')}</div><div class="emotes">${EMOTES.map((e) => `<button class="leve" data-emote="${e}" aria-label="Mandar ${e}">${e}</button>`).join('')}</div><p class="dica" id="pausa-emote"></p>`, { reagir: 1 });
  contarPausa();
}
function contarPausa() {
  clearTimeout(relogioEmote); const falta = Math.ceil((livreEm - Date.now()) / 1000); const o = $('#ver-reagir'); o.dataset.falta = falta > 0 ? falta : ''; o.classList.toggle('espera', falta > 0);
  document.querySelectorAll('[data-emote]').forEach((x) => { x.disabled = falta > 0; });
  const p = $('#pausa-emote'); if (p) p.textContent = falta > 0 ? `Espere ${falta} s para mandar outro.` : `Um emote a cada ${PAUSA_EMOTE / 1000} segundos.`;
  if (falta > 0) relogioEmote = setTimeout(contarPausa, 250);
}
async function reagir(emote) {
  const antes = livreEm; livreEm = Date.now() + PAUSA_EMOTE; $('#janela').close(); contarPausa();
  try { await pedir('/api/reagir', { emote, para: paraQuem || null }); } catch (erro) { if (erro.status !== 429) livreEm = antes; contarPausa(); avisar(erro.status ? erro.message : 'Sem conexão. Tente de novo.'); }
}
let pistaEmote = 0;
async function reagiu({ de, para, emote }) {
  if (!eu || document.hidden || !EMOTES.includes(emote)) return;
  const comigo = para === eu; if (!para || naTroca(de, para)) efeito('emote'); if (comigo) navigator.vibrate?.([40, 40, 90]);
  const [el, t] = bilhete(`<span class="cara">${emote}</span><b><span style="${pinta(de)}">${boneco(de)}</span>${de === eu ? 'Você' : de}${para ? ` → ${comigo ? 'você' : para}` : ''}</b>`, `emote ${comigo ? 'comigo' : ''}`);
  const c = centro(); const desvio = [0, -90, 90, -45, 45][pistaEmote++ % 5]; const a = ficha(de)?.matches?.('.pessoa') ? meio(ficha(de)) : [c[0], innerHeight + 60];
  const p = [Math.max(80, Math.min(innerWidth - 80, c[0] + (comigo ? 0 : desvio))), c[1]]; const fim = para && !comigo && ficha(para)?.matches?.('.pessoa') ? meio(ficha(para)) : [p[0], p[1] - 130];
  const cara = el.querySelector('.cara');
  if (!poucoMovimento.matches) tocar(cara, [0, -12, 12, -10, 10, -5, 0].map((g, i) => ({ transform: `rotate(${g}deg) scale(${i % 2 ? 1.16 : 1})` })), { duration: 1000, delay: 450 });
  await tocar(el, poucoMovimento.matches ? PARADO(t, p) : [{ opacity: 0, transform: t(a, 0.2) }, { opacity: 1, transform: t(p, 1.2), offset: 0.2 }, { opacity: 1, transform: t(p), offset: 0.28 }, { opacity: 1, transform: t(p), offset: 0.72 }, { opacity: 0, transform: t(fim, para && !comigo ? 0.3 : 0.8) }], { duration: 2300, easing: EASE_IN_OUT });
  el.remove();
}

/* ---------- dinheiro voando ---------- */
const quantas = (valor) => Math.min(12, 4 + Math.round(valor / 50));
function etiqueta(texto, ganhou, classe = '') { const n = document.createElement('div'); n.className = `nota ${ganhou ? '' : 'saiu'} ${classe}`; n.textContent = texto; $('#voo').append(n); return n; }
// O saldo fica verde quando sobe e vermelho quando cai, por alguns segundos.
function tingir(n, subiu) {
  const classe = mudou[n] = subiu ? 'subiu' : 'caiu'; const vez = voltas[n] = (voltas[n] ?? 0) + 1;
  const pinte = (c) => { for (const el of [$(`[data-pessoa="${n}"] .saldo`), n === eu && $('#eu .saldo')]) if (el) { el.classList.remove('subiu', 'caiu'); if (c) el.classList.add(c); } };
  pinte(classe); setTimeout(() => { if (voltas[n] === vez) { delete mudou[n]; pinte(); } }, 4000);
}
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
const SONS = { dados: 'dados', detido: 'detido', compra: 'compra', carta: 'carta', troca: 'troca', proposta: 'troca', recusou: 'recusa', falencia: 'falencia', vitoria: 'vitoria', solto: 'vez', leilao: 'martelo', arrematou: 'martelo', emprestimo: 'moeda' };
async function animar(ev) {
  if (ev.t === 'dinheiro' && ev.evs[0].motivo === CASAS[4].nome && !ev.evs[0].para) await cobrarImposto(ev.evs[0]);
  if (ev.t === 'dinheiro') return (modo() === 'mesa' ? ANIMA : CONTROLE).dinheiro(ev.evs);
  if (modo() === 'mesa' || ['vitoria', 'leilao', 'arrematou'].includes(ev.t) || [ev.quem, ev.de, ev.para].includes(eu)) {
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
