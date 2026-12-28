// "Explore" planner: where guests can go before or after the wedding, by how far, how many days and what they enjoy.
// Travel times are approximate, from Timișoara (checked Dec 2026 against Rome2rio/Omio/FlixBus and press on mountain
// roads); timetables change, so the page asks guests to check before booking.
import type { Locale } from '../i18n';

export type Scope = 'balkans' | 'med' | 'romania' | 'east' | 'europe';
export type Like = 'cities' | 'nature' | 'beach' | 'food';
export type Mode = 'walk' | 'car' | 'train' | 'bus' | 'plane' | 'boat';
export type DaysBucket = 'short' | 'weekend' | 'week';
type L = Record<Locale, string>;

export const SCOPES: Scope[] = ['romania', 'east', 'balkans', 'med', 'europe'];
export const LIKES: Like[] = ['cities', 'nature', 'beach', 'food'];
export const DAYS: DaysBucket[] = ['short', 'weekend', 'week'];
/** Days available besides the wedding weekend, as [min, max] for each answer. */
export const DAY_RANGE: Record<DaysBucket, [number, number]> = { short: [1, 2], weekend: [1, 3], week: [1, 7] };
export interface Place {
  id: string; name: string; country: string; scope: Scope; likes: Like[];
  days: [number, number];         // suggested stay
  how: [Mode, string][];          // from Timișoara (or from the hub named in the text)
  text: L;
}

const P = (id: string, name: string, country: string, scope: Scope, likes: Like[], days: [number, number], how: [Mode, string][], en: string, es: string, ro: string, de: string): Place =>
  ({ id, name, country, scope, likes, days, how, text: { en, es, ro, de } });

export const PLACES: Place[] = [
  // ---- Timișoara and around: day trips and short stays
  P('timisoara', 'Timișoara', 'RO', 'romania', ['cities'], [1, 1], [['walk', '']],
    'Baroque squares, Art Nouveau palaces and the Bega canal. Walk Piața Unirii, Piața Victoriei and the Fabric quarter.',
    'Plazas barrocas, palacios Art Nouveau y el canal Bega. Caminá Piața Unirii, Piața Victoriei y el barrio Fabric.',
    'Piețe baroce, palate Art Nouveau și canalul Bega. Plimbă-te prin Piața Unirii, Piața Victoriei și cartierul Fabric.',
    'Barocke Plätze, Jugendstilpaläste und der Bega-Kanal. Zu Fuß über Piața Unirii, Piața Victoriei und durchs Viertel Fabric.'),
  P('recas', 'Recaș', 'RO', 'romania', ['food', 'nature'], [1, 1], [['car', '30 min']],
    'Banat wine country: tastings among the vineyards, half an hour from the city.',
    'La zona de vinos del Banat: degustaciones entre viñedos, a media hora de la ciudad.',
    'Podgoriile Banatului: degustări printre vii, la o jumătate de oră de oraș.',
    'Weinland des Banats: Verkostungen zwischen den Reben, eine halbe Stunde von der Stadt.'),
  P('arad', 'Arad', 'RO', 'romania', ['cities'], [1, 1], [['train', '1 h'], ['car', '1 h']],
    'A grand 19th-century boulevard, the theatre and a star-shaped fortress on the Mureș.',
    'Un gran bulevar del siglo XIX, el teatro y una fortaleza en forma de estrella sobre el Mureș.',
    'Un bulevard grandios din secolul XIX, teatrul și cetatea în formă de stea de pe Mureș.',
    'Ein Prachtboulevard aus dem 19. Jahrhundert, das Theater und eine sternförmige Festung am Mureș.'),
  P('szeged', 'Szeged', 'HU', 'east', ['food', 'cities'], [1, 1], [['car', '2 h']],
    'Hungary across the border: Art Nouveau houses, the Votive Church and fish soup by the Tisza.',
    'Hungría, cruzando la frontera: casas Art Nouveau, la Iglesia Votiva y sopa de pescado junto al Tisza.',
    'Ungaria, peste graniță: case Art Nouveau, Biserica Votivă și ciorbă de pește pe malul Tisei.',
    'Ungarn hinter der Grenze: Jugendstilhäuser, die Votivkirche und Fischsuppe an der Theiß.'),
  P('novisad', 'Novi Sad', 'RS', 'balkans', ['cities', 'nature'], [1, 2], [['car', '2.5–3 h']],
    'Serbia’s relaxed second city, with the Petrovaradin fortress over the Danube.',
    'La segunda ciudad de Serbia, tranquila, con la fortaleza de Petrovaradin sobre el Danubio.',
    'Al doilea oraș al Serbiei, relaxat, cu cetatea Petrovaradin deasupra Dunării.',
    'Serbiens entspannte zweite Stadt mit der Festung Petrovaradin über der Donau.'),
  P('corvin', 'Hunedoara · Castelul Corvinilor', 'RO', 'romania', ['cities'], [1, 1], [['car', '2 h']],
    'One of the largest Gothic castles in Europe, with a drawbridge and towers straight out of a storybook.',
    'Uno de los castillos góticos más grandes de Europa, con puente levadizo y torres de cuento.',
    'Unul dintre cele mai mari castele gotice din Europa, cu pod mobil și turnuri ca din povești.',
    'Eine der größten gotischen Burgen Europas, mit Zugbrücke und Türmen wie aus dem Bilderbuch.'),
  P('danube', 'Cazanele Dunării', 'RO', 'romania', ['nature'], [1, 2], [['car', '3 h'], ['boat', '']],
    'The Danube squeezed between cliffs: a boat to the rock face of Decebalus and the Mraconia monastery.',
    'El Danubio encajonado entre acantilados: un paseo en barco hasta el rostro de Decébalo y el monasterio Mraconia.',
    'Dunărea strânsă între stânci: plimbare cu barca până la chipul lui Decebal și mănăstirea Mraconia.',
    'Die Donau zwischen Felswänden: Bootsfahrt zum Felsgesicht des Decebalus und zum Kloster Mraconia.'),
  P('nera', 'Cheile Nerei · Ochiul Beiului', 'RO', 'romania', ['nature'], [1, 2], [['car', '3 h']],
    'Forest gorges and a turquoise lake that never freezes. Walking shoes, not heels.',
    'Gargantas en el bosque y un lago turquesa que nunca se congela. Zapatillas, no tacos.',
    'Chei prin pădure și un lac turcoaz care nu îngheață niciodată. Încălțări de drumeție, nu tocuri.',
    'Waldschluchten und ein türkiser See, der nie zufriert. Wanderschuhe, keine Absätze.'),
  P('herculane', 'Băile Herculane', 'RO', 'romania', ['nature'], [1, 1], [['car', '2.5 h'], ['train', '3.5 h']],
    'An old Habsburg spa town in the Cerna valley, with thermal springs and mountain trails.',
    'Un antiguo pueblo termal de los Habsburgo en el valle del Cerna, con aguas termales y senderos.',
    'Stațiune habsburgică veche în Valea Cernei, cu izvoare termale și trasee montane.',
    'Ein alter habsburgischer Kurort im Cerna-Tal, mit Thermalquellen und Bergpfaden.'),

  // ---- Romania
  P('sibiu', 'Sibiu', 'RO', 'romania', ['cities'], [2, 2], [['car', '3.5 h'], ['train', '5–6 h']],
    'A Saxon old town with roofs that look back at you, and the ASTRA open-air village museum.',
    'Un casco antiguo sajón con techos que “te miran”, y el museo al aire libre ASTRA.',
    'Orașul vechi săsesc cu acoperișuri care „te privesc” și Muzeul în aer liber ASTRA.',
    'Eine sächsische Altstadt, deren Dächer einen „ansehen“, und das Freilichtmuseum ASTRA.'),
  P('sighisoara', 'Sighișoara · Biertan · Viscri', 'RO', 'romania', ['cities', 'nature'], [2, 2], [['car', '1.5 h']],
    'A medieval citadel that is still lived in, and fortified churches in quiet Saxon villages. Best by car from Sibiu.',
    'Una ciudadela medieval todavía habitada y aldeas sajonas con iglesias fortificadas. Mejor en auto desde Sibiu.',
    'O cetate medievală încă locuită și sate săsești cu biserici fortificate. Cel mai bine cu mașina, din Sibiu.',
    'Eine bewohnte mittelalterliche Burgstadt und stille sächsische Dörfer mit Kirchenburgen. Am besten mit dem Auto ab Sibiu.'),
  P('brasov', 'Brașov · Bran · Râșnov', 'RO', 'romania', ['cities', 'nature'], [2, 3], [['car', '2.5 h'], ['train', '3 h']],
    'Old town under the Tâmpa mountain, Bran castle and the Râșnov fortress; bears live in these forests. From Sibiu.',
    'Casco antiguo al pie del monte Tâmpa, el castillo de Bran y la fortaleza de Râșnov; en estos bosques hay osos. Desde Sibiu.',
    'Centrul vechi sub Tâmpa, Castelul Bran și Cetatea Râșnov; în pădurile astea trăiesc urși. Din Sibiu.',
    'Altstadt unter dem Tâmpa, Schloss Bran und die Burg Râșnov; in diesen Wäldern leben Bären. Ab Sibiu.'),
  P('cluj', 'Cluj-Napoca · Salina Turda', 'RO', 'romania', ['food', 'cities'], [2, 2], [['car', '5 h'], ['train', '6 h']],
    'A student city with good food and coffee, and a salt mine with a lake and a Ferris wheel underground.',
    'Una ciudad universitaria con buena comida y café, y una mina de sal con lago y vuelta al mundo bajo tierra.',
    'Oraș studențesc cu mâncare și cafea bune și o salină cu lac și roată panoramică sub pământ.',
    'Eine Studentenstadt mit gutem Essen und Kaffee und ein Salzbergwerk mit See und Riesenrad unter Tage.'),
  P('bucharest', 'București', 'RO', 'romania', ['cities'], [1, 2], [['plane', '1 h']],
    'Belle Époque streets, a huge Palace of Parliament and lively evenings. Several flights a day from Timișoara.',
    'Calles Belle Époque, el enorme Palacio del Parlamento y noches con vida. Varios vuelos por día desde Timișoara.',
    'Străzi Belle Époque, uriașul Palat al Parlamentului și seri pline de viață. Mai multe zboruri pe zi din Timișoara.',
    'Belle-Époque-Straßen, der riesige Parlamentspalast und lebendige Abende. Mehrere Flüge am Tag ab Timișoara.'),
  P('blacksea', 'Marea Neagră · Vama Veche', 'RO', 'romania', ['beach'], [2, 3], [['car', '']],
    'Romania’s Black Sea coast, from busy Mamaia to laid-back Vama Veche. The water is still fresh in June. About 3 h from Bucharest.',
    'La costa rumana del Mar Negro, del movido Mamaia al relajado Vama Veche. En junio el agua todavía está fresca. Unas 3 h desde Bucarest.',
    'Litoralul românesc, de la Mamaia plină de lume la Vama Veche, relaxată. În iunie apa e încă răcoroasă. Cam 3 h din București.',
    'Rumäniens Schwarzmeerküste, vom trubeligen Mamaia bis zum entspannten Vama Veche. Im Juni ist das Wasser noch frisch. Etwa 3 h ab Bukarest.'),

  // ---- Eastern and Central Europe
  P('belgrade', 'Beograd', 'RS', 'balkans', ['food', 'cities'], [2, 2], [['bus', '3–4 h'], ['car', '3 h']],
    'The fortress where the Sava meets the Danube, river barges and a famous nightlife.',
    'La fortaleza donde el Sava se junta con el Danubio, barcos-bar en el río y una noche famosa.',
    'Cetatea unde Sava se întâlnește cu Dunărea, baruri pe barje și o viață de noapte celebră.',
    'Die Festung am Zusammenfluss von Save und Donau, Flussbars und ein berühmtes Nachtleben.'),
  P('budapest', 'Budapest', 'HU', 'east', ['food', 'cities'], [2, 3], [['bus', '5 h 30 min'], ['car', '4 h']],
    'Thermal baths, the Parliament on the Danube and ruin bars. An easy airport for flights onward.',
    'Baños termales, el Parlamento sobre el Danubio y los ruin bars. Un aeropuerto cómodo para seguir viaje.',
    'Băi termale, Parlamentul pe Dunăre și ruin baruri. Un aeroport comod ca să zbori mai departe.',
    'Thermalbäder, das Parlament an der Donau und Ruinenbars. Ein bequemer Flughafen zum Weiterfliegen.'),
  P('vienna', 'Wien', 'AT', 'east', ['food', 'cities'], [2, 2], [['train', '']],
    'Palaces, museums and coffee houses. 2.5 h by train from Budapest.',
    'Palacios, museos y cafés de toda la vida. A 2,5 h en tren desde Budapest.',
    'Palate, muzee și cafenele vieneze. La 2,5 h cu trenul din Budapesta.',
    'Paläste, Museen und Kaffeehäuser. 2,5 h mit dem Zug ab Budapest.'),

  // ---- All of Europe
  P('paris', 'Paris', 'FR', 'europe', ['food', 'cities'], [3, 4], [['plane', '']],
    'Museums, walks along the Seine and long dinners. Book the big museums ahead.',
    'Museos, caminatas por el Sena y cenas largas. Reservá con tiempo los museos grandes.',
    'Muzee, plimbări pe Sena și cine lungi. Rezervă din timp muzeele mari.',
    'Museen, Spaziergänge an der Seine und lange Abendessen. Große Museen vorab buchen.'),
  P('italy', 'Roma · Firenze', 'IT', 'europe', ['cities'], [4, 5], [['plane', ''], ['train', '']],
    'Ancient Rome and Renaissance Florence, 1.5 h apart by fast train.',
    'La Roma antigua y la Florencia del Renacimiento, a 1,5 h en tren rápido.',
    'Roma antică și Florența Renașterii, la 1,5 h distanță cu trenul rapid.',
    'Das antike Rom und das Florenz der Renaissance, 1,5 h mit dem Schnellzug voneinander.'),
  P('amalfi', 'Napoli · Costiera Amalfitana', 'IT', 'med', ['food', 'beach', 'cities'], [3, 4], [['plane', ''], ['boat', '']],
    'Pizza in Naples, Pompeii, and coastal villages hanging over the sea.',
    'Pizza en Nápoles, Pompeya y pueblos colgados sobre el mar.',
    'Pizza în Napoli, Pompei și sate agățate deasupra mării.',
    'Pizza in Neapel, Pompeji und Dörfer, die über dem Meer hängen.'),
  P('barcelona', 'Barcelona · Costa Brava', 'ES', 'med', ['cities', 'beach'], [3, 4], [['plane', ''], ['car', '']],
    'Gaudí, the city beach and small coves up the coast.',
    'Gaudí, la playa de la ciudad y calas chicas subiendo por la costa.',
    'Gaudí, plaja orașului și golfuri mici mai sus pe coastă.',
    'Gaudí, der Stadtstrand und kleine Buchten weiter die Küste hinauf.'),
  P('istanbul', 'İstanbul', 'TR', 'europe', ['food', 'cities'], [3, 4], [['plane', '']],
    'Two continents, the Hagia Sophia, bazaars and ferries on the Bosphorus.',
    'Dos continentes, Santa Sofía, los bazares y ferris por el Bósforo.',
    'Două continente, Hagia Sofia, bazaruri și vaporașe pe Bosfor.',
    'Zwei Kontinente, die Hagia Sophia, Basare und Fähren über den Bosporus.'),
];

export interface Route { id: string; scope: Scope; days: [number, number]; likes: Like[]; stops: [string, number][]; title: L; text: L }

const R = (id: string, scope: Scope, days: [number, number], likes: Like[], stops: [string, number][], title: L, text: L): Route =>
  ({ id, scope, days, likes, stops, title, text });

export const ROUTES: Route[] = [
  R('city-danube', 'romania', [3, 3], ['cities', 'nature'], [['Timișoara', 1], ['Cazanele Dunării', 1], ['Recaș / Hunedoara', 1]],
    { en: 'Timișoara and the Danube', es: 'Timișoara y el Danubio', ro: 'Timișoara și Dunărea', de: 'Timișoara und die Donau' },
    { en: 'One day in the city, one on a boat in the gorges, one for wine or a castle. A car makes it easy.',
      es: 'Un día en la ciudad, uno en barco por las gargantas y uno de vinos o castillo. Con auto es fácil.',
      ro: 'O zi în oraș, una cu barca pe Cazane, una pentru vin sau un castel. Cu mașina e simplu.',
      de: 'Ein Tag in der Stadt, einer mit dem Boot durch die Schluchten, einer für Wein oder eine Burg. Mit Auto ganz einfach.' }),
  R('transylvania', 'romania', [6, 7], ['cities', 'nature'], [['Hunedoara', 0], ['Sibiu', 2], ['Sighișoara', 1], ['Brașov · Bran', 2], ['București', 1]],
    { en: 'A week in Transylvania', es: 'Una semana por Transilvania', ro: 'O săptămână prin Transilvania', de: 'Eine Woche Siebenbürgen' },
    { en: 'Castles, Saxon towns and mountains, ending in Bucharest with a flight home. Best with a hired car.',
      es: 'Castillos, pueblos sajones y montañas, terminando en Bucarest para volar a casa. Ideal con auto alquilado.',
      ro: 'Castele, orașe săsești și munți, cu final în București și zbor spre casă. Ideal cu o mașină închiriată.',
      de: 'Burgen, sächsische Städte und Berge, zum Schluss Bukarest mit Rückflug. Am besten mit Mietwagen.' }),
  R('danube', 'east', [4, 5], ['cities', 'food'], [['Budapest', 2], ['Wien', 2]],
    { en: 'Two evenings on the Danube', es: 'Dos atardeceres sobre el Danubio', ro: 'Două seri pe Dunăre', de: 'Zwei Abende an der Donau' },
    { en: 'Take the bus to Budapest for an evening walk along the river. Then catch a train to Vienna for coffee in a courtyard and a picnic on the Danube Island.',
      es: 'Micro a Budapest para caminar junto al río al atardecer. Después, tren a Viena para tomar un café en un patio y hacer un picnic en la isla del Danubio.',
      ro: 'Cu autocarul până la Budapesta pentru o plimbare pe mal la apus. Apoi cu trenul la Viena, la o cafea într-o curte interioară și un picnic pe Insula Dunării.',
      de: 'Mit dem Bus nach Budapest und abends am Fluss entlang. Dann mit dem Zug nach Wien, auf einen Kaffee im Innenhof und zum Picknick auf der Donauinsel.' }),
  R('serbia', 'balkans', [3, 4], ['cities', 'food', 'nature'], [['Novi Sad', 1], ['Beograd', 2]],
    { en: 'A weekend in Serbia', es: 'Una escapada a Serbia', ro: 'O escapadă în Serbia', de: 'Kurztrip nach Serbien' },
    { en: 'Drive to Novi Sad for a shaded walk in Danube Park. Continue to Belgrade for sunset at Kalemegdan and dinner outside. Allow time at the border.',
      es: 'En auto hasta Novi Sad para pasear a la sombra en el parque del Danubio. Seguí a Belgrado para ver el atardecer desde Kalemegdan y cenar afuera. Dejá margen para la frontera.',
      ro: 'Cu mașina la Novi Sad pentru o plimbare la umbră în Parcul Dunării. Continuă spre Belgrad pentru apus la Kalemegdan și cină pe terasă. Lasă timp pentru vamă.',
      de: 'Mit dem Auto nach Novi Sad zum Spaziergang im schattigen Donaupark. Weiter nach Belgrad zum Sonnenuntergang am Kalemegdan und Abendessen im Freien. Plant Zeit für die Grenze ein.' }),
  R('coast', 'med', [4, 6], ['cities', 'beach', 'food'], [['Napoli', 2], ['Sorrento', 2]],
    { en: 'Pizza and the sea', es: 'Pizza y mar', ro: 'Pizza și mare', de: 'Pizza und Meer' },
    { en: 'Check the seasonal flight to Naples. After pizza and an early start for Pompeii, take the train to Sorrento for a swim and a long evening by the sea.',
      es: 'Buscá el vuelo de temporada a Nápoles. Después de una buena pizza y una mañana temprano en Pompeya, tren a Sorrento para nadar y pasar la tarde junto al mar.',
      ro: 'Verifică zborul sezonier spre Napoli. După o pizza bună și o dimineață devreme la Pompei, ia trenul spre Sorrento pentru o baie și o seară lungă la mare.',
      de: 'Prüft den Sommerflug nach Neapel. Nach Pizza und einem frühen Besuch in Pompeji geht es mit dem Zug nach Sorrent zum Schwimmen und für einen langen Abend am Meer.' }),
  R('italy', 'europe', [4, 6], ['cities', 'food'], [['Roma', 2], ['Firenze', 2]],
    { en: 'Rome to Florence', es: 'De Roma a Florencia', ro: 'De la Roma la Florența', de: 'Von Rom nach Florenz' },
    { en: 'Fly to Rome. Explore the Forum before the midday heat, then take the fast train to Florence. Save a June evening for gelato by the Arno.',
      es: 'Volá a Roma y recorré el Foro antes del calor del mediodía. Seguí en tren rápido a Florencia y guardate una tarde larga de junio para comer un helado junto al Arno.',
      ro: 'Zboară la Roma și vizitează Forul înainte de căldura amiezii. Ia trenul rapid spre Florența și păstrează o seară de iunie pentru o înghețată pe malul râului Arno.',
      de: 'Fliegt nach Rom und besucht das Forum vor der Mittagshitze. Dann mit dem Schnellzug nach Florenz. Haltet euch einen langen Juniabend für ein Eis am Arno frei.' }),
];
