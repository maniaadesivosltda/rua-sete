// Ilustrações do tabuleiro (quadro de 64 x 52). A maioria usa um ícone 3D; as outras são desenhadas aqui em SVG.
const T = '#1a1f42'; const B = '#fff'; const S = '#ffc53d'; const V = '#d93a3a'; const G = '#2f9e5b'; const M = '#7a4a2b'; const A = '#2f7fc4';
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const r = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, cor, w = 2) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const vezes = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const estrela = (x, y, k, f) => p(`M${x} ${y - k}L${x + k * 0.28} ${y - k * 0.28}L${x + k} ${y}L${x + k * 0.28} ${y + k * 0.28}L${x} ${y + k}L${x - k * 0.28} ${y + k * 0.28}L${x - k} ${y}L${x - k * 0.28} ${y - k * 0.28}z`, f);

const ARTE = {
  'Quartinho do Nizete': r(6, 6, 52, 44, '#7d4bb5', 4) + r(6, 42, 52, 8, '#5b3488') + r(13, 11, 15, 14, '#172a55', 2) + c(22, 17, 3.6, '#ffe9a3') + l('M20.5 11v14', B, 1.4) + p('M37 10l11 6-11 6-11-6z', S) + l('M37 4v6', T, 1.6) + c(37, 19, 3, '#fff3b8') + r(11, 27, 5, 21, M, 1.5) + r(14, 34, 40, 9, V, 3) + r(16, 29, 13, 8, B, 3) + r(50, 32, 5, 16, M, 1.5) + r(14, 41, 38, 4, '#a82525'),
  Brilhante: p('M18 8h28l12 14-26 28L6 22z', '#59c8f2') + p('M18 8l-12 14h15zM46 8l12 14H43z', '#a7e6ff') + p('M18 8h28l-3 14H21z', '#d8f5ff') + p('M21 22h22L32 50z', '#2f9fd6') + p('M6 22h15l11 28z', '#7ad6f7') + l('M18 8h28l12 14-26 28L6 22zM6 22h52M21 22l11 28 11-28M18 8l3 14M46 8l-3 14', '#14507a', 1.3) + estrela(54, 7, 6, B) + estrela(9, 40, 4.5, B),
  'Imposto do 9 Dedos': p('M15 3h34v43l-4.25-4-4.25 4-4.25-4-4.25 4-4.25-4-4.25 4-4.25-4-4.25 4z', B) + r(15, 3, 34, 9, V) + l('M21 18h15M21 24h22M21 30h22', '#9aa2cc', 2.4) + c(45, 39, 11, S) + l('M40.5 43.5l9-9', T, 2.6) + c(41.5, 35.5, 2.2, T) + c(48.5, 42.5, 2.2, T),
  'Casa do Ladico': r(0, 46, 64, 6, '#8bd9a3') + r(44, 7, 6, 13, M) + r(12, 24, 40, 23, '#ffe9a3') + p('M6 26L32 5l26 21z', V) + r(27, 31, 10, 16, M, 1) + c(34.5, 39, 1, S) + r(16, 29, 8, 8, A, 1) + r(40, 29, 8, 8, A, 1) + l('M20 29v8M16 33h8M44 29v8M40 33h8', B, 1.2) + c(8, 43, 5, '#bfe58a') + c(56, 43, 5, '#bfe58a'),
};
// Ícones Fluent Emoji 3D, da Microsoft (licença MIT em icones/LICENCA.txt).
const ICONE = {
  'Beco da Goiaba': 'peach', 'Rua da Gangorra': 'playground-slide', 'Rua do Pipoqueiro': 'popcorn', 'Rua do Sabiá': 'bird',
  'Ladeira do Fuxico': 'hibiscus', 'Ladeira do Bolo': 'birthday-cake', 'Ladeira da Lua': 'crescent-moon', 'Travessa do Caju': 'red-apple', 'Travessa do Forró': 'accordion', 'Travessa da Rede': 'beach-with-umbrella',
  'Largo do Coreto': 'circus-tent', 'Largo do Cordel': 'books', 'Largo da Feira': 'convenience-store', 'Avenida do Sol': 'sun-with-face', 'Avenida do Ipê': 'cherry-blossom',
  Leobela: 'shopping-bags', Geraldinho: 'beer-mug', Outback: 'cut-of-meat', 'Iatu Power Shopping': 'department-store',
  Bonde: 'tram-car', Balsa: 'ferry', Jardineira: 'bus', Teleférico: 'aerial-tramway', 'Usina de Luz': 'light-bulb', "Caixa-d'Água": 'potable-water',
  'Restituição do Imposto': 'bank',
  Largada: 'chequered-flag', Detenção: 'locked', 'Praça do Descanso': 'deciduous-tree', 'Vá para a Detenção': 'police-car',
};
const icone = (nome, x, y, k) => `<image href="icones/${nome}.png" x="${x}" y="${y}" width="${k}" height="${k}"/>`;
export const ilustrar = ({ nome, icone: proprio }) => `<svg class="cenario" viewBox="0 0 64 52" aria-hidden="true">${proprio || ICONE[nome] ? icone(proprio ?? ICONE[nome], 6, 0, 52) : ARTE[nome]}</svg>`;

// Cada cor tem também um símbolo, para reconhecer o grupo sem depender da cor.
const FORMA = {
  telha: '<circle cx="12" cy="12" r="8.5"/>', ceu: '<path d="M12 2.8l9.6 17H2.4z"/>', rosa: '<path d="M12 21C4 15 2.5 11.5 2.5 8.4 2.5 2.9 9.4 1.6 12 6.6c2.6-5 9.5-3.7 9.5 1.8 0 3.1-1.5 6.6-9.5 12.6z"/>',
  laranja: '<rect x="4" y="4" width="16" height="16" rx="1.5"/>', vermelho: '<path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/>', amarelo: '<path d="M7 3h10l5 9-5 9H7l-5-9z"/>',
  verde: '<path d="M12 1.5L21.5 12 12 22.5 2.5 12z"/>', roxo: '<path d="M2.5 6.5l5 4.2L12 3l4.5 7.7 5-4.2-2 13.5h-15z"/>', companhia: '<path d="M13.8 1.5L4 13.6h6.2L8.6 22.5 20 9.6h-7z"/>',
};
export const simbolo = ({ grupo, taxa }) => (grupo || taxa ? `<svg class="simbolo" viewBox="0 0 24 24" aria-hidden="true">${FORMA[grupo ?? 'companhia']}</svg>` : '');
// Nível da construção: quatro casinhas que vão acendendo, ou o hotel.
export const nivel = (n) => (n === 5 ? '<span class="nivel hotel">Hotel</span>' : `<span class="nivel" role="img" aria-label="Nível ${n} de 4">${vezes(4, (i) => `<i class="${i < n ? 'tem' : ''}"></i>`)}</span>`);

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
