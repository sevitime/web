// Lugares de SeviTime, compartidos por /explorar/ y /mapa/.
//
// Los sitios NO se piden a Overpass: se leen de la misma «foto diaria» que usa
// la app (tool/snapshot_lugares.mjs -> Storage). Es un JSON público con los
// sitios de Sevilla, CORS abierto y caché de una hora, así que se pide una vez
// y se filtra en local.
//
// Las categorías, colores y emojis (bloque CATEGORIAS_LUGARES, más abajo) ya
// no se escriben a mano: los genera `dart run
// tool/generar_categorias_lugares.dart` en el repo de la app, desde
// lib/models/place_categories_data.dart, y `tool/actualizar_categorias.mjs`
// (en este repo) los copia aquí. Antes había que mantener dos copias
// calcadas a mano, una en Dart y otra en JS, y se separaban sin avisar.
//
// Vive aquí, y no repetido en cada página, para que Explorar y el editor no
// se vayan separando con el tiempo —igual que se hizo con el estilo del mapa
// (mapa/estilo-mapa.js).
(function () {
  'use strict';

  const SNAPSHOT_URL =
    'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/lugares-sevilla.json';
  const SEVILLA = { lat: 37.3891, lon: -5.9845 };

  // Para leer las altas manuales (lectura pública). Mismo proyecto y clave
  // publicable que el resto de la web.
  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  // ===== INICIO categorias-lugares (generado, no editar a mano) =====
// Fuente: sevitime/lib/models/place_categories_data.dart. Para cambiar
// un tipo o un filtro, edita ese fichero, ejecuta allí
// "dart run tool/generar_categorias_lugares.dart" y luego aquí
// "node tool/actualizar_categorias.mjs".
const CATEGORIAS_LUGARES = {
  "version": 1,
  "tipos": {
    "bar": {
      "categoria": "hosteleria",
      "etiqueta": "Bar",
      "emoji": "🍺",
      "color": "#5C6BC0"
    },
    "pub": {
      "categoria": "hosteleria",
      "etiqueta": "Bar",
      "emoji": "🍻",
      "color": "#5C6BC0"
    },
    "biergarten": {
      "categoria": "hosteleria",
      "etiqueta": "Terraza",
      "emoji": "🍻",
      "color": "#5C6BC0"
    },
    "restaurant": {
      "categoria": "hosteleria",
      "etiqueta": "Restaurante",
      "emoji": "🍽️",
      "color": "#EF6C00"
    },
    "fast_food": {
      "categoria": "hosteleria",
      "etiqueta": "Comida",
      "emoji": "🍔",
      "color": "#EF6C00"
    },
    "cafe": {
      "categoria": "hosteleria",
      "etiqueta": "Café",
      "emoji": "☕",
      "color": "#6D4C41"
    },
    "ice_cream": {
      "categoria": "hosteleria",
      "etiqueta": "Heladería",
      "emoji": "🍨",
      "color": "#6D4C41"
    },
    "nightclub": {
      "categoria": "hosteleria",
      "etiqueta": "Discoteca",
      "emoji": "🪩",
      "color": "#6A1B9A"
    },
    "parking": {
      "categoria": "servicios",
      "etiqueta": "Parking",
      "emoji": "🅿️",
      "color": "#3D6A7A"
    },
    "pharmacy": {
      "categoria": "servicios",
      "etiqueta": "Farmacia",
      "emoji": "💊",
      "color": "#2E7D32"
    },
    "atm": {
      "categoria": "servicios",
      "etiqueta": "Cajero",
      "emoji": "🏧",
      "color": "#2E7D32"
    },
    "bank": {
      "categoria": "servicios",
      "etiqueta": "Banco",
      "emoji": "🏦",
      "color": "#2E7D32"
    },
    "toilets": {
      "categoria": "aseos",
      "etiqueta": "Aseos",
      "emoji": "🚻",
      "color": "#0277BD"
    },
    "drinking_water": {
      "categoria": "aseos",
      "etiqueta": "Fuente de agua",
      "emoji": "🚰",
      "color": "#0277BD"
    },
    "park": {
      "categoria": "parques",
      "etiqueta": "Parque",
      "emoji": "🌳",
      "color": "#558B2F"
    },
    "garden": {
      "categoria": "parques",
      "etiqueta": "Jardín",
      "emoji": "🌳",
      "color": "#558B2F"
    },
    "nature_reserve": {
      "categoria": "parques",
      "etiqueta": "Espacio natural",
      "emoji": "🌳",
      "color": "#558B2F"
    },
    "place_of_worship": {
      "categoria": "iglesias",
      "etiqueta": "Iglesia",
      "emoji": "⛪",
      "color": "#8E6C3A"
    },
    "mosque": {
      "categoria": "iglesias",
      "etiqueta": "Mezquita",
      "emoji": "⛪",
      "color": "#8E6C3A"
    },
    "synagogue": {
      "categoria": "iglesias",
      "etiqueta": "Sinagoga",
      "emoji": "⛪",
      "color": "#8E6C3A"
    },
    "museum": {
      "categoria": "cultura",
      "etiqueta": "Museo",
      "emoji": "🖼️",
      "color": "#9C27B0"
    },
    "artwork": {
      "categoria": "cultura",
      "etiqueta": "Arte",
      "emoji": "🖼️",
      "color": "#9C27B0"
    },
    "gallery": {
      "categoria": "cultura",
      "etiqueta": "Galería",
      "emoji": "🖼️",
      "color": "#9C27B0"
    },
    "theatre": {
      "categoria": "cultura",
      "etiqueta": "Teatro",
      "emoji": "🎭",
      "color": "#9C27B0"
    },
    "cinema": {
      "categoria": "cultura",
      "etiqueta": "Cine",
      "emoji": "🎬",
      "color": "#9C27B0"
    },
    "arts_centre": {
      "categoria": "cultura",
      "etiqueta": "Centro cultural",
      "emoji": "🎨",
      "color": "#9C27B0"
    },
    "library": {
      "categoria": "cultura",
      "etiqueta": "Biblioteca",
      "emoji": "📚",
      "color": "#9C27B0"
    },
    "monument": {
      "categoria": "historia",
      "etiqueta": "Monumento",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "memorial": {
      "categoria": "historia",
      "etiqueta": "Memorial",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "castle": {
      "categoria": "historia",
      "etiqueta": "Castillo",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "ruins": {
      "categoria": "historia",
      "etiqueta": "Ruinas",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "heritage": {
      "categoria": "historia",
      "etiqueta": "Patrimonio",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "building": {
      "categoria": "historia",
      "etiqueta": "Edificio histórico",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "heritage_building": {
      "categoria": "historia",
      "etiqueta": "Edificio protegido",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "manor": {
      "categoria": "historia",
      "etiqueta": "Casa señorial",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "city_gate": {
      "categoria": "historia",
      "etiqueta": "Puerta",
      "emoji": "🏰",
      "color": "#795548"
    },
    "citywalls": {
      "categoria": "historia",
      "etiqueta": "Muralla",
      "emoji": "🏰",
      "color": "#795548"
    },
    "tower": {
      "categoria": "historia",
      "etiqueta": "Torre",
      "emoji": "🏰",
      "color": "#795548"
    },
    "watchtower": {
      "categoria": "historia",
      "etiqueta": "Torre",
      "emoji": "🏰",
      "color": "#795548"
    },
    "aqueduct": {
      "categoria": "historia",
      "etiqueta": "Acueducto",
      "emoji": "🌉",
      "color": "#795548"
    },
    "bridge": {
      "categoria": "historia",
      "etiqueta": "Puente",
      "emoji": "🌉",
      "color": "#795548"
    },
    "archaeological_site": {
      "categoria": "historia",
      "etiqueta": "Yacimiento",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "wayside_cross": {
      "categoria": "historia",
      "etiqueta": "Cruz",
      "emoji": "🏛️",
      "color": "#795548"
    },
    "attraction": {
      "categoria": "atracciones",
      "etiqueta": "Atracción",
      "emoji": "📸",
      "color": "#00897B"
    },
    "viewpoint": {
      "categoria": "atracciones",
      "etiqueta": "Mirador",
      "emoji": "📸",
      "color": "#00897B"
    },
    "marketplace": {
      "categoria": "atracciones",
      "etiqueta": "Mercado",
      "emoji": "🛍️",
      "color": "#00897B"
    },
    "stadium": {
      "categoria": "atracciones",
      "etiqueta": "Estadio",
      "emoji": "🏟️",
      "color": "#00897B"
    }
  },
  "otros": {
    "categoria": "otros",
    "etiqueta": "Sitio",
    "emoji": "📍",
    "color": "#00897B"
  },
  "filtros": [
    {
      "id": "todo",
      "etiqueta": "Todo",
      "emoji": "📍",
      "tipos": null
    },
    {
      "id": "bares",
      "etiqueta": "Bares",
      "emoji": "🍻",
      "tipos": [
        "bar",
        "pub",
        "biergarten"
      ]
    },
    {
      "id": "restaurantes",
      "etiqueta": "Restaurantes",
      "emoji": "🍽️",
      "tipos": [
        "restaurant",
        "fast_food"
      ]
    },
    {
      "id": "cafes",
      "etiqueta": "Cafés",
      "emoji": "☕",
      "tipos": [
        "cafe",
        "ice_cream"
      ]
    },
    {
      "id": "monumentos",
      "etiqueta": "Monumentos",
      "emoji": "🏛️",
      "tipos": [
        "monument",
        "memorial",
        "castle",
        "ruins",
        "heritage",
        "building",
        "heritage_building",
        "manor",
        "city_gate",
        "citywalls",
        "tower",
        "watchtower",
        "aqueduct",
        "bridge",
        "archaeological_site",
        "wayside_cross"
      ]
    },
    {
      "id": "cultura",
      "etiqueta": "Cultura",
      "emoji": "🖼️",
      "tipos": [
        "museum",
        "artwork",
        "gallery",
        "theatre",
        "cinema",
        "arts_centre",
        "library"
      ]
    },
    {
      "id": "iglesias",
      "etiqueta": "Iglesias",
      "emoji": "⛪",
      "tipos": [
        "place_of_worship",
        "mosque",
        "synagogue"
      ]
    },
    {
      "id": "parques",
      "etiqueta": "Parques",
      "emoji": "🌳",
      "tipos": [
        "park",
        "garden",
        "nature_reserve"
      ]
    }
  ],
  "genericos": {
    "atm": "Cajero automático",
    "bank": "Banco",
    "toilets": "Aseos públicos",
    "drinking_water": "Fuente de agua potable"
  },
  "queEs": [
    {
      "palabras": [
        "heladeria",
        "heladerias",
        "helado",
        "helados"
      ],
      "tipos": [
        "ice_cream"
      ],
      "cocinas": [
        "ice_cream"
      ]
    },
    {
      "palabras": [
        "farmacia",
        "farmacias"
      ],
      "tipos": [
        "pharmacy"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "museo",
        "museos"
      ],
      "tipos": [
        "museum"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "monumento",
        "monumentos"
      ],
      "tipos": [
        "monument",
        "memorial",
        "castle",
        "ruins",
        "heritage",
        "building",
        "heritage_building",
        "manor",
        "city_gate",
        "citywalls",
        "tower",
        "watchtower",
        "aqueduct",
        "bridge",
        "archaeological_site",
        "wayside_cross"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "parque",
        "parques",
        "jardin",
        "jardines"
      ],
      "tipos": [
        "park",
        "garden"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "pizzeria",
        "pizzerias",
        "pizza",
        "pizzas"
      ],
      "tipos": [],
      "cocinas": [
        "pizza"
      ]
    },
    {
      "palabras": [
        "cafe",
        "cafes",
        "cafeteria",
        "cafeterias",
        "desayunar",
        "desayuno",
        "desayunos"
      ],
      "tipos": [
        "cafe"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "bar",
        "bares",
        "cerveceria",
        "cervecerias",
        "cerveza",
        "cervezas",
        "copas"
      ],
      "tipos": [
        "bar",
        "pub",
        "biergarten"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "restaurante",
        "restaurantes",
        "comer",
        "cenar",
        "almorzar"
      ],
      "tipos": [
        "restaurant"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "iglesia",
        "iglesias",
        "parroquia",
        "parroquias",
        "capilla",
        "capillas"
      ],
      "tipos": [
        "place_of_worship"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "mercado",
        "mercados",
        "mercadillo",
        "mercadillos"
      ],
      "tipos": [
        "marketplace"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "mirador",
        "miradores"
      ],
      "tipos": [
        "viewpoint"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "sushi",
        "japones",
        "japonesa",
        "japoneses"
      ],
      "tipos": [],
      "cocinas": [
        "sushi",
        "japanese"
      ]
    },
    {
      "palabras": [
        "hamburgueseria",
        "hamburgueserias",
        "hamburguesa",
        "hamburguesas",
        "burger"
      ],
      "tipos": [],
      "cocinas": [
        "burger"
      ]
    },
    {
      "palabras": [
        "kebab",
        "kebabs"
      ],
      "tipos": [],
      "cocinas": [
        "kebab"
      ]
    },
    {
      "palabras": [
        "aseo",
        "aseos",
        "bano",
        "banos",
        "wc",
        "servicio",
        "servicios",
        "lavabo",
        "lavabos"
      ],
      "tipos": [
        "toilets"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "cajero",
        "cajeros"
      ],
      "tipos": [
        "atm"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "banco",
        "bancos"
      ],
      "tipos": [
        "bank"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "agua"
      ],
      "tipos": [
        "drinking_water"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "aparcamiento",
        "aparcamientos",
        "aparcar",
        "parking",
        "parkings"
      ],
      "tipos": [
        "parking"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "discoteca",
        "discotecas",
        "bailar"
      ],
      "tipos": [
        "nightclub"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "biblioteca",
        "bibliotecas",
        "estudiar"
      ],
      "tipos": [
        "library"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "cine",
        "cines"
      ],
      "tipos": [
        "cinema"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "teatro",
        "teatros"
      ],
      "tipos": [
        "theatre"
      ],
      "cocinas": []
    },
    {
      "palabras": [
        "chino",
        "chinos",
        "china"
      ],
      "tipos": [],
      "cocinas": [
        "chinese"
      ]
    },
    {
      "palabras": [
        "italiano",
        "italianos",
        "italiana",
        "pasta"
      ],
      "tipos": [],
      "cocinas": [
        "italian",
        "pasta"
      ]
    },
    {
      "palabras": [
        "mexicano",
        "mexicanos",
        "mexicana",
        "tacos"
      ],
      "tipos": [],
      "cocinas": [
        "mexican",
        "tex-mex"
      ]
    },
    {
      "palabras": [
        "indio",
        "indios",
        "india"
      ],
      "tipos": [],
      "cocinas": [
        "indian"
      ]
    },
    {
      "palabras": [
        "marisco",
        "mariscos",
        "marisqueria",
        "marisquerias"
      ],
      "tipos": [],
      "cocinas": [
        "seafood"
      ]
    },
    {
      "palabras": [
        "churros",
        "churro",
        "churreria",
        "churrerias"
      ],
      "tipos": [],
      "cocinas": [
        "churro"
      ]
    }
  ],
  "rellenoQueEs": [
    "a",
    "abierta",
    "abiertas",
    "abierto",
    "abiertos",
    "aqui",
    "algo",
    "algun",
    "alguna",
    "buen",
    "buena",
    "buenas",
    "buenos",
    "cerca",
    "cercana",
    "cercanas",
    "cercano",
    "cercanos",
    "con",
    "de",
    "del",
    "donde",
    "el",
    "en",
    "ir",
    "la",
    "las",
    "los",
    "mas",
    "mejor",
    "mejores",
    "mi",
    "para",
    "por",
    "quiero",
    "sevilla",
    "sitio",
    "sitios",
    "tomar",
    "un",
    "una",
    "unas",
    "unos",
    "lugar",
    "lugares",
    "y",
    "ahora",
    "automatico",
    "automaticos",
    "comida",
    "fuente",
    "fuentes",
    "hoy",
    "potable",
    "publica",
    "publicas",
    "publico",
    "publicos"
  ],
  "tiposDeComer": [
    "restaurant",
    "bar",
    "pub",
    "cafe",
    "fast_food",
    "biergarten",
    "ice_cream"
  ]
};
// ===== FIN categorias-lugares =====

  const GENERICOS = CATEGORIAS_LUGARES.genericos;

  const FILTROS = CATEGORIAS_LUGARES.filtros;

  function tiposDeCategoria(categoria) {
    return Object.keys(CATEGORIAS_LUGARES.tipos)
      .filter((t) => CATEGORIAS_LUGARES.tipos[t].categoria === categoria);
  }

  // Se mantienen como arrays sueltos porque los usa el editor de rutas para
  // agrupar el mapa por familia, igual que antes.
  const HISTORIA = tiposDeCategoria('historia');
  const CULTURA = tiposDeCategoria('cultura');
  const PARQUES = tiposDeCategoria('parques');
  const IGLESIAS = tiposDeCategoria('iglesias');

  // Lo que entra en «Todo» de Explorar. Es la misma lista que
  // `_computePlacesFiltrados` en la app (lib/providers/home_provider.dart):
  // hostelería, cultura, historia, parques e iglesias, más atracción,
  // mirador y mercado de abastos.
  //
  // Fuera quedan a propósito los **servicios** (parking, farmacia, cajero,
  // banco) y los aseos: no se ojean, se buscan cuando hacen falta, y
  // meterlos aquí llena la lista de cajeros. También el estadio, que en la
  // app tampoco entra. Si cambia allí, cambia aquí.
  const TIPOS_DE_TODO = [
    ...tiposDeCategoria('hosteleria'),
    ...tiposDeCategoria('cultura'),
    ...tiposDeCategoria('historia'),
    ...tiposDeCategoria('parques'),
    ...tiposDeCategoria('iglesias'),
    'attraction',
    'viewpoint',
    'marketplace',
  ];

  // Los chips de **Explorar**, que no son los mismos que los de la lupa
  // (`FILTROS`). En la app, Explorar agrupa por familia —un solo chip
  // «Hostelería» con bares, restaurantes y cafés— mientras que la lupa los
  // separa, y el mismo criterio vale aquí: en Explorar se ojea «dónde comer
  // o tomar algo», y en la lupa ya sabes qué buscas.
  //
  // Espejo de `lib/screens/home/widgets/categorias_chips.dart` (el orden y
  // las etiquetas) y de `_tiposParaFiltro` en `home_provider.dart` (qué tipos
  // entran en cada uno). Los tipos salen del bloque generado siempre que
  // forman una categoría entera, para que no puedan separarse solos; los tres
  // chips de servicios son un trozo de `servicios` y van escritos, igual que
  // en la app.
  //
  // El emoji sí va escrito: la app usa iconos de Material, así que no hay
  // ningún sitio del que copiarlo.
  const FILTROS_EXPLORAR = [
    { id: 'todos', etiqueta: 'Todos', emoji: '📍', tipos: null },
    { id: 'hosteleria', etiqueta: 'Hostelería', emoji: '🍻', tipos: tiposDeCategoria('hosteleria') },
    { id: 'parking', etiqueta: 'Parking', emoji: '🅿️', tipos: ['parking'] },
    { id: 'farmacia', etiqueta: 'Farmacia', emoji: '💊', tipos: ['pharmacy'] },
    { id: 'atm', etiqueta: 'Cajeros', emoji: '🏧', tipos: ['atm', 'bank'] },
    { id: 'parques', etiqueta: 'Parques', emoji: '🌳', tipos: tiposDeCategoria('parques') },
    { id: 'aseos', etiqueta: 'Aseos', emoji: '🚻', tipos: tiposDeCategoria('aseos') },
    { id: 'cultura', etiqueta: 'Cultura', emoji: '🖼️', tipos: tiposDeCategoria('cultura') },
    { id: 'historia', etiqueta: 'Historia', emoji: '🏛️', tipos: tiposDeCategoria('historia') },
    { id: 'iglesias', etiqueta: 'Iglesias', emoji: '⛪', tipos: tiposDeCategoria('iglesias') },
  ];

  function infoDe(tipo) {
    return CATEGORIAS_LUGARES.tipos[tipo] || CATEGORIAS_LUGARES.otros;
  }

  function tipoDe(tags) {
    if (tags.amenity === 'place_of_worship') {
      const rel = (tags.religion || '').trim().toLowerCase();
      if (rel === 'muslim') return 'mosque';
      if (rel === 'jewish') return 'synagogue';
      return 'place_of_worship';
    }
    const principal = tags.historic || tags.tourism || tags.amenity || tags.leisure;
    if (typeof principal === 'string' && principal) return principal;
    const mm = (tags.man_made || '').trim().toLowerCase();
    if (mm === 'bridge' || mm === 'tower') return mm;
    return 'otro';
  }

  function colorFor(tipo) {
    return infoDe(tipo).color;
  }

  function emojiFor(tipo) {
    return infoDe(tipo).emoji;
  }

  function labelFor(tipo) {
    return infoDe(tipo).etiqueta;
  }

  // Tipo de schema.org de un sitio, para los datos estructurados de la ficha.
  // Google solo enseña la nota de las reseñas (`aggregateRating`) colgada de
  // ciertos tipos: negocios (`LocalBusiness` y sus hijos), productos,
  // eventos… No de un `Place` genérico ni de un museo o una iglesia. El
  // 25-nov-2026 Search Console avisó de «El tipo de objeto del campo
  // <parent_node> no es válido» porque todas las fichas eran `Place`.
  // `nota` dice si a ese tipo se le puede poner la nota.
  const TIPO_SCHEMA = {
    'Restaurante': 'Restaurant', 'Restaurantes': 'Restaurant',
    'Bar': 'BarOrPub', 'Bares': 'BarOrPub', 'Terraza': 'BarOrPub',
    'Comida': 'FoodEstablishment',
    'Café': 'CafeOrCoffeeShop', 'Cafés': 'CafeOrCoffeeShop',
    'Heladería': 'IceCreamShop',
    'Discoteca': 'NightClub',
    'Banco': 'BankOrCreditUnion',
    'Farmacia': 'Pharmacy',
    'Cine': 'MovieTheater',
    'Biblioteca': 'Library',
  };

  function tipoSchemaDe(etiqueta) {
    const tipo = TIPO_SCHEMA[(etiqueta || '').trim()];
    return tipo ? { tipo: tipo, nota: true } : { tipo: 'Place', nota: false };
  }

  // Color de texto legible (blanco o negro) para poner sobre un fondo dado.
  // Los colores de categoría no cambian con el tema, así que el mismo cálculo
  // vale para claro y oscuro. Con el blanco, el naranja (#EF6C00, 3,08), el
  // oliva (#558B2F, 4,10) y el verde de marca (#00897B, 4,32) se quedan por
  // debajo del 4,5:1 que pide AA para texto menudo; en esos se pasa a negro.
  function textoSobre(color) {
    const m = /^#?([0-9a-f]{6})$/i.exec(color || '');
    if (!m) return '#fff';
    const n = parseInt(m[1], 16);
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return 1.05 / (L + 0.05) >= 4.5 ? '#fff' : '#000';
  }

  // --- Utilidades ---
  function normalizar(s) {
    s = s || '';
    // Sin tildes ni eñes no hay nada que descomponer, y es lo más caro.
    if (!/[^\x00-\x7f]/.test(s)) return s.toLowerCase().trim();
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  function metros(a, b) {
    const R = 6371000, rad = (d) => d * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function formatDist(m) {
    if (!isFinite(m)) return '';
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + ' m';
    return (m / 1000).toFixed(1).replace('.', ',') + ' km';
  }

  // La clave de un lugar, `"lat_lon"` con 5 decimales. Replica
  // `Place.placeKey` de la app (`toStringAsFixed(5)`): es lo que guardan las
  // paradas de ruta y las reseñas para reconocer un sitio aunque le cambien
  // el nombre.
  function claveDe(lat, lon) {
    return lat.toFixed(5) + '_' + lon.toFixed(5);
  }

  // `addr:street` (+ número) tal cual lo hace la app. Sin calle, cadena
  // vacía: una dirección a medias («, 14») es peor que ninguna.
  function direccionDe(t) {
    const calle = (t['addr:street'] || '').trim();
    if (!calle) return '';
    const numero = (t['addr:housenumber'] || '').trim();
    return numero ? calle + ', ' + numero : calle;
  }

  // Un elemento del snapshot -> lugar listo para pintar o reportar. Se guardan
  // también `osmType`/`osmId` (no solo la URL) porque el editor los manda a
  // `reportes_lugares` para que la nota enlace el elemento exacto en OSM.
  function aLugar(e) {
    const t = e.tags || {};
    const tipo = tipoDe(t);
    const nombre = (t.name || GENERICOS[tipo] || '').trim();
    if (!nombre) return null;
    const lat = e.lat != null ? e.lat : (e.center && e.center.lat);
    const lon = e.lon != null ? e.lon : (e.center && e.center.lon);
    if (lat == null || lon == null) return null;
    const info = infoDe(tipo);
    // Arrays vacíos sin pasar por split/map/filter: son 8.900 sitios y solo
    // unos pocos traen alt_name, old_name o cuisine.
    const alternos = [t.alt_name, t.old_name].filter(Boolean).join(';');
    return {
      nombre, lat, lon, tipo,
      color: info.color,
      emoji: info.emoji,
      label: info.etiqueta,
      telefono: t.phone || t['contact:phone'] || '',
      web: t.website || t['contact:website'] || '',
      horario: t.opening_hours || '',
      // Calle y número como en la app (`PlacesService._direccion`): es lo
      // que las tarjetas de Explorar enseñan en la última línea y por lo que
      // también se puede buscar.
      direccion: direccionDe(t),
      // El pueblo, que apunta en la foto `snapshot-lugares` desde el
      // 19-nov-2026 (campo suelto, no etiqueta de OSM). Lo mismo que lee la
      // lupa de la app: con toda la provincia hay veinte «Bar Manolo».
      municipio: e.municipio || null,
      // Cómo se llama también. Solo para reconocer el lugar destacado del día
      // (`explorar/ficha-destacado.js`): no se enseña.
      otrosNombres: alternos
        ? alternos.split(';').map((n) => n.trim()).filter(Boolean) : [],
      // Si OpenStreetMap lo enlaza con Wikipedia o Wikidata. No se enseña:
      // sirve para saber qué sitios son conocidos (`ordenarSinUbicacion`).
      conArticulo: !!(t.wikipedia || t.wikidata),
      // `cuisine` de OSM, para buscar «pizza» o «sushi» (`casaConBusqueda`).
      cocinas: t.cuisine
        ? t.cuisine.split(';').map((c) => c.trim()).filter(Boolean) : [],
      osm: (e.type && e.id) ? 'https://www.openstreetmap.org/' + e.type + '/' + e.id : '',
      osmType: e.type || null,
      osmId: e.id != null ? e.id : null,
    };
  }

  // --- Mismo sitio en OSM y en las altas manuales --------------------------
  //
  // Réplica de `DuplicateCheckService.sonMismoLugar` de la app, con los mismos
  // casos de prueba (`tool/mismo_lugar.test.mjs`). Antes la web solo juntaba
  // un alta con OSM si caían en el mismo punto al milímetro, y el mapeador casi
  // nunca pone el punto donde el nuestro: el 26-sep-2026 salían duplicados
  // Burger Up!, Shayka, Caprixo, Lamprea, C.D. Demo y Ronda Alamillo.

  // Adónde lleva tocar la dirección de una ficha (14-nov-2026), como
  // `NavigationUtils.mostrarEnMaps` en la app: la app de mapas de cada uno.
  // En Android, `geo:`, que el sistema manda a la app de mapas por defecto (o
  // pregunta cuál). En iPhone, Apple Maps, que es la que abre el sistema. En
  // el ordenador, Google Maps en el navegador.
  function enlaceAlMapa(lat, lon, nombre, ua) {
    const agente = ua || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
    const etiqueta = encodeURIComponent(nombre || '');
    if (/Android/i.test(agente)) {
      return 'geo:' + lat + ',' + lon + '?q=' + lat + ',' + lon + (nombre ? '(' + etiqueta + ')' : '');
    }
    if (/iPhone|iPad|iPod/i.test(agente)) {
      return 'https://maps.apple.com/?q=' + etiqueta + '&ll=' + lat + ',' + lon;
    }
    return 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lon;
  }

  // El salto del corazón al guardar o dar «me gusta» (14-nov-2026), como
  // `IconoQueLate` en la app: escala corta (la clase `late-ahora`, en
  // estilo.css) y una vibración de 12 ms donde el navegador la admite
  // (Android; el iPhone no vibra desde la web). Solo se llama al MARCAR: quitar
  // no se celebra. Con «reducir movimiento», solo la vibración.
  function latir(elemento) {
    if (!elemento) return;
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (_) {}
    let reducir = false;
    try { reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) {}
    if (reducir) return;
    elemento.classList.remove('late-ahora');
    void elemento.offsetWidth; // vuelve a arrancar la animación si ya estaba
    elemento.classList.add('late-ahora');
  }

  function normalizarNombre(s) {
    return normalizar(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Buscar un sitio por lo que es (14-nov-2026), como `utils/que_es.dart` en
  // la app y con la misma tabla (`queEs`, generada desde la app). Buscando
  // solo en el nombre, «heladería» encontraba 23 de las 66 heladerías y
  // «restaurante» 130 de 1.495: faltaban los que se llaman como su dueño.
  //
  // Una pregunta hecha solo con palabras de una fila y relleno («heladerías
  // cerca», «dónde comer») es una pregunta por ese tipo. Si lleva algo más,
  // es un nombre («Museo de Bellas Artes»), y dos tipos distintos tampoco se
  // juntan.
  const QUE_ES = CATEGORIAS_LUGARES.queEs || [];
  const RELLENO_QUE_ES = new Set(CATEGORIAS_LUGARES.rellenoQueEs || []);
  const TIPOS_DE_COMER = CATEGORIAS_LUGARES.tiposDeComer || [];
  const FILA_QUE_ES = new Map();
  for (const fila of QUE_ES) for (const w of fila.palabras) FILA_QUE_ES.set(w, fila);

  function queEsDe(texto) {
    let fila = null;
    for (const w of normalizarNombre(texto).split(' ')) {
      if (!w || RELLENO_QUE_ES.has(w)) continue;
      const suya = FILA_QUE_ES.get(w);
      if (!suya || (fila && fila !== suya)) return null;
      fila = suya;
    }
    return fila;
  }

  // Si `p` sale buscando `texto`: por su nombre o su calle, como siempre, o
  // por lo que es.
  function casaConBusqueda(p, texto) {
    const q = normalizar(texto);
    if (!q) return true;
    // Un grifo sin nombre se llama «Fuente de agua potable» porque se lo
    // ponemos nosotros: solo sale si se pide lo que es. Si no, buscar
    // «fuente» daría 453 por delante de la de Híspalis.
    if (p.nombre === GENERICOS[p.tipo]) {
      const suya = queEsDe(texto);
      return !!suya && suya.tipos.includes(p.tipo);
    }
    if (normalizar(p.nombre).includes(q) || normalizar(p.direccion).includes(q)) return true;
    const fila = queEsDe(texto);
    if (!fila) return false;
    return fila.tipos.includes(p.tipo) ||
      (p.cocinas || []).some((c) => fila.cocinas.includes(c)) ||
      // OSM no dice la cocina de casi nadie: una «Churrería La Esperanza» es
      // una churrería aunque falte el dato.
      (!fila.tipos.length && TIPOS_DE_COMER.includes(p.tipo) &&
        normalizarNombre(p.nombre).split(' ').some((w) => fila.palabras.includes(w)));
  }

  // Si `p` entra en la lista de Explorar: por el chip puesto o, en «Todos»,
  // lo que se ojea. Escribiendo entra todo: hasta el 30-dic-2026, buscar
  // «farmacia», «aseos» o «cajero» en «Todos» no daba nada, porque los
  // servicios no están en `TIPOS_DE_TODO`.
  function entraEnExplorar(p, tipos, texto) {
    if (tipos) return tipos.includes(p.tipo);
    return !!normalizar(texto || '') || TIPOS_DE_TODO.includes(p.tipo);
  }

  // Palabras que dicen qué es el sitio, no cuál. Sin las de los sitios
  // grandes, el parecido entre dos plazas distintas venía de la palabra
  // «plaza», y con el radio de una plaza eso junta medio centro.
  const GENERICAS = new Set([
    'bar', 'bares', 'cafeteria', 'cafe', 'cerveceria', 'restaurante',
    'taberna', 'bodega', 'pub', 'meson', 'freiduria', 'heladeria',
    'pasteleria', 'confiteria', 'casa',
    'plaza', 'plazuela', 'parque', 'jardin', 'jardines', 'paseo', 'bulevar',
    'mercado', 'mercadillo', 'iglesia', 'parroquia', 'capilla', 'ermita',
    'convento', 'monasterio', 'museo', 'teatro', 'puente', 'torre', 'muralla',
    'murallas', 'monumento', 'monumentos', 'patio', 'patios', 'palacio',
    'edificio', 'puerta', 'azulejo', 'cruz', 'municipal', 'senorial',
    'sin', 'titulo',
    'el', 'la', 'los', 'las', 'de', 'del', 'y', 'a', 'al',
  ]);

  // Radio de un local: lo que mide un bar, y lo que valía para todo.
  const RADIO_LOCAL = 80;

  // Radio de un sitio por el que se anda. Medido sobre la foto diaria de los
  // 8.429 sitios: el alta de la Plaza de España está a 220 m de su ficha de
  // OSM, porque de un polígono solo conocemos su centro y nadie marca el
  // punto ahí.
  const RADIO_SITIO_GRANDE = 250;

  const TIPOS_GRANDES = new Set([
    'park', 'garden', 'nature_reserve', 'square', 'marketplace', 'stadium',
    'place_of_worship', 'mosque', 'synagogue', 'attraction', 'viewpoint',
    ...HISTORIA, ...CULTURA,
  ]);

  // Los tres bloques que no se mezclan: un recinto al aire libre, un templo y
  // un sitio monumental comparten nombre en Sevilla sin ser la misma cosa
  // («Iglesia de San Pedro» y «Plaza de San Pedro», a 84 m). Dentro de
  // «monumental» sí se cruzan las categorías, que es lo que hace falta para
  // juntar un alta puesta como monumento con su ficha de OSM como atracción.
  function bloqueDe(tipo) {
    if (tipo === 'square') return 'recinto';
    switch (infoDe(tipo).categoria) {
      case 'parques': return 'recinto';
      case 'iglesias': return 'templo';
      case 'historia':
      case 'cultura':
      case 'atracciones': return 'monumental';
      default: return null;
    }
  }

  // Hasta dónde pueden estar dos fichas y seguir siendo el mismo sitio: los
  // 80 m de siempre, salvo que LOS DOS sean sitios grandes del mismo bloque.
  // Que los dos lo sean, y no el mayor, porque «Bar la colina» y el «Parque
  // de la Colina» están a 81 m y no son el mismo sitio.
  function radioMismoSitio(tipoA, tipoB) {
    if (!TIPOS_GRANDES.has(tipoA) || !TIPOS_GRANDES.has(tipoB)) {
      return RADIO_LOCAL;
    }
    const ba = bloqueDe(tipoA);
    if (!ba || ba !== bloqueDe(tipoB)) return RADIO_LOCAL;
    return RADIO_SITIO_GRANDE;
  }

  // El radio más amplio que puede llegar a usar un sitio de este tipo.
  function radioMaximoDe(tipo) {
    return radioMismoSitio(tipo, tipo);
  }

  // El nombre sin lo genérico ni espacios, con las letras que suenan igual
  // igualadas: «Cafetería Kimera» y «Quimera» dan lo mismo.
  function nucleo(n) {
    return n.split(' ').filter((w) => w && !GENERICAS.has(w)).join('')
      .replace(/qu/g, 'k')
      .replace(/c([ei])/g, 's$1')
      .replace(/c/g, 'k')
      .replace(/z/g, 's')
      .replace(/v/g, 'b')
      .replace(/ll/g, 'y')
      .replace(/h/g, '');
  }

  function distanciaEdicion(a, b) {
    let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const actual = [i];
      for (let j = 1; j <= b.length; j++) {
        const coste = a[i - 1] === b[j - 1] ? 0 : 1;
        actual[j] = Math.min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + coste);
      }
      previa = actual;
    }
    return previa[b.length];
  }

  // Una letra de diferencia a partir de 6, dos a partir de 10; por debajo,
  // iguales: «Bar Pepe» y «Bar Pepa» pueden ser vecinos.
  function casiIguales(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    const corto = Math.min(a.length, b.length);
    const margen = corto >= 10 ? 2 : (corto >= 6 ? 1 : 0);
    if (margen === 0 || Math.abs(a.length - b.length) > margen) return false;
    return distanciaEdicion(a, b) <= margen;
  }

  // Que uno contenga al otro, o que compartan primera palabra larga, solo
  // cuenta si eso dice CUÁL es el sitio: «Bar» está dentro de «Bar Pepe» y
  // «Plaza» es la primera palabra de todas las plazas. Con 80 m de radio daba
  // igual; con el radio de un parque, un nombre genérico se tragaría a todos
  // sus vecinos.
  function pareceElMismo(a, b) {
    if (!a || !b) return false;
    const corto = a.length <= b.length ? a : b;
    const largo = a.length <= b.length ? b : a;
    if (largo.includes(corto) && nucleo(corto)) return true;
    const primera = (n) =>
      n.split(' ').find((w) => w.length >= 4 && !GENERICAS.has(w)) || '';
    const pa = primera(a), pb = primera(b);
    if (pa && pa === pb) return true;
    return casiIguales(nucleo(a), nucleo(b));
  }

  // Mas alla de los 80 m no vale el parecido laxo: a 80 m «Bar Paco» y «Bar
  // Pepe» son dos bares y el margen de una letra esta bien gastado; a 200 m
  // el parecido ya no es indicio de nada, asi que se pide el mismo nombre.
  function esElMismoNombre(a, b) {
    const na = nucleo(a);
    return !!na && na === nucleo(b);
  }

  function sonMismoLugar(a, b, radioM) {
    const na = normalizarNombre(a.nombre), nb = normalizarNombre(b.nombre);
    const d = metros(a, b);
    if (d <= (radioM != null ? radioM : RADIO_LOCAL)) return pareceElMismo(na, nb);
    if (radioM != null) return false;
    if (d > radioMismoSitio(a.tipo, b.tipo)) return false;
    return esElMismoNombre(na, nb);
  }

  // --- Dos fichas de OSM que son el mismo sitio ----------------------------
  //
  // Réplica de `juntarDeOsm` de la app. Cuando un mapeador añade por segunda
  // vez un parque que ya estaba, o lo parte en dos polígonos, OSM tiene dos
  // elementos y se enseñaban dos tarjetas: 179 de los 8.429 de la foto.

  // Lo que de un nombre dice CUÁL es el sitio. Vacío si no identifica nada
  // («Jardines», «Casa Palacio»).
  // Se recuerda por nombre: `cargar` los calcula antes por tandas.
  const nucleosHechos = new Map();
  function nucleoDeNombre(nombre) {
    let n = nucleosHechos.get(nombre);
    if (n === undefined) {
      n = nucleo(normalizarNombre(nombre));
      nucleosHechos.set(nombre, n);
    }
    return n;
  }

  // Si dos tipos pueden ser el mismo sitio: la misma categoría, o los dos del
  // bloque monumental, donde es normal que el mismo sitio esté como
  // `attraction` en un elemento y como `tower` en otro (la Giralda).
  function mismaFamilia(a, b) {
    if (infoDe(a).categoria === infoDe(b).categoria) return true;
    return bloqueDe(a) === 'monumental' && bloqueDe(b) === 'monumental';
  }

  // Aquí NO vale `sonMismoLugar`: esa regla compara un alta manual —un punto
  // que alguien marcó para ESE sitio— con lo que OSM tenga cerca, y a 80 m
  // acepta parecidos. Dos elementos de OSM en la misma plaza no son ese caso:
  // comparten el topónimo. Con la regla laxa se juntaban «Bar Alfalfa» con la
  // «Plaza de la Alfalfa» (a 49 m) y el «Triunfo de Nuestra Señora del
  // Patrocinio» con la «Plaza del Triunfo» (a 33 m).
  function esElMismoSitioEnOsm(a, b, nucleoA, nucleoB) {
    if (!nucleoA || nucleoA !== nucleoB) return false;
    if (!mismaFamilia(a.tipo, b.tipo)) return false;
    return metros(a, b) <= radioMismoSitio(a.tipo, b.tipo);
  }

  // Cuál de las dos se queda. Primero la que tiene votos, porque las
  // reseñas y los votos cuelgan de las coordenadas y si gana la otra dejan
  // de verse. Luego la que trae más datos. Y si siguen empatadas, la de
  // clave menor, para que el resultado sea el mismo en cada carga.
  function cuantosDatos(p) {
    return [p.telefono, p.web, p.horario].filter(Boolean).length;
  }

  function cualSeQueda(a, b, tieneVotos) {
    const va = tieneVotos(a), vb = tieneVotos(b);
    if (va !== vb) return va ? a : b;
    const da = cuantosDatos(a), db = cuantosDatos(b);
    if (da !== db) return da > db ? a : b;
    return claveDe(a.lat, a.lon) <= claveDe(b.lat, b.lon) ? a : b;
  }

  // Las fusiones hechas a mano (`fusiones_lugares`) son los pares que esta
  // regla NO puede ver: el mismo sitio con el rótulo escrito de otra forma
  // («La Palmera» / «Farmacia La Palmera», a 3 m) o con una errata en OSM
  // («Almenrara» / «Almenara»). Bajar el listón del nombre para pillarlos se
  // tragaba dos farmacias distintas de la misma calle, así que los dice una
  // persona desde el panel. Igual que en la app (`juntar_osm.dart`).
  function ladoDeFusion(fila, p, clave) {
    if (clave == null) clave = claveDe(p.lat, p.lon);
    const casa = (k, tipo, id) => {
      if (k === clave) return true;
      if (id == null || p.osmId == null) return false;
      return Number(id) === Number(p.osmId) && (tipo == null || tipo === p.osmType);
    };
    if (casa(fila.a_place_key, fila.a_osm_type, fila.a_osm_id)) return 'a';
    if (casa(fila.b_place_key, fila.b_osm_type, fila.b_osm_id)) return 'b';
    return null;
  }

  function juntarDeOsm(lugares, tieneVotos, filasFusiones) {
    if (lugares.length < 2) return lugares;
    const nucleos = lugares.map((p) => nucleoDeNombre(p.nombre));
    // La clave de cada lugar, una vez y no en cada par vecino: con las celdas
    // de 250 m hay millones de pares y cada `claveDe` son dos `toFixed(5)`
    // (era el 40 % del tiempo de cargar Explorar).
    const claves = lugares.map((p) => claveDe(p.lat, p.lon));
    const paso = RADIO_SITIO_GRANDE / 111000;
    const celdas = new Map();
    lugares.forEach((p, i) => {
      const k = Math.floor(p.lat / paso) + ':' + Math.floor(p.lon / paso);
      if (!celdas.has(k)) celdas.set(k, []);
      celdas.get(k).push(i);
    });

    const absorbidas = new Set();
    // Dónde acabó cada ficha absorbida, para seguir la pista en una cadena de
    // tres: «Sol y Sombra», «Sol y Sombra 2» y «Salón Sol y Sombra» son el
    // mismo sitio y entran como dos pares.
    const quedoEn = new Map();
    const vivo = (i) => {
      let actual = i;
      while (quedoEn.has(actual)) actual = quedoEn.get(actual);
      return actual;
    };

    const absorber = (gana, pierde, nombre, clavePierde) => {
      if (nombre) gana.nombre = nombre;
      gana.telefono = gana.telefono || pierde.telefono;
      gana.web = gana.web || pierde.web;
      gana.horario = gana.horario || pierde.horario;
      gana.clavesFusionadas = [
        ...(gana.clavesFusionadas || []),
        ...(pierde.clavesFusionadas || []),
        clavePierde,
      ];
    };

    // Primero lo que ha dicho una persona, que manda sobre el criterio
    // automático.
    // Los sitios por clave y por id de OSM, para no recorrerlos todos en
    // cada fusión.
    const porDato = new Map();
    for (const fila of (filasFusiones || [])) {
      for (const k of [fila.a_place_key, fila.b_place_key]) if (k) porDato.set(k, []);
      for (const k of [fila.a_osm_id, fila.b_osm_id]) if (k != null) porDato.set(Number(k), []);
    }
    if (porDato.size) {
      lugares.forEach((p, i) => {
        const porClave = porDato.get(claves[i]);
        if (porClave) porClave.push(i);
        const porId = p.osmId != null && porDato.get(Number(p.osmId));
        if (porId) porId.push(i);
      });
    }
    for (const fila of (filasFusiones || [])) {
      let uno = -1, otro = -1;
      const candidatos = [fila.a_place_key, fila.b_place_key,
        fila.a_osm_id != null ? Number(fila.a_osm_id) : null,
        fila.b_osm_id != null ? Number(fila.b_osm_id) : null]
        .flatMap((k) => porDato.get(k) || []).sort((x, y) => x - y);
      for (const i of candidatos) {
        const lado = ladoDeFusion(fila, lugares[i], claves[i]);
        if (lado === 'a' && uno < 0) uno = i;
        if (lado === 'b' && otro < 0) otro = i;
        if (uno >= 0 && otro >= 0) break;
      }
      if (uno < 0 || otro < 0) continue;
      const i = vivo(uno), j = vivo(otro);
      if (i === j) continue;
      const a = lugares[i], b = lugares[j];
      const gana = cualSeQueda(a, b, tieneVotos);
      const iGana = gana === a ? i : j;
      const iPierde = gana === a ? j : i;
      absorber(gana, lugares[iPierde], fila.nombre, claves[iPierde]);
      absorbidas.add(iPierde);
      quedoEn.set(iPierde, iGana);
    }

    // Dos fichas solo pueden ser el mismo sitio si comparten núcleo, así que
    // cada una se compara solo con las de su mismo núcleo en las celdas de
    // alrededor, en el orden de siempre (por celda y, dentro, por llegada).
    const porNucleo = new Map();
    nucleos.forEach((n, i) => {
      if (!n) return;
      if (porNucleo.has(n)) porNucleo.get(n).push(i); else porNucleo.set(n, [i]);
    });
    const gx = (i) => Math.floor(lugares[i].lat / paso);
    const gy = (i) => Math.floor(lugares[i].lon / paso);

    for (const idxs of celdas.values()) {
      for (const i of idxs) {
        if (absorbidas.has(i)) continue;
        const iguales = nucleos[i] ? porNucleo.get(nucleos[i]) : [];
        if (iguales.length < 2) continue;
        const x = gx(i), y = gy(i);
        const vecinos = iguales
          .filter((j) => Math.abs(gx(j) - x) <= 1 && Math.abs(gy(j) - y) <= 1)
          .sort((j, k) => gx(j) - gx(k) || gy(j) - gy(k) || j - k);
        for (const j of vecinos) {
          if (j === i || absorbidas.has(i) || absorbidas.has(j)) continue;
          const a = lugares[i], b = lugares[j];
          if (claves[i] === claves[j]) continue;
          if (!esElMismoSitioEnOsm(a, b, nucleos[i], nucleos[j])) continue;
          const gana = cualSeQueda(a, b, tieneVotos);
          const iGana = gana === a ? i : j;
          const iPierde = gana === a ? j : i;
          absorber(gana, lugares[iPierde], null, claves[iPierde]);
          absorbidas.add(iPierde);
          quedoEn.set(iPierde, iGana);
        }
      }
    }
    return absorbidas.size === 0
      ? lugares
      : lugares.filter((_, i) => !absorbidas.has(i));
  }

  // Las claves que tienen votos, para que gane la ficha que la gente usó.
  // La tabla entera son 94 filas hoy; si llega a miles habrá que pedir solo
  // las del área que se está viendo. Si falla, se devuelve un conjunto vacío
  // y entonces manda el criterio de siempre: no se junta nada mal, como
  // mucho se queda la ficha con menos datos.
  function clavesConVotos() {
    const url = SUPABASE_URL +
      '/rest/v1/place_ratings?select=place_key&vote_count=gt.0&limit=5000';
    return fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((filas) => new Set(
        (Array.isArray(filas) ? filas : []).map((f) => f.place_key)))
      .catch(() => new Set());
  }

  // --- Fusiones hechas a mano (`fusiones_lugares`) --------------------------
  //
  // Los pares que un administrador ha dicho que son el mismo sitio, para los
  // duplicados que no se llaman igual. Con respaldo en el navegador por lo
  // mismo que los ocultos: si Supabase falla, lo que no se quiere es volver a
  // enseñar dos tarjetas del mismo bar.
  const CLAVE_FUSIONES = 'sevitime_fusiones';

  function fusionesGuardadas() {
    try {
      const crudo = localStorage.getItem(CLAVE_FUSIONES);
      const filas = crudo ? JSON.parse(crudo) : null;
      return Array.isArray(filas) ? filas : [];
    } catch (e) {
      return [];
    }
  }

  function fusiones() {
    const url = SUPABASE_URL +
      '/rest/v1/fusiones_lugares?activo=eq.true' +
      '&select=a_place_key,a_osm_type,a_osm_id,b_place_key,b_osm_type,b_osm_id,nombre';
    return fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    })
      .then((r) => {
        if (!r.ok) throw new Error('fusiones_lugares: ' + r.status);
        return r.json();
      })
      .then((filas) => {
        if (!Array.isArray(filas)) throw new Error('fusiones_lugares: no es lista');
        try {
          localStorage.setItem(CLAVE_FUSIONES, JSON.stringify(filas));
        } catch (e) {
          // Que no quepa no es motivo para romper el mapa.
        }
        return filas;
      })
      .catch(() => fusionesGuardadas());
  }

  // --- Sitios ocultos (`lugares_ocultos`) -----------------------------------
  //
  // Los cerrados que se aprueban en la app, y los que se tapan para dejar
  // sitio a un alta (el «Bar» de OSM bajo La Paraíta Los Militares). La web no
  // los leía y seguía enseñándolos. Misma regla que `LugaresOcultos` en la
  // app: se oculta cuando coinciden el nombre y el sitio (por la clave de
  // coordenadas o por el elemento de OSM); sin coordenadas, solo el nombre.
  // La última lista de ocultos que llegó bien, guardada en el navegador.
  //
  // Antes, un fallo de Supabase daba `[]` y la web **pintaba los sitios
  // ocultos**: los cerrados, los mal puestos y los que se tapan para dejar
  // sitio a un alta (el «Bar» de OSM bajo La Paraíta Los Militares). Es el
  // fallo que no se quiere, porque falla hacia el lado inseguro justo en lo
  // que existe para esconder cosas. La app no lo tiene: guarda la última
  // lista buena (`place_reports_service.dart`) y sigue ocultando.
  //
  // Sin caducidad a propósito: una lista de ayer oculta de más como mucho un
  // sitio que se acaba de desocultar, y eso es preferible a enseñar de más.
  const CLAVE_OCULTOS = 'sevitime_ocultos';

  function ocultosGuardados() {
    try {
      const crudo = localStorage.getItem(CLAVE_OCULTOS);
      const filas = crudo ? JSON.parse(crudo) : null;
      return Array.isArray(filas) ? filas : [];
    } catch (e) {
      // Modo incógnito, almacenamiento bloqueado o JSON roto.
      return [];
    }
  }

  function guardarOcultos(filas) {
    try {
      localStorage.setItem(CLAVE_OCULTOS, JSON.stringify(filas));
    } catch (e) {
      // Que no quepa no es motivo para romper el mapa.
    }
  }

  function ocultos() {
    const cabeceras = {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
    };
    const url = SUPABASE_URL +
      '/rest/v1/lugares_ocultos?activo=eq.true' +
      '&select=nombre_lugar,lat,lon,osm_type,osm_id';
    return fetch(url, { headers: cabeceras })
      .then((r) => {
        if (!r.ok) throw new Error('lugares_ocultos: ' + r.status);
        return r.json();
      })
      .then((filas) => {
        if (!Array.isArray(filas)) throw new Error('lugares_ocultos: no es lista');
        // Una lista vacía de verdad también se guarda: puede que ya no haya
        // ninguno oculto, y entonces la vieja estorba.
        guardarOcultos(filas);
        return filas;
      })
      .catch(() => ocultosGuardados());
  }

  function estaOculto(p, filas) {
    const nombre = p.nombre.toLowerCase();
    return filas.some((o) => {
      if ((o.nombre_lugar || '').toLowerCase() !== nombre) return false;
      if (o.lat == null || o.lon == null) return true;
      if (claveDe(o.lat, o.lon) === claveDe(p.lat, p.lon)) return true;
      return o.osm_id != null && o.osm_id === p.osmId &&
        (o.osm_type == null || o.osm_type === p.osmType);
    });
  }

  // `estaOculto` para muchos sitios: con los ocultos agrupados por nombre no
  // se recorren todos en cada uno de los 8.900.
  function filtroDeVisibles(filas) {
    const porNombre = new Map();
    for (const o of filas) {
      const n = (o.nombre_lugar || '').toLowerCase();
      if (porNombre.has(n)) porNombre.get(n).push(o); else porNombre.set(n, [o]);
    }
    return (p) => {
      const suyos = porNombre.get(p.nombre.toLowerCase());
      return !suyos || !estaOculto(p, suyos);
    };
  }

  // Tipos en español de las altas manuales -> tipo canónico de la web. Los
  // mismos que la app (`lib/services/manual_places_service.dart`).
  const TIPO_ES = {
    'restaurante': 'restaurant', 'cafetería': 'cafe', 'cafeteria': 'cafe',
    'comida rápida': 'fast_food', 'comida rapida': 'fast_food',
    'atracción': 'attraction', 'atraccion': 'attraction', 'mirador': 'viewpoint',
    'museo': 'museum', 'galería': 'gallery', 'galeria': 'gallery',
    'monumento': 'monument', 'castillo': 'castle', 'ruinas': 'ruins',
    'patrimonio': 'heritage', 'heladería': 'ice_cream', 'heladeria': 'ice_cream',
    'teatro': 'theatre', 'cine': 'cinema', 'biblioteca': 'library',
    'centro cultural': 'arts_centre', 'mercado': 'marketplace',
    'puente': 'bridge', 'torre': 'tower', 'puerta': 'city_gate',
    'muralla': 'citywalls', 'acueducto': 'aqueduct',
    'edificio histórico': 'building', 'edificio historico': 'building',
    'yacimiento': 'archaeological_site', 'aparcamiento': 'parking',
    'farmacia': 'pharmacy', 'cajero': 'atm', 'banco': 'bank',
  };

  function normalizarTipo(t) {
    const k = (t || 'bar').toLowerCase().trim();
    return TIPO_ES[k] || k;
  }

  // Altas manuales (`lugares_manuales`): lo que se crea al aprobar una
  // sugerencia o un renombrado, para que el sitio aparezca ya sin esperar a
  // OSM. La app las mezcla en caliente; sin esto, la web no las veía y lo que
  // se aprobaba en la app no coincidía aquí. Son de lectura pública.
  function manuales() {
    const cabeceras = {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
    };
    const url = SUPABASE_URL +
      '/rest/v1/lugares_manuales?activo=eq.true' +
      '&select=nombre,tipo,lat,lon,telefono,web,horario';
    return fetch(url, { headers: cabeceras })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []);
  }

  // Datos aprobados: solo completan fichas existentes y sobreviven al alta.
  // La URL de foto se pide aparte y solo si sigue constando el permiso web
  // para esa misma alta y esa misma imagen.
  function datosPropios() {
    const columnas = 'alta_id,nombre,tipo,lat,lon,osm_type,osm_id,telefono,web,horario,descripcion,imagen_url,sin_imagen,cocina,actualizado_at';
    return fetch(SUPABASE_URL + '/rest/v1/datos_lugares?select=' + columnas + '&order=actualizado_at.asc', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    }).then((r) => r.ok ? r.json() : []).catch(() => []);
  }

  // `datos_lugares` guarda la foto para que la app la conserve incluso al
  // retirar un alta. En la web solo se incorpora si la misma foto sigue
  // registrada con permiso explícito en su alta de origen.
  function fotosWebAutorizadas() {
    const url = SUPABASE_URL +
      '/rest/v1/lugares_manuales?select=id,imagen_url,foto_web_autorizada_at' +
      '&foto_web_autorizada_at=not.is.null&imagen_url=not.is.null&limit=1000';
    return fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY },
    }).then((r) => r.ok ? r.json() : [])
      .then((filas) => new Map((Array.isArray(filas) ? filas : [])
        .filter((f) => f.id != null && f.imagen_url && f.foto_web_autorizada_at)
        .map((f) => [String(f.id), f.imagen_url])))
      .catch(() => new Map());
  }

  function completarConDatosPropios(sitio, filas, fotosAutorizadas) {
    let elegido = null;
    let tieneVinculo = false;
    for (const fila of filas) {
      const mismoId = sitio.osmId != null && sitio.osmId === fila.osm_id &&
        sitio.osmType === fila.osm_type;
      if (sitio.osmId != null && fila.osm_id != null && !mismoId) continue;
      const latD = mismoId ? sitio.lat : fila.lat;
      const lonD = mismoId ? sitio.lon : fila.lon;
      if (!mismoId) {
        // `sonMismoLugar(sitio, fila)` compara con un dato sin tipo, así que
        // su radio máximo es 80 m. Descartar por coordenadas antes de
        // normalizar nombres y hacer la Levenshtein ahorra 150.000 llamadas
        // (17 filas de `datos_lugares` sin osm_id × 8.900 sitios).
        if (Math.abs(sitio.lat - latD) > 0.00085 ||
            Math.abs(sitio.lon - lonD) > 0.0011) continue;
      }
      const dato = { nombre: fila.nombre, lat: latD, lon: lonD };
      if (!sonMismoLugar(sitio, dato)) continue;
      if (mismoId || !tieneVinculo) elegido = fila;
      tieneVinculo = tieneVinculo || mismoId;
    }
    if (!elegido) return sitio;
    const d = elegido;
    const fotoAutorizada = fotosAutorizadas &&
      fotosAutorizadas.get(String(d.alta_id)) === d.imagen_url;
    return { ...sitio,
      telefono: d.telefono || sitio.telefono,
      web: d.web || sitio.web,
      horario: d.horario || sitio.horario,
      horarioPropio: Boolean(d.horario),
      imagenUrl: fotoAutorizada ? d.imagen_url : sitio.imagenUrl,
      sinImagen: d.sin_imagen,
      descripcion: d.descripcion || sitio.descripcion,
    };
  }

  // Los datos editoriales no hacen falta para dibujar miles de pines. Se
  // piden solo al abrir la ficha de un sitio y se guardan por nombre durante
  // la visita. Así la web enseña la misma información enriquecida que la app
  // sin hacer más pesada la carga inicial del mapa.
  const curadosEnCache = new Map();

  function filasCuradas(nombre) {
    if (curadosEnCache.has(nombre)) return curadosEnCache.get(nombre);
    const cabeceras = {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
    };
    const url = SUPABASE_URL +
      '/rest/v1/curated_places?name=eq.' + encodeURIComponent(nombre) +
      '&select=name,description,tags,image_url,verified_hours,lat,lon,curated_rating';
    const carga = fetch(url, { headers: cabeceras })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => []);
    curadosEnCache.set(nombre, carga);
    return carga;
  }

  // Igual que CuratedPlacesService.fetchForPlace en la app: si hay dos sitios
  // con el mismo nombre, gana el que tenga coordenadas más cercanas. Una fila
  // sin coordenadas solo sirve de respaldo.
  function cargarCurado(nombre, lat, lon) {
    return filasCuradas(nombre).then((filas) => {
      if (!filas.length) return null;
      let mejor = null;
      let mejorDistancia = Infinity;
      for (const fila of filas) {
        if (fila.lat == null || fila.lon == null) {
          mejor = mejor || fila;
          continue;
        }
        const dLat = lat - fila.lat;
        const dLon = lon - fila.lon;
        const distancia = dLat * dLat + dLon * dLon;
        if (distancia < mejorDistancia) {
          mejorDistancia = distancia;
          mejor = fila;
        }
      }
      return mejor;
    });
  }

  // Un alta manual -> lugar con la misma forma que los de la foto.
  function aLugarManual(m) {
    const nombre = (m.nombre || '').trim();
    if (!nombre || m.lat == null || m.lon == null) return null;
    const tipo = normalizarTipo(m.tipo);
    return {
      nombre, lat: m.lat, lon: m.lon, tipo,
      color: colorFor(tipo), emoji: emojiFor(tipo), label: labelFor(tipo),
      telefono: m.telefono || '', web: m.web || '', horario: m.horario || '',
      // Las altas manuales no piden la calle, así que aquí no hay ninguna.
      direccion: '',
      osm: '', osmType: null, osmId: null,
    };
  }

  // Junta las altas con la foto como `_mergeManualPlaces` en la app: si OSM
  // ya tiene el sitio, se enseña el de OSM (más probable que esté al día y es
  // donde cuelgan las reseñas) completado con lo que OSM no tenga; si no, el
  // alta entra como un sitio más.
  function juntar(snap, man) {
    const vistos = new Set(snap.map((p) => claveDe(p.lat, p.lon)));
    for (const m of man) {
      // Un cuadrado antes de medir: son miles de sitios por alta. Se escala
      // con lo que mide el sitio, o el prefiltro descartaría la plaza que
      // luego sí se aceptaría por radio.
      const lado = radioMaximoDe(m.tipo) / RADIO_LOCAL;
      const cerca = snap.filter((p) =>
        Math.abs(p.lat - m.lat) < 0.001 * lado &&
        Math.abs(p.lon - m.lon) < 0.0013 * lado);
      const osm = cerca.find((p) => sonMismoLugar(p, m));
      if (osm) {
        osm.telefono = osm.telefono || m.telefono;
        osm.web = osm.web || m.web;
        osm.horario = osm.horario || m.horario;
        continue;
      }
      const k = claveDe(m.lat, m.lon);
      if (vistos.has(k)) continue;
      vistos.add(k);
      snap.push(m);
    }
    return snap;
  }

  // «Su historia en el mapa» de una ficha: los cambios que ha tenido el sitio
  // en OSM. Se busca por el elemento (exacto) y, si es un alta manual que aún
  // no está en OSM, por la clave. Lectura pública: la función no devuelve
  // nada sin publicar, ni bajas pendientes.
  function cambiosDeSitio(p) {
    return fetch(SUPABASE_URL + '/rest/v1/rpc/fn_cambios_de_sitio', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_osm_type: p.osmType || null,
        p_osm_id: p.osmId || null,
        p_place_key: claveDe(p.lat, p.lon),
      }),
    }).then(function (r) { return r.ok ? r.json() : []; });
  }

  // --- Un sitio que aún no está en la foto --------------------------------
  //
  // La foto es de la madrugada. Un sitio que acaba de aparecer en OSM sale en
  // «Qué pasa» a los 30 minutos, pero aquí no está hasta el día siguiente.
  // Antes el enlace daba «no encontrado»; ahora se pregunta a Overpass una
  // vez, en 50 m y solo cuando la foto falla, igual que hace la app.
  //
  // Los espejos son los mismos que usa la app en vivo. El ruso no está: no
  // resolvía el DNS. La consulta no filtra por tipo a propósito: se queda con
  // el elemento que cae exactamente en la clave, y las entradas de «Qué pasa»
  // ya son solo de los tipos que se cuentan.
  // El francés no está: a un navegador le contesta 403 («only available to
  // white-listed usages»). La app sí puede usarlo porque manda su propio
  // User-Agent; un navegador no puede cambiarlo.
  const OVERPASS = [
    'https://overpass-api.de/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];

  function puntoDeClave(clave) {
    const partes = String(clave || '').split('_');
    if (partes.length !== 2) return null;
    const lat = Number(partes[0]);
    const lon = Number(partes[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
        lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat: lat, lon: lon };
  }

  async function buscarPorClave(clave) {
    const punto = puntoDeClave(clave);
    if (!punto) return null;

    const consulta = '[out:json][timeout:8];\n' +
      'nwr(around:50,' + punto.lat + ',' + punto.lon + ')["name"];\n' +
      'out center 50;';

    for (const espejo of OVERPASS) {
      // Sin tope, un espejo que no contesta deja la ficha en «Buscando…» para
      // siempre. Ocho segundos y se pasa al siguiente.
      const control = new AbortController();
      const reloj = setTimeout(function () { control.abort(); }, 8000);
      try {
        const r = await fetch(espejo, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: consulta,
          signal: control.signal,
        });
        if (!r.ok) continue;
        const datos = await r.json();
        const elemento = (datos.elements || []).find(function (e) {
          const lat = e.lat != null ? e.lat : (e.center && e.center.lat);
          const lon = e.lon != null ? e.lon : (e.center && e.center.lon);
          return lat != null && lon != null && claveDe(lat, lon) === clave;
        });
        // Si el espejo contestó y no está, no se insiste: no es un fallo.
        return elemento ? aLugar(elemento) : null;
      } catch (e) {
        // Se prueba el siguiente espejo.
      } finally {
        clearTimeout(reloj);
      }
    }
    return null;
  }

  // Devuelve una promesa con el array de lugares ya convertidos y sin nulos:
  // la foto diaria de OSM (la misma que lee la app) **más las altas manuales**
  // y **menos los ocultos**, en el mismo orden que la app.
  // --- El mapa al día ------------------------------------------------------
  //
  // La foto es de la madrugada. Un sitio nuevo o un cambio de nombre sale en
  // «Qué pasa» a la media hora, pero la lista, la búsqueda y la ficha seguían
  // con lo de la foto hasta el día siguiente. `fn_mapa_al_dia` da lo que
  // «Qué pasa» ha anunciado después de la foto (solo altas y renombrados) y
  // se aplica encima. Igual que `MapaAlDiaService` en la app.
  function mapaAlDia(generada) {
    if (!generada) return Promise.resolve([]);
    const control = new AbortController();
    const reloj = setTimeout(function () { control.abort(); }, 6000);
    return fetch(SUPABASE_URL + '/rest/v1/rpc/fn_mapa_al_dia', {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_desde: generada }),
      signal: control.signal,
    })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; })
      .finally(function () { clearTimeout(reloj); });
  }

  function aplicarMapaAlDia(elementos, cambios) {
    if (!Array.isArray(cambios) || !cambios.length) return elementos;
    const resultado = elementos.slice();
    const porId = new Map();
    const porClave = new Map();
    resultado.forEach(function (e, i) {
      porId.set(e.type + '/' + e.id, i);
      const lat = e.lat != null ? e.lat : e.center && e.center.lat;
      const lon = e.lon != null ? e.lon : e.center && e.center.lon;
      if (lat != null && lon != null) porClave.set(claveDe(lat, lon), i);
    });
    cambios.forEach(function (c) {
      if (!c || !c.nombre || !c.clave || !c.valor) return;
      const id = c.osm_type + '/' + c.osm_id;
      let i = porId.get(id);
      if (i == null && c.place_key) i = porClave.get(c.place_key);
      if (c.clase === 'nombre') {
        if (i == null) return;
        const e = resultado[i];
        resultado[i] = Object.assign({}, e, {
          tags: Object.assign({}, e.tags, { name: c.nombre }),
        });
      } else if (c.clase === 'alta') {
        if (i != null) return;
        const tags = { name: c.nombre };
        tags[c.clave] = c.valor;
        resultado.push({ type: c.osm_type, id: c.osm_id, lat: c.lat, lon: c.lon, tags: tags });
        porId.set(id, resultado.length - 1);
      }
    });
    return resultado;
  }

  // Suelta el hilo un momento: entre un paso y otro de `cargar` el navegador
  // puede atender un toque o pintar. Todo seguido era casi medio segundo sin
  // responder en un móvil normal.
  function respiro(x) {
    return new Promise((listo) => setTimeout(() => listo(x), 0));
  }

  // Los núcleos de los 8.900 nombres eran la mitad de `juntarDeOsm` y salían
  // todos de una vez. Aquí se calculan por tandas, soltando el hilo entre una
  // y otra; `juntarDeOsm` se los encuentra hechos.
  const TANDA_NUCLEOS = 2000;
  function prepararNucleos(lugares, desde) {
    const i = desde || 0;
    if (i >= lugares.length) return Promise.resolve(lugares);
    lugares.slice(i, i + TANDA_NUCLEOS).forEach((p) => nucleoDeNombre(p.nombre));
    return respiro().then(() => prepararNucleos(lugares, i + TANDA_NUCLEOS));
  }

  function cargar() {
    return Promise.all([
      fetch(SNAPSHOT_URL)
        .then((r) => r.json())
        .then(respiro)
        .then((d) => mapaAlDia(d.generada).then((cambios) =>
          aplicarMapaAlDia(d.elements || [], cambios)))
        .then(respiro)
        .then((elementos) => elementos.map(aLugar).filter(Boolean))
        .then(respiro)
        .then((lugares) => prepararNucleos(lugares)),
      manuales().then((filas) => filas.map(aLugarManual).filter(Boolean)),
      ocultos(),
      clavesConVotos(),
      fusiones(),
      datosPropios(),
      fotosWebAutorizadas(),
    ]).then(([snap, man, filasOcultas, conVotos, filasFusiones, datos, fotosAutorizadas]) => {
      const visible = filtroDeVisibles(filasOcultas);
      // Los ocultos se quitan ANTES de juntar: si no, un alta en el mismo
      // punto que un sitio oculto (La Paraíta sobre el «Bar» de OSM) se
      // descartaba por repetida y luego se ocultaba el otro, y no quedaba
      // ninguno. Y otra vez al final, por si la oculta es un alta.
      //
      // Las dos fichas de OSM del mismo sitio se juntan antes que las altas,
      // igual que en la app: el alta se compara entonces con una sola.
      const deOsm = juntarDeOsm(snap.filter(visible),
        (p) => conVotos.has(claveDe(p.lat, p.lon)), filasFusiones);
      return respiro().then(() => juntar(deOsm, man).filter(visible)).then(respiro)
        .then((sitios) => sitios.map((sitio) =>
          completarConDatosPropios(sitio, datos, fotosAutorizadas)));
    });
  }

  // La ficha solo necesita UN sitio: `cargarUno` hace el mismo camino que
  // `cargar` (foto, mapa al día, altas, ocultos, votos, fusiones, datos
  // propios y fotos autorizadas) pero filtra la foto antes de `aLugar` y
  // `juntarDeOsm` por una caja de ~500 m alrededor. Procesar los 8.900 sitios
  // de la foto para enseñar uno era medio segundo de hilo principal en móvil.
  function cargarUno(clave) {
    const punto = puntoDeClave(clave);
    if (!punto) return Promise.resolve(null);
    const MARGEN = 0.005;
    const cercaDelPunto = (lat, lon) =>
      lat != null && lon != null &&
      Math.abs(lat - punto.lat) <= MARGEN && Math.abs(lon - punto.lon) <= MARGEN;
    const enCaja = (e) => {
      const lat = e.lat != null ? e.lat : (e.center && e.center.lat);
      const lon = e.lon != null ? e.lon : (e.center && e.center.lon);
      return cercaDelPunto(lat, lon);
    };
    const cambioCerca = (c) => {
      if (!c) return false;
      if (c.place_key) {
        const pt = puntoDeClave(c.place_key);
        if (pt && cercaDelPunto(pt.lat, pt.lon)) return true;
      }
      return cercaDelPunto(c.lat, c.lon);
    };
    return Promise.all([
      fetch(SNAPSHOT_URL)
        .then((r) => r.json())
        .then((d) => {
          // Se filtra ANTES de aplicar el mapa al día: si no, con cualquier
          // cambio reciente `aplicarMapaAlDia` recorría los 8.900 elementos
          // calculando `claveDe` para todos (era el TBT que quedaba).
          const elementsCaja = (d.elements || []).filter(enCaja);
          return mapaAlDia(d.generada).then((cambios) =>
            aplicarMapaAlDia(elementsCaja, (cambios || []).filter(cambioCerca)));
        })
        .then((elementos) => elementos.map(aLugar).filter(Boolean)),
      manuales().then((filas) => filas.map(aLugarManual).filter(Boolean)),
      ocultos(),
      clavesConVotos(),
      fusiones(),
      datosPropios(),
      fotosWebAutorizadas(),
    ]).then(([snap, man, filasOcultas, conVotos, filasFusiones, datos, fotosAutorizadas]) => {
      const visible = filtroDeVisibles(filasOcultas);
      const manCerca = man.filter((m) => cercaDelPunto(m.lat, m.lon));
      const deOsm = juntarDeOsm(snap.filter(visible),
        (p) => conVotos.has(claveDe(p.lat, p.lon)), filasFusiones);
      const todos = juntar(deOsm, manCerca).filter(visible)
        .map((sitio) => completarConDatosPropios(sitio, datos, fotosAutorizadas));
      return todos.find((x) => claveDe(x.lat, x.lon) === clave) || null;
    });
  }

  // --- Qué va primero cuando no se sabe dónde está quien mira ----------------
  //
  // Sin ubicación no hay «lo más cercano». La web ordenaba entonces por nota
  // y, como casi nada tiene votos, desempataba por distancia al centro de
  // Sevilla: salían primero los bares de la calle Sierpes con sus metros a un
  // punto donde no está nadie. La app dejó de hacerlo hace tiempo (allí puso
  // el Convento de San Agustín el primero durante meses) y esto es su mismo
  // orden, `_computePlacesFiltrados` en `home_provider.dart`:
  //
  //   1. los sitios del Pasaporte (la Giralda, el Alcázar…), sean lo que sean;
  //   2. por clase: lo que se va a ver antes que los bares, los servicios al
  //      final;
  //   3. dentro de cada clase, lo que tiene artículo en Wikipedia antes;
  //   4. la nota, y el nombre para que el orden no baile entre recargas.
  //
  // Estar dentro del radio de un sello no basta para ser «del Pasaporte»: en
  // el de la Plaza de España caben sus 48 bancos de azulejos. El monumento
  // es el que además tiene artículo.
  //
  // La app tiene un nivel más entre «con artículo» y «sin nada»: la ficha
  // curada (descripción o foto editorial). Aquí no se puede: `curated_places`
  // se pide al abrir un sitio, nunca para la lista, así que un sitio curado
  // sale en el puesto que le toque por lo demás.
  function grupoSinUbicacion(tipo) {
    const t = CATEGORIAS_LUGARES.tipos[tipo];
    switch (t ? t.categoria : '') {
      case 'historia': case 'cultura': case 'atracciones': return 0;
      case 'iglesias': case 'parques': return 1;
      case 'hosteleria': return 2;
      case 'servicios': case 'aseos': return 4;
      default: return 3;
    }
  }

  function famaDe(p, sellos, visitables) {
    if (!p.conArticulo) return 0;
    if (visitables.indexOf(p.tipo) !== -1) {
      for (const s of sellos) {
        if (s.lat == null || s.radio == null) continue;
        if (metros(p, s) <= s.radio) return 3;
      }
    }
    return 1;
  }

  /// [sitios] en el orden de «Lo mejor de Sevilla». [nota] dice la nota con
  /// la que ordenar un sitio; [sellos] y [visitables] son el catálogo del
  /// Pasaporte (`pasaporte/sellos.js`). No toca la lista que recibe.
  function ordenarSinUbicacion(sitios, nota, sellos, visitables) {
    const datos = new Map();
    for (const p of sitios) {
      const fama = famaDe(p, sellos || [], visitables || []);
      datos.set(p, { fama, grupo: fama === 3 ? -1 : grupoSinUbicacion(p.tipo), nota: nota(p) });
    }
    return sitios.slice().sort((a, b) => {
      const x = datos.get(a);
      const y = datos.get(b);
      return x.grupo - y.grupo || y.fama - x.fama || y.nota - x.nota ||
        (a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0);
    });
  }

  // --- El horario, en castellano ---------------------------------------------
  //
  // OpenStreetMap lo escribe en su propio formato («Mo-Fr 09:00-14:00; Sa
  // off»), que no entiende nadie que no lo conozca, y era lo que la ficha
  // enseñaba tal cual. Esto traduce lo corriente: días sueltos y tramos de
  // días, horas, «off» y «24/7».
  //
  // Es prudente a propósito. Ese formato tiene de todo —meses, semanas del
  // año, «sunrise», comentarios entre comillas— y un horario mal traducido es
  // peor que uno feo: en cuanto queda una sola palabra que no se reconoce, se
  // devuelve el texto original entero, sin tocar.
  const DIAS_HORARIO = {
    Mo: 'lunes', Tu: 'martes', We: 'miércoles', Th: 'jueves',
    Fr: 'viernes', Sa: 'sábado', Su: 'domingo', PH: 'festivos',
  };

  function horarioLegible(horario) {
    const crudo = String(horario || '').trim();
    if (!crudo) return '';
    if (crudo === '24/7') return 'Abierto las 24 horas';

    const D = '(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)';
    const HORAS = '\\d{1,2}:\\d{2}\\s*-\\s*\\d{1,2}:\\d{2}\\+?';
    const DIAS = '(' + D + '(?:\\s*-\\s*' + D + ')?(?:\\s*,\\s*' + D + '(?:\\s*-\\s*' + D + ')?)*)';
    const REGLA = new RegExp('^(?:' + DIAS + '\\s*)?(?:(' + HORAS + '(?:\\s*,\\s*' + HORAS + ')*)|(off|closed))$');

    function unir(lista) {
      return lista.length < 2 ? lista.join('')
        : lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1];
    }

    const reglas = crudo.split(';').map(function (r) { return r.trim(); })
      .filter(Boolean);
    const frases = [];
    for (let i = 0; i < reglas.length; i++) {
      const m = REGLA.exec(reglas[i]);
      if (!m) return crudo;
      // Las mismas palabras que el editor de horarios de la app
      // (`HorarioEditor.describir`): «De lunes a viernes», «Todos los días» y
      // las horas sin el cero delante.
      const grupo = m[1] ? m[1].replace(/\s+/g, '') : '';
      let dias;
      if (!grupo || grupo === 'Mo-Su') {
        dias = 'todos los días';
      } else if (new RegExp('^' + D + '-' + D + '$').test(grupo)) {
        const extremos = grupo.split('-');
        dias = 'de ' + DIAS_HORARIO[extremos[0]] + ' a ' + DIAS_HORARIO[extremos[1]];
      } else {
        dias = unir(grupo.split(',').map(function (tramo) {
          return tramo.split('-').map(function (d) { return DIAS_HORARIO[d]; }).join(' a ');
        }));
      }
      const hora = function (h) { return h.trim().replace(/^0(?=\d:)/, ''); };
      const cuando = m[3]
        ? 'cerrado'
        : unir(m[2].split(',').map(function (tramo) {
            const h = tramo.trim().replace('+', '').split('-');
            return 'de ' + hora(h[0]) + ' a ' + hora(h[1]);
          }));
      const frase = dias + ', ' + cuando;
      frases.push(frase.charAt(0).toUpperCase() + frase.slice(1));
    }
    return frases.join('. ');
  }

  // --- ¿Está abierto ahora? ---------------------------------------------------
  //
  // Copia exacta de `HorarioUtils.estaAbierto` en la app
  // (`lib/utils/horario_utils.dart`): los mismos días, tramos, horarios
  // partidos y horas cruzadas de medianoche. La usa la lista de Guardados
  // para decir «Abierto» o «Cerrado» como la app desde la +182.
  //
  // Devuelve `true`, `false` o `null` cuando el horario no toca hoy (no se
  // pinta nada: un bar que los lunes cierra no está «cerrado» un martes a
  // las 10 si el martes no aparece en su horario). Prudente a propósito: un
  // `opening_hours` con meses o «sunrise» no aplica y devuelve `null`.
  // `ahora` es opcional para los tests; por defecto, la hora local, como en
  // la app (`DateTime.now()`).
  const DIAS_SEMANA = {
    Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 7,
    Lu: 1, Ma: 2, Mi: 3, Ju: 4, Vi: 5, Do: 7,
  };

  function tramosDeHorario(texto) {
    const re = /(\d{1,2}:\d{2})-(\d{1,2}:\d{2})/g;
    const salida = [];
    let m;
    while ((m = re.exec(texto)) !== null) {
      salida.push({ texto: m[0], abre: m[1], cierra: m[2], index: m.index });
    }
    return salida;
  }

  function parsearHora(hora) {
    const p = String(hora).split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }

  function diaCoincide(parteDia, dia) {
    const partes = parteDia.split(',');
    for (let i = 0; i < partes.length; i++) {
      const p = partes[i].trim();
      if (p.indexOf('-') !== -1) {
        const extremos = p.split('-');
        const inicio = DIAS_SEMANA[extremos[0].trim()];
        const fin = DIAS_SEMANA[extremos[1].trim()];
        if (inicio != null && fin != null) {
          if (inicio <= fin) {
            if (dia >= inicio && dia <= fin) return true;
          } else if (dia >= inicio || dia <= fin) {
            return true;
          }
        }
      } else if (DIAS_SEMANA[p] === dia) {
        return true;
      }
    }
    return false;
  }

  function evaluarReglaHorario(regla, diaActual, minutosActuales) {
    if (!regla) return null;
    if (regla === 'off') return false;
    const tramos = tramosDeHorario(regla);
    if (!tramos.length) return null;
    const parteDia = regla.slice(0, tramos[0].index).trim();
    if (parteDia && !diaCoincide(parteDia, diaActual)) return null;
    for (let i = 0; i < tramos.length; i++) {
      const abre = parsearHora(tramos[i].abre);
      const cierra = parsearHora(tramos[i].cierra);
      const horaOk = cierra > abre
        ? minutosActuales >= abre && minutosActuales < cierra
        : minutosActuales >= abre || minutosActuales < cierra;
      if (horaOk) return true;
    }
    return false;
  }

  function estaAbierto(horario, ahora) {
    if (!horario) return null;
    const normalizado = String(horario).trim();
    if (normalizado === '24/7' || normalizado === 'open') return true;

    const now = ahora || new Date();
    const diaActual = now.getDay() === 0 ? 7 : now.getDay(); // 1=Lu…7=Do
    const minutosActuales = now.getHours() * 60 + now.getMinutes();
    const reglas = normalizado.split(';');

    // Una regla que no toca hoy devuelve null y no pinta nada. Un false sí
    // cuenta, pero no corta: en un horario partido el tramo de mañana dice
    // que no y es el de la tarde, más adelante, el que sabe que está abierto.
    let algunaReglaAplica = false;
    for (let i = 0; i < reglas.length; i++) {
      const resultado = evaluarReglaHorario(reglas[i].trim(), diaActual, minutosActuales);
      if (resultado === true) return true;
      if (resultado === false) algunaReglaAplica = true;
    }

    // Si ninguna regla aplica, una del día anterior con horario cruzado de
    // medianoche puede seguir activa.
    const diaAnterior = diaActual === 1 ? 7 : diaActual - 1;
    for (let i = 0; i < reglas.length; i++) {
      const trimmed = reglas[i].trim();
      if (!trimmed || trimmed === 'off') continue;
      const tramos = tramosDeHorario(trimmed);
      if (!tramos.length) continue;
      const parteDia = trimmed.slice(0, tramos[0].index).trim();
      if (parteDia && !diaCoincide(parteDia, diaAnterior)) continue;
      for (let j = 0; j < tramos.length; j++) {
        const abre = parsearHora(tramos[j].abre);
        const cierra = parsearHora(tramos[j].cierra);
        if (cierra >= abre) continue; // Solo horarios cruzados
        if (minutosActuales < cierra) return true;
      }
    }

    return algunaReglaAplica ? false : null;
  }

  // Cuándo cambia, en palabras: «abre a las 20:00», «abre mañana a las 9:00»,
  // «cierra a las 16:30», o null si no se sabe. Copia de
  // `HorarioUtils.textoCambio` de la app. No interpreta el horario por su
  // cuenta: prueba las horas escritas y se fía de `estaAbierto`, para que las
  // dos respuestas no puedan contradecirse.
  function textoCambio(horario, ahora) {
    const now = ahora || new Date();
    const estado = estaAbierto(horario, now);
    if (estado === null) return null;
    const minutos = new Set();
    tramosDeHorario(String(horario)).forEach((t) => {
      minutos.add(parsearHora(t.abre) % 1440);
      minutos.add(parsearHora(t.cierra) % 1440);
    });
    const orden = Array.from(minutos).sort((a, b) => a - b);
    const nombres = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    for (let dias = 0; dias <= 7; dias++) {
      for (const m of orden) {
        const cuando = new Date(now.getFullYear(), now.getMonth(),
          now.getDate() + dias, Math.floor(m / 60), m % 60);
        if (cuando <= now) continue;
        if ((estaAbierto(horario, cuando) || false) === estado) continue;
        const h = cuando.getHours();
        const hora = h + ':' + String(cuando.getMinutes()).padStart(2, '0');
        // Lo que cierra de madrugada cierra «a las 2:00», no «mañana».
        const dia = dias === 0 || (estado && dias === 1 && h < 7) ? ''
          : dias === 1 ? 'mañana ' : 'el ' + nombres[cuando.getDay()] + ' ';
        return (estado ? 'cierra ' : 'abre ') + dia + (h === 1 ? 'a la ' : 'a las ') + hora;
      }
    }
    return null;
  }

  window.sevitimeLugares = {
    SNAPSHOT_URL, SEVILLA, HISTORIA, CULTURA, PARQUES, IGLESIAS, GENERICOS, FILTROS,
    FILTROS_EXPLORAR, TIPOS_DE_TODO,
    tipoDe, colorFor, emojiFor, labelFor, tipoSchemaDe, textoSobre, normalizar, metros, formatDist, claveDe, aLugar, cargar, cargarUno,
    sonMismoLugar, radioMismoSitio, juntar, juntarDeOsm, estaOculto, ocultos,
    fusiones, cambiosDeSitio, buscarPorClave, aplicarMapaAlDia,
    cargarCurado, completarConDatosPropios, horarioLegible, estaAbierto, textoCambio, ordenarSinUbicacion,
    queEsDe, casaConBusqueda, entraEnExplorar, enlaceAlMapa, latir,
  };
})();
