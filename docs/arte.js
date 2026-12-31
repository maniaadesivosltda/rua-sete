// Ilustrações originais do tabuleiro, desenhadas em SVG. Cada casa tem a sua (quadro de 64 x 52).
const T = '#1a1f42'; const B = '#fff'; const S = '#ffc53d'; const V = '#d93a3a'; const G = '#2f9e5b'; const M = '#7a4a2b'; const A = '#2f7fc4';
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const r = (x, y, w, h, f, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, cor, w = 2) => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const e = (x, y, rx, ry, f, giro = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" transform="rotate(${giro} ${x} ${y})"/>`;
const vezes = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const estrela = (x, y, k, f) => p(`M${x} ${y - k}L${x + k * 0.28} ${y - k * 0.28}L${x + k} ${y}L${x + k * 0.28} ${y + k * 0.28}L${x} ${y + k}L${x - k * 0.28} ${y + k * 0.28}L${x - k} ${y}L${x - k * 0.28} ${y - k * 0.28}z`, f);
const flor = (x, y, k, f, m) => vezes(8, (i) => c(x + Math.cos(i * 0.785) * k * 0.62, y + Math.sin(i * 0.785) * k * 0.62, k * 0.42, f)) + c(x, y, k * 0.62, f) + c(x, y, k * 0.3, m);
const palmeira = (x, y, h) => l(`M${x} ${y}q3-${h / 2} 0-${h}`, M, 3) + vezes(5, (i) => l(`M${x} ${y - h}q${[-9, -7, 1, 7, 9][i]} ${[-2, -9, -10, -9, -2][i]} ${[-13, -11, 3, 11, 13][i]} ${[7, -2, -11, -2, 7][i]}`, G, 3.2));
const roda = (x, y, k) => c(x, y, k, T) + c(x, y, k * 0.45, '#c9cde6');

const ARTE = {
  'Beco do Varal': l('M0 9q32 10 64 0', B, 1.6) + p('M8 13l6-2q4 4 8 0l6 2-3 8-3-1v17H14V20l-3 1z', B) + p('M33 13h13l2 21h-6l-2-11-2 11h-6z', A) + p('M51 12h8v14q0 5 4 6v4q-12 1-12-9z', S) + p('M51 12h8v4h-8z', V),
  'Beco da Goiaba': c(23, 24, 14, '#7fb83e') + l('M23 11q1-6 5-7', M, 2.5) + p('M25 9q8-8 15-3-6 7-15 3z', G) + c(41, 32, 15, '#7fb83e') + c(41, 32, 12.5, '#ff7d95') + c(41, 32, 6.5, '#ffc2cc') + vezes(7, (i) => c(41 + Math.cos(i * 0.9) * 5, 32 + Math.sin(i * 0.9) * 5, 1.1, M)),
  'Rua da Gangorra': r(0, 45, 64, 7, G) + p('M32 27l9 18H23z', T) + l('M8 38L56 20', S, 4.5) + c(12, 24, 5, M) + p('M7 35q0-7 5-7t5 5z', V) + c(51, 7, 5, '#e0a075') + p('M45 23q0-11 6-11t6 7z', B),
  'Rua do Pipoqueiro': vezes(9, (i) => c(20 + (i % 5) * 6, 14 - (i > 4 ? 6 : 0) + (i % 2) * 2 + (i > 4 ? 0 : 1), 5, i % 3 ? B : '#ffe9a3')) + p('M14 17h36l-4 25H18z', B) + vezes(3, (i) => p(`M${17 + i * 12} 17h6l${1.6 - i * 1.6} 25h-5z`, V)) + r(12, 15, 40, 4, S, 2) + roda(22, 45, 5) + roda(42, 45, 5),
  'Rua do Sabiá': l('M2 43q28-6 60 1', M, 4) + p('M50 38q9-3 8-10-8-1-10 5z', G) + p('M14 22q2-13 14-13 9 0 13 9l17 9-19 5q-7 9-17 5-9-4-8-15z', '#8a5a3b') + p('M17 27q10 3 17 10-9 2-14-4-3-3-3-6z', '#ff9a3c') + p('M15 18l-10 3 10 3z', S) + c(21, 17, 1.8, T) + l('M27 37v4M32 36v4', T, 1.6),
  'Ladeira do Fuxico': flor(19, 19, 14, V, S) + flor(45, 17, 12, A, B) + flor(34, 38, 13, S, G),
  'Ladeira do Bolo': r(10, 43, 44, 4, B, 2) + r(14, 26, 36, 17, '#b8734a', 3) + p('M14 34h36v3H14z', '#ffe9a3') + p('M12 26q0-6 6-6h28q6 0 6 6 0 5-4 5t-4-4q0 7-5 7t-5-7q0 5-4 5t-4-5q0 7-5 7t-5-7q0 4-2 4-2 0-2-5z', B) + c(32, 14, 5, V) + l('M32 10q1-5 6-6', G, 2),
  'Ladeira da Lua': c(32, 27, 21, '#3a2b6b') + p('M38 10a18 18 0 1 0 9 27A15 15 0 0 1 38 10z', '#ffe08a') + estrela(45, 22, 5, B) + estrela(12, 8, 5, B) + estrela(56, 42, 4, B),
  'Travessa do Caju': p('M22 17q10-9 20 0 5 9 1 18-4 6-11 6t-11-6q-4-9 1-18z', V) + p('M24 18q3-3 6-3-5 8-3 21-7-7-3-18z', '#ff8a5c') + p('M27 40q-3 10 6 9 9-1 7-9-3 3-6 1-4-2-7-1z', '#6b5a48') + p('M32 14q4-12 17-9-4 11-17 9z', G) + l('M32 14V9', M, 2.5),
  'Travessa do Forró': r(5, 11, 14, 30, V, 4) + r(45, 11, 14, 30, V, 4) + vezes(6, (i) => p(`M${19 + i * 4.4} ${i % 2 ? 14 : 11}h4.400v${i % 2 ? 24 : 30}h-4.400z`, i % 2 ? T : B)) + vezes(4, (i) => r(48, 15 + i * 6, 8, 4, B, 1) + c(10 + (i % 2) * 5, 17 + i * 6, 1.8, S)),
  'Travessa da Rede': r(0, 45, 64, 7, '#ffe9a3') + palmeira(9, 47, 31) + palmeira(55, 47, 31) + p('M10 24q22 27 44 0-3 23-22 23T10 24z', B) + l('M15 32q17 16 34 0', V, 2.5) + l('M18 37q14 11 28 0', A, 2.5),
  'Largo do Coreto': r(0, 46, 64, 6, G) + p('M32 3l24 15H8z', B) + r(8, 18, 48, 4, S) + vezes(4, (i) => r(12 + i * 12.4, 22, 3, 18, B)) + l('M12 34h40', B, 2) + r(7, 39, 50, 7, '#ffe9a3', 1) + c(32, 3, 2.5, S),
  'Largo do Cordel': l('M0 8q32 8 64 0', '#ffe9a3', 2) + [[4, S], [24, B], [44, '#8fd0f2']].map(([x, f], i) => r(x, 12, 16, 26, f) + r(x + 6, 8 + (i === 1 ? 2 : 0), 4, 7, M) + l(`M${x + 3} 34h10`, T, 1.6)).join('') + c(12, 23, 5, T) + p('M27 29l5-10 5 10z', T) + p('M46 28q6-14 12 0z', T),
  'Largo da Feira': r(8, 18, 3, 30, B) + r(53, 18, 3, 30, B) + vezes(6, (i) => p(`M${5 + i * 9} 6h9v12a4.500 4.500 0 0 1-9 0z`, i % 2 ? B : S)) + r(6, 36, 52, 12, M, 1) + vezes(4, (i) => c(12 + i * 4, 33, 4, '#ff9a3c') + c(36 + i * 5, 33, 4, i % 2 ? '#7fb83e' : '#2f9e5b')) + l('M6 42h52', '#a8703f', 1.5),
  'Avenida do Sol': vezes(12, (i) => l(`M${32 + Math.cos(i * 0.524) * 20} ${27 + Math.sin(i * 0.524) * 20}L${32 + Math.cos(i * 0.524) * 25} ${27 + Math.sin(i * 0.524) * 25}`, '#f2762e', 4)) + c(32, 27, 16, '#f2762e') + p('M17 21h30q0 9-7 9t-8-6q-1 6-8 6t-7-9z', T) + l('M25 35q7 6 14 0', T, 2.4),
  'Avenida do Ipê': r(0, 46, 64, 6, G) + l('M32 47V28M32 36l-9-9M32 34l9-9', M, 4) + [[18, 21, 9], [30, 13, 11], [45, 19, 10], [34, 24, 9], [24, 26, 7]].map(([x, y, k]) => c(x, y, k, '#c44fa0')).join('') + [[15, 18], [27, 10], [40, 15], [48, 22], [32, 22]].map(([x, y]) => c(x, y, 2.4, '#ffb3e2')).join('') + e(18, 46, 3, 1.4, '#c44fa0') + e(44, 47, 3, 1.4, '#c44fa0'),
  'Avenida da Brisa': p('M36 3l15 15-19 15-9-19z', V) + p('M36 3l-4 30-9-19z', A) + p('M36 3l15 15-17-2z', B) + l('M32 33q-9 3-4 8t-7 8', T, 2) + p('M24 39l8 1-7 5z', S) + l('M2 13h13M5 21h8M44 40h16M48 32h11', B, 3),
  'Casa do Ladico': r(0, 46, 64, 6, '#8bd9a3') + r(44, 7, 6, 13, M) + r(12, 24, 40, 23, '#ffe9a3') + p('M6 26L32 5l26 21z', V) + r(27, 31, 10, 16, M, 1) + c(34.5, 39, 1, S) + r(16, 29, 8, 8, A, 1) + r(40, 29, 8, 8, A, 1) + l('M20 29v8M16 33h8M44 29v8M40 33h8', B, 1.2) + c(8, 43, 5, '#bfe58a') + c(56, 43, 5, '#bfe58a'),
  Leobela: r(0, 46, 64, 6, '#8bd9a3') + r(8, 8, 48, 39, '#f7b6d2', 2) + r(12, 11, 40, 7, B, 2) + estrela(32, 14.5, 3, V) + vezes(6, (i) => p(`M${6 + i * 8.7} 20h8.7v7a4.35 4.35 0 0 1-8.7 0z`, i % 2 ? B : '#e8629c')) + r(12, 33, 15, 14, '#dff3ff', 1) + r(37, 33, 15, 14, '#dff3ff', 1) + r(28, 32, 8, 15, T, 1) + flor(19.5, 41, 4.5, V, S) + flor(44.5, 41, 4.5, A, B),
  Geraldinho: r(0, 46, 64, 6, '#8bd9a3') + r(8, 10, 48, 37, S, 2) + r(8, 10, 48, 9, T, 2) + vezes(5, (i) => c(14 + i * 9, 14.5, 1.8, '#ffe28a')) + r(8, 36, 48, 11, M) + r(5, 33, 54, 4, '#a8703f', 1) + c(32, 24, 4.5, '#e0a075') + p('M25 33q0-6 7-6t7 6z', B) + p('M27.5 22q0-5 4.5-5t4.5 5z', V) + r(12, 25, 5, 8, '#ffb13b', 1) + r(12, 23, 5, 3, B, 1) + r(47, 25, 5, 8, '#ffb13b', 1) + r(47, 23, 5, 3, B, 1),
  Outback: r(0, 44, 64, 8, M) + e(32, 40, 27, 7, B) + e(32, 39, 21, 4.5, '#d5daf0') + p('M14 29q0-13 14-15 9-1 13 4 9 1 10 9 0 10-13 11-24 2-24-9z', '#8a3f2a') + p('M18 28q0-9 11-11 7 0 10 4 8 1 8 6 0 7-10 8-19 1-19-7z', '#b5573a') + l('M24 32l7-12M31 33l7-11M38 33l5-7', '#5c2618', 2.2) + e(47, 24, 4, 2.6, B, 25) + l('M22 10q-3-3 0-6M32 9q-3-3 0-6M42 11q-3-3 0-6', B, 2),
  'Iatu Power Shopping': r(0, 0, 64, 52, '#ffc58a') + r(0, 46, 64, 6, T) + r(3, 20, 58, 27, B, 1) + r(20, 9, 24, 38, A, 2) + p('M34 12l-9 11h6l-2 8 10-12h-6z', S) + vezes(2, (i) => r(6 + i * 41, 24, 11, 8, '#8fd0f2', 1) + r(6 + i * 41, 35, 11, 12, i ? '#e8629c' : '#2f9e5b', 1)) + r(24, 35, 16, 12, '#dff3ff') + l('M32 35v12', A, 1.6) + r(3, 18, 58, 3, V, 1),
  Bonde: l('M0 5h64M32 5v6', T, 1.6) + r(7, 11, 50, 6, V, 3) + r(9, 17, 46, 23, S, 2) + vezes(4, (i) => r(12 + i * 10.500, 20, 8, 10, '#dff3ff', 1)) + r(9, 33, 46, 3, V) + roda(20, 42, 4.500) + roda(44, 42, 4.500) + l('M0 48h64', T, 2),
  Balsa: r(0, 36, 64, 16, A) + p('M6 29h52l-7 13H13z', V) + p('M6 29h52l-1.500 3h-49z', B) + r(18, 17, 26, 12, B, 1) + vezes(3, (i) => c(24 + i * 7, 23, 2.2, A)) + r(26, 7, 8, 10, S) + r(26, 7, 8, 3, T) + l('M2 45q5-4 10 0t10 0 10 0 10 0 10 0 10 0', B, 2),
  Jardineira: p('M6 13q0-3 3-3h36q4 0 5 4l3 12q5 0 5 5v10H6z', '#23a094') + vezes(3, (i) => r(10 + i * 11.500, 15, 9, 10, '#dff3ff', 1)) + r(6, 29, 52, 3, S) + r(11, 5, 14, 5, M, 1) + r(27, 6, 11, 4, V, 1) + roda(18, 42, 5.500) + roda(47, 42, 5.500) + c(56, 34, 2, S),
  Teleférico: p('M0 52l16-22 13 14 14-20 21 28z', G) + l('M0 9l64-7', T, 2) + l('M32 6v10', T, 2.500) + r(16, 16, 32, 21, V, 6) + r(20, 20, 10.500, 9, '#dff3ff', 2) + r(33.500, 20, 10.500, 9, '#dff3ff', 2) + r(16, 31, 32, 3, B),
  'Usina de Luz': vezes(7, (i) => l(`M${32 + Math.cos(2.6 + i * 0.68) * 21} ${22 + Math.sin(2.6 + i * 0.68) * 19}L${32 + Math.cos(2.6 + i * 0.68) * 26} ${22 + Math.sin(2.6 + i * 0.68) * 23}`, '#f2a516', 3)) + p('M24 36q0-5-4-9a15 15 0 1 1 24 0q-4 4-4 9z', S) + p('M34 11l-9 13h6l-2 9 10-13h-6z', B) + r(25, 37, 14, 4, T, 1) + r(26, 42, 12, 4, T, 2),
  "Caixa-d'Água": l('M20 30l-5 18M44 30l5 18M20 38h24M32 30v18', T, 2.500) + r(14, 11, 36, 20, A, 3) + p('M12 12L32 2l20 10z', V) + p('M32 14q7 8 7 11a7 7 0 0 1-14 0q0-3 7-11z', '#dff3ff') + l('M8 49h48', G, 4),
  Correio: r(8, 11, 48, 32, B, 3) + p('M8 13l24 18 24-18v-2H8z', '#ffe9a3') + l('M9 13l23 18 23-18', V, 2.500) + vezes(8, (i) => p(`M${10 + i * 6} 39h4l-2 4h-4z`, i % 2 ? A : V)) + c(47, 34, 0, S),
  Fofoca: p('M6 6h30q4 0 4 4v14q0 4-4 4H20l-9 8v-8H6q-4 0-4-4V10q0-4 4-4z', '#e8629c') + p('M30 20h26q5 0 5 4v13q0 4-5 4h-2v7l-9-7H30q-4 0-4-4V24q0-4 4-4z', S) + l('M10 13h20M10 20h11', B, 3) + c(36, 31, 2.5, T) + c(44, 31, 2.5, T) + c(52, 31, 2.5, T),
  'Taxa do Lixo': p('M16 16h32l-4 32H20z', G) + r(13, 10, 38, 6, '#1f7a43', 2) + r(26, 5, 12, 6, '#1f7a43', 2) + l('M25 23l1 18M32 23v18M39 23l-1 18', '#bfe58a', 3) + e(10, 46, 6, 4, S) + p('M50 48l3-8 8 3-2 5z', V),
  'Taxa do Prédio': r(12, 6, 24, 42, A, 1) + r(36, 18, 18, 30, V, 1) + vezes(8, (i) => r(16 + (i % 2) * 10, 11 + Math.floor(i / 2) * 9, 6, 5, i % 3 ? '#ffe9a3' : T)) + vezes(6, (i) => r(39 + (i % 2) * 8, 23 + Math.floor(i / 2) * 8, 4.500, 4.500, i % 2 ? T : '#ffe9a3')) + l('M4 48h56', T, 2.500),
  Largada: vezes(24, (i) => r(14 + (i % 6) * 6, 6 + Math.floor(i / 6) * 6, 6, 6, (i + Math.floor(i / 6)) % 2 ? B : T)) + l('M13 4v45', M, 4) + l('M25 41h24M42 34l8 7-8 7', V, 4.500),
  Detenção: r(9, 4, 46, 44, '#8d93b8', 3) + r(14, 9, 36, 34, '#2b3057') + c(32, 24, 8, '#e0a075') + c(29, 23, 1.300, T) + c(35, 23, 1.300, T) + l('M29 29q3-2 6 0', T, 1.600) + p('M20 43q0-11 12-11t12 11z', B) + l('M22 38h20', T, 2) + vezes(4, (i) => r(18 + i * 8.500, 9, 2.600, 34, '#c9cde6')),
  'Praça do Descanso': r(0, 43, 64, 9, G) + l('M20 44V24', M, 5) + c(12, 19, 9, G) + c(24, 12, 11, '#43b56f') + c(30, 22, 8, G) + r(34, 32, 27, 4, M, 1) + r(34, 25, 27, 4, M, 1) + l('M38 26v18M57 26v18', T, 2.500),
  'Vá para a Detenção': r(14, 13, 36, 15, B, 5) + p('M17 24l5-10h20l5 10z', '#8fd0f2') + r(5, 24, 54, 16, B, 5) + r(5, 30, 54, 5, A) + r(24, 7, 8, 6, V, 2) + r(32, 7, 8, 6, A, 2) + l('M18 8l-6-4M46 8l6-4M32 3V0', V, 2.500) + roda(17, 41, 6) + roda(47, 41, 6),
};
export const ilustrar = (nome) => `<svg class="cenario" viewBox="0 0 64 52" aria-hidden="true">${ARTE[nome]}</svg>`;

// Um desenho por nível: casinha, sobrado, predinho, prédio e hotel. As bolinhas contam as casas.
const jan = (x, y, f = '#ffe9a3') => r(x, y, 5, 5, f, 0.6);
const NIVEL = [
  () => r(14, 20, 20, 15, '#2fb566') + p('M10 21L24 9l14 12z', '#14713c') + r(21.5, 26, 5, 9, M) + jan(15.5, 24) + jan(27.5, 24) + r(30, 11, 3, 6, M),
  () => r(11, 15, 26, 20, '#2fb566') + p('M7 16L24 4l17 12z', '#14713c') + r(11, 24, 26, 1.6, B) + r(21.5, 27, 5, 8, M) + jan(14, 17.5) + jan(21.5, 17.5) + jan(29, 17.5) + jan(14, 28) + jan(29, 28),
  () => r(4, 17, 13, 18, '#1f9150') + p('M2 18l8.5-7L19 18z', '#14713c') + jan(8, 21) + jan(8, 28) + r(17, 8, 25, 27, '#2fb566') + r(15, 5, 29, 4, '#14713c', 1) + vezes(6, (i) => jan(20 + (i % 3) * 7, 11 + Math.floor(i / 3) * 7)) + r(17, 25, 25, 1.6, B) + r(27, 27.5, 5, 7.5, M),
  () => r(2, 15, 13, 20, '#1f9150') + r(1, 12.5, 15, 3, '#14713c', 1) + r(33, 13, 13, 22, '#1f9150') + r(32, 10.5, 15, 3, '#14713c', 1) + jan(6, 18) + jan(6, 25) + jan(37, 16) + jan(37, 23) + r(14, 4, 20, 31, '#2fb566') + r(12.5, 1.5, 23, 3.5, '#14713c', 1) + vezes(6, (i) => jan(17 + (i % 2) * 9, 7 + Math.floor(i / 2) * 7)) + r(21, 28, 6, 7, M),
  () => r(4, 13, 40, 22, '#e0302d', 1) + r(2, 10.5, 44, 3.5, '#8f1714', 1) + r(15, 1, 18, 34, '#f04a43', 1) + r(17, 3, 14, 7, S, 1) + l('M21.5 4.5v4M26.5 4.500v4M21.5 6.500h5', T, 1.5) + vezes(4, (i) => jan(18 + (i % 2) * 7, 12.5 + Math.floor(i / 2) * 7)) + vezes(4, (i) => jan(7 + (i % 2) * 29, 16.5 + Math.floor(i / 2) * 8)) + r(20, 27.5, 8, 7.5, T) + p('M17 25h14l2 3.500H15z', S),
];
export const construcao = (n) => (n ? `<svg viewBox="0 0 48 42" aria-hidden="true">${NIVEL[n - 1]()}${r(1, 34.5, 46, 1.5, T)}${n < 5 ? vezes(n, (i) => c(24 + (i - (n - 1) / 2) * 6, 39.2, 2.2, '#14713c')) : vezes(3, (i) => estrela(24 + (i - 1) * 8, 39, 3.2, '#e0302d'))}</svg>` : '');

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
