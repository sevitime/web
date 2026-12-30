// Seguir una ruta parada a parada en /rutas/ (30-dic-2026). La gemela de
// `PaseoScreen` en la app: una parada cada vez, a cuánto queda, qué mirar, su
// sello, y Google Maps solo para ir de una a la siguiente.
//
// La ubicación se pide al pulsar «Empezar el paseo», no sale del navegador y
// se deja de mirar al salir. Un navegador no la sigue con la pantalla apagada
// ni desde Google Maps: al volver se mira otra vez. Sin ella, las paradas se
// pasan a mano.
(function () {
  'use strict';

  const L = window.sevitimePaseoLogica;
  const { textoKm } = window.sevitimeRutasKm;
  const CLAVE = 'sevitime_paseo';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }
  function boton(clase, texto, alPulsar) {
    const b = el('button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }

  // `pagina` es lo que pone rutas.js: caja, usuario(), misSellos(), sb(),
  // entrar(), enfocar(i), ponerYo(yo), alSalir().
  function empezar(ruta, pagina) {
    const caja = pagina.caja;
    const sellos = window.sevitimeSellosRuta.sellosDeParadas(ruta.paradas);
    const llegadas = new Set();
    let i = leer();
    let yo = null;
    let sinUbicacion = false;
    let terminado = false;
    let vigia = null;

    function leer() {
      try { return L.retomarPaseo(localStorage.getItem(CLAVE), ruta, Date.now()); } catch (e) { return 0; }
    }
    function apuntar() {
      try {
        if (terminado) localStorage.removeItem(CLAVE);
        else localStorage.setItem(CLAVE, L.guardarPaseo(ruta.id, i, Date.now()));
      } catch (e) { /* sin almacenamiento: no se retoma, y ya está */ }
    }

    // --- Ubicación ---
    function mirar() {
      parar();
      if (!navigator.geolocation) { sinUbicacion = true; pintarEstado(); return; }
      vigia = navigator.geolocation.watchPosition(function (pos) {
        const c = pos.coords;
        sinUbicacion = false;
        yo = {
          lat: c.latitude, lon: c.longitude, error: c.accuracy,
          kmh: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : 0,
        };
        pagina.ponerYo(yo);
        comprobar();
      }, function (e) {
        // 1 = no ha dado permiso. Lo demás (un túnel) se arregla solo.
        if (e.code === 1) { sinUbicacion = true; pintarEstado(); }
      }, { enableHighAccuracy: true, maximumAge: 5000 });
    }
    function parar() {
      if (vigia != null) navigator.geolocation.clearWatch(vigia);
      vigia = null;
    }
    function alVolver() {
      if (document.visibilityState === 'visible' && !terminado) mirar();
    }
    document.addEventListener('visibilitychange', alVolver);

    function comprobar() {
      if (terminado) return;
      if (yo && !llegadas.has(i) && L.haLlegado(ruta.paradas[i], yo)) {
        llegadas.add(i);
        if (navigator.vibrate) navigator.vibrate(40);
      }
      pintarEstado();
    }

    function ir(n) {
      i = n;
      apuntar();
      pintar();
      comprobar();
      titulo.focus({ preventScroll: true });
    }
    function terminar() {
      terminado = true;
      apuntar();
      parar();
      pagina.ponerYo(null);
      pintarFinal();
    }
    function salir() {
      parar();
      document.removeEventListener('visibilitychange', alVolver);
      caja.textContent = '';
      pagina.alSalir();
    }

    // --- Pintar ---
    let titulo, donde, selloCaja, pie;

    function cabecera(hechas) {
      const c = el('div', 'paseo-cab');
      const x = boton('paseo-salir', '✕', salir);
      x.setAttribute('aria-label', 'Salir del paseo');
      c.append(x, el('span', 'paseo-ruta', ruta.nombre));
      const b = el('div', 'paseo-barra');
      const r = el('span');
      r.style.width = Math.round(hechas / ruta.paradas.length * 100) + '%';
      b.appendChild(r);
      caja.append(c, b);
    }

    function pintar() {
      const p = ruta.paradas[i];
      caja.textContent = '';
      cabecera(i);
      const cuerpo = el('div', 'paseo-cuerpo');
      cuerpo.appendChild(el('p', 'paseo-cual', 'Parada ' + (i + 1) + ' de ' + ruta.paradas.length));
      titulo = el('h2', 'paseo-titulo', p.nombre);
      titulo.tabIndex = -1;
      donde = el('p', 'paseo-donde');
      donde.setAttribute('role', 'status');
      selloCaja = el('div', 'paseo-sello');
      cuerpo.append(titulo, donde);
      if (p.nota) cuerpo.appendChild(el('p', 'paseo-nota', p.nota));
      cuerpo.appendChild(selloCaja);
      if (p.foto_url && /^https:/.test(p.foto_url)) {
        const f = el('img', 'paseo-foto');
        f.src = p.foto_url;
        f.alt = p.nombre;
        f.loading = 'lazy';
        cuerpo.appendChild(f);
      }
      if (p.place_key) {
        const a = el('a', 'paseo-ficha', 'Ver la ficha del sitio');
        a.href = '/lugar/?k=' + encodeURIComponent(p.place_key);
        a.target = '_blank';
        a.rel = 'noopener';
        cuerpo.appendChild(a);
      }
      pie = el('div', 'paseo-pie');
      caja.append(cuerpo, pie);
      pintarEstado();
      pagina.enfocar(i);
    }

    // Lo que cambia andando: la distancia, el sello y qué botón manda. No se
    // rehace lo demás, que se está leyendo.
    let firma = '';
    function pintarEstado() {
      if (terminado || !donde) return;
      const p = ruta.paradas[i];
      const llegado = llegadas.has(i);
      const cerca = yo && yo.error <= L.ERROR_MAXIMO_GPS * 5;
      const frase = llegado ? '✓ Has llegado'
        : cerca ? 'A ' + textoKm(L.metrosAParada(p, yo) / 1000) + ' en línea recta'
          : sinUbicacion ? 'Sin tu ubicación no se ve cuánto queda. Puedes darla en los ajustes del navegador.'
            : '';
      if (donde.textContent !== frase) donde.textContent = frase;
      donde.classList.toggle('tenue', !llegado && !cerca);

      const s = sellos[i];
      const hecho = !!(s && pagina.misSellos()[s.id]);
      const sellable = !!s && !hecho && L.puedeSellar(p, yo, s);
      const nueva = [i, llegado, hecho, sellable, !!pagina.usuario()].join();
      if (nueva === firma && pie.childElementCount) return;
      firma = nueva;

      selloCaja.textContent = '';
      if (s && hecho) selloCaja.appendChild(el('p', 'parada-sello hecho', 'Sello del Pasaporte: ya lo tienes'));
      else if (s && sellable) {
        const conCuenta = !!pagina.usuario();
        const b = boton('paseo-sellar', conCuenta
          ? 'Sellar en el Pasaporte: ' + s.label
          : 'Entrar para sellar: ' + s.label, function () {
          if (!conCuenta) { apuntar(); pagina.entrar(); return; }
          sellar(s, b);
        });
        selloCaja.appendChild(b);
      } else if (s) selloCaja.appendChild(el('p', 'parada-sello', 'Sello del Pasaporte: ' + s.label));

      const ultima = i === ruta.paradas.length - 1;
      const textoSeguir = ultima ? 'Terminar el paseo' : 'Siguiente parada';
      const seguir = function () { if (ultima) terminar(); else ir(i + 1); };
      const llegar = function (clase) {
        const a = el('a', clase, 'Cómo llegar');
        a.href = L.urlLlegar(p);
        a.target = '_blank';
        a.rel = 'noopener';
        a.addEventListener('click', apuntar);
        return a;
      };
      pie.textContent = '';
      pie.appendChild(llegado ? boton('paseo-principal', textoSeguir, seguir) : llegar('paseo-principal'));
      const fila = el('div', 'paseo-fila');
      if (i > 0) fila.appendChild(boton('paseo-otra tenue', 'Anterior', function () { ir(i - 1); }));
      fila.appendChild(llegado ? llegar('paseo-otra') : boton('paseo-otra', textoSeguir, seguir));
      pie.appendChild(fila);
    }

    function sellar(s, b) {
      b.disabled = true;
      const mal = function () {
        b.disabled = false;
        b.textContent = 'No se ha podido guardar. Prueba otra vez';
      };
      if (!pagina.sb()) { mal(); return; }
      pagina.sb().from('passport_stamps')
        .upsert({ user_id: pagina.usuario().id, stamp_id: s.id }, { onConflict: 'user_id,stamp_id' })
        .then(function (r) {
          if (r.error) { mal(); return; }
          pagina.misSellos()[s.id] = new Date().toISOString();
          pintarEstado();
        }, mal);
    }

    function pintarFinal() {
      caja.textContent = '';
      cabecera(ruta.paradas.length);
      const c = el('div', 'paseo-cuerpo paseo-final');
      titulo = el('h2', 'paseo-titulo', '🏁 Paseo terminado');
      titulo.tabIndex = -1;
      c.append(titulo, el('p', null, '¿Qué te ha parecido? Tu nota ayuda a quien la haga después.'));
      if (pagina.usuario()) c.appendChild(estrellas());
      else c.appendChild(boton('paseo-sellar', 'Entrar para valorarla', pagina.entrar));
      pie = el('div', 'paseo-pie');
      pie.appendChild(boton('paseo-principal', 'Volver a la ruta', salir));
      caja.append(c, pie);
      titulo.focus({ preventScroll: true });
    }

    // Las mismas estrellas que en la app: `user_votes`, con `ruta:<id>`.
    function estrellas() {
      const clave = 'ruta:' + ruta.id;
      const g = el('div', 'paseo-estrellas');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', 'Tu valoración');
      const aviso = el('p', 'paseo-aviso');
      aviso.setAttribute('role', 'status');
      let voto = 0;
      let tocado = false;
      const bs = [1, 2, 3, 4, 5].map(function (n) {
        const b = boton('', '☆', function () { votar(n === voto ? 0 : n); });
        b.setAttribute('aria-label', n + (n === 1 ? ' estrella' : ' estrellas'));
        g.appendChild(b);
        return b;
      });
      function ver() {
        bs.forEach(function (b, k) {
          b.textContent = k < voto ? '★' : '☆';
          b.setAttribute('aria-pressed', k + 1 === voto ? 'true' : 'false');
        });
      }
      const tabla = function () { return pagina.sb().from('user_votes'); };
      const uid = pagina.usuario().id;
      function votar(n) {
        const antes = voto;
        tocado = true;
        voto = n;
        ver();
        bs.forEach(function (b) { b.disabled = true; });
        const fin = function (mal) {
          bs.forEach(function (b) { b.disabled = false; });
          if (mal) { voto = antes; ver(); }
          aviso.textContent = mal ? 'No se ha podido guardar. Prueba otra vez.' : n ? 'Guardada. ¡Gracias!' : '';
        };
        (n === 0
          ? tabla().delete().eq('user_id', uid).eq('place_key', clave)
          : tabla().upsert({
            user_id: uid, place_name: clave, place_key: clave, rating: n,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'user_id,place_key' })
        ).then(function (r) { fin(r.error); }, function () { fin(true); });
      }
      tabla().select('rating').eq('user_id', uid).eq('place_key', clave).limit(1)
        .then(function (r) {
          if (!tocado && r.data && r.data[0]) { voto = r.data[0].rating; ver(); }
        }, function () {});
      const c = el('div');
      c.append(g, aviso);
      return c;
    }

    pintar();
    mirar();
    titulo.focus({ preventScroll: true });

    return {
      // Ha cambiado la sesión o han llegado sus sellos.
      refrescar: function () { if (terminado) pintarFinal(); else pintarEstado(); },
    };
  }

  window.SeviPaseo = { empezar };
})();
