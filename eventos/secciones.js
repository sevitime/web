// Los eventos repartidos por cercanía en el tiempo: «Ahora y hoy», «Este
// finde», «Próximos días», «Este mes» y «Más adelante».
//
// Gemela de lib/utils/secciones_eventos.dart en la app (sevitime/): si cambia
// una, cambia la otra. Los casos de tool/secciones_eventos.test.mjs son los
// mismos que los de test/utils/secciones_eventos_test.dart.
//
// Todo va en la hora de Sevilla, no en la del visitante: quien mira desde
// Londres o México antes de venir tiene que ver las horas de aquí.
(function (raiz) {
  'use strict';

  const DIA = 86400000;
  const HORA = 3600000;
  const MINIMO_PARA_AGRUPAR = 3;
  // Distancia máxima de «Cerca de mí», la de la app.
  const KM_CERCA = 5;

  function km(a, b) {
    const p = Math.PI / 180;
    const x = 0.5 - Math.cos((b.lat - a.lat) * p) / 2 +
      Math.cos(a.lat * p) * Math.cos(b.lat * p) * (1 - Math.cos((b.lon - a.lon) * p)) / 2;
    return 12742 * Math.asin(Math.sqrt(x));
  }

  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric',
  });

  // La hora que marca el reloj de Sevilla en ese instante, guardada como si
  // fuera UTC. Así los días miden siempre 24 h y los dos del cambio de hora
  // no mueven nada. Se lee con `getUTC…`.
  function enSevilla(instante) {
    const p = {};
    for (const x of partes.formatToParts(new Date(instante))) p[x.type] = +x.value;
    return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second));
  }

  const medianoche = (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

  // Sin hora de fin, un evento dura hasta la medianoche de su día, pero al
  // menos tres horas: un concierto de las 23:00 no desaparece a las 00:00.
  function terminado(e, ahora) {
    if (e.fin) return new Date(e.fin).getTime() < new Date(ahora).getTime();
    const inicio = enSevilla(e.inicio);
    return Math.max(medianoche(inicio) + DIA, inicio.getTime() + 3 * HORA) <
      enSevilla(ahora).getTime();
  }

  // Como `Evento.enCursoA`: sin hora de fin, tres horas; sin hora ninguna, el
  // día entero.
  function enCurso(e, ahora) {
    const t = new Date(ahora).getTime();
    const desde = new Date(e.inicio).getTime();
    if (e.fin) return desde <= t && t < new Date(e.fin).getTime();
    const inicio = enSevilla(e.inicio);
    if (inicio.getTime() === medianoche(inicio)) {
      return medianoche(inicio) === medianoche(enSevilla(ahora));
    }
    return desde <= t && t < desde + 3 * HORA;
  }

  // Lo que acaba de madrugada acaba, para la gente, la noche de antes.
  function ultimoDia(e) {
    const inicio = enSevilla(e.inicio);
    if (!e.fin) return inicio;
    return new Date(Math.max(enSevilla(e.fin).getTime() - 5 * HORA, inicio.getTime()));
  }

  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  // La etiqueta de lo que ya está en marcha. Como `Evento.etiquetaTiempoA`: de
  // lo que dura semanas, lo que sirve es hasta cuándo hay tiempo.
  function etiquetaAhora(e, ahora) {
    if (!enCurso(e, ahora)) return '';
    const inicio = enSevilla(e.inicio);
    const ultimo = ultimoDia(e);
    if (medianoche(ultimo) > medianoche(inicio)) {
      const quedan = (medianoche(ultimo) - medianoche(enSevilla(ahora))) / DIA;
      if (quedan <= 0) return 'Último día';
      if (quedan === 1) return 'Hasta mañana';
      return 'Hasta el ' + ultimo.getUTCDate() + ' ' + MESES[ultimo.getUTCMonth()];
    }
    return !e.fin && inicio.getTime() === medianoche(inicio) ? 'Hoy' : 'En curso';
  }

  // Las salas con muchos eventos, juntas, en el sitio de su primer evento.
  function agrupar(eventos) {
    const porSala = new Map();
    for (const e of eventos) {
      const sala = e.lugar || '';
      if (!porSala.has(sala)) porSala.set(sala, []);
      porSala.get(sala).push(e);
    }
    const puestos = new Set();
    const r = [];
    for (const e of eventos) {
      const sala = e.lugar || '';
      // Sin lugar no hay sala que juntar.
      if (!sala || porSala.get(sala).length < MINIMO_PARA_AGRUPAR) r.push({ evento: e });
      else if (!puestos.has(sala)) {
        puestos.add(sala);
        r.push({ lugar: sala, eventos: porSala.get(sala) });
      }
    }
    return r;
  }

  // [{ clave, titulo, elementos: [{evento} | {lugar, eventos}], total }]
  function seccionar(eventos, opciones) {
    const { ahora, filtro = 'todo', categoria = null, ninos = false, cercaDe = null } = opciones;
    const reloj = enSevilla(ahora);
    const hoy = medianoche(reloj);
    const dia = (n, hora) => hoy + n * DIA + (hora || 0) * HORA;
    const manana = dia(1);

    // El finde: de lunes a jueves, del viernes a las 18:00 al domingo; de
    // viernes a domingo, de mañana al domingo (lo de hoy ya va en «hoy»).
    const semana = reloj.getUTCDay() || 7;
    const finFinde = dia(7 - semana + 1);
    const esFinde = semana >= 5;
    const inicioFinde = esFinde ? manana : dia(5 - semana, 18);
    const finSemana = dia(8);
    const finMes = dia(31);

    const grupos = { hoy: [], finde: [], proximos: [], mes: [], adelante: [] };
    const ordenados = [...eventos].sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
    for (const e of ordenados) {
      if (terminado(e, ahora)) continue;
      if (categoria && (e.categoria || 'Otros') !== categoria) continue;
      if (ninos && !raiz.SeviNinos.esParaNinos(e)) continue;
      if (cercaDe && (e.lat == null || e.lon == null || km(cercaDe, e) > KM_CERCA)) continue;
      const i = enSevilla(e.inicio).getTime();
      const clave = i < manana ? 'hoy'
        : i >= inicioFinde && i < finFinde ? 'finde'
          : i < finSemana ? 'proximos'
            : i < finMes ? 'mes' : 'adelante';
      grupos[clave].push(e);
    }

    // Lo que empieza hoy, por hora; detrás, lo que ya estaba abierto, primero
    // lo que antes se acaba. Igual que `_hoyPrimero` en la app.
    const abierto = (e) => enSevilla(e.inicio).getTime() < hoy;
    const acaba = (e) => new Date(e.fin || e.inicio);
    grupos.hoy = [
      ...grupos.hoy.filter((e) => !abierto(e)),
      ...grupos.hoy.filter(abierto).sort((a, b) => acaba(a) - acaba(b)),
    ];

    const titulos = {
      hoy: 'Ahora y hoy',
      finde: esFinde ? 'Lo que queda del finde' : 'Este finde',
      proximos: 'Próximos días',
      mes: 'Este mes',
      adelante: 'Más adelante',
    };
    const claves = {
      todo: ['hoy', 'finde', 'proximos', 'mes', 'adelante'],
      hoy: ['hoy'],
      finde: ['finde'],
      semana: ['hoy', 'finde', 'proximos'],
    }[filtro];

    return claves
      .filter((c) => c === 'hoy' || grupos[c].length)
      .map((c) => ({
        clave: c,
        titulo: titulos[c],
        elementos: c === 'mes' || c === 'adelante'
          ? agrupar(grupos[c]) : grupos[c].map((e) => ({ evento: e })),
        total: grupos[c].length,
      }));
  }

  raiz.SeviSecciones = { enSevilla, terminado, enCurso, ultimoDia, etiquetaAhora, seccionar };
})(typeof window !== 'undefined' ? window : globalThis);
