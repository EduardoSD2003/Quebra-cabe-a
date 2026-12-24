// O que os bots sabem sobre cada carta. Por baralho, uma pergunta por linha:
//   pergunta ~ palavras que a identificam (regex, sem acento) ~ cartas com resposta "sim" ~ cartas "mais ou menos"
// Um "!" antes da lista inverte: as cartas citadas são as de resposta "não".
import { PACKS } from './packs.js';

const RAW = {
  animais: `
Eu sei voar? ~ \\bvo(ar|o)\\b|\\basas?\\b ~ Coruja, Papagaio, Borboleta, Abelha, Morcego ~ Galinha, Pato
Eu vivo na água? ~ \\bagua\\b|\\bmar\\b|\\bnad(o|ar)\\b ~ Tubarão, Golfinho, Baleia, Polvo, Caranguejo ~ Sapo, Tartaruga, Jacaré, Pinguim, Pato
Eu tenho quatro patas? ~ quatro patas|4 patas ~ Cachorro, Gato, Elefante, Leão, Tigre, Girafa, Cavalo, Vaca, Porco, Ovelha, Coelho, Urso, Panda, Coala, Sapo, Tartaruga, Jacaré, Rato, Raposa, Preguiça ~ Macaco
Eu sou mamífero? ~ mamifero|\\bmamo\\b ~ !Sapo, Tartaruga, Cobra, Jacaré, Tubarão, Polvo, Caranguejo, Pinguim, Coruja, Papagaio, Galinha, Pato, Borboleta, Abelha, Formiga
Eu tenho penas? ~ \\bpenas?\\b|\\bave\\b|passaro|\\bbico\\b ~ Pinguim, Coruja, Papagaio, Galinha, Pato
Eu sou maior que uma pessoa? ~ \\bmaior\\b|\\bgrande\\b|enorme ~ Elefante, Leão, Tigre, Girafa, Cavalo, Vaca, Urso, Jacaré, Tubarão, Golfinho, Baleia ~ Panda
Eu moro em fazenda? ~ fazenda|\\bsitio\\b ~ Cavalo, Vaca, Porco, Ovelha, Galinha, Pato ~ Cachorro, Gato, Coelho
Eu posso ser perigoso para uma pessoa? ~ perigos|\\bferoz|\\bataco ~ Elefante, Leão, Tigre, Urso, Cobra, Jacaré, Tubarão ~ Abelha, Polvo, Panda
Eu sou bicho de estimação? ~ estimacao|\\bpet\\b|domestic ~ Cachorro, Gato, Coelho ~ Papagaio, Tartaruga, Rato
Eu tenho listras ou manchas? ~ listra|mancha|pintas ~ Tigre, Girafa, Vaca, Panda ~ Abelha, Cachorro, Gato`,
  comidas: `
Eu sou doce? ~ \\bdoce|acucar|sobremesa ~ Chocolate, Sorvete, Rosquinha, Biscoito, Bolo, Torta, Pudim, Bala, Pirulito, Mel ~ Panqueca, Croissant, Café, Leite
Eu levo carne? ~ \\bcarne ~ Hambúrguer, Cachorro-quente, Bacon, Frango assado, Churrasco ~ Taco, Sanduíche, Pizza, Sopa
Eu sou servido quente? ~ \\bquente ~ Pizza, Hambúrguer, Cachorro-quente, Batata frita, Macarrão, Bacon, Frango assado, Churrasco, Arroz, Sopa, Café, Panqueca, Taco ~ Ovo, Pão, Pipoca, Croissant, Torta, Leite
Eu sou uma bebida? ~ bebida|\\bbeb(er|ido|e)\\b|liquido ~ Café, Leite ~ Sopa
Eu levo pão ou massa? ~ \\bpao\\b|\\bmassa\\b|\\bfarinha|\\btrigo ~ Pizza, Hambúrguer, Cachorro-quente, Macarrão, Sanduíche, Pão, Rosquinha, Biscoito, Bolo, Torta, Croissant, Panqueca, Taco
Eu sou comido com a mão? ~ com as? maos? ~ Pizza, Hambúrguer, Cachorro-quente, Batata frita, Taco, Sanduíche, Pão, Pipoca, Chocolate, Rosquinha, Biscoito, Bala, Pirulito, Croissant ~ Queijo, Sushi, Sorvete, Bolo
Eu sou comum no café da manhã? ~ cafe da manha ~ Pão, Queijo, Ovo, Café, Leite, Croissant, Panqueca, Mel ~ Bacon, Bolo, Biscoito, Sanduíche`,
  hortifruti: `
Eu sou uma fruta? ~ \\bfruta ~ Maçã, Banana, Uva, Melancia, Morango, Abacaxi, Manga, Laranja, Limão, Pera, Pêssego, Cereja, Kiwi, Coco, Abacate, Melão ~ Tomate, Pepino, Berinjela, Pimenta
Eu sou vermelho por fora? ~ vermelh ~ Maçã, Morango, Cereja, Tomate, Pimenta ~ Uva, Manga, Pêssego
Eu sou verde por fora? ~ \\bverde ~ Melancia, Limão, Pera, Kiwi, Abacate, Brócolis, Alface, Pepino ~ Coco, Uva, Maçã, Melão, Manga, Milho
Eu cresço debaixo da terra? ~ terra|\\braiz ~ Cenoura, Batata, Cebola, Alho, Amendoim, Batata-doce
Eu tenho casca que se joga fora? ~ \\bcasca ~ Banana, Melancia, Abacaxi, Manga, Laranja, Limão, Kiwi, Coco, Abacate, Melão, Cebola, Alho, Amendoim, Milho ~ Batata, Batata-doce, Cenoura, Pepino
Eu sou maior que uma mão fechada? ~ \\bmaior\\b|\\bgrande ~ Melancia, Abacaxi, Coco, Melão, Alface, Berinjela, Milho, Brócolis, Pepino, Banana, Abacate, Manga ~ Batata-doce, Cenoura, Laranja
Eu sou azedo ou ardido? ~ azed|ardid|\\bardo|picante ~ Limão, Cebola, Alho, Pimenta, Abacaxi, Kiwi ~ Laranja, Morango, Uva
Eu tenho caroço grande? ~ caroco ~ Manga, Pêssego, Cereja, Abacate`,
  brasil: `
Eu sou de comer ou beber? ~ \\bcom(er|ida|ido)\\b|\\bbeb(er|ida)\\b|aliment ~ Pão de queijo, Brigadeiro, Feijoada, Pastel, Coxinha, Açaí, Farofa, Caipirinha, Guaraná, Chimarrão, Pamonha, Água de coco
Eu sou uma bebida? ~ bebida|\\bbeber\\b ~ Caipirinha, Guaraná, Chimarrão, Água de coco ~ Açaí
Eu sou um animal? ~ \\banimal|\\bbicho ~ Onça-pintada, Capivara, Tucano, Boto-cor-de-rosa ~ Lobisomem
Eu sou um lugar? ~ \\blugar|\\bponto turistico ~ Pão de Açúcar, Cristo Redentor, Amazônia, Cataratas do Iguaçu, Praia lotada ~ Escola de samba
Eu faço parte do folclore? ~ folclore|\\blenda ~ Saci, Lobisomem, Boto-cor-de-rosa
Eu sou uma festa ou diversão? ~ \\bfesta|diversao|brinca ~ Carnaval, Festa junina, Escola de samba, Capoeira, Futebol de várzea, Pipa, Novela, Jogo do bicho, Praia lotada ~ Berimbau
Eu tenho a ver com música? ~ musica|\\bdanca ~ Carnaval, Festa junina, Escola de samba, Capoeira, Berimbau
Eu sou frito? ~ \\bfrit ~ Pastel, Coxinha
Eu sirvo para transportar pessoas? ~ transport|veiculo ~ Kombi, Jangada, Motoboy
Eu fico no Rio de Janeiro? ~ rio de janeiro|\\bcarioca ~ Pão de Açúcar, Cristo Redentor ~ Praia lotada, Escola de samba, Carnaval`,
  profissoes: `
Eu uso uniforme ou roupa especial? ~ uniforme|roupa ~ Médica, Cozinheiro, Policial, Bombeira, Pedreiro, Mecânico, Astronauta, Piloto, Juíza, Cientista, Palhaço, Dentista, Veterinária, Carteiro, Padeiro, Eletricista, Dançarina, Garçom ~ Encanador, Cabeleireiro
Eu trabalho com saúde? ~ \\bsaude|hospital|\\bcuro ~ Médica, Dentista, Veterinária ~ Bombeira, Cientista
Eu trabalho com arte ou espetáculo? ~ \\barte|artista|espetaculo|\\bpalco ~ Pintor, Cantora, Palhaço, Fotógrafo, Dançarina ~ Costureira
Eu trabalho com comida? ~ comida|\\bcozinh ~ Cozinheiro, Padeiro, Garçom ~ Fazendeiro, Pescador
Eu dirijo ou piloto alguma coisa? ~ dirij|dirig|pilot|veiculo ~ Astronauta, Piloto, Taxista, Caminhoneiro ~ Policial, Bombeira, Fazendeiro, Carteiro, Pescador
Eu conserto ou construo coisas? ~ consert|constru ~ Pedreiro, Mecânico, Eletricista, Encanador ~ Programador, Costureira
Eu corro perigo no trabalho? ~ perig|\\brisco ~ Policial, Bombeira, Astronauta, Eletricista ~ Piloto, Pedreiro, Detetive, Caminhoneiro, Pescador, Jornalista
Eu preciso de faculdade? ~ faculdade|\\bestud ~ Médica, Professora, Juíza, Cientista, Dentista, Veterinária ~ Astronauta, Piloto, Jornalista, Programador
Eu trabalho ao ar livre? ~ ar livre|na rua ~ Policial, Bombeira, Fazendeiro, Pedreiro, Taxista, Caminhoneiro, Carteiro, Pescador ~ Fotógrafo, Jornalista, Detetive, Pintor, Eletricista`,
  casa: `
Eu fico no banheiro? ~ banheiro ~ Privada, Chuveiro, Banheira, Papel higiênico, Sabonete, Escova de dente ~ Espelho, Lixeira, Cesto de roupa
Eu fico na cozinha? ~ cozinha ~ Frigideira, Garfo, Faca, Colher, Geladeira, Esponja ~ Lixeira, Cadeira, Tesoura
Eu uso eletricidade? ~ eletric|energia|tomada|bateria|\\bpilha ~ Televisão, Chuveiro, Lâmpada, Despertador, Celular, Notebook, Videogame, Geladeira
Eu caibo no bolso? ~ \\bbolso|\\bpequen ~ Sabonete, Escova de dente, Chave, Celular ~ Vela, Lâmpada, Garfo, Colher, Esponja
Eu sou um móvel? ~ \\bmovel ~ Sofá, Cama, Cadeira ~ Espelho, Geladeira
Eu sirvo para limpar? ~ \\blimp|higiene ~ Vassoura, Papel higiênico, Sabonete, Esponja, Escova de dente ~ Chuveiro, Banheira
Eu tenho tela? ~ \\btela ~ Televisão, Celular, Notebook ~ Videogame, Despertador
Eu posso cortar ou machucar? ~ \\bcort|machuc|afiad ~ Faca, Tesoura, Martelo, Garfo ~ Espelho, Vela, Frigideira
Eu sou maior que uma pessoa sentada? ~ \\bmaior\\b|\\bgrande ~ Sofá, Cama, Porta, Geladeira, Banheira ~ Janela, Televisão, Espelho, Vassoura`,
  esportes: `
Eu uso bola? ~ \\bbola ~ Futebol, Basquete, Vôlei, Tênis, Pingue-pongue, Beisebol, Futebol americano, Rúgbi, Golfe, Boliche, Sinuca
Eu sou jogado em equipe? ~ equipe|\\btime\\b|\\bgrupo ~ Futebol, Basquete, Vôlei, Beisebol, Futebol americano, Rúgbi, Hóquei ~ Remo, Ciclismo, Tênis, Badminton
Eu uso raquete ou taco? ~ raquete|\\btaco ~ Tênis, Pingue-pongue, Badminton, Beisebol, Hóquei, Golfe, Sinuca
Eu sou uma luta? ~ \\bluta ~ Boxe, Judô, Esgrima
Eu aconteço na água? ~ \\bagua|piscina|\\bmar\\b ~ Natação, Surfe, Remo
Eu preciso de gelo ou neve? ~ \\bgelo|\\bneve|\\bfrio ~ Hóquei, Esqui, Patinação no gelo
Eu tenho rodas ou ando montado? ~ \\brodas?|montad ~ Skate, Ciclismo, Hipismo
Eu canso o corpo todo? ~ \\bcans|fisic|\\bsuar ~ !Golfe, Boliche, Sinuca, Arco e flecha, Dardos, Xadrez, Paraquedismo
Eu sou um esporte de mira? ~ \\bmira|pontaria|\\balvo ~ Golfe, Boliche, Sinuca, Arco e flecha, Dardos ~ Basquete`,
  transportes: `
Eu voo? ~ \\bvo(o|ar)\\b|\\bceu\\b|\\bar\\b ~ Avião, Helicóptero, Foguete, Disco voador, Balão, Paraquedas ~ Trenó, Teleférico
Eu ando na água? ~ \\bagua|\\bmar\\b ~ Veleiro, Navio, Canoa, Lancha
Eu tenho motor? ~ motor|combustivel|gasolina ~ !Bicicleta, Patinete, Skate, Balão, Paraquedas, Veleiro, Canoa, Carrinho de mercado, Trenó, Carroça
Eu tenho exatamente duas rodas? ~ (duas|2) rodas ~ Moto, Lambreta, Bicicleta, Patinete ~ Carroça
Eu levo muita gente? ~ muita gente|muitas pessoas|coletivo ~ Ônibus, Trem a vapor, Metrô, Avião, Navio ~ Teleférico
Eu sou usado em emergências? ~ emergencia|sirene ~ Viatura, Ambulância, Caminhão de bombeiros ~ Helicóptero
Eu ando em trilho ou cabo? ~ trilho|\\bcabo ~ Trem a vapor, Metrô, Teleférico
Eu sou muito rápido? ~ rapid|veloz ~ Carro de corrida, Moto, Avião, Helicóptero, Foguete, Disco voador, Lancha ~ Carro, Metrô, Viatura, Ambulância`,
  lugares: `
Eu fico ao ar livre? ~ ar livre|\\baberto ~ Praia, Estádio, Parque de diversões, Zoológico, Ilha deserta, Deserto, Vulcão, Montanha, Floresta, Fazenda, Cemitério, Torre Eiffel, Estátua da Liberdade, Pirâmides do Egito, Lua ~ Castelo, Circo, Posto de gasolina
Eu fui feito pela natureza? ~ natur ~ Praia, Ilha deserta, Deserto, Vulcão, Montanha, Floresta, Lua
As pessoas vão a mim para se divertir? ~ divert|diversao|passear|passeio ~ Praia, Cinema, Circo, Estádio, Parque de diversões, Zoológico ~ Museu, Restaurante, Castelo, Torre Eiffel, Hotel
Eu existo em quase toda cidade? ~ \\bcidade ~ Escola, Hospital, Banco, Igreja, Hotel, Posto de gasolina, Supermercado, Academia, Barbearia, Restaurante, Cemitério, Delegacia ~ Cinema, Biblioteca, Museu, Estádio
Eu sou um lugar famoso, único no mundo? ~ famos|\\bunic ~ Torre Eiffel, Estátua da Liberdade, Pirâmides do Egito, Lua
Eu vendo alguma coisa? ~ \\bvend|\\bcompr|\\bloja ~ Posto de gasolina, Supermercado, Restaurante ~ Cinema, Barbearia, Hotel, Fazenda
Eu exijo silêncio? ~ silencio|quiet ~ Hospital, Cinema, Igreja, Biblioteca, Museu, Cemitério ~ Escola, Hotel
Eu tenho animais? ~ \\banima|\\bbicho ~ Zoológico, Floresta, Fazenda ~ Circo, Praia, Montanha, Ilha deserta, Deserto`,
  natureza: `
Eu fico no espaço? ~ \\bespaco|planeta|\\bastro ~ Sol, Lua, Estrela, Terra, Saturno, Cometa, Buraco negro
Eu tenho a ver com o clima? ~ \\bclima|\\btempo ~ Arco-íris, Nuvem, Chuva, Raio, Neve, Tornado, Vento, Neblina ~ Sol
Eu sou uma planta? ~ planta|\\bvegeta ~ Árvore, Cacto, Girassol, Rosa, Trevo, Folha seca, Semente
Eu sou perigoso? ~ perig|\\bmato\\b|destru ~ Sol, Cometa, Buraco negro, Raio, Tornado, Vulcão, Fogo ~ Onda, Cacto, Neve, Vento, Montanha, Rio
Eu caibo na mão? ~ \\bmao\\b|\\bpequen ~ Gota d’água, Rosa, Trevo, Folha seca, Concha, Diamante, Semente, Pedra ~ Fóssil, Girassol, Neve
Eu tenho água? ~ \\bagua|\\bmolh ~ Nuvem, Chuva, Neve, Onda, Rio, Gota d’água, Neblina, Terra ~ Arco-íris, Cacto, Árvore
Eu sou muito quente? ~ \\bquente|\\bcalor ~ Sol, Estrela, Raio, Vulcão, Fogo
Eu brilho? ~ \\bbrilh|\\bluz ~ Sol, Lua, Estrela, Cometa, Raio, Fogo, Diamante, Arco-íris`,
  musica: `
Eu sou um instrumento musical? ~ instrumento ~ Guitarra, Piano, Bateria, Violino, Trompete, Saxofone, Banjo, Sanfona ~ Sino
Eu tenho cordas? ~ \\bcordas? ~ Guitarra, Piano, Violino, Banjo
Eu sou de soprar? ~ \\bsopr ~ Trompete, Saxofone ~ Bexiga
Eu sou uma data ou celebração? ~ \\bdata|celebr|comemor|feriado ~ Casamento, Halloween, Páscoa ~ Árvore de Natal, Bolo de aniversário, Brinde
Eu uso eletricidade? ~ eletric|tomada|bateria ~ Guitarra, Microfone, Fone de ouvido, Rádio, Karaokê, Globo de discoteca, Megafone ~ CD, Piano
Eu sou de comer ou beber? ~ \\bcom(er|ida)\\b|\\bbeb(er|ida)\\b ~ Bolo de aniversário, Champanhe ~ Brinde, Páscoa
Eu faço barulho? ~ barulho|\\bsom\\b ~ Guitarra, Piano, Bateria, Violino, Trompete, Saxofone, Banjo, Sanfona, Microfone, Fone de ouvido, Rádio, Sino, Megafone, Karaokê, Fogos de artifício, Astro do rock ~ CD, Champanhe, Brinde, Bexiga
Eu apareço em aniversários? ~ aniversario ~ Bolo de aniversário, Bexiga, Presente, Confete, Foto em grupo ~ Karaokê, Dança, Brinde, Fantasia`,
  lendas: `
Eu sou do bem? ~ do bem\\b|\\bboa?zinh|\\bheroi ~ Unicórnio, Fada, Elfo, Gênio da lâmpada, Príncipe, Princesa, Cavaleiro, Super-herói, Papai Noel, Três porquinhos, Branca de Neve, Cinderela, Pinóquio, Príncipe sapo ~ Mago, Sereia, Robô, Alienígena, Ninja, Netuno
Eu pareço uma pessoa? ~ \\bpessoa|\\bhuman ~ Fada, Mago, Elfo, Vampiro, Gênio da lâmpada, Príncipe, Princesa, Cavaleiro, Pirata, Ninja, Super-herói, Supervilão, Papai Noel, Branca de Neve, Cinderela ~ Sereia, Zumbi, Pinóquio, Netuno, Medusa, Ogro, Dona Morte
Eu sei voar? ~ \\bvo(ar|o)\\b|\\basas? ~ Dragão, Fada, Fantasma, Super-herói ~ Vampiro, Gênio da lâmpada, Alienígena, Papai Noel, Supervilão, Unicórnio
Eu sou mulher? ~ mulher|menina|feminin ~ Sereia, Fada, Princesa, Branca de Neve, Cinderela, Medusa ~ Dona Morte
Eu assusto as pessoas? ~ assust|\\bmedo|monstro ~ Dragão, Vampiro, Zumbi, Fantasma, Ogro, Supervilão, Lobo mau, Troll, Dona Morte, Minotauro, Medusa ~ Alienígena, Pirata
Eu tenho poderes mágicos? ~ magi[ac]|\\bpoder ~ Unicórnio, Fada, Mago, Gênio da lâmpada, Netuno, Medusa, Papai Noel ~ Dragão, Sereia, Elfo, Vampiro, Super-herói, Supervilão, Fantasma
Eu sou de um conto de fadas? ~ conto|\\bfadas ~ Lobo mau, Três porquinhos, Branca de Neve, Cinderela, Pinóquio, Príncipe sapo, Príncipe, Princesa, Fada ~ Dragão, Sereia, Ogro
Eu uso arma? ~ \\barma|espada ~ Cavaleiro, Pirata, Ninja, Netuno, Dona Morte, Minotauro ~ Elfo, Supervilão
Eu já morri? ~ \\bmort|\\bmorri ~ Vampiro, Zumbi, Fantasma ~ Dona Morte`,
  personagens: `
Eu sou super-herói? ~ heroi ~ Homem-Aranha, Batman, Superman, Mulher-Maravilha, Capitão América, Thor, Hulk, Homem de Ferro ~ Goku
Eu sou vilão? ~ vila[on]|\\bdo mal|\\bmau\\b ~ Coringa, Darth Vader, Pennywise ~ Gollum, T-Rex do Jurassic Park
Eu sou um animal? ~ \\banimal|\\bbicho ~ Simba, Nemo, Mickey, Pato Donald, Sonic, Scooby-Doo, T-Rex do Jurassic Park ~ Pikachu, Bob Esponja
Eu sou desenho ou animação? ~ desenho|animacao|animad ~ Elsa, Simba, Nemo, Woody, Buzz Lightyear, Shrek, Mickey, Pato Donald, Bob Esponja, Homer Simpson, Pikachu, Goku, Naruto, Mônica, Scooby-Doo ~ Mario, Sonic
Eu vim de um videogame? ~ \\bgame|videogame|\\bjogo ~ Mario, Sonic, Pikachu
Eu sou mulher? ~ mulher|menina|feminin ~ Mulher-Maravilha, Elsa, Mônica ~ T-Rex do Jurassic Park
Eu uso capa? ~ \\bcapa ~ Batman, Superman, Thor, Darth Vader ~ Harry Potter, Elsa
Eu sou da Disney ou Pixar? ~ disney|pixar ~ Elsa, Simba, Nemo, Woody, Buzz Lightyear, Mickey, Pato Donald, Jack Sparrow ~ Darth Vader, Yoda
Eu sou humano? ~ human|\\bpessoa ~ Homem-Aranha, Batman, Capitão América, Homem de Ferro, Coringa, Harry Potter, Darth Vader, Elsa, Homer Simpson, Mario, Naruto, Mônica, Chaves, Jack do Titanic, Jack Sparrow ~ Hulk, Mulher-Maravilha, Gandalf, Gollum
Eu faço magia ou solto poderes? ~ magi[ac]|\\bpoder ~ Harry Potter, Gandalf, Elsa, Thor, Goku, Naruto, Pikachu, Yoda, Darth Vader, Superman ~ Homem-Aranha, Mulher-Maravilha, Sonic, Pennywise`,
  famosos: `
Eu sou do esporte? ~ esport|atleta|\\bjog(o|ador) ~ Pelé, Lionel Messi, Cristiano Ronaldo, Marta, Ayrton Senna, Michael Jordan, Usain Bolt, Serena Williams
Eu sou da música? ~ musica|\\bcant ~ Michael Jackson, Elvis Presley, Beethoven, Freddie Mercury, Beyoncé, Taylor Swift, Anitta, Shakira, Carmen Miranda, Bob Marley ~ Marilyn Monroe
Eu sou mulher? ~ mulher|feminin ~ Marta, Serena Williams, Marie Curie, Frida Kahlo, Cleópatra, Marilyn Monroe, Beyoncé, Taylor Swift, Anitta, Shakira, Carmen Miranda
Eu sou do Brasil? ~ brasil ~ Pelé, Marta, Ayrton Senna, Santos Dumont, Machado de Assis, Anitta, Silvio Santos ~ Carmen Miranda
Eu nasci antes de 1900? ~ 1900|antig|seculo ~ Albert Einstein, Isaac Newton, Marie Curie, Santos Dumont, Leonardo da Vinci, Van Gogh, Shakespeare, Machado de Assis, Cleópatra, Napoleão, Cristóvão Colombo, Charlie Chaplin, Beethoven
Eu sou cientista ou inventor? ~ cientista|ciencia|invent ~ Albert Einstein, Isaac Newton, Marie Curie, Santos Dumont, Leonardo da Vinci
Eu joguei futebol? ~ futebol ~ Pelé, Lionel Messi, Cristiano Ronaldo, Marta
Eu sou artista plástico ou escritor? ~ \\bpint|escritor|\\blivro ~ Leonardo da Vinci, Van Gogh, Frida Kahlo, Shakespeare, Machado de Assis`,
};

export const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const BANK = Object.fromEntries(Object.entries(RAW).map(([pack, text]) => [pack, text.trim().split('\n').map((line) => {
  const [q, k, yes, maybe = ''] = line.split(' ~ ').map((x) => x.trim());
  const list = (s) => new Set(s.split(',').map((x) => x.trim()).filter(Boolean));
  const inverted = yes.startsWith('!');
  const names = list(inverted ? yes.slice(1) : yes), soso = list(maybe);
  return { q, key: norm(q), re: new RegExp(k), names, soso, value: (c) => soso.has(c.n) ? 'maybe' : names.has(c.n) !== inverted ? 'yes' : 'no' };
})]));

const yn = (b) => b ? 'yes' : 'no';
const letters = (c) => norm(c.n).replace(/ /g, '');
// Servem para qualquer carta, até as escritas à mão.
export const GENERIC = [
  { q: 'Meu nome começa com vogal?', re: /comeca com (uma )?vogal/, value: (c) => yn(/^[aeiou]/.test(letters(c))) },
  { q: 'Meu nome termina com a letra A?', re: /^$/, value: (c) => yn(letters(c).endsWith('a')) },
  { q: 'Meu nome tem mais de 6 letras?', re: /mais (de|que) (6|seis) letras/, value: (c) => yn(letters(c).length > 6) },
  { q: 'Meu nome tem mais de uma palavra?', re: /mais (de|que) (1|uma) palavra/, value: (c) => yn(norm(c.n).includes(' ')) },
  { q: 'Minha primeira letra vem antes do M no alfabeto?', re: /^$/, value: (c) => yn(letters(c)[0] < 'm') },
  { q: 'Minha primeira letra vem antes do F no alfabeto?', re: /^$/, value: (c) => yn(letters(c)[0] < 'f') },
  { q: 'Minha primeira letra vem antes do T no alfabeto?', re: /^$/, value: (c) => yn(letters(c)[0] < 't') },
].map((g) => ({ ...g, key: norm(g.q) }));

const packQuestions = PACKS.map((p) => {
  const q = `Eu sou do baralho ${p.name}?`;
  return { q, key: norm(q), pack: p.id, re: new RegExp('baralho.*' + norm(p.name)), value: (c) => yn(c.p === p.id) };
});

// "Eu sou uma fruta?", "sou um animal?": o tipo da carta. Só para baralhos de um tipo só.
const TYPES = {
  animais: /^(animal|bicho)$/, comidas: /^(comida|alimento)$/, profissoes: /^(profissao|trabalho)$/, casa: /^(objeto|coisa)$/,
  esportes: /^esporte$/, transportes: /^(transporte|meio de transporte|veiculo)$/, lugares: /^(lugar|local)$/,
};

// Resposta de um bot: 'yes' | 'no' | 'maybe' | 'dunno'.
export function answer(question, card, board = []) {
  const q = norm(question);
  // Carta criada por alguém: só se sabe o que a pessoa marcou ao criar.
  const own = (BANK[card.p] || []).map((x, i) => !card.i ? x : { ...x, value: () => card.y ? yn(card.y.includes(i)) : 'dunno' });
  const exact = [...own, ...GENERIC, ...packQuestions].find((x) => x.key === q);
  if (exact) return exact.value(card);
  if (/\bnao\b/.test(q)) return 'dunno'; // pergunta negativa confunde todo mundo
  const letter = q.match(/(comeca|termina) (?:com|em|por) (?:a )?(?:letra )?([a-z])$/);
  if (letter) return yn(letter[1] === 'comeca' ? letters(card)[0] === letter[2] : letters(card).endsWith(letter[2]));
  const thing = q.match(/^(?:eu )?(?:sou|serei|seria) (?:(?:um|uma|o|a|os|as) )?(.+)$/)?.[1];
  if (thing) {
    if (norm(card.n) === thing) return 'yes';
    if (board.some((c) => norm(c.n) === thing)) return 'no';
  }
  const hit = [...own, ...GENERIC, ...packQuestions].find((x) => x.re.test(q));
  if (hit) return hit.value(card);
  if (thing && TYPES[card.p]) {
    if (TYPES[card.p].test(thing)) return 'yes';
    if (Object.values(TYPES).some((re) => re.test(thing))) return 'no';
  }
  return 'dunno';
}

// Perguntas que dividem bem as cartas ainda de pé, da melhor para a pior.
export function usefulQuestions(cards, asked = []) {
  const done = new Set(asked.map(norm));
  const packs = [...new Set(cards.map((c) => c.p).filter(Boolean))];
  const rank = (list) => list.filter((x) => !done.has(x.key)).map((x) => {
    let yes = 0, no = 0;
    for (const c of cards) { const v = answer(x.q, c); if (v === 'yes') yes++; else if (v === 'no') no++; }
    return { q: x.q, score: Math.min(yes, no) };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.q);
  // Com baralhos misturados, primeiro descobre de qual deles a carta veio.
  const first = packs.length > 1 ? rank(packQuestions.filter((x) => packs.includes(x.pack))) : [];
  return [...first, ...rank(packs.flatMap((p) => BANK[p] || [])), ...rank(GENERIC)].filter((q, i, a) => a.indexOf(q) === i);
}
