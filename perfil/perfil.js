(function () {
  'use strict';

  const PAQUETE = 'com.selu.sevitime';
  const PLAY = 'https://play.google.com/store/apps/details?id=' + PAQUETE;
  const nombreSolicitado = (new URLSearchParams(window.location.search).get('n') || '').trim();

  const estado = document.getElementById('estado');
  const datos = document.getElementById('datos');
  const COLOR_PRESET = {
    giralda: '#00897B', catedral: '#5E7A8A', azahar: '#7CB342', ceramica: '#1E88E5',
    rebujito: '#C0A020', barco: '#00838F', flamenco: '#AD1457', abanico: '#6D4C9F',
    farol: '#E65100', sol: '#F9A825', madruga: '#37474F', cafe: '#6D4C41',
  };
  const EMOJI_PRESET = {
    giralda: '🏛️', catedral: '⛪', azahar: '🌸', ceramica: '🔷',
    rebujito: '🍷', barco: '⛵', flamenco: '🎵', abanico: '🎐',
    farol: '💡', sol: '☀️', madruga: '🌙', cafe: '☕',
  };
  function urlMiniatura(url) {
    if (typeof url !== 'string' || url.indexOf('/sugerencias-fotos/') === -1) return url;
    const i = url.indexOf('?');
    const base = i === -1 ? url : url.slice(0, i);
    const resto = i === -1 ? '' : url.slice(i);
    if (/_t\.[a-zA-Z0-9]+$/i.test(base)) return url;
    return base.replace(/(\.[a-zA-Z0-9]+)$/, '_t$1') + resto;
  }
  const EMOJI_RUTA = {
    monumento: '🏛️', rio: '⛵', parque: '🌳', iglesia: '⛪', tapas: '🍷',
    setas: '🍄', museo: '🖼️', cafe: '☕', mirador: '🌅', compras: '🛍️',
    familia: '👨‍👩‍👧', noche: '🌙',
  };
  const TIPOS_APORTACION = {
    resena: 'Reseñas', resena_foto: 'Fotos', resena_texto: 'Comentarios',
    util_recibido: '«Útil»', reporte: 'Avisos', foto_erronea: 'Fotos corregidas',
    sugerencia: 'Sitios nuevos', sello: 'Sellos', ruta: 'Rutas',
  };

  function iniciales(nombre) {
    const partes = (nombre || '').trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return '?';
    return partes.length === 1
      ? partes[0].charAt(0).toUpperCase()
      : (partes[0].charAt(0) + partes[1].charAt(0)).toUpperCase();
  }

  function numero(n) { return (n || 0).toLocaleString('es-ES'); }

  function intentPerfil(nombre) {
    return 'intent://perfil/' + encodeURIComponent(nombre) + '#Intent;scheme=sevitime;package=' + PAQUETE +
      ';S.browser_fallback_url=' + encodeURIComponent(PLAY) + ';end';
  }

  function pintarAvatar(guardado, nombre) {
    const avatar = document.getElementById('avatar');
    if (guardado && guardado.startsWith('preset:')) {
      const id = guardado.slice(7);
      avatar.style.background = COLOR_PRESET[id] || '#00897B';
      avatar.textContent = EMOJI_PRESET[id] || '📍';
    } else if (guardado) {
      // Una foto subida se abre en grande al tocarla, como en la app
      // (`AvatarSevitime(ampliable: true)`). Los de la casa y las iniciales
      // no: no hay nada más que ver en ellos.
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'perfil-avatar-boton';
      boton.setAttribute('aria-label', 'Ver la foto de perfil de ' + nombre);
      const img = document.createElement('img');
      img.src = guardado;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      boton.appendChild(img);
      boton.addEventListener('click', () => ampliarAvatar(guardado, nombre));
      avatar.appendChild(boton);
    } else {
      avatar.textContent = iniciales(nombre);
    }
  }

  // La foto en grande, redonda como se ve en el perfil, sobre el fondo
  // oscurecido. Se cierra tocando en cualquier parte o con Escape (lo da el
  // propio <dialog>), y el foco vuelve a la miniatura.
  function ampliarAvatar(url, nombre) {
    const dlg = document.createElement('dialog');
    dlg.className = 'foto-perfil-grande';
    dlg.setAttribute('aria-label', 'Foto de perfil de ' + nombre);
    const img = document.createElement('img');
    img.src = url;
    img.alt = 'Foto de perfil de ' + nombre;
    img.referrerPolicy = 'no-referrer';
    dlg.appendChild(img);
    dlg.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => dlg.remove());
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  function anadirStat(valor, etiqueta) {
    const stat = document.createElement('div');
    stat.className = 'perfil-stat';
    const numeroEl = document.createElement('div');
    numeroEl.className = 'perfil-stat-valor';
    numeroEl.textContent = valor;
    const etiquetaEl = document.createElement('div');
    etiquetaEl.className = 'perfil-stat-etiqueta';
    etiquetaEl.textContent = etiqueta;
    stat.append(numeroEl, etiquetaEl);
    document.getElementById('stats').appendChild(stat);
  }

  function pintarPerfil(perfil, rutas, album) {
    document.title = perfil.nombre_publico + ' — SeviTime';
    document.getElementById('nombre').textContent = perfil.nombre_publico;
    document.getElementById('titulo').textContent = (perfil.titulo || '') + ' · nivel ' + perfil.nivel;
    pintarAvatar(perfil.avatar, perfil.nombre_publico);

    anadirStat(numero(perfil.xp), 'XP');
    anadirStat('#' + perfil.posicion, 'en el ranking');

    if (perfil.bio) {
      const bio = document.getElementById('bio');
      bio.textContent = perfil.bio;
      bio.hidden = false;
    }

    const aportaciones = perfil.aportaciones || {};
    Object.keys(aportaciones).filter((tipo) => TIPOS_APORTACION[tipo]).forEach((tipo) => {
      const chip = document.createElement('span');
      chip.className = 'perfil-chip';
      chip.textContent = TIPOS_APORTACION[tipo] + ' · ' + numero(aportaciones[tipo]);
      document.getElementById('aportaciones').appendChild(chip);
    });

    if (rutas.length) {
      const lista = document.getElementById('rutas');
      rutas.forEach((ruta) => {
        const enlace = document.createElement('a');
        enlace.className = 'perfil-ruta';
        // Dentro de la propia web: `/rutas/?id=` abre esa ruta desplegada.
        enlace.href = '/rutas/?id=' + encodeURIComponent(ruta.id);
        const icono = document.createElement('span');
        icono.className = 'perfil-ruta-icono';
        icono.setAttribute('aria-hidden', 'true');
        icono.textContent = EMOJI_RUTA[ruta.icono] || '📍';
        const cuerpo = document.createElement('span');
        cuerpo.className = 'perfil-ruta-cuerpo';
        const nombre = document.createElement('span');
        nombre.className = 'perfil-ruta-nombre';
        nombre.textContent = ruta.nombre;
        const meta = document.createElement('span');
        meta.className = 'perfil-ruta-meta';
        meta.textContent = ruta.paradas + ' paradas · ' + ruta.minutos + ' min';
        cuerpo.append(nombre, meta);
        enlace.append(icono, cuerpo);
        lista.appendChild(enlace);
      });
      document.getElementById('rutas-seccion').hidden = false;
    }

    if (/android/i.test(navigator.userAgent)) {
      const abrir = document.getElementById('abrir-app');
      abrir.href = intentPerfil(perfil.nombre_publico);
      abrir.hidden = false;
    }
    // Añadirla como amiga. Va aquí y no antes porque hasta ahora no se
    // sabía si el perfil existe ni cómo se llama exactamente.
    if (window.SeviAmistad) {
      window.SeviAmistad.iniciar(
        { nombre: perfil.nombre_publico },
        document.getElementById('hueco-amistad')
      );
    }
    if (window.SeviDenunciar) {
      window.SeviDenunciar.iniciar(
        { nombre: perfil.nombre_publico },
        document.getElementById('hueco-denunciar')
      );
    }
    // Bloquear a esta persona, salvo en el propio perfil. El servidor pide
    // cuenta, apodo y confirmación (`window.SeviBloqueo`, en auth.js).
    const huecoBloquear = document.getElementById('hueco-bloquear');
    if (huecoBloquear && !perfil.es_mio && window.SeviBloqueo) {
      huecoBloquear.textContent = '';
      const bloquear = document.createElement('button');
      bloquear.type = 'button';
      bloquear.className = 'perfil-denunciar';
      bloquear.textContent = 'Bloquear';
      const avisoBloq = document.createElement('p');
      avisoBloq.className = 'perfil-aviso';
      avisoBloq.setAttribute('role', 'status');
      bloquear.addEventListener('click', async function () {
        bloquear.disabled = true;
        const hecho = await window.SeviBloqueo.bloquear('perfil', perfil.nombre_publico, perfil.nombre_publico);
        bloquear.disabled = false;
        if (hecho) {
          datos.hidden = true;
          estado.hidden = false;
          estado.textContent = 'Has bloqueado a ' + perfil.nombre_publico + '. ' +
            'Puedes quitarlo en Ajustes.';
        } else {
          avisoBloq.textContent = 'No se ha bloqueado.';
        }
      });
      huecoBloquear.append(bloquear, avisoBloq);
      huecoBloquear.hidden = false;
    }
    pintarAlbum(perfil, album);

    estado.hidden = true;
    datos.hidden = false;
  }

  // El álbum del perfil (`fn_fotos_de_perfil`). Si no deja verlas, no se
  // enseña ni cuántas tiene; un amigo ve «no comparte sus fotos».
  function pintarAlbum(perfil, album) {
    const seccion = document.getElementById('fotos-seccion');
    if (!seccion || !album) return;
    const caja = document.getElementById('fotos');
    const titulo = document.getElementById('fotos-titulo');
    const aviso = document.getElementById('fotos-aviso');
    const subir = document.getElementById('btn-subir-foto');
    caja.textContent = '';
    aviso.textContent = '';
    aviso.className = 'perfil-aviso';
    const fotos = Array.isArray(album.fotos) ? album.fotos : [];
    if (!album.veo) {
      seccion.hidden = true;
      return;
    }
    // Sin poder subir fotos sueltas, un álbum vacío no dice nada.
    if (!fotos.length && !window.SeviEscondidas.fotosAmigos) {
      seccion.hidden = true;
      return;
    }
    titulo.textContent = fotos.length ? 'Fotos · ' + fotos.length : 'Fotos';
    if (!fotos.length) {
      aviso.textContent = perfil.es_mio
        ? 'Aún no has subido ninguna. Quién las ve lo eliges en «Tu perfil».'
        : perfil.nombre_publico + ' aún no ha subido ninguna.';
    }
    fotos.forEach(function (f) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gf-mini';
      b.setAttribute('aria-label', 'Foto de ' + (f.lugar || 'un sitio') +
        (f.enRevision ? ', en revisión' : ''));
      const img = document.createElement('img');
      img.src = urlMiniatura(f.url);
      img.addEventListener('error', function () {
        if (img.getAttribute('src') !== f.url) img.src = f.url;
      }, { once: true });
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      b.appendChild(img);
      if (f.enRevision) {
        const sello = document.createElement('span');
        sello.className = 'gf-sello';
        sello.textContent = 'En revisión';
        b.appendChild(sello);
      }
      b.addEventListener('click', function () {
        if (window.SeviGaleria) {
          window.SeviGaleria.mostrarFoto(f, {
            alCambiar: function () { if (perfil.es_mio) recargarAlbum(nombreSolicitado, perfil, []); },
          });
        }
      });
      caja.appendChild(b);
    });
    subir.hidden = !perfil.es_mio || !window.SeviEscondidas.fotosAmigos;
    if (perfil.es_mio) {
      subir.onclick = function () {
        if (!window.SeviGaleria) return;
        window.SeviGaleria.subir({
          alSubir: function () {
            recargarAlbum(nombreSolicitado, perfil, []).then(function () {
              const nuevo = document.getElementById('fotos-aviso');
              if (nuevo) nuevo.textContent = 'Foto subida. Te avisamos cuando esté publicada.';
            });
          },
        });
      };
    }
    seccion.hidden = false;
  }

  async function recargarAlbum(nombre, perfil, rutas) {
    try {
      const { data, error } = await window.SEVI.sb.rpc('fn_fotos_de_perfil', { p_nombre: nombre });
      if (error) throw error;
      pintarAlbum(perfil, data || { veo: false, fotos: [] });
    } catch (_) { /* se queda lo que ya había */ }
  }

  if (!nombreSolicitado) {
    estado.textContent = 'Este enlace de perfil está incompleto.';
    return;
  }

  // `SEVI.leer` no baja supabase-js a quien solo mira; con sesión usa el
  // cliente de `auth.js`, porque la respuesta depende de quién pregunta.
  const leer = window.SEVI.leer;
  const perfilPedido = leer('fn_perfil_publico', { p_nombre: nombreSolicitado });
  async function leerAlbum() {
    // Las fotos solo las ve quien ha entrado (el servidor contesta 401 si no).
    try {
      await perfilPedido;   // con sesión, aquí ya está el cliente
      const sb = window.SEVI.sb;
      if (!sb) return { data: null };
      const { data } = await sb.auth.getSession();
      if (!data || !data.session) return { data: null };
      return await sb.rpc('fn_fotos_de_perfil', { p_nombre: nombreSolicitado });
    }
    catch (_) { return { data: null }; }
  }
  Promise.all([
    perfilPedido,
    leer('fn_rutas_de_usuario', { p_nombre: nombreSolicitado }),
    leerAlbum(),
  ]).then(([perfilRes, rutasRes, albumRes]) => {
    if (perfilRes.error) throw perfilRes.error;
    if (rutasRes.error) throw rutasRes.error;
    const perfil = perfilRes.data && perfilRes.data[0];
    if (!perfil) {
      estado.textContent = 'No encontramos un perfil público con ese nombre.';
      return;
    }
    const album = albumRes && albumRes.data ? albumRes.data : null;
    pintarPerfil(perfil, rutasRes.data || [], album);
    // Si es mi perfil y el álbum no se pudo leer, se pide otra vez tras pintar.
    if (!album && perfil.es_mio) recargarAlbum(nombreSolicitado, perfil, []);
  }).catch(() => {
    estado.textContent = 'No se pudo cargar el perfil. Recarga dentro de un momento.';
  });
}());
