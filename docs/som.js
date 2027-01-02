// Efeitos e música feitos na hora com a Web Audio API: não há arquivo de som.
let ctx = null, geral, canalMusica, canalEfeitos, ruido, relogio = null, passo = 0, quando = 0;
const ler = (k, padrao) => localStorage.getItem(k) ?? padrao;
export const gosto = { efeitos: ler('som-efeitos', '1') === '1', musica: ler('som-musica', null), volume: Number(ler('som-volume', '70')) };
let querMusica = () => false;

/* ---------- peças ---------- */
const hz = (nota) => 440 * 2 ** ((nota - 69) / 12);
function envelope(destino, t, pico, sobe, cai) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pico, t + sobe); g.gain.exponentialRampToValueAtTime(0.0001, t + sobe + cai); g.connect(destino); return g;
}
function tom(t, f, { dura = 0.2, pico = 0.2, tipo = 'sine', sobe = 0.004, para = f, destino = canalEfeitos } = {}) {
  const o = ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (para !== f) o.frequency.exponentialRampToValueAtTime(para, t + dura);
  o.connect(envelope(destino, t, pico, sobe, dura)); o.start(t); o.stop(t + sobe + dura + 0.05);
}
function chiado(t, { dura = 0.1, pico = 0.2, f = 2000, para = f, q = 1, tipo = 'bandpass', sobe = 0.002, destino = canalEfeitos } = {}) {
  const s = ctx.createBufferSource(); s.buffer = ruido; const filtro = ctx.createBiquadFilter(); filtro.type = tipo; filtro.Q.value = q;
  filtro.frequency.setValueAtTime(f, t); if (para !== f) filtro.frequency.exponentialRampToValueAtTime(para, t + dura);
  s.connect(filtro).connect(envelope(destino, t, pico, sobe, dura)); s.start(t, Math.random()); s.stop(t + sobe + dura + 0.05);
}
const madeira = (t, f, pico = 0.3) => { tom(t, f, { dura: 0.07, pico, tipo: 'triangle', para: f * 0.7 }); chiado(t, { dura: 0.025, pico: pico * 0.5, f: f * 3 }); };
const sino = (t, nota, pico = 0.14, dura = 0.6) => { tom(t, hz(nota), { dura, pico }); tom(t, hz(nota) * 2.76, { dura: dura * 0.4, pico: pico * 0.35 }); };

const EFEITOS = {
  clique: (t) => madeira(t, 620, 0.1),
  dados: (t) => { for (let i = 0; i < 11; i++) madeira(t + i * 0.062 + Math.random() * 0.03, 700 + Math.random() * 700, 0.13 + Math.random() * 0.1); madeira(t + 0.8, 330, 0.36); madeira(t + 0.93, 290, 0.3); },
  passo: (t, n = 0) => madeira(t, 420 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12), 0.2),
  // Quanto maior o valor, mais moedas caem antes do "tchim" da caixa.
  moeda: (t, valor = 0) => { const n = Math.min(9, 3 + Math.round(valor / 60)); for (let i = 0; i < n; i++) sino(t + 0.1 + i * 0.065 + Math.random() * 0.02, 86 + (i * 5) % 12, 0.07, 0.22); const f = t + 0.18 + n * 0.065; chiado(f, { dura: 0.06, pico: 0.2, f: 2600 }); sino(f + 0.05, 88, 0.14, 0.35); sino(f + 0.13, 95, 0.17, 0.9); },
  pagar: (t, valor = 0) => { const n = Math.min(7, 2 + Math.round(valor / 80)); for (let i = 0; i < n; i++) chiado(t + i * 0.085, { dura: 0.07, pico: 0.2, f: 4200, para: 1500, sobe: 0.012 }); const f = t + n * 0.085; [79, 74, 67].forEach((k, i) => tom(f + i * 0.11, hz(k), { dura: i === 2 ? 0.5 : 0.16, pico: 0.15, tipo: 'triangle', sobe: 0.008 })); },
  compra: (t) => { chiado(t, { dura: 0.07, pico: 0.25, f: 1800 }); madeira(t + 0.07, 240, 0.3); [84, 88, 91, 96].forEach((n, i) => sino(t + 0.15 + i * 0.045, n, 0.1, 0.8)); },
  carta: (t) => { chiado(t, { dura: 0.3, pico: 0.2, f: 700, para: 4200, sobe: 0.09, q: 0.8 }); sino(t + 0.3, 79, 0.08); sino(t + 0.42, 84, 0.09); },
  sorte: (t) => { [76, 79, 84, 88, 91].forEach((n, i) => sino(t + i * 0.07, n, 0.13, 0.9)); chiado(t + 0.3, { dura: 0.7, pico: 0.07, f: 7000, tipo: 'highpass' }); },
  azar: (t) => { [58, 57, 56].forEach((n, i) => tom(t + i * 0.2, hz(n), { dura: i === 2 ? 0.7 : 0.17, pico: 0.15, tipo: 'sawtooth', sobe: 0.02, para: hz(n) * (i === 2 ? 0.92 : 1) })); chiado(t, { dura: 0.25, pico: 0.25, f: 300, q: 2 }); },
  obra: (t) => { for (let i = 0; i < 3; i++) { madeira(t + i * 0.15, 520, 0.34); tom(t + i * 0.15, 2300, { dura: 0.07, pico: 0.05, tipo: 'square' }); } },
  hotel: (t) => { EFEITOS.obra(t); [72, 76, 79, 84].forEach((n, i) => sino(t + 0.5 + i * 0.09, n, 0.14, 0.9)); },
  detido: (t) => { chiado(t, { dura: 0.35, pico: 0.3, f: 420, q: 2 }); tom(t, 150, { dura: 0.5, pico: 0.3, tipo: 'sawtooth', para: 62 }); tom(t + 0.32, 1250, { dura: 0.35, pico: 0.07, tipo: 'square', para: 1100 }); },
  troca: (t) => { [[72, 76], [79, 84]].forEach((par, i) => par.forEach((n) => sino(t + i * 0.16, n, 0.1, 0.6))); },
  martelo: (t) => { for (const x of [0, 0.24, 0.48]) { madeira(t + x, 300, 0.42); madeira(t + x + 0.02, 150, 0.3); } },
  recusa: (t) => { [67, 62].forEach((n, i) => tom(t + i * 0.16, hz(n), { dura: i ? 0.4 : 0.14, pico: 0.13, tipo: 'triangle', para: hz(n) * (i ? 0.9 : 1) })); },
  emote: (t) => { tom(t, 420, { dura: 0.12, pico: 0.16, para: 980 }); sino(t + 0.1, 88, 0.07, 0.3); },
  vez: (t) => { sino(t, 76, 0.15, 0.5); sino(t + 0.13, 83, 0.17, 0.9); },
  falencia: (t) => [62, 61, 60, 55].forEach((n, i) => tom(t + i * 0.27, hz(n), { dura: i === 3 ? 0.9 : 0.25, pico: 0.17, tipo: 'sawtooth', sobe: 0.03, para: hz(n) * (i === 3 ? 0.9 : 1) })),
  vitoria: (t) => { [72, 72, 72, 76, 79, 76, 79, 84].forEach((n, i) => { const x = t + [0, 0.13, 0.26, 0.39, 0.6, 0.8, 0.94, 1.1][i]; for (const [k, p] of [[0, 0.13], [-12, 0.08], [4, 0.05]]) tom(x, hz(n + k), { dura: i === 7 ? 1.4 : 0.2, pico: p, tipo: 'triangle', sobe: 0.01 }); }); chiado(t + 1.1, { dura: 1.2, pico: 0.12, f: 7000, tipo: 'highpass' }); },
};
export function efeito(nome, extra, atraso = 0) {
  if (!ctx || ctx.state !== 'running' || !gosto.efeitos || document.hidden) return;
  EFEITOS[nome]?.(ctx.currentTime + 0.01 + atraso, extra);
}

/* ---------- música: bossa em 16 compassos ---------- */
const COLCHEIA = 60 / 118 / 2 * 1.08;
// [baixo, quinta, vozes do violão]
const ACORDES = [
  [38, 45, [60, 65, 69, 76]], [43, 38, [59, 65, 69, 76]], [36, 43, [59, 64, 67, 74]], [45, 40, [61, 64, 67, 70]],
  [38, 45, [60, 65, 69, 74]], [43, 38, [59, 65, 69, 74]], [40, 47, [59, 62, 67, 74]], [45, 40, [61, 64, 67, 73]],
  [41, 36, [60, 64, 69, 76]], [41, 36, [60, 62, 68, 74]], [40, 47, [59, 62, 67, 74]], [45, 40, [61, 64, 67, 70]],
  [38, 45, [60, 65, 69, 76]], [43, 38, [59, 65, 68, 74]], [36, 43, [59, 64, 69, 74]], [45, 40, [61, 64, 67, 70]],
];
const VIOLAO = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];
const ARO = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];
// Melodia própria: colcheia do ciclo -> [nota, duração em colcheias]
const MELODIA = { 2: [76, 2], 4: [77, 1], 5: [76, 3], 9: [74, 2], 11: [72, 1], 12: [71, 4], 18: [67, 1], 19: [71, 1], 20: [74, 4], 26: [73, 2], 28: [70, 3], 34: [69, 2], 36: [72, 1], 37: [77, 3], 41: [76, 2], 43: [74, 5], 50: [74, 1], 51: [71, 1], 52: [67, 4], 58: [69, 2], 60: [73, 3], 65: [76, 3], 69: [72, 3], 74: [74, 2], 76: [72, 1], 77: [68, 3], 82: [67, 2], 84: [71, 1], 85: [74, 3], 90: [73, 2], 92: [76, 3], 98: [77, 2], 100: [76, 1], 101: [74, 3], 106: [72, 1], 107: [71, 1], 108: [68, 3], 113: [67, 7] };
const cordas = {};
// Corda dedilhada (Karplus-Strong), guardada por nota
function corda(nota) {
  if (cordas[nota]) return cordas[nota];
  const sr = ctx.sampleRate; const n = Math.round(sr * 1.4); const b = ctx.createBuffer(1, n, sr); const d = b.getChannelData(0); const p = Math.round(sr / hz(nota));
  let ant = 0; for (let i = 0; i < p; i++) { ant = ant * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = ant; }
  for (let i = p; i < n; i++) d[i] = (d[i - p] + d[Math.max(0, i - p - 1)]) * 0.4975;
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (sr * 0.2));
  return (cordas[nota] = b);
}
function dedilhar(t, nota, pico) { const s = ctx.createBufferSource(); s.buffer = corda(nota); const g = ctx.createGain(); g.gain.value = pico; s.connect(g).connect(canalMusica); s.start(t); }
function flauta(t, nota, dura) {
  const o = ctx.createOscillator(); const v = ctx.createOscillator(); const vg = ctx.createGain(); const g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = hz(nota); v.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(nota) * 0.006, t + 0.35); v.connect(vg).connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.05); g.gain.setValueAtTime(0.085, t + dura * 0.75); g.gain.linearRampToValueAtTime(0, t + dura + 0.08);
  o.connect(g).connect(canalMusica); o.start(t); v.start(t); o.stop(t + dura + 0.1); v.stop(t + dura + 0.1);
}
function colcheia(n, t) {
  const compasso = Math.floor(n / 8) % 16; const k = n % 8; const volta = Math.floor(n / 128); const [baixo, quinta, vozes] = ACORDES[compasso];
  const m = { destino: canalMusica };
  if (k === 0 || k === 4) tom(t, hz(k ? quinta : baixo), { dura: 0.5, pico: 0.3, tipo: 'triangle', sobe: 0.012, ...m });
  if (k === 3 || k === 7) tom(t, hz(k === 3 ? quinta : baixo), { dura: 0.18, pico: 0.15, tipo: 'triangle', sobe: 0.012, ...m });
  if (VIOLAO[n % 16]) vozes.forEach((v, i) => dedilhar(t + i * 0.007, v, 0.3));
  chiado(t, { dura: 0.05, pico: k % 2 ? 0.035 : 0.055, f: 6500, tipo: 'highpass', sobe: 0.012, ...m });
  if (volta % 2 === 0 || compasso > 7) if (ARO[n % 16]) tom(t, 1700, { dura: 0.03, pico: 0.05, tipo: 'triangle', para: 1200, ...m });
  // A melodia descansa na terceira volta, para não cansar.
  const nota = volta % 3 !== 2 && MELODIA[n % 128]; if (nota) flauta(t, nota[0], nota[1] * COLCHEIA);
}
function agendar() { while (quando < ctx.currentTime + 0.45) { if (quando > ctx.currentTime - 0.05) colcheia(passo, quando + (passo % 2 ? 0.012 : 0)); passo++; quando += COLCHEIA; } }

/* ---------- controle ---------- */
const nivel = (g, v) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.08);
export const musicaLigada = () => (gosto.musica === null ? querMusica() : gosto.musica === '1');
export function acertar() {
  if (!ctx) return;
  nivel(geral, (gosto.volume / 100) ** 1.5 * 1.3);
  const toca = musicaLigada() && !document.hidden; nivel(canalMusica, toca ? 0.5 : 0);
  if (toca && !relogio) { quando = ctx.currentTime + 0.1; relogio = setInterval(agendar, 120); }
  if (!toca && relogio) { clearInterval(relogio); relogio = null; }
}
export function mudar(qual, valor) {
  if (qual === 'volume') gosto.volume = Number(valor); if (qual === 'efeitos') gosto.efeitos = valor; if (qual === 'musica') gosto.musica = valor ? '1' : '0';
  localStorage.setItem(`som-${qual}`, qual === 'volume' ? valor : valor ? '1' : '0'); acertar();
}
// O navegador só libera o som depois do primeiro toque na página.
function acordar() {
  if (!ctx) {
    ctx = new AudioContext(); const teto = ctx.createDynamicsCompressor(); geral = ctx.createGain(); geral.gain.value = 0; geral.connect(teto).connect(ctx.destination);
    canalMusica = ctx.createGain(); canalMusica.gain.value = 0; canalMusica.connect(geral); canalEfeitos = ctx.createGain(); canalEfeitos.connect(geral);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    acertar();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function prepararSom(padraoMusica) {
  querMusica = padraoMusica;
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, acordar, true);
  document.addEventListener('visibilitychange', acertar);
}
