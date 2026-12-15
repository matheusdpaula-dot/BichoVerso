// BichoVerso — built-in species catalog (pt-BR).
// OWNED BY: A2 (species). Pure ES module, no DOM: imported by browser and by Node (server/tests).
//
// Rows are stored compactly (one line per species, fields separated by "|") and expanded at load time
// into full records matching CONTRACTS §1. Row fields:
//   name | sci | P.variant | body belly accent eye (hex, no #) | pattern | features | size | diet | habitat |
//   region | flags | metabolism | lifespanDays | IUCN | fact
// P = plan code (see PLAN_CODES). size: t/s/m/l/h. diet: 4-letter prefix of a DIETS key.
// flags (space separated): n = nocturnal, b = Brazilian fauna (record.br = true), c:<cls> = class override,
//   id:<id> = id override, aka:<a,b_c> = extra search terms (underscore = space). Empty metabolism/lifespan
//   fields fall back to size-based defaults.

const PLAN_CODES = {
  Q: 'quadruped', P: 'primate', H: 'hopper', B: 'bat', A: 'bird', M: 'marine_mammal', F: 'fish', R: 'reptile',
  N: 'amphibian', I: 'insect', S: 'arachnid', C: 'crustacean', L: 'mollusk', J: 'cnidarian', E: 'echinoderm', W: 'worm',
};
const PLAN_CLASS = {
  quadruped: 'mammal', primate: 'mammal', hopper: 'mammal', bat: 'mammal', marine_mammal: 'mammal', bird: 'bird',
  fish: 'fish', reptile: 'reptile', amphibian: 'amphibian', insect: 'insect', arachnid: 'arachnid',
  crustacean: 'crustacean', mollusk: 'mollusk', cnidarian: 'cnidarian', echinoderm: 'echinoderm', worm: 'annelid',
};
const SIZE_CODES = { t: 'tiny', s: 'small', m: 'medium', l: 'large', h: 'huge' };
const DIET_CODES = {
  carn: 'carnivore', herb: 'herbivore', omni: 'omnivore', inse: 'insectivore', pisc: 'piscivore',
  nect: 'nectarivore', frug: 'frugivore', gran: 'granivore', filt: 'filter',
};
const SIZE_DEFAULTS = { tiny: [1.4, 16], small: [1.2, 19], medium: [1.0, 22], large: [0.85, 26], huge: [0.7, 30] };

const D = [];

D.push(`
# ---------- Mamíferos do Brasil ----------
Onça-pintada|Panthera onca|Q.feline|d9a441 f4e6c4 2b1d10 d4a62a|rosettes|whiskers ears-round tail-long claws|l|carn|rainforest|Américas (Amazônia, Pantanal)|b aka:jaguar|1.1|26|NT|Tem a mordida mais forte entre os felinos e consegue quebrar até o casco de tartarugas.
Onça-parda|Puma concolor|Q.feline|b8875a ead8c0 5a4030 c8a040|none|whiskers ears-round tail-long|l|carn|mountain|Américas|b aka:puma,suçuarana|1.0|25|LC|É o mamífero terrestre com a maior distribuição nas Américas, do Canadá até a Patagônia.
Jaguatirica|Leopardus pardalis|Q.feline|d4a25a f5ead6 2a1c12 b89a3a|rosettes|whiskers ears-round tail-long|m|carn|rainforest|Américas|b n|1.15|22|LC|Suas manchas são únicas como uma impressão digital, o que ajuda os pesquisadores a identificar cada indivíduo.
Gato-maracajá|Leopardus wiedii|Q.feline|c8945a f2e4cc 2b1c10 c9a040|rosettes|whiskers ears-round tail-long big-eyes|s|carn|rainforest|América Latina|b n|1.25|20|NT|Consegue girar os tornozelos traseiros e descer das árvores de cabeça para baixo, como um esquilo.
Gato-do-mato-pequeno|Leopardus guttulus|Q.feline|c9a46a efe2c8 2e2214 b8a040|spots|whiskers ears-round tail-long|s|carn|forest|Sul e Sudeste do Brasil|b n|1.3|19|VU|É um dos menores felinos das Américas, do tamanho de um gato doméstico.
Gato-mourisco|Herpailurus yagouaroundi|Q.feline|6a5a4c 8a7a6a 3a3028 c8a040|none|ears-round tail-long|s|carn|forest|Américas|b|1.2|20|LC|Diferente de outros felinos, caça principalmente de dia e tem o corpo alongado como o de uma lontra.
Lobo-guará|Chrysocyon brachyurus|Q.canine|c8622a f0c9a0 1e1410 d8a030|none|ears-pointy long-legs tail-bushy mane|m|omni|savanna|Cerrado|b n|1.05|22|NT|Adora a lobeira, a "fruta-do-lobo", e ajuda a espalhar suas sementes pelo Cerrado.
Cachorro-do-mato|Cerdocyon thous|Q.canine|7a6a58 b8a890 2e2620 c89a40|none|ears-pointy tail-bushy|m|omni|forest|América do Sul|b n|1.15|20|LC|Costuma viver em casais que permanecem juntos por toda a vida.
Cachorro-vinagre|Speothos venaticus|Q.canine|8a4a24 a8683a 3a2418 3a2a1a|none|ears-round tail-short webbed-feet|m|carn|rainforest|América do Sul|b|1.15|20|NT|Nada e mergulha muito bem e caça em grupo, comunicando-se com assobios agudos.
Raposa-do-campo|Lycalopex vetulus|Q.canine|a89070 e8dcc8 3a2e24 c8a040|none|ears-pointy tail-bushy|s|inse|savanna|Cerrado|b n|1.2|19|NT|É a única raposa endêmica do Brasil e se alimenta principalmente de cupins.
Capivara|Hydrochoerus hydrochaeris|Q.rodent|9b6b43 b8875a 5a3b22 2a1a10|none|ears-round tail-none webbed-feet|m|herb|wetland|América do Sul|b|0.95|22|LC|É o maior roedor do mundo e consegue ficar até cinco minutos debaixo d'água.
Paca|Cuniculus paca|Q.rodent|7a4e2a a87a50 f4ead8 1a1410|spots|ears-round tail-none whiskers|m|herb|rainforest|Américas|b n|1.15|19|LC|Tem fileiras de pintas brancas nas laterais que a camuflam na mata durante a noite.
Cutia|Dasyprocta leporina|Q.rodent|b07a3a d8a060 6a4020 1a1410|none|ears-round tail-none long-legs|s|frug|rainforest|América do Sul|b|1.25|18|LC|Enterra sementes para comer depois e, quando as esquece, planta árvores como a castanheira.
Preá|Cavia aperea|Q.rodent|7a6450 a89880 3a3024 1a1410|none|ears-round tail-none|s|herb|grassland|América do Sul|b|1.35|16|LC|É um parente selvagem do porquinho-da-índia.
Ouriço-cacheiro|Coendou prehensilis|Q.rodent|6a5a48 8a7a68 f0e8d8 1a1410|speckles|quills tail-prehensile|m|herb|forest|América do Sul|b n aka:porco-espinho|1.0|22|LC|Seus espinhos se soltam com facilidade e ficam presos no focinho de quem tenta atacá-lo.
Serelepe|Guerlinguetus brasiliensis|Q.rodent|7a5a3a d8a070 4a3424 1a1410|none|tail-bushy ears-round|t|gran|forest|Mata Atlântica|b aka:caxinguelê,esquilo|1.35|17|LC|Também chamado de caxinguelê, enterra coquinhos de palmeiras e ajuda a regenerar a floresta.
Tapiti|Sylvilagus brasiliensis|Q.rabbit|8a6e50 d8c8b0 4a3828 1a1410|none|ears-long tail-short|s|herb|forest|América do Sul|b n|1.35|17|EN|É o único coelho nativo do Brasil.
Tamanduá-bandeira|Myrmecophaga tridactyla|Q.anteater|6f6152 d8cdb8 1f1a15 1a1a1a|bands|tail-bushy claws|l|inse|savanna|América do Sul|b|0.9|24|VU|Sua língua chega a 60 cm e entra e sai da boca até 150 vezes por minuto.
Tamanduá-mirim|Tamandua tetradactyla|Q.anteater|d8c08a ecdcb0 2a2018 1a1410|patches|tail-prehensile claws ears-round|m|inse|forest|América do Sul|b n|1.05|21|LC|Tem um "colete" preto no corpo e usa a cauda preênsil para se segurar nos galhos.
Preguiça-de-três-dedos|Bradypus variegatus|Q.sloth|a08b6f d6c6a8 4a3b2a 1a1a1a|none|claws mask tail-short|m|herb|rainforest|América do Sul|b aka:bicho-preguiça|0.6|30|LC|É tão lenta que algas crescem em seu pelo, deixando-a esverdeada e camuflada.
Preguiça-de-coleira|Bradypus torquatus|Q.sloth|8a7458 c8b494 2a2018 1a1410|none|claws mask tail-short|m|herb|rainforest|Mata Atlântica|b|0.6|30|VU|Só existe na Mata Atlântica brasileira e tem uma "coleira" de pelos pretos no pescoço.
Preguiça-real|Choloepus didactylus|Q.sloth|b89a72 dcc8a8 6a5038 1a1410|none|claws tail-none|m|herb|rainforest|Amazônia|b n|0.65|28|LC|Tem só dois dedos nas patas da frente e é mais ativa à noite que a preguiça-de-três-dedos.
Tatu-bola|Tolypeutes tricinctus|Q.armadillo|a88a5a c8b080 6a5030 1a1410|bands|shell ears-round tail-short claws|s|inse|savanna|Caatinga|b n|1.0|22|VU|É o único tatu brasileiro que se fecha totalmente como uma bola e foi o mascote da Copa de 2014.
Tatu-galinha|Dasypus novemcinctus|Q.armadillo|8a7a6a c8b8a8 5a4a3a 1a1410|bands|shell ears-pointy tail-long claws|s|inse|forest|Américas|b n|1.05|21|LC|Quase sempre nascem quatro filhotes idênticos, clones vindos do mesmo óvulo.
Tatu-canastra|Priodontes maximus|Q.armadillo|5a4a3a c8b090 2e2418 1a1410|bands|shell claws tail-long|m|inse|savanna|América do Sul|b n|0.85|27|VU|É o maior tatu do mundo e tem a maior garra entre os animais vivos, com até 20 cm.
Anta|Tapirus terrestris|Q.pig|4a3e38 6a5a50 2a201c 2a1a14|none|trunk ears-round tail-short mane|l|herb|rainforest|América do Sul|b n aka:tapir|0.85|28|VU|É o maior mamífero terrestre do Brasil e é chamada de "jardineira da floresta" por espalhar sementes.
Queixada|Tayassu pecari|Q.pig|3a3430 6a6058 f2efe8 1a1410|none|tusks ears-pointy tail-none|m|omni|rainforest|América do Sul|b|1.0|21|VU|Vive em bandos de até centenas de animais e bate os dentes para espantar predadores.
Cateto|Pecari tajacu|Q.pig|5a5048 7a7068 d8d0c0 1a1410|none|tusks ears-pointy tail-none|m|omni|forest|Américas|b aka:porco-do-mato|1.05|20|LC|Tem um colar de pelos claros no pescoço, por isso também é chamado de porco-do-mato-de-coleira.
Veado-campeiro|Ozotoceros bezoarticus|Q.deer|c08a4a ecdcc0 6a4a2a 1a1410|none|antlers ears-pointy tail-short|m|herb|grassland|América do Sul|b|1.0|22|NT|Os machos exalam um cheiro forte de alho que pode ser sentido a mais de um quilômetro.
Cervo-do-pantanal|Blastocerus dichotomus|Q.deer|b0602a d8b890 1e1410 1a1410|none|antlers ears-long long-legs tail-short webbed-feet|l|herb|wetland|Pantanal|b|0.9|24|VU|É o maior cervo da América do Sul e tem membranas entre os cascos para andar no brejo.
Veado-catingueiro|Subulo gouazoubira|Q.deer|9a7a5a d8c8b0 5a4430 1a1410|none|antlers ears-pointy tail-short|m|herb|savanna|América do Sul|b|1.05|21|LC|Os machos têm chifres simples, em forma de espeto, que caem e crescem de novo todo ano.
Quati|Nasua nasua|Q.raccoon|a86a3a d8b080 3a2a1a 1a1410|rings|tail-long ears-round mask claws|m|omni|forest|América do Sul|b|1.15|21|LC|Anda com a cauda listrada erguida como uma antena para manter o bando unido.
Mão-pelada|Procyon cancrivorus|Q.raccoon|7a7068 c8c0b0 1e1a18 1a1410|rings|mask tail-long ears-round|m|omni|wetland|América do Sul|b n|1.1|21|LC|Ganhou esse nome porque os pelos das patas são tão curtos que elas parecem "peladas".
Jupará|Potos flavus|Q.raccoon|c08a3a dca860 7a5020 2a1a10|none|tail-prehensile ears-round big-eyes|s|frug|rainforest|América Latina|b n|1.1|23|LC|Tem uma língua de até 13 cm para lamber néctar e mel.
Ariranha|Pteronura brasiliensis|Q.mustelid|5a3a24 7a5238 e8dcc0 1a1410|patches|whiskers webbed-feet tail-flat ears-round|l|pisc|river|Amazônia e Pantanal|b|1.15|23|EN|É a maior lontra do mundo e cada uma tem no pescoço uma mancha clara única.
Lontra-neotropical|Lontra longicaudis|Q.mustelid|6a4a30 a88a6a 3a2a1a 1a1410|none|whiskers webbed-feet tail-long|m|pisc|river|América Latina|b n aka:lontra|1.2|21|NT|Marca o território deixando fezes em pedras na beira dos rios, como placas de aviso.
Irara|Eira barbara|Q.mustelid|2a2420 4a3e34 e0c070 1a1410|none|tail-long ears-round|m|omni|rainforest|América Latina|b|1.25|20|LC|Já foi vista escondendo bananas verdes para comê-las só depois de maduras.
Furão-pequeno|Galictis cuja|Q.mustelid|8a8a80 1e1e1e e8e4d8 1a1410|none|mask tail-short ears-round|s|carn|grassland|América do Sul|b|1.3|18|LC|Tem as costas acinzentadas, a barriga preta e uma faixa branca na testa, como uma máscara ao contrário.
Gambá-de-orelha-branca|Didelphis albiventris|Q.marsupial|9a9690 e8e4dc 2a2826 1a1410|none|ears-round tail-long tail-prehensile pouch whiskers|s|omni|urban|América do Sul|b n aka:gambá,saruê|1.2|19|LC|É resistente ao veneno de muitas serpentes e come até escorpiões.
Cuíca-d'água|Chironectes minimus|Q.marsupial|8a8a8a e8e4dc 1e1e1e 1a1410|bands|webbed-feet tail-long pouch|s|pisc|river|América Latina|b n|1.25|18|LC|É o único marsupial aquático, e a fêmea fecha a bolsa para os filhotes não se molharem.
Mico-leão-dourado|Leontopithecus rosalia|P.monkey|e8961e f4b040 c06a10 3a2010|none|mane tail-long|s|frug|rainforest|Mata Atlântica (RJ)|b|1.25|21|EN|Quase foi extinto nos anos 1970 e virou símbolo da conservação da Mata Atlântica.
Mico-leão-preto|Leontopithecus chrysopygus|P.monkey|1e1a16 3a2a1a d48a20 3a2010|none|mane tail-long|s|frug|forest|São Paulo|b|1.25|21|EN|Chegou a ser considerado extinto até ser redescoberto em 1970 no interior paulista.
Sagui-de-tufo-branco|Callithrix jacchus|P.monkey|8a8478 b8b0a0 f4f2ec 3a2010|bands|ears-tufted tail-long|t|omni|forest|Nordeste do Brasil|b aka:mico,sagui,soim|1.35|18|LC|Tem tufos brancos nas orelhas e se alimenta da goma das árvores, que raspa com os dentes.
Sagui-de-tufo-preto|Callithrix penicillata|P.monkey|7a7468 a8a090 1e1a18 3a2010|bands|ears-tufted tail-long|t|omni|savanna|Cerrado|b|1.35|18|LC|Vive em grupos familiares em que todos ajudam a carregar os filhotes.
Bugio-ruivo|Alouatta guariba|P.monkey|a04a1a c06a2a 5a2410 2a1a10|none|beard tail-prehensile|m|herb|forest|Mata Atlântica|b aka:guariba,bugio|0.85|25|VU|Seu ronco pode ser ouvido a mais de 2 km graças a um osso oco na garganta que amplifica a voz.
Bugio-preto|Alouatta caraya|P.monkey|1e1a16 3a3028 c8a060 2a1a10|none|beard tail-prehensile|m|herb|forest|Centro-Oeste e Sul do Brasil|b|0.85|25|NT|Os machos são pretos e as fêmeas são amarelo-palha, uma diferença rara entre macacos.
Muriqui-do-sul|Brachyteles arachnoides|P.monkey|c8a880 e0ccaa 3a2a1e 2a1a10|none|tail-prehensile long-legs|m|herb|rainforest|Mata Atlântica|b aka:muriqui,mono-carvoeiro|0.85|27|CR|É o maior macaco das Américas e é famoso por resolver conflitos com abraços.
Macaco-prego|Sapajus libidinosus|P.monkey|8a6a48 c8a878 2a2018 2a1a10|none|tail-prehensile|s|omni|savanna|Cerrado e Caatinga|b|1.15|24|NT|Usa pedras como martelo e bigorna para quebrar cocos duros, uma tradição passada entre gerações.
Macaco-aranha-de-cara-vermelha|Ateles paniscus|P.monkey|1a1816 2a2622 d86a5a 2a1a10|none|tail-prehensile long-legs|m|frug|rainforest|Amazônia|b aka:coatá|1.0|25|VU|Usa a cauda como uma quinta mão, capaz até de pegar objetos pequenos.
Uacari-branco|Cacajao calvus|P.monkey|e8dcc8 f4ece0 e0302a 2a1a10|none|tail-short|m|frug|rainforest|Amazônia|b|1.05|22|VU|Seu rosto vermelho vivo é sinal de boa saúde e ajuda a atrair parceiros.
Macaco-de-cheiro|Saimiri sciureus|P.monkey|8a8a5a e8b830 1e1a14 2a1a10|none|mask tail-long|s|omni|rainforest|Amazônia|b|1.3|19|LC|Esfrega urina nas mãos e nos pés para deixar trilhas de cheiro por onde passa.
Macaco-da-noite|Aotus nigriceps|P.monkey|8a7a68 d8a060 1e1a16 c88a20|none|big-eyes tail-long|s|omni|rainforest|Amazônia|b n|1.15|20|LC|É o único macaco realmente noturno do mundo, com olhos enormes para enxergar no escuro.
Sauim-de-coleira|Saguinus bicolor|P.monkey|f4ece0 b8885a 1e1a16 2a1a10|none|tail-long|t|frug|rainforest|Amazônia (Manaus)|b|1.3|18|CR|Vive quase só na região de Manaus e é um dos primatas mais ameaçados da Amazônia.
Peixe-boi-amazônico|Trichechus inunguis|M.manatee|5a5a5e 8a8a8e f4f2f0 1a1a1a|patches|whiskers tail-flat|h|herb|river|Amazônia|b|0.7|30|VU|É o único peixe-boi que vive só em água doce e tem uma mancha branca no peito.
Peixe-boi-marinho|Trichechus manatus|M.manatee|7a7a78 9a9a98 5a5a58 1a1a1a|none|whiskers tail-flat|h|herb|ocean|Litoral do Atlântico|b|0.7|31|VU|Pode comer por dia até 10% do próprio peso em plantas aquáticas.
Boto-cor-de-rosa|Inia geoffrensis|M.dolphin|e89aa8 f4c4cc b86a78 2a1a1a|none|beak-long|l|pisc|river|Amazônia|b aka:boto-vermelho|0.95|28|EN|Fica mais rosado quando se agita e consegue virar a cabeça, pois as vértebras do pescoço não são fundidas.
Tucuxi|Sotalia fluviatilis|M.dolphin|8a8e98 e8d8dc 5a5e68 1a1a1a|none|dorsal-fin|m|pisc|river|Amazônia|b|1.0|25|EN|É um dos menores golfinhos do mundo e costuma saltar em grupo nos rios da Amazônia.
Boto-cinza|Sotalia guianensis|M.dolphin|7a8088 e8dce0 4a5058 1a1a1a|none|dorsal-fin|m|pisc|ocean|Litoral do Brasil|b|1.0|25|NT|Vive em baías e estuários e raramente se afasta mais que alguns quilômetros da costa.
Morcego-vampiro|Desmodus rotundus|B.bat|6a5040 9a8070 3a2a20 1a1410|none|ears-pointy fangs tail-none|t|carn|cave|Américas|b n aka:vampiro|1.3|20|LC|Divide o sangue que conseguiu com companheiros de colônia que passaram a noite sem comer.
Morcego-pescador|Noctilio leporinus|B.bat|c8762a e8a858 8a4a18 1a1410|none|ears-pointy claws|s|pisc|river|Américas|b n|1.25|20|LC|Detecta peixes sob a água com ecolocalização e os fisga com as garras dos pés.
Morcego-beija-flor|Glossophaga soricina|B.bat|8a7060 b8a090 4a3a2e 1a1410|none|ears-round|t|nect|forest|Américas|b n|1.45|16|LC|Paira no ar como um beija-flor e tem a língua cheia de pelinhos para coletar néctar.
`);

D.push(`
# ---------- Aves do Brasil ----------
Arara-azul-grande|Anodorhynchus hyacinthinus|A.parrot|2747b8 3d5fd0 f2d030 1a1a1a|none|beak-hooked tail-long|m|gran|wetland|Pantanal e Cerrado|b aka:arara-azul|0.9|33|VU|É a maior arara do mundo e quebra cocos de palmeira duríssimos com o bico.
Arara-vermelha|Ara chloropterus|A.parrot|c81e1e d8302a 2a7ad0 f0e8d8|none|beak-hooked tail-long|m|frug|rainforest|América do Sul|b aka:arara-vermelha-grande,arara|0.9|32|LC|Come argila dos barrancos dos rios para neutralizar toxinas das sementes que ingere.
Arara-canindé|Ara ararauna|A.parrot|1e7ad8 f2c21e 2a9a3a f0e8d8|none|beak-hooked tail-long|m|frug|rainforest|América do Sul|b|0.9|32|LC|Forma casais que ficam juntos a vida toda e voam lado a lado, quase encostando as asas.
Ararinha-azul|Cyanopsitta spixii|A.parrot|3a7ab8 6aa0d0 2a4a7a e8d8a0|none|beak-hooked tail-long|s|gran|savanna|Caatinga (Bahia)|b|1.05|30|EW|Foi extinta na natureza em 2000 e voltou a ser solta na Caatinga em 2022 graças à criação em cativeiro.
Papagaio-verdadeiro|Amazona aestiva|A.parrot|3aa040 6ac050 f0d020 e8a020|none|beak-hooked|m|frug|forest|Centro e Nordeste do Brasil|b aka:papagaio,louro|0.95|33|NT|Tem a testa azul e o rosto amarelo e é famoso por imitar a fala humana.
Maritaca|Pionus maximiliani|A.parrot|4a8a3a 4a7a8a d02a4a 2a1a10|none|beak-hooked|s|frug|forest|América do Sul|b aka:maitaca|1.1|25|LC|Também chamada de maitaca, avisa sua chegada com gritos estridentes enquanto voa em bando.
Periquitão|Psittacara leucophthalmus|A.parrot|3a9a3a 5ab84a d02a2a f0e8d0|none|beak-hooked tail-long|s|frug|urban|América do Sul|b aka:maracanã|1.15|24|LC|Anda em bandos barulhentos e se adaptou muito bem à vida nas grandes cidades.
Periquito-rico|Brotogeris tirica|A.parrot|5ac040 8ad860 3a8a3a 1a1a1a|none|beak-hooked tail-long|t|frug|urban|Mata Atlântica|b|1.3|20|LC|É todo verde, só existe no Brasil e se tornou comum em parques de cidades como São Paulo.
Tucano-toco|Ramphastos toco|A.toucan|1a1a1a f8f8f4 f08a1a 3a7bd5|none|beak-big|m|frug|savanna|América do Sul|b aka:tucano,tucanuçu|0.95|26|LC|Seu bico enorme é leve e ajuda a regular a temperatura do corpo, como um radiador.
Tucano-de-bico-verde|Ramphastos dicolorus|A.toucan|1a1a1a f2c020 8ac040 e8303a|none|beak-big|m|frug|forest|Mata Atlântica|b|0.95|25|LC|Tem o peito amarelo e vermelho e vive nas copas das árvores da Mata Atlântica.
Araçari-de-bico-branco|Pteroglossus aracari|A.toucan|2a3a2a f0d030 d02a2a e8d8a0|bands|beak-big tail-long|s|frug|rainforest|Amazônia e Mata Atlântica|b aka:araçari|1.05|22|LC|Vários dormem juntos dentro de um oco de árvore, dobrando a cauda sobre as costas.
Harpia|Harpia harpyja|A.raptor|7a7a80 f0f0ec 1e1e22 2a1a10|none|crest beak-hooked claws|l|carn|rainforest|América Latina|b aka:gavião-real|0.85|32|VU|Suas garras são tão grandes quanto as de um urso e ela caça preguiças e macacos nas copas das árvores.
Gavião-carijó|Rupornis magnirostris|A.raptor|8a7a68 d8c8a8 5a4a3a f0c020|bands|beak-hooked claws|s|carn|urban|América Latina|b aka:gavião|1.1|22|LC|É o gavião mais comum do Brasil e vive até no meio das cidades.
Carcará|Caracara plancus|A.raptor|3a2e24 f0e8d8 e85a2a 6a4a20|bands|crest beak-hooked|m|omni|grassland|América do Sul|b|1.05|24|LC|Diferente da maioria dos falcões, anda muito pelo chão procurando qualquer coisa para comer.
Urubu-de-cabeça-preta|Coragyps atratus|A.raptor|1e1e20 2e2e30 3a3a3a 3a2a20|none|beak-hooked|m|carn|urban|Américas|b aka:urubu|0.85|27|LC|Limpa o ambiente comendo carcaças, e seu estômago é tão ácido que destrói bactérias perigosas.
Urubu-rei|Sarcoramphus papa|A.raptor|f0ece4 f4f0ea e8702a f4f4f4|none|beak-hooked wattle|l|carn|rainforest|América Latina|b|0.85|28|LC|Tem a cabeça colorida de laranja, roxo e amarelo, e os outros urubus esperam ele comer primeiro.
Coruja-buraqueira|Athene cunicularia|A.owl|8a6a46 e8dcc0 4a3622 f2c12e|speckles|big-eyes long-legs|s|inse|grassland|Américas|b|1.15|22|LC|Mora em tocas no chão e é ativa também de dia, vigiando a entrada do buraco.
Corujinha-do-mato|Megascops choliba|A.owl|8a7a68 d8ccb8 3a2e24 f0c020|stripes|big-eyes ears-tufted|t|inse|forest|América Latina|b n|1.25|19|LC|Quando se sente ameaçada, estica o corpo e fecha os olhos para parecer um galho seco.
Suindara|Tyto furcata|A.owl|e8c890 f8f4ec 8a7a68 1a1410|speckles|big-eyes|m|carn|urban|Américas|b n aka:coruja-das-torres|1.0|22|LC|Seu rosto em forma de coração funciona como uma antena que leva os sons até os ouvidos.
Beija-flor-tesoura|Eupetomena macroura|A.hummingbird|2a8a6a 3aa080 1f3a8f 111111|gradient|beak-long tail-long|t|nect|urban|América do Sul|b aka:beija-flor|1.5|16|LC|Bate as asas dezenas de vezes por segundo e defende com valentia suas flores preferidas.
Beija-flor-de-orelha-violeta|Colibri serrirostris|A.hummingbird|5aa050 8ac878 7a4ad0 111111|none|beak-long|t|nect|savanna|Cerrado e campos de altitude|b aka:colibri|1.5|15|LC|Pertence ao gênero Colibri e tem uma mancha violeta atrás dos olhos que parece uma orelha.
Uirapuru|Cyphorhinus arada|A.songbird|8a5a30 c8885a 2a1a10 2a1a10|bands|beak-short|t|inse|rainforest|Amazônia|b aka:uirapuru-verdadeiro|1.35|17|LC|Diz a lenda que, quando ele canta, toda a floresta se cala para ouvir sua melodia.
Sabiá-laranjeira|Turdus rufiventris|A.songbird|7a6a58 e8862a 3a2e24 2a1a10|none|beak-short|s|omni|urban|América do Sul|b aka:sabiá|1.2|20|LC|É a ave-símbolo do Brasil e canta sem parar no começo da primavera, às vezes até de madrugada.
Bem-te-vi|Pitangus sulphuratus|A.songbird|7a5a3a f8d820 1a1a1a 2a1a10|stripes|beak-short crest|s|omni|urban|Américas|b|1.25|19|LC|Seu nome imita o próprio canto: "bem-te-vi!".
Quero-quero|Vanellus chilensis|A.wader|8a8a88 f8f8f4 1e1e1e e83030|none|crest long-legs|s|inse|grassland|América do Sul|b|1.15|21|LC|Defende o ninho com gritos e voos rasantes e tem um esporão vermelho em cada asa.
João-de-barro|Furnarius rufus|A.songbird|b8763a e8c8a0 7a4a20 2a1a10|none|beak-short|s|inse|grassland|América do Sul|b|1.2|20|LC|Constrói com barro e palha uma casinha de duas câmaras que pode pesar quase 5 kg.
Seriema|Cariama cristata|A.wader|b8a888 e8e0d0 6a5a48 f0c020|speckles|crest long-legs beak-short|m|carn|savanna|Cerrado|b|1.05|25|LC|Seu canto parece uma gargalhada e ela bate cobras e lagartos no chão antes de engoli-los.
Ema|Rhea americana|A.ratite|8a8678 c8c4b8 3a3a38 2a1a10|none|long-neck long-legs|l|omni|grassland|América do Sul|b|0.85|27|NT|É a maior ave do Brasil, e quem choca os ovos e cuida dos filhotes é o macho.
Tico-tico|Zonotrichia capensis|A.songbird|8a6a48 d8d0c0 2a2420 2a1a10|stripes|crest beak-short|t|gran|urban|Américas|b|1.3|18|LC|Tem um pequeno topete e é tão comum que virou nome de música e de revista infantil.
Canário-da-terra|Sicalis flaveola|A.songbird|f2c81e f8e050 e8861a 1a1a1a|none|beak-short|t|gran|grassland|América do Sul|b|1.3|19|LC|O macho tem a testa alaranjada e é conhecido pelo canto forte e melodioso.
Gralha-azul|Cyanocorax caeruleus|A.songbird|2a5ac8 3a6ad8 1a1a1a 2a1a10|none|beak-short|m|omni|forest|Sul do Brasil|b|1.05|24|NT|É a ave-símbolo do Paraná e ajuda a plantar araucárias ao enterrar pinhões.
Sanhaço-cinzento|Thraupis sayaca|A.songbird|8aa0b8 a8bcc8 5a8ab0 1a1a1a|none|beak-short|t|frug|urban|América do Sul|b aka:sanhaçu|1.3|18|LC|Adora frutas maduras e visita com frequência os comedouros dos quintais.
Saíra-sete-cores|Tangara seledon|A.songbird|3ab080 6ad0a0 f08a1a 1a1a1a|patches|beak-short|t|frug|rainforest|Mata Atlântica|b|1.35|17|LC|Tem penas de sete cores diferentes, do azul ao laranja, e anda em bandos com outras aves.
Pica-pau-de-banda-branca|Dryocopus lineatus|A.songbird|1e1e1e f0ece0 e02a2a 2a1a10|stripes|crest beak-long|s|inse|forest|América Latina|b aka:pica-pau|1.15|20|LC|Seu crânio esponjoso absorve o impacto das bicadas fortes nos troncos.
Pica-pau-do-campo|Colaptes campestris|A.songbird|e8c060 f0e0b0 3a2e24 2a1a10|bands|beak-long|s|inse|grassland|América do Sul|b|1.15|20|LC|Prefere caçar formigas e cupins no chão em vez de bicar árvores.
Anu-preto|Crotophaga ani|A.songbird|1a1a1e 2a2a30 3a3a40 2a1a10|none|beak-big tail-long|s|inse|grassland|Américas|b|1.2|19|LC|Vive em grupos que fazem um ninho comunitário, onde várias fêmeas põem os ovos juntas.
Cardeal|Paroaria coronata|A.songbird|9a9a9a f4f4f4 e02a2a 2a1a10|none|crest beak-short|s|gran|grassland|Sul do Brasil|b|1.25|20|LC|Tem um topete vermelho vivo e é uma das aves mais admiradas pelo canto no Sul.
Galo-da-serra|Rupicola rupicola|A.songbird|f2780a f8902a 1a1a1a f0d020|none|crest beak-short|s|frug|rainforest|Amazônia|b|1.15|21|LC|Os machos alaranjados fazem danças em grupo no chão da floresta para impressionar as fêmeas.
Corrupião|Icterus jamacaii|A.songbird|f08a1a f4a030 1a1a1a f0d020|none|beak-short|s|omni|savanna|Caatinga|b aka:sofrê|1.2|21|LC|Também chamado de sofrê, tem plumagem laranja e preta e um canto muito variado.
Trinca-ferro|Saltator similis|A.songbird|4a7a3a 9aa0a0 f4f4f0 2a1a10|none|beak-short|s|frug|forest|América do Sul|b|1.2|20|LC|Tem o bico tão forte que ganhou fama de ser capaz de "trincar o ferro".
Curió|Sporophila angolensis|A.songbird|1a1a1a 8a3a1e 4a2a1a 2a1a10|none|beak-short|t|gran|grassland|América do Sul|b|1.3|19|LC|É famoso pelo canto e muito visado pelo tráfico de aves, o que o tornou raro em várias regiões.
Rolinha-roxa|Columbina talpacoti|A.songbird|b8806a d8b0a0 8a9ab0 2a1a10|spots|beak-short|t|gran|urban|América Latina|b aka:rolinha|1.3|18|LC|É uma das aves mais comuns do Brasil e faz ninho em qualquer cantinho, até em vasos de plantas.
Asa-branca|Patagioenas picazuro|A.songbird|8a7a8a b8a8b0 f4f4f4 e86a2a|none|beak-short|s|gran|savanna|América do Sul|b aka:pombão|1.15|22|LC|É a pomba que inspirou a famosa canção "Asa Branca", de Luiz Gonzaga.
Martim-pescador-grande|Megaceryle torquata|A.songbird|6a8aa8 c86a3a f4f4f4 2a1a10|none|crest beak-long|s|pisc|river|Américas|b|1.15|21|LC|Fica parado num galho sobre o rio e mergulha de cabeça para pegar peixes.
Tuiuiú|Jabiru mycteria|A.wader|f4f4f0 f8f8f4 1a1a1a d02a2a|none|long-legs long-neck beak-big|l|pisc|wetland|Pantanal|b aka:jaburu|0.9|27|LC|É a ave-símbolo do Pantanal e tem um papo vermelho que incha quando fica agitado.
Colhereiro|Platalea ajaja|A.wader|f0a0b8 f8c8d4 d0305a e02a2a|none|long-legs beak-flat|m|pisc|wetland|Américas|b|1.0|24|LC|Fica rosa por causa dos crustáceos que filtra da lama com o bico em forma de colher.
Garça-branca-grande|Ardea alba|A.wader|f8f8f6 fcfcfa f2c020 f2c020|none|long-legs long-neck beak-long|m|pisc|wetland|Mundo todo|b aka:garça|1.0|24|LC|Fica imóvel por minutos dentro d'água esperando um peixe passar e então dá uma bicada certeira.
Guará|Eudocimus ruber|A.wader|e8301e f0502a 1a1a1a 2a1a10|none|long-legs beak-long|m|pisc|wetland|Litoral Norte do Brasil|b|1.0|24|LC|Sua cor vermelha vem dos caranguejos e outros crustáceos dos manguezais que come.
Pato-do-mato|Cairina moschata|A.waterfowl|1e2a2a 2e3a3a f4f4f4 e8c020|patches|beak-flat webbed-feet wattle|m|omni|wetland|América Latina|b|1.05|23|LC|É o ancestral selvagem do pato doméstico conhecido como pato-mudo.
Marreca-irerê|Dendrocygna viduata|A.waterfowl|8a5a3a f4f4f0 1a1a1a 2a1a10|none|beak-flat long-neck webbed-feet|m|omni|wetland|América do Sul e África|b aka:irerê|1.1|22|LC|Assobia enquanto voa e costuma descansar em grandes bandos nas lagoas.
Mutum-do-sudeste|Crax blumenbachii|A.gamebird|1a1a1e 2a2a30 e02a2a 2a1a10|none|crest wattle|l|frug|rainforest|Mata Atlântica|b aka:mutum|0.95|24|EN|Sobrevive em restos de Mata Atlântica graças a programas de criação e soltura.
Jacutinga|Aburria jacutinga|A.gamebird|1a1a20 2a2a30 f4f4f4 c82a2a|none|crest wattle|m|frug|rainforest|Mata Atlântica|b|1.0|23|EN|Come os frutos do palmito-juçara e é essencial para espalhar suas sementes pela floresta.
Biguá|Nannopterum brasilianum|A.seabird|1e1e22 2a2a30 3a3a40 3aa080|none|beak-hooked webbed-feet|m|pisc|river|Américas|b|1.05|23|LC|Depois de mergulhar atrás de peixes, abre as asas ao sol para secá-las.
Atobá-marrom|Sula leucogaster|A.seabird|5a4030 f4f4f0 e8d020 e8d8a0|none|beak-long webbed-feet|m|pisc|ocean|Mares tropicais|b aka:atobá|1.05|25|LC|Mergulha de grandes alturas como uma flecha para pegar peixes.
Tesourão|Fregata magnificens|A.seabird|1a1a20 2a2a30 e02a2a 2a1a10|none|beak-hooked tail-long|l|pisc|ocean|Litoral das Américas|b aka:fragata|0.95|28|LC|O macho infla uma enorme bolsa vermelha no pescoço para atrair as fêmeas.
`);

D.push(`
# ---------- Répteis e anfíbios do Brasil ----------
Jacaré-do-papo-amarelo|Caiman latirostris|R.crocodile|5a6a4a d8d0a0 2a3020 c8a030|bands|spikes tail-long claws|l|carn|wetland|América do Sul|b|0.8|30|LC|Tem o focinho mais largo entre os jacarés e, na época de reprodução, o papo fica amarelado.
Jacaré-açu|Melanosuchus niger|R.crocodile|2a2a24 c8c0a0 1a1a16 c8a030|bands|spikes tail-long|h|carn|river|Amazônia|b|0.75|32|LC|É o maior predador da Amazônia e pode passar de 5 metros de comprimento.
Jacaré-do-pantanal|Caiman yacare|R.crocodile|4a4a3a c8c0a0 2a2a20 c8a030|bands|spikes tail-long|l|carn|wetland|Pantanal|b|0.8|29|LC|O Pantanal abriga uma das maiores populações de jacarés do planeta, com milhões de indivíduos.
Sucuri|Eunectes murinus|R.snake|5a6a3a b8b070 1e1e18 c8a030|spots|tail-long|h|carn|river|Amazônia|b aka:anaconda,sucuri-verde|0.7|30|LC|É a serpente mais pesada do mundo e pode passar de 200 kg.
Jiboia|Boa constrictor|R.snake|a8906a d8c8a0 5a3a24 c8a030|patches|tail-long|l|carn|rainforest|América Latina|b|0.75|28|LC|Não tem veneno: abraça a presa com o corpo até interromper sua circulação.
Jararaca|Bothrops jararaca|R.snake|8a7a5a b8a888 3a3024 c8a030|patches|fangs tail-long|m|carn|forest|Mata Atlântica|b|0.85|24|LC|Do seu veneno foi criado o captopril, um remédio contra a pressão alta usado no mundo todo.
Cascavel|Crotalus durissus|R.snake|a89068 d8c8a8 4a3a28 c8a030|patches|fangs tail-short|m|carn|savanna|América do Sul|b|0.85|24|LC|Avisa que está por perto chacoalhando o guizo na ponta da cauda.
Coral-verdadeira|Micrurus corallinus|R.snake|d82a1e f0e8c0 1a1a1a 1a1a1a|rings|tail-short|s|carn|forest|Mata Atlântica|b aka:cobra-coral|1.0|22|LC|Seus anéis vermelhos, pretos e brancos avisam aos predadores que ela é muito venenosa.
Surucucu|Lachesis muta|R.snake|c8905a e0c8a0 2a1e14 c8a030|patches|fangs|l|carn|rainforest|Amazônia e Mata Atlântica|b n aka:surucucu-pico-de-jaca|0.8|26|LC|É a maior serpente peçonhenta das Américas e pode chegar a 3 metros.
Caninana|Spilotes pullatus|R.snake|1e1e1a f0d020 f0d020 2a1a10|bands|tail-long|l|carn|forest|América Latina|b|0.95|23|LC|É rápida e briguenta quando acuada, mas não tem veneno.
Cobra-de-duas-cabeças|Amphisbaena alba|R.snake|e8c0b0 f0d8c8 c89080 1a1410|rings|tail-short|s|inse|forest|América do Sul|b aka:anfisbena,cobra-cega|1.1|20|LC|Não é cobra nem minhoca: é um réptil que cava túneis e anda tanto para frente quanto para trás.
Jabuti-piranga|Chelonoidis carbonarius|R.tortoise|2a2420 3a302a e0502a 2a1a10|patches|shell|m|herb|forest|América do Sul|b aka:jabuti|0.6|35|NE|Pode viver mais de 50 anos e tem manchas vermelhas nas patas e na cabeça.
Jabuti-tinga|Chelonoidis denticulatus|R.tortoise|4a3a2a 6a5a40 e8b030 2a1a10|patches|shell|m|herb|rainforest|Amazônia|b|0.6|35|VU|É o maior jabuti da América do Sul continental e tem manchas amarelas na cabeça e nas patas.
Tartaruga-da-amazônia|Podocnemis expansa|R.turtle|5a5a48 c8c0a0 3a3a2e 2a1a10|none|shell webbed-feet|l|herb|river|Amazônia|b|0.65|34|NT|É a maior tartaruga de água doce da América do Sul, e as fêmeas desovam juntas nas praias dos rios.
Tartaruga-de-couro|Dermochelys coriacea|R.turtle|2a3038 6a7480 e8ecf0 1a1a1a|speckles|shell webbed-feet|h|carn|ocean|Todos os oceanos (desova no ES)|b aka:tartaruga-gigante|0.65|35|VU|É a maior tartaruga do mundo, tem o casco coberto de couro e se alimenta de águas-vivas.
Tartaruga-verde|Chelonia mydas|R.turtle|6a7a4a c8c098 3a3a24 2a1a10|patches|shell webbed-feet|l|herb|reef|Mares tropicais|b aka:aruanã|0.65|34|LC|Quando adulta vira herbívora e pasta algas e capim marinho no fundo do mar.
Tartaruga-cabeçuda|Caretta caretta|R.turtle|a8602a e8c890 6a3a1a 2a1a10|patches|shell webbed-feet|l|carn|ocean|Todos os oceanos|b|0.65|34|VU|Tem a cabeça grande e mandíbulas fortes para quebrar conchas e caranguejos.
Tartaruga-de-pente|Eretmochelys imbricata|R.turtle|8a5a2a e8d0a0 3a2414 2a1a10|patches|shell webbed-feet beak-hooked|l|carn|reef|Mares tropicais|b|0.65|33|CR|Usa o bico em forma de gancho para comer esponjas nos recifes de coral.
Teiú|Salvator merianae|R.lizard|2a2a24 e8e0c8 f0f0e8 2a1a10|bands|tail-long claws|m|omni|savanna|América do Sul|b aka:tiú,teju|0.95|26|LC|Na época de reprodução consegue aquecer o próprio corpo acima da temperatura do ambiente, algo raro em répteis.
Iguana-verde|Iguana iguana|R.lizard|4a9a3a 8ac860 2a6a2a c8a030|bands|spikes crest tail-long claws|m|herb|rainforest|América Latina|b aka:iguana,camaleão|0.85|28|LC|Tem um "terceiro olho" no alto da cabeça que percebe luz e sombras.
Calango|Tropidurus torquatus|R.lizard|8a7a6a c8c0a8 1a1a1a c8a030|speckles|tail-long|t|inse|urban|América do Sul|b aka:lagarto-de-muro|1.3|18|LC|Vive em muros e pedras e faz "flexões" com as patas da frente para marcar território.
Lagartixa-de-parede|Hemidactylus mabouia|R.lizard|c8b8a0 e8e0d0 8a7a68 c8a030|bands|tail-long big-eyes|t|inse|urban|Mundo todo (veio da África)|b n aka:lagartixa,briba|1.35|17|LC|Anda pelo teto graças a milhões de pelinhos microscópicos nos dedos e solta a cauda para fugir.
Sapo-cururu|Rhinella marina|N.toad|8a7048 d8c8a0 5a4428 c8a030|speckles|tail-none|m|inse|urban|Américas|b n aka:sapo-boi|1.0|24|LC|Tem glândulas atrás dos olhos que soltam um veneno leitoso para se defender.
Perereca-macaco|Phyllomedusa bicolor|N.frog|5aa03a e8e0c8 f4f0e8 3a3a3a|none|big-eyes|s|inse|rainforest|Amazônia|b n aka:kambô|1.15|20|LC|Anda devagar pelos galhos agarrando-se com os dedos, como um macaquinho.
Perereca-de-banheiro|Scinax fuscovarius|N.frog|9a8a70 d8d0b8 5a4a38 c8a030|patches|big-eyes|t|inse|urban|América do Sul|b n aka:perereca|1.3|17|LC|Adora lugares úmidos das casas, como banheiros e caixas-d'água, onde caça insetos.
Rã-pimenta|Leptodactylus labyrinthicus|N.frog|8a6a4a d8c8b0 3a2a1e c8a030|spots|webbed-feet|m|carn|savanna|América do Sul|b n|1.05|23|LC|Os machos têm braços musculosos com espinhos, usados em brigas por território.
Sapinho-pingo-de-ouro|Brachycephalus ephippium|N.frog|f2a01e f8c040 a86010 1a1a1a|none|tail-none|t|inse|forest|Mata Atlântica|b|1.3|16|LC|Cabe na ponta de um dedo e seus ossos brilham sob luz ultravioleta.
Sapo-de-chifres|Ceratophrys aurita|N.toad|6a8a3a a8b878 3a4a20 c8a030|patches|tail-none|m|carn|rainforest|Mata Atlântica|b n aka:sapo-boi-de-chifre|0.95|23|LC|Tem uma boca enorme e engole presas quase do seu tamanho, até outros sapos.
Cecília-anelada|Siphonops annulatus|W.earthworm|3a3a5a 5a5a7a e8e8f0 1a1a1a|rings||s|inse|forest|América do Sul|b c:amphibian aka:cobra-cega,cecília|1.1|20|LC|Parece uma minhoca gigante, mas é um anfíbio sem patas, e os filhotes se alimentam da pele da mãe.
# ---------- Peixes e invertebrados do Brasil ----------
Piranha-vermelha|Pygocentrus nattereri|F.generic|8a9098 e83a2a 4a5058 d82a1e|speckles|fangs|s|carn|river|Amazônia e Pantanal|b aka:piranha|1.2|20|NE|Apesar da fama, é bastante medrosa e vive em cardumes principalmente para se proteger.
Pirarucu|Arapaima gigas|F.generic|5a6a5a d84a2a 2a3a2a c8a030|scales|tail-long|h|pisc|river|Amazônia|b|0.8|30|DD|Pode passar de 2 metros e precisa subir à superfície para respirar ar.
Tambaqui|Colossoma macropomum|F.generic|8a8a5a 3a3a2a 2a2a20 c8a030|none||l|frug|river|Amazônia|b|0.9|26|NE|Tem dentes parecidos com molares humanos para quebrar frutos e sementes que caem na água.
Tucunaré|Cichla ocellaris|F.generic|c8b030 f0e080 1e2a1e d82a1e|bands|dorsal-fin|m|pisc|river|Amazônia|b|1.05|22|NE|Tem uma mancha redonda na cauda que parece um olho e confunde os predadores.
Dourado|Salminus brasiliensis|F.streamlined|e8b02a f8d870 a86a10 d82a1e|scales|fangs|m|pisc|river|Bacia do Prata e Pantanal|b|1.1|22|NE|Chamado de "rei do rio", salta para fora d'água ao subir as corredeiras na piracema.
Pintado|Pseudoplatystoma corruscans|F.generic|8a8a90 f0f0ec 1e1e22 2a1a10|spots|whiskers|l|pisc|river|Bacia do Prata e São Francisco|b n aka:surubim|0.9|26|NE|É um bagre de couro com pintas pretas e longos bigodes que sentem o gosto da água.
Acará-disco|Symphysodon aequifasciatus|F.generic|c86a3a e8a050 3a5ac8 d82a1e|stripes|dorsal-fin|s|omni|river|Amazônia|b aka:disco|1.15|21|NE|Os pais alimentam os filhotes com um muco nutritivo que sai da própria pele.
Acará-bandeira|Pterophyllum scalare|F.generic|d8d8d0 f0f0e8 2a2a28 d82a1e|stripes|long-fins dorsal-fin|s|omni|river|Amazônia|b aka:peixe-anjo|1.2|20|NE|Seu corpo achatado e listrado ajuda a se esconder entre plantas e raízes submersas.
Cardinal|Paracheirodon axelrodi|F.generic|2a6ad8 e83a2a 3ae0f0 1a1a1a|stripes||t|omni|river|Rio Negro (Amazônia)|b aka:tetra-cardinal,neon|1.4|16|NE|Tem uma faixa azul neon que brilha na água escura do Rio Negro e ajuda o cardume a ficar unido.
Lambari|Astyanax lacustris|F.generic|c8c8b8 e8e8e0 f0b020 1a1a1a|none||t|omni|river|América do Sul|b|1.4|15|LC|É um dos peixes mais comuns dos rios brasileiros e vive em cardumes agitados.
Cascudo|Hypostomus plecostomus|F.generic|5a5040 8a8070 2a2418 c8a030|spots|whiskers|s|herb|river|América do Sul|b n aka:acari|0.95|23|NE|Tem a boca em forma de ventosa para raspar algas das pedras e se grudar no fundo.
Poraquê|Electrophorus electricus|F.eel|3a3a30 d86a2a 2a2a24 1a1a1a|none|tail-long|l|pisc|river|Amazônia|b n aka:peixe-elétrico,enguia-elétrica|0.85|25|LC|Produz descargas de centenas de volts para caçar e se defender, e respira ar pela boca.
Arraia-de-fogo|Potamotrygon motoro|F.ray|8a6a3a c8b090 f0a020 c8a030|spots|stinger tail-long|m|carn|river|Bacias do Amazonas e do Prata|b aka:arraia,raia|0.9|24|DD|Tem um ferrão na cauda, por isso é bom arrastar os pés ao entrar no rio para espantá-la.
Cavalo-marinho-do-focinho-longo|Hippocampus reidi|F.seahorse|e8a030 f0c860 a86010 1a1a1a|speckles|tail-prehensile|t|carn|reef|Atlântico Ocidental|b aka:cavalo-marinho|1.1|20|NT|Quem fica "grávido" é o macho, que carrega os ovos numa bolsa na barriga.
Mero|Epinephelus itajara|F.generic|6a6a50 a8a080 3a3a28 c8a030|spots|fangs|h|carn|reef|Atlântico tropical|b aka:canapu|0.75|32|VU|Pode passar de 400 kg e viver mais de 30 anos em naufrágios e costões rochosos.
Baiacu-de-espinho|Chilomycterus spinosus|F.puffer|c8b888 f0ecd8 3a3024 1a1a1a|spots|quills|s|carn|reef|Atlântico Sul|b aka:baiacu|1.1|20|LC|Engole água e vira uma bola cheia de espinhos quando se sente ameaçado.
Caranguejo-uçá|Ucides cordatus|C.crab|3a5a8a c8a070 8a3a6a 1a1a1a|none|pincers|s|omni|wetland|Manguezais do Atlântico|b aka:uçá|1.1|21|NE|Na "andada", milhares saem das tocas no mangue ao mesmo tempo para se reproduzir.
Guaiamum|Cardisoma guanhumi|C.crab|3a5ab8 7aa0e0 e8e8f0 1a1a1a|none|pincers|s|omni|wetland|Litoral do Atlântico|b|1.1|21|NE|É um caranguejo azul que vive em tocas perto do mangue e tem uma garra bem maior que a outra.
Pitu|Macrobrachium carcinus|C.shrimp|5a5a3a 8a8a60 e8a030 1a1a1a|bands|antennae pincers tail-long|s|omni|river|Américas|b aka:camarão-de-água-doce|1.2|20|LC|É um camarão de rio com garras enormes que pode passar de 30 cm.
Lagosta-espinhosa|Panulirus argus|C.lobster|a8603a e8b070 f0d8a0 1a1a1a|spots|antennae|m|omni|reef|Atlântico Ocidental|b aka:lagosta,lagosta-vermelha|0.9|25|DD|Não tem as grandes garras de outras lagostas e se defende com antenas cheias de espinhos.
Aranha-armadeira|Phoneutria nigriventer|S.spider|7a6048 a8906a 2a1e14 1a1a1a|spots|fangs|s|carn|forest|América do Sul|b n|1.15|19|NE|Ganhou esse nome porque se "arma", erguendo as patas da frente, quando se sente ameaçada.
Caranguejeira-salmão|Lasiodora parahybana|S.spider|2a2420 4a3a30 e87a6a 1a1a1a|none|fluffy fangs|m|inse|forest|Nordeste do Brasil|b n aka:caranguejeira,tarântula|0.8|28|NE|É uma das maiores aranhas do mundo e solta pelos irritantes das costas para se defender.
Escorpião-amarelo|Tityus serrulatus|S.scorpion|e8c040 f0d870 6a4a1a 1a1a1a|bands|pincers stinger tail-long|s|inse|urban|Brasil|b n aka:escorpião|1.15|20|NE|Quase todos são fêmeas que se reproduzem sozinhas, sem precisar de machos.
Borboleta-azul|Morpho menelaus|I.butterfly|2a8af0 6a4a2a 1a1a1a 1a1a1a|gradient|antennae|t|frug|rainforest|Amazônia e Mata Atlântica|b aka:morfo,morpho|1.35|16|NE|O azul brilhante das asas não é pigmento: vem de escamas microscópicas que refletem a luz.
Borboleta-88|Diaethria clymena|I.butterfly|1a1a1a e8e4dc d82a2a 1a1a1a|stripes|antennae|t|nect|forest|América do Sul|b aka:oitenta-e-oito|1.4|15|NE|Embaixo das asas tem desenhos que formam o número 88.
Formiga-saúva|Atta sexdens|I.ant|a84a1e c86a3a 6a2a10 1a1a1a|none|antennae|t|herb|forest|América do Sul|b aka:saúva,formiga-cortadeira|1.4|20|NE|Corta folhas para cultivar um fungo dentro do ninho, que é o seu verdadeiro alimento.
Abelha-jataí|Tetragonisca angustula|I.bee|e8b030 f0d070 3a2a14 1a1a1a|none|antennae|t|nect|forest|América Latina|b aka:jataí|1.45|16|NE|Não tem ferrão e produz um mel delicioso, muito usado na medicina popular.
Abelha-uruçu|Melipona scutellaris|I.bee|8a5a2a c88a40 2a1a10 1a1a1a|bands|antennae fluffy|t|nect|forest|Nordeste do Brasil|b aka:uruçu|1.4|17|NE|É uma abelha sem ferrão criada há séculos pelos povos indígenas do Nordeste.
Cigarra|Quesada gigas|I.bee|5a6a3a 8a9a5a 2a3020 c82a1e|none|antennae|t|herb|forest|Américas|b|1.3|17|NE|Os machos cantam alto o bastante para passar de 100 decibéis, e as ninfas vivem anos debaixo da terra.
Vaga-lume-de-cupinzeiro|Pyrearinus termitilluminans|I.beetle|5a4a2a 8a7a4a b8f040 1a1a1a|none|antennae glow|t|inse|savanna|Cerrado (Parque Nacional das Emas)|b n aka:vaga-lume,vagalume|1.3|17|NE|Suas larvas acendem luzes verdes nos cupinzeiros, que brilham à noite como árvores de Natal.
Joaninha-vermelha|Cycloneda sanguinea|I.ladybug|e83a1e f05a3a 1a1a1a 1a1a1a|none|antennae|t|inse|farm|Américas|b|1.4|15|NE|Não tem pintas nas asas e é aliada dos agricultores, pois devora pulgões.
Aruá|Pomacea canaliculata|L.snail|8a6a3a c8a870 3a2a1a 1a1a1a|bands|shell antennae|s|herb|river|América do Sul|b aka:caramujo|1.1|19|NE|Respira ar por um tubo, como um snorkel, e bota ovos cor-de-rosa fora d'água.
Ouriço-do-mar-preto|Echinometra lucunter|E.urchin|3a2a3a 5a4a5a 1a1a1a 1a1a1a|none|quills|s|herb|reef|Atlântico tropical|b|0.95|22|NE|Cava buracos nas rochas com os dentes e os espinhos e vive escondido dentro deles.
Minhocuçu|Rhinodrilus alatus|W.earthworm|c88a7a e0a898 8a5a4a 1a1a1a|rings||m|herb|grassland|Minas Gerais (Cerrado)|b n|0.9|24|NE|É uma minhoca gigante brasileira que pode passar de 1 metro de comprimento.
`);

D.push(`
# ---------- Mamíferos do mundo: carnívoros e grandes herbívoros ----------
Leão|Panthera leo|Q.feline|d8a860 f0dcb0 8a5a2a c8a030|none|mane whiskers ears-round tail-tuft tail-long|l|carn|savanna|África|aka:leoa|0.95|26|VU|É o único felino que vive em grupos familiares, e seu rugido pode ser ouvido a 8 km.
Tigre|Panthera tigris|Q.feline|e8842a f8f0e4 1a1410 e8c030|stripes|whiskers ears-round tail-long|l|carn|forest|Ásia|aka:tigre-de-bengala|0.95|26|EN|É o maior felino do mundo, e as listras da pele são tão únicas quanto as do pelo.
Leopardo|Panthera pardus|Q.feline|e0b060 f4e8cc 2a1e10 b8c040|rosettes|whiskers ears-round tail-long|l|carn|savanna|África e Ásia|n|1.0|25|VU|Consegue carregar presas mais pesadas que ele próprio até o alto das árvores.
Leopardo-das-neves|Panthera uncia|Q.feline|d8d4c8 f4f2ec 4a4a48 a8b870|rosettes|whiskers ears-round tail-long fluffy|l|carn|mountain|Himalaia e Ásia Central|aka:irbis,onça-das-neves|0.95|26|VU|Usa a cauda longa e grossa como cachecol para se proteger do frio.
Guepardo|Acinonyx jubatus|Q.feline|e0b868 f4ead4 1a1410 c8a030|spots|whiskers ears-round tail-long long-legs|l|carn|savanna|África|aka:chita|1.1|23|VU|É o animal terrestre mais rápido do mundo e passa de 100 km/h em poucos segundos.
Lince-ibérico|Lynx pardinus|Q.feline|c8a070 ecdcc0 3a2a1a c8a030|spots|whiskers ears-tufted tail-short|m|carn|forest|Península Ibérica|aka:lince|1.05|22|VU|Já foi o felino mais ameaçado do mundo e se recuperou graças a projetos de conservação.
Caracal|Caracal caracal|Q.feline|c88a50 f0dcc0 1a1410 c8a030|none|ears-tufted whiskers tail-short long-legs|m|carn|desert|África e Ásia|n|1.1|22|LC|Salta até 3 metros de altura para agarrar pássaros em pleno voo.
Gato-de-pallas|Otocolobus manul|Q.feline|a8a094 d8d0c4 4a4038 d8c030|stripes|fluffy ears-round whiskers|s|carn|mountain|Ásia Central|aka:manul|1.1|21|LC|Tem pupilas redondas, e não em fenda, e o pelo mais denso entre todos os felinos.
Lobo-cinzento|Canis lupus|Q.canine|8a8f99 d9dbe0 4a4f59 d9a82b|none|ears-pointy tail-bushy|l|carn|forest|Hemisfério Norte|aka:lobo|1.05|24|LC|Vive em alcateias familiares e uiva para se comunicar a quilômetros de distância.
Raposa-vermelha|Vulpes vulpes|Q.canine|d0602a f4ece0 2a1a10 d8a030|none|ears-pointy tail-bushy whiskers|s|omni|forest|Hemisfério Norte|n aka:raposa|1.2|20|LC|Parece usar o campo magnético da Terra para mirar o pulo quando caça roedores sob a neve.
Feneco|Vulpes zerda|Q.canine|f0d8a8 f8f0dc c8a070 2a1a10|none|ears-long ears-pointy tail-bushy|t|omni|desert|Norte da África (Saara)|n aka:raposa-do-deserto|1.3|19|LC|Suas orelhas enormes servem para ouvir presas sob a areia e para liberar o calor do corpo.
Raposa-do-ártico|Vulpes lagopus|Q.canine|f4f4f2 fafaf8 c8ccd0 d8a030|none|ears-round tail-bushy fluffy|s|carn|arctic|Ártico|aka:raposa-polar|1.2|20|LC|Seu pelo é branco no inverno e marrom no verão para se camuflar o ano inteiro.
Cão-selvagem-africano|Lycaon pictus|Q.canine|8a6a3a d8c098 1a1a1a 2a1a10|patches|ears-round long-legs tail-bushy|m|carn|savanna|África|aka:mabeco|1.15|21|EN|O bando "vota" com espirros na hora de decidir se sai para caçar.
Coiote|Canis latrans|Q.canine|a8987a e0d8c8 5a4a38 d8a030|none|ears-pointy tail-bushy|m|omni|grassland|América do Norte|n|1.15|21|LC|Adapta-se a quase tudo e hoje vive até em grandes cidades como Los Angeles e Nova York.
Hiena-malhada|Crocuta crocuta|Q.canine|b8a070 d8c8a8 3a2a1e 2a1a10|spots|ears-round mane tail-bushy|l|carn|savanna|África|n aka:hiena|1.0|24|LC|Sua "risada" é um sinal de nervosismo, e seus clãs são liderados pelas fêmeas.
Urso-pardo|Ursus arctos|Q.bear|7a5030 a07a50 4a3020 2a1a10|none|ears-round claws hump tail-short|h|omni|forest|Hemisfério Norte|aka:urso,urso-cinzento,grizzly|0.8|28|LC|Pode comer mais de 40 kg de comida por dia antes de hibernar.
Urso-polar|Ursus maritimus|Q.bear|f4f0e4 f8f6ee d8d0c0 1a1a1a|none|ears-round claws tail-short|h|carn|arctic|Ártico|aka:urso-branco|0.8|28|VU|Sua pele é preta e os pelos são transparentes e ocos, o que ajuda a guardar o calor.
Panda-gigante|Ailuropoda melanoleuca|Q.bear|f4f4f0 f0f0ec 1a1a1a 1a1a1a|patches|ears-round mask tail-short|l|herb|mountain|China|aka:panda|0.85|27|VU|Passa até 14 horas por dia comendo bambu e tem um "falso polegar" para segurar os talos.
Urso-de-óculos|Tremarctos ornatus|Q.bear|2a2420 3a302a e8d8a0 2a1a10|none|ears-round mask claws|l|omni|mountain|Andes|aka:urso-andino|0.85|27|VU|É o único urso da América do Sul e tem manchas claras no rosto que parecem óculos.
Panda-vermelho|Ailurus fulgens|Q.raccoon|c8501e 2a1a14 f4ece0 2a1a10|rings|ears-pointy tail-bushy mask|s|herb|mountain|Himalaia e China|aka:panda-pequeno|1.15|22|EN|Foi chamado de panda antes do panda-gigante e usa a cauda felpuda como cobertor.
Guaxinim|Procyon lotor|Q.raccoon|8a8a88 c8c4bc 1a1a1a 1a1a1a|rings|mask tail-bushy ears-round|m|omni|urban|América do Norte|n|1.15|21|LC|Tem mãos muito sensíveis e costuma "lavar" a comida na água antes de comer.
Elefante-africano|Loxodonta africana|Q.elephant|8a8580 a8a49e 5a5650 2a1a10|none|trunk tusks ears-round|h|herb|savanna|África|aka:elefante|0.65|35|EN|É o maior animal terrestre do mundo e usa as orelhas enormes como ventiladores.
Elefante-asiático|Elephas maximus|Q.elephant|7a7470 9a948e c8a090 2a1a10|none|trunk ears-round|h|herb|forest|Sul e Sudeste da Ásia|aka:elefante-indiano|0.65|35|EN|Tem orelhas menores que as do africano e reconhece a si mesmo no espelho.
Girafa|Giraffa camelopardalis|Q.giraffe|e8b060 f4e4c4 8a4a1a 2a1a10|patches|long-neck long-legs horns|h|herb|savanna|África||0.75|28|VU|É o animal mais alto do mundo e tem uma língua azul-escura de até 50 cm.
Ocapi|Okapia johnstoni|Q.giraffe|4a2a24 6a3a30 f4ece0 2a1a10|stripes|ears-long long-legs|l|herb|rainforest|República Democrática do Congo|aka:okapi|0.85|26|EN|Parece mistura de zebra com cavalo, mas é o parente vivo mais próximo da girafa.
Zebra-da-planície|Equus quagga|Q.equine|f4f4f0 f8f8f4 1a1a1a 2a1a10|stripes|mane tail-tuft|l|herb|savanna|África|aka:zebra|0.9|25|NT|Não existem duas zebras com listras iguais, e as listras ajudam a espantar moscas.
Cavalo-de-przewalski|Equus przewalskii|Q.equine|c8a070 e8d8b8 3a2a1a 2a1a10|none|mane tail-long|l|herb|grassland|Mongólia|aka:takhi|0.9|26|EN|É o único cavalo realmente selvagem que sobrou e foi salvo da extinção em zoológicos.
Rinoceronte-branco|Ceratotherium simum|Q.rhino|a8a49c c8c4bc 6a6660 2a1a10|none|horn-nose ears-pointy tail-short|h|herb|savanna|África|aka:rinoceronte|0.7|33|NT|Apesar do nome é cinzento, e tem a boca larga e reta para pastar capim.
Rinoceronte-indiano|Rhinoceros unicornis|Q.rhino|7a7470 9a948e 5a5650 2a1a10|none|horn-nose ears-pointy tail-short|h|herb|grassland|Índia e Nepal||0.7|32|VU|Tem um único chifre e uma pele cheia de dobras que parece uma armadura.
Hipopótamo|Hippopotamus amphibius|Q.hippo|8a7478 d8a8a8 5a4a50 2a1a10|none|ears-round tusks tail-short|h|herb|river|África||0.75|31|VU|Produz um "suor" avermelhado que funciona como protetor solar natural.
Hipopótamo-pigmeu|Choeropsis liberiensis|Q.hippo|4a4038 7a6a60 2a2420 2a1a10|none|ears-round tail-short|l|herb|rainforest|África Ocidental|n|0.8|28|EN|É muito menor que o hipopótamo comum e vive escondido nas florestas e pântanos.
Javali|Sus scrofa|Q.pig|5a4a3a 7a6a58 2a2018 2a1a10|none|tusks ears-pointy tail-short|m|omni|forest|Eurásia (invasor nas Américas)|n|1.0|22|LC|É o ancestral do porco doméstico e virou uma espécie invasora no Brasil.
Javali-africano|Phacochoerus africanus|Q.pig|7a6a5a 9a8a78 3a2e24 2a1a10|none|tusks mane tail-tuft|m|omni|savanna|África|aka:facochero|1.0|22|LC|Corre com a cauda erguida como uma antena e se ajoelha para comer capim.
Anta-malaia|Tapirus indicus|Q.pig|1a1a1a f4f4f0 f4f4f0 2a1a10|patches|trunk ears-round tail-short|l|herb|rainforest|Sudeste Asiático|n aka:tapir-malaio|0.85|27|EN|Tem o corpo preto com uma "sela" branca que, à noite, quebra seu contorno e confunde predadores.
Alce|Alces alces|Q.deer|4a3428 7a6450 2a1e16 2a1a10|none|antlers long-legs beard|h|herb|forest|Hemisfério Norte||0.8|26|LC|É o maior cervo do mundo e consegue mergulhar para comer plantas no fundo de lagos.
Rena|Rangifer tarandus|Q.deer|8a7a68 e8e0d0 4a3a2a 2a1a10|none|antlers fluffy|l|herb|arctic|Ártico|aka:caribu|0.85|25|VU|Machos e fêmeas têm galhada, e seus olhos mudam de dourados para azuis no inverno.
Cervo-vermelho|Cervus elaphus|Q.deer|a8683a d8b890 5a3a1e 2a1a10|none|antlers|l|herb|forest|Europa e Ásia|aka:veado-vermelho|0.9|24|LC|A galhada dos machos cai todo ano e cresce de novo, às vezes mais de 2 cm por dia.
Gazela-de-thomson|Eudorcas thomsonii|Q.deer|d8a060 f4ece0 2a1a10 2a1a10|stripes|horns long-legs tail-short|m|herb|savanna|África Oriental|aka:gazela|1.1|21|NT|Quando vê um predador, dá pulos altos com as patas retas para mostrar que está em forma.
Órix-da-arábia|Oryx leucoryx|Q.deer|f4f0e8 f8f6f0 4a3a2a 2a1a10|none|horns long-legs tail-tuft|l|herb|desert|Península Arábica|aka:órix|1.0|25|VU|Foi extinto na natureza em 1972 e voltou graças a animais criados em cativeiro.
Bisão-americano|Bison bison|Q.bovine|5a3a24 6a4a30 3a2418 2a1a10|none|horns hump beard fluffy|h|herb|grassland|América do Norte|aka:bisão|0.8|27|NT|Mesmo pesando quase uma tonelada, corre a 55 km/h e salta cercas.
Búfalo-africano|Syncerus caffer|Q.bovine|2a2624 3a3430 1a1816 2a1a10|none|horns tail-tuft|h|herb|savanna|África||0.8|26|NT|Vive em manadas de centenas de animais que se defendem juntas até contra leões.
Iaque-selvagem|Bos mutus|Q.bovine|3a2a20 5a4a3a f0e8dc 2a1a10|none|horns hump fluffy|h|herb|mountain|Tibete|aka:iaque|0.8|27|VU|Seu pelo longo quase arrasta no chão e o protege em temperaturas de -40 °C.
Gnu|Connochaetes taurinus|Q.bovine|6a6a70 8a8a90 2a2a2e 2a1a10|stripes|horns beard mane tail-tuft|l|herb|savanna|África||0.9|23|LC|Faz a maior migração terrestre do planeta, com mais de um milhão de animais.
Dromedário|Camelus dromedarius|Q.camel|c8a070 e0c8a0 8a6a40 2a1a10|none|hump long-legs long-neck|h|herb|desert|Norte da África e Oriente Médio|aka:camelo-árabe|0.75|30|NE|A corcova guarda gordura, não água, e ele consegue beber 100 litros em 10 minutos.
Camelo-bactriano|Camelus bactrianus|Q.camel|a07a50 c8a880 6a4a2a 2a1a10|none|hump fluffy long-legs|h|herb|desert|Ásia Central|aka:camelo|0.75|30|NE|Tem duas corcovas e aguenta tanto o calor do deserto quanto invernos de -30 °C.
Lhama|Lama glama|Q.camel|e8dcc8 f4ece0 8a6a48 2a1a10|none|long-neck fluffy ears-long|l|herb|mountain|Andes (doméstica)||0.85|27|NE|Quando se irrita, cospe uma mistura de saliva e comida para avisar que quer distância.
Alpaca|Vicugna pacos|Q.camel|f0e4d0 f8f0e4 c8a880 2a1a10|none|long-neck fluffy ears-pointy|m|herb|mountain|Andes (doméstica)||0.9|25|NE|Sua lã é mais quente que a de ovelha e não tem lanolina, sendo boa para pessoas alérgicas.
Suricato|Suricata suricatta|Q.mustelid|c8a878 e8d8b8 5a4028 1a1a1a|bands|mask ears-round tail-long|t|inse|desert|Sul da África|aka:suricata|1.3|18|LC|Sempre há um "sentinela" de pé vigiando o céu enquanto o grupo procura comida.
Texugo-europeu|Meles meles|Q.mustelid|8a8a88 2a2a2a f4f4f0 2a1a10|stripes|mask claws tail-short|m|omni|forest|Europa|n aka:texugo|1.05|23|LC|Vive em tocas enormes que passam de geração em geração por mais de cem anos.
Texugo-do-mel|Mellivora capensis|Q.mustelid|1a1a1a 2a2a2a e8e8e4 2a1a10|none|claws tail-short ears-none|m|carn|savanna|África e Ásia|aka:ratel|1.1|22|LC|É famoso por ser destemido e enfrenta até leões e cobras venenosas.
Lontra-marinha|Enhydra lutris|Q.mustelid|5a4030 c8b098 3a2a1e 1a1a1a|none|whiskers webbed-feet tail-flat|m|carn|ocean|Pacífico Norte||0.95|23|EN|Dorme boiando de mãos dadas com outras lontras para não ser levada pela correnteza.
Lontra-europeia|Lutra lutra|Q.mustelid|6a4a30 b8a080 3a2a1a 1a1a1a|none|whiskers webbed-feet tail-long|m|pisc|river|Europa e Ásia|n|1.15|21|NT|Fecha as narinas e as orelhas ao mergulhar e segura o fôlego por até 4 minutos.
Arminho|Mustela erminea|Q.mustelid|a86a3a f4ece0 1a1a1a 1a1a1a|none|tail-short whiskers|t|carn|forest|Hemisfério Norte||1.4|16|LC|No inverno fica todo branco, menos a ponta da cauda, que continua preta.
Carcaju|Gulo gulo|Q.mustelid|4a3424 c8a070 2a1e14 2a1a10|bands|claws tail-bushy|m|carn|arctic|Ártico e regiões frias|aka:glutão,wolverine|1.0|23|LC|Mesmo sendo de tamanho médio, consegue espantar ursos e lobos da comida.
`);

D.push(`
# ---------- Mamíferos do mundo: primatas, roedores, marsupiais, morcegos, marinhos ----------
Chimpanzé|Pan troglodytes|P.ape|2a2420 3a302a d8b8a0 6a4020|none|ears-round tail-none|l|omni|rainforest|África Central e Ocidental||0.9|30|EN|Usa gravetos como ferramenta para "pescar" cupins dentro dos cupinzeiros.
Bonobo|Pan paniscus|P.ape|1e1a18 2a2420 3a302a 6a4020|none|ears-round tail-none|l|frug|rainforest|República Democrática do Congo||0.9|30|EN|Resolve conflitos com carinho e brincadeiras e compartilha cerca de 98% do DNA com os humanos.
Gorila-ocidental|Gorilla gorilla|P.ape|2a2a2e 3a3a40 8a8a90 5a3a20|none|tail-none|h|herb|rainforest|África Central|aka:gorila|0.8|31|CR|Os machos adultos ganham pelos prateados nas costas e são chamados de "costas-prateadas".
Orangotango-de-bornéu|Pongo pygmaeus|P.ape|b8501e c8682a 8a3a14 4a2a10|none|tail-none fluffy|l|frug|rainforest|Bornéu|aka:orangotango|0.8|31|CR|Seu nome significa "pessoa da floresta" em malaio, e ele faz uma cama nova nas árvores toda noite.
Gibão-de-mãos-brancas|Hylobates lar|P.ape|c8a878 e0ccaa 1a1a1a 4a2a10|none|tail-none long-legs|m|frug|rainforest|Sudeste Asiático|aka:gibão|1.0|26|EN|Atravessa a floresta balançando-se pelos braços e canta duetos com seu par.
Lêmure-de-cauda-anelada|Lemur catta|P.lemur|a8a8a8 f0f0ec 1a1a1a e88a1a|rings|tail-long big-eyes ears-pointy|s|omni|forest|Madagascar|aka:lêmure|1.1|23|EN|Toma banho de sol sentado com os braços abertos, como se estivesse meditando.
Aye-aye|Daubentonia madagascariensis|P.lemur|3a3430 6a6058 1a1a1a e8a020|none|big-eyes ears-round tail-bushy fluffy|s|inse|rainforest|Madagascar|n aka:ai-ai|1.1|23|EN|Bate nos troncos com um dedo médio longo e fino para achar larvas escondidas.
Sifaka-de-verreaux|Propithecus verreauxi|P.lemur|f4f2ec f8f6f0 4a3a2e e8a020|none|tail-long|m|herb|forest|Madagascar|aka:sifaka|1.0|24|CR|No chão, anda de lado dando pulinhos, como se estivesse dançando.
Lóris-lento|Nycticebus coucang|P.lemur|b8a088 e0d0c0 6a4a30 c8a030|none|big-eyes tail-none|s|omni|rainforest|Sudeste Asiático|n|0.9|22|EN|É um dos raros primatas venenosos: tem glândulas nos braços que produzem toxina.
Társio-filipino|Carlito syrichta|P.lemur|9a8a70 c8b8a0 5a4a38 c8a030|none|big-eyes ears-round tail-long|t|inse|rainforest|Filipinas|n aka:társio|1.3|18|NT|Cada olho é maior que o seu cérebro, e ele gira a cabeça quase 180 graus.
Mandril|Mandrillus sphinx|P.monkey|5a5a40 c8c0a0 d82a1e e8a020|none|beard tail-short|l|omni|rainforest|África Central||1.0|26|VU|É o maior macaco do mundo, e o focinho do macho tem cores vivas de vermelho e azul.
Macaco-japonês|Macaca fuscata|P.monkey|a89a88 d0c4b4 e05a5a 4a2a10|none|fluffy tail-short|m|omni|mountain|Japão|aka:macaco-da-neve|1.0|25|LC|Toma banho em fontes termais para se aquecer no inverno nevado.
Babuíno-sagrado|Papio hamadryas|P.monkey|b8b4a8 d8d4c8 e86a6a 4a2a10|none|mane tail-long|m|omni|savanna|Chifre da África e Arábia|aka:babuíno|1.0|25|LC|Era considerado sagrado no Antigo Egito e aparece em muitas pinturas e estátuas.
Narigudo|Nasalis larvatus|P.monkey|c87a3a f0d8b0 e8a878 4a2a10|none|tail-long|m|herb|rainforest|Bornéu|aka:macaco-narigudo|0.95|24|EN|O macho tem um nariz enorme que amplifica seus chamados e impressiona as fêmeas.
Macaco-dourado-de-nariz-arrebitado|Rhinopithecus roxellana|P.monkey|e8a83a f0c870 6a8ab0 4a2a10|none|fluffy tail-long|m|herb|mountain|China|aka:macaco-dourado|0.95|24|EN|Tem o rosto azul e o nariz arrebitado e vive em florestas nevadas da China.
Esquilo-vermelho|Sciurus vulgaris|Q.rodent|c8602a f4ece0 8a3a14 1a1a1a|none|ears-tufted tail-bushy|t|gran|forest|Europa e Ásia|aka:esquilo|1.35|17|LC|Enterra milhares de nozes no outono e reencontra muitas delas pelo olfato.
Castor-americano|Castor canadensis|Q.rodent|7a4a28 9a6a48 3a3a3a 1a1a1a|none|tail-flat webbed-feet ears-round|m|herb|river|América do Norte|n aka:castor|0.95|24|LC|Constrói barragens de troncos e lama que mudam o curso de rios inteiros.
Porco-espinho-africano|Hystrix cristata|Q.rodent|3a3430 5a5048 f0ece4 1a1a1a|bands|quills crest|m|herb|grassland|Norte da África e Itália|n aka:porco-espinho|1.0|24|LC|Quando ameaçado, chacoalha os espinhos e corre de ré em direção ao inimigo.
Rato-toupeira-pelado|Heterocephalus glaber|Q.rodent|e8b0a0 f0c8b8 c88a7a 1a1a1a|none|tail-short ears-none fangs|t|herb|desert|África Oriental||1.1|30|LC|Quase não sente certos tipos de dor, aguenta pouco oxigênio e vive mais de 30 anos, muito para um roedor.
Chinchila|Chinchilla lanigera|Q.rodent|a8a8b0 e8e8ec 6a6a70 1a1a1a|none|fluffy ears-round tail-bushy whiskers|s|herb|mountain|Andes (Chile)|n|1.2|24|EN|Tem um dos pelos mais densos do mundo, com dezenas de fios saindo de cada poro.
Marmota-alpina|Marmota marmota|Q.rodent|8a6a48 c8a880 4a3424 1a1a1a|none|ears-round tail-bushy|s|herb|mountain|Alpes|aka:marmota|1.0|24|LC|Hiberna até 6 meses por ano, e o coração quase para, batendo poucas vezes por minuto.
Toupeira-nariz-de-estrela|Condylura cristata|Q.rodent|2a2a2e 3a3a40 e88a9a 1a1a1a|none|claws tail-long ears-none|t|inse|wetland|América do Norte|aka:toupeira|1.45|16|LC|Tem 22 tentáculos rosados no focinho que tocam o ambiente várias vezes por segundo.
Jerboa-de-orelhas-longas|Euchoreutes naso|H.kangaroo|d8b890 f4ece0 2a2a2a 1a1a1a|none|ears-long tail-long tail-tuft long-legs|t|inse|desert|Deserto de Gobi|n aka:jerbo|1.45|15|LC|Pula como um canguru em miniatura e tem orelhas maiores que a cabeça.
Lebre-europeia|Lepus europaeus|Q.rabbit|a8885a d8c8a8 2a2a2a c8a030|none|ears-long long-legs tail-short|s|herb|grassland|Europa (introduzida no Brasil)|n aka:lebre|1.2|20|LC|Corre a mais de 70 km/h fazendo zigue-zagues para escapar dos predadores.
Pica-americana|Ochotona princeps|Q.rabbit|8a7a68 c8b8a8 4a3a2a 1a1a1a|none|ears-round tail-none|t|herb|mountain|América do Norte|aka:pika|1.4|16|LC|Parente dos coelhos, junta "fardos de feno" no verão para comer durante o inverno.
Canguru-vermelho|Osphranter rufus|H.kangaroo|c8603a e8c8a8 6a3a1a 1a1a1a|none|ears-long tail-long pouch|l|herb|desert|Austrália|aka:canguru|0.9|25|LC|Dá saltos de até 8 metros e usa a cauda forte como uma quinta perna.
Canguru-cinzento-oriental|Macropus giganteus|H.kangaroo|8a8078 c8c0b8 4a4038 1a1a1a|none|ears-long tail-long pouch|l|herb|grassland|Austrália||0.9|24|LC|O filhote nasce do tamanho de um feijão e passa meses dentro da bolsa da mãe.
Uálabi-de-bennett|Notamacropus rufogriseus|H.kangaroo|9a8a7a d8d0c4 6a3a20 1a1a1a|none|ears-long tail-long pouch|m|herb|forest|Austrália e Tasmânia|aka:wallaby,uálabi|1.0|22|LC|É um canguru menor que se adaptou bem ao frio da Tasmânia.
Coala|Phascolarctos cinereus|Q.bear|9a9a9e d8d8d8 4a4a4e 3a2a1a|none|ears-round fluffy tail-none pouch|m|herb|forest|Austrália||0.6|26|VU|Come quase só folhas de eucalipto e dorme até 20 horas por dia para poupar energia.
Vombate|Vombatus ursinus|Q.bear|8a7a68 a89a88 5a4a3a 1a1a1a|none|ears-round tail-none claws pouch|m|herb|forest|Austrália|n aka:wombat|0.85|26|LC|Faz cocôs em forma de cubo, que usa para marcar território.
Diabo-da-tasmânia|Sarcophilus harrisii|Q.marsupial|1e1a18 2a2420 f4f0e8 2a1a10|patches|ears-round fangs tail-short pouch|s|carn|forest|Tasmânia|n|1.1|21|EN|Tem uma das mordidas mais fortes entre os mamíferos em relação ao tamanho do corpo.
Quoll-malhado|Dasyurus maculatus|Q.marsupial|7a4a2a b88a6a f4f0e8 1a1a1a|spots|ears-round tail-long pouch|s|carn|forest|Austrália|n|1.2|19|NT|É um marsupial carnívoro de pintas brancas que sobe em árvores para caçar.
Bilby|Macrotis lagotis|Q.marsupial|a8a4a8 e8e4e0 1a1a1a 1a1a1a|none|ears-long tail-long pouch|s|omni|desert|Austrália|n|1.2|19|VU|Na Austrália, ele substitui o coelho como símbolo da Páscoa.
Petauro-do-açúcar|Petaurus breviceps|Q.marsupial|9a9aa0 e8e4dc 3a3a3a 1a1a1a|stripes|big-eyes tail-long pouch|t|omni|forest|Austrália e Nova Guiné|n aka:sugar-glider|1.35|17|LC|Plana entre as árvores abrindo uma membrana de pele entre as patas, como uma asa-delta.
Ornitorrinco|Ornithorhynchus anatinus|Q.mustelid|6a4a30 a8886a 3a3a3a 1a1a1a|none|beak-flat tail-flat webbed-feet|s|carn|river|Austrália|n|1.1|24|NT|É um mamífero que bota ovos, tem bico de pato e os machos têm esporões venenosos.
Équidna-de-bico-curto|Tachyglossus aculeatus|Q.hedgehog|4a3a2a 6a5a48 f0e0c0 1a1a1a|none|quills beak-long|s|inse|forest|Austrália e Nova Guiné|aka:equidna|0.8|30|LC|Assim como o ornitorrinco, é um mamífero que bota ovos.
Ouriço-europeu|Erinaceus europaeus|Q.hedgehog|8a7058 d8c8a8 f0e8d8 1a1a1a|none|quills ears-round|t|inse|forest|Europa|n aka:ouriço,porco-espinho-europeu|1.25|19|NT|Quando ameaçado, se enrola numa bola com milhares de espinhos.
Ouriço-pigmeu-africano|Atelerix albiventris|Q.hedgehog|c8b8a8 f4f0e8 6a5a48 1a1a1a|none|quills ears-round|t|inse|savanna|África|n aka:ouriço-pigmeu|1.3|18|LC|Resiste ao veneno de algumas cobras e escorpiões e é criado como pet em vários países.
Pangolim-de-temminck|Smutsia temminckii|Q.armadillo|8a6a48 c8a880 5a4028 1a1a1a|scales|claws tail-long shell|m|inse|savanna|África|n aka:pangolim|0.9|23|VU|É o único mamífero coberto de escamas e se enrola como uma bola quando ameaçado.
Porco-da-terra|Orycteropus afer|Q.anteater|c8a8a0 e0ccc0 8a6a60 1a1a1a|none|ears-long claws tail-long|l|inse|savanna|África|n aka:aardvark,oricteropo|0.9|24|LC|Cava tão rápido que some no chão em minutos, e suas tocas viram abrigo de outros bichos.
Raposa-voadora-grande|Pteropus vampyrus|B.bat|2a2420 3a302a c8702a 2a1a10|none|ears-pointy claws|m|frug|rainforest|Sudeste Asiático|n aka:raposa-voadora|1.0|25|EN|É um dos maiores morcegos do mundo, com asas de mais de 1,5 metro de ponta a ponta.
Morcego-branco-hondurenho|Ectophylla alba|B.bat|f4f4f0 f8f8f4 f0c020 1a1a1a|none|ears-round|t|frug|rainforest|América Central|n aka:morcego-branco|1.4|16|NT|Corta folhas de helicônia para montar "barracas" onde dorme em grupo.
Morcego-orelhudo|Plecotus auritus|B.bat|8a7a68 c8b8a8 5a4a3a 1a1a1a|none|ears-long|t|inse|forest|Europa|n|1.4|19|LC|Suas orelhas são quase do tamanho do corpo e captam até os passos de insetos.
Baleia-azul|Balaenoptera musculus|M.whale|4a6a8a 8aa0b8 2a4a6a 1a1a1a|speckles||h|filt|ocean|Todos os oceanos|aka:baleia|0.6|35|EN|É o maior animal que já existiu, e seu coração tem o tamanho de um carro pequeno.
Baleia-jubarte|Megaptera novaeangliae|M.whale|2a3038 e8ecf0 c8ccd0 1a1a1a|none|hump long-fins|h|filt|ocean|Todos os oceanos (Abrolhos, BA)|b aka:jubarte|0.65|34|LC|Os machos cantam músicas complexas que podem durar horas e mudam a cada ano.
Baleia-franca-austral|Eubalaena australis|M.whale|1e2024 2a2e34 e8e4dc 1a1a1a|none||h|filt|ocean|Hemisfério Sul (litoral de SC)|b aka:baleia-franca|0.6|35|LC|Tem calos brancos na cabeça, diferentes em cada indivíduo, e visita Santa Catarina para ter filhotes.
Cachalote|Physeter macrocephalus|M.whale|5a5a60 7a7a80 3a3a40 1a1a1a|none|fangs|h|carn|deepsea|Todos os oceanos||0.65|34|VU|Mergulha a mais de mil metros para caçar lulas e tem o maior cérebro do reino animal.
Narval|Monodon monoceros|M.whale|8a8a8a e8e8e4 3a3a3a 1a1a1a|speckles|tusks|l|pisc|arctic|Ártico||0.75|30|LC|O "chifre" do narval é um dente que cresce em espiral e pode passar de 2 metros.
Beluga|Delphinapterus leucas|M.whale|f4f4f0 f8f8f4 d8dce0 1a1a1a|none||l|pisc|arctic|Ártico|aka:baleia-branca|0.8|30|LC|É chamada de "canário-do-mar" porque faz assobios, cliques e chiados.
Orca|Orcinus orca|M.dolphin|1a1a1e f4f4f4 f4f4f4 1a1a1a|patches|dorsal-fin|h|carn|ocean|Todos os oceanos|aka:baleia-assassina|0.8|32|DD|É o maior dos golfinhos, e cada grupo tem um "dialeto" e técnicas de caça próprias.
Golfinho-nariz-de-garrafa|Tursiops truncatus|M.dolphin|7a8a98 e8ecf0 5a6a78 1a1a1a|gradient|dorsal-fin beak-short|l|pisc|ocean|Mares temperados e tropicais|b aka:golfinho,boto-de-laguna|0.9|28|LC|Em Laguna (SC), ajuda pescadores a cercar tainhas numa parceria que dura gerações.
Golfinho-rotador|Stenella longirostris|M.dolphin|5a6a7a d8dce4 3a4a5a 1a1a1a|gradient|dorsal-fin beak-long|m|pisc|ocean|Mares tropicais (Fernando de Noronha)|b|1.0|25|LC|Dá saltos girando várias vezes no ar, e grandes grupos descansam na baía de Fernando de Noronha.
Foca-comum|Phoca vitulina|M.seal|8a8a88 c8c8c0 4a4a48 1a1a1a|speckles|whiskers|l|pisc|ocean|Atlântico Norte e Pacífico Norte|aka:foca|0.9|26|LC|Seus bigodes sentem o rastro na água deixado por peixes que passaram segundos antes.
Lobo-marinho-sul-americano|Arctocephalus australis|M.seal|6b5848 a89280 3d3128 1a1a1a|none|whiskers ears-round|l|pisc|ocean|América do Sul (visita o litoral do RS)|b aka:lobo-marinho|0.95|24|LC|Diferente das focas, tem orelhinhas visíveis e "anda" em terra apoiado nas nadadeiras.
Leão-marinho-da-califórnia|Zalophus californianus|M.seal|6a4a30 8a6a50 3a2a1a 1a1a1a|none|whiskers ears-round|l|pisc|ocean|Pacífico Norte|aka:leão-marinho|0.95|25|LC|É muito brincalhão e consegue "bater palmas" com as nadadeiras da frente.
Elefante-marinho-do-sul|Mirounga leonina|M.seal|7a6a5a 9a8a78 4a3a2a 1a1a1a|none|trunk whiskers|h|pisc|ocean|Mares do Sul e Antártida|aka:elefante-marinho|0.75|28|LC|O macho tem um nariz inflável em forma de tromba e pode pesar 4 toneladas.
Foca-leopardo|Hydrurga leptonyx|M.seal|5a6068 c8ccd0 2a2e34 1a1a1a|spots|fangs whiskers|l|carn|arctic|Antártida||0.9|26|LC|É uma predadora poderosa que caça pinguins nas bordas do gelo.
Morsa|Odobenus rosmarus|M.walrus|a8705a c89a80 6a4030 1a1a1a|none|tusks whiskers|h|carn|arctic|Ártico||0.8|30|VU|Usa as presas enormes como ganchos para se puxar para cima do gelo.
Dugongo|Dugong dugon|M.manatee|8a7a70 b8a898 5a4a40 1a1a1a|none|whiskers tail-flat|h|herb|reef|Oceanos Índico e Pacífico||0.7|32|VU|Os marinheiros antigos podem ter confundido dugongos com sereias.
`);

D.push(`
# ---------- Animais domésticos ----------
Cachorro|Canis familiaris|Q.canine|c8904a f0dcc0 6a4020 4a2a10|patches|ears-pointy tail-long whiskers|m|omni|urban|Mundo todo (doméstico)|aka:cão,cachorrinho,vira-lata|1.1|24|NE|Foi o primeiro animal domesticado, há mais de 15 mil anos, e tem um olfato muitas vezes melhor que o nosso.
Gato|Felis catus|Q.feline|e8a050 f8ecd8 a85a20 7ac040|stripes|whiskers ears-pointy tail-long|s|carn|urban|Mundo todo (doméstico)|aka:gato-doméstico,gatinho|1.15|24|NE|Passa cerca de dois terços do dia dormindo e usa o ronronar também para se acalmar.
Galinha|Gallus gallus domesticus|A.gamebird|c8642a e8a060 d82a1e e8a020|none|crest wattle|s|gran|farm|Mundo todo (doméstica)|aka:galo,frango,pintinho|1.15|21|NE|Estudos com proteínas fósseis mostram que está entre os parentes vivos mais próximos do tiranossauro.
Pato-doméstico|Anas platyrhynchos domesticus|A.waterfowl|f4f4f0 f8f8f4 f0a020 1a1a1a|none|beak-flat webbed-feet|m|omni|farm|Mundo todo (doméstico)|aka:pato|1.1|22|NE|Descende do pato-real e tem penas cobertas por um óleo que as deixa à prova d'água.
Peru|Meleagris gallopavo|A.gamebird|4a3428 6a5040 d82a1e 2a1a10|bands|wattle tail-fan|l|omni|farm|América do Norte (doméstico no mundo todo)||1.0|23|LC|A pele da cabeça muda de cor, do azul ao vermelho, conforme o humor.
Vaca|Bos taurus|Q.bovine|f4f2ec f8f6f2 1a1a1a 2a1a10|patches|horns tail-tuft|h|herb|farm|Mundo todo (doméstica)|aka:boi,gado,bezerro|0.85|27|NE|Tem um estômago com quatro compartimentos e passa até 8 horas por dia ruminando.
Zebu|Bos indicus|Q.bovine|e8e4dc f0ece4 9a9890 2a1a10|none|horns hump ears-long|h|herb|farm|Índia (base do gado brasileiro)|aka:nelore,boi-nelore|0.85|27|NE|Tem uma corcova no pescoço e deu origem à maior parte do gado criado no Brasil.
Cavalo|Equus caballus|Q.equine|8a5030 a8704a 2a1a10 2a1a10|none|mane tail-long|l|herb|farm|Mundo todo (doméstico)|aka:égua,potro,pônei|0.9|28|NE|Consegue cochilar em pé travando as articulações das pernas.
Jumento|Equus asinus|Q.equine|8a8480 d8d4cc 3a3430 2a1a10|none|ears-long mane tail-tuft|m|herb|farm|Mundo todo (doméstico)|aka:jegue,asno,burro|0.9|28|NE|Suas orelhas enormes ajudam a ouvir outros jumentos a quilômetros de distância.
Porco|Sus domesticus|Q.pig|f0b0a8 f4c4bc d88a88 2a1a10|none|ears-pointy tail-short|m|omni|farm|Mundo todo (doméstico)|aka:porquinho,leitão|1.0|24|NE|É muito inteligente e rola na lama para se refrescar, pois quase não transpira.
Ovelha|Ovis aries|Q.bovine|f0ece0 f4f0e4 2a2420 2a1a10|none|fluffy horns ears-long tail-short|m|herb|farm|Mundo todo (doméstica)|aka:carneiro,cordeiro|0.95|24|NE|Reconhece o rosto de dezenas de outras ovelhas, e até de pessoas, por anos.
Cabra|Capra hircus|Q.bovine|f0ece4 f4f0e8 8a6a4a e8b030|none|horns beard ears-long tail-short|m|herb|farm|Mundo todo (doméstica)|aka:bode,cabrito|1.0|24|NE|Tem pupilas retangulares que lhe dão uma visão panorâmica quase completa.
Coelho|Oryctolagus cuniculus|Q.rabbit|f4f0ec f8f6f2 e8a0a8 d82a3a|none|ears-long tail-short whiskers|s|herb|urban|Península Ibérica (doméstico no mundo todo)|aka:coelhinho|1.25|21|EN|Quando está muito feliz, dá pulos e giros no ar chamados de "binky".
Hamster-sírio|Mesocricetus auratus|Q.rodent|e8a860 f8ecd8 c8804a 1a1a1a|none|ears-round tail-none whiskers|t|gran|urban|Síria (pet no mundo todo)|n aka:hamster|1.4|16|VU|Guarda comida nas bochechas, que se esticam até os ombros.
Porquinho-da-índia|Cavia porcellus|Q.rodent|e8a050 f4f0e8 6a4020 1a1a1a|patches|ears-round tail-none|s|herb|urban|Andes (doméstico)|aka:cobaia,porquinho|1.25|20|NE|Quando está feliz, dá pulinhos no ar chamados de "popcorn".
Camundongo|Mus musculus|Q.rodent|9a9090 e0d8d0 e8a0a8 1a1a1a|none|ears-round tail-long whiskers|t|omni|urban|Mundo todo|n aka:rato,ratinho|1.5|14|LC|Os machos cantam melodias ultrassônicas que os humanos não conseguem ouvir.
Furão|Mustela furo|Q.mustelid|e8dcc8 f4ece0 6a4a30 1a1a1a|none|mask tail-long whiskers|s|carn|urban|Europa (doméstico)|aka:ferret|1.3|20|NE|Quando está animado, dá pulinhos de lado conhecidos como "dança da guerra".
Peixe-dourado|Carassius auratus|F.generic|f08a1a f8b040 e8601a 1a1a1a|scales|long-fins|t|omni|river|China (aquário no mundo todo)|aka:kinguio,peixinho-dourado|1.2|22|LC|Tem memória de meses, não de três segundos, e pode aprender truques.
Carpa-koi|Cyprinus rubrofuscus|F.generic|f4f0e8 f8f6f0 e83a1e 1a1a1a|patches|whiskers|m|omni|river|Japão (lagos ornamentais)|aka:koi,carpa|0.9|33|NE|Pode viver mais de 50 anos em lagos ornamentais.
Peixe-beta|Betta splendens|F.generic|c81e3a d83a5a 2a3ad8 1a1a1a|gradient|long-fins|t|carn|river|Sudeste Asiático|aka:betta,peixe-de-briga|1.3|17|VU|Respira ar na superfície, e o macho constrói um ninho de bolhas para os ovos.
Guppy|Poecilia reticulata|F.generic|8a8aa0 c8c8d0 f08a1a 1a1a1a|spots|long-fins|t|omni|river|Norte da América do Sul|aka:lebiste,barrigudinho|1.4|15|LC|Dá à luz filhotes que já nascem nadando, em vez de botar ovos.
Periquito-australiano|Melopsittacus undulatus|A.parrot|7ac83a b8e050 1a1a1a 1a1a1a|bands|beak-hooked tail-long|t|gran|grassland|Austrália (pet no mundo todo)|aka:periquito|1.35|20|LC|Na natureza vive em bandos enormes e enxerga cores ultravioleta nas penas dos outros.
Calopsita|Nymphicus hollandicus|A.parrot|a8a8a8 c8c8c0 f8d830 1a1a1a|none|crest beak-hooked tail-long|s|gran|grassland|Austrália (pet no mundo todo)||1.25|23|LC|Levanta o topete quando está animada ou assustada e assobia músicas que aprende.
Canário-belga|Serinus canaria|A.songbird|f8e030 fcf080 e8b020 1a1a1a|none|beak-short|t|gran|urban|Ilhas Canárias (pet no mundo todo)|aka:canário|1.3|20|LC|Era levado para dentro das minas de carvão para avisar os mineiros sobre gases perigosos.
Pombo-doméstico|Columba livia|A.songbird|8a8a98 a8a8b8 5ab07a e86a1a|bands|beak-short|s|gran|urban|Mundo todo|aka:pombo,pomba|1.15|22|LC|Acha o caminho de casa a centenas de quilômetros e já levou mensagens em guerras.
# ---------- Aves do mundo ----------
Águia-de-cabeça-branca|Haliaeetus leucocephalus|A.raptor|4a3020 5a3a28 f8f8f4 f0d020|none|beak-hooked claws|l|pisc|river|América do Norte|aka:águia-americana|0.85|30|LC|É o símbolo dos Estados Unidos e constrói ninhos que podem pesar mais de uma tonelada.
Águia-real|Aquila chrysaetos|A.raptor|6a4a2a 8a6a48 d8a850 c88a20|none|beak-hooked claws|l|carn|mountain|Hemisfério Norte|aka:águia|0.85|30|LC|Mergulha atrás das presas a mais de 240 km/h.
Falcão-peregrino|Falco peregrinus|A.raptor|5a6a7a f0ece4 1e2a3a 2a1a10|bands|beak-hooked claws|m|carn|urban|Mundo todo|aka:falcão|1.1|26|LC|É o animal mais rápido do planeta: em mergulho passa de 300 km/h.
Condor-dos-andes|Vultur gryphus|A.raptor|1e1e22 2a2a30 f4f4f0 a8301e|none|beak-hooked wattle|h|carn|mountain|Andes|aka:condor|0.75|33|VU|Tem uma das maiores envergaduras entre as aves e plana por horas sem bater as asas.
Serpentário|Sagittarius serpentarius|A.raptor|b8b8b4 d8d8d4 1a1a1a e86a1a|none|crest long-legs beak-hooked|l|carn|savanna|África|aka:secretário|0.9|26|EN|Caça cobras a pontapés, com golpes rápidos das longas pernas.
Coruja-das-neves|Bubo scandiacus|A.owl|f8f8f4 fcfcfa 3a3a3a f0c020|speckles|big-eyes fluffy|m|carn|arctic|Ártico||0.95|26|VU|Caça de dia durante o verão ártico, quando o sol quase não se põe.
Bufo-real|Bubo bubo|A.owl|a8784a d8b080 3a2a1a e8801a|stripes|big-eyes ears-tufted|l|carn|forest|Europa e Ásia|n aka:bufo,corujão|0.9|28|LC|É uma das maiores corujas do mundo e caça até raposas pequenas.
Papagaio-cinzento|Psittacus erithacus|A.parrot|9a9a9e c8c8c8 d82a1e f0f0e8|speckles|beak-hooked|m|frug|rainforest|África Central|aka:papagaio-do-congo|0.9|33|EN|É um dos animais mais inteligentes, capaz de aprender centenas de palavras.
Cacatua-de-crista-amarela|Cacatua galerita|A.parrot|f8f8f4 fcfcfa f8d830 1a1a1a|none|crest beak-hooked|m|gran|forest|Austrália|aka:cacatua|0.9|34|LC|Pode viver mais de 70 anos e já foi vista dançando no ritmo da música.
Kakapo|Strigops habroptilus|A.parrot|7aa040 b8c868 3a5020 2a1a10|speckles|beak-hooked|m|herb|forest|Nova Zelândia|n aka:kākāpō|0.7|34|CR|É o papagaio mais pesado do mundo, não voa e tem cheiro de mel.
Calau-rinoceronte|Buceros rhinoceros|A.toucan|1a1a1a f4f4f0 e86a1a e83a1a|none|beak-big crest|l|frug|rainforest|Sudeste Asiático|aka:calau|0.9|28|VU|A fêmea se fecha no ninho dentro de uma árvore e o macho a alimenta por uma fresta.
Beija-flor-abelha|Mellisuga helenae|A.hummingbird|3a8ab0 e8e8e4 e83a5a 111111|none|beak-long|t|nect|forest|Cuba||1.5|14|NT|É a menor ave do mundo, com cerca de 5 cm e menos de 2 gramas.
Pavão|Pavo cristatus|A.gamebird|1e5ab8 2a6ac8 2a9a6a 1a1a1a|spots|crest tail-fan|l|omni|forest|Índia e Sri Lanka|aka:pavão-indiano|0.95|28|LC|A cauda do macho tem cerca de 200 penas com "olhos" que ele abre em leque para cortejar.
Faisão-dourado|Chrysolophus pictus|A.gamebird|e83a1a f8d830 f0a020 f0d020|bands|crest tail-long|m|gran|forest|China|aka:faisão|1.1|22|LC|O macho tem penas douradas e vermelhas e uma capa listrada no pescoço.
Galinha-d'angola|Numida meleagris|A.gamebird|3a3a48 5a5a68 f4f4f0 2a1a10|speckles|wattle|m|omni|savanna|África (criada no Brasil)|aka:galinha-da-angola,guiné,capote|1.1|22|LC|Seu grito parece dizer "tô fraco, tô fraco" e serve de alarme para o quintal todo.
Pato-real|Anas platyrhynchos|A.waterfowl|8a7a68 c8b8a0 1a6a3a 1a1a1a|none|beak-flat webbed-feet|m|omni|wetland|Hemisfério Norte|aka:pato-selvagem|1.05|22|LC|É o ancestral da maioria dos patos domésticos do mundo.
Cisne-negro|Cygnus atratus|A.waterfowl|1e1e22 2a2a30 e83a2a e82a1a|none|long-neck beak-flat webbed-feet|l|herb|wetland|Austrália||0.85|28|LC|Até ser visto na Austrália, os europeus achavam que todo cisne era branco.
Cisne-de-pescoço-preto|Cygnus melancoryphus|A.waterfowl|f8f8f4 fcfcfa 1a1a1a d82a2a|none|long-neck beak-flat webbed-feet|l|herb|wetland|Sul da América do Sul|b aka:cisne|0.85|27|LC|Os filhotes viajam nas costas dos pais, aconchegados entre as asas.
Pato-mandarim|Aix galericulata|A.waterfowl|e8862a f4ece0 2a6a8a 1a1a1a|patches|crest beak-flat|s|omni|forest|Leste da Ásia|aka:mandarim|1.15|22|LC|Os filhotes pulam do ninho no alto das árvores logo depois de nascer, sem se machucar.
Flamingo-comum|Phoenicopterus roseus|A.wader|f0a0b0 f8c8d0 1a1a1a f0d020|none|long-neck long-legs beak-hooked|l|filt|wetland|África, Europa e Ásia|aka:flamingo|0.9|30|LC|Nasce cinza e fica rosado por causa dos pigmentos dos camarõezinhos e algas que come.
Grou-coroado-cinzento|Balearica regulorum|A.wader|8a8a90 a8a8b0 f0c040 e8e8e8|none|crest long-legs long-neck|l|omni|grassland|África Oriental e Austral|aka:grou-coroado|0.95|27|EN|Tem uma coroa de penas douradas e dança pulando e abrindo as asas.
Bico-de-sapato|Balaeniceps rex|A.wader|8a96a0 a8b4bc 6a767e e8e8c0|none|beak-big long-legs|l|pisc|wetland|África Oriental||0.85|28|VU|Tem um bico enorme em forma de tamanco e fica imóvel por horas esperando um peixe.
Pelicano-pardo|Pelecanus occidentalis|A.seabird|8a7a68 b8a890 f0e0b0 e8e8e0|none|beak-big webbed-feet|l|pisc|ocean|Américas|aka:pelicano|0.9|27|LC|Mergulha de cabeça e recolhe os peixes na bolsa do bico, onde cabem litros de água.
Pinguim-imperador|Aptenodytes forsteri|A.penguin|2a3038 f8f8f4 f0b020 1a1a1a|none|beak-short|l|pisc|arctic|Antártida||0.85|28|NT|O macho choca o ovo sobre os pés por cerca de dois meses, sem comer, no inverno antártico.
Pinguim-de-magalhães|Spheniscus magellanicus|A.penguin|2a2a2e f8f8f4 1a1a1a 2a1a10|bands|beak-short|m|pisc|ocean|Patagônia (visita o litoral do Brasil)|b aka:pinguim|0.95|25|LC|No inverno nada até o litoral brasileiro, e alguns jovens acabam aparecendo nas praias.
Pinguim-de-barbicha|Pygoscelis antarcticus|A.penguin|2a2a30 f8f8f4 1a1a1a d82a1a|none|beak-short|m|pisc|arctic|Antártida||0.95|24|LC|Tem uma linha preta sob o bico que parece a alça de um capacete.
Pinguim-saltador-da-rocha|Eudyptes chrysocome|A.penguin|2a2e38 f8f8f4 f8d020 d82a1a|none|crest beak-short|s|pisc|ocean|Ilhas subantárticas||1.0|22|VU|Sobe pedras dando pulos com os pés juntos e tem "sobrancelhas" de penas amarelas.
Avestruz|Struthio camelus|A.ratite|1e1e1e f0ece4 f0b0a0 2a1a10|none|long-neck long-legs fluffy|h|omni|savanna|África||0.85|30|LC|É a maior ave do mundo, bota o maior ovo e corre a 70 km/h.
Emu|Dromaius novaehollandiae|A.ratite|6a5a48 8a7a68 3a5a8a d8a020|none|long-neck long-legs fluffy|l|omni|grassland|Austrália|aka:emu|0.9|27|LC|Como na ema, quem choca os ovos e cuida dos filhotes é o macho.
Casuar|Casuarius casuarius|A.ratite|1a1a1a 2a2a2a 2a6ad8 d8a020|none|crest wattle long-legs|l|frug|rainforest|Austrália e Nova Guiné|aka:casuar-do-sul|0.85|28|LC|Tem um capacete na cabeça e garras afiadas nas patas, e é considerado uma das aves mais perigosas do mundo.
Kiwi-marrom|Apteryx mantelli|A.ratite|8a6a48 a8886a 5a4028 1a1a1a|none|beak-long fluffy|s|inse|forest|Nova Zelândia|n aka:kiwi|1.0|26|VU|Tem narinas na ponta do bico e bota um ovo enorme, de cerca de 20% do seu peso.
Albatroz-errante|Diomedea exulans|A.seabird|f8f8f4 fcfcfa 2a2a30 2a1a10|none|beak-hooked webbed-feet|l|pisc|ocean|Oceanos do Sul|aka:albatroz|0.75|34|VU|Tem a maior envergadura entre as aves vivas, passando de 3 metros.
Papagaio-do-mar|Fratercula arctica|A.seabird|1e1e22 f8f8f4 f06a1a 1a1a1a|none|beak-big webbed-feet|s|pisc|ocean|Atlântico Norte|aka:puffin|1.15|23|VU|Consegue carregar mais de dez peixinhos no bico ao mesmo tempo.
Gaivotão|Larus dominicanus|A.seabird|f4f4f0 f8f8f4 1e1e22 f0d020|none|webbed-feet|m|omni|ocean|Hemisfério Sul (litoral do Brasil)|b aka:gaivota|1.0|25|LC|Quebra mariscos soltando-os do alto sobre as pedras.
Corvo|Corvus corax|A.songbird|1a1a22 2a2a32 3a3a4a 2a1a10|none|beak-short|m|omni|mountain|Hemisfério Norte|aka:corvo-comum|1.0|28|LC|Resolve quebra-cabeças, usa ferramentas e se lembra de rostos humanos por anos.
Ave-do-paraíso-de-raggiana|Paradisaea raggiana|A.songbird|6a3a1e 8a5a3a e8501e f0d020|none|tail-long tail-fan|s|frug|rainforest|Nova Guiné|aka:ave-do-paraíso|1.15|22|LC|Os machos exibem plumas alaranjadas em danças elaboradas para as fêmeas.
Pisco-de-peito-ruivo|Erithacus rubecula|A.songbird|8a6a48 f0e8dc e8701e 1a1a1a|none|beak-short|t|inse|forest|Europa|aka:pisco|1.35|17|LC|Canta até à noite perto de luzes de rua e é uma ave-símbolo do Natal no Reino Unido.
Andorinha-de-bando|Hirundo rustica|A.songbird|1e3a6a f4e8dc c8501e 1a1a1a|none|tail-long beak-short|t|inse|grassland|Mundo todo (inverna no Brasil)|aka:andorinha|1.35|19|LC|Migra milhares de quilômetros do Hemisfério Norte até a América do Sul todo ano.
Guarda-rios|Alcedo atthis|A.songbird|2a8ac8 e8802a 3ab0d8 1a1a1a|none|beak-long|t|pisc|river|Europa, Ásia e África|aka:martim-pescador-comum|1.3|18|LC|O formato do seu bico inspirou o nariz do trem-bala japonês.
`);

D.push(`
# ---------- Répteis e anfíbios do mundo ----------
Crocodilo-do-nilo|Crocodylus niloticus|R.crocodile|5a6a3a b8b080 2a3020 c8a030|bands|spikes tail-long fangs|h|carn|river|África|aka:crocodilo|0.75|33|LC|Pode passar meses sem comer e viver mais de 70 anos.
Crocodilo-de-água-salgada|Crocodylus porosus|R.crocodile|6a6a4a d8d0a8 3a3a24 c8a030|bands|spikes tail-long|h|carn|wetland|Sudeste Asiático e Austrália|aka:crocodilo-marinho|0.7|34|LC|É o maior réptil vivo e pode passar de 6 metros de comprimento.
Gavial|Gavialis gangeticus|R.crocodile|7a7a5a c8c4a8 3a3a2a c8a030|bands|beak-long spikes tail-long|h|pisc|river|Índia e Nepal||0.75|32|CR|Tem um focinho finíssimo e cheio de dentes, perfeito para pegar peixes.
Aligátor-americano|Alligator mississippiensis|R.crocodile|2a2e24 c8c4a8 1a1e16 c8a030|bands|spikes tail-long|h|carn|wetland|Sudeste dos EUA|aka:aligátor,jacaré-americano|0.75|32|LC|A temperatura do ninho decide se os filhotes nascem machos ou fêmeas.
Dragão-de-komodo|Varanus komodoensis|R.lizard|6a6458 8a8070 3a3a30 c8a030|speckles|claws tail-long|l|carn|grassland|Indonésia|aka:komodo|0.8|30|EN|É o maior lagarto do mundo e tem glândulas de veneno na mandíbula.
Camaleão-pantera|Furcifer pardalis|R.chameleon|3ab870 e8d040 e83a5a e8a020|stripes|tail-prehensile crest|s|inse|rainforest|Madagascar|aka:camaleão|1.1|21|LC|Muda de cor para se comunicar e move cada olho para um lado diferente.
Camaleão-de-jackson|Trioceros jacksonii|R.chameleon|4ab840 8ad060 2a7a3a e8c030|none|horns tail-prehensile|s|inse|mountain|África Oriental||1.1|20|LC|O macho tem três chifres na cabeça, como um pequeno tricerátopo.
Camaleão-velado|Chamaeleo calyptratus|R.chameleon|3a9a4a e8d050 e8a020 c8a030|bands|crest tail-prehensile|s|inse|desert|Iêmen e Arábia Saudita||1.1|20|LC|Tem um "capacete" alto na cabeça que ajuda a escorrer a água do orvalho até a boca.
Lagarto-de-gola|Chlamydosaurus kingii|R.lizard|a87a4a d8b080 e8602a c8a030|none|frill tail-long|m|inse|savanna|Austrália e Nova Guiné||1.1|21|LC|Abre uma enorme gola ao redor do pescoço e foge correndo em duas patas.
Iguana-marinha|Amblyrhynchus cristatus|R.lizard|2a2a2a 4a4a48 c84a3a c8a030|none|spikes crest tail-long claws|m|herb|ocean|Ilhas Galápagos||0.85|26|VU|É o único lagarto que se alimenta no mar, mergulhando para comer algas.
Lagartixa-leopardo|Eublepharis macularius|R.lizard|f0d060 f8f0d8 3a2a1a e8e0c8|spots|tail-short big-eyes|s|inse|desert|Paquistão, Índia e Afeganistão|n aka:gecko-leopardo|1.15|24|LC|Diferente de outras lagartixas, tem pálpebras e consegue piscar.
Dragão-barbudo|Pogona vitticeps|R.lizard|d8a860 e8c890 a8703a c8a030|none|spikes beard tail-long|m|omni|desert|Austrália||1.05|23|LC|Infla uma "barba" espinhosa e escura quando quer parecer maior e assustador.
Basilisco-comum|Basiliscus basiliscus|R.lizard|6a7a3a c8c098 3a4a20 e8c030|bands|crest tail-long long-legs|s|inse|rainforest|América Central|aka:basilisco,lagarto-jesus-cristo|1.2|20|LC|Corre sobre a água nas patas traseiras, por isso é chamado de lagarto-jesus-cristo.
Monstro-de-gila|Heloderma suspectum|R.lizard|e8803a f0b070 2a1e1a 1a1a1a|patches|tail-short|m|carn|desert|Sudoeste dos EUA e México||0.75|27|NT|É um dos poucos lagartos venenosos, e uma substância da sua saliva inspirou um remédio para diabetes.
Tuatara|Sphenodon punctatus|R.lizard|5a6a48 8a9a70 c8c8b0 1a1a1a|speckles|spikes tail-long|s|inse|forest|Nova Zelândia|n|0.6|35|LC|Não é lagarto: é o último sobrevivente de um grupo de répteis da época dos dinossauros.
Píton-reticulada|Malayopython reticulatus|R.snake|b8a070 e0d0a8 3a2a1a e8a020|patches|tail-long|h|carn|rainforest|Sudeste Asiático|aka:píton|0.7|30|LC|É a serpente mais comprida do mundo e pode passar de 7 metros.
Naja-real|Ophiophagus hannah|R.snake|5a5a3a d8d0a0 f0e8b0 2a1a10|bands|fangs tail-long|l|carn|rainforest|Sul e Sudeste da Ásia|aka:cobra-real,naja|0.8|28|VU|É a serpente venenosa mais longa do mundo e come principalmente outras cobras.
Mamba-negra|Dendroaspis polylepis|R.snake|6a6a60 a8a898 3a3a30 1a1a1a|none|fangs tail-long|l|carn|savanna|África||0.9|25|LC|Seu nome vem do interior da boca, que é preto, e ela está entre as serpentes mais rápidas do mundo.
Cobra-do-milho|Pantherophis guttatus|R.snake|e86a3a f4e8d0 c82a1a 1a1a1a|patches|tail-long|s|carn|forest|Sudeste dos EUA||1.0|23|LC|Ganhou esse nome porque o desenho da barriga lembra grãos de milho.
Cobra-papagaio|Corallus caninus|R.snake|2ab04a 8ae070 f4f4f0 e8c030|bands|tail-prehensile|m|carn|rainforest|Amazônia|b n aka:periquitamboia|0.8|25|LC|Nasce vermelha ou laranja e fica verde-esmeralda quando cresce.
Tartaruga-de-galápagos|Chelonoidis niger|R.tortoise|4a4a40 6a6a58 2a2a24 1a1a1a|none|shell long-neck|h|herb|grassland|Ilhas Galápagos|aka:jabuti-gigante|0.6|35|VU|Pode viver mais de 100 anos e pesar mais de 250 kg.
Tartaruga-gigante-de-aldabra|Aldabrachelys gigantea|R.tortoise|5a4a3a 7a6a58 3a2a1e 1a1a1a|none|shell|h|herb|grassland|Seicheles||0.6|35|VU|Jonathan, um jabuti-gigante de Seicheles que vive na ilha de Santa Helena, passou dos 190 anos.
Jabuti-estrelado|Geochelone elegans|R.tortoise|3a2a1a e8c870 f0d880 1a1a1a|stripes|shell|s|herb|savanna|Índia e Sri Lanka||0.7|33|VU|Os desenhos em estrela do casco ajudam a disfarçar sua silhueta no meio do capim.
Tartaruga-mordedora|Chelydra serpentina|R.turtle|4a4a3a 8a8060 2a2a20 c8a030|none|shell spikes tail-long|m|carn|river|América do Norte||0.75|30|LC|Tem mandíbulas tão fortes que, fora d'água, prefere morder a se esconder no casco.
Tigre-d'água|Trachemys dorbigni|R.turtle|4a6a3a e8d060 f0a020 2a1a10|stripes|shell webbed-feet|s|omni|river|Sul do Brasil, Uruguai e Argentina|b aka:tartaruga-tigre-d'água|0.9|30|NE|Tem listras amarelas e laranja na cabeça e é criada como pet, mas nunca deve ser solta na natureza.
Axolote|Ambystoma mexicanum|N.axolotl|f0b0b8 f8d0d4 e86a8a 1a1a1a|none|gills tail-long|s|carn|river|Lagos de Xochimilco (México)|aka:axolotl|1.0|30|CR|Regenera patas, coração e até partes do cérebro, e passa a vida inteira com cara de "bebê".
Rã-dardo-azul|Dendrobates tinctorius|N.frog|2a5ad8 3a7ae8 1a1a2a 1a1a1a|spots|tail-none|t|inse|rainforest|Guianas e norte do Brasil|b aka:sapo-flecha-azul|1.25|20|LC|Sua cor intensa avisa: a pele tem toxinas que vêm das formigas que ela come.
Rã-dardo-dourada|Phyllobates terribilis|N.frog|f8d020 fce060 e8a010 1a1a1a|none|tail-none|t|inse|rainforest|Colômbia|aka:sapo-flecha|1.3|18|EN|É um dos animais mais venenosos do mundo, e indígenas usavam seu veneno nos dardos de caça.
Perereca-de-olhos-vermelhos|Agalychnis callidryas|N.frog|4ac83a 2a8ad8 f08a1a e82a1a|stripes|big-eyes|s|inse|rainforest|América Central|n|1.2|20|LC|Se for incomodada enquanto dorme, abre de repente os olhos vermelhos para assustar o predador.
Rã-de-vidro|Hyalinobatrachium fleischmanni|N.frog|a8e060 d8f0c8 c8e8b0 f0d020|speckles|big-eyes|t|inse|rainforest|América Central e do Sul|n aka:perereca-de-vidro|1.3|17|LC|Sua barriga é transparente, e dá para ver o coração batendo.
Rã-golias|Conraua goliath|N.frog|5a6a3a 9a9a6a 2a3020 c8a030|spots|webbed-feet|l|carn|river|Camarões e Guiné Equatorial||0.85|27|EN|É a maior rã do mundo e pode pesar mais de 3 kg.
Rã-touro|Lithobates catesbeianus|N.frog|5a6a3a c8c8a0 2a3020 c8a030|spots|webbed-feet|m|carn|wetland|América do Norte (invasora no Brasil)|n|1.0|24|LC|Foi trazida para criação e virou invasora no Brasil, onde come até outros sapos.
Sapo-comum-europeu|Bufo bufo|N.toad|9a7050 c8a888 6a4a30 e88a1a|speckles|tail-none|m|inse|forest|Europa|n|0.95|26|LC|Volta todo ano ao mesmo lago onde nasceu para se reproduzir.
Sapo-parteiro|Alytes obstetricans|N.toad|8a8a7a c8c8b8 4a5a3a e8c030|speckles|tail-none|t|inse|forest|Europa Ocidental|n|1.2|19|LC|O macho carrega os ovos enrolados nas patas traseiras até os girinos nascerem.
Salamandra-de-fogo|Salamandra salamandra|N.salamander|1a1a1a 2a2a2a f8c820 1a1a1a|spots|tail-long|s|inse|forest|Europa|n aka:salamandra|0.9|27|VU|Suas manchas amarelas avisam que a pele solta uma toxina.
Salamandra-gigante-chinesa|Andrias davidianus|N.salamander|5a4a3a 7a6a58 3a2a1e 1a1a1a|speckles|tail-long|h|carn|river|China|n|0.6|34|CR|É um dos maiores anfíbios do mundo e pode passar de 1,5 metro.
Tritão-de-crista|Triturus cristatus|N.salamander|3a3a30 f0a020 1a1a1a e8c030|spots|crest tail-long|t|inse|wetland|Europa|n aka:tritão|1.15|20|LC|Na primavera, o macho ganha uma crista serrilhada nas costas para impressionar as fêmeas.
Proteu|Proteus anguinus|N.salamander|f0d8d0 f8e8e4 e8a0a0 f0d0d0|none|gills tail-long|s|carn|cave|Cavernas da Eslovênia e Croácia|n aka:olm,peixe-humano|0.6|35|VU|Vive no escuro total das cavernas, é cego e pode ficar anos sem comer.
`);

D.push(`
# ---------- Peixes do mundo ----------
Tubarão-branco|Carcharodon carcharias|F.shark|7a8490 f4f4f0 4a5460 1a1a1a|gradient|dorsal-fin fangs|h|carn|ocean|Mares temperados|aka:tubarão|0.8|30|VU|Detecta os sinais elétricos das presas com sensores especiais no focinho.
Tubarão-baleia|Rhincodon typus|F.shark|3a4a68 e8ecf0 f4f4f0 1a1a1a|spots|dorsal-fin|h|filt|ocean|Mares tropicais (inclusive no Brasil)|b|0.65|34|EN|É o maior peixe do mundo, mas é inofensivo e se alimenta de plâncton.
Tubarão-martelo-recortado|Sphyrna lewini|F.shark|7a8a8a e8ece8 4a5a5a 1a1a1a|gradient|dorsal-fin|l|carn|ocean|Mares tropicais|b aka:tubarão-martelo|0.85|28|CR|A cabeça em forma de martelo funciona como um detector de presas escondidas na areia.
Tubarão-tigre|Galeocerdo cuvier|F.shark|7a7a68 e8e4d8 4a4a3a 1a1a1a|stripes|dorsal-fin fangs|h|carn|ocean|Mares tropicais|b|0.8|30|NT|Come quase tudo, e já foram encontradas até placas de carro em seu estômago.
Tubarão-lixa|Ginglymostoma cirratum|F.shark|8a7a5a c8b8a0 5a4a38 1a1a1a|none|dorsal-fin whiskers|l|carn|reef|Atlântico tropical (Fernando de Noronha)|b n aka:cação-lixa|0.8|28|VU|Passa o dia descansando no fundo e à noite suga as presas como um aspirador.
Tubarão-da-groenlândia|Somniosus microcephalus|F.shark|5a5a58 7a7a78 3a3a38 a8c8d0|none|dorsal-fin|h|carn|deepsea|Atlântico Norte e Ártico||0.6|35|VU|É o vertebrado que vive mais tempo: pode passar dos 250 anos.
Tubarão-duende|Mitsukurina owstoni|F.shark|e8a8a8 f0c8c4 c88080 1a1a1a|none|fangs|l|carn|deepsea|Mares profundos do mundo|n|0.7|28|LC|Lança a mandíbula para fora da boca para agarrar as presas.
Esturjão-beluga|Huso huso|F.shark|7a8088 c8ccd0 4a5058 1a1a1a|none|whiskers|h|carn|river|Mar Cáspio e Mar Negro|aka:esturjão|0.65|35|CR|Pode viver mais de 100 anos e é um dos maiores peixes de água doce do mundo.
Peixe-serra|Pristis pristis|F.shark|7a7a5a c8c4b0 4a4a38 1a1a1a|none|dorsal-fin|h|carn|river|Mares e rios tropicais||0.7|32|CR|Usa o focinho em forma de serra para detectar e golpear peixes.
Raia-manta|Mobula birostris|F.ray|2a2e38 f4f4f0 1a1e24 1a1a1a|patches|tail-long|h|filt|ocean|Mares tropicais|b aka:manta,jamanta|0.7|32|EN|Tem um dos maiores cérebros entre os peixes e parece reconhecer a si mesma no espelho.
Raia-chita|Aetobatus narinari|F.ray|2a3a4a f4f4f0 f4f4f0 1a1a1a|spots|stinger tail-long|l|carn|reef|Mares tropicais|b aka:raia-pintada|0.85|26|EN|Tem o dorso escuro cheio de pintas brancas e "voa" debaixo d'água batendo as nadadeiras.
Peixe-palhaço|Amphiprion ocellaris|F.generic|f07a1a f8a040 f8f8f4 1a1a1a|stripes||t|omni|reef|Oceanos Índico e Pacífico|aka:nemo|1.3|19|LC|Vive entre os tentáculos da anêmona, protegido das ferroadas por um muco especial.
Cirurgião-patela|Paracanthurus hepatus|F.generic|2a5ad8 3a6ae8 1a1a2a f0d020|patches||s|herb|reef|Indo-Pacífico|aka:dory,cirurgião-azul|1.2|21|LC|Tem um "bisturi" afiado na base da cauda, por isso se chama peixe-cirurgião.
Peixe-anjo-imperador|Pomacanthus imperator|F.generic|2a4ad8 f8d020 f8f8f4 1a1a1a|stripes|dorsal-fin|s|omni|reef|Indo-Pacífico|aka:peixe-anjo|1.1|23|LC|Os filhotes são azuis com anéis brancos e mudam completamente de cor quando crescem.
Peixe-mandarim|Synchiropus splendidus|F.generic|3a6ad8 f08a1a 2ab0a0 e8c030|stripes|long-fins|t|carn|reef|Pacífico Ocidental||1.3|17|LC|É um dos raríssimos animais com pigmento azul de verdade nas células da pele.
Peixe-leão|Pterois volitans|F.generic|c84a2a f4e8dc 6a1a0a e8a020|stripes|long-fins spikes|s|carn|reef|Indo-Pacífico (invasor no Caribe e no Brasil)||1.05|22|LC|Tem espinhos venenosos nas nadadeiras e virou espécie invasora até no litoral brasileiro.
Budião-azul|Scarus trispinosus|F.generic|3a7ac8 5ab0d8 2ab080 1a1a1a|scales|beak-short|m|herb|reef|Litoral do Brasil|b aka:peixe-papagaio,budião|0.9|25|EN|Raspa algas dos corais com um bico duro e ajuda a produzir a areia branca das praias.
Ídolo-mourisco|Zanclus cornutus|F.generic|f8e030 f8f4e8 1a1a1a 1a1a1a|stripes|long-fins dorsal-fin|s|omni|reef|Indo-Pacífico||1.15|21|LC|Tem uma nadadeira dorsal longa como uma bandeira e listras pretas e amarelas.
Saltador-do-lodo|Periophthalmus barbarus|F.generic|7a6a50 c8b8a0 3a8ad8 1a1a1a|speckles|big-eyes dorsal-fin|t|inse|wetland|África Ocidental (manguezais)|aka:saltão,peixe-do-lodo|1.3|18|LC|Passa mais tempo fora d'água do que dentro, "andando" no lodo com as nadadeiras.
Peixe-arqueiro|Toxotes jaculatrix|F.generic|d8d8c8 f0f0e8 1a1a1a 1a1a1a|bands||s|inse|river|Sudeste Asiático e Austrália||1.2|20|LC|Derruba insetos das folhas acima da água cuspindo jatos d'água certeiros.
Bacalhau-do-atlântico|Gadus morhua|F.generic|8a7a58 e8e4d8 5a4a30 1a1a1a|speckles|whiskers|l|carn|ocean|Atlântico Norte|aka:bacalhau|0.9|26|VU|É o peixe do famoso bacalhau salgado, e uma fêmea grande põe milhões de ovos.
Celacanto|Latimeria chalumnae|F.generic|2a3a5a 3a4a6a f4f4f0 4ad0d0|spots|long-fins|l|carn|deepsea|Oceano Índico (Comores)|n|0.6|35|CR|Era considerado extinto havia 66 milhões de anos até ser encontrado vivo em 1938.
Peixe-machadinha|Argyropelecus hemigymnus|F.generic|c8ccd8 e8ecf0 6a8ab0 e8e8e8|gradient|glow|t|carn|deepsea|Mares profundos do mundo||1.2|17|LC|Tem luzes na barriga que apagam sua sombra vista de baixo, deixando-o quase invisível.
Atum-rabilho|Thunnus thynnus|F.streamlined|2a3a5a d8dce4 f0d020 1a1a1a|gradient|dorsal-fin|h|pisc|ocean|Atlântico e Mediterrâneo|aka:atum|1.0|30|LC|Mantém o corpo mais quente que a água e cruza oceanos inteiros nadando muito rápido.
Agulhão-vela|Istiophorus platypterus|F.streamlined|2a3a6a c8d0dc 3a6ad8 1a1a1a|stripes|dorsal-fin long-fins beak-long|l|pisc|ocean|Mares tropicais|b aka:peixe-vela|1.0|27|LC|Está entre os peixes mais rápidos do mundo e abre a nadadeira dorsal como uma vela para cercar cardumes.
Barracuda|Sphyraena barracuda|F.streamlined|8a9aa8 e8ecf0 2a3a4a 1a1a1a|bands|fangs|l|pisc|reef|Mares tropicais|b aka:bicuda|1.0|25|LC|Ataca com explosões de velocidade e tem dentes afiados como facas.
Salmão-do-atlântico|Salmo salar|F.streamlined|8a9aa8 e8e8ec 3a3a4a 1a1a1a|speckles|dorsal-fin|l|pisc|river|Atlântico Norte|aka:salmão|1.0|24|LC|Nasce no rio, vive no mar e volta ao mesmo rio onde nasceu para se reproduzir, guiado pelo olfato.
Sardinha|Sardina pilchardus|F.streamlined|4a6a8a e8ecf0 2a4a6a 1a1a1a|gradient||t|filt|ocean|Atlântico Nordeste e Mediterrâneo||1.4|15|LC|Nada em cardumes gigantes que se movem como um só animal para confundir predadores.
Moreia-verde|Gymnothorax funebris|F.eel|4a7a3a 6a9a4a 2a4a1a e8d020|none|fangs|l|carn|reef|Atlântico tropical|b aka:moreia|0.85|26|LC|Sua cor verde vem de um muco amarelado sobre a pele azulada.
Enguia-europeia|Anguilla anguilla|F.eel|5a5a3a c8c098 2a2a1e 1a1a1a|none|tail-long|m|carn|river|Europa|n aka:enguia|0.9|28|CR|Nasce no Mar dos Sargaços e atravessa o Atlântico até os rios da Europa.
Enguia-de-jardim|Heteroconger hassi|F.eel|f4f0e0 f8f6ec 1a1a1a 1a1a1a|spots||t|carn|reef|Indo-Pacífico||1.3|18|LC|Vive em colônias com metade do corpo enterrado na areia, balançando como capim.
Peixe-remo|Regalecus glesne|F.eel|c8ccd8 e8ecf0 d82a3a 1a1a1a|speckles|crest long-fins|h|carn|deepsea|Mares do mundo|aka:rei-dos-arenques|0.7|30|LC|É o peixe ósseo mais comprido do mundo e pode ter inspirado lendas de serpentes marinhas.
Baiacu-de-pintas-pretas|Arothron nigropunctatus|F.puffer|a8b0b8 f0d870 1a1a1a 1a1a1a|spots||s|omni|reef|Indo-Pacífico||1.1|20|LC|Infla o corpo com água e tem uma toxina forte o bastante para ser mortal se for comido.
Peixe-lua|Mola mola|F.puffer|9aa0a8 d8dce0 6a7078 1a1a1a|speckles|long-fins tail-none|h|carn|ocean|Oceanos temperados e tropicais||0.7|30|VU|É um dos peixes ósseos mais pesados do mundo e come principalmente águas-vivas.
Peixe-cofre-amarelo|Ostracion cubicus|F.puffer|f8d020 fce870 1a1a1a 1a1a1a|spots||t|omni|reef|Indo-Pacífico|aka:peixe-cofre|1.1|20|LC|Tem o corpo em forma de caixinha, que já inspirou o design de um carro.
Dragão-marinho-folhado|Phycodurus eques|F.seahorse|c8a040 e8c870 8a6a20 1a1a1a|none|long-fins|s|carn|reef|Sul da Austrália|aka:dragão-marinho|1.0|22|LC|Tem apêndices que parecem folhas e se camufla perfeitamente entre as algas.
Cavalo-marinho-pigmeu|Hippocampus bargibanti|F.seahorse|e88aa0 f0b0c0 d85a7a 1a1a1a|spots|tail-prehensile|t|carn|reef|Pacífico Ocidental||1.25|16|DD|Mede cerca de 2 cm e imita as cores e as bolinhas do coral onde vive.
Diabo-negro|Melanocetus johnsonii|F.angler|2a2a2e 3a3a40 a8f0f0 e8e8e8|none|glow fangs|s|carn|deepsea|Mares profundos do mundo|aka:peixe-diabo,peixe-pescador|0.9|25|LC|Atrai presas no escuro do fundo do mar com uma "isca" luminosa na cabeça.
Peixe-bolha|Psychrolutes marcidus|F.angler|f0b0b0 f8c8c8 d88a8a 1a1a1a|none||s|carn|deepsea|Costas da Austrália e da Nova Zelândia||0.7|26|NE|No fundo do mar tem forma normal de peixe; só fica com cara de "bolha" quando é trazido à superfície.
Peixe-víbora|Chauliodus sloani|F.angler|2a2a3a 3a3a4a 6ad8f0 e8e8e8|none|fangs glow|s|carn|deepsea|Mares profundos do mundo|n|1.0|22|LC|Tem dentes tão longos que não cabem dentro da boca.
`);

D.push(`
# ---------- Insetos e aracnídeos do mundo ----------
Abelha-europeia|Apis mellifera|I.bee|e8a830 f0c860 2a1a10 1a1a1a|stripes|antennae stinger fluffy|t|nect|farm|Mundo todo|aka:abelha,abelha-africanizada,abelha-do-mel|1.45|16|DD|Avisa às companheiras onde estão as flores com uma "dança" em forma de oito.
Mamangaba-europeia|Bombus terrestris|I.bee|1a1a1a f8d020 f4f4f0 1a1a1a|stripes|antennae fluffy stinger|t|nect|grassland|Europa|aka:mamangaba,abelhão|1.4|16|LC|Faz o corpo vibrar para soltar o pólen das flores, uma técnica chamada polinização por vibração.
Vespa-mandarina|Vespa mandarinia|I.bee|e8a020 f0c040 2a1a10 1a1a1a|stripes|antennae stinger|s|carn|forest|Leste da Ásia|aka:vespa-gigante-asiática,vespa|1.3|18|NE|É a maior vespa do mundo, com quase 5 cm de comprimento.
Tocandira|Paraponera clavata|I.ant|3a1e14 5a2a1a 1a0e08 1a1a1a|none|antennae stinger|t|omni|rainforest|América Central e do Sul (Amazônia)|b aka:formiga-bala|1.3|18|NE|Tem uma das ferroadas mais doloridas do mundo, e o povo Sateré-Mawé a usa num ritual de passagem.
Lava-pés|Solenopsis invicta|I.ant|b8501e c86a30 5a2010 1a1a1a|none|antennae stinger|t|omni|grassland|América do Sul (invasora no mundo)|b aka:formiga-de-fogo|1.45|15|NE|Nas enchentes, as operárias se agarram umas às outras e formam jangadas vivas que flutuam.
Cupim-de-montículo|Cornitermes cumulans|I.ant|f0e0c0 f8ecd8 c8902a 1a1a1a|none|antennae|t|herb|savanna|Cerrado|b aka:cupim|1.4|18|NE|Constrói montes de terra duríssimos que viram moradia de corujas, papagaios e vaga-lumes.
Joaninha-de-sete-pintas|Coccinella septempunctata|I.ladybug|e02a1a f04a3a 1a1a1a 1a1a1a|spots|antennae|t|inse|farm|Europa e Ásia|aka:joaninha|1.4|15|NE|Pode comer milhares de pulgões durante a vida.
Joaninha-asiática|Harmonia axyridis|I.ladybug|f08a1a f0a040 1a1a1a 1a1a1a|spots|antennae|t|inse|urban|Ásia (invasora no Brasil)||1.4|15|NE|Tem cores e número de pintas muito variados e se espalhou pelo mundo, inclusive pelo Brasil.
Besouro-hércules|Dynastes hercules|I.beetle|c8b060 1a1a1a 1a1a1a 1a1a1a|spots|horns antennae|m|frug|rainforest|América Central e do Sul|n|1.0|22|NE|É um dos maiores besouros do mundo, e o chifre do macho pode ter metade do comprimento do corpo.
Besouro-titã|Titanus giganteus|I.beetle|5a3a24 7a5038 2a1a10 1a1a1a|none|antennae claws|m|herb|rainforest|Amazônia|b n|1.0|22|NE|É um dos maiores insetos do mundo, passando de 16 cm, e os adultos nem se alimentam.
Escaravelho-sagrado|Scarabaeus sacer|I.beetle|1a1a1e 2a2a30 3a3a40 1a1a1a|none|antennae|t|herb|desert|Norte da África e Mediterrâneo|aka:rola-bosta|1.3|18|NE|Era sagrado no Antigo Egito, que via na bola de esterco rolada a imagem do Sol cruzando o céu.
Barata-de-madagascar|Gromphadorhina portentosa|I.beetle|6a3a1a 8a5a30 3a1e0e 1a1a1a|bands|antennae|s|herb|forest|Madagascar|n aka:barata-sibilante|1.0|22|NE|Assobia soltando ar pelos poros do corpo quando se sente ameaçada.
Vaga-lume|Photinus pyralis|I.beetle|3a2a1a e8c84a f0f070 1a1a1a|none|antennae glow|t|inse|grassland|América do Norte|n aka:pirilampo,vagalume|1.35|16|NE|Pisca a luz da barriga em códigos próprios da espécie para encontrar um par.
Borboleta-monarca|Danaus plexippus|I.butterfly|f08a1a f0a040 1a1a1a 1a1a1a|bands|antennae|t|nect|grassland|Américas|aka:monarca|1.35|17|LC|Migra até 4 mil km entre o Canadá e o México, numa viagem que leva várias gerações.
Asa-de-pássaro-da-rainha-alexandra|Ornithoptera alexandrae|I.butterfly|2ab08a 3ac8a0 1a1a1a 1a1a1a|bands|antennae|s|nect|rainforest|Papua-Nova Guiné|aka:borboleta-asa-de-pássaro|1.2|20|EN|É a maior borboleta do mundo, com asas de quase 30 cm.
Borboleta-de-asas-de-vidro|Greta oto|I.butterfly|e8ecf0 f4f4f4 3a2a1a 1a1a1a|none|antennae|t|nect|rainforest|América Central e do Sul|aka:borboleta-transparente|1.35|16|NE|Suas asas são transparentes como vidro, o que a deixa quase invisível em voo.
Mariposa-atlas|Attacus atlas|I.moth|a8502a e8b080 f4f0e0 1a1a1a|bands|antennae fluffy|s|herb|rainforest|Sudeste Asiático|n|1.1|16|NE|A ponta das asas parece uma cabeça de cobra, e o adulto nem tem boca: vive de reservas.
Mariposa-lua|Actias luna|I.moth|a8e0a0 d0f0c8 c8a040 1a1a1a|spots|antennae fluffy tail-long|s|herb|forest|América do Norte|n|1.15|15|NE|Tem longas caudas nas asas que confundem o sonar dos morcegos.
Esfinge-colibri|Macroglossum stellatarum|I.moth|8a7a68 c8a070 e8801a 1a1a1a|none|antennae beak-long|t|nect|grassland|Europa, Ásia e África|aka:mariposa-beija-flor|1.45|15|NE|Paira em frente às flores como um beija-flor e suga o néctar com uma tromba longa.
Bicho-da-seda|Bombyx mori|I.moth|f4f0e8 f8f6f0 c8c0b0 1a1a1a|none|antennae fluffy|t|herb|farm|China (doméstico)||1.3|15|NE|Sua lagarta fia um casulo feito de um único fio de seda que pode passar de 1 km.
Libélula-imperador|Anax imperator|I.dragonfly|3a7ad8 5ab0e8 1a2a3a 3ab0a0|stripes||s|inse|wetland|Europa, Ásia e África|aka:libélula,lavadeira|1.4|16|LC|Acerta a maioria dos ataques que faz em pleno voo, uma das maiores taxas de sucesso entre os caçadores.
Libélula-escarlate|Crocothemis erythraea|I.dragonfly|e83a2a f05a3a a81e10 e8802a|none||t|inse|wetland|Europa, Ásia e África||1.4|15|LC|Os machos são vermelho-vivo e defendem pequenos territórios na beira de lagos.
Louva-a-deus|Mantis religiosa|I.mantis|8ac83a b8e070 5a8a20 2a1a10|none|antennae|s|inse|grassland|Europa, Ásia e África|aka:louva-deus|1.2|17|LC|Consegue girar a cabeça e olhar por cima do "ombro", algo raro entre os insetos.
Louva-a-deus-orquídea|Hymenopus coronatus|I.mantis|f8e0ec fcf0f4 f0a0c8 3a8a3a|none|antennae|s|inse|rainforest|Sudeste Asiático||1.2|17|NE|Imita uma flor cor-de-rosa para atrair insetos e caçá-los.
Bicho-pau-espinhoso|Extatosoma tiaratum|I.mantis|a88a5a c8b080 6a5030 1a1a1a|none|antennae spikes|s|herb|forest|Austrália|aka:bicho-pau|1.0|19|NE|Imita folhas secas e, quando ameaçado, ergue a cauda como se fosse um escorpião.
Gafanhoto-do-deserto|Schistocerca gregaria|I.grasshopper|c8a840 e0c870 6a5020 1a1a1a|speckles|antennae long-legs|t|herb|desert|África e Ásia|aka:gafanhoto|1.4|15|NE|Em nuvens de bilhões de indivíduos, pode devorar plantações inteiras.
Esperança|Tettigonia viridissima|I.grasshopper|5ab83a 8ad060 3a8a20 2a1a10|none|antennae long-legs|s|omni|grassland|Europa e Ásia|n|1.3|16|NE|Tem antenas mais longas que o corpo e "canta" esfregando as asas.
Grilo|Acheta domesticus|I.grasshopper|8a6a3a b08a50 4a3018 1a1a1a|none|antennae long-legs|t|omni|urban|Mundo todo|n aka:grilo-doméstico|1.4|15|NE|Pela velocidade do cri-cri dá para estimar a temperatura do ar.
Tarântula-golias|Theraphosa blondi|S.spider|7a5a3a 9a7a5a 3a2a1a 1a1a1a|none|fluffy fangs|m|carn|rainforest|Norte da América do Sul (Amazônia)|b n aka:aranha-golias|0.8|28|NE|É a maior aranha do mundo em peso e pode ter o tamanho de um prato.
Viúva-negra|Latrodectus mactans|S.spider|1a1a1a 2a2a2a d82a1a 1a1a1a|spots|fangs|t|inse|urban|Américas|n|1.15|18|NE|Tem uma mancha vermelha em forma de ampulheta na barriga.
Aranha-pavão|Maratus volans|S.spider|3a3a5a e86a2a 3ac8d8 1a1a1a|stripes|big-eyes|t|inse|forest|Austrália||1.4|14|NE|O macho abre um "leque" colorido no abdômen e dança para conquistar a fêmea.
Aranha-de-jardim|Araneus diadematus|S.spider|b8864a d8b080 f4f0e0 1a1a1a|spots||t|inse|forest|Europa e América do Norte|aka:aranha-cruzeira|1.3|16|NE|Tece uma nova teia quase todo dia e come a teia velha para reaproveitar a seda.
Aranha-saltadora-real|Phidippus regius|S.spider|1a1a1a f0f0e8 2ad0a0 1a1a1a|spots|big-eyes fluffy|t|inse|forest|Sudeste dos EUA e Caribe|aka:aranha-saltadora|1.35|16|NE|Enxerga muito bem com seus oito olhos e salta muitas vezes o comprimento do próprio corpo.
Aranha-marrom|Loxosceles intermedia|S.spider|a8805a c8a080 6a4a2a 1a1a1a|none|fangs|t|inse|urban|Sul do Brasil|b n|1.2|18|NE|É tímida e se esconde atrás de móveis e quadros, mas sua picada pode causar feridas graves.
Escorpião-imperador|Pandinus imperator|S.scorpion|1a1a22 2a2a30 3a3a48 1a1a1a|none|pincers stinger tail-long glow|m|inse|rainforest|África Ocidental|n|0.85|26|NE|Como todos os escorpiões, brilha em azul-esverdeado sob luz ultravioleta.
Escorpião-amarelo-do-deserto|Leiurus quinquestriatus|S.scorpion|e8d070 f0e0a0 8a6a20 1a1a1a|none|pincers stinger tail-long|s|inse|desert|Norte da África e Oriente Médio|n aka:escorpião-da-morte|1.1|19|NE|Seu veneno é perigoso, mas uma molécula dele ajuda médicos a enxergar tumores no cérebro.
`);

D.push(`
# ---------- Crustáceos, moluscos, cnidários, equinodermos, vermes e outros ----------
Paguro|Pagurus bernhardus|C.crab|c86a3a e8a070 8a3a8a 1a1a1a|none|pincers shell antennae|s|omni|ocean|Atlântico Norte|aka:caranguejo-ermitão,ermitão|1.1|22|NE|Usa conchas vazias de caracóis como casa e troca de concha quando cresce.
Caranguejo-aranha-japonês|Macrocheira kaempferi|C.crab|e8702a f0a060 f4f0e8 1a1a1a|spots|pincers long-legs|l|omni|deepsea|Japão|n|0.7|33|NE|Tem as pernas mais longas entre os artrópodes, passando de 3 metros de ponta a ponta.
Caranguejo-vermelho-da-ilha-christmas|Gecarcoidea natalis|C.crab|d82a1a e84a2a 8a1a0a 1a1a1a|none|pincers|s|herb|rainforest|Ilha Christmas (Austrália)|aka:caranguejo-vermelho|1.1|22|NE|Todo ano, dezenas de milhões migram juntos da floresta até o mar, cobrindo as estradas de vermelho.
Límulo|Limulus polyphemus|C.crab|6a5a3a 8a7a58 3a2a1a 1a1a1a|none|shell tail-long|m|carn|ocean|Costa atlântica da América do Norte|c:other aka:caranguejo-ferradura|0.7|33|VU|Não é caranguejo: é parente das aranhas, existe há mais de 400 milhões de anos e tem sangue azul.
Lagosta-americana|Homarus americanus|C.lobster|3a5a3a 6a7a4a e8501e 1a1a1a|speckles|pincers antennae|m|carn|ocean|Atlântico Norte|aka:lavagante|0.75|33|LC|Pode viver mais de 100 anos e só fica vermelha depois de cozida.
Lagostim-vermelho|Procambarus clarkii|C.lobster|a82a1a c84a2a 6a1a0a 1a1a1a|none|pincers antennae|s|omni|wetland|Sul dos EUA (invasor no mundo)|aka:lagostim|1.2|19|LC|Cava tocas na lama e virou espécie invasora em vários países, inclusive no Brasil.
Tamarutaca|Odontodactylus scyllarus|C.shrimp|2ab08a e86a2a 3a6ad8 1a1a1a|spots|antennae|s|carn|reef|Indo-Pacífico|aka:camarão-mantis,camarão-louva-a-deus|1.2|22|NE|Dá socos tão rápidos que quebra conchas e até o vidro de aquários.
Camarão-limpador|Lysmata amboinensis|C.shrimp|f0d020 f4e050 d82a1a f4f4f0|stripes|antennae|t|omni|reef|Indo-Pacífico||1.3|18|NE|Monta "estações de limpeza" onde até peixes predadores deixam que ele tire parasitas da boca.
Krill-antártico|Euphausia superba|C.shrimp|f0a090 f8c8b8 d84a3a 1a1a1a|none|antennae glow|t|filt|ocean|Oceano Antártico|aka:krill|1.45|15|LC|Forma enxames gigantes e é o alimento principal de baleias, focas e pinguins.
Polvo-comum|Octopus vulgaris|L.octopus|c86a4a e8a080 8a3a2a e8c030|speckles|tentacles-long|m|carn|reef|Mares temperados e tropicais (inclusive no Brasil)|b aka:polvo|1.1|20|LC|Tem três corações, sangue azul e muda de cor e textura em menos de um segundo.
Polvo-dumbo|Grimpoteuthis bathynectes|L.octopus|f0a8b8 f8c8d0 d87890 1a1a1a|none|tentacles-long ears-round|s|carn|deepsea|Mares profundos do mundo|aka:dumbo|0.8|22|DD|Tem nadadeiras que parecem as orelhas do elefante Dumbo e vive a milhares de metros de profundidade.
Polvo-de-anéis-azuis|Hapalochlaena lunulata|L.octopus|e8c050 f0d880 2a6ae8 1a1a1a|rings|tentacles-long|t|carn|reef|Indo-Pacífico||1.3|17|NE|É minúsculo, mas muito venenoso, e seus anéis azuis brilham quando ele se irrita.
Polvo-mimético|Thaumoctopus mimicus|L.octopus|c8a070 f0e0c0 3a2a1a e8c030|stripes|tentacles-long|s|carn|reef|Indonésia||1.2|18|DD|Imita peixes-leão, cobras-marinhas e linguados para enganar os predadores.
Lula-gigante|Architeuthis dux|L.squid|c84a3a e88a7a 8a2a1a f0f0e8|none|tentacles-long big-eyes|h|carn|deepsea|Mares profundos do mundo||0.7|28|LC|Tem olhos do tamanho de um prato, entre os maiores do reino animal.
Lula-vampira|Vampyroteuthis infernalis|L.squid|5a1a2a 7a2a3a 3ad0f0 3ad0f0|none|tentacles-long glow|s|filt|deepsea|Mares profundos do mundo||0.7|24|LC|Não é lula nem polvo e se alimenta da "neve marinha" que cai das águas de cima.
Choco|Sepia officinalis|L.squid|a8805a d8c0a0 4a3424 e8c030|stripes|tentacles-long|m|carn|ocean|Atlântico Leste e Mediterrâneo|aka:sépia|1.15|19|LC|Muda de cor em ondas hipnotizantes para confundir as presas.
Náutilo|Nautilus pompilius|L.squid|f4ece0 f8f4ec c8602a e8c030|stripes|shell tentacles-long|m|carn|deepsea|Indo-Pacífico||0.8|30|NE|Controla a flutuação enchendo de gás as câmaras da concha em espiral, como um submarino.
Caracol-de-jardim|Cornu aspersum|L.snail|a8804a d8c0a0 5a3a1a 1a1a1a|bands|shell antennae|t|herb|urban|Europa (introduzido no mundo)|aka:caracol,escargot|0.9|20|LC|Pode passar meses dormindo dentro da concha quando o tempo fica seco.
Caramujo-gigante-africano|Lissachatina fulica|L.snail|8a5a2a c8a070 3a2010 1a1a1a|stripes|shell antennae|s|herb|urban|África Oriental (invasor no Brasil)|aka:caramujo-africano,acatina|1.0|22|NE|Foi trazido ao Brasil para criação e virou praga em hortas e quintais.
Lesma-banana|Ariolimax columbianus|L.snail|f0d020 f8e870 6a5a1a 1a1a1a|spots|antennae|s|herb|forest|Costa oeste da América do Norte|aka:lesma|1.0|20|NE|Pode passar de 20 cm e produz uma gosma que deixa a boca dos predadores dormente.
Ostra-do-pacífico|Magallana gigas|L.bivalve|8a8a80 e8e4dc 5a5a50 1a1a1a|bands|shell|s|filt|reef|Pacífico (cultivada em Santa Catarina)|aka:ostra|0.8|26|NE|Uma única ostra filtra dezenas de litros de água por dia.
Mexilhão|Perna perna|L.bivalve|3a3a5a 6a6a8a f0b070 1a1a1a|none|shell|t|filt|reef|Litoral do Brasil e da África|b aka:marisco|1.0|20|NE|Gruda nas pedras com fios fortes chamados bisso, que inspiram colas para uso médico.
Vieira|Pecten maximus|L.bivalve|e8a070 f4d0b0 c8603a 3a8ad8|bands|shell big-eyes|s|filt|ocean|Atlântico Nordeste|aka:vieira-grande|1.0|22|NE|Tem dezenas de olhinhos azuis na borda da concha e nada batendo as valvas.
Marisco-gigante|Tridacna gigas|L.bivalve|6a6a5a 8ac0d8 3a6ad8 1a1a1a|speckles|shell|h|filt|reef|Indo-Pacífico|aka:tridacna|0.6|35|VU|É o maior bivalve do mundo e pode pesar mais de 200 kg.
Caravela-portuguesa|Physalia physalis|J.jellyfish|8a6ae8 b8a8f0 3a8ae8 1a1a1a|gradient|tentacles-long|m|carn|ocean|Oceanos tropicais (aparece no litoral do Brasil)|b aka:caravela|1.0|20|NE|Não é uma água-viva só: é uma colônia de pequenos organismos que funcionam juntos.
Água-viva-da-lua|Aurelia aurita|J.jellyfish|e8e0f0 f4f0f8 c8a0e0 1a1a1a|rings|tentacles-long|s|filt|ocean|Mares do mundo|aka:água-viva,medusa|1.1|18|NE|Não tem cérebro nem coração, e mais de 95% do seu corpo é água.
Água-viva-imortal|Turritopsis dohrnii|J.jellyfish|f4e8e0 f8f0ec e83a2a 1a1a1a|none|tentacles-long|t|filt|ocean|Mares do mundo||1.3|35|NE|Quando fica velha ou ferida, consegue voltar à fase jovem e recomeçar a vida.
Água-viva-juba-de-leão|Cyanea capillata|J.jellyfish|d8602a e8904a a8301a 1a1a1a|none|tentacles-long|h|carn|ocean|Mares frios do Hemisfério Norte|aka:juba-de-leão|0.7|24|NE|É uma das maiores águas-vivas do mundo, com tentáculos que passam de 30 metros.
Vespa-do-mar|Chironex fleckeri|J.jellyfish|d8ecf0 ecf6f8 a8d0e0 1a1a1a|none|tentacles-long glow|m|carn|ocean|Norte da Austrália|aka:água-viva-de-caixa|1.0|18|NE|É uma das criaturas mais venenosas do mar e tem 24 olhos.
Anêmona-magnífica|Heteractis magnifica|J.anemone|e86aa0 f0a0c0 f8e0a0 1a1a1a|none|tentacles-long|m|carn|reef|Indo-Pacífico|aka:anêmona|0.7|30|NE|Divide a casa com o peixe-palhaço: ele a limpa e a defende, e ela o protege com suas ferroadas.
Tomate-do-mar|Actinia equina|J.anemone|c82a2a e84a4a 3a6ae8 1a1a1a|none|tentacles-long|s|carn|reef|Atlântico Leste e Mediterrâneo|aka:anêmona-vermelha|0.8|26|NE|Na maré baixa recolhe os tentáculos e parece um tomate grudado na pedra.
Estrela-do-mar-comum|Asterias rubens|E.starfish|e86a2a f08a4a c84a1a 1a1a1a|speckles||s|carn|ocean|Atlântico Norte|aka:estrela-do-mar|1.0|24|NE|Põe o estômago para fora do corpo para digerir mariscos dentro da própria concha deles.
Estrela-do-mar-almofada|Oreaster reticulatus|E.starfish|e8802a f0a050 c8501e 1a1a1a|patches||m|omni|reef|Atlântico tropical (inclusive no Brasil)|b|0.9|26|NE|É grossa e fofinha, mas nunca deve ser tirada da água: isso pode matá-la.
Coroa-de-espinhos|Acanthaster planci|E.starfish|7a3a5a a86a8a e86a2a 1a1a1a|none|spikes quills|m|carn|reef|Indo-Pacífico||1.0|22|NE|Come corais e, quando sua população explode, destrói partes inteiras de recifes.
Estrela-do-mar-girassol|Pycnopodia helianthoides|E.starfish|e8702a f0a060 a83a6a 1a1a1a|none||l|carn|ocean|Pacífico Norte||1.1|22|CR|Pode ter mais de 20 braços, mas quase desapareceu por causa de uma doença.
Ouriço-do-mar-roxo|Strongylocentrotus purpuratus|E.urchin|8a3a9a a85ab8 5a1a6a 1a1a1a|none|quills|s|herb|ocean|Pacífico Norte|aka:ouriço-do-mar|0.9|30|NE|Pode viver mais de 50 anos e percebe a luz com o corpo todo, como se fosse um grande olho.
Bolacha-da-praia|Mellita quinquiesperforata|E.urchin|c8b090 e0d0b0 8a7050 1a1a1a|none||t|filt|ocean|Atlântico Ocidental (litoral do Brasil)|b aka:bolacha-do-mar|1.0|20|NE|É um ouriço-do-mar achatado que vive enterrado na areia e tem cinco furos no corpo.
Minhoca|Lumbricus terrestris|W.earthworm|c87a6a e0a090 a85a4a 1a1a1a|rings||s|herb|farm|Europa (introduzida no mundo)|aka:minhoca-comum|1.1|19|NE|Não tem olhos nem pulmões: respira pela pele e areja o solo, ajudando as plantas a crescer.
Sanguessuga-medicinal|Hirudo medicinalis|W.earthworm|3a4a2a 6a6a3a e8802a 1a1a1a|stripes||s|carn|wetland|Europa|aka:sanguessuga|1.0|24|NT|Ainda é usada na medicina para ajudar a circulação depois de cirurgias de reimplante.
Verme-árvore-de-natal|Spirobranchus giganteus|W.earthworm|e83a2a f0702a 3a6ae8 1a1a1a|none|tentacles-long|t|filt|reef|Mares tropicais||1.1|26|NE|Tem plumas coloridas em espiral, como pequenas árvores de Natal, que recolhe num piscar de olhos.
Tardígrado|Milnesium tardigradum|W.earthworm|e8c8a0 f4e0c8 c89a70 1a1a1a|bands|claws fluffy|t|carn|forest|Mundo todo (em musgos)|c:other aka:urso-d'água|1.2|35|NE|Não é verme nem inseto: é um bichinho microscópico de oito patas que sobrevive a fervura, congelamento e até ao vácuo do espaço.
Planária|Schmidtea mediterranea|W.earthworm|5a4a3a 8a7a68 2a2018 1a1a1a|none||t|carn|river|Mediterrâneo|c:other|1.2|20|NE|Se for cortada em pedaços, cada pedaço pode virar uma planária inteira.
Lacraia|Scolopendra viridicornis|W.earthworm|8a3a1a c86a2a 2a1a10 1a1a1a|bands|antennae fangs|s|carn|forest|América do Sul|b n c:other aka:centopeia|1.1|22|NE|Tem um par de garras venenosas logo atrás da cabeça e caça até pequenos lagartos.
`);

// @@END-DATA@@

const NORM_RE = /[̀-ͯ]/g;

/** Lowercase, strip accents, collapse non-alphanumerics into single spaces. */
export function normalizeText(s) {
  return String(s ?? '').normalize('NFD').replace(NORM_RE, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** kebab-case ascii id from any text. */
export function slugify(s) {
  return normalizeText(s).replace(/ /g, '-');
}

const AKA = new Map(); // id -> extra normalized search terms

function expand(line) {
  const f = line.split('|').map((x) => x.trim());
  if (f.length !== 15) throw new Error(`species.js: bad row (${f.length} fields): ${line.slice(0, 60)}`);
  const [name, sci, pv, col, pattern, feats, sz, diet, habitat, region, flags, met, life, status, fact] = f;
  const dot = pv.indexOf('.');
  const plan = PLAN_CODES[pv.slice(0, dot)] || pv.slice(0, dot);
  const variant = pv.slice(dot + 1);
  const c = col.split(/\s+/).map((h) => '#' + h.toLowerCase());
  const size = SIZE_CODES[sz] || sz;
  const opt = {};
  for (const t of flags ? flags.split(/\s+/) : []) {
    const i = t.indexOf(':');
    if (i > 0) opt[t.slice(0, i)] = t.slice(i + 1);
    else opt[t] = true;
  }
  const def = SIZE_DEFAULTS[size] || [1, 22];
  const id = opt.id || slugify(name);
  if (opt.aka) AKA.set(id, opt.aka.split(',').map((a) => normalizeText(a.replace(/_/g, ' '))).filter(Boolean));
  return {
    id,
    name,
    sci,
    cls: opt.c || PLAN_CLASS[plan],
    plan,
    variant,
    colors: { body: c[0], belly: c[1], accent: c[2], eye: c[3] },
    pattern: pattern || 'none',
    features: feats ? feats.split(/\s+/) : [],
    size,
    diet: DIET_CODES[diet] || diet,
    habitat,
    region,
    nocturnal: !!opt.n,
    metabolism: met ? Number(met) : def[0],
    lifespanDays: life ? Number(life) : def[1],
    status,
    fact,
    br: !!opt.b,
  };
}

/** The built-in catalog: full records (CONTRACTS §1) plus `br` (true = Brazilian fauna). */
export const SPECIES = D.join('\n')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'))
  .map(expand);

const BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
const BY_SCI = new Map(SPECIES.map((s) => [normalizeText(s.sci), s]));
// Search index: [field, fieldRank] — name 0, aka 1, sci 2, id 3.
const INDEX = SPECIES.map((s) => {
  const fields = [[normalizeText(s.name), 0]];
  for (const a of AKA.get(s.id) || []) fields.push([a, 1]);
  fields.push([normalizeText(s.sci), 2], [normalizeText(s.id), 3]);
  return { s, fields, hay: fields.map((x) => x[0]).join(' ') };
});

export function getSpecies(id) {
  return id == null ? undefined : BY_ID.get(String(id));
}

/** Built-in record with this scientific name (accent/case-insensitive), or undefined. */
export function getSpeciesBySci(sci) {
  return sci ? BY_SCI.get(normalizeText(sci)) : undefined;
}

function tier(field, q) {
  if (field === q) return 0;
  if (field.startsWith(q)) return 1;
  if ((' ' + field).includes(' ' + q)) return 2;
  if (field.includes(q)) return 3;
  return -1;
}

/**
 * Accent/case-insensitive search over name, scientific name, id (and a few popular synonyms).
 * Ranking: exact > startsWith > word startsWith > contains > all words present. Empty query = all (by cls).
 */
export function searchSpecies(query, { cls } = {}) {
  const q = normalizeText(query);
  const pool = cls ? INDEX.filter((e) => e.s.cls === cls) : INDEX;
  if (!q) return pool.map((e) => e.s);
  const tokens = q.split(' ');
  const hits = [];
  for (const e of pool) {
    let best = Infinity;
    for (const [field, rank] of e.fields) {
      const t = tier(field, q);
      if (t >= 0) best = Math.min(best, t * 4 + rank);
    }
    if (best === Infinity && tokens.length > 1 && tokens.every((t) => e.hay.includes(t))) best = 16;
    if (best !== Infinity) hits.push([best, e.s]);
  }
  hits.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'pt-BR'));
  return hits.map((h) => h[1]);
}

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Random record; deterministic when `seed` (number|string) is given. Optional { cls } filter. */
export function randomSpecies(seed, { cls } = {}) {
  const pool = cls ? SPECIES.filter((s) => s.cls === cls) : SPECIES;
  const list = pool.length ? pool : SPECIES;
  const r = seed === undefined || seed === null ? Math.random() : hash32(String(seed)) / 4294967296;
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}
