import { CASAS, GRUPOS, NOMES, ADMIN } from '/tabuleiro.js';
import { calcularAluguel, doGrupo, patrimonio, valorHipoteca, custoQuitar } from '/motor.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = (n) => `R$ ${Number(n).toLocaleString('pt-BR')}`;
const CORES = { Miguel: '#d9482f', Bruno: '#2477b3', Carol: '#f4b63f', Douglas: '#6b4aa0', Maressa: '#23805a', Daniel: '#d64c8a', Geovana: '#a5cf3f' };
const pinta = (n) => `--cor:${CORES[n]};--letra:${['Carol', 'Geovana'].includes(n) ? '#122b2c' : '#fff'}`;
const cor = (c) => (c.grupo ? `--g:var(--${c.grupo});--gl:${['ceu', 'amarelo', 'laranja', 'rosa'].includes(c.grupo) ? '#122b2c' : '#fff'}` : '');
const SIMBOLOS = { transporte: '⇄', servico: '⚙', carta: '✉', imposto: '%', largada: '➜', detencao: '▦', descanso: '☀', 'va-detencao': '⚠' };
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
const poucoMovimento = matchMedia('(prefers-reduced-motion: reduce)');

let eu = null, estado = null, info = { ocupados: [], online: [] }, fonte = null, ultimoSinal = 0, diferenca = 0;
let enviando = false, animando = false, vista = { pos: {}, saldo: {} };
const fila = [];
const jog = (n) => estado?.jogadores.find((j) => j.nome === n);
const minhaVez = () => estado?.status === 'ativa' && estado.jogadores[estado.vez].nome === eu;

/* ---------- rede ---------- */
async function pedir(rota, corpo) {
  const r = await fetch(rota, corpo && { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Rua-Sete': '1' }, body: JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({ erro: 'O servidor não respondeu direito.' }));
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
        if (erro.status || i === 3) throw erro;
        await espera(600 * (i + 1));
      }
    }
  } catch (erro) {
    if (erro.status === 401) entrada(); else avisar(erro.status ? erro.message : 'Sem conexão. Tente de novo.');
    return false;
  } finally { enviando = false; pintarAcoes(); }
}
const jogar = (tipo, extra = {}) => mandar('/api/jogar', { tipo, ...extra });
const admin = (tipo, extra = {}) => mandar('/api/admin', { tipo, ...extra });

function conectar() {
  fonte?.close();
  fonte = new EventSource('/api/eventos');
  const sinal = () => { ultimoSinal = Date.now(); $('#rede').textContent = ''; };
  fonte.addEventListener('estado', (e) => { sinal(); receber(JSON.parse(e.data)); });
  fonte.addEventListener('ping', sinal);
  fonte.addEventListener('sair', () => entrada('Seu nome foi liberado. Escolha de novo para entrar.'));
}
setInterval(async () => {
  if (!eu || Date.now() - ultimoSinal < 12000) return;
  $('#rede').textContent = 'Reconectando…';
  try { receber(await pedir('/api/estado')); if (fonte?.readyState === 2 || Date.now() - ultimoSinal > 30000) { ultimoSinal = Date.now() - 12000; conectar(); } }
  catch (erro) { if (erro.status === 401) entrada(); }
}, 4000);

let relogioAviso;
function avisar(texto) {
  $('#aviso').textContent = texto; $('#aviso').classList.add('on');
  clearTimeout(relogioAviso); relogioAviso = setTimeout(() => $('#aviso').classList.remove('on'), 4500);
}

/* ---------- entrada ---------- */
let relogioEntrada;
async function entrada(msg) {
  eu = null; fonte?.close(); fonte = null; estado = null; fila.length = 0;
  $('#janela').close(); $('#jogo').hidden = true; $('#entrada').hidden = false;
  if (msg) avisar(msg);
  clearInterval(relogioEntrada); relogioEntrada = setInterval(verNomes, 3000);
  await verNomes();
}
async function verNomes() {
  let r; try { r = await pedir('/api/entrada'); } catch { return avisar('Sem conexão com o servidor.'); }
  if (r.eu) return abrirJogo(r.eu);
  const html = NOMES.map((n) => { const o = r.ocupados.includes(n); return `<button class="fachada" style="${pinta(n)}" data-entrar="${n}" ${o ? 'disabled' : ''}><span>${n}</span><small>${o ? 'Ocupado' : ''}</small><i></i></button>`; }).join('');
  if ($('#nomes').dataset.html !== html) { $('#nomes').innerHTML = html; $('#nomes').dataset.html = html; }
}
function abrirJogo(nome) {
  clearInterval(relogioEntrada);
  eu = nome; $('#entrada').hidden = true; $('#jogo').hidden = false; $('#ver-admin').hidden = nome !== ADMIN;
  ultimoSinal = Date.now(); conectar();
}

/* ---------- estado e fila de animações ---------- */
function receber(p) {
  diferenca = p.agora - Date.now();
  if (estado && p.estado && p.estado.versao < Math.max(estado.versao, ...fila.map((x) => x.estado?.versao ?? 0))) return;
  fila.push(p); if (!animando) andarFila();
}
async function andarFila() {
  animando = true;
  while (fila.length) {
    const p = fila.shift();
    const seguido = estado && p.estado && p.estado.versao === estado.versao + 1 && p.estado.partida === estado.partida;
    info = p;
    if (seguido && p.eventos.length && !document.hidden && fila.length < 3) {
      pintarAcoes();
      for (const ev of p.eventos) { try { await animar(ev); } catch (erro) { console.error(erro); } }
    }
    estado = p.estado;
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

function montarTabuleiro() {
  CASAS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = `casa${i % 10 ? '' : ' canto'}`; b.dataset.casa = i;
    b.style.cssText = `grid-area:${lugar(i).join('/')};${cor(c)}`;
    b.innerHTML = `${c.tipo === 'rua' ? '<div class="frente"></div>' : `<span class="simbolo">${SIMBOLOS[c.tipo]}</span>`}<span class="nome">${esc(c.nome)}</span>${c.preco || c.valor ? `<span class="preco">${c.preco ?? c.valor}</span>` : ''}<span class="dono"></span>`;
    $('#centro').before(b);
  });
  const pontos = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const giro = { 1: '', 2: 'rotateY(90deg)', 3: 'rotateX(90deg)', 4: 'rotateX(-90deg)', 5: 'rotateY(-90deg)', 6: 'rotateY(180deg)' };
  const face = (n) => `<span style="transform:${giro[n]} translateZ(calc(var(--l) / 2))">${pontos[n].map((p) => `<i style="grid-area:${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}"></i>`).join('')}</span>`;
  $('#dados').innerHTML = `<div class="dado">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div>`.repeat(2);
  porDados([3, 4]);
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
  pintarJogadores(); pintarPeoes(); pintarPosses(); pintarAcoes();
  const aberta = $('#janela').dataset.casa;
  if ($('#janela').open && aberta) abrirCasa(Number(aberta));
  if ($('#janela').open && $('#janela').dataset.admin && !$('#conteudo').contains(document.activeElement?.closest('input,select'))) abrirAdmin();
}
const pintarObras = (i, n) => { $(`[data-casa="${i}"] .frente`).innerHTML = n === 5 ? '<i class="hotel"></i>' : '<i></i>'.repeat(n); };
function pintarJogadores() {
  $('#jogadores').innerHTML = (estado?.jogadores ?? []).map((j, i) => {
    const vez = estado.status !== 'encerrada' && i === estado.vez;
    const nota = j.falido ? 'Faliu' : j.preso ? 'Na Detenção' : !info.online.includes(j.nome) ? 'Sem conexão' : vez ? 'Jogando' : '';
    return `<div class="pessoa ${vez ? 'vez' : ''} ${j.falido ? 'fora' : ''}" data-pessoa="${j.nome}" style="${pinta(j.nome)}"><b>${j.nome}${j.nome === eu ? ' (você)' : ''}</b><span class="saldo">${reais(vista.saldo[j.nome])}</span><small>${nota}</small></div>`;
  }).join('');
  const f = $('.pessoa.vez'); const l = $('#jogadores');
  if (f && l.dataset.vez !== f.dataset.pessoa) { l.dataset.vez = f.dataset.pessoa; l.scrollLeft = f.offsetLeft - l.offsetLeft - l.clientWidth / 2 + f.offsetWidth / 2; }
}
function pintarPeoes() {
  const casa = {};
  $('#peoes').innerHTML = (estado?.jogadores ?? []).filter((j) => !j.falido).map((j) => `<div class="peao" data-peao="${j.nome}" style="${pinta(j.nome)}">${j.nome.slice(0, 2)}</div>`).join('');
  document.querySelectorAll('.peao').forEach((el) => {
    const i = vista.pos[el.dataset.peao]; const k = casa[i] = (casa[i] ?? -1) + 1;
    el.style.transform = emPonto(i, k);
  });
}
// Posição em pixels, para mover só com transform.
function emPonto(i, k = 0, sobe = 0) {
  const w = $('#tabuleiro').clientWidth; const t = Math.max(17, w * 0.041); const [x, y] = ponto(i);
  const dx = ((k % 3) - 1) * t * 0.55 * (k ? 1 : 0); const dy = Math.floor(k / 3) * t * 0.6 - (k ? t * 0.15 : 0);
  return `translate(${x / 100 * w - t / 2 + dx}px, ${y / 100 * w - t / 2 + dy - sobe * t}px)`;
}
addEventListener('resize', () => { if (!animando && estado) pintarPeoes(); });

function pintarPosses() {
  const minhas = Object.keys(estado?.props ?? {}).filter((i) => estado.props[i].dono === eu);
  $('#posses').innerHTML = !jog(eu) ? '' : `<h2>Suas propriedades</h2><div class="lista">${minhas.map((i) => `<button class="ficha ${estado.props[i].hipotecada ? 'hipotecada' : ''}" style="${cor(CASAS[i])}" data-casa-ver="${i}">${esc(CASAS[i].nome)}</button>`).join('') || 'Nenhuma ainda.'}</div>`;
}

const b = (acao, texto, { classe = '', desliga = false } = {}) => `<button data-jogar='${esc(JSON.stringify(acao))}' class="${classe}" ${desliga || enviando || animando ? 'disabled' : ''}>${texto}</button>`;
function pintarAcoes() {
  const caixa = $('#acoes'); const antes = $('#lance'); const guardado = antes?.value; const foco = antes && document.activeElement === antes;
  const [frase, html] = situacao();
  if (!animando) $('#situacao').textContent = frase;
  caixa.innerHTML = html; caixa.hidden = !html;
  const lance = $('#lance');
  if (lance && guardado && Number(guardado) > estado.leilao.lance) lance.value = guardado;
  if (lance && foco) lance.focus();
  relogio();
}
function resumoTroca(l) {
  return [l.dinheiro && reais(l.dinheiro), ...l.props.map((i) => esc(CASAS[i].nome)), l.cartas && `${l.cartas} carta(s) de saída`].filter(Boolean).join(', ') || 'nada';
}
function situacao() {
  if (!estado) return [eu === ADMIN ? 'Crie a partida para começar.' : 'Esperando Miguel criar a partida.', eu === ADMIN ? '<button data-abrir="admin">Criar partida</button>' : ''];
  const e = estado; const j = jog(eu); const atual = e.jogadores[e.vez].nome;
  if (e.status === 'preparada') return ['A mesa está pronta.', eu === ADMIN ? '<button data-abrir="iniciar">Iniciar partida</button>' : '<p>Esperando Miguel iniciar.</p>'];
  if (e.status === 'pausada') return ['Partida pausada.', eu === ADMIN ? '<button data-abrir="retomar">Retomar</button>' : ''];
  if (e.status === 'encerrada') return [e.vencedor ? `${e.vencedor} venceu a Rua Sete!` : 'Partida encerrada.', `<button data-abrir="ranking">Ver resultado</button>${eu === ADMIN ? '<button data-abrir="admin">Nova partida</button>' : ''}`];
  const jogo = j && !j.falido;
  if (e.leilao) {
    const l = e.leilao; const fora = l.passaram.includes(eu); const min = l.lance + 1;
    const frase = `Leilão: ${CASAS[l.pos].nome}`;
    const placar = `<p><b>${esc(CASAS[l.pos].nome)}</b> vale ${reais(CASAS[l.pos].preco)}. ${l.de ? `Maior lance: ${reais(l.lance)}, de ${l.de}.` : 'Sem lances.'} <b id="tempo"></b></p>`;
    if (!jogo || fora || l.de === eu) return [frase, placar + (l.de === eu ? '<p>O maior lance é seu.</p>' : fora ? '<p>Você saiu deste leilão.</p>' : '')];
    return [frase, `${placar}${[10, 50, 100].map((n) => b({ tipo: 'lance', valor: l.lance + n }, reais(l.lance + n), { desliga: l.lance + n > j.saldo })).join('')}<input id="lance" type="number" inputmode="numeric" min="${min}" max="${j.saldo}" placeholder="Outro valor" aria-label="Valor do lance"><button data-abrir="lance" ${enviando || animando ? 'disabled' : ''}>Dar lance</button>${b({ tipo: 'passar' }, 'Sair do leilão', { classe: 'leve' })}`];
  }
  const trocas = !jogo ? '' : e.trocas.filter((t) => t.para === eu || t.de === eu).map((t) => t.para === eu
    ? `<div class="proposta"><p>${t.de} oferece ${resumoTroca(t.dou)} e quer ${resumoTroca(t.quero)}.</p>${b({ tipo: 'responderTroca', troca: t.id, aceitar: true }, 'Aceitar')}${b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Recusar', { classe: 'leve' })}</div>`
    : `<div class="proposta"><p>Proposta enviada para ${t.para}.</p>${b({ tipo: 'responderTroca', troca: t.id, aceitar: false }, 'Cancelar', { classe: 'leve' })}</div>`).join('');
  const trocar = jogo ? `<button class="leve" data-abrir="troca" ${animando ? 'disabled' : ''}>Propor troca</button>` : '';
  const d = e.dividas.find((x) => x.de === eu);
  if (d) return [`Você deve ${reais(d.valor)}.`, `${trocas}<p>${esc(d.motivo)}. ${j.saldo < d.valor ? `Faltam ${reais(d.valor - j.saldo)}. Hipoteque, venda obras ou troque.` : ''}</p>${b({ tipo: 'pagar' }, `Pagar ${reais(d.valor)}`, { desliga: j.saldo < d.valor })}${trocar}<button class="perigo" data-abrir="falir" ${animando ? 'disabled' : ''}>Declarar falência</button>`];
  if (e.dividas.length) return [`${e.dividas[0].de} precisa pagar uma dívida.`, trocas + trocar];
  if (!minhaVez()) return [`Vez de ${atual}`, trocas + trocar];
  const casa = CASAS[j.pos];
  if (e.fase === 'comprar') return [`${casa.nome} está à venda.`, `${trocas}${b({ tipo: 'comprar' }, `Comprar por ${reais(casa.preco)}`, { desliga: j.saldo < casa.preco })}${b({ tipo: 'leiloar' }, 'Mandar a leilão', { classe: 'leve' })}${trocar}`];
  if (e.fase === 'rolar') {
    const preso = j.preso ? `${b({ tipo: 'fianca' }, 'Pagar fiança de R$ 50', { classe: 'leve', desliga: j.saldo < 50 })}${j.cartas.length ? b({ tipo: 'usarCarta' }, 'Usar carta de saída', { classe: 'leve' }) : ''}` : '';
    return [j.preso ? `Tentativa ${j.preso} de 3 para sair com dupla.` : e.duplas ? 'Deu dupla! Jogue de novo.' : 'É a sua vez!', `${trocas}${b({ tipo: 'rolar' }, 'Rolar os dados')}${preso}${trocar}`];
  }
  return ['Construa, troque ou passe a vez.', `${trocas}${b({ tipo: 'encerrarVez' }, 'Passar a vez')}${trocar}`];
}
function relogio() {
  const el = $('#tempo');
  if (el && estado?.leilao) el.textContent = `${Math.max(0, Math.ceil((estado.leilao.prazo - Date.now() - diferenca) / 1000))} s`;
}
setInterval(relogio, 250);

/* ---------- janelas ---------- */
function abrir(html, marca = {}) {
  const d = $('#janela'); delete d.dataset.casa; delete d.dataset.admin; Object.assign(d.dataset, marca);
  $('#conteudo').innerHTML = html; if (!d.open) d.showModal();
}
function abrirCasa(i) {
  const c = CASAS[i]; const p = estado?.props[i]; const j = jog(eu); const linhas = [];
  if (c.tipo === 'rua') {
    c.aluguel.forEach((v, n) => linhas.push([n === 0 ? 'Aluguel (dobra com o grupo inteiro)' : n === 5 ? 'Com hotel' : `Com ${n} casa${n > 1 ? 's' : ''}`, reais(v)]));
    linhas.push(['Cada obra', reais(GRUPOS[c.grupo].obra)]);
  }
  if (c.tipo === 'transporte') linhas.push(['Com 1, 2, 3 ou 4 transportes', 'R$ 25, 50, 100, 200']);
  if (c.tipo === 'servico') linhas.push(['Com 1 serviço', '4 × dados'], ['Com 2 serviços', '10 × dados']);
  if (c.preco) linhas.push(['Hipoteca', reais(valorHipoteca(i))], ['Para quitar', reais(custoQuitar(i))]);
  const TEXTO = { largada: 'Receba R$ 200 ao passar ou parar aqui.', detencao: 'Só de visita? Nada acontece.', descanso: 'Descanse. Nada acontece aqui.', 'va-detencao': 'Vá direto para a Detenção, sem bônus.', imposto: `Pague ${reais(c.valor)} ao banco.`, carta: 'Tire uma carta e siga o que ela diz.' };
  let botoes = '';
  if (p?.dono === eu && estado.status === 'ativa' && !j.falido) {
    const grupo = c.grupo ? doGrupo(c.grupo).map((k) => estado.props[k]) : [];
    const temObra = grupo.some((x) => x?.casas);
    if (c.grupo && minhaVez() && grupo.every((x) => x?.dono === eu)) botoes += b({ tipo: 'construir', pos: i }, `Construir por ${reais(GRUPOS[c.grupo].obra)}`, { desliga: p.casas === 5 || j.saldo < GRUPOS[c.grupo].obra });
    if (p.casas) botoes += b({ tipo: 'venderObra', pos: i }, `Vender obra por ${reais(GRUPOS[c.grupo].obra / 2)}`, { classe: 'leve' });
    if (!p.hipotecada && !temObra) botoes += b({ tipo: 'hipotecar', pos: i }, `Hipotecar por ${reais(valorHipoteca(i))}`, { classe: 'leve' });
    if (p.hipotecada) botoes += b({ tipo: 'quitar', pos: i }, `Quitar por ${reais(custoQuitar(i))}`, { desliga: j.saldo < custoQuitar(i) });
  }
  const dono = !c.preco ? TEXTO[c.tipo] : !p ? `À venda por ${reais(c.preco)}.` : `De ${p.dono}${p.hipotecada ? ', hipotecada: não cobra aluguel' : c.tipo === 'servico' ? '' : `. Aluguel agora: ${reais(calcularAluguel(estado, i, 0))}`}.`;
  abrir(`${c.grupo ? `<div class="faixa" style="${cor(c)}"></div>` : ''}<h2>${esc(c.nome)}</h2><p>${dono}</p><table>${linhas.map(([a, v]) => `<tr><td>${a}</td><td>${v}</td></tr>`).join('')}</table><div class="botoes">${botoes}</div>`, { casa: i });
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
const confirmar = (texto, botao, acao, rota) => abrir(`<h2>Tem certeza?</h2><p>${texto}</p><div class="botoes"><button class="perigo" data-${rota}='${esc(JSON.stringify(acao))}'>${botao}</button><button class="leve" data-abrir="fechar">Voltar</button></div>`);

const num = (s) => Number($(s).value || 0);
const ABRIR = {
  admin: abrirAdmin, ranking: abrirRanking, troca: () => abrirTroca(), fechar: () => $('#janela').close(),
  iniciar: () => admin('iniciar'), retomar: () => admin('retomar'),
  lance: () => jogar('lance', { valor: num('#lance') }),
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
  const el = ev.target.closest('button'); if (!el || el.disabled) return; const d = el.dataset;
  if (d.entrar) { try { await pedir('/api/entrar', { nome: d.entrar }); abrirJogo(d.entrar); } catch (erro) { avisar(erro.message); verNomes(); } }
  else if (d.jogar) { const a = JSON.parse(d.jogar); const { tipo, ...resto } = a; if (await jogar(tipo, resto) && tipo === 'falir') $('#janela').close(); }
  else if (d.admin) { const { tipo, ...resto } = JSON.parse(d.admin); if (await admin(tipo, resto) && tipo !== 'liberar') $('#janela').close(); }
  else if (d.abrir) ABRIR[d.abrir]();
  else if (d.casa || d.casaVer) abrirCasa(Number(d.casa ?? d.casaVer));
  else if (el.classList.contains('fechar')) $('#janela').close();
});
document.addEventListener('change', (ev) => { if (ev.target.id === 'troca-para') abrirTroca(ev.target.value); });
$('#ver-extrato').onclick = abrirExtrato; $('#ver-admin').onclick = abrirAdmin;

/* ---------- animações (Web Animations API, só transform e opacity) ---------- */
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// O limite de tempo evita travar a mesa se o navegador suspender a animação.
const tocar = (el, quadros, opcoes) => { const a = el.animate(quadros, { fill: 'both', ...opcoes }); return Promise.race([a.finished.catch(() => {}), espera((opcoes.duration ?? 0) + (opcoes.delay ?? 0) + 40)]).then(() => a); };
const surgir = (el) => tocar(el, poucoMovimento.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE_OUT });

async function mostrarCartao(html, estilo, ms, vira) {
  const c = document.createElement('button'); c.className = 'cartao'; c.style.cssText = estilo; c.innerHTML = html; $('#palco').append(c);
  if (vira && !poucoMovimento.matches) await tocar(c, [{ opacity: 0, transform: 'perspective(900px) translateY(24px) rotateY(80deg)' }, { opacity: 1, transform: 'perspective(900px) translateY(0) rotateY(0)' }], { duration: 480, easing: EASE_OUT });
  else await surgir(c);
  await Promise.race([espera(ms), new Promise((r) => { c.onclick = r; })]);
  await tocar(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE_OUT }); c.remove();
}
const meio = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const ficha = (n) => $(n ? `[data-pessoa="${n}"]` : '#dados');

const ANIMA = {
  async dados({ quem, dados }) {
    $('#situacao').textContent = `${quem} tirou ${dados[0]} e ${dados[1]}`;
    if (!poucoMovimento.matches) await Promise.all([...document.querySelectorAll('.dado')].map((el, i) =>
      tocar(el, [{ transform: el.style.transform }, { transform: pose(dados[i], 2) }], { duration: 850 + i * 130, easing: EASE_OUT }).then((a) => { porDados(dados); a.cancel(); })));
    porDados(dados); await espera(300);
  },
  async mover({ quem, de, para, passos }) {
    const el = $(`[data-peao="${quem}"]`); el.style.zIndex = 2;
    if (poucoMovimento.matches) { el.style.transform = emPonto(para); await tocar(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: EASE_OUT }); }
    else {
      const lado = Math.sign(passos); const ms = Math.abs(passos) > 12 ? 70 : 190;
      for (let i = de, n = Math.abs(passos); n > 0; n--) {
        const prox = (i + lado + 40) % 40; const a = emPonto(i); const z = emPonto(prox); const [xa, ya] = a.match(/-?[\d.]+/g).map(Number); const [xz, yz] = z.match(/-?[\d.]+/g).map(Number);
        const alto = `translate(${(xa + xz) / 2}px, ${(ya + yz) / 2 - el.offsetWidth * 0.7}px)`;
        const an = await tocar(el, [{ transform: a, easing: EASE_OUT }, { transform: alto, easing: 'linear' }, { transform: z }], { duration: ms });
        el.style.transform = z; an.cancel(); i = prox;
      }
    }
    vista.pos[quem] = para; el.style.zIndex = '';
  },
  async detido({ quem, de }) {
    $('#situacao').textContent = `${quem} foi para a Detenção`;
    const el = $(`[data-peao="${quem}"]`); const z = emPonto(10);
    const a = await tocar(el, poucoMovimento.matches ? [{ opacity: 0, transform: z }, { opacity: 1, transform: z }] : [{ transform: emPonto(de) }, { transform: z }], { duration: 650, easing: EASE_IN_OUT });
    el.style.transform = z; a.cancel(); vista.pos[quem] = 10;
  },
  async dinheiro({ de, para, valor, motivo, saldoDe, saldoPara }) {
    $('#situacao').textContent = motivo;
    const nota = document.createElement('div'); nota.className = 'nota'; nota.textContent = reais(valor); $('#voo').append(nota);
    ficha(para)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const [xa, ya] = meio(ficha(de)); const [xz, yz] = meio(ficha(para)); const w = nota.offsetWidth / 2; const h = nota.offsetHeight / 2;
    const t = (x, y) => `translate(${x - w}px, ${y - h}px)`;
    if (de) saldo(de, saldoDe);
    if (poucoMovimento.matches) await tocar(nota, [{ opacity: 0, transform: t(xz, yz) }, { opacity: 1, transform: t(xz, yz) }, { opacity: 0, transform: t(xz, yz) }], { duration: 700 });
    else await tocar(nota, [{ opacity: 0, transform: t(xa, ya) }, { opacity: 1, transform: t(xa, ya), offset: 0.12 }, { opacity: 1, transform: t(xz, yz), offset: 0.88 }, { opacity: 0, transform: t(xz, yz) }], { duration: 720, easing: EASE_IN_OUT });
    nota.remove(); if (para) saldo(para, saldoPara);
  },
  async compra({ quem, pos }) {
    const c = CASAS[pos]; const el = $(`[data-casa="${pos}"] .dono`); el.style.setProperty('--d', CORES[quem]);
    if (!poucoMovimento.matches) tocar(el, [{ transform: 'scaleX(.1)' }, { transform: 'none' }], { duration: 500, easing: EASE_OUT }).then((a) => a.cancel());
    await mostrarCartao(`<h3>${esc(c.nome)}</h3><p>Agora é de <b>${quem}</b></p>`, cor(c), 1000);
  },
  carta: ({ quem, baralho, texto }) => mostrarCartao(`<h3>${baralho === 'correio' ? 'Correio' : 'Fofoca'} para ${quem}</h3><p>${esc(texto)}</p>`, baralho === 'correio' ? '' : '--g:var(--rosa)', 3000, true),
  async obra({ quem, pos, casas }) {
    $('#situacao').textContent = `${quem} mexeu nas obras de ${CASAS[pos].nome}`; pintarObras(pos, casas);
    const el = $(`[data-casa="${pos}"] .frente`).lastElementChild; if (el) (await surgir(el)).cancel();
  },
  async divida({ quem, valor }) { $('#situacao').textContent = `${quem} deve ${reais(valor)}`; await espera(700); },
  async arremate({ quem, pos, valor }) { await mostrarCartao(`<h3>${esc(CASAS[pos].nome)}</h3><p>${quem ? `<b>${quem}</b> arrematou por ${reais(valor)}` : 'Ninguém quis. Continua à venda.'}</p>`, cor(CASAS[pos]), 1500); },
  async solto({ quem }) { $('#situacao').textContent = `${quem} saiu da Detenção`; await espera(400); },
  async troca({ quem, para }) { await mostrarCartao(`<h3>Troca feita</h3><p><b>${quem}</b> e <b>${para}</b> fecharam negócio.</p>`, '', 1300); },
  async recusou({ quem }) { $('#situacao').textContent = `${quem} encerrou a proposta`; await espera(500); },
  async falencia({ quem, credor }) { await mostrarCartao(`<h3>Falência</h3><p><b>${quem}</b> saiu da partida. ${credor ? `Os bens vão para ${credor}.` : 'Os bens vão a leilão.'}</p>`, '--g:var(--brasa);--gl:#fff', 2200); },
  async vitoria({ quem }) {
    if (!poucoMovimento.matches) for (let i = 0; i < 60; i++) {
      const c = document.createElement('i'); c.className = 'confete'; c.style.background = `var(--${Object.keys(GRUPOS)[i % 8]})`; $('#palco').append(c);
      const ang = i * 2.4; const r = 18 + (i * 37) % 32; const w = $('#tabuleiro').clientWidth / 100;
      tocar(c, [{ opacity: 1, transform: 'translate(0, 0) scale(.9)' }, { opacity: 1, transform: `translate(${Math.cos(ang) * r * w}px, ${Math.sin(ang) * r * w}px) rotate(${i * 47}deg)`, offset: 0.55 }, { opacity: 0, transform: `translate(${Math.cos(ang) * r * w}px, ${(Math.sin(ang) * r + 22) * w}px) rotate(${i * 70}deg)` }], { duration: 2800, delay: (i % 6) * 60, easing: EASE_OUT }).then(() => c.remove());
    }
    await mostrarCartao(`<h3>Fim de jogo</h3><p style="font-size:1.6rem"><b>${quem}</b> é dono da rua!</p>`, '', 5000);
  },
};
function saldo(n, v) { vista.saldo[n] = v; const el = $(`[data-pessoa="${n}"] .saldo`); if (el) el.textContent = reais(v); }
const animar = (ev) => ANIMA[ev.t]?.(ev);

montarTabuleiro();
entrada();
