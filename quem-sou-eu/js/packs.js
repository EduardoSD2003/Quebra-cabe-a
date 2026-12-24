// Baralhos do jogo. Cada carta é "emoji Nome", separadas por "|".
// Para criar um baralho novo, copie um bloco: precisa de pelo menos 24 cartas.
const RAW = {
  animais: ['🐾', 'Bichos', '🐶 Cachorro|🐱 Gato|🐘 Elefante|🦁 Leão|🐯 Tigre|🦒 Girafa|🐒 Macaco|🐴 Cavalo|🐮 Vaca|🐷 Porco|🐑 Ovelha|🐰 Coelho|🐻 Urso|🐼 Panda|🐨 Coala|🐸 Sapo|🐢 Tartaruga|🐍 Cobra|🐊 Jacaré|🦈 Tubarão|🐬 Golfinho|🐳 Baleia|🐙 Polvo|🦀 Caranguejo|🐧 Pinguim|🦉 Coruja|🦜 Papagaio|🐔 Galinha|🦆 Pato|🦋 Borboleta|🐝 Abelha|🐜 Formiga|🦇 Morcego|🐭 Rato|🦊 Raposa|🦥 Preguiça'],
  comidas: ['🍕', 'Comilança', '🍕 Pizza|🍔 Hambúrguer|🌭 Cachorro-quente|🍟 Batata frita|🍝 Macarrão|🍣 Sushi|🌮 Taco|🥪 Sanduíche|🍞 Pão|🧀 Queijo|🥚 Ovo|🥓 Bacon|🍗 Frango assado|🥩 Churrasco|🍚 Arroz|🥗 Salada|🍲 Sopa|🍿 Pipoca|🍫 Chocolate|🍦 Sorvete|🍩 Rosquinha|🍪 Biscoito|🎂 Bolo|🥧 Torta|🍮 Pudim|🍬 Bala|🍭 Pirulito|🍯 Mel|☕ Café|🥛 Leite|🥐 Croissant|🥞 Panqueca'],
  hortifruti: ['🍉', 'Feira livre', '🍎 Maçã|🍌 Banana|🍇 Uva|🍉 Melancia|🍓 Morango|🍍 Abacaxi|🥭 Manga|🍊 Laranja|🍋 Limão|🍐 Pera|🍑 Pêssego|🍒 Cereja|🥝 Kiwi|🥥 Coco|🥑 Abacate|🍈 Melão|🍅 Tomate|🥕 Cenoura|🌽 Milho|🥔 Batata|🧅 Cebola|🧄 Alho|🥦 Brócolis|🥬 Alface|🥒 Pepino|🍆 Berinjela|🌶️ Pimenta|🍄 Cogumelo|🥜 Amendoim|🍠 Batata-doce'],
  brasil: ['🦜', 'Coisas do Brasil', '🧀 Pão de queijo|🍫 Brigadeiro|🍲 Feijoada|🥟 Pastel|🍗 Coxinha|🫐 Açaí|🥣 Farofa|🍹 Caipirinha|🥤 Guaraná|🧉 Chimarrão|🌽 Pamonha|🥥 Água de coco|🎭 Carnaval|🔥 Festa junina|🥁 Escola de samba|🤸 Capoeira|⚽ Futebol de várzea|🪁 Pipa|🩴 Chinelo|🪕 Berimbau|⛰️ Pão de Açúcar|🗿 Cristo Redentor|🌳 Amazônia|💦 Cataratas do Iguaçu|🐆 Onça-pintada|🦦 Capivara|🐦 Tucano|🐬 Boto-cor-de-rosa|🌪️ Saci|🐺 Lobisomem|🚐 Kombi|📺 Novela|🛵 Motoboy|🎲 Jogo do bicho|🏖️ Praia lotada|🛶 Jangada'],
  profissoes: ['👷', 'Profissões', '👩‍⚕️ Médica|👨‍🍳 Cozinheiro|👮 Policial|👩‍🚒 Bombeira|👩‍🏫 Professora|👨‍🌾 Fazendeiro|👷 Pedreiro|👨‍🔧 Mecânico|👩‍🚀 Astronauta|👨‍✈️ Piloto|👩‍⚖️ Juíza|🕵️ Detetive|👩‍🔬 Cientista|👨‍🎨 Pintor|👩‍🎤 Cantora|🤡 Palhaço|💇 Cabeleireiro|🦷 Dentista|🐕 Veterinária|📸 Fotógrafo|📰 Jornalista|🚕 Taxista|🚚 Caminhoneiro|📬 Carteiro|🎣 Pescador|🥖 Padeiro|🔌 Eletricista|🚰 Encanador|💃 Dançarina|🧵 Costureira|💻 Programador|🍽️ Garçom'],
  casa: ['🏠', 'Dentro de casa', '🛋️ Sofá|🛏️ Cama|🪑 Cadeira|📺 Televisão|🚽 Privada|🚿 Chuveiro|🛁 Banheira|🪞 Espelho|🧹 Vassoura|🧺 Cesto de roupa|🧻 Papel higiênico|🧼 Sabonete|🧽 Esponja|🪥 Escova de dente|🔑 Chave|🚪 Porta|🪟 Janela|💡 Lâmpada|🕯️ Vela|⏰ Despertador|📱 Celular|💻 Notebook|🎮 Videogame|🍳 Frigideira|🍴 Garfo|🔪 Faca|🥄 Colher|🧊 Geladeira|✂️ Tesoura|🔨 Martelo|☂️ Guarda-chuva|🧸 Urso de pelúcia|🪴 Vaso de planta|🗑️ Lixeira'],
  esportes: ['⚽', 'Esportes', '⚽ Futebol|🏀 Basquete|🏐 Vôlei|🎾 Tênis|🏓 Pingue-pongue|🏸 Badminton|⚾ Beisebol|🏈 Futebol americano|🏉 Rúgbi|🏒 Hóquei|⛳ Golfe|🎳 Boliche|🎱 Sinuca|🥊 Boxe|🥋 Judô|🤺 Esgrima|🏹 Arco e flecha|🏊 Natação|🏄 Surfe|🛹 Skate|🚴 Ciclismo|🏃 Corrida|🤸 Ginástica|🏋️ Musculação|⛷️ Esqui|⛸️ Patinação no gelo|🏇 Hipismo|🧗 Escalada|🚣 Remo|🎯 Dardos|♟️ Xadrez|🪂 Paraquedismo'],
  transportes: ['🚀', 'Sobre rodas e asas', '🚗 Carro|🚕 Táxi|🚌 Ônibus|🚚 Caminhão|🚓 Viatura|🚑 Ambulância|🚒 Caminhão de bombeiros|🚜 Trator|🏎️ Carro de corrida|🏍️ Moto|🛵 Lambreta|🚲 Bicicleta|🛴 Patinete|🛹 Skate|🚂 Trem a vapor|🚇 Metrô|🚡 Teleférico|✈️ Avião|🚁 Helicóptero|🚀 Foguete|🛸 Disco voador|🎈 Balão|🪂 Paraquedas|⛵ Veleiro|🚢 Navio|🛶 Canoa|🚤 Lancha|🛒 Carrinho de mercado|🛷 Trenó|🐎 Carroça'],
  lugares: ['🗺️', 'Lugares', '🏖️ Praia|🏫 Escola|🏥 Hospital|🏦 Banco|🎬 Cinema|🎪 Circo|🏟️ Estádio|⛪ Igreja|🏨 Hotel|✈️ Aeroporto|⛽ Posto de gasolina|📚 Biblioteca|🖼️ Museu|🎡 Parque de diversões|🦁 Zoológico|🏰 Castelo|🏝️ Ilha deserta|🏜️ Deserto|🌋 Vulcão|🏔️ Montanha|🌲 Floresta|🚜 Fazenda|🛒 Supermercado|🏋️ Academia|💈 Barbearia|🍽️ Restaurante|⚰️ Cemitério|🚔 Delegacia|🗼 Torre Eiffel|🗽 Estátua da Liberdade|🔺 Pirâmides do Egito|🌕 Lua'],
  natureza: ['🌵', 'Natureza e espaço', '☀️ Sol|🌙 Lua|⭐ Estrela|🌍 Terra|🪐 Saturno|☄️ Cometa|🕳️ Buraco negro|🌈 Arco-íris|☁️ Nuvem|🌧️ Chuva|⚡ Raio|❄️ Neve|🌪️ Tornado|🌊 Onda|🌋 Vulcão|⛰️ Montanha|🏞️ Rio|💧 Gota d’água|🔥 Fogo|🌬️ Vento|🌫️ Neblina|🌳 Árvore|🌵 Cacto|🌻 Girassol|🌹 Rosa|🍀 Trevo|🍂 Folha seca|🐚 Concha|💎 Diamante|🦴 Fóssil|🌱 Semente|🪨 Pedra'],
  musica: ['🎸', 'Música e festa', '🎸 Guitarra|🎹 Piano|🥁 Bateria|🎻 Violino|🎺 Trompete|🎷 Saxofone|🪕 Banjo|🪗 Sanfona|🎤 Microfone|🎧 Fone de ouvido|📻 Rádio|💿 CD|🎼 Partitura|🔔 Sino|📢 Megafone|💃 Dança|🎤 Karaokê|🪩 Globo de discoteca|🎂 Bolo de aniversário|🎈 Bexiga|🎁 Presente|🎉 Confete|🎆 Fogos de artifício|🎭 Fantasia|👰 Casamento|🎄 Árvore de Natal|🎃 Halloween|🐰 Páscoa|🥂 Brinde|📸 Foto em grupo|🍾 Champanhe|🧑‍🎤 Astro do rock'],
  lendas: ['🐉', 'Contos e lendas', '🐉 Dragão|🦄 Unicórnio|🧜 Sereia|🧚 Fada|🧙 Mago|🧝 Elfo|🧛 Vampiro|🧟 Zumbi|👻 Fantasma|🤖 Robô|👽 Alienígena|👹 Ogro|🧞 Gênio da lâmpada|🤴 Príncipe|👸 Princesa|🤺 Cavaleiro|🏴‍☠️ Pirata|🥷 Ninja|🦸 Super-herói|🦹 Supervilão|🎅 Papai Noel|🐺 Lobo mau|🐷 Três porquinhos|🍎 Branca de Neve|👠 Cinderela|🤥 Pinóquio|🐸 Príncipe sapo|🧌 Troll|💀 Dona Morte|🧜‍♂️ Netuno|🐂 Minotauro|🐍 Medusa'],
  personagens: ['🎬', 'Filmes, séries e games', '🕷️ Homem-Aranha|🦇 Batman|🦸 Superman|👸 Mulher-Maravilha|🛡️ Capitão América|🔨 Thor|🟢 Hulk|🤖 Homem de Ferro|🃏 Coringa|⚡ Harry Potter|💍 Gollum|🧙 Gandalf|⚔️ Darth Vader|👽 Yoda|❄️ Elsa|🦁 Simba|🐠 Nemo|🤠 Woody|🚀 Buzz Lightyear|🧅 Shrek|🐭 Mickey|🦆 Pato Donald|🧽 Bob Esponja|🍩 Homer Simpson|🍄 Mario|🦔 Sonic|⚡ Pikachu|🐉 Goku|🍥 Naruto|🐰 Mônica|🛢️ Chaves|🐕 Scooby-Doo|🚢 Jack do Titanic|🏴‍☠️ Jack Sparrow|🦖 T-Rex do Jurassic Park|🎈 Pennywise'],
  famosos: ['⭐', 'Gente famosa', '⚽ Pelé|🐐 Lionel Messi|💪 Cristiano Ronaldo|👟 Marta|🏎️ Ayrton Senna|🏀 Michael Jordan|🏃 Usain Bolt|🎾 Serena Williams|🧠 Albert Einstein|🍏 Isaac Newton|☢️ Marie Curie|✈️ Santos Dumont|🎨 Leonardo da Vinci|🌻 Van Gogh|🌺 Frida Kahlo|🎭 Shakespeare|📖 Machado de Assis|👑 Cleópatra|🐴 Napoleão|⛵ Cristóvão Colombo|🎩 Charlie Chaplin|💋 Marilyn Monroe|🕺 Michael Jackson|🎸 Elvis Presley|🎹 Beethoven|🎤 Freddie Mercury|🐝 Beyoncé|🧣 Taylor Swift|🍑 Anitta|💃 Shakira|📺 Silvio Santos|🍉 Carmen Miranda|🌿 Bob Marley|🌑 Neil Armstrong'],
};

export const PACKS = Object.entries(RAW).map(([id, [icon, name, list]]) => ({
  id, icon, name,
  cards: list.split('|').map((s) => {
    const i = s.indexOf(' ');
    return { e: s.slice(0, i), n: s.slice(i + 1) };
  }),
}));

export const LOOKS = [
  { id: 'urso', name: 'Urso' }, { id: 'coelho', name: 'Coelho' },
  { id: 'gato', name: 'Gato' }, { id: 'sapo', name: 'Sapo' },
  { id: 'monstro', name: 'Monstro' }, { id: 'pato', name: 'Pato' },
  { id: 'dino', name: 'Dino' }, { id: 'alien', name: 'Alien' },
];
export const COLORS = ['#e2574c', '#f08a3c', '#f2c14e', '#6fae5a', '#3fa7a0', '#4f7fd1', '#8d64c4', '#e58bb0'];
