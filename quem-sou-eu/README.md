# Tá na Testa!

Jogo de "quem sou eu?" para 2 a 8 pessoas, direto no navegador. Todo mundo vê
a sua carta, menos você.

## Como se joga

1. Uma pessoa cria a mesa e manda o convite (link ou código de 5 letras).
2. Cada um recebe uma carta na testa. As 24 cartas possíveis ficam no seu tabuleiro.
3. Na sua vez, faça uma pergunta de sim ou não, por voz ou escrita. Os outros respondem.
4. Toque nas cartas que não podem ser você para derrubá-las.
5. Já sabe? Arrisque. Acertar vale de 5 a 10 pontos (mais cedo vale mais);
   errar estoura o seu fantoche e tira você da rodada.

## Quando termina

- **Rodada:** quando sobra no máximo uma pessoa jogando. Quem acerta ou erra não
  joga mais naquela rodada. Se todos os outros erraram ou saíram, quem sobrou
  vence e ganha 5 pontos. Com duas pessoas, o primeiro palpite sempre decide.
  A próxima começa sozinha depois de 12 segundos no placar.
- **Partida:** depois da última rodada escolhida na sala. Vence quem tiver mais
  pontos; empate divide a vitória.

## Se estiver lento

O jogo ajusta a qualidade sozinho. Em Opções (ícone no canto de cima) dá para
escolher Alto, Médio, Leve ou Sem 3D.

## Como funciona

- Não há servidor nem cadastro. O navegador de quem cria a mesa comanda a
  partida, e os outros se conectam direto a ele (WebRTC, com o serviço público
  gratuito do PeerJS para o primeiro contato).
- **Quem criou precisa manter a página aberta.** Dar F5 não perde a partida;
  sair ou fechar a aba encerra a mesa.
- A sua carta não é enviada ao seu navegador antes da hora. A exceção é o
  anfitrião, cujo navegador guarda o jogo inteiro.
- Algumas redes de empresa ou escola bloqueiam conexão direta.
- O microfone só funciona em `https://` ou em `localhost`.

## Rodar no computador

```
node .claude/static-server.js
```

Abra http://localhost:8080/quem-sou-eu/ (a barra no final é necessária).
Versão publicada, para jogar com os amigos:
https://eduardosd2003.github.io/Quebra-cabe-a/quem-sou-eu/

## Arquivos

```
js/packs.js   baralhos (fácil de editar: "emoji Nome|emoji Nome")
js/game.js    regras
js/net.js     conexão entre os jogadores
js/voice.js   chat de voz
js/scene.js   mesa em 3D: câmera, luz de vez, ponteiro
js/room.js    a sala: móveis, janela, lareira, objetos da mesa
js/flat.js    a mesma mesa sem 3D, para navegador sem WebGL
js/rack.js    o seu suporte de cartas em degraus
js/puppet.js  fantoches (modelos em models/, de Quaternius, CC0)
js/cards.js   cartas criadas por você; js/gallery.js é a tela delas
js/bots.js    bots; js/questions.js é o que eles sabem de cada carta
js/art.js     desenho das cartas; js/kit.js é a carta em 3D
js/theme.js   cores dos baralhos e personalidade dos fantoches
js/main.js    ponto de partida; telas em home, lobby, play e results.js
img/          miniaturas dos fantoches
test/         testes: node --test quem-sou-eu/test/*.test.js
              lab.html mostra a cena sozinha, sem rede
```
