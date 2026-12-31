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
4. **Miguel deve abrir esse endereço e entrar antes de divulgar o link.** Não há senha: quem tocar primeiro no nome Miguel vira o administrador.
5. Coloque o endereço em `docs/endereco.json` e envie para o `main`: `{ "url": "https://SEU-CODESPACE-3000.app.github.dev" }`.
6. Mande a página do Pages para o grupo.

Quando terminar, pare o codespace em <https://github.com/codespaces> e deixe a `url` vazia de novo.

## Liberar um nome

- **Os outros seis:** Miguel usa **Administrar > Liberar nome**.
- **Miguel:** só pelo terminal do codespace, com o jogo rodando:

  ```sh
  npm run liberar-miguel
  ```

  Entre de novo logo em seguida, antes de outra pessoa.

Limpar os dados do site ou usar janela anônima faz o aparelho perder o nome. Nesse caso, libere e entre de novo.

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

## Regras da casa

- Cada um começa com R$ 1.500 e ganha R$ 200 ao passar pela Largada.
- Quem não compra manda a leilão. Cada lance reinicia 20 segundos.
- Não há limite de casas e hotéis no banco.
- Hipoteca paga metade do preço; quitar custa 10% a mais.
- Propriedade hipotecada muda de dono sem taxa.
- Quem não consegue pagar pode hipotecar, vender obras, trocar ou falir.
- Falência para um jogador entrega tudo a ele. Falência para o banco leva os bens a leilão.
- Vence quem sobrar. Se Miguel encerrar antes, aparece a lista por patrimônio.

## Código

- `docs/`: o site, publicado pelo GitHub Pages. `tabuleiro.js` tem casas, preços e cartas; `motor.js`, as regras; `arte.js`, as ilustrações; `icones/`, os ícones Fluent Emoji 3D da Microsoft (licença MIT, em `icones/LICENCA.txt`); `cenas/`, o cenário, as casas e os ícones recortados das imagens que o Miguel gerou no ChatGPT; `som.js`, efeitos e música feitos na hora pelo navegador (sem arquivo de som); `app.js`, telas e animações.
- O botão **Som** liga e desliga a música e os efeitos e guarda a escolha no aparelho. A música vem ligada só no tabuleiro; o celular começa só com efeitos. O navegador libera o som depois do primeiro toque na página.
- `src/servidor.js`: sessões, permissões, transações e tempo real. Usa o mesmo `motor.js` e é ele que decide tudo.
- Cada aparelho cria uma chave aleatória, guardada só nele. O servidor guarda apenas o resumo dela.
- Quem prefere menos movimento no sistema vê só transições suaves.
- Ao mudar algo em `docs/`, troque o `?v=` em `index.html` e no começo de `app.js`: assim todo mundo recebe a versão nova sem limpar o cache.
