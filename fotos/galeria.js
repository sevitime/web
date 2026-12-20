// Fotos de la gente: la tira de la ficha, «Lo último de tu gente» y subir
// una foto. Las mismas funciones del servidor que la app
// (`docs/sql/fotos_de_sitios.sql` en el repo de la app): `fn_fotos_de_sitio`,
// `fn_foto`, `fn_comentar_foto`, `fn_subir_foto_sitio` y `fn_borrar_foto_sitio`.
//
// Lo que solo se pide por aquí:
//   * La foto se reduce en el navegador a 1280 px de lado mayor en WebP al
//     80 % (JPEG si el navegador no sabe codificar WebP), igual que en el
//     resto de la web y que en la app. También se sube una miniatura de
//     640 px en `_t.webp`/`_t.jpg`.
//   * Antes de la primera subida se pasa por los dos avisos únicos: las normas
//     (`normas/aceptar.js`, que lo exige el servidor) y el de fotos con otras
//     personas (`fotos/aceptacion.js`).
//   * Comentar y dar «me gusta» usa las frases hechas del servidor; no hay
//     texto libre.
(function () {
  'use strict';

  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const BUCKET = 'sugerencias-fotos';
  const MAX_LADO = 1280;
  // Miniatura para tiras, reseñas, álbumes y tarjetas (la original es de
  // 1280 px; estos huecos se ven a 96-360 px). Mismo nombre que en la app:
  // `ruta_t.jpg`, insertando `_t` antes de la extensión.
  const LADO_MINI = 640;
  const CALIDAD_MINI = 0.76;
  function rutaMiniatura(ruta) {
    return ruta.replace(/(\.[a-zA-Z0-9]+)$/, '_t$1');
  }
  function urlMiniatura(url) {
    if (typeof url !== 'string' || url.indexOf('/sugerencias-fotos/') === -1) return url;
    const i = url.indexOf('?');
    const base = i === -1 ? url : url.slice(0, i);
    const resto = i === -1 ? '' : url.slice(i);
    if (/_t\.[a-zA-Z0-9]+$/i.test(base)) return url;
    return base.replace(/(\.[a-zA-Z0-9]+)$/, '_t$1') + resto;
  }
  function ponerMiniatura(img, url) {
    img.src = urlMiniatura(url);
    img.addEventListener('error', function () {
      if (img.getAttribute('src') !== url) img.src = url;
    }, { once: true });
  }
  function tipoDe(blob) {
    return blob && blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  }
  function extensionDe(blob) {
    return tipoDe(blob) === 'image/webp' ? 'webp' : 'jpg';
  }
  async function codificar(archivo, lado, calidad, tipo) {
    let bitmap;
    try { bitmap = await createImageBitmap(archivo); } catch (_) { return null; }
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(bitmap.width * escala));
    lienzo.height = Math.max(1, Math.round(bitmap.height * escala));
    lienzo.getContext('2d').drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise(function (ok) {
      lienzo.toBlob(function (b) { ok(b || null); }, tipo, calidad);
    });
    if (blob && blob.type === tipo) return blob;
    if (tipo === 'image/webp') {
      return await new Promise(function (ok) {
        lienzo.toBlob(function (b) { ok(b || null); }, 'image/jpeg', calidad);
      });
    }
    return blob;
  }
  async function crearMiniatura(archivo, tipo) {
    return codificar(archivo, LADO_MINI, CALIDAD_MINI, tipo || 'image/webp');
  }
  const PRESET_COLOR = {
    giralda: '#00897B', catedral: '#5E7A8A', azahar: '#7CB342', ceramica: '#1E88E5',
    rebujito: '#C0A020', barco: '#00838F', flamenco: '#AD1457', abanico: '#6D4C9F',
    farol: '#E65100', sol: '#F9A825', madruga: '#37474F', cafe: '#6D4C41',
  };
  const PRESET_EMOJI = {
    giralda: '🏛️', catedral: '⛪', azahar: '🌸', ceramica: '🔷',
    rebujito: '🍷', barco: '⛵', flamenco: '🎵', abanico: '🎐',
    farol: '💡', sol: '☀️', madruga: '🌙', cafe: '☕',
  };

  const sb = () => window.SEVI && window.SEVI.sb;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function boton(texto, clase, alPulsar) {
    const b = el('button', clase || 'gf-btn', texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }

  function inicial(nombre) {
    return ((nombre || '').trim().charAt(0) || '?').toUpperCase();
  }

  // El avatar llega como URL aprobada o como `preset:…` (los doce de la app).
  function pintarAvatar(p, tamano) {
    const n = (tamano || 40) + 'px';
    const caja = el('span', 'gf-avatar');
    caja.style.width = n;
    caja.style.height = n;
    const guardado = p && p.avatar ? String(p.avatar) : '';
    if (guardado.indexOf('preset:') === 0) {
      const id = guardado.slice(7);
      caja.style.background = PRESET_COLOR[id] || '#00796B';
      caja.textContent = PRESET_EMOJI[id] || inicial(p && p.nombre);
    } else if (guardado) {
      const img = document.createElement('img');
      img.src = guardado;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      caja.appendChild(img);
    } else {
      caja.textContent = inicial(p && p.nombre);
    }
    return caja;
  }

  function enlacePerfil(nombre) {
    if (!nombre || nombre === 'Usuario de SeviTime') {
      return el('span', 'gf-quien', nombre || 'Usuario de SeviTime');
    }
    const a = el('a', 'gf-quien', nombre);
    a.href = '/perfil/?n=' + encodeURIComponent(nombre);
    return a;
  }

  function lugarEnlace(foto) {
    if (!foto.place_key) return el('span', null, foto.lugar || 'Un sitio');
    const a = el('a', null, foto.lugar || 'Ver el sitio');
    a.href = '/lugar/?k=' + encodeURIComponent(foto.place_key);
    return a;
  }

  function timeAgo(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    if (isNaN(d)) return '';
    const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (s < 60) return 'hace un momento';
    const m = Math.round(s / 60);
    if (m < 60) return 'hace ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 24) return 'hace ' + h + ' h';
    const dias = Math.round(h / 24);
    if (dias < 30) return 'hace ' + dias + (dias === 1 ? ' día' : ' días');
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function mensajeError(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido hacer. Inténtalo de nuevo.';
  }

  function entrar() {
    const cliente = sb();
    const ir = function () {
      cliente.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname + window.location.search,
        },
      });
    };
    if (cliente) ir();
    else if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(ir);
  }

  function haySesionGuardada() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('sb-') === 0 && k.indexOf('-auth-token') !== -1) return true;
      }
    } catch (_) { /* sin almacenamiento */ }
    return false;
  }

  // Espera al cliente si la página aún lo está descargando (auth.js lo pide
  // al ver una sesión guardada). Sin sesión devuelve null y no descarga nada.
  function esperarCliente() {
    return new Promise(function (resolve) {
      if (sb()) { resolve(sb()); return; }
      if (!window.SEVI || !window.SEVI.conSupabase || !haySesionGuardada()) {
        resolve(null);
        return;
      }
      let hecho = false;
      const fin = function () {
        if (hecho) return;
        hecho = true;
        resolve(sb() || null);
      };
      window.SEVI.conSupabase(fin);
      setTimeout(fin, 4000);
    });
  }

  async function rpcPublico(funcion, datos) {
    const cliente = await esperarCliente();
    if (cliente) {
      const { data, error } = await cliente.rpc(funcion, datos);
      if (error) throw error;
      return data;
    }
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + funcion, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(datos || {}),
    });
    if (!r.ok) {
      let mensaje = '';
      try { const j = await r.json(); mensaje = j.message || ''; } catch (_) { /* nada */ }
      const e = new Error(mensaje || ('HTTP ' + r.status));
      if (mensaje) e.code = 'P0001';
      throw e;
    }
    const texto = await r.text();
    return texto ? JSON.parse(texto) : null;
  }

  async function rpcSesion(funcion, datos) {
    const cliente = await esperarCliente();
    if (!cliente) throw new Error('sin sesión');
    const { data, error } = await cliente.rpc(funcion, datos);
    if (error) throw error;
    return data;
  }

  async function sesionActual() {
    const cliente = await esperarCliente();
    if (!cliente) return null;
    try {
      const r = await cliente.auth.getSession();
      return (r && r.data && r.data.session) ? r.data.session : null;
    } catch (_) {
      return null;
    }
  }

  // Las normas y el apodo, antes de comentar o subir. El servidor lo exige.
  async function asegurarNormasYApodo() {
    const cliente = await esperarCliente();
    if (!cliente) { entrar(); return null; }
    const s = await cliente.auth.getSession().catch(function () { return null; });
    if (!s || !s.data || !s.data.session) { entrar(); return null; }
    try {
      const { data } = await cliente.rpc('fn_mi_perfil');
      const fila = Array.isArray(data) ? data[0] : data;
      if (!fila || !fila.nombre_publico) {
        window.alert('Elige antes tu apodo en Tu perfil para poder seguir.');
        return null;
      }
    } catch (_) { /* que hable el servidor si no se puede comprobar */ }
    if (window.SeviNormas && !(await window.SeviNormas.asegurar())) return null;
    return cliente;
  }

  async function comentar(foto, frase, si) {
    const datos = { p_foto: foto.clave, p_si: si };
    if (frase) datos.p_frase = frase;
    return await rpcSesion('fn_comentar_foto', datos);
  }

  // --- Ver una foto ---------------------------------------------------------

  function lineaComentario(c) {
    const p = el('p', 'gf-comentario');
    p.appendChild(el('strong', null, c.mio ? 'Tú' : (c.nombre || 'Alguien') + '  '));
    p.appendChild(document.createTextNode(c.texto || ''));
    return p;
  }

  function burbuja() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4l4 4 4-4h4c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function corazon(encendido) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 ' +
      '4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 ' +
      '16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z');
    path.setAttribute('fill', encendido ? 'currentColor' : 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  // El diálogo de una foto. `opciones.alCambiar(fotoNueva)` se llama tras
  // cualquier cambio para que la lista o el perfil se refresquen solos.
  function mostrarFoto(inicial, opciones) {
    const extra = opciones || {};
    let foto = inicial;
    const dlg = el('dialog', 'gf-dialog');
    dlg.setAttribute('aria-label', 'Foto de ' + (foto.autor || 'alguien') + ' en ' + (foto.lugar || 'un sitio'));
    const cuerpo = el('div', 'gf-dialog-cuerpo');
    dlg.appendChild(cuerpo);
    let cerrado = false;
    function cerrar() {
      if (!dlg.open || cerrado) return;
      cerrado = true;
      dlg.close();
    }
    dlg.addEventListener('close', function () {
      cerrado = true;
      dlg.remove();
      if (extra.alCerrar) extra.alCerrar();
    });
    dlg.addEventListener('click', function (ev) {
      if (ev.target === dlg) cerrar();
    });

    function aviso(texto, mala) {
      const p = cuerpo.querySelector('.gf-aviso');
      if (!p) return;
      p.textContent = texto || '';
      p.classList.toggle('malo', Boolean(mala));
    }

    function pintar() {
      cuerpo.textContent = '';
      const cab = el('div', 'gf-detalle-cab');
      cab.appendChild(pintarAvatar({ avatar: foto.avatar, nombre: foto.autor }, 44));
      const quien = el('div', 'gf-detalle-quien');
      quien.appendChild(enlacePerfil(foto.autor));
      const donde = el('div', 'gf-lugar');
      donde.appendChild(lugarEnlace(foto));
      const tiempo = timeAgo(foto.creado);
      if (tiempo) donde.appendChild(document.createTextNode(' · ' + tiempo));
      quien.appendChild(donde);
      cab.appendChild(quien);
      const cerrarBtn = boton('Cerrar', 'gf-btn gf-btn-suave gf-btn-pequeno', cerrar);
      cerrarBtn.setAttribute('aria-label', 'Cerrar la foto');
      cab.appendChild(cerrarBtn);
      cuerpo.appendChild(cab);

      const enlaceImg = el('a', 'gf-foto-enlace');
      enlaceImg.href = foto.url;
      enlaceImg.target = '_blank';
      enlaceImg.rel = 'noopener';
      const img = document.createElement('img');
      img.className = 'gf-foto-grande';
      img.src = foto.url;
      img.alt = 'Foto de ' + (foto.autor || 'alguien') + ' en ' + (foto.lugar || 'un sitio');
      img.referrerPolicy = 'no-referrer';
      enlaceImg.appendChild(img);
      cuerpo.appendChild(enlaceImg);

      if (foto.enRevision) {
        cuerpo.appendChild(el('p', 'gf-nota',
          'La estamos revisando. Hasta que se publique solo la ves tú.'));
      }

      const acciones = el('div', 'gf-acciones');
      const mios = {};
      (foto.comentarios || []).forEach(function (c) { if (c.mio) mios[c.clave] = true; });
      if (foto.de_los_mios && !foto.enRevision) {
        const gusta = foto.me_gusta === true;
        const cuantos = Number(foto.gustan) || 0;
        const b = el('button', 'gf-btn gf-btn-suave gf-like' + (gusta ? ' marcado' : ''));
        b.type = 'button';
        b.appendChild(corazon(gusta));
        b.appendChild(el('span', null,
          (cuantos === 0 ? 'Me gusta' : String(cuantos))));
        b.setAttribute('aria-pressed', gusta ? 'true' : 'false');
        b.setAttribute('aria-label', gusta ? 'Quitar me gusta, ' + cuantos : 'Me gusta, ' + cuantos);
        b.addEventListener('click', async function () {
          b.disabled = true;
          const cliente = await asegurarNormasYApodo();
          if (!cliente) { b.disabled = false; return; }
          try {
            const nueva = await comentar(foto, null, !gusta);
            if (nueva) foto = nueva;
            if (extra.alCambiar) extra.alCambiar(foto);
            pintar();
          } catch (e) {
            b.disabled = false;
            aviso(mensajeError(e), true);
          }
        });
        acciones.appendChild(b);
      }
      if (foto.place_key) {
        const ver = el('a', 'gf-btn gf-btn-suave', 'Ver el sitio');
        ver.href = '/lugar/?k=' + encodeURIComponent(foto.place_key);
        acciones.appendChild(ver);
      }
      cuerpo.appendChild(acciones);

      if ((foto.comentarios || []).length) {
        const lista = el('div', 'gf-comentarios');
        foto.comentarios.forEach(function (c) { lista.appendChild(lineaComentario(c)); });
        cuerpo.appendChild(lista);
      }

      if (foto.frases && foto.frases.length && foto.de_los_mios && !foto.enRevision) {
        cuerpo.appendChild(el('h3', 'gf-subtitulo', foto.esMia ? 'Contesta' : 'Dile algo'));
        const chips = el('div', 'gf-frases');
        foto.frases.forEach(function (frase) {
          const puesta = Boolean(mios[frase.clave]);
          const b = boton(frase.texto, 'chip gf-frase' + (puesta ? ' seleccionado' : ''), async function () {
            b.disabled = true;
            const cliente = await asegurarNormasYApodo();
            if (!cliente) { b.disabled = false; return; }
            try {
              const nueva = await comentar(foto, frase.clave, !puesta);
              if (nueva) foto = nueva;
              if (extra.alCambiar) extra.alCambiar(foto);
              pintar();
            } catch (e) {
              b.disabled = false;
              aviso(mensajeError(e), true);
            }
          });
          b.setAttribute('aria-pressed', puesta ? 'true' : 'false');
          chips.appendChild(b);
        });
        cuerpo.appendChild(chips);
        cuerpo.appendChild(el('p', 'gf-nota', foto.esMia
          ? 'Lo ven tus amigos.'
          : 'Lo ven ' + (foto.autor || 'su autor') + ' y sus amigos.'));
      }

      if (foto.esMia && !foto.enRevision) {
        cuerpo.appendChild(el('p', 'gf-nota', foto.publica
          ? 'Sale en la ficha del sitio, a la vista de todos.'
          : 'Solo la ven tus amigos. No sale en la ficha del sitio.'));
      }

      const pie = el('div', 'gf-pie');
      if (foto.esMia && foto.foto_id != null) {
        const borrar = boton('Borrar la foto', 'gf-btn gf-btn-peligro', async function () {
          if (!window.confirm('¿Borrar esta foto? Se quita del sitio y de tu perfil, con lo que le hayan dicho.')) return;
          borrar.disabled = true;
          const cliente = await esperarCliente();
          if (!cliente) { entrar(); return; }
          try {
            const url = await rpcSesion('fn_borrar_foto_sitio', { p_id: foto.foto_id });
            if (url) {
              const ruta = String(url).split('/' + BUCKET + '/').pop();
              if (ruta) {
                try { await cliente.storage.from(BUCKET).remove([ruta, rutaMiniatura(ruta)]); } catch (_) { /* nada */ }
              }
            }
            if (extra.alCambiar) extra.alCambiar(null);
            cerrar();
          } catch (e) {
            borrar.disabled = false;
            aviso(mensajeError(e), true);
          }
        });
        pie.appendChild(borrar);
      } else if (foto.esMia && foto.resena_id != null) {
        const nota = el('p', 'gf-nota');
        nota.appendChild(document.createTextNode('Es de una reseña tuya: se quita desde '));
        const a = el('a', null, 'Mis reseñas');
        a.href = '/mis-resenas/';
        nota.appendChild(a);
        nota.appendChild(document.createTextNode('.'));
        pie.appendChild(nota);
      } else if (!foto.esMia) {
        const nombre = foto.autor && foto.autor !== 'Usuario de SeviTime' ? foto.autor : null;
        const bloquear = boton('Bloquear', 'gf-btn gf-btn-suave', async function () {
          if (!window.SeviBloqueo) return;
          bloquear.disabled = true;
          const tipo = foto.foto_id != null ? 'foto' : 'resena';
          const ref = String(foto.foto_id != null ? foto.foto_id : foto.resena_id);
          const hecho = await window.SeviBloqueo.bloquear(tipo, ref, nombre);
          if (hecho) {
            if (extra.alBloquear) extra.alBloquear(foto);
            if (extra.alCambiar) extra.alCambiar(null);
            cerrar();
          } else {
            bloquear.disabled = false;
          }
        });
        pie.appendChild(bloquear);
      }
      cuerpo.appendChild(pie);

      const av = el('p', 'gf-aviso', '');
      av.setAttribute('role', 'status');
      cuerpo.appendChild(av);
    }

    pintar();
    document.body.appendChild(dlg);
    dlg.showModal();

    // Con el diálogo abierto se vuelve a pedir la foto: así llegan las frases
    // hechas y lo último que le hayan dicho.
    if (foto && (foto.clave || foto.url)) {
      (async function () {
        try {
          const nueva = await rpcPublico('fn_foto', { p_foto: foto.clave || foto.url });
          if (nueva && !cerrado) {
            foto = nueva;
            pintar();
            if (extra.alCambiar) extra.alCambiar(foto);
          }
        } catch (_) { /* se queda lo que ya había */ }
      })();
    }
  }

  async function cargarYMostrar(claveOUrl, opciones) {
    try {
      const foto = await rpcPublico('fn_foto', { p_foto: claveOUrl });
      if (!foto) {
        if (opciones && opciones.alNoEncontrada) opciones.alNoEncontrada();
        return;
      }
      mostrarFoto(foto, opciones);
    } catch (_) {
      if (opciones && opciones.alNoEncontrada) opciones.alNoEncontrada();
    }
  }

  // --- Tarjeta para «Lo último de tu gente» ---------------------------------

  function tarjetaFoto(foto, opciones) {
    const extra = opciones || {};
    const art = el('article', 'gf-tarjeta');
    const cab = el('div', 'gf-cab');
    cab.appendChild(pintarAvatar({ avatar: foto.avatar, nombre: foto.autor }, 40));
    const txt = el('div', 'gf-cab-txt');
    txt.appendChild(enlacePerfil(foto.es_mia ? 'Tú' : foto.autor));
    const don = el('div', 'gf-lugar');
    don.appendChild(lugarEnlace(foto));
    const t = timeAgo(foto.creado);
    if (t) don.appendChild(document.createTextNode(' · ' + t));
    txt.appendChild(don);
    cab.appendChild(txt);
    art.appendChild(cab);

    const abrir = function () {
      mostrarFoto(foto, {
        alCambiar: extra.alCambiar,
        alBloquear: extra.alBloquear,
      });
    };
    const bfoto = el('button', 'gf-foto-btn');
    bfoto.type = 'button';
    bfoto.setAttribute('aria-label', 'Abrir la foto de ' + (foto.autor || 'alguien') +
      ' en ' + (foto.lugar || 'un sitio'));
    const img = document.createElement('img');
    ponerMiniatura(img, foto.url);
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    bfoto.appendChild(img);
    bfoto.addEventListener('click', abrir);
    art.appendChild(bfoto);

    const acciones = el('div', 'gf-acciones');
    if (foto.de_los_mios && !foto.enRevision) {
      const gusta = foto.me_gusta === true;
      const cuantos = Number(foto.gustan) || 0;
      const b = el('button', 'gf-btn gf-btn-suave gf-like' + (gusta ? ' marcado' : ''));
      b.type = 'button';
      b.appendChild(corazon(gusta));
      b.appendChild(el('span', null, cuantos === 0 ? 'Me gusta' : String(cuantos)));
      b.setAttribute('aria-pressed', gusta ? 'true' : 'false');
      b.addEventListener('click', async function () {
        b.disabled = true;
        const cliente = await asegurarNormasYApodo();
        if (!cliente) { b.disabled = false; return; }
        try {
          const nueva = await comentar(foto, null, !gusta);
          if (nueva) foto = nueva;
          if (extra.alCambiar) extra.alCambiar(foto);
        } catch (e) {
          b.disabled = false;
          window.alert(mensajeError(e));
        }
      });
      acciones.appendChild(b);
    }
    const comentarBtn = el('button', 'gf-btn gf-btn-suave');
    comentarBtn.type = 'button';
    comentarBtn.appendChild(burbuja());
    comentarBtn.appendChild(el('span', null,
      foto.comentarios && foto.comentarios.length ? String(foto.comentarios.length) : 'Comentar'));
    comentarBtn.setAttribute('aria-label',
      foto.comentarios && foto.comentarios.length
        ? 'Ver o escribir comentarios, ' + foto.comentarios.length
        : 'Comentar esta foto');
    comentarBtn.addEventListener('click', abrir);
    acciones.appendChild(comentarBtn);
    art.appendChild(acciones);

    const comentarios = foto.comentarios || [];
    const ultimos = comentarios.length > 2 ? comentarios.slice(-2) : comentarios;
    if (ultimos.length) {
      const caja = el('div', 'gf-comentarios');
      ultimos.forEach(function (c) { caja.appendChild(lineaComentario(c)); });
      art.appendChild(caja);
    }
    return art;
  }

  // --- La tira de fotos de un sitio -----------------------------------------

  async function fotosDeSitio(clave) {
    try {
      return await rpcPublico('fn_fotos_de_sitio', { p_place_key: clave }) || [];
    } catch (_) {
      return [];
    }
  }

  function montarEnSitio(datos, donde) {
    if (!donde) return;
    const seccion = el('section', 'sitio-extra gf-seccion');
    seccion.id = 'fotos-gente';
    seccion.hidden = true;
    const titulo = el('h2', null, 'Fotos de la gente');
    seccion.appendChild(titulo);
    const tira = el('div', 'gf-tira');
    seccion.appendChild(tira);
    donde.appendChild(seccion);

    let fotos = [];
    function pintar() {
      tira.textContent = '';
      fotos.forEach(function (f) {
        const b = el('button', 'gf-mini');
        b.type = 'button';
        b.setAttribute('aria-label', 'Foto de ' + (f.autor || 'una reseña') +
          (f.enRevision ? ', en revisión' : ''));
        const img = document.createElement('img');
        ponerMiniatura(img, f.url);
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        b.appendChild(img);
        if (f.enRevision) b.appendChild(el('span', 'gf-sello', 'En revisión'));
        b.addEventListener('click', function () {
          cargarYMostrar(f.url, { alNoEncontrada: function () { /* ya no está */ } });
        });
        tira.appendChild(b);
      });
      titulo.textContent = 'Fotos de la gente · ' + fotos.length;
      seccion.hidden = fotos.length === 0;
    }
    async function recargar() {
      fotos = await fotosDeSitio(datos.clave);
      pintar();
    }
    document.addEventListener('sevi-foto-subida', function (ev) {
      if (ev.detail && ev.detail.clave === datos.clave) recargar();
    });
    recargar();
    return { recargar: recargar, elemento: seccion };
  }

  // --- Subir una foto -------------------------------------------------------

  async function reducirFoto(archivo) {
    const blob = await codificar(archivo, MAX_LADO, 0.8, 'image/webp');
    return blob || archivo;
  }

  function claveDeSitio(p) {
    if (p.clave) return p.clave;
    return Number(p.lat).toFixed(5) + '_' + Number(p.lon).toFixed(5);
  }

  // `opciones`: { clave, nombre, lat, lon, alSubir(foto) } o vacío (se elige
  // primero el sitio, como en la app desde «Amigos» o «Tu perfil»).
  async function subir(opciones) {
    const extra = opciones || {};
    const dlg = el('dialog', 'gf-dialog gf-dialog-subir');
    dlg.setAttribute('aria-label', 'Subir una foto');
    const cuerpo = el('div', 'gf-dialog-cuerpo');
    dlg.appendChild(cuerpo);
    let sitio = extra.clave ? {
      clave: extra.clave, nombre: extra.nombre || 'Este sitio',
      lat: extra.lat, lon: extra.lon,
    } : null;
    let archivo = null;
    let publica = true;

    function cerrar() {
      if (dlg.open) dlg.close();
      dlg.remove();
    }
    dlg.addEventListener('close', function () { dlg.remove(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) cerrar(); });
    document.body.appendChild(dlg);
    dlg.showModal();

    function cabecera(titulo) {
      const cab = el('div', 'gf-detalle-cab');
      cab.appendChild(el('h2', null, titulo));
      cab.appendChild(boton('Cerrar', 'gf-btn gf-btn-suave gf-btn-pequeno', cerrar));
      return cab;
    }

    async function pasoDatos() {
      cuerpo.textContent = '';
      cuerpo.appendChild(cabecera('Subir una foto'));
      const sitioLinea = el('p', 'gf-nota');
      sitioLinea.appendChild(document.createTextNode('Sitio: '));
      sitioLinea.appendChild(el('strong', null, sitio.nombre));
      cuerpo.appendChild(sitioLinea);

      const etiquetaFoto = el('label', 'gf-campo-etiqueta', 'Elige la foto');
      etiquetaFoto.setAttribute('for', 'gf-archivo');
      cuerpo.appendChild(etiquetaFoto);
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.id = 'gf-archivo';
      input.className = 'gf-campo';
      cuerpo.appendChild(input);
      const vista = el('div', 'gf-previa');
      vista.hidden = true;
      cuerpo.appendChild(vista);

      const grupo = el('fieldset', 'gf-visibilidad');
      grupo.appendChild(el('legend', null, '¿Quién la ve?'));
      const opcionesVis = [
        [true, 'Todos', 'Sale en la ficha del sitio con tu apodo.'],
        [false, 'Solo mis amigos', 'Está en tu perfil y no sale en el sitio.'],
      ];
      opcionesVis.forEach(function (op) {
        const lab = el('label', 'gf-radio');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'gf-publica';
        radio.value = op[0] ? 'si' : 'no';
        radio.checked = publica === op[0];
        radio.addEventListener('change', function () { if (radio.checked) publica = op[0]; });
        const txt = el('span');
        txt.appendChild(el('strong', null, op[1]));
        txt.appendChild(el('span', 'gf-nota', op[2]));
        lab.append(radio, txt);
        grupo.appendChild(lab);
      });
      cuerpo.appendChild(grupo);
      cuerpo.appendChild(el('p', 'gf-nota',
        'Antes la mira una persona de SeviTime. Puedes borrarla cuando quieras.'));

      let prevUrl = null;
      input.addEventListener('change', function () {
        archivo = input.files && input.files[0] ? input.files[0] : null;
        if (prevUrl) URL.revokeObjectURL(prevUrl);
        vista.textContent = '';
        if (!archivo) { vista.hidden = true; return; }
        prevUrl = URL.createObjectURL(archivo);
        const img = document.createElement('img');
        img.src = prevUrl;
        img.alt = 'Vista previa de la foto';
        vista.appendChild(img);
        vista.hidden = false;
      });

      const aviso = el('p', 'gf-aviso', '');
      aviso.setAttribute('role', 'status');
      cuerpo.appendChild(aviso);
      const enviar = boton('Subir', 'gf-btn', async function () {
        if (!archivo) { aviso.textContent = 'Elige una foto.'; aviso.classList.add('malo'); return; }
        enviar.disabled = true;
        aviso.classList.remove('malo');
        aviso.textContent = 'Subiendo…';
        try {
          const cliente = await asegurarNormasYApodo();
          if (!cliente) { enviar.disabled = false; aviso.textContent = ''; return; }
          if (window.SeviFotos && !(await window.SeviFotos.asegurar())) {
            enviar.disabled = false;
            aviso.textContent = '';
            return;
          }
          const sesion = await cliente.auth.getSession();
          const uid = sesion && sesion.data && sesion.data.session ? sesion.data.session.user.id : null;
          if (!uid) { enviar.disabled = false; aviso.textContent = 'Entra con Google para subir una foto.'; return; }
          const blob = await reducirFoto(archivo);
          const tipo = tipoDe(blob);
          const ruta = uid + '/' + Date.now() + '.' + extensionDe(blob);
          const almacen = cliente.storage.from(BUCKET);
          const { error: errSubida } = await almacen.upload(ruta, blob, { contentType: tipo });
          if (errSubida) throw errSubida;
          const mini = await crearMiniatura(archivo, tipo);
          if (mini && (!mini.type || mini.type === tipo)) {
            try {
              await almacen.upload(rutaMiniatura(ruta), mini, { contentType: tipoDe(mini) });
            } catch (_) { /* la original sigue valiendo */ }
          }
          const url = almacen.getPublicUrl(ruta).data.publicUrl;
          try {
            const { error } = await cliente.rpc('fn_subir_foto_sitio', {
              p_place_key: claveDeSitio(sitio),
              p_lugar: sitio.nombre,
              p_url: url,
              p_publica: publica,
            });
            if (error) throw error;
          } catch (e) {
            try { await almacen.remove([ruta, rutaMiniatura(ruta)]); } catch (_) { /* nada */ }
            throw e;
          }
          document.dispatchEvent(new CustomEvent('sevi-foto-subida', { detail: sitio }));
          if (extra.alSubir) extra.alSubir(sitio);
          cerrar();
        } catch (e) {
          enviar.disabled = false;
          aviso.textContent = mensajeError(e);
          aviso.classList.add('malo');
        }
      });
      cuerpo.appendChild(el('p', 'gf-nota', 'Se reduce a 1280 px y se guarda en tu cuenta.'));
      cuerpo.appendChild(enviar);
    }

    async function pasoElegirSitio() {
      cuerpo.textContent = '';
      cuerpo.appendChild(cabecera('¿De qué sitio es la foto?'));
      const campo = document.createElement('input');
      campo.type = 'search';
      campo.className = 'gf-campo';
      campo.placeholder = 'Busca un bar, parque, monumento…';
      campo.setAttribute('aria-label', 'Buscar el sitio de la foto');
      cuerpo.appendChild(campo);
      const lista = el('ul', 'gf-resultados');
      cuerpo.appendChild(lista);
      const aviso = el('p', 'gf-aviso', 'Buscando los sitios…');
      aviso.setAttribute('role', 'status');
      cuerpo.appendChild(aviso);
      let catalogo = null;
      try {
        catalogo = window.sevitimeLugares ? await window.sevitimeLugares.cargar() : null;
      } catch (_) { catalogo = null; }
      if (!catalogo) {
        aviso.textContent = 'No se han podido cargar los sitios. Inténtalo más tarde.';
        return;
      }
      aviso.textContent = '';
      const norm = window.sevitimeLugares.normalizar;
      const claveDe = window.sevitimeLugares.claveDe;
      function pintar() {
        const q = norm(campo.value.trim());
        lista.textContent = '';
        if (q.length < 2) return;
        const vistos = new Set();
        catalogo.filter(function (p) {
          if (norm(p.nombre).indexOf(q) === -1) return false;
          const k = claveDe(p.lat, p.lon);
          if (vistos.has(k)) return false;
          vistos.add(k);
          return true;
        }).slice(0, 10).forEach(function (p) {
          const li = el('li');
          const b = el('button', 'gf-resultado');
          b.type = 'button';
          const txt = el('span');
          txt.appendChild(el('strong', null, p.nombre));
          const meta = [p.label || '', p.municipio || ''].filter(Boolean).join(' · ');
          if (meta) txt.appendChild(el('span', 'gf-nota', meta));
          b.appendChild(txt);
          b.addEventListener('click', function () {
            sitio = { clave: claveDe(p.lat, p.lon), nombre: p.nombre, lat: p.lat, lon: p.lon };
            pasoDatos();
          });
          li.appendChild(b);
          lista.appendChild(li);
        });
      }
      campo.addEventListener('input', pintar);
      campo.focus();
    }

    if (sitio) pasoDatos(); else pasoElegirSitio();
  }

  window.SeviGaleria = {
    mostrarFoto: mostrarFoto,
    cargarYMostrar: cargarYMostrar,
    tarjetaFoto: tarjetaFoto,
    montarEnSitio: montarEnSitio,
    subir: subir,
    pintarAvatar: pintarAvatar,
    timeAgo: timeAgo,
    reducirFoto: reducirFoto,
  };
}());
