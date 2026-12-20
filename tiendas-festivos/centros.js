// Los centros comerciales de /tiendas-festivos/ y a qué hora abren, según la
// web de cada uno (mirado el 20-dic-2026). El calendario de al lado dice qué
// días PUEDEN abrir; esto, quién ha dicho que abre y a qué hora.
//
// Los mismos datos que la app (lib/data/centros_comerciales.dart): el test
// comprueba que coinciden. Las dos leen además `app_config`, clave
// `centros_comerciales`, y manda si no es más vieja: con cambiar esa fila
// basta.
//
// Reglas para tocarlo:
// - Solo entra lo que el propio centro publica. Si no da la hora, `null`: se
//   enlaza su web en vez de suponerla.
// - Pasado `hasta`, el centro deja de salir: mejor nada que un horario viejo.
// - Faltan Torre Sevilla (no publica domingos), Sevilla Factory (su web se
//   contradice) y Los Alcores (la suya está sin actualizar desde enero).
// - La web de El Corte Inglés rechaza curl: se mira en el navegador, en
//   «Horarios detallados», pasando el ratón por cada día.
(function (raiz) {
  'use strict';

  const VERIFICADO = '2026-12-20';

  // `normal`: de lunes a sábado. `apertura`: domingos y festivos de apertura.
  // `dias`: días con horario propio. `ocio`: restaurantes y cine, también
  // cuando las tiendas cierran.
  const CENTROS = [
    {"nombre": "AireSur", "pueblo": "Castilleja de la Cuesta", "web": "https://ccairesur.com/tu-centro/?centro=horario", "normal": ["10:00", "22:00"], "apertura": null, "hasta": "2026-12-31"},
    {"nombre": "Almazara Plaza", "pueblo": "Utrera", "web": "https://almazaraplaza.com/#festivos", "normal": null, "apertura": null, "hasta": "2026-12-31"},
    {"nombre": "El Corte Inglés Nervión", "pueblo": "Sevilla", "web": "https://www.elcorteingles.es/centroscomerciales/es/eci/centros/centro-comercial-nervion", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "hasta": "2027-01-31", "dias": {"2026-12-24": ["09:30", "20:00"], "2026-12-31": ["09:30", "20:00"], "2027-01-05": ["10:00", "22:00"]}},
    {"nombre": "El Corte Inglés Plaza del Duque", "pueblo": "Sevilla", "web": "https://www.elcorteingles.es/centroscomerciales/es/eci/centros/centro-comercial-plaza-del-duque-de-la-victoria", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "hasta": "2027-01-31", "dias": {"2026-12-24": ["09:30", "20:00"], "2026-12-31": ["09:30", "20:00"], "2027-01-05": ["10:00", "22:00"]}},
    {"nombre": "El Corte Inglés Sevilla Este", "pueblo": "Sevilla", "web": "https://www.elcorteingles.es/centroscomerciales/es/eci/centros/centro-comercial-sevilla-este", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "hasta": "2027-01-31", "dias": {"2026-12-24": ["09:30", "20:00"], "2026-12-31": ["09:30", "20:00"], "2027-01-05": ["10:00", "22:00"]}},
    {"nombre": "IKEA", "pueblo": "Castilleja de la Cuesta", "web": "https://www.ikea.com/es/es/stores/sevilla/", "normal": ["10:00", "21:00"], "apertura": ["11:00", "20:00"], "hasta": "2027-12-31", "verano": {"desde": "2027-05-01", "hasta": "2027-09-30", "horas": ["10:00", "22:00"]}, "cerrado": ["2027-11-28", "2027-12-12", "2027-12-19", "2027-12-26"], "dias": {"2026-12-24": ["10:00", "15:00"], "2026-12-31": ["10:00", "15:00"], "2027-01-05": ["10:00", "18:00"], "2027-03-25": ["10:00", "21:00"], "2027-11-01": ["10:00", "21:00"], "2027-12-06": ["10:00", "21:00"], "2027-12-08": ["10:00", "21:00"]}},
    {"nombre": "Lagoh", "pueblo": "Sevilla", "web": "https://www.lagoh.es/horarios/", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "ocio": true, "hasta": "2027-01-31"},
    {"nombre": "Los Arcos", "pueblo": "Sevilla", "web": "https://cclosarcos.com/horarios-y-aperturas/", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "ocio": true, "hasta": "2027-01-31"},
    {"nombre": "Metromar", "pueblo": "Mairena del Aljarafe", "web": "https://ccmetromar.com/horarios/", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "ocio": true, "hasta": "2027-01-31"},
    {"nombre": "Nervión Plaza", "pueblo": "Sevilla", "web": "https://nervionplaza.com/horarios/", "normal": ["10:00", "22:00"], "apertura": ["10:00", "22:00"], "ocio": true, "hasta": "2027-01-31", "dias": {"2026-12-24": ["10:00", "18:00"], "2026-12-31": ["10:00", "18:00"]}}
  ];

  // Nochebuena, Nochevieja y la víspera de Reyes tienen horario aparte: a
  // quien no lo ha publicado no se le pone el de siempre.
  const VISPERAS = new Set(['12-24', '12-31', '01-05']);
  // Navidad y Año Nuevo: de los restaurantes tampoco se dice nada.
  const TODO_CERRADO = new Set(['12-25', '01-01']);

  function horasDe(c, fecha, tipo) {
    if (c.dias && c.dias[fecha]) return c.dias[fecha];
    if (VISPERAS.has(fecha.slice(5))) return null;
    if (tipo === 'abre') return c.apertura;
    if (c.verano && fecha >= c.verano.desde && fecha <= c.verano.hasta) {
      return c.verano.horas;
    }
    return c.normal;
  }

  // Los centros de ese día, primero los del pueblo elegido y el resto por
  // orden alfabético: {nombre, pueblo, web, abre, horas, ocio}.
  function centrosDelDia(fecha, pueblo) {
    const C = raiz.SeviComercio;
    const lista = CENTROS.filter((c) => fecha <= c.hasta).map((c) => {
      const { tipo } = C.estado(fecha, c.pueblo);
      // Día de apertura autorizada en el que el centro decide no abrir
      // (IKEA abre 8 de los 16 días de 2027): cerrado, no sale con horario.
      const cerrado = Array.isArray(c.cerrado) && c.cerrado.includes(fecha);
      const abre = !cerrado && tipo !== 'cierra';
      return {
        nombre: c.nombre, pueblo: c.pueblo, web: c.web, abre,
        horas: abre ? horasDe(c, fecha, tipo) : null,
        ocio: !abre && Boolean(c.ocio) && !TODO_CERRADO.has(fecha.slice(5)),
      };
    });
    const mio = (c) => (c.pueblo === pueblo ? 0 : 1);
    return lista.sort((a, b) => mio(a) - mio(b));
  }

  // «Abierto», «Abre a las 10:00» o «Ya ha cerrado», para hoy.
  function ahora(horas, hora) {
    if (hora < horas[0]) return 'Abre a las ' + horas[0];
    return hora < horas[1] ? 'Abierto ahora' : 'Ya ha cerrado';
  }

  // Pone los de [texto] si son válidos y no más viejos que los de aquí.
  // Devuelve si los ha puesto.
  function usarRemoto(texto) {
    let j;
    try { j = JSON.parse(texto); } catch (e) { return false; }
    const valido = j && typeof j.verificado === 'string' && Array.isArray(j.centros) &&
      j.centros.every((c) => c && c.nombre && typeof c.hasta === 'string' &&
        /^https:\/\//.test(c.web) && raiz.SeviComercio.MUNICIPIOS.includes(c.pueblo));
    if (!valido || j.verificado < VERIFICADO) return false;
    CENTROS.splice(0, CENTROS.length, ...j.centros);
    return true;
  }

  function cargarRemoto() {
    return raiz.SeviComercio.leerConfig('centros_comerciales')
      .then((t) => (t ? usarRemoto(t) : false));
  }

  raiz.SeviCentros = { CENTROS, VERIFICADO, centrosDelDia, ahora, usarRemoto, cargarRemoto };
})(typeof window !== 'undefined' ? window : globalThis);
