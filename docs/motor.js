// Regras do jogo. Funções puras: recebem o estado, devolvem um estado novo e os eventos.
import { CASAS, GRUPOS, CARTAS, REGRAS, NOMES, LINHAS, EMPRESTIMO, parcelaDe, deSorte } from './tabuleiro.js';

export class Recusa extends Error {}
const exigir = (ok, msg) => { if (!ok) throw new Recusa(msg); };
const inteiro = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;

export const doGrupo = (grupo) => CASAS.flatMap((c, i) => (c.grupo === grupo ? [i] : []));
const BANCO = CASAS.findIndex((c) => c.tipo === 'restituicao');
// Quanto ainda falta pagar do empréstimo.
export const deveAoBanco = (j) => (j.emprestimo ? (j.emprestimo.parcelas - j.emprestimo.pagas) * j.emprestimo.parcela : 0);
const compravel = (pos) => CASAS[pos]?.preco > 0;
export const valorHipoteca = (pos) => CASAS[pos].preco / 2;
export const custoQuitar = (pos) => valorHipoteca(pos) * 6 / 5;

// Companhia cobra os dados vezes a taxa; quem tem todas cobra o dobro.
export const taxaAtual = (e, pos) => CASAS[pos].taxa * (CASAS.every((c, i) => !c.taxa || (e.props[i] && e.props[i].dono === e.props[pos]?.dono)) ? 2 : 1);

export function calcularAluguel(e, pos, somaDados) {
  const casa = CASAS[pos];
  const p = e.props[pos];
  if (!p || p.hipotecada) return 0;
  if (casa.taxa) return somaDados * taxaAtual(e, pos);
  return casa.aluguel[p.casas];
}

export function patrimonio(e, nome) {
  const j = e.jogadores.find((x) => x.nome === nome);
  return Object.entries(e.props).filter(([, p]) => p.dono === nome).reduce((s, [i, p]) =>
    s + (p.hipotecada ? valorHipoteca(i) : CASAS[i].preco) + p.casas * (GRUPOS[CASAS[i].grupo]?.obra ?? 0), j.saldo - deveAoBanco(j));
}

// Valor de tabela de um lado da troca, e quanto ele abate da dívida que um tem com o outro.
export const valorLado = (e, l) => l.dinheiro + l.cartas * REGRAS.fianca + l.props.reduce((s, i) => s + (e.props[i]?.hipotecada ? valorHipoteca(i) : CASAS[i].preco), 0);
export const dividaEntre = (e, a, b) => e.dividas.find((d) => (d.de === a && d.para === b) || (d.de === b && d.para === a));
export function abateSugerido(e, t) {
  const d = dividaEntre(e, t.de, t.para);
  if (!d) return 0;
  const [da, recebe] = d.de === t.de ? [t.dou, t.quero] : [t.quero, t.dou];
  return Math.max(0, Math.min(d.valor, valorLado(e, da) - valorLado(e, recebe)));
}

const embaralhar = (lista, rng) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const k = rng(i + 1); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
};

// Obra de outra pessoa na mesma cor não prende as minhas: a cor pode estar dividida.
export const temObra = (e, pos, dono) => !!CASAS[pos].grupo && doGrupo(CASAS[pos].grupo).some((i) => e.props[i]?.dono === dono && e.props[i].casas > 0);

class Mesa {
  constructor(estado, rng) {
    this.e = structuredClone(estado); this.rng = rng; this.eventos = [];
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
    this.e.melhoria = null;
    this.e.credito = null;
    this.e.fase = 'fim';
  }
  mover(j, destino, passos) {
    const de = j.pos;
    j.pos = destino;
    this.ev('mover', { quem: j.nome, de, para: destino, passos });
    // A parcela vence ao passar ou parar no Banco, e sai mesmo sem saldo.
    if (passos > 0 && (BANCO - de + 40) % 40 <= passos && de !== BANCO) this.parcela(j);
    if (passos > 0 && destino < de) this.dinheiro(null, j.nome, REGRAS.bonus, 'Passou pela Largada');
    this.chegar(j);
  }
  parcela(j) {
    const d = j.emprestimo;
    if (!d) return;
    d.pagas++;
    this.dinheiro(j.nome, null, d.parcela, `Empréstimo: parcela ${d.pagas} de ${d.parcelas}`);
    if (d.pagas === d.parcelas) j.emprestimo = null;
  }
  // No fim da partida, o que falta do empréstimo sai do saldo, que pode ficar negativo.
  acertar() {
    for (const j of this.vivos) {
      const falta = deveAoBanco(j);
      if (!falta) continue;
      this.dinheiro(j.nome, null, falta, 'Empréstimo: acerto no fim da partida');
      Object.assign(j, { emprestimo: null, acerto: falta });
    }
  }
  encerrar(mais = {}) {
    Object.assign(this.e, { status: 'encerrada', leilao: null, credito: null, ...mais });
    this.acertar();
  }
  // Leilão fechado: os lances ficam só no servidor. No empate, vale quem mandou primeiro.
  fecharLeilao() {
    const { e } = this; const { pos, lances } = e.leilao;
    e.leilao = null;
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
    const [quem, valor] = Object.entries(lances).filter(([n, v]) => v > 0 && !this.j(n).falido && this.j(n).saldo >= v).reduce((x, y) => (y[1] > x[1] ? y : x), [null, 0]);
    if (!quem) return this.ev('semLance', { pos });
    this.ev('arrematou', { quem, pos, valor });
    this.dinheiro(quem, null, valor, `Leilão: ${CASAS[pos].nome}`);
    e.props[pos] = { dono: quem, casas: 0, hipotecada: false };
  }
  conferirLances() { const { leilao } = this.e; if (leilao && this.vivos.every((j) => j.nome in leilao.lances)) this.fecharLeilao(); }
  andar(j, n) { this.mover(j, (j.pos + n + 40) % 40, n); }

  chegar(j) {
    const { e } = this;
    const casa = CASAS[j.pos];
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
    e.melhoria = null;
    e.credito = null;
    if (casa.tipo === 'va-detencao') return this.prender(j);
    if (casa.tipo === 'imposto') return this.cobrar(j.nome, null, casa.valor, casa.nome);
    if (casa.tipo === 'restituicao' && j.saldo < EMPRESTIMO.teto && !j.emprestimo) e.credito = true;
    if (casa.tipo === 'restituicao') return this.dinheiro(null, j.nome, casa.valor, casa.nome);
    if (casa.tipo === 'carta') { e.fase = 'carta'; return; }
    if (!compravel(j.pos)) return;
    const p = e.props[j.pos];
    if (!p) { e.fase = 'comprar'; return; }
    // Quem cai na própria rua pode subir quantos níveis quiser ali, mesmo sem a cor completa.
    if (p.dono === j.nome) { if (casa.grupo) e.melhoria = j.pos; } else this.cobrar(j.nome, p.dono, calcularAluguel(e, j.pos, e.dados[0] + e.dados[1]), `Aluguel: ${casa.nome}`);
  }

  carta(j, baralho) {
    const pilha = this.e.baralhos[baralho];
    const n = pilha.shift();
    const c = CARTAS[baralho][n];
    if (c.livre) j.cartas.push(baralho); else pilha.push(n);
    this.ev('carta', { quem: j.nome, baralho, texto: c.texto, icone: c.icone, sorte: deSorte(c), valor: c.valor ?? null, cada: c.cada ?? null });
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
    Object.assign(e, { fase: 'rolar', duplas: 0, rolarDeNovo: false, melhoria: null, credito: null, leilao: null });
    this.ev('vez', { quem: this.atual.nome });
  }
  // Completar uma linha vence. Com dívida em aberto, espera ela ser resolvida.
  conferirLinha() {
    const { e } = this;
    if (e.status !== 'ativa' || e.dividas.length) return;
    const linha = LINHAS.find(({ casas }) => e.props[casas[0]] && casas.every((i) => e.props[i]?.dono === e.props[casas[0]].dono));
    if (!linha) return;
    this.encerrar({ fase: 'fim', vencedor: e.props[linha.casas[0]].dono, linha: linha.nome, trocas: [] });
    this.ev('vitoria', { quem: e.vencedor, linha: linha.nome });
  }
  erguer(j, pos, parada = false, niveis = 1) {
    const { e } = this; const p = e.props[pos]; const custo = GRUPOS[CASAS[pos].grupo].obra * niveis;
    exigir(Object.values(e.props).reduce((s, x) => s + x.casas, niveis) <= REGRAS.pecas, 'Acabaram as casas do banco. Espere alguém vender.');
    exigir(j.saldo >= custo, 'Saldo insuficiente.');
    this.dinheiro(j.nome, null, custo, `Obra: ${CASAS[pos].nome}`);
    p.casas += niveis;
    this.ev('obra', { quem: j.nome, pos, casas: p.casas, ...(parada && { parada }) });
  }
  devolverCartaLivre(baralho) {
    this.e.baralhos[baralho].push(CARTAS[baralho].findIndex((c) => c.livre));
  }

  // Quem é retirado pelo administrador sai sem credor: tudo volta ao banco.
  falir(j, retirado = false) {
    const { e } = this;
    const credor = retirado ? null : e.dividas.find((d) => d.de === j.nome).para;
    const minhas = Object.keys(e.props).filter((i) => e.props[i].dono === j.nome);
    for (const i of minhas) {
      const p = e.props[i];
      if (p.casas) this.dinheiro(null, j.nome, (p.casas * GRUPOS[CASAS[i].grupo].obra) / 2, `Venda de obras: ${CASAS[i].nome}`);
      p.casas = 0;
      if (credor && !p.hipotecada) { p.dono = credor; continue; }
      // O banco fica com a hipotecada e repassa ao credor o que ela ainda vale.
      delete e.props[i];
      if (credor) this.dinheiro(null, credor, CASAS[i].preco - custoQuitar(i), `Venda ao banco: ${CASAS[i].nome}`);
    }
    if (j.saldo < 0) this.dinheiro(null, j.nome, -j.saldo, 'Dívida perdida pelo Banco');
    this.dinheiro(j.nome, credor, j.saldo, retirado ? 'Saiu da partida' : 'Falência');
    for (const c of j.cartas) if (credor) this.j(credor).cartas.push(c); else this.devolverCartaLivre(c);
    Object.assign(j, { cartas: [], falido: true, preso: 0, emprestimo: null }); if (retirado) j.retirado = true;
    e.dividas = e.dividas.filter((d) => d.de !== j.nome).map((d) => (d.para === j.nome ? { ...d, para: null } : d));
    e.trocas = e.trocas.filter((t) => t.de !== j.nome && t.para !== j.nome);
    this.ev('falencia', { quem: j.nome, credor, ...(retirado && { retirado }) });
    if (this.vivos.length === 1) {
      this.encerrar({ fase: 'fim', vencedor: this.vivos[0].nome, dividas: [], trocas: [] });
      this.ev('vitoria', { quem: e.vencedor });
    } else if (this.atual === j) this.proximaVez();
  }

  validarLado(nome, lado) {
    exigir(lado && inteiro(lado.dinheiro, 0, 1e6) && inteiro(lado.cartas, 0, 2) && Array.isArray(lado.props) && lado.props.length <= 28, 'Proposta inválida.');
    exigir(new Set(lado.props).size === lado.props.length, 'Propriedade repetida na proposta.');
    const j = this.j(nome);
    exigir(!lado.dinheiro || j.saldo >= lado.dinheiro, `${nome} não tem esse dinheiro.`);
    exigir(j.cartas.length >= lado.cartas, `${nome} não tem essa carta.`);
    for (const i of lado.props) {
      exigir(inteiro(i, 0, 39) && this.e.props[i]?.dono === nome, `${nome} não é dono de uma das propriedades.`);
      exigir(!temObra(this.e, i, nome), 'Venda as obras do grupo antes de trocar.');
    }
  }
  validarTroca(t) {
    this.validarLado(t.de, t.dou);
    this.validarLado(t.para, t.quero);
    for (const [lado, volta] of [[t.dou, t.quero], [t.quero, t.dou]])
      exigir(!lado.dinheiro || volta.props.length || volta.cartas, 'Não vale dar nem emprestar dinheiro. Peça algo em troca.');
    for (const [nome, lado] of [[t.de, t.dou], [t.para, t.quero]])
      exigir(!lado.dinheiro || !this.e.dividas.some((d) => d.de === nome), 'Quem está devendo não pode dar dinheiro.');
    if (!t.abate) return;
    const d = dividaEntre(this.e, t.de, t.para);
    exigir(d && d.valor >= t.abate, 'A dívida mudou. Faça outra proposta.');
    const dado = d.de === t.de ? t.dou : t.quero;
    exigir(dado.props.length || dado.cartas, 'Para abater a dívida, quem deve precisa dar propriedade ou carta.');
  }
}

const ACOES = {
  rolar(m, j) {
    const { e } = m;
    exigir(e.fase === 'rolar', 'Agora não é hora de rolar os dados.');
    exigir(!(j.preso >= 3), 'Última rodada na Detenção: pague para sair.');
    const d = [m.rng(6) + 1, m.rng(6) + 1];
    const dupla = d[0] === d[1];
    e.dados = d;
    e.rolarDeNovo = false;
    m.ev('dados', { quem: j.nome, dados: d });
    if (j.preso) {
      if (!dupla) { j.preso++; e.fase = 'fim'; return; }
      j.preso = 0;
      m.ev('solto', { quem: j.nome });
      return m.andar(j, d[0] + d[1]);
    }
    if (dupla && ++e.duplas === 3) return m.prender(j);
    e.rolarDeNovo = dupla;
    m.andar(j, d[0] + d[1]);
  },
  virarCarta(m, j) {
    const { e } = m;
    exigir(e.fase === 'carta', 'Não há carta para virar agora.');
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
    m.carta(j, CASAS[j.pos].baralho);
  },
  pagarFianca(m, j) {
    exigir(m.e.fase === 'rolar' && j.preso, 'Você não está na Detenção.');
    m.cobrar(j.nome, null, REGRAS.fianca, 'Saída da Detenção');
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
    exigir(j.saldo >= casa.preco, 'Saldo insuficiente. Hipoteque algo ou não compre.');
    m.dinheiro(j.nome, null, casa.preco, `Compra: ${casa.nome}`);
    e.props[j.pos] = { dono: j.nome, casas: 0, hipotecada: false };
    m.ev('compra', { quem: j.nome, pos: j.pos });
    e.fase = e.rolarDeNovo ? 'rolar' : 'fim';
  },
  // Quem não compra leva a propriedade a leilão. Todos podem dar lance, inclusive quem recusou.
  recusar(m, j) {
    const { e } = m;
    exigir(e.fase === 'comprar', 'Não há nada para recusar agora.');
    e.fase = 'leilao';
    e.leilao = { id: e.versao + 1, pos: j.pos, lances: {} };
    m.ev('leilao', { quem: j.nome, pos: j.pos });
  },
  // Um lance por pessoa, sem troca. Zero é não participar.
  lance(m, j, { leilao, valor }) {
    const l = m.e.leilao;
    exigir(l && l.id === leilao, 'Este leilão já acabou.');
    exigir(!(j.nome in l.lances), 'Você já respondeu a este leilão.');
    exigir(inteiro(valor, 0, 1e7), 'Lance inválido.');
    exigir(!valor || valor <= j.saldo, 'O lance não pode passar do seu saldo.');
    l.lances[j.nome] = valor;
    m.conferirLances();
  },
  emprestar(m, j, { valor }) {
    exigir(m.e.credito && j.pos === BANCO && !j.emprestimo, `O Banco só empresta a quem para nele com menos de R$ ${EMPRESTIMO.teto.toLocaleString('pt-BR')} e sem outro empréstimo.`);
    exigir(typeof valor === 'number' && Object.hasOwn(EMPRESTIMO.planos, valor), 'Escolha um dos valores do Banco.');
    j.emprestimo = { valor, parcela: parcelaDe(valor), parcelas: EMPRESTIMO.planos[valor], pagas: 0 };
    m.e.credito = null;
    m.ev('emprestimo', { quem: j.nome, valor });
    m.dinheiro(null, j.nome, valor, 'Empréstimo do Banco');
  },
  melhorar(m, j, { niveis = 1 }) {
    const pos = m.e.melhoria; const p = m.e.props[pos];
    exigir(Number.isInteger(pos) && pos === j.pos && p?.dono === j.nome, 'Só dá para melhorar ao cair na sua própria rua.');
    exigir(!p.hipotecada, 'Quite a hipoteca antes de melhorar.');
    exigir(p.casas < 5, 'Já tem hotel aqui.');
    exigir(Number.isInteger(niveis) && niveis >= 1 && p.casas + niveis <= 5, 'Escolha até o hotel.');
    m.erguer(j, pos, true, niveis);
  },
  encerrarVez(m) {
    exigir(m.e.fase === 'fim', 'Termine sua jogada primeiro.');
    m.proximaVez();
  },
  // Daqui para baixo, valem fora da vez.
  venderObra(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(p?.dono === j.nome && p.casas > 0, 'Não há obra sua aqui.');
    const ps = doGrupo(CASAS[pos].grupo).map((i) => m.e.props[i]).filter((x) => x?.dono === j.nome);
    exigir(p.casas === Math.max(...ps.map((x) => x.casas)), 'Venda por igual no grupo.');
    p.casas--;
    m.dinheiro(null, j.nome, GRUPOS[CASAS[pos].grupo].obra / 2, `Venda de obra: ${CASAS[pos].nome}`);
    m.ev('obra', { quem: j.nome, pos, casas: p.casas });
  },
  hipotecar(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(p?.dono === j.nome && !p.hipotecada, 'Não dá para hipotecar esta propriedade.');
    exigir(!temObra(m.e, pos, j.nome), 'Venda as obras do grupo primeiro.');
    p.hipotecada = true;
    m.dinheiro(null, j.nome, valorHipoteca(pos), `Hipoteca: ${CASAS[pos].nome}`);
  },
  venderBanco(m, j, { pos }) {
    const p = m.e.props[pos];
    exigir(m.e.dividas.some((d) => d.de === j.nome), 'O banco só compra de quem está devendo.');
    exigir(p?.dono === j.nome && !p.hipotecada, 'Não dá para vender esta propriedade ao banco.');
    exigir(!temObra(m.e, pos, j.nome), 'Venda as obras do grupo primeiro.');
    delete m.e.props[pos];
    m.dinheiro(null, j.nome, CASAS[pos].preco, `Venda ao banco: ${CASAS[pos].nome}`);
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
  proporTroca(m, j, { para, dou, quero, abate }) {
    const o = m.j(para);
    exigir(o && !o.falido && o !== j, 'Escolha outro jogador da partida.');
    const lado = (l) => ({ dinheiro: l?.dinheiro, cartas: l?.cartas, props: l?.props });
    const t = { id: ++m.e.seqTroca, de: j.nome, para, dou: lado(dou), quero: lado(quero) };
    m.validarLado(t.de, t.dou); m.validarLado(t.para, t.quero);
    // Entre quem deve e quem recebe, a propriedade entregue paga a dívida. O valor pode ser combinado.
    t.abate = abate ?? abateSugerido(m.e, t);
    exigir(inteiro(t.abate, 0, 1e7), 'Valor inválido para a dívida.');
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
    if (aceitar !== true) return m.ev('recusou', { quem: j.nome, de: t.de, para: t.para });
    m.validarTroca(t);
    const motivo = `Troca: ${t.de} e ${t.para}`;
    m.dinheiro(t.de, t.para, t.dou.dinheiro, motivo);
    m.dinheiro(t.para, t.de, t.quero.dinheiro, motivo);
    for (const [a, b, lado] of [[t.de, t.para, t.dou], [t.para, t.de, t.quero]]) {
      for (const i of lado.props) m.e.props[i].dono = b;
      m.j(b).cartas.push(...m.j(a).cartas.splice(0, lado.cartas));
    }
    const d = t.abate ? dividaEntre(m.e, t.de, t.para) : null;
    if (d) { d.valor -= t.abate; if (!d.valor) m.e.dividas = m.e.dividas.filter((x) => x !== d); }
    m.ev('troca', { quem: t.de, para: t.para, dou: t.dou, quero: t.quero, ...(d && { abate: t.abate, devedor: d.de, resta: d.valor }) });
  },
};
const DA_VEZ = new Set(['rolar', 'virarCarta', 'pagarFianca', 'usarCarta', 'comprar', 'recusar', 'melhorar', 'emprestar', 'quitar', 'encerrarVez']);
// Não depende da versão do estado: já traz o próprio alvo.
export const SEM_VERSAO = new Set(['responderTroca', 'lance']);

const fechar = (m) => { m.e.versao++; return { estado: m.e, eventos: m.eventos }; };

export function jogar(estado, nome, acao, { rng }) {
  exigir(estado?.status === 'ativa', estado?.status === 'pausada' ? 'A partida está pausada.' : 'Não há partida em andamento.');
  exigir(Object.hasOwn(ACOES, acao?.tipo), 'Ação desconhecida.');
  const m = new Mesa(estado, rng);
  const j = m.j(nome);
  exigir(j && !j.falido, 'Você não está jogando esta partida.');
  const { tipo } = acao;
  exigir(m.e.fase !== 'leilao' || tipo === 'lance', 'Espere o leilão acabar.');
  if (DA_VEZ.has(tipo)) {
    exigir(m.atual === j, 'Não é a sua vez.');
    exigir(!m.e.dividas.length, 'Há uma dívida em aberto.');
  }
  if ('pos' in acao) exigir(inteiro(acao.pos, 0, 39), 'Casa inválida.');
  ACOES[tipo](m, j, acao);
  // Proposta que abatia uma dívida já paga não serve mais.
  m.e.trocas = m.e.trocas.filter((t) => !t.abate || dividaEntre(m.e, t.de, t.para)?.valor >= t.abate);
  m.conferirLinha();
  return fechar(m);
}

// O tempo acabou: o leilão fecha com os lances que tem, ou a jogada parada se resolve sozinha.
export function esgotar(estado, { rng }) {
  exigir(estado?.status === 'ativa' && (estado.leilao || !estado.dividas.length), 'Nada a resolver.');
  const m = new Mesa(estado, rng); const { e } = m; const j = m.atual;
  if (e.leilao) m.fecharLeilao();
  else {
    m.ev('tempo', { quem: j.nome, fase: e.fase });
    if (e.fase === 'comprar') ACOES.recusar(m, j);
    else if (e.fase === 'carta') ACOES.virarCarta(m, j);
    else { if (e.fase === 'rolar' && j.preso && j.preso < 3) j.preso++; m.proximaVez(); }
  }
  m.conferirLinha();
  return fechar(m);
}

export function administrar(estado, acao, { rng }) {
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
        dividas: [], trocas: [], seqTroca: 0, auto: estado?.auto !== false,
        baralhos: Object.fromEntries(Object.entries(CARTAS).map(([k, v]) => [k, embaralhar(v.map((_, i) => i), rng)])),
      },
    };
  }
  exigir(aberta, 'Não há partida aberta.');
  const m = new Mesa(estado, rng);
  const { e } = m;
  if (acao.tipo === 'iniciar') {
    exigir(e.status === 'preparada', 'A partida já começou.');
    e.status = 'ativa';
    m.ev('vez', { quem: m.atual.nome });
  } else if (acao.tipo === 'pausar') {
    exigir(e.status === 'ativa', 'A partida não está em andamento.');
    e.status = 'pausada';
  } else if (acao.tipo === 'retomar') {
    exigir(e.status === 'pausada', 'A partida não está pausada.');
    e.status = 'ativa';
  } else if (acao.tipo === 'encerrar') {
    m.encerrar();
  } else if (acao.tipo === 'automatico') {
    exigir(typeof acao.ligado === 'boolean', 'Escolha ligar ou desligar.');
    e.auto = acao.ligado;
  } else if (acao.tipo === 'retirar') {
    const j = m.j(acao.nome);
    exigir(j && !j.falido, 'Escolha alguém da partida.');
    if (e.status === 'preparada') {
      exigir(e.jogadores.length > 2, 'Precisam sobrar pelo menos 2 pessoas.');
      e.jogadores = e.jogadores.filter((x) => x !== j);
    } else { if (e.leilao) delete e.leilao.lances[j.nome]; m.falir(j, true); m.conferirLances(); m.conferirLinha(); }
  } else if (acao.tipo === 'corrigir') {
    const j = m.j(acao.nome);
    const motivo = typeof acao.motivo === 'string' ? acao.motivo.trim() : '';
    exigir(j && !j.falido, 'Escolha alguém da partida.');
    exigir(motivo.length >= 3 && motivo.length <= 120, 'Escreva o motivo (3 a 120 letras).');
    exigir(inteiro(acao.valor, -1e6, 1e6) && acao.valor !== 0, 'Valor inválido.');
    exigir(acao.valor > 0 || j.saldo + acao.valor >= 0, 'O saldo não pode ficar negativo.');
    const texto = `Correção de Miguel: ${motivo}`;
    if (acao.valor > 0) m.dinheiro(null, j.nome, acao.valor, texto); else m.dinheiro(j.nome, null, -acao.valor, texto);
  } else throw new Recusa('Ação desconhecida.');
  return fechar(m);
}
