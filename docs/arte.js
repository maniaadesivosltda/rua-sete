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
  'Restituição do Imposto': 'bank',
  Largada: 'chequered-flag', Detenção: 'locked', 'Praça do Descanso': 'deciduous-tree', 'Vá para a Detenção': 'police-car',
};
const icone = (nome, x, y, k) => `<image href="icones/${nome}.png" x="${x}" y="${y}" width="${k}" height="${k}"/>`;
export const ilustrar = ({ nome, icone: proprio }) => `<svg class="cenario" viewBox="0 0 64 52" aria-hidden="true">${proprio || ICONE[nome] ? icone(proprio ?? ICONE[nome], 6, 0, 52) : ARTE[nome]}</svg>`;

// Um prédio por nível. As bolinhas contam as casas; o hotel ganha estrelas.
const NIVEL = ['obra-um', 'obra-dois', 'casa-carol', 'obra-quatro', 'obra-hotel'];
export const construcao = (n) => (n ? `<svg viewBox="0 0 48 42" aria-hidden="true"><image href="cenas/${NIVEL[n - 1]}.webp" width="48" height="34"/>${n < 5 ? vezes(n, (i) => c(24 + (i - (n - 1) / 2) * 7, 38.4, 2.7, '#14713c')) : vezes(3, (i) => estrela(24 + (i - 1) * 9, 38.4, 3.6, '#e0302d'))}</svg>` : '');

// Centro do tabuleiro: a rua à noite, com bandeirolas de festa.
export function cena() {
  const cores = ['#e2503f', '#ffc233', '#1f9d78', '#3d9be0', '#e2456f'];
  const arco = (x0, x1, n, desvio) => { const y = (q) => 6 + 4 * 15 * q * (1 - q); const w = x1 - x0;
    return l(`M${x0} 6Q${x0 + w / 2} 36 ${x1} 6`, '#fff3df', 1.6) + vezes(n, (i) => { const q = (i + 0.5) / n; const x = x0 + w * q; return p(`M${x - 11} ${y(q)}h22v21l-11-7-11 7z`, cores[(i + desvio) % 5]); }); };
  return `<img src="cenas/rua.webp" alt=""><svg viewBox="0 0 700 80">${arco(-6, 350, 9, 0)}${arco(350, 706, 9, 4)}</svg>`;
}
