// Lo que cambia solo en la portada: el tiempo de ahora, los días que faltan
// para lo de temporada y lo que empieza hoy y mañana.
//
// Nada de esto hace falta para usar la página: sin script se ve la ciudad, los
// botones y las fechas, que van escritas en el HTML.
(function (raiz) {
  'use strict';

  var ZONA = 'Europe/Madrid';
  var AGENDA = 'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/eventos-sevilla.json';
  var TIEMPO = 'https://api.open-meteo.com/v1/forecast?latitude=37.3891&longitude=-5.9845&current=temperature_2m,weather_code&timezone=Europe%2FMadrid';

  var CIELOS = {
    0: 'despejado', 1: 'casi despejado', 2: 'con nubes y claros', 3: 'nublado',
    45: 'con niebla', 48: 'con niebla',
  };

  function hora(ms) {
    return new Date(ms).toLocaleTimeString('es-ES',
      { timeZone: ZONA, hour: 'numeric', minute: '2-digit' });
  }

  // «2026-12-22», en Sevilla.
  function dia(ms) {
    return new Date(ms).toLocaleDateString('en-CA', { timeZone: ZONA });
  }

  function diasHasta(iso, ms) {
    return Math.round((Date.parse(iso) - Date.parse(dia(ms))) / 86400000);
  }

  function cuanto(n) {
    if (n <= 0) return 'Hoy';
    if (n === 1) return 'Mañana';
    return 'En ' + n + ' días';
  }

  function comoEsta(codigo) {
    if (CIELOS[codigo]) return CIELOS[codigo];
    if (codigo >= 95) return 'con tormenta';
    return codigo >= 71 && codigo <= 77 || codigo === 85 || codigo === 86
      ? 'nevando' : 'lloviendo';
  }

  // «9 grados y despejado.»
  function textoTiempo(actual) {
    if (!actual || typeof actual.temperature_2m !== 'number') return '';
    var t = Math.round(actual.temperature_2m);
    return (t === 0 ? 0 : t) + (Math.abs(t) === 1 ? ' grado y ' : ' grados y ') +
      comoEsta(actual.weather_code) + '.';
  }

  // Lo siguiente que hará el sol. Pasada la puesta, la salida de mañana.
  function textoSol(ms, cielo) {
    // El día es el de Sevilla: a las 0:30 ya es hoy, aunque en UTC no.
    var mediodia = Date.parse(dia(ms) + 'T12:00:00Z');
    var s = cielo.salidaYPuesta(mediodia);
    if (ms < s.salida) return 'Amanece a las ' + hora(s.salida) + '.';
    if (ms < s.puesta) return 'El sol se pone a las ' + hora(s.puesta) + '.';
    return 'Mañana amanece a las ' + hora(cielo.salidaYPuesta(mediodia + 86400000).salida) + '.';
  }

  // Alguna fuente manda «quiero ser&#8230;».
  function limpio(texto) {
    return String(texto).replace(/&#(\d+);/g, function (_, n) { return String.fromCodePoint(+n); })
      .replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  }

  // Lo que EMPIEZA hoy o mañana y aún no ha empezado, por hora. Fuera lo que
  // lleva semanas abierto (saldría siempre lo mismo) y lo que no trae hora:
  // varias fuentes ponen medianoche cuando no la saben.
  function proximos(eventos, ms, cuantos) {
    // Mañana, por el calendario: el domingo de octubre tiene 25 horas y a las
    // 0:30 sumar 24 daba otra vez hoy.
    var hoy = dia(ms), vistos = {};
    var manana = new Date(Date.parse(hoy) + 86400000).toISOString().slice(0, 10);
    return (eventos || []).filter(function (e) {
      var t = Date.parse(e && e.inicio);
      if (!e || !e.nombre || !(t > ms)) return false;
      var d = dia(t);
      return (d === hoy || d === manana) && hora(t) !== '0:00';
    }).sort(function (a, b) {
      return Date.parse(a.inicio) - Date.parse(b.inicio);
    }).filter(function (e) {
      var k = e.nombre.toLowerCase();
      if (vistos[k]) return false;
      return (vistos[k] = true);
    }).slice(0, cuantos).map(function (e) {
      var t = Date.parse(e.inicio);
      return { evento: e, cuando: dia(t) === hoy ? 'Hoy' : 'Mañana', hora: hora(t) };
    });
  }

  raiz.SeviPortada = {
    cuanto: cuanto, diasHasta: diasHasta, textoTiempo: textoTiempo,
    textoSol: textoSol, proximos: proximos, limpio: limpio,
  };
  if (typeof document === 'undefined') return;

  var ahora = raiz.SeviCielo ? raiz.SeviCielo.instante() : Date.now();
  var por = function (id) { return document.getElementById(id); };

  if (raiz.SeviCielo) {
    por('cielo-sol').textContent = textoSol(ahora, raiz.SeviCielo);
    var l = raiz.SeviCielo.luna(ahora);
    // La sombra tapa la luna por el lado que toca: si crece, por la izquierda.
    por('luna-sombra').setAttribute('cx', String((l.crece ? -1 : 1) * l.luz * 34));
  }

  document.querySelectorAll('.fecha[data-dia]').forEach(function (a) {
    var n = a.querySelector('.fecha-falta');
    if (n) n.textContent = cuanto(diasHasta(a.getAttribute('data-dia'), ahora));
  });

  fetch(TIEMPO).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var texto = textoTiempo(d && d.current);
      if (!texto) return;
      por('cielo-tiempo').textContent = texto + ' ';
      var c = d.current.weather_code;
      if (c >= 3) document.documentElement.setAttribute('data-nubes', c > 48 ? 'lluvia' : 'si');
    }).catch(function () { /* se queda la línea del sol */ });

  fetch(AGENDA).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var lista = proximos(d && d.events, ahora, 4);
      if (!lista.length) return;
      var ul = por('proximos');
      lista.forEach(function (p) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = '/eventos/?e=' + encodeURIComponent(raiz.SeviClave.claveEvento(p.evento));
        [['falta', p.cuando + ' ' + p.hora], ['que', limpio(p.evento.nombre)], ['donde', limpio(p.evento.lugar || '')]]
          .forEach(function (x) {
            var s = document.createElement('span');
            s.className = 'fecha-' + x[0];
            s.textContent = x[1];
            a.appendChild(s);
          });
        a.className = 'fecha';
        li.appendChild(a);
        ul.appendChild(li);
      });
      por('agenda-hoy').hidden = false;
    }).catch(function () { /* sin agenda, el enlace a Eventos sigue en el menú */ });
})(typeof window !== 'undefined' ? window : globalThis);
