// Gratis en Sevilla (16-dic-2026): qué se visita gratis cada día. La misma
// lógica y los mismos datos que la app: lib/data/gratis_sevilla.dart. Los
// datos van en gratis.json, idéntico al JSON de ese fichero
// (tool/gratis.test.mjs lo comprueba).
//
// Los festivos salen de /tiendas-festivos/calendario.js (SeviComercio), que
// tiene que cargarse antes. En festivo no se anuncia ninguna franja: la guía
// casi nunca dice qué pasa esos días.
(function (raiz) {
  'use strict';

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  const minutos = (hhmm) => { const p = hhmm.split(':'); return +p[0] * 60 + +p[1]; };
  const utc = (fecha) => new Date(fecha + 'T12:00:00Z');
  const sumarDias = (fecha, n) => {
    const d = utc(fecha);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  // 1 lunes … 7 domingo, como DateTime.weekday en Dart.
  const diaIso = (fecha) => utc(fecha).getUTCDay() || 7;

  // El último domingo de un mes (1-12), como «AAAA-MM-DD».
  function ultimoDomingo(anio, mes) {
    const ultimo = new Date(Date.UTC(anio, mes, 0, 12));
    ultimo.setUTCDate(ultimo.getUTCDate() - ultimo.getUTCDay());
    return ultimo.toISOString().slice(0, 10);
  }

  // Horario de verano de España: del último domingo de marzo al sábado antes
  // del último domingo de octubre.
  function esHorarioDeVerano(fecha) {
    const anio = +fecha.slice(0, 4);
    return fecha >= ultimoDomingo(anio, 3) && fecha < ultimoDomingo(anio, 10);
  }

  function festivo(fecha) {
    const d = raiz.SeviComercio.diaComercial(fecha);
    return (d && d.festivo) || null;
  }

  function horas(f) { return f.horaTexto || 'de ' + f.desde + ' a ' + f.hasta; }

  // Las visitas gratuitas de un día, por la hora a la que empiezan.
  function franjasDe(fecha, datos) {
    if (fecha > raiz.SeviComercio.HASTA || festivo(fecha)) return [];
    const dia = diaIso(fecha);
    const mes = +fecha.slice(5, 7);
    const verano = esHorarioDeVerano(fecha);
    const vispera = !!festivo(sumarDias(fecha, 1));
    return datos.franjas.filter((f) =>
      f.dias.includes(dia) &&
      !(f.sinMeses || []).includes(mes) &&
      (!f.temporada || (f.temporada === 'verano') === verano) &&
      !(f.sinVisperas && vispera))
      .sort((a, b) => minutos(a.desde) - minutos(b.desde) || a.nombre.localeCompare(b.nombre));
  }

  // Las de hoy que aún no han acabado o, si no queda ninguna, las de mañana.
  function delDia(ahora, datos) {
    const hoy = raiz.SeviComercio.hoyEnSevilla(ahora);
    const hhmm = ahora.toLocaleTimeString('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false });
    const m = minutos(hhmm);
    const quedan = franjasDe(hoy, datos).filter((f) =>
      // La visita a una hora fija sigue siendo de hoy en el minuto en que
      // empieza; la que va de una hora a otra acaba en `hasta`.
      minutos(f.hasta) > m || (f.horaTexto && minutos(f.hasta) === m));
    if (quedan.length) return { fecha: hoy, esHoy: true, minuto: m, franjas: quedan };
    const manana = sumarDias(hoy, 1);
    return { fecha: manana, esHoy: false, minuto: m, franjas: franjasDe(manana, datos) };
  }

  function enCurso(f, minuto) {
    // «A las 16:00 y a las 17:00» son dos visitas, no una puerta abierta una
    // hora. Igual que en la app (`gratis_sevilla.dart`).
    if (f.horaTexto) return minuto === minutos(f.desde) || minuto === minutos(f.hasta);
    return minutos(f.desde) <= minuto && minuto < minutos(f.hasta);
  }

  // «miércoles 16 de diciembre»
  function nombreDia(fecha) {
    const d = utc(fecha);
    return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()];
  }

  // Los de Supabase si son una guía válida y su `verificado` no es más
  // viejo que el de los de aquí; si no, los de aquí.
  function elegirDatos(locales, texto) {
    let r = null;
    try { r = texto ? JSON.parse(texto) : null; } catch (e) { r = null; }
    const valido = r && typeof r.verificado === 'string' &&
      Array.isArray(r.franjas) && r.franjas.length;
    return valido && r.verificado >= locales.verificado ? r : locales;
  }

  raiz.SeviGratis = { elegirDatos, franjasDe, delDia, enCurso, horas, nombreDia, festivo, esHorarioDeVerano, diaIso, DIAS };

  // En la página: el recuadro de hoy.
  if (typeof document === 'undefined') return;
  const caja = document.getElementById('gr-hoy');
  if (!caja) return;

  const el = (etiqueta, clase, texto) => {
    const e = document.createElement(etiqueta);
    if (clase) e.className = clase;
    if (texto) e.textContent = texto;
    return e;
  };
  const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);

  const fila = document.querySelector('.gr-dia[data-dia="' + diaIso(raiz.SeviComercio.hoyEnSevilla(new Date())) + '"]');
  if (fila) fila.classList.add('gr-es-hoy');

  // La guía de Supabase (`app_config`, clave `gratis`, la misma que lee la
  // app) si es válida y no más vieja que la de aquí; si no, gratis.json. Se
  // espera también al calendario de Supabase: decide qué días son festivo.
  const comercio = raiz.SeviComercio;
  Promise.all([
    fetch('/gratis-hoy/gratis.json').then((r) => r.json()),
    comercio.leerConfig('gratis'),
    comercio.cargarRemoto(),
  ])
    .then(([locales, remoto]) => elegirDatos(locales, remoto))
    .then((datos) => {
      const g = delDia(new Date(), datos);
      document.getElementById('gr-titulo').textContent =
        (g.esHoy ? 'Hoy, ' : 'Mañana, ') + nombreDia(g.fecha);
      const lista = document.getElementById('gr-lista');
      const texto = document.getElementById('gr-texto');
      if (!g.franjas.length) {
        const f = festivo(g.fecha);
        texto.textContent = f
          ? 'Es festivo (' + f + '): los horarios cambian y no anunciamos visitas a una hora fija. Antes de ir, míralo en su web.'
          : 'No hay visitas gratuitas a una hora fija, pero los de «Siempre gratis», más abajo, sí abren.';
        texto.hidden = false;
      }
      g.franjas.forEach((f) => {
        const li = el('li');
        const a = el('a', 'gr-nombre', f.nombre);
        a.href = f.web;
        a.rel = 'noopener';
        li.appendChild(a);
        const h = el('span', 'gr-horas', mayuscula(horas(f)));
        li.appendChild(h);
        if (g.esHoy && enCurso(f, g.minuto)) li.appendChild(el('span', 'gr-ahora', 'Ahora'));
        if (f.condicion) li.appendChild(el('span', 'gr-condicion', f.condicion));
        lista.appendChild(li);
      });
      caja.hidden = false;
    })
    .catch(() => { caja.hidden = true; /* sin datos, queda la lista de la semana */ });
})(typeof window !== 'undefined' ? window : globalThis);
