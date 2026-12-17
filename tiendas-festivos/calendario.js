// ¿Abren las tiendas? Toda la provincia de Sevilla (6-dic-2026; los pueblos,
// desde el 8-dic). Los mismos datos y las mismas frases que la app:
// lib/data/calendario_comercial.dart (lo común) y lib/data/calendario_pueblos.dart
// (fiestas locales y permutas de cada pueblo). El test
// tool/tiendas_festivos.test.mjs comprueba que coinciden con los de la app y
// que la lista escrita en index.html está al día.
//
// De dónde sale cada fecha está en la cabecera de esos ficheros. Las zonas
// turísticas no van: no se ha podido confirmar que siga la declaración del
// Casco Antiguo y Triana.
(function (raiz) {
  'use strict';

  let HASTA = '2027-12-31';
  // Cuándo se revisaron los datos de aquí. Los de Supabase solo mandan si
  // no son más viejos, igual que en la app (`calendarioIncluido`).
  const ACTUALIZADO = '2026-12-17';
  const CAPITAL = 'Sevilla';

  // Nacionales y autonómicos: los de toda la provincia.
  const FESTIVOS_COMUNES = {
    '2026-01-01': 'Año Nuevo',
    '2026-01-06': 'Reyes',
    '2026-02-28': 'Día de Andalucía',
    '2026-04-02': 'Jueves Santo',
    '2026-04-03': 'Viernes Santo',
    '2026-05-01': 'Fiesta del Trabajo',
    '2026-08-15': 'La Asunción',
    '2026-10-12': 'Fiesta Nacional',
    '2026-11-02': 'Todos los Santos',
    '2026-12-07': 'Día de la Constitución',
    '2026-12-08': 'La Inmaculada',
    '2026-12-25': 'Navidad',
    '2027-01-01': 'Año Nuevo',
    '2027-01-06': 'Reyes',
    '2027-03-01': 'Día de Andalucía',
    '2027-03-25': 'Jueves Santo',
    '2027-03-26': 'Viernes Santo',
    '2027-05-01': 'Fiesta del Trabajo',
    '2027-08-16': 'La Asunción',
    '2027-10-12': 'Fiesta Nacional',
    '2027-11-01': 'Todos los Santos',
    '2027-12-06': 'Día de la Constitución',
    '2027-12-08': 'La Inmaculada',
    '2027-12-25': 'Navidad',
  };

  // Las fiestas locales de la capital tienen nombre; las de los pueblos, no
  // en el BOJA.
  const NOMBRES_LOCALES_CAPITAL = {
    '2026-04-22': 'Miércoles de Feria',
    '2026-06-04': 'Corpus Christi',
    '2027-04-14': 'Miércoles de Feria',
    '2027-05-27': 'Corpus Christi',
  };

  // Los 16 de la Junta, iguales para todos; cada pueblo cambia los suyos en
  // PERMUTAS.
  const APERTURAS_JUNTA = [
    '2026-01-04', '2026-01-11', '2026-02-28', '2026-04-02', '2026-05-03',
    '2026-07-05', '2026-07-26', '2026-08-02', '2026-08-15', '2026-10-12',
    '2026-11-02', '2026-11-29', '2026-12-07', '2026-12-13', '2026-12-20',
    '2026-12-27',
    '2027-01-03', '2027-01-10', '2027-03-01', '2027-03-25', '2027-05-02',
    '2027-07-04', '2027-08-01', '2027-08-08', '2027-08-16', '2027-11-01',
    '2027-11-28', '2027-12-06', '2027-12-08', '2027-12-12', '2027-12-19',
    '2027-12-26',
  ];
  const ES_APERTURA_JUNTA = new Set(APERTURAS_JUNTA);

  // Los 106 municipios, en orden alfabético sin tildes. «Sevilla» es la capital.
  const MUNICIPIOS = [
    'Aguadulce',
    'Alanís',
    'Albaida del Aljarafe',
    'Alcalá de Guadaíra',
    'Alcalá del Río',
    'Alcolea del Río',
    'Algámitas',
    'Almadén de la Plata',
    'Almensilla',
    'Arahal',
    'Aznalcázar',
    'Aznalcóllar',
    'Badolatosa',
    'Benacazón',
    'Bollullos de la Mitación',
    'Bormujos',
    'Brenes',
    'Burguillos',
    'Camas',
    'Cantillana',
    'Carmona',
    'Carrión de los Céspedes',
    'Casariche',
    'Castilblanco de los Arroyos',
    'Castilleja de Guzmán',
    'Castilleja de la Cuesta',
    'Castilleja del Campo',
    'Cazalla de la Sierra',
    'Cañada Rosal',
    'Constantina',
    'Coria del Río',
    'Coripe',
    'Dos Hermanas',
    'Écija',
    'El Castillo de las Guardas',
    'El Coronil',
    'El Cuervo',
    'El Garrobo',
    'El Madroño',
    'El Palmar de Troya',
    'El Pedroso',
    'El Real de la Jara',
    'El Ronquillo',
    'El Rubio',
    'El Saucejo',
    'El Viso del Alcor',
    'Espartinas',
    'Estepa',
    'Fuentes de Andalucía',
    'Gelves',
    'Gerena',
    'Gilena',
    'Gines',
    'Guadalcanal',
    'Guillena',
    'Herrera',
    'Huévar del Aljarafe',
    'Isla Mayor',
    'La Algaba',
    'La Campana',
    'La Lantejuela',
    'La Luisiana',
    'La Puebla de Cazalla',
    'La Puebla de los Infantes',
    'La Puebla del Río',
    'La Rinconada',
    'La Roda de Andalucía',
    'Las Cabezas de San Juan',
    'Las Navas de la Concepción',
    'Lebrija',
    'Lora de Estepa',
    'Lora del Río',
    'Los Corrales',
    'Los Molares',
    'Los Palacios y Villafranca',
    'Mairena del Alcor',
    'Mairena del Aljarafe',
    'Marchena',
    'Marinaleda',
    'Martín de la Jara',
    'Montellano',
    'Morón de la Frontera',
    'Olivares',
    'Osuna',
    'Palomares del Río',
    'Paradas',
    'Pedrera',
    'Peñaflor',
    'Pilas',
    'Pruna',
    'Salteras',
    'San Juan de Aznalfarache',
    'San Nicolás del Puerto',
    'Sanlúcar la Mayor',
    'Santiponce',
    'Sevilla',
    'Tocina',
    'Tomares',
    'Umbrete',
    'Utrera',
    'Valencina de la Concepción',
    'Villamanrique de la Condesa',
    'Villanueva de San Juan',
    'Villanueva del Ariscal',
    'Villanueva del Río y Minas',
    'Villaverde del Río',
  ];

  // Las dos fiestas locales de cada pueblo, por año.
  const FIESTAS_LOCALES = {
    '2026': {
      'Aguadulce': ['2026-08-24', '2026-08-25'],
      'Alanís': ['2026-06-01', '2026-09-08'],
      'Albaida del Aljarafe': ['2026-01-20', '2026-06-04'],
      'Alcalá de Guadaíra': ['2026-06-05', '2026-09-21'],
      'Alcalá del Río': ['2026-09-09', '2026-09-11'],
      'Alcolea del Río': ['2026-05-11', '2026-09-08'],
      'Almadén de la Plata': ['2026-05-18', '2026-08-14'],
      'Almensilla': ['2026-06-29', '2026-10-05'],
      'Arahal': ['2026-07-22', '2026-09-07'],
      'Aznalcázar': ['2026-06-04', '2026-07-25'],
      'Badolatosa': ['2026-08-06', '2026-09-08'],
      'Benacazón': ['2026-08-05', '2026-08-06'],
      'Bollullos de la Mitación': ['2026-09-18', '2026-10-26'],
      'Bormujos': ['2026-05-20', '2026-08-28'],
      'Brenes': ['2026-06-04', '2026-10-09'],
      'Burguillos': ['2026-06-12', '2026-10-02'],
      'Camas': ['2026-03-27', '2026-09-11'],
      'Cantillana': ['2026-03-27', '2026-09-08'],
      'Carmona': ['2026-05-15', '2026-09-08'],
      'Carrión de los Céspedes': ['2026-06-04', '2026-10-05'],
      'Casariche': ['2026-03-25', '2026-07-27'],
      'Castilblanco de los Arroyos': ['2026-08-31', '2026-09-14'],
      'Castilleja de Guzmán': ['2026-06-29', '2026-10-07'],
      'Castilleja de la Cuesta': ['2026-04-06', '2026-09-18'],
      'Castilleja del Campo': ['2026-06-04', '2026-08-10'],
      'Cazalla de la Sierra': ['2026-07-17', '2026-08-10'],
      'Cañada Rosal': ['2026-07-27', '2026-08-27'],
      'Constantina': ['2026-05-15', '2026-08-28'],
      'Coria del Río': ['2026-09-08', '2026-09-21'],
      'Coripe': ['2026-05-11', '2026-06-29'],
      'Dos Hermanas': ['2026-05-07', '2026-10-19'],
      'Écija': ['2026-09-08', '2026-09-18'],
      'El Castillo de las Guardas': ['2026-06-24', '2026-08-10'],
      'El Coronil': ['2026-08-13', '2026-08-17'],
      'El Cuervo': ['2026-10-07', '2026-12-19'],
      'El Garrobo': ['2026-08-24', '2026-10-09'],
      'El Madroño': ['2026-02-09', '2026-06-01'],
      'El Palmar de Troya': ['2026-07-16', '2026-10-02'],
      'El Pedroso': ['2026-08-03', '2026-09-08'],
      'El Real de la Jara': ['2026-08-21', '2026-08-24'],
      'El Ronquillo': ['2026-08-07', '2026-09-08'],
      'El Rubio': ['2026-05-04', '2026-08-03'],
      'El Saucejo': ['2026-04-24', '2026-10-07'],
      'El Viso del Alcor': ['2026-05-11', '2026-09-12'],
      'Espartinas': ['2026-05-20', '2026-09-04'],
      'Estepa': ['2026-05-18', '2026-09-04'],
      'Fuentes de Andalucía': ['2026-02-23', '2026-08-24'],
      'Gelves': ['2026-04-24', '2026-08-31'],
      'Gerena': ['2026-05-29', '2026-06-01'],
      'Gilena': ['2026-10-07', '2026-12-29'],
      'Gines': ['2026-05-20', '2026-06-04'],
      'Guadalcanal': ['2026-07-24', '2026-08-31'],
      'Guillena': ['2026-04-06', '2026-09-08'],
      'Herrera': ['2026-06-26', '2026-08-07'],
      'Huévar del Aljarafe': ['2026-01-20', '2026-05-25'],
      'Isla Mayor': ['2026-07-16', '2026-09-29'],
      'La Algaba': ['2026-06-15', '2026-09-18'],
      'La Campana': ['2026-05-11', '2026-09-10'],
      'La Lantejuela': ['2026-06-01', '2026-10-07'],
      'La Luisiana': ['2026-05-04', '2026-08-14'],
      'La Puebla de Cazalla': ['2026-01-05', '2026-09-14'],
      'La Puebla de los Infantes': ['2026-06-08', '2026-08-19'],
      'La Puebla del Río': ['2026-01-20', '2026-06-04'],
      'La Rinconada': ['2026-03-19', '2026-09-15'],
      'La Roda de Andalucía': ['2026-06-29', '2026-09-08'],
      'Las Cabezas de San Juan': ['2026-06-24', '2026-09-14'],
      'Las Navas de la Concepción': ['2026-06-29', '2026-09-08'],
      'Lebrija': ['2026-09-11', '2026-09-12'],
      'Lora de Estepa': ['2026-09-28', '2026-09-29'],
      'Lora del Río': ['2026-05-28', '2026-09-08'],
      'Los Corrales': ['2026-05-04', '2026-08-03'],
      'Los Molares': ['2026-05-15', '2026-07-29'],
      'Los Palacios y Villafranca': ['2026-08-05', '2026-09-24'],
      'Mairena del Alcor': ['2026-04-20', '2026-09-08'],
      'Mairena del Aljarafe': ['2026-01-23', '2026-06-26'],
      'Marchena': ['2026-01-20', '2026-06-04'],
      'Marinaleda': ['2026-02-03', '2026-12-04'],
      'Martín de la Jara': ['2026-07-27', '2026-10-07'],
      'Montellano': ['2026-05-18', '2026-08-03'],
      'Morón de la Frontera': ['2026-09-18', '2026-09-21'],
      'Olivares': ['2026-06-04', '2026-08-05'],
      'Osuna': ['2026-05-18', '2026-09-08'],
      'Palomares del Río': ['2026-05-25', '2026-09-07'],
      'Paradas': ['2026-05-04', '2026-07-15'],
      'Pedrera': ['2026-02-19', '2026-06-12'],
      'Peñaflor': ['2026-08-18', '2026-09-08'],
      'Pilas': ['2026-04-06', '2026-06-29'],
      'Pruna': ['2026-05-04', '2026-08-24'],
      'Salteras': ['2026-02-02', '2026-02-09'],
      'San Juan de Aznalfarache': ['2026-06-04', '2026-06-24'],
      'San Nicolás del Puerto': ['2026-05-11', '2026-11-13'],
      'Sanlúcar la Mayor': ['2026-05-08', '2026-06-04'],
      'Santiponce': ['2026-10-02', '2026-10-05'],
      'Sevilla': ['2026-04-22', '2026-06-04'],
      'Tocina': ['2026-05-13', '2026-09-14'],
      'Tomares': ['2026-06-04', '2026-09-04'],
      'Umbrete': ['2026-05-25', '2026-08-24'],
      'Utrera': ['2026-06-24', '2026-09-08'],
      'Valencina de la Concepción': ['2026-06-04', '2026-10-09'],
      'Villamanrique de la Condesa': ['2026-05-25', '2026-09-14'],
      'Villanueva de San Juan': ['2026-06-24', '2026-10-07'],
      'Villanueva del Ariscal': ['2026-03-27', '2026-07-24'],
      'Villanueva del Río y Minas': ['2026-06-01', '2026-12-04'],
      'Villaverde del Río': ['2026-06-01', '2026-09-08'],
    },
    '2027': {
      'Alanís': ['2027-05-31', '2027-09-08'],
      'Albaida del Aljarafe': ['2027-01-20', '2027-05-27'],
      'Alcalá de Guadaíra': ['2027-06-04', '2027-09-21'],
      'Alcalá del Río': ['2027-09-09', '2027-09-10'],
      'Alcolea del Río': ['2027-05-10', '2027-09-08'],
      'Almadén de la Plata': ['2027-05-17', '2027-08-13'],
      'Almensilla': ['2027-06-28', '2027-10-04'],
      'Arahal': ['2027-07-22', '2027-09-06'],
      'Aznalcázar': ['2027-05-17', '2027-05-27'],
      'Badolatosa': ['2027-08-06', '2027-09-08'],
      'Benacazón': ['2027-08-05', '2027-08-06'],
      'Bollullos de la Mitación': ['2027-09-17', '2027-10-25'],
      'Bormujos': ['2027-05-12', '2027-08-27'],
      'Brenes': ['2027-05-27', '2027-10-08'],
      'Burguillos': ['2027-06-11', '2027-10-01'],
      'Camas': ['2027-03-19', '2027-09-10'],
      'Cantillana': ['2027-03-19', '2027-09-08'],
      'Carmona': ['2027-05-14', '2027-09-08'],
      'Carrión de los Céspedes': ['2027-05-27', '2027-10-04'],
      'Casariche': ['2027-03-29', '2027-07-26'],
      'Castilblanco de los Arroyos': ['2027-08-30', '2027-09-13'],
      'Castilleja de Guzmán': ['2027-06-28', '2027-10-07'],
      'Castilleja de la Cuesta': ['2027-03-29', '2027-09-17'],
      'Castilleja del Campo': ['2027-05-27', '2027-08-09'],
      'Cazalla de la Sierra': ['2027-02-05', '2027-08-09'],
      'Cañada Rosal': ['2027-07-26', '2027-08-27'],
      'Coria del Río': ['2027-09-08', '2027-09-20'],
      'Coripe': ['2027-05-10', '2027-06-29'],
      'Dos Hermanas': ['2027-04-29', '2027-07-26'],
      'Écija': ['2027-09-08', '2027-09-17'],
      'El Castillo de las Guardas': ['2027-06-24', '2027-08-09'],
      'El Coronil': ['2027-08-12', '2027-08-13'],
      'El Cuervo': ['2027-05-31', '2027-10-07'],
      'El Garrobo': ['2027-08-23', '2027-10-11'],
      'El Madroño': ['2027-02-08', '2027-05-28'],
      'El Palmar de Troya': ['2027-07-16', '2027-10-02'],
      'El Pedroso': ['2027-08-02', '2027-09-08'],
      'El Real de la Jara': ['2027-08-23', '2027-08-24'],
      'El Ronquillo': ['2027-08-06', '2027-09-08'],
      'El Rubio': ['2027-05-03', '2027-08-02'],
      'El Saucejo': ['2027-04-26', '2027-10-07'],
      'El Viso del Alcor': ['2027-05-03', '2027-09-13'],
      'Espartinas': ['2027-05-12', '2027-09-03'],
      'Estepa': ['2027-05-17', '2027-09-03'],
      'Fuentes de Andalucía': ['2027-02-08', '2027-08-23'],
      'Gelves': ['2027-04-16', '2027-08-30'],
      'Gerena': ['2027-05-28', '2027-05-31'],
      'Gilena': ['2027-10-07', '2027-12-29'],
      'Gines': ['2027-05-12', '2027-05-27'],
      'Guadalcanal': ['2027-03-29', '2027-08-30'],
      'Guillena': ['2027-03-29', '2027-09-08'],
      'Herrera': ['2027-06-25', '2027-08-06'],
      'Huévar del Aljarafe': ['2027-01-20', '2027-05-17'],
      'Isla Mayor': ['2027-07-16', '2027-09-29'],
      'La Algaba': ['2027-06-07', '2027-09-17'],
      'La Campana': ['2027-05-10', '2027-09-10'],
      'La Lantejuela': ['2027-05-31', '2027-10-07'],
      'La Luisiana': ['2027-05-03', '2027-08-13'],
      'La Puebla de Cazalla': ['2027-01-05', '2027-09-13'],
      'La Puebla de los Infantes': ['2027-06-07', '2027-08-19'],
      'La Puebla del Río': ['2027-01-20', '2027-05-27'],
      'La Rinconada': ['2027-03-19', '2027-09-15'],
      'La Roda de Andalucía': ['2027-07-02', '2027-09-08'],
      'Las Cabezas de San Juan': ['2027-06-24', '2027-09-13'],
      'Las Navas de la Concepción': ['2027-06-29', '2027-09-08'],
      'Lebrija': ['2027-09-09', '2027-09-10'],
      'Lora de Estepa': ['2027-09-29', '2027-10-01'],
      'Lora del Río': ['2027-05-27', '2027-09-08'],
      'Los Corrales': ['2027-05-03', '2027-08-02'],
      'Los Molares': ['2027-05-10', '2027-07-29'],
      'Los Palacios y Villafranca': ['2027-08-05', '2027-09-23'],
      'Mairena del Alcor': ['2027-04-12', '2027-09-08'],
      'Mairena del Aljarafe': ['2027-01-23', '2027-06-25'],
      'Marchena': ['2027-01-20', '2027-05-27'],
      'Martín de la Jara': ['2027-07-26', '2027-10-07'],
      'Montellano': ['2027-05-17', '2027-08-09'],
      'Morón de la Frontera': ['2027-09-17', '2027-09-20'],
      'Olivares': ['2027-05-27', '2027-08-05'],
      'Osuna': ['2027-05-17', '2027-09-08'],
      'Palomares del Río': ['2027-05-17', '2027-09-06'],
      'Paradas': ['2027-05-10', '2027-07-15'],
      'Pedrera': ['2027-02-11', '2027-06-14'],
      'Peñaflor': ['2027-09-08', '2027-11-02'],
      'Pilas': ['2027-03-29', '2027-06-28'],
      'Pruna': ['2027-05-03', '2027-08-23'],
      'Salteras': ['2027-02-02', '2027-02-08'],
      'San Juan de Aznalfarache': ['2027-05-27', '2027-06-24'],
      'Sanlúcar la Mayor': ['2027-04-30', '2027-05-27'],
      'Santiponce': ['2027-10-01', '2027-10-04'],
      'Sevilla': ['2027-04-14', '2027-05-27'],
      'Tocina': ['2027-05-13', '2027-09-14'],
      'Tomares': ['2027-05-27', '2027-09-03'],
      'Umbrete': ['2027-05-17', '2027-08-24'],
      'Utrera': ['2027-06-24', '2027-09-08'],
      'Valencina de la Concepción': ['2027-05-27', '2027-10-11'],
      'Villamanrique de la Condesa': ['2027-05-17', '2027-09-13'],
      'Villanueva de San Juan': ['2027-03-29', '2027-06-24'],
      'Villanueva del Ariscal': ['2027-03-19', '2027-07-26'],
      'Villanueva del Río y Minas': ['2027-05-31', '2027-12-04'],
      'Villaverde del Río': ['2027-05-03', '2027-09-08'],
    },
  };

  // El día de apertura de la Junta que quita cada pueblo → el que pone.
  const PERMUTAS = {
    'Coria del Río': {'2026-08-02': '2026-09-21'},
    'Dos Hermanas': {'2026-07-26': '2026-10-19'},
    'Lebrija': {'2026-08-02': '2026-09-12'},
    'Mairena del Aljarafe': {'2026-08-02': '2026-12-06', '2027-08-08': '2027-01-23'},
    'Morón de la Frontera': {'2026-08-02': '2026-09-21'},
    'Sevilla': {'2026-07-26': '2026-12-08'},
  };

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // «Sevilla capital» y no «Sevilla» a secas: el resto también es Sevilla.
  function nombreDeLugar(m) { return m === CAPITAL ? 'Sevilla capital' : m; }

  function hoyEnSevilla(ahora) {
    return ahora.toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
  }

  function sumarDias(fecha, n) {
    const d = new Date(fecha + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function diaSemana(fecha) { return new Date(fecha + 'T12:00:00Z').getUTCDay(); }

  // «domingo 13 de diciembre»
  function nombreDia(fecha) {
    const d = new Date(fecha + 'T12:00:00Z');
    return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()];
  }

  function fiestasLocalesConocidas(municipio, anio) {
    return Boolean(FIESTAS_LOCALES[String(anio)] && FIESTAS_LOCALES[String(anio)][municipio]);
  }

  function esApertura(fecha, municipio) {
    const p = PERMUTAS[municipio] || {};
    return (ES_APERTURA_JUNTA.has(fecha) && !(fecha in p)) ||
      Object.values(p).includes(fecha);
  }

  // {fecha, festivo, apertura} o null si es un día normal o fuera del
  // calendario. Como `diaComercial` en la app.
  function diaComercial(fecha, municipio = CAPITAL) {
    if (fecha < '2026-01-01' || fecha > HASTA) return null;
    const locales = (FIESTAS_LOCALES[fecha.slice(0, 4)] || {})[municipio] || [];
    const festivo = FESTIVOS_COMUNES[fecha] ||
      (locales.includes(fecha) ? (NOMBRES_LOCALES_CAPITAL[fecha] || 'Fiesta local') : null);
    const apertura = esApertura(fecha, municipio);
    if (!festivo && !apertura) return null;
    return { fecha, festivo, apertura };
  }

  // Igual que `_describir` en la app.
  function describir(d, cuando, siguienteCuando, municipio) {
    const lugar = nombreDeLugar(municipio);
    const que = d.festivo ? 'Festivo: ' + d.festivo + '.' : 'Domingo de apertura.';
    let titulo; let texto;
    if (d.apertura) {
      titulo = cuando + ' abren las tiendas';
      texto = que + ' En ' + lugar + ' pueden abrir los centros comerciales y las tiendas grandes.';
    } else {
      titulo = cuando + ' es festivo';
      texto = que + ' En ' + lugar + ' cierran los centros comerciales y las tiendas grandes; las pequeñas pueden abrir.';
    }
    const despues = diaComercial(sumarDias(d.fecha, 1), municipio);
    if (!despues) return { titulo, texto };
    const nombre = despues.festivo ? ' (' + despues.festivo + ')' : '';
    const sigue = despues.apertura === d.apertura
      ? siguienteCuando + nombre + ', también.'
      : despues.apertura
        ? siguienteCuando + nombre + ' abren.'
        : siguienteCuando + nombre + ' es festivo y cierran.';
    return { titulo, texto: texto + ' ' + sigue };
  }

  function elDia(fecha) {
    const d = new Date(fecha + 'T12:00:00Z');
    return 'El ' + DIAS[d.getUTCDay()] + ' ' + d.getUTCDate();
  }

  // Lo mismo que `avisoComercio` en la app: lo de hoy y, si hoy es normal,
  // lo de mañana. null si ninguno de los dos es especial.
  function avisoComercio(ahora, municipio = CAPITAL) {
    const hoy = hoyEnSevilla(ahora);
    const deHoy = diaComercial(hoy, municipio);
    if (deHoy) return describir(deHoy, 'Hoy', 'Mañana', municipio);
    const manana = sumarDias(hoy, 1);
    const deManana = diaComercial(manana, municipio);
    if (deManana) return describir(deManana, 'Mañana', elDia(sumarDias(manana, 1)), municipio);
    return null;
  }

  function proximaApertura(desde, municipio) {
    for (let f = sumarDias(desde, 1); f <= HASTA; f = sumarDias(f, 1)) {
      if (esApertura(f, municipio)) return f;
    }
    return null;
  }

  // La respuesta de la página para un pueblo, que la tiene que dar siempre:
  // lo de la app y, si hoy y mañana son normales, qué pasa hoy y cuándo es la
  // próxima.
  function respuesta(ahora, municipio = CAPITAL) {
    const hoy = hoyEnSevilla(ahora);
    if (hoy > HASTA) {
      return { titulo: 'Aún no tenemos el calendario de este año', texto: 'Consúltalo en el BOJA o en tu ayuntamiento.' };
    }
    const aviso = avisoComercio(ahora, municipio);
    if (aviso) return aviso;
    const lugar = nombreDeLugar(municipio);
    const proxima = proximaApertura(hoy, municipio);
    const cola = proxima ? ' El próximo domingo o festivo de apertura es el ' + nombreDia(proxima) + '.' : '';
    if (diaSemana(hoy) === 0) {
      return {
        titulo: 'Hoy no es domingo de apertura',
        texto: 'En ' + lugar + ' cierran los centros comerciales y las tiendas grandes; las pequeñas pueden abrir.' + cola,
      };
    }
    return { titulo: 'Hoy las tiendas abren con normalidad', texto: 'Es un día laborable en ' + lugar + '.' + cola };
  }

  // Sin pueblo elegido: lo que pasa en la mayoría, dicho de toda la
  // provincia, y los pueblos donde no es así. Ningún pueblo por delante.
  function respuestaProvincia(ahora) {
    const grupos = new Map();
    for (const m of MUNICIPIOS) {
      const r = respuesta(ahora, m);
      const lugar = nombreDeLugar(m);
      const texto = r.texto.split('En ' + lugar + ' ').join('En toda la provincia ')
        .split('en ' + lugar + '.').join('en toda la provincia.');
      const clave = r.titulo + '|' + texto;
      if (!grupos.has(clave)) grupos.set(clave, { titulo: r.titulo, texto, pueblos: [] });
      grupos.get(clave).pueblos.push(lugar);
    }
    const lista = [...grupos.values()].sort((a, b) => b.pueblos.length - a.pueblos.length);
    const { titulo, texto } = lista[0];
    const otros = lista.slice(1).flatMap((g) => g.pueblos);
    if (!otros.length) return { titulo, texto };
    const donde = otros.length <= 3
      ? (otros.length === 1 ? otros[0] : otros.slice(0, -1).join(', ') + ' y ' + otros[otros.length - 1])
      : otros.length + ' pueblos';
    return {
      titulo,
      texto: texto.replace('En toda la provincia', 'En casi toda la provincia')
        .replace('en toda la provincia', 'en casi toda la provincia') +
        ' No es así en ' + donde + ': elige tu municipio para verlo.',
    };
  }

  // Los datos de Supabase (17-dic-2026), los mismos que lee la app:
  // `app_config`, clave `calendario_comercial`. Así un cambio del BOJA se
  // corrige en un sitio y llega a las dos sin publicar nada. Lo de arriba
  // es el respaldo: sin red, o si la fila está mal o es más vieja.
  const API = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/';
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  // El valor de una clave de `app_config`, o null si no se puede.
  function leerConfig(clave) {
    if (typeof fetch === 'undefined') return Promise.resolve(null);
    return fetch(API + 'app_config?select=value&enabled=eq.true&key=eq.' +
        encodeURIComponent(clave), { headers: { apikey: KEY } })
      .then((r) => (r.ok ? r.json() : []))
      .then((filas) => (filas[0] && filas[0].value) || null)
      .catch(() => null);
  }

  // Se cambian por dentro y no se reasignan: lo exportado sigue apuntando
  // a los mismos objetos.
  function rellenar(destino, origen) {
    Object.keys(destino).forEach((k) => { delete destino[k]; });
    Object.assign(destino, origen);
  }

  // Pone el calendario de [texto] si es válido y no más viejo que el de
  // aquí. Devuelve si lo ha puesto.
  function usarRemoto(texto) {
    let j;
    try { j = JSON.parse(texto); } catch (e) { return false; }
    const valido = j && typeof j.actualizado === 'string' && typeof j.hasta === 'string' &&
      j.festivosComunes && Object.keys(j.festivosComunes).length &&
      Array.isArray(j.aperturasJunta) && j.aperturasJunta.length &&
      j.fiestasLocales && j.permutas;
    if (!valido || j.actualizado < ACTUALIZADO) return false;
    rellenar(FESTIVOS_COMUNES, j.festivosComunes);
    rellenar(NOMBRES_LOCALES_CAPITAL, j.nombresLocalesCapital || {});
    APERTURAS_JUNTA.splice(0, APERTURAS_JUNTA.length, ...j.aperturasJunta);
    ES_APERTURA_JUNTA.clear();
    j.aperturasJunta.forEach((d) => ES_APERTURA_JUNTA.add(d));
    rellenar(FIESTAS_LOCALES, j.fiestasLocales);
    rellenar(PERMUTAS, j.permutas);
    HASTA = j.hasta;
    return true;
  }

  // Una sola petición por página aunque lo pidan dos scripts.
  let cargando = null;
  function cargarRemoto() {
    if (!cargando) {
      cargando = leerConfig('calendario_comercial')
        .then((t) => (t ? usarRemoto(t) : false));
    }
    return cargando;
  }

  raiz.SeviComercio = {
    FESTIVOS_COMUNES, APERTURAS_JUNTA, MUNICIPIOS, FIESTAS_LOCALES, PERMUTAS, NOMBRES_LOCALES_CAPITAL,
    get HASTA() { return HASTA; }, ACTUALIZADO, usarRemoto, cargarRemoto, leerConfig,
    CAPITAL, diaComercial, avisoComercio, respuesta, respuestaProvincia, nombreDia, nombreDeLugar,
    hoyEnSevilla, fiestasLocalesConocidas,
  };
})(typeof window !== 'undefined' ? window : globalThis);
