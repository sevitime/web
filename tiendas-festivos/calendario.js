// ¿Abren las tiendas en Sevilla capital? (6-dic-2026). Los mismos datos y
// las mismas frases que lib/data/calendario_comercial.dart en la app; el
// test tool/tiendas_festivos.test.mjs comprueba que los días coinciden con
// los de la app y que la lista escrita en index.html está al día.
//
// De dónde sale cada fecha está en la cabecera del fichero de la app. Solo
// la capital: los pueblos tienen sus festivos locales y sus permutas. Las
// zonas turísticas no van: no se ha podido confirmar que siga la
// declaración del Casco Antiguo y Triana.
(function (raiz) {
  'use strict';

  const HASTA = '2027-12-31';

  const FESTIVOS = {
    '2026-01-01': 'Año Nuevo',
    '2026-01-06': 'Reyes',
    '2026-02-28': 'Día de Andalucía',
    '2026-04-02': 'Jueves Santo',
    '2026-04-03': 'Viernes Santo',
    '2026-04-22': 'Miércoles de Feria',
    '2026-05-01': 'Fiesta del Trabajo',
    '2026-06-04': 'Corpus Christi',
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
    '2027-04-14': 'Miércoles de Feria',
    '2027-05-01': 'Fiesta del Trabajo',
    '2027-05-27': 'Corpus Christi',
    '2027-08-16': 'La Asunción',
    '2027-10-12': 'Fiesta Nacional',
    '2027-11-01': 'Todos los Santos',
    '2027-12-06': 'Día de la Constitución',
    '2027-12-08': 'La Inmaculada',
    '2027-12-25': 'Navidad',
  };

  const APERTURAS = [
    // 2026, con el 26 de julio cambiado por el 8 de diciembre.
    '2026-01-04', '2026-01-11', '2026-02-28', '2026-04-02', '2026-05-03',
    '2026-07-05', '2026-08-02', '2026-08-15', '2026-10-12', '2026-11-02',
    '2026-11-29', '2026-12-07', '2026-12-08', '2026-12-13', '2026-12-20',
    '2026-12-27',
    // 2027, el de la Junta sin permutas todavía.
    '2027-01-03', '2027-01-10', '2027-03-01', '2027-03-25', '2027-05-02',
    '2027-07-04', '2027-08-01', '2027-08-08', '2027-08-16', '2027-11-01',
    '2027-11-28', '2027-12-06', '2027-12-08', '2027-12-12', '2027-12-19',
    '2027-12-26',
  ];
  const ES_APERTURA = new Set(APERTURAS);

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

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

  // {fecha, festivo, apertura} o null si es un día normal o fuera del calendario.
  function diaComercial(fecha) {
    if (fecha < '2026-01-01' || fecha > HASTA) return null;
    const festivo = FESTIVOS[fecha] || null;
    const apertura = ES_APERTURA.has(fecha);
    if (!festivo && !apertura) return null;
    return { fecha, festivo, apertura };
  }

  // Igual que `_describir` en la app.
  function describir(d, cuando, siguienteCuando) {
    const que = d.festivo ? 'Festivo: ' + d.festivo + '.' : 'Domingo de apertura.';
    let titulo; let texto;
    if (d.apertura) {
      titulo = cuando + ' abren las tiendas';
      texto = que + ' En Sevilla capital pueden abrir los centros comerciales y las tiendas grandes.';
    } else {
      titulo = cuando + ' es festivo';
      texto = que + ' En Sevilla capital cierran los centros comerciales y las tiendas grandes; las pequeñas pueden abrir.';
    }
    const despues = diaComercial(sumarDias(d.fecha, 1));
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
    return 'El ' + ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getUTCDay()] + ' ' + d.getUTCDate();
  }

  // Lo mismo que `avisoComercio` en la app: lo de hoy y, si hoy es normal,
  // lo de mañana. null si ninguno de los dos es especial.
  function avisoComercio(ahora) {
    const hoy = hoyEnSevilla(ahora);
    const deHoy = diaComercial(hoy);
    if (deHoy) return describir(deHoy, 'Hoy', 'Mañana');
    const manana = sumarDias(hoy, 1);
    const deManana = diaComercial(manana);
    if (deManana) return describir(deManana, 'Mañana', elDia(sumarDias(manana, 1)));
    return null;
  }

  function proximaApertura(desde) {
    return APERTURAS.find((f) => f > desde) || null;
  }

  // La respuesta de la página, que la tiene que dar siempre: lo de la app y,
  // si hoy y mañana son normales, qué pasa hoy y cuándo es la próxima.
  function respuesta(ahora) {
    const hoy = hoyEnSevilla(ahora);
    if (hoy > HASTA) {
      return { titulo: 'Aún no tenemos el calendario de este año', texto: 'Consúltalo en el BOJA o en el Ayuntamiento.' };
    }
    const aviso = avisoComercio(ahora);
    if (aviso) return aviso;
    const proxima = proximaApertura(hoy);
    const cola = proxima ? ' El próximo domingo o festivo de apertura es el ' + nombreDia(proxima) + '.' : '';
    if (diaSemana(hoy) === 0) {
      return {
        titulo: 'Hoy no es domingo de apertura',
        texto: 'En Sevilla capital cierran los centros comerciales y las tiendas grandes; las pequeñas pueden abrir.' + cola,
      };
    }
    return { titulo: 'Hoy las tiendas abren con normalidad', texto: 'Es un día laborable en Sevilla capital.' + cola };
  }

  raiz.SeviComercio = {
    FESTIVOS, APERTURAS, HASTA, diaComercial, avisoComercio, respuesta, nombreDia, hoyEnSevilla,
  };
})(typeof window !== 'undefined' ? window : globalThis);
