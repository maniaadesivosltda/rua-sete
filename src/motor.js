// Regras do jogo. Funções puras: recebem o estado, devolvem um estado novo e os eventos.
import { CASAS, GRUPOS, CARTAS, REGRAS, NOMES } from './tabuleiro.js';

export class Recusa extends Error {}
const exigir = (ok, msg) => { if (!ok) throw new Recusa(msg); };
const inteiro = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

export const doGrupo = (grupo) => CASAS.flatMap((c, i) => (c.grupo === grupo ? [i] : []));
const compravel = (pos) => CASAS[pos]?.preco > 0;
export const valorHipoteca = (pos) => CASAS[pos].preco / 2;
export const custoQuitar = (pos) => Math.ceil(valorHipoteca(pos) * 1.1);

export function calcularAluguel(e, pos, somaDados) {
  const casa = CASAS[pos];
  const p = e.props[pos];
  if (!p || p.hipotecada) return 0;
  const doDono = (filtro) => Object.keys(e.props).filter((i) => e.props[i].dono === p.dono && filtro(CASAS[i])).length;
  if (casa.tipo === 'transporte') return 25 * 2 ** (doDono((c) => c.tipo === 'transporte') - 1);
  if (casa.tipo === 'servico') return somaDados * (doDono((c) => c.tipo === 'servico') === 2 ? 10 : 4);
  if (p.casas) return casa.aluguel[p.casas];
  const completo = doGrupo(casa.grupo).every((i) => e.props[i]?.dono === p.dono);
  return casa.aluguel[0] * (completo ? 2 : 1);
}

export function patrimonio(e, nome) {
  const j = e.jogadores.find((x) => x.nome === nome);
  return Object.entries(e.props).filter(([, p]) => p.dono === nome).reduce((s, [i, p]) =>
    s + (p.hipotecada ? valorHipoteca(i) : CASAS[i].preco) + p.casas * (GRUPOS[CASAS[i].grupo]?.obra ?? 0), j.saldo);
}

const embaralhar = (lista, rng) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const k = rng(i + 1); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
};

class Mesa {
  constructor(estado, rng, agora) {
    this.e = structuredClone(estado); this.rng = rng; this.agora = agora; this.eventos = [];
  }
  ev(t, dados = {}) { this.eventos.push({ t, ...dados }); }
  j(nome) { return this.e.jogadores.find((x) => x.nome === nome); }
  get atual() { return this.e.jogadores[this.e.vez]; }
  get vivos() { return this.e.jogadores.filter((x) => !x.falido); }

  dinheiro(de, para, valor, motivo) {
    if (!valor) return;
    if (de) this.j(de).saldo -= valor;
    if (para) this.j(para).saldo += valor;
    this.ev('dinheiro', { de, para, valor, motivo, saldoDe: de && this.j(de).saldo, saldoPara: para && this.j(para).saldo });
  }
  cobrar(de, para, valor, motivo) {
    if (valor <= 0) return;
    if (this.j(de).saldo >= valor) return this.dinheiro(de, para, valor, motivo);
    this.e.dividas.push({ de, para, valor, motivo });
    this.ev('divida', { quem: de, para, valor, motivo });
  }

  prender(j) {
    this.ev('detido', { quem: j.nome, de: j.pos });
    Object.assign(j, { pos: REGRAS.detencao, preso: 1 });
    this.e.rolarDeNovo = false;
    this.e.fase = 'fim';
  }
  mover(j, destino, passos) {
    const de = j.pos;
    j.pos = destino;
    this.ev('mover', { quem: j.nome, de, para: destino, passos });
    if (passos > 0 && destino < de) this.dinheiro(null, j.nome, REGRAS.bonus, 'Bônus da Largada');
    this.chegar(j);
  }
  andar(j, n) { this.mover(j, (j.pos + n + 40) % 40, n); }

  chegar(j) {
    const { e } = this;
    const casa = CASAS[j.pos];
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
    if (casa.tipo === 'va-detencao') return this.prender(j);
    if (casa.tipo === 'imposto') return this.cobrar(j.nome, null, casa.valor, casa.nome);
    if (casa.tipo === 'carta') return this.carta(j, casa.baralho);
    if (!compravel(j.pos)) return;
    const p = e.props[j.pos];
    if (!p) { e.fase = 'comprar'; return; }
    if (p.dono !== j.nome) this.cobrar(j.nome, p.dono, calcularAluguel(e, j.pos, e.dados[0] + e.dados[1]), `Aluguel: ${casa.nome}`);
  }

  carta(j, baralho) {
    const pilha = this.e.baralhos[baralho];
    const n = pilha.shift();
    const c = CARTAS[baralho][n];
    if (c.livre) j.cartas.push(baralho); else pilha.push(n);
    this.ev('carta', { quem: j.nome, baralho, texto: c.texto, valor: c.valor ?? null });
    const motivo = CASAS[j.pos].nome + ': ' + c.texto;
    if (c.valor > 0) this.dinheiro(null, j.nome, c.valor, motivo);
    if (c.valor < 0) this.cobrar(j.nome, null, -c.valor, motivo);
    if (c.cada) for (const o of this.vivos) if (o !== j) {
      if (c.cada > 0) this.cobrar(o.nome, j.nome, c.cada, motivo); else this.cobrar(j.nome, o.nome, -c.cada, motivo);
    }
    if (c.reparo) {
      const minhas = Object.values(this.e.props).filter((p) => p.dono === j.nome);
      this.cobrar(j.nome, null, minhas.reduce((s, p) => s + (p.casas === 5 ? c.reparo[1] : p.casas * c.reparo[0]), 0), motivo);
    }
    if (c.deter) this.prender(j);
    if (c.voltar) this.andar(j, -c.voltar);
    if (c.ir !== undefined) this.andar(j, (c.ir - j.pos + 40) % 40);
    if (c.irProximo) { let n2 = 1; while (CASAS[(j.pos + n2) % 40].tipo !== c.irProximo) n2++; this.andar(j, n2); }
  }

  proximaVez() {
    const { e } = this;
    do e.vez = (e.vez + 1) % e.jogadores.length; while (this.atual.falido);
    Object.assign(e, { fase: 'rolar', duplas: 0, rolarDeNovo: false });
    this.ev('vez', { quem: this.atual.nome });
  }
  devolverCartaLivre(baralho) {
    this.e.baralhos[baralho].push(CARTAS[baralho].findIndex((c) => c.livre));
  }

  // Abre o próximo leilão da fila, quando ninguém deve nada.
  arrumar() {
    const { e } = this;
    if (e.status !== 'ativa' || e.dividas.length || e.leilao || !e.filaLeilao.length) return;
    const pos = e.filaLeilao.shift();
    e.trocas = [];
    e.leilao = { pos, lance: 0, de: null, passaram: [], prazo: this.agora + REGRAS.leilaoMs };
    this.ev('leilao', { pos });
  }
  fecharLeilao() {
    const { pos, lance, de } = this.e.leilao;
    this.e.leilao = null;
    this.ev('arremate', { pos, quem: de, valor: lance });
    if (de) {
      this.e.props[pos] = { dono: de, casas: 0, hipotecada: false };
      this.cobrar(de, null, lance, `Leilão: ${CASAS[pos].nome}`);
    }
  }
  leilaoAcabou() {
    const l = this.e.leilao;
    return this.vivos.every((j) => j.nome === l.de || l.passaram.includes(j.nome));
  }

  falir(j) {
    const { e } = this;
    const credor = e.dividas.find((d) => d.de === j.nome).para;
    const minhas = Object.keys(e.props).filter((i) => e.props[i].dono === j.nome);
    for (const i of minhas) {
      const p = e.props[i];
      if (p.casas) this.dinheiro(null, j.nome, (p.casas * GRUPOS[CASAS[i].grupo].obra) / 2, `Venda de obras: ${CASAS[i].nome}`);
      p.casas = 0;
      if (credor) p.dono = credor; else { delete e.props[i]; e.filaLeilao.push(Number(i)); }
    }
    this.dinheiro(j.nome, credor, j.saldo, 'Falência');
    for (const c of j.cartas) if (credor) this.j(credor).cartas.push(c); else this.devolverCartaLivre(c);
    Object.assign(j, { cartas: [], falido: true, preso: 0 });
    e.dividas = e.dividas.filter((d) => d.de !== j.nome).map((d) => (d.para === j.nome ? { ...d, para: null } : d));
    e.trocas = e.trocas.filter((t) => t.de !== j.nome && t.para !== j.nome);
    this.ev('falencia', { quem: j.nome, credor });
    if (this.vivos.length === 1) {
      Object.assign(e, { status: 'encerrada', fase: 'fim', vencedor: this.vivos[0].nome, dividas: [], filaLeilao: [], leilao: null, trocas: [] });
      this.ev('vitoria', { quem: e.vencedor });
    } else if (this.atual === j) this.proximaVez();
  }

  validarLado(nome, lado) {
    exigir(lado && inteiro(lado.dinheiro, 0, 1e6) && inteiro(lado.cartas, 0, 2) && Array.isArray(lado.props) && lado.props.length <= 28, 'Proposta inválida.');
    exigir(new Set(lado.props).size === lado.props.length, 'Propriedade repetida na proposta.');
    const j = this.j(nome);
    exigir(j.saldo >= lado.dinheiro, `${nome} não tem esse dinheiro.`);
    exigir(j.cartas.length >= lado.cartas, `${nome} não tem essa carta.`);
    for (const i of lado.props) {
      exigir(inteiro(i, 0, 39) && this.e.props[i]?.dono === nome, `${nome} não é dono de uma das propriedades.`);
      exigir(!CASAS[i].grupo || doGrupo(CASAS[i].grupo).every((k) => !this.e.props[k]?.casas), 'Venda as obras do grupo antes de trocar.');
    }
  }
  validarTroca(t) {
    this.validarLado(t.de, t.dou);
    this.validarLado(t.para, t.quero);
    for (const [nome, lado] of [[t.de, t.dou], [t.para, t.quero]])
      exigir(!lado.dinheiro || !this.e.dividas.some((d) => d.de === nome), 'Quem está devendo não pode dar dinheiro.');
  }
}

const ACOES = {
  rolar(m, j) {
    const { e } = m;
    exigir(e.fase === 'rolar', 'Agora não é hora de rolar os dados.');
    const d = [m.rng(6) + 1, m.rng(6) + 1];
    const dupla = d[0] === d[1];
    e.dados = d;
    e.rolarDeNovo = false;
    m.ev('dados', { quem: j.nome, dados: d });
    if (j.preso) {
      if (!dupla && j.preso < 3) { j.preso++; e.fase = 'fim'; return; }
      if (!dupla) m.cobrar(j.nome, null, REGRAS.fianca, 'Fiança');
      j.preso = 0;
      m.ev('solto', { quem: j.nome });
      return m.andar(j, d[0] + d[1]);
    }
    if (dupla && ++e.duplas === 3) return m.prender(j);
    e.rolarDeNovo = dupla;
    m.andar(j, d[0] + d[1]);
  },
  fianca(m, j) {
    exigir(m.e.fase === 'rolar' && j.preso, 'Você não está na Detenção.');
    exigir(j.saldo >= REGRAS.fianca, 'Saldo insuficiente para a fiança.');
    m.dinheiro(j.nome, null, REGRAS.fianca, 'Fiança');
    j.preso = 0;
    m.ev('solto', { quem: j.nome });
  },
  usarCarta(m, j) {
    exigir(m.e.fase === 'rolar' && j.preso, 'Você não está na Detenção.');
    exigir(j.cartas.length, 'Você não tem carta de saída.');
    m.devolverCartaLivre(j.cartas.shift());
    j.preso = 0;
    m.ev('solto', { quem: j.nome });
  },
  comprar(m, j) {
    const { e } = m;
    exigir(e.fase === 'comprar', 'Não há nada para comprar agora.');
    const casa = CASAS[j.pos];
    exigir(j.saldo >= casa.preco, 'Saldo insuficiente. Hipoteque algo ou mande a leilão.');
    m.dinheiro(j.nome, null, casa.preco, `Compra: ${casa.nome}`);
    e.props[j.pos] = { dono: j.nome, casas: 0, hipotecada: false };
    m.ev('compra', { quem: j.nome, pos: j.pos });
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
  },
  leiloar(m, j) {
    const { e } = m;
    exigir(e.fase === 'comprar', 'Não há nada para leiloar agora.');
    e.filaLeilao.push(j.pos);
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
  },
  construir(m, j, { pos }) {
    const grupo = CASAS[pos]?.grupo;
    exigir(grupo, 'Aqui não dá para construir.');
    const ps = doGrupo(grupo).map((i) => m.e.props[i]);
    exigir(ps.every((p) => p?.dono === j.nome), 'Você precisa do grupo inteiro.');
    exigir(ps.every((p) => !p.hipotecada), 'Há hipoteca neste grupo.');
    const p = m.e.props[pos];
    exigir(p.casas < 5, 'Já tem hotel aqui.');
    exigir(p.casas === Math.min(...ps.map((x) => x.casas)), 'Construa por igual no grupo.');
    const { obra } = GRUPOS[grupo];
    exigir(j.saldo >= obra, 'Saldo insuficiente.');
    m.dinheiro(j.nome, null, obra, `Obra: ${CASAS[pos].nome}`);
    p.casas++;
    m.ev('obra', { quem: j.nome, pos, casas: p.casas });
  },
  encerrarVez(m) {
    exigir(m.e.fase === 'fim', 'Termine sua jogada primeiro.');
    m.proximaVez();
  },
  // Daqui para baixo, valem fora da vez.
  venderObra(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(p?.dono === j.nome && p.casas > 0, 'Não há obra sua aqui.');
    const ps = doGrupo(CASAS[pos].grupo).map((i) => m.e.props[i]);
    exigir(p.casas === Math.max(...ps.map((x) => x.casas)), 'Venda por igual no grupo.');
    p.casas--;
    m.dinheiro(null, j.nome, GRUPOS[CASAS[pos].grupo].obra / 2, `Venda de obra: ${CASAS[pos].nome}`);
    m.ev('obra', { quem: j.nome, pos, casas: p.casas });
  },
  hipotecar(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(p?.dono === j.nome && !p.hipotecada, 'Não dá para hipotecar esta propriedade.');
    exigir(!CASAS[pos].grupo || doGrupo(CASAS[pos].grupo).every((i) => !m.e.props[i]?.casas), 'Venda as obras do grupo primeiro.');
    p.hipotecada = true;
    m.dinheiro(null, j.nome, valorHipoteca(pos), `Hipoteca: ${CASAS[pos].nome}`);
  },
  quitar(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(p?.dono === j.nome && p.hipotecada, 'Esta propriedade não está hipotecada por você.');
    exigir(j.saldo >= custoQuitar(pos), 'Saldo insuficiente.');
    p.hipotecada = false;
    m.dinheiro(j.nome, null, custoQuitar(pos), `Quitação: ${CASAS[pos].nome}`);
  },
  pagar(m, j) {
    const i = m.e.dividas.findIndex((d) => d.de === j.nome);
    exigir(i >= 0, 'Você não deve nada.');
    const d = m.e.dividas[i];
    exigir(j.saldo >= d.valor, 'Ainda falta dinheiro. Hipoteque, venda ou troque.');
    m.e.dividas.splice(i, 1);
    m.dinheiro(j.nome, d.para, d.valor, d.motivo);
  },
  falir(m, j) {
    exigir(m.e.dividas.some((d) => d.de === j.nome), 'Você não tem dívida.');
    m.falir(j);
  },
  lance(m, j, { valor }) {
    const l = m.e.leilao;
    exigir(l && m.agora < l.prazo, 'O leilão já terminou.');
    exigir(!l.passaram.includes(j.nome), 'Você já saiu deste leilão.');
    exigir(l.de !== j.nome, 'O maior lance já é seu.');
    exigir(inteiro(valor, 1, 1e6) && valor > l.lance, 'O lance precisa ser maior que o atual.');
    exigir(valor <= j.saldo, 'Saldo insuficiente.');
    Object.assign(l, { lance: valor, de: j.nome, prazo: m.agora + REGRAS.leilaoMs });
    m.ev('lance', { quem: j.nome, valor });
    if (m.leilaoAcabou()) m.fecharLeilao();
  },
  passar(m, j) {
    const l = m.e.leilao;
    exigir(l, 'Não há leilão aberto.');
    exigir(l.de !== j.nome, 'O maior lance é seu.');
    exigir(!l.passaram.includes(j.nome), 'Você já saiu deste leilão.');
    l.passaram.push(j.nome);
    if (m.leilaoAcabou()) m.fecharLeilao();
  },
  proporTroca(m, j, { para, dou, quero }) {
    const o = m.j(para);
    exigir(o && !o.falido && o !== j, 'Escolha outro jogador da partida.');
    const lado = (l) => ({ dinheiro: l?.dinheiro, cartas: l?.cartas, props: l?.props });
    const t = { id: ++m.e.seqTroca, de: j.nome, para, dou: lado(dou), quero: lado(quero) };
    m.validarTroca(t);
    exigir([t.dou, t.quero].some((l) => l.dinheiro || l.cartas || l.props.length), 'A proposta está vazia.');
    m.e.trocas = m.e.trocas.filter((x) => x.de !== j.nome);
    m.e.trocas.push(t);
    m.ev('proposta', { quem: j.nome, para });
  },
  responderTroca(m, j, { troca, aceitar }) {
    const t = m.e.trocas.find((x) => x.id === troca);
    exigir(t, 'Essa proposta não existe mais.');
    exigir(j.nome === t.para || (j.nome === t.de && aceitar !== true), 'Essa proposta não é para você.');
    m.e.trocas = m.e.trocas.filter((x) => x !== t);
    if (aceitar !== true) return m.ev('recusou', { quem: j.nome });
    m.validarTroca(t);
    const motivo = `Troca: ${t.de} e ${t.para}`;
    m.dinheiro(t.de, t.para, t.dou.dinheiro, motivo);
    m.dinheiro(t.para, t.de, t.quero.dinheiro, motivo);
    for (const [a, b, lado] of [[t.de, t.para, t.dou], [t.para, t.de, t.quero]]) {
      for (const i of lado.props) m.e.props[i].dono = b;
      m.j(b).cartas.push(...m.j(a).cartas.splice(0, lado.cartas));
    }
    m.ev('troca', { quem: t.de, para: t.para });
  },
};
const DA_VEZ = new Set(['rolar', 'fianca', 'usarCarta', 'comprar', 'leiloar', 'construir', 'encerrarVez']);
const NO_LEILAO = new Set(['lance', 'passar']);
// Estas não dependem da versão do estado: já trazem o próprio alvo (valor do lance, id da troca).
export const SEM_VERSAO = new Set(['lance', 'passar', 'responderTroca']);

const fechar = (m) => { m.arrumar(); m.e.versao++; return { estado: m.e, eventos: m.eventos }; };

export function jogar(estado, nome, acao, { rng, agora }) {
  exigir(estado?.status === 'ativa', estado?.status === 'pausada' ? 'A partida está pausada.' : 'Não há partida em andamento.');
  exigir(Object.hasOwn(ACOES, acao?.tipo), 'Ação desconhecida.');
  const m = new Mesa(estado, rng, agora);
  const j = m.j(nome);
  exigir(j && !j.falido, 'Você não está jogando esta partida.');
  const { tipo } = acao;
  exigir(!m.e.leilao || NO_LEILAO.has(tipo), 'Espere o leilão terminar.');
  if (DA_VEZ.has(tipo)) {
    exigir(m.atual === j, 'Não é a sua vez.');
    exigir(!m.e.dividas.length, 'Há uma dívida em aberto.');
  }
  if ('pos' in acao) exigir(inteiro(acao.pos, 0, 39), 'Casa inválida.');
  ACOES[tipo](m, j, acao);
  return fechar(m);
}

export function vencerPrazo(estado, { rng, agora }) {
  if (estado?.status !== 'ativa' || !estado.leilao || agora < estado.leilao.prazo) return null;
  const m = new Mesa(estado, rng, agora);
  m.fecharLeilao();
  return fechar(m);
}

export function administrar(estado, acao, { rng, agora }) {
  const aberta = estado && estado.status !== 'encerrada';
  if (acao.tipo === 'criar') {
    exigir(!aberta, 'Já existe uma partida. Encerre antes de criar outra.');
    const ps = acao.participantes;
    exigir(Array.isArray(ps) && ps.length >= 2 && ps.length <= 7 && new Set(ps).size === ps.length && ps.every((n) => NOMES.includes(n)), 'Escolha de 2 a 7 participantes.');
    return {
      eventos: [],
      estado: {
        versao: (estado?.versao ?? 0) + 1, partida: (estado?.partida ?? 0) + 1, status: 'preparada', vencedor: null,
        jogadores: embaralhar(ps, rng).map((nome) => ({ nome, saldo: REGRAS.saldoInicial, pos: 0, preso: 0, cartas: [], falido: false })),
        props: {}, vez: 0, fase: 'rolar', dados: [1, 1], duplas: 0, rolarDeNovo: false,
        dividas: [], filaLeilao: [], leilao: null, trocas: [], seqTroca: 0,
        baralhos: Object.fromEntries(Object.entries(CARTAS).map(([k, v]) => [k, embaralhar(v.map((_, i) => i), rng)])),
      },
    };
  }
  exigir(aberta, 'Não há partida aberta.');
  const m = new Mesa(estado, rng, agora);
  const { e } = m;
  if (acao.tipo === 'iniciar') {
    exigir(e.status === 'preparada', 'A partida já começou.');
    e.status = 'ativa';
    m.ev('vez', { quem: m.atual.nome });
  } else if (acao.tipo === 'pausar') {
    exigir(e.status === 'ativa', 'A partida não está em andamento.');
    e.status = 'pausada';
    if (e.leilao) e.leilao.resta = Math.max(1000, e.leilao.prazo - agora);
  } else if (acao.tipo === 'retomar') {
    exigir(e.status === 'pausada', 'A partida não está pausada.');
    e.status = 'ativa';
    if (e.leilao) { e.leilao.prazo = agora + e.leilao.resta; delete e.leilao.resta; }
  } else if (acao.tipo === 'encerrar') {
    e.status = 'encerrada';
  } else if (acao.tipo === 'corrigir') {
    const j = m.j(acao.nome);
    const motivo = typeof acao.motivo === 'string' ? acao.motivo.trim() : '';
    exigir(j && !j.falido, 'Escolha alguém da partida.');
    exigir(motivo.length >= 3 && motivo.length <= 120, 'Escreva o motivo (3 a 120 letras).');
    exigir(inteiro(acao.valor, -1e6, 1e6) && acao.valor !== 0, 'Valor inválido.');
    exigir(j.saldo + acao.valor >= 0, 'O saldo não pode ficar negativo.');
    const texto = `Correção de Miguel: ${motivo}`;
    if (acao.valor > 0) m.dinheiro(null, j.nome, acao.valor, texto); else m.dinheiro(j.nome, null, -acao.valor, texto);
  } else throw new Recusa('Ação desconhecida.');
  return fechar(m);
}
