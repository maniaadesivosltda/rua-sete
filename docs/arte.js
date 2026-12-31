// Ilustrações do tabuleiro (quadro de 64 x 52). A maioria usa um ícone 3D; as outras são desenhadas aqui em SVG.
const T = '#1a1f42'; const B = '#fff'; const S = '#ffc53d'; const V = '#d93a3a'; const G = '#2f9e5b'; const M = '#7a4a2b'; const A = '#2f7fc4';
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const r = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, cor, w = 2) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const vezes = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const estrela = (x, y, k, f) => p(`M${x} ${y - k}L${x + k * 0.28} ${y - k * 0.28}L${x + k} ${y}L${x + k * 0.28} ${y + k * 0.28}L${x} ${y + k}L${x - k * 0.28} ${y + k * 0.28}L${x - k} ${y}L${x - k * 0.28} ${y - k * 0.28}z`, f);

const ARTE = {
  'Imposto do 9 Dedos': p('M15 3h34v43l-4.25-4-4.25 4-4.25-4-4.25 4-4.25-4-4.25 4-4.25-4-4.25 4z', B) + r(15, 3, 34, 9, V) + l('M21 18h15M21 24h22M21 30h22', '#9aa2cc', 2.4) + c(45, 39, 11, S) + l('M40.5 43.5l9-9', T, 2.6) + c(41.5, 35.5, 2.2, T) + c(48.5, 42.5, 2.2, T),
  'Casa do Ladico': r(0, 46, 64, 6, '#8bd9a3') + r(44, 7, 6, 13, M) + r(12, 24, 40, 23, '#ffe9a3') + p('M6 26L32 5l26 21z', V) + r(27, 31, 10, 16, M, 1) + c(34.5, 39, 1, S) + r(16, 29, 8, 8, A, 1) + r(40, 29, 8, 8, A, 1) + l('M20 29v8M16 33h8M44 29v8M40 33h8', B, 1.2) + c(8, 43, 5, '#bfe58a') + c(56, 43, 5, '#bfe58a'),
};
// Ícones Fluent Emoji 3D, da Microsoft (licença MIT em icones/LICENCA.txt).
const ICONE = {
  'Beco do Varal': 'jeans', 'Beco da Goiaba': 'peach', 'Rua da Gangorra': 'playground-slide', 'Rua do Pipoqueiro': 'popcorn', 'Rua do Sabiá': 'bird',
  'Ladeira do Fuxico': 'hibiscus', 'Ladeira do Bolo': 'birthday-cake', 'Ladeira da Lua': 'crescent-moon', 'Travessa do Caju': 'red-apple', 'Travessa do Forró': 'accordion', 'Travessa da Rede': 'beach-with-umbrella',
  'Largo do Coreto': 'circus-tent', 'Largo do Cordel': 'books', 'Largo da Feira': 'convenience-store', 'Avenida do Sol': 'sun-with-face', 'Avenida do Ipê': 'cherry-blossom', 'Avenida da Brisa': 'kite',
  Leobela: 'shopping-bags', Geraldinho: 'beer-mug', Outback: 'cut-of-meat', 'Iatu Power Shopping': 'department-store',
  Bonde: 'tram-car', Balsa: 'ferry', Jardineira: 'bus', Teleférico: 'aerial-tramway', 'Usina de Luz': 'light-bulb', "Caixa-d'Água": 'potable-water',
  'Taxa do Prédio': 'bank',
  Largada: 'chequered-flag', Detenção: 'locked', 'Praça do Descanso': 'deciduous-tree', 'Vá para a Detenção': 'police-car',
};
const icone = (nome, x, y, k) => `<image href="icones/${nome}.png" x="${x}" y="${y}" width="${k}" height="${k}"/>`;
export const ilustrar = ({ nome, icone: proprio }) => `<svg class="cenario" viewBox="0 0 64 52" aria-hidden="true">${proprio || ICONE[nome] ? icone(proprio ?? ICONE[nome], 6, 0, 52) : ARTE[nome]}</svg>`;

// Um prédio por nível. As bolinhas contam as casas; o hotel ganha estrelas.
const NIVEL = ['house', 'house-with-garden', 'houses', 'office-building', 'hotel'];
export const construcao = (n) => (n ? `<svg viewBox="0 0 48 42" aria-hidden="true">${icone(NIVEL[n - 1], 6, 0, 35)}${n < 5 ? vezes(n, (i) => c(24 + (i - (n - 1) / 2) * 7, 38.6, 2.6, '#14713c')) : vezes(3, (i) => estrela(24 + (i - 1) * 9, 38.4, 3.6, '#e0302d'))}</svg>` : '');

// Centro do tabuleiro: festa de rua no fim da tarde, com o morro, o bondinho e o calçadão.
export function cena() {
  const chao = 540;
  const janela = (x, y, k, acesa) => r(x - 11, y - 3, 22, 31, B, 3) + r(x - 8, y, 16, 25, acesa ? '#ffe28a' : '#3a4482', 2) + p(`M${x - 0.8} ${y}h1.600v25h-1.600z`, B) + p(`M${x - 19} ${y - 1}h7v27h-7zM${x + 12} ${y - 1}h7v27h-7z`, k);
  const predio = ([x, w, h, f, detalhe, porta, tipo]) => {
    const y = chao - h; const m = x + w / 2; const n = Math.floor((w - 6) / 46); const passo = w / n;
    const topo = [`M${x - 4} ${y}h${w * 0.22}v-14h${w * 0.18}v-14h${w * 0.2 + 8}v14h${w * 0.18}v14h${w * 0.22}`, `M${x - 6} ${y + 2}L${m} ${y - 40}L${x + w + 6} ${y + 2}`, `M${x - 4} ${y}q0-14 14-14q${w / 2 - 10}-44 ${w - 20} 0q14 0 14 14`][tipo];
    let j = ''; for (let a = y + 26, q = 0; a < chao - 96; a += 50, q++) j += vezes(n, (i) => janela(x + passo * (i + 0.5), a, detalhe, (i + q + tipo) % 3 !== 0));
    const toldo = vezes(6, (i) => p(`M${m - 30 + i * 10} ${chao - 66}h10v13a5 5 0 0 1-10 0z`, i % 2 ? B : porta));
    return `<path d="${topo}z" fill="${detalhe}"/>${tipo === 1 ? c(m, y - 14, 7, B) : ''}${r(x, y, w, h, f)}${r(x - 4, y, w + 8, 8, B, 2)}${j}${r(m - 15, chao - 50, 30, 50, porta, 3)}${c(m + 9, chao - 24, 2.500, S)}${toldo}`;
  };
  const bandeirolas = (y, q) => l(`M-10 ${y}Q350 ${y + q * 2} 710 ${y}`, B, 2) + vezes(19, (i) => { const t = (i + 0.5) / 19; const x = -10 + 720 * t; const a = y + q * 4 * t * (1 - t); return p(`M${x - 13} ${a}h26v30l-13-10-13 10z`, ['#d93a3a', '#ffc53d', '#2f9e5b', '#5bb4e5', '#e8629c'][i % 5]); });
  const poste = (x) => r(x - 3, chao - 128, 6, 140, T, 2) + c(x, chao - 134, 26, '#ffe28a44') + c(x, chao - 134, 12, '#ffe9a3') + r(x - 9, chao - 122, 18, 5, T, 2);
  const arvore = (x) => r(x - 5, chao - 60, 10, 68, M) + c(x - 18, chao - 72, 24, G) + c(x + 17, chao - 76, 25, '#278a4e') + c(x, chao - 98, 28, '#43b56f');
  const nuvem = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#ffd9d0" opacity=".85"><path d="M0 20a16 16 0 0 1 20-19 24 24 0 0 1 44-2 17 17 0 0 1 26 21z"/></g>`;
  return `<svg viewBox="0 0 700 700"><defs><linearGradient id="tarde" x2="0" y2="1"><stop stop-color="#27409a"/><stop offset=".35" stop-color="#9656a8"/><stop offset=".6" stop-color="#f58274"/><stop offset=".78" stop-color="#ffcf7d"/></linearGradient>
<pattern id="calcada" width="60" height="26" patternUnits="userSpaceOnUse"><path d="M0 0h60v26H0z" fill="#f4f1ea"/><path d="M0 13q15-16 30 0t30 0v9q-15 16-30 0t-30 0z" fill="#2b3057"/></pattern></defs>
<path fill="url(#tarde)" d="M0 0h700v700H0z"/>${c(560, 300, 96, '#ffe28a33')}${c(560, 300, 60, '#ffe9a3')}
${nuvem(60, 232, 1.2)}${nuvem(590, 218, 0.9)}${nuvem(330, 262, 0.8)}
<path d="M30 540q20-230 78-240 62 8 92 150 60-50 130-20 90-70 170-10 110-70 200 30v90z" fill="#6b4596"/><path d="M0 540V430q90-50 180 0t190-10 330 10v110z" fill="#4f3a86"/>
${l('M108 302L372 424', '#2b2366', 2.500)}${r(214, 356, 34, 20, S, 6)}${l('M231 350v8', '#2b2366', 2.500)}
${[[22, 104, 178, '#5bb4e5', '#2477b3', V, 0], [132, 98, 236, '#ff8a5c', '#c9502a', '#23805a', 1], [236, 108, 166, '#7cc47f', '#2f8a4c', '#6c4fc0', 2], [350, 98, 220, '#ffc53d', '#d48f0b', A, 0], [454, 110, 184, '#f07fb0', '#b8407a', '#23805a', 1], [570, 108, 232, '#9b84ea', '#5c42b0', V, 2]].map(predio).join('')}
${arvore(130)}${arvore(456)}${poste(343)}${poste(686)}${poste(12)}
<path d="M0 540h700v44H0z" fill="url(#calcada)"/><path d="M0 584h700v116H0z" fill="#3b4068"/><path d="M0 584h700v6H0z" fill="#8d93b8"/>${l('M10 648h690', S, 6).replace('/>', ' stroke-dasharray="44 34"/>')}
${bandeirolas(14, 30)}</svg>`;
}
