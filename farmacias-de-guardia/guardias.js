// Qué farmacias están de guardia ahora en la provincia de Sevilla (6-dic-2026;
// los pueblos, desde el 8-dic). Es la misma regla que lib/utils/guardias.dart
// y lib/models/farmacia_guardia.dart en la app, con los mismos casos de
// prueba (tool/guardias.test.mjs).
//
// `momentoGuardia` usa el horario de la capital y sirve para el subtítulo y
// para saber qué semanas pedir. Si una farmacia está abierta lo decide
// `abiertaEn`, con el horario de su pueblo (`abre` y `cierra`, en minutos):
// Lebrija abre de 9:00 a 21:00, y a las 21:30 allí ya es la de noche.
//
// En la capital, el Colegio reparte el día en tres franjas:
// - día, de 9:30 a 22:00, de lunes a sábado;
// - domingo, de 9:30 a 22:00;
// - noche, de 22:00 a 9:30 DEL DÍA SIGUIENTE: el lunes a las 3:00 vale la
//   del domingo, que es de la semana anterior.
//
// Todo va en hora de Sevilla, mire quien mire desde donde sea. Las fechas
// son textos «2026-12-07» y se cuentan por calendario, no sumando horas: con
// el cambio de hora un día tiene 23 o 25.
(function (raiz) {
  'use strict';

  const ABRE = 9 * 60 + 30;
  const CIERRA = 22 * 60;

  // La hora de la pared en Sevilla.
  function enSevilla(fecha) {
    const p = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(fecha).forEach((x) => { p[x.type] = x.value; });
    return {
      fecha: p.year + '-' + p.month + '-' + p.day,
      minutos: parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10),
    };
  }

  function sumarDias(fecha, n) {
    const d = new Date(fecha + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  // 1 = lunes … 7 = domingo.
  function diaSemana(fecha) {
    const d = new Date(fecha + 'T12:00:00Z').getUTCDay();
    return d === 0 ? 7 : d;
  }

  function lunesDe(fecha) {
    return sumarDias(fecha, 1 - diaSemana(fecha));
  }

  // {franja, fecha, semana, dia, hasta: {fecha, hora}}
  function momentoGuardia(ahora) {
    const s = enSevilla(ahora);
    let franja; let fecha; let hasta;
    if (s.minutos < ABRE) {
      franja = 'noche'; fecha = sumarDias(s.fecha, -1);
      hasta = { fecha: s.fecha, hora: '9:30' };
    } else if (s.minutos >= CIERRA) {
      franja = 'noche'; fecha = s.fecha;
      hasta = { fecha: sumarDias(s.fecha, 1), hora: '9:30' };
    } else {
      franja = diaSemana(s.fecha) === 7 ? 'domingo' : 'dia'; fecha = s.fecha;
      hasta = { fecha: s.fecha, hora: '22:00' };
    }
    return { franja, fecha, semana: lunesDe(fecha), dia: diaSemana(fecha), hasta, hoy: s.fecha };
  }

  // Las semanas que hay que pedir: la anterior, la de la guardia y la de hoy.
  function semanasAPedir(m) {
    return Array.from(new Set([sumarDias(m.semana, -7), m.semana, lunesDe(m.hoy)]));
  }

  const abreDe = (f) => (f.abre == null ? ABRE : f.abre);
  const cierraDe = (f) => (f.cierra == null ? CIERRA : f.cierra);

  // Si `f` está de guardia en `ahora`, con su propio horario.
  function abiertaEn(f, ahora) {
    const s = enSevilla(ahora);
    const tocaEl = (dia) => f.semana === lunesDe(dia) && (f.dias || []).indexOf(diaSemana(dia)) >= 0;
    if (f.franja === 'noche') {
      if (s.minutos >= cierraDe(f)) return tocaEl(s.fecha);
      if (s.minutos < abreDe(f)) return tocaEl(sumarDias(s.fecha, -1));
      return false;
    }
    if (s.minutos < abreDe(f) || s.minutos >= cierraDe(f)) return false;
    return tocaEl(s.fecha);
  }

  function deGuardiaEn(todas, ahora) {
    return todas.filter((f) => abiertaEn(f, ahora));
  }

  const hora = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');

  // «Hasta las 21:00» o «Hasta mañana a las 9:00», para `f`.
  function textoHastaDe(f, ahora) {
    const s = enSevilla(ahora);
    if (f.franja !== 'noche') return 'Hasta las ' + hora(cierraDe(f));
    return s.minutos >= cierraDe(f)
      ? 'Hasta mañana a las ' + hora(abreDe(f))
      : 'Hasta las ' + hora(abreDe(f));
  }

  // El subtítulo: qué guardia es. Hasta cuándo lo dice cada farmacia, que
  // cada pueblo tiene su hora.
  function textoFranja(m) {
    if (m.franja === 'noche') return 'Guardia de noche';
    if (m.franja === 'domingo') return 'Guardia de domingo';
    return 'Abiertas sin cerrar a mediodía';
  }

  // Los pueblos que tienen guardias, por orden alfabético sin tildes.
  function pueblosDeGuardia(todas) {
    const sin = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return Array.from(new Set(todas.map((f) => f.municipio || 'Sevilla')))
      .sort((a, b) => sin(a).localeCompare(sin(b)));
  }

  // «Sevilla capital» y no «Sevilla» a secas: el resto también es Sevilla.
  function nombreDePueblo(m) { return m === 'Sevilla' ? 'Sevilla capital' : m; }

  // «Luis Montoto, 85 - Frente Clínica Santa Isabel» → calle e indicaciones.
  const INDICACION = '(Frente|Junto|Esq|Entre|Entrada|Dentro|Pr[óo]xim|Paralela|Semi|Detr[áa]s|Cerca|Pasando)';
  const CORTE_TRAS_NUMERO = new RegExp('\\s*-\\s*|\\.\\s+|\\s*\\(|,\\s*(?=[A-ZÁÉÍÓÚ])|\\s+(?=' + INDICACION + ')');
  const CORTE_SIN_NUMERO = new RegExp('\\s+-\\s*|\\s*\\(|\\.?\\s+(?=' + INDICACION + ')');

  function calle(direccion) {
    const numero = /^.*?(\d+(\s?[A-Za-z]\b)?|S\/n)/i.exec(direccion);
    const desde = numero ? numero[0].length : 0;
    const resto = direccion.slice(desde);
    const corte = (numero ? CORTE_TRAS_NUMERO : CORTE_SIN_NUMERO).exec(resto);
    const fin = corte ? desde + corte.index : direccion.length;
    return direccion.slice(0, fin).trim().replace(/[.,]$/, '');
  }

  function indicaciones(direccion) {
    const c = calle(direccion);
    if (c.length >= direccion.length) return null;
    const resto = direccion.slice(c.length)
      .replace(/^[\s.\-,]+/, '')
      .replace(/^\((.*)\)$/, '$1')
      .trim();
    return resto || null;
  }

  function telefonoLegible(t) {
    if (!t || t.length !== 9) return t || null;
    return t.slice(0, 3) + ' ' + t.slice(3, 6) + ' ' + t.slice(6);
  }

  function metros(lat1, lon1, lat2, lon2) {
    const r = 6371000; const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad; const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * r * Math.asin(Math.sqrt(a));
  }

  // Por cercanía si se sabe dónde está quien mira (las que no tienen
  // ubicación, al final); si no, por zonas, como el PDF.
  function ordenar(lista, lat, lon) {
    const copia = lista.slice();
    if (lat == null || lon == null) {
      return copia.sort((a, b) =>
        (a.zona || '').localeCompare(b.zona || '') || (a.orden || 0) - (b.orden || 0));
    }
    const d = (f) => (f.lat != null && f.lon != null) ? metros(lat, lon, f.lat, f.lon) : Infinity;
    return copia.sort((a, b) => d(a) - d(b));
  }

  raiz.SeviGuardias = {
    momentoGuardia, semanasAPedir, abiertaEn, deGuardiaEn, textoFranja, textoHastaDe,
    pueblosDeGuardia, nombreDePueblo,
    calle, indicaciones, telefonoLegible, metros, ordenar,
  };
})(typeof window !== 'undefined' ? window : globalThis);
