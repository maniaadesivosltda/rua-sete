# Rua Sete

Jogo de tabuleiro online, em tempo real, para Miguel, Bruno, Carol, Douglas, Maressa, Daniel e Geovana. Nomes, textos e arte são originais.

Não há dependências: só Node 24 ou mais novo.

## Onde roda

- **GitHub Pages** (`docs/`): o site inteiro. Ele só serve arquivos, então não consegue guardar saldo nem decidir jogadas.
- **Servidor do jogo**: roda em um PC, com túnel público, ou no GitHub Codespaces.

Limites do Codespaces:

- A conta pessoal grátis tem 120 horas de núcleo por mês (cerca de 60 horas na máquina de 2 núcleos).
- Ele para depois de um tempo sem uso: 30 minutos por padrão, 4 horas se criado com `--idle-timeout 240m`. Só o terminal conta como uso, as jogadas não.
- Cada sessão dura no máximo 12 horas. A partida fica salva quando ele para.
- Depois de 30 dias parado, o codespace é apagado, com a partida.
- Os termos do GitHub não permitem usar Codespaces para hospedar aplicação em produção. Use só para uma partida de teste entre amigos e pare no fim.

## Publicar a partir de um PC

```sh
npm run ligar
```

O comando liga o jogo, abre um endereço público pelo túnel gratuito [localhost.run](https://localhost.run) e atualiza a página do grupo. Precisa do `ssh` e do `gh` logado em conta com acesso ao repositório.

- **Miguel deve entrar antes de divulgar o link.** Não há senha.
- O PC precisa ficar ligado, sem dormir.
- O endereço grátis muda de tempos em tempos. Por isso o comando abre dois túneis: quando um troca, os aparelhos passam para o outro e mantêm o nome. Os endereços atuais ficam no ramo `endereco`. Divulgue sempre a página do grupo, nunca o endereço do túnel.
- Ctrl+C desliga tudo e fecha a página.

## Publicar pelo Codespaces

1. Crie o codespace: `gh codespace create -R maniaadesivosltda/rua-sete -b main --idle-timeout 240m`, ou no site, em **Code > Codespaces > Create codespace on main**. O jogo inicia sozinho. O registro fica em `/tmp/rua-sete.log`; se precisar, rode `npm start`.
2. Na aba **PORTS**, clique com o botão direito na porta 3000 e escolha **Port Visibility > Public**. Confira isso toda vez que reabrir o codespace.
3. Copie o endereço da porta 3000, que termina em `-3000.app.github.dev`.
4. **Miguel deve abrir esse endereço e entrar antes de divulgar o link.** Não há senha: quem tocar no nome Miguel vira administrador.
5. Coloque o endereço em `docs/endereco.json` e envie para o `main`: `{ "url": "https://SEU-CODESPACE-3000.app.github.dev" }`.
6. Mande a página do Pages para o grupo.

Quando terminar, pare o codespace em <https://github.com/codespaces> e deixe a `url` vazia de novo.

## Nomes e aparelhos

- Cada nome pode estar em mais de um aparelho ao mesmo tempo. Nenhum nome fica bloqueado.
- **Trocar nome**, no cartão do saldo, volta para a escolha de nomes.
- **Minha cor**, no mesmo cartão, troca a cor do peão, das propriedades e do placar para todos. Cor de outra pessoa não pode ser escolhida; vale também nas próximas partidas (`PALETA` em `tabuleiro.js`).
- **Atenção:** quem tiver o link pode entrar como qualquer pessoa, inclusive Miguel, que administra a partida.
- **Administrar > Desconectar aparelhos** tira todos os aparelhos de um nome. Em **Meus outros aparelhos**, só fica o que deu a ordem.
- **Administrar > Retirar da partida** tira alguém do jogo; propriedades e dinheiro voltam ao banco.
- Para desconectar todos os aparelhos do Miguel, no terminal da máquina do jogo:

  ```sh
  npm run liberar-miguel
  ```

Limpar os dados do site ou usar janela anônima faz o aparelho esquecer o nome. É só entrar de novo.

## Rodar no computador

```sh
npm start
npm test
```

O jogo abre em <http://localhost:3000>. A partida fica em `dados/jogo.db`, fora do Git. Para começar do zero, pare o servidor e apague a pasta `dados`.

Variáveis opcionais: `PORT` (3000), `HOST` (127.0.0.1) e `BANCO` (`dados/jogo.db`).

## Mesa e controle

- **Miguel** vê a mesa, feita para uma tela grande. Zoom pelos botões, pela rodinha, por pinça ou pelas teclas `+`, `-` e `0`. Arraste para mover. **Seguir peão** acompanha a jogada.
- **Os outros** usam o celular como controle: saldo, jogada da vez, suas casas e jogadores.
- No monitor, o controle fica ao lado do tabuleiro. **Esconder controle** (ou a tecla `C`) liga e desliga; escondido, o botão fica amarelo quando a partida espera por você.
- No celular, **Ver tabuleiro** e **Usar como controle** trocam o modo.

## Regras

Seguem o manual do Super Banco Imobiliário (o da maquininha), com nomes, preços e textos próprios. A Detenção, as cartas e a vitória por linha são regras da turma.

- Cada um começa com R$ 25.000 e ganha R$ 2.000 ao passar pela Largada, como no manual. Preços, aluguéis e obras usam a tabela do jogo clássico vezes 10, para combinar com essa escala; o manual não traz a tabela.
- Quem cai em propriedade vaga compra ou leva a leilão. **Leilão fechado**: cada um tem 40 segundos para dar um lance só, que fica no servidor; ninguém vê o valor dos outros, nem o Miguel na tela. O maior leva, no empate vale quem mandou primeiro, e a mesa anuncia quem ganhou e por quanto. Acaba antes se todos responderem. Sem lance, continua vaga.
- **Banco** (antiga Restituição): quem para recebe R$ 2.000. Quem chega com menos de R$ 5.000 pode pedir R$ 5.000 (5 parcelas) ou R$ 10.000 (10 parcelas), com 7% de juros: R$ 1.070 cada vez que passar pelo Banco, a partir da volta seguinte, parando ou não. A parcela sai mesmo sem saldo, que pode ficar negativo. No fim da partida, o que falta é descontado do saldo. Um empréstimo por vez (`EMPRESTIMO` em `tabuleiro.js`).
- O aluguel é o do título. O banco tem 80 peças; cada rua vai até 4 casas e um hotel.
- São 6 companhias: cobram os dados vezes a taxa (R$ 500 os transportes, R$ 400 os serviços), e o dobro de quem tem as 6. As taxas não estão no manual.
- **Construir só onde caiu:** quem para na própria rua pode subir ali quantos níveis quiser, até o hotel, pagando cada um. Ter a cor completa não muda nada: as outras ruas esperam a vez delas. É regra da turma.
- Hipoteca paga metade do preço; recuperar custa 20% a mais, só na própria vez.
- Detenção: até 3 rodadas. Em cada uma a pessoa paga R$ 500 e sai, ou fica e tenta uma dupla, que solta de graça. Na 3ª é obrigada a pagar. A carta de saída vale em qualquer uma.
- Sorte ou Azar: a pessoa da vez aperta **Virar carta**. São 32: sorte costuma trazer dinheiro dos outros jogadores; azar costuma ser imposto. A cena da carta tem profundidade: mexe ao inclinar o celular ou mover o cursor. No iPhone, a pessoa precisa permitir o sensor de movimento.
- Quem deve pode vender obras pela metade, hipotecar, negociar ou vender a propriedade ao banco pelo preço do tabuleiro.
- **Pagar com propriedade:** numa troca entre quem deve e quem recebe, a propriedade abate a dívida pelo valor de tabela, ou por outro valor que os dois combinarem. O que sobrar, a pessoa paga em dinheiro.
- Não vale dar nem emprestar dinheiro: troca com dinheiro precisa de propriedade ou carta em volta.
- Falência: o credor fica com o dinheiro e as propriedades livres; as hipotecadas voltam ao banco, que repassa o que ainda valem. Se a dívida é com o banco, tudo volta a ficar vago.
- **Jogada automática:** quem demora 40 segundos perde a vez (`LIMITE_VEZ` em `tabuleiro.js`). Na compra, a propriedade vai a leilão; na carta, ela vira sozinha. Miguel liga e desliga em **Administrar**. Não corre com dívida em aberto, em pausa nem sem ninguém conectado, e para depois de uma volta inteira sem ninguém jogar.
- **Reagir** manda um emote animado para todos ou para uma pessoa. O servidor aceita um a cada 6 segundos por nome (`EMOTES` e `PAUSA_EMOTE` em `tabuleiro.js`).
- A cor da propriedade indica o aluguel, do mais barato ao mais caro: azul-claro, azul, verde-água, verde, amarelo, laranja, vermelho e preto.
- Cada cor tem um símbolo, e cada casa do tabuleiro mostra o dono (cor e iniciais) e o nível da obra (1 a 4, ou H de hotel).
- **Ranking por saldo**: o dinheiro na mão em destaque, verde quando sobe e vermelho quando cai. O total, em letra pequena, soma propriedades (a hipotecada vale metade) e obras.
- Vence quem completar uma linha (todas as propriedades de um lado do tabuleiro, de canto a canto; `LINHAS` em `tabuleiro.js`) ou quem sobrar. Com dívida em aberto, a vitória por linha espera ela ser resolvida. Se Miguel encerrar antes, aparece a lista por patrimônio.

## Código

- `docs/`: o site, publicado pelo GitHub Pages. `tabuleiro.js` tem casas, preços e cartas; `motor.js`, as regras; `arte.js`, as ilustrações; `icones/`, os ícones Fluent Emoji 3D da Microsoft (licença MIT, em `icones/LICENCA.txt`); `cenas/`, o cenário, as casas e os ícones recortados das imagens que o Miguel gerou no ChatGPT; `som.js`, efeitos e música feitos na hora pelo navegador (sem arquivo de som); `app.js`, telas e animações.
- O botão **Som** liga e desliga a música e os efeitos e guarda a escolha no aparelho. A música vem ligada só no tabuleiro; o celular começa só com efeitos. O navegador libera o som depois do primeiro toque na página.
- Animações seguem a preferência de menos movimento do sistema; **Som > Animações** liga ou desliga só no jogo. Dinheiro que entra e sai anima e toca som no aparelho de quem recebeu ou pagou, e no tabuleiro.
- `src/servidor.js`: sessões, permissões, transações e tempo real. Usa o mesmo `motor.js` e é ele que decide tudo.
- Cada aparelho cria uma chave aleatória, guardada só nele. O servidor guarda apenas o resumo dela.
- Quem prefere menos movimento no sistema vê só transições suaves.
- Ao mudar algo em `docs/`, troque o `?v=` em `index.html` e no começo de `app.js`: assim todo mundo recebe a versão nova sem limpar o cache. A página aberta confere a cada minuto e recarrega sozinha.
