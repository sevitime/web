// Valorar y reseñar un sitio desde la web, con los mismos pasos y las mismas
// reglas que `write_review_sheet.dart` en la app.
//
// Hasta el 1-nov-2026 la ficha de la web solo leía: la nota, las reseñas y un
// pie que decía «ábrelo en SeviTime». En Android eso es un empujón a la app;
// en un iPhone es un callejón sin salida, porque la app no existe. Desde aquí
// se puede valorar, reseñar, cambiar la reseña, borrarla y dar me gusta a las
// de los demás.
//
// Lo que se respeta porque manda el servidor, no esta página:
//
//   * **Hace falta apodo.** Una reseña sin firma no existe, así que si no lo
//     tiene elegido se le pide aquí (`fn_guardar_nombre_publico`, con la
//     comprobación de `fn_comprobar_nombre_publico`). La regla de formato
//     está en `lib/utils/nombre_publico.dart` y en el SQL; aquí solo se
//     avisa mientras escribe.
//   * **Todo pasa por moderación.** La RLS no deja leer una reseña que no
//     esté aprobada (salvo la propia), y editar lo decide
//     `fn_editar_resena`: solo la puntuación se publica al momento.
//   * **Una reseña por persona y sitio** (constraint `(place_key, user_id)`).
//   * **El voto de estrellas se escribe al enviar la reseña**, no al tocar
//     una estrella, igual que en la app desde la 0.0.57.
//
// Las fotos van al bucket público `sugerencias-fotos`, con la misma ruta que
// la app (`uid/marca_indice.jpg`) y reducidas aquí a 1280 px antes de subir:
// una foto de un móvil actual son 4 MB y la app también la reduce.
//
// Texto de usuarios: siempre con `textContent`, nunca como HTML.
(function () {
  'use strict';

  const MAX_FOTOS = 3;
  // 1280 desde el 14-nov-2026, igual que la app (`ladoMaximoFoto`): un 35 %
  // menos de peso y en pantalla de móvil no se nota.
  const MAX_LADO = 1280;
  const LADO_MINI = 640;
  const CALIDAD_MINI = 0.76;
  const MAX_COMENTARIO = 1000;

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

  // Espejo de `nombrePublicoMinimo`/`nombrePublicoMaximo` y `_formato` en
  // `lib/utils/nombre_publico.dart`. La que manda es la de la base de datos;
  // esta solo evita una consulta por letra.
  const FORMATO_APODO =
    /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ._-]{1,22}[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9.]$/;

  const sb = () => window.SEVI && window.SEVI.sb;

  let lugar = null;      // { nombre, lat, lon, tipo, label, osmType, osmId }
  let clave = null;
  let usuario = null;
  let apodo = null;
  let mia = null;        // la reseña propia, si la hay
  let seccion = null;
  let fotosSubidas = [];  // URL ya guardadas
  let fotosNuevas = [];   // File elegidos ahora

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // La librería de Supabase (216 KB) no se descarga por venir a leer la
  // ficha: quien llega de un enlace compartido y no entra nunca no la
  // necesita. `auth.js` la trae al pulsar, o sola si ya había sesión
  // guardada en este navegador.
  function conSupabase(fn) {
    if (sb()) { fn(); return; }
    if (window.SEVI && window.SEVI.conSupabase) { window.SEVI.conSupabase(fn); return; }
  }

  function entrar() {
    // Doble seguro para volver al mismo sitio: la clave va en `redirectTo` y
    // además queda guardada. Si la lista de direcciones permitidas de
    // Supabase no aceptara la que lleva `?k=`, el login devolvería a
    // `/lugar/` pelado y la ficha la recupera de aquí.
    try { sessionStorage.setItem('sevi-lugar-abierto', clave); }
    catch (_) { /* sin almacenamiento */ }
    conSupabase(function () {
      // Al volver del login hay que caer en la misma ficha, no en la portada.
      sb().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname + window.location.search,
        },
      });
    });
  }

  // Las estrellas que tocó sin sesión, para que sigan ahí al volver de Google.
  // De este sitio y de esta pestaña; valen un cuarto de hora.
  const CLAVE_ESTRELLAS = 'sevi-lugar-estrellas';
  function recordarEstrellas(v) {
    try {
      sessionStorage.setItem(CLAVE_ESTRELLAS, JSON.stringify({ clave: clave, v: v, t: Date.now() }));
    } catch (_) { /* sin almacenamiento */ }
  }
  function estrellasRecordadas() {
    try {
      const r = JSON.parse(sessionStorage.getItem(CLAVE_ESTRELLAS) || 'null');
      if (!r || r.clave !== clave || Date.now() - r.t > 15 * 60000) return 0;
      return r.v >= 1 && r.v <= 5 ? r.v : 0;
    } catch (_) { return 0; }
  }

  // --- Lo que ya hay en el servidor ----------------------------------------

  async function cargarApodo() {
    apodo = null;
    if (!usuario) return;
    try {
      const { data } = await sb().rpc('fn_mi_perfil');
      apodo = (data && data[0] && data[0].nombre_publico) || null;
    } catch (_) { /* sin apodo */ }
  }

  // La reseña propia de ESTE sitio, en cualquier estado. `epoca_anterior` se
  // excluye igual que en la app: la que escribiste cuando el local era otro
  // negocio no es «tu reseña de este sitio», así que no abre el formulario en
  // modo edición y puedes opinar del de ahora.
  async function cargarMia() {
    mia = null;
    fotosSubidas = [];
    fotosNuevas = [];
    if (!usuario) return;
    try {
      const { data } = await sb()
        .from('resenas')
        .select('id, rating, comentario, foto_url, fotos, estado, motivo_rechazo, fotos_en_revision, ' +
          'resenas_ediciones(rating, comentario, fotos)')
        .eq('user_id', usuario.id)
        .eq('place_key', clave)
        .eq('epoca_anterior', false)
        .limit(1);
      const fila = data && data[0];
      if (!fila) return;
      const ediciones = fila.resenas_ediciones;
      const edicion = Array.isArray(ediciones) ? ediciones[0] : ediciones;
      mia = {
        id: fila.id,
        estado: fila.estado,
        motivo: fila.motivo_rechazo || '',
        // Si hay un cambio esperando revisión, el formulario precarga lo que
        // propuso, no lo publicado: si no, al abrirlo para retocar vería su
        // texto anterior y perdería el cambio sin enterarse.
        rating: (edicion && edicion.rating) || fila.rating,
        comentario: (edicion && edicion.comentario) || fila.comentario || '',
        fotos: leerFotos(edicion || fila),
        edicionPendiente: Boolean(edicion),
        // Las fotos de una reseña que salió al momento esperan aparte
        // (docs/sql/resenas_al_momento.sql en la app).
        fotosEnRevision: Number(fila.fotos_en_revision) || 0,
      };
      fotosSubidas = mia.fotos.slice();
    } catch (_) { /* si no se puede leer, se ofrece escribir una nueva */ }
  }

  function leerFotos(fila) {
    if (Array.isArray(fila.fotos) && fila.fotos.length) {
      return fila.fotos.filter((u) => typeof u === 'string' && u);
    }
    return fila.foto_url ? [fila.foto_url] : [];
  }

  // --- Fotos ----------------------------------------------------------------

  // Reduce a 1280 px de lado mayor y la pasa a JPEG, como hace la app con
  // `ladoMaximoFoto` y `calidadFoto` (1280 px, 80 %). Si algo falla se sube el
  // fichero tal cual: es mejor una foto grande que ninguna.
  function reducir(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const escala = Math.min(1, MAX_LADO / Math.max(img.width, img.height));
        const w = Math.round(img.width * escala);
        const h = Math.round(img.height * escala);
        try {
          const lienzo = document.createElement('canvas');
          lienzo.width = w; lienzo.height = h;
          lienzo.getContext('2d').drawImage(img, 0, 0, w, h);
          lienzo.toBlob((b) => {
            if (b && b.type === 'image/webp') { resolve(b); return; }
            lienzo.toBlob((b2) => resolve(b2 || file), 'image/jpeg', 0.8);
          }, 'image/webp', 0.8);
        } catch (_) { resolve(file); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  // Sube las nuevas y devuelve la lista final. Best-effort por foto: si una
  // falla, la reseña se envía con el resto en vez de perderse entera.
  async function subirFotos() {
    const urls = fotosSubidas.slice();
    if (!fotosNuevas.length) return urls.slice(0, MAX_FOTOS);
    const almacen = sb().storage.from('sugerencias-fotos');
    const marca = Date.now();
    for (let i = 0; i < fotosNuevas.length; i++) {
      try {
        const blob = await reducir(fotosNuevas[i]);
        const tipo = tipoDe(blob);
        const ruta = usuario.id + '/' + marca + '_' + i + '.' + extensionDe(blob);
        const { error } = await almacen.upload(ruta, blob, { contentType: tipo });
        if (error) throw error;
        const mini = await crearMiniatura(fotosNuevas[i], tipo);
        if (mini && (!mini.type || mini.type === tipo)) {
          try {
            await almacen.upload(rutaMiniatura(ruta), mini, { contentType: tipoDe(mini) });
          } catch (_) { /* la original sigue valiendo */ }
        }
        urls.push(almacen.getPublicUrl(ruta).data.publicUrl);
      } catch (_) { /* esta foto se queda fuera */ }
    }
    return urls.slice(0, MAX_FOTOS);
  }

  // --- Enviar ---------------------------------------------------------------

  async function enviar(rating, comentario, aviso, boton) {
    boton.disabled = true;
    // Las normas y la edad, la primera vez: como en la app.
    if (window.SeviNormas && !(await window.SeviNormas.asegurar())) {
      boton.disabled = false;
      return;
    }
    aviso.textContent = 'Enviando…';
    if (fotosNuevas.length && window.SeviFotos) {
      const puede = await window.SeviFotos.asegurar();
      if (!puede) {
        boton.disabled = false;
        aviso.textContent = '';
        return;
      }
    }
    try {
      const fotos = await subirFotos();
      let resultado = null;

      if (mia) {
        // Qué necesita revisión lo decide el servidor, no esta página.
        const { data, error } = await sb().rpc('fn_editar_resena', {
          p_place_key: clave,
          p_rating: rating,
          p_comentario: comentario || null,
          p_fotos: fotos,
        });
        if (error) throw error;
        resultado = data;
      } else {
        const fila = {
          user_id: usuario.id,
          place_name: lugar.nombre,
          place_key: clave,
          rating: rating,
          fotos: fotos,
          place_lat: lugar.lat,
          place_lon: lugar.lon,
        };
        if (comentario) fila.comentario = comentario;
        // `foto_url` se sigue rellenando con la primera: las versiones ya
        // publicadas de la app leen esa columna y no el array.
        if (fotos.length) fila.foto_url = fotos[0];
        if (lugar.tipo) fila.place_tipo = lugar.tipo;
        if (lugar.osmType && lugar.osmId != null) {
          fila.osm_type = lugar.osmType;
          fila.osm_id = lugar.osmId;
        }
        const { error } = await sb().from('resenas').insert(fila);
        // 23505 = ya había dejado una reseña aquí. Para quien mira la
        // pantalla no es un error: su reseña está puesta.
        if (error && error.code !== '23505') throw error;
      }

      // El voto solo se escribe aquí, al enviar o guardar la reseña. Si
      // falla no se le dice nada: el trigger `trg_sync_voto_resena_aprobada`
      // lo vuelve a poner al aprobarla.
      try {
        await sb().from('user_votes').upsert({
          user_id: usuario.id,
          place_name: lugar.nombre,
          place_key: clave,
          rating: rating,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,place_key' });
      } catch (_) { /* lo arregla el servidor al aprobar */ }

      // El mensaje se decide ANTES de recargar: después, `mia` ya existe y
      // una reseña nueva se anunciaría como si fuera un cambio. Si es nueva,
      // depende de lo que haya decidido el servidor, y eso solo se sabe al
      // recargarla.
      const nueva = !mia;
      const mensaje = mensajeDeGuardado(resultado);
      await refrescar();
      anunciar(nueva ? mensajeDeNueva(mia) : mensaje);
    } catch (_) {
      boton.disabled = false;
      aviso.textContent = 'No se ha podido enviar. Inténtalo más tarde.';
    }
  }

  // Lo mismo que `mensajeDeResenaNueva` en la app. Desde el 15-nov-2026 la
  // reseña sale al momento si pasa el filtro; las fotos esperan revisión.
  function mensajeDeNueva(fila) {
    if (!fila || fila.estado !== 'aprobada') {
      return '¡Gracias! Tu reseña se publicará en cuanto la revisemos.';
    }
    if (fila.fotosEnRevision === 1) {
      return '¡Gracias! Tu reseña ya está publicada. La foto se verá en cuanto la revisemos.';
    }
    if (fila.fotosEnRevision > 1) {
      return '¡Gracias! Tu reseña ya está publicada. Las fotos se verán en cuanto las revisemos.';
    }
    return '¡Gracias! Tu reseña ya está publicada.';
  }

  // Lo mismo que `_mensajeDeGuardado` en la app: importa afinarlo, porque
  // «se revisará» cuando ya está publicado hace dudar de si se guardó.
  function mensajeDeGuardado(resultado) {
    if (!mia) return '¡Gracias! Tu reseña se publicará en cuanto la revisemos.';
    if (resultado === 'aplicada') return 'Puntuación actualizada.';
    // Desde el 15-nov-2026 un cambio que pasa el filtro se aplica ya, como
    // en la app (docs/sql/ediciones_al_momento.sql).
    if (resultado === 'publicada') return 'Guardado. Tu reseña ya está actualizada.';
    if (resultado === 'publicada_fotos_en_revision') {
      return 'Guardado. Tu reseña ya está actualizada; las fotos nuevas se verán en cuanto las revisemos.';
    }
    if (resultado === 'edicion_en_revision') {
      return 'Guardado. Tu reseña sigue publicada y revisaremos el cambio.';
    }
    return 'Tus cambios se revisarán antes de publicarse.';
  }

  async function borrar(aviso, boton) {
    if (!window.confirm('Se borrará tu reseña y tu valoración de este sitio. No se puede deshacer.')) return;
    boton.disabled = true;
    aviso.textContent = 'Borrando…';
    try {
      // Solo la del negocio de ahora, como la app: la que se escribió cuando
      // el local era otro comparte clave, pero no es la que se está viendo.
      const { error } = await sb().from('resenas').delete()
        .eq('user_id', usuario.id).eq('place_key', clave)
        .eq('epoca_anterior', false);
      if (error) throw error;
      await sb().from('user_votes').delete()
        .eq('user_id', usuario.id).eq('place_key', clave);
      await refrescar();
      anunciar('Reseña eliminada.');
    } catch (_) {
      boton.disabled = false;
      aviso.textContent = 'No se ha podido borrar. Inténtalo más tarde.';
    }
  }

  // --- Apodo ----------------------------------------------------------------

  function cajaApodo(donde) {
    const caja = el('div', 'resena-apodo');
    caja.appendChild(el('p', 'resena-nota',
      'Las reseñas van firmadas con tu apodo. Elige el tuyo para poder publicar.'));
    const campo = document.createElement('input');
    campo.type = 'text';
    campo.className = 'resena-campo';
    campo.maxLength = 24;
    campo.placeholder = 'Tu apodo';
    campo.setAttribute('aria-label', 'Tu apodo');
    const estado = el('p', 'resena-nota', '');
    estado.setAttribute('role', 'status');
    const guardar = el('button', 'resena-btn primario', 'Guardar apodo');
    guardar.type = 'button';
    guardar.disabled = true;

    let espera = null;
    campo.addEventListener('input', () => {
      const v = campo.value.replace(/\s+/g, ' ').trim();
      clearTimeout(espera);
      if (!FORMATO_APODO.test(v)) {
        guardar.disabled = true;
        estado.textContent = v
          ? 'Entre 3 y 24 caracteres: letras, números, espacio, punto, guion o guion bajo'
          : '';
        return;
      }
      estado.textContent = 'Comprobando…';
      espera = setTimeout(async () => {
        try {
          const { data } = await sb().rpc('fn_comprobar_nombre_publico', { p_nombre: v });
          if (data === 'ok') {
            estado.textContent = 'Disponible';
            guardar.disabled = false;
          } else {
            guardar.disabled = true;
            // Los mismos textos que la app (`mensajeEstadoNombre` en
            // lib/utils/nombre_publico.dart): el apodo se elige desde las dos
            // y no puede decir cosas distintas según por dónde entres.
            estado.textContent = data === 'ocupado' ? 'Ya lo está usando otra persona'
              : data === 'reservado' ? 'Ese apodo está reservado, elige otro'
              : data === 'ofensivo' ? 'Ese apodo no se puede usar, elige otro'
              : data === 'espera' ? 'Ya lo cambiaste hace poco; podrás volver a cambiarlo más adelante'
              : 'Ese apodo no vale, prueba otro';
          }
        } catch (_) {
          // Sin respuesta no se sabe: que mande el guardado, que sí es
          // definitivo.
          estado.textContent = '';
          guardar.disabled = false;
        }
      }, 450);
    });

    guardar.addEventListener('click', async () => {
      const v = campo.value.replace(/\s+/g, ' ').trim();
      guardar.disabled = true;
      estado.textContent = 'Guardando…';
      try {
        const { data, error } = await sb().rpc('fn_guardar_nombre_publico', { p_nombre: v });
        if (error) throw error;
        if (data !== 'ok') {
          estado.textContent = data === 'ocupado' ? 'Ya lo está usando otra persona'
            : data === 'reservado' ? 'Ese apodo está reservado, elige otro'
            : data === 'ofensivo' ? 'Ese apodo no se puede usar, elige otro'
            : 'No se ha podido guardar ese apodo.';
          guardar.disabled = false;
          return;
        }
        apodo = v;
        pintar();
      } catch (_) {
        estado.textContent = 'No se ha podido guardar. Inténtalo más tarde.';
        guardar.disabled = false;
      }
    });

    caja.append(campo, estado, guardar);
    donde.appendChild(caja);
  }

  // --- Formulario -----------------------------------------------------------

  function selectorEstrellas(valor, alCambiar) {
    const caja = el('div', 'resena-estrellas');
    caja.setAttribute('role', 'radiogroup');
    caja.setAttribute('aria-label', 'Tu puntuación, de 1 a 5 estrellas');
    const botones = [];
    for (let i = 1; i <= 5; i++) {
      const b = el('button', 'resena-estrella', '★');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', i === 1 ? '1 estrella' : i + ' estrellas');
      b.addEventListener('click', () => {
        valor = i;
        pintarEstrellas();
        alCambiar(i);
      });
      botones.push(b);
      caja.appendChild(b);
    }
    function pintarEstrellas() {
      botones.forEach((b, idx) => {
        const puesta = idx < valor;
        b.classList.toggle('puesta', puesta);
        b.setAttribute('aria-checked', idx + 1 === valor ? 'true' : 'false');
      });
    }
    pintarEstrellas();
    return caja;
  }

  function tiraDeFotos(cuerpo, alCambiar) {
    const tira = el('div', 'resena-fotos-elegidas');
    function repintar() {
      tira.textContent = '';
      const todas = fotosSubidas.map((u) => ({ url: u, nueva: false }))
        .concat(fotosNuevas.map((f) => ({ file: f, nueva: true })));
      todas.forEach((f, i) => {
        const marco = el('div', 'resena-foto-marco');
        const img = document.createElement('img');
        img.alt = '';
        img.src = f.nueva ? URL.createObjectURL(f.file) : urlMiniatura(f.url);
        if (!f.nueva) {
          img.addEventListener('error', function () {
            if (img.getAttribute('src') !== f.url) img.src = f.url;
          }, { once: true });
        }
        const quitar = el('button', 'resena-foto-quitar', '×');
        quitar.type = 'button';
        quitar.setAttribute('aria-label', 'Quitar la foto ' + (i + 1));
        quitar.addEventListener('click', () => {
          if (f.nueva) fotosNuevas.splice(i - fotosSubidas.length, 1);
          else fotosSubidas.splice(i, 1);
          repintar();
          alCambiar();
        });
        marco.append(img, quitar);
        tira.appendChild(marco);
      });
      if (fotosSubidas.length + fotosNuevas.length < MAX_FOTOS) {
        const etiqueta = el('label', 'resena-foto-anadir');
        etiqueta.appendChild(el('span', null, '+ Foto'));
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        // El aviso se acepta una vez. Después de aceptar se vuelve a abrir
        // el selector; el segundo clic ya pasa sin diálogo.
        input.addEventListener('click', async (ev) => {
          if (!window.SeviFotos || window.SeviFotos.yaAceptada()) return;
          ev.preventDefault();
          if (await window.SeviFotos.asegurar()) input.click();
        });
        input.addEventListener('change', () => {
          const hueco = MAX_FOTOS - (fotosSubidas.length + fotosNuevas.length);
          Array.from(input.files || []).slice(0, hueco).forEach((f) => fotosNuevas.push(f));
          repintar();
          alCambiar();
        });
        etiqueta.appendChild(input);
        tira.appendChild(etiqueta);
      }
    }
    repintar();
    cuerpo.appendChild(tira);
  }

  function formulario(cuerpo) {
    // Las que tocó antes de entrar mandan sobre las que tenía.
    let rating = estrellasRecordadas() || (mia ? mia.rating : 0);
    const aviso = el('p', 'resena-aviso', '');
    aviso.setAttribute('role', 'status');

    if (mia) {
      const estado = el('p', 'resena-estado');
      if (mia.estado === 'pendiente') {
        estado.textContent = '⏳ Tu reseña está esperando revisión. Se publicará cuando la aprobemos.';
      } else if (mia.estado === 'rechazada') {
        estado.textContent = mia.motivo
          ? '✖ No se ha publicado: ' + mia.motivo
          : '✖ No se ha publicado.';
        estado.classList.add('malo');
      } else if (mia.edicionPendiente) {
        estado.textContent = '⏳ Tu reseña está publicada y tu último cambio espera revisión.';
      } else if (mia.fotosEnRevision > 0) {
        estado.textContent = mia.fotosEnRevision === 1
          ? '✔ Tu reseña está publicada. La foto se verá en cuanto la revisemos.'
          : '✔ Tu reseña está publicada. Las fotos se verán en cuanto las revisemos.';
        estado.classList.add('bueno');
      } else {
        estado.textContent = '✔ Tu reseña está publicada.';
        estado.classList.add('bueno');
      }
      cuerpo.appendChild(estado);
    }

    const enviarBtn = el('button', 'resena-btn primario', mia ? 'Guardar cambios' : 'Enviar reseña');
    enviarBtn.type = 'button';
    enviarBtn.disabled = rating < 1;

    cuerpo.appendChild(selectorEstrellas(rating, (v) => {
      rating = v;
      enviarBtn.disabled = v < 1;
    }));

    const texto = document.createElement('textarea');
    texto.className = 'resena-campo';
    texto.rows = 4;
    texto.maxLength = MAX_COMENTARIO;
    texto.placeholder = '¿Qué tal está? (opcional)';
    texto.setAttribute('aria-label', 'Tu reseña, opcional');
    if (mia) texto.value = mia.comentario || '';
    cuerpo.appendChild(texto);

    tiraDeFotos(cuerpo, () => { /* nada más que hacer: se suben al enviar */ });

    const acciones = el('div', 'resena-acciones');
    acciones.appendChild(enviarBtn);
    if (mia) {
      const borrarBtn = el('button', 'resena-btn', 'Eliminar');
      borrarBtn.type = 'button';
      borrarBtn.classList.add('peligro');
      borrarBtn.addEventListener('click', () => borrar(aviso, borrarBtn));
      acciones.appendChild(borrarBtn);
    }
    cuerpo.appendChild(acciones);

    enviarBtn.addEventListener('click', () => {
      if (rating < 1) return;
      enviar(rating, texto.value.trim(), aviso, enviarBtn);
    });

    cuerpo.appendChild(aviso);
    cuerpo.appendChild(el('p', 'resena-nota',
      mia && mia.estado === 'aprobada'
        ? 'Los cambios se publican al momento; las fotos nuevas, en cuanto las revisemos.'
        : 'Normalmente tu reseña se publica al momento; las fotos, cuando las revisemos. Hasta 3 fotos.'));
  }

  // --- Pintado de la sección ------------------------------------------------

  function pintar() {
    if (!seccion) return;
    const cuerpo = seccion.querySelector('.tu-resena-cuerpo');
    cuerpo.textContent = '';
    seccion.querySelector('h2').textContent = mia ? 'Tu reseña' : '¿Has estado aquí? Valóralo';

    if (!usuario) {
      // Las estrellas se ven igual sin sesión: entrar se pide al tocar una y
      // al volver sigue puesta, como en la app (31-dic-2026).
      cuerpo.appendChild(selectorEstrellas(0, (v) => {
        recordarEstrellas(v);
        entrar();
      }));
      cuerpo.appendChild(el('p', 'resena-nota', 'Basta con tocar una. Se entra con Google.'));
      return;
    }
    if (!apodo) { cajaApodo(cuerpo); return; }
    formulario(cuerpo);
  }

  function anunciar(texto) {
    const aviso = seccion && seccion.querySelector('.resena-aviso');
    if (aviso) aviso.textContent = texto;
  }

  async function refrescar() {
    // Ya se ha enviado o borrado: lo que tocó antes de entrar no vuelve.
    try { sessionStorage.removeItem(CLAVE_ESTRELLAS); } catch (_) { /* nada */ }
    await cargarMia();
    pintar();
    // La nota media y la lista pública cambian con lo que acaba de pasar.
    if (window.SeviFicha && window.SeviFicha.recargarOpiniones) {
      window.SeviFicha.recargarOpiniones();
    }
  }

  // --- «Me gusta» en las reseñas de los demás ------------------------------

  // La llama la ficha al pintar cada reseña pública. Sin sesión no se ofrece
  // (sin `user_id` no hay forma de impedir diez votos de la misma persona) y
  // en la propia tampoco: la RLS la rechaza.
  function botonUtil(fila) {
    if (!usuario || fila.es_mia) return null;
    let puesto = fila.yo_util === true;
    let cuantos = Number(fila.utiles_count) || 0;
    const b = el('button', 'resena-util-btn');
    b.type = 'button';
    // Corazón en SVG y no un carácter: Inter no trae ♥/♡ y el sistema lo
    // pintaría como emoji o con otra fuente, distinto en cada móvil.
    const NS = 'http://www.w3.org/2000/svg';
    const icono = document.createElementNS(NS, 'svg');
    icono.setAttribute('viewBox', '0 0 24 24');
    icono.setAttribute('width', '14');
    icono.setAttribute('height', '14');
    icono.setAttribute('aria-hidden', 'true');
    const corazon = document.createElementNS(NS, 'path');
    corazon.setAttribute('d',
      'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 ' +
      '4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 ' +
      '16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 ' +
      '11.54L12 21.35z');
    corazon.setAttribute('stroke', 'currentColor');
    corazon.setAttribute('stroke-width', '2');
    corazon.setAttribute('stroke-linejoin', 'round');
    icono.appendChild(corazon);
    const texto = el('span');
    b.append(icono, texto);
    function repintar() {
      texto.textContent =
        'Me gusta' + (cuantos > 0 ? ' · ' + cuantos : '');
      corazon.setAttribute('fill', puesto ? 'currentColor' : 'none');
      b.classList.toggle('marcado', puesto);
      b.setAttribute('aria-pressed', puesto ? 'true' : 'false');
      b.setAttribute('aria-label', cuantos === 1
        ? 'Le gusta a 1 persona' : 'Le gusta a ' + cuantos + ' personas');
    }
    repintar();
    b.addEventListener('click', async () => {
      // Se pinta antes de que el servidor conteste y se deshace si falla:
      // es lo mismo que hace la app.
      const estaba = puesto;
      puesto = !estaba;
      cuantos += estaba ? -1 : 1;
      repintar();
      if (!estaba) window.sevitimeLugares.latir(icono);
      try {
        if (estaba) {
          const { error } = await sb().from('resenas_utiles').delete()
            .eq('resena_id', fila.id).eq('user_id', usuario.id);
          if (error) throw error;
        } else {
          const { error } = await sb().from('resenas_utiles')
            .insert({ resena_id: fila.id, user_id: usuario.id });
          // 23505 = ya lo había votado: su voto está puesto.
          if (error && error.code !== '23505') throw error;
        }
      } catch (_) {
        puesto = estaba;
        cuantos += estaba ? 1 : -1;
        repintar();
      }
    });
    return b;
  }

  // --- Denunciar la reseña de otra persona ----------------------------------

  // La misma lista que `MotivoDenunciaResena` en la app y que el CHECK de
  // `denuncias_resena`: si se añade un motivo, va en los tres sitios.
  const MOTIVOS_DENUNCIA = [
    ['ofensiva', 'Insulta o falta al respeto'],
    ['datos_personales', 'Da datos de otra persona'],
    ['falsa', 'Es falsa o no ha estado aquí'],
    ['otro_sitio', 'Habla de otro sitio'],
    ['spam', 'Publicidad o spam'],
    ['otro', 'Otra cosa'],
  ];

  // Como denunciar un perfil (perfil/denunciar.js): pide cuenta y no se
  // cuenta nunca en qué quedó. Desde el 15-nov-2026 las reseñas se publican
  // al momento, y esto es lo que deja avisar de una que no debería estar.
  function abrirDenuncia(fila, aviso) {
    const d = el('dialog', 'aceptacion-fotos denuncia-perfil');
    d.appendChild(el('h2', null, 'Denunciar esta reseña'));
    d.appendChild(el('p', null,
      'Lo revisa una persona de SeviTime. No se le dice a nadie que has '
      + 'denunciado, ni quién.'));
    const form = el('form');
    MOTIVOS_DENUNCIA.forEach(function (m, i) {
      const linea = el('label', 'denuncia-motivo');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'motivo';
      radio.value = m[0];
      if (i === 0) radio.required = true;
      linea.append(radio, el('span', null, m[1]));
      form.appendChild(linea);
    });
    const notas = document.createElement('textarea');
    notas.maxLength = 500;
    notas.rows = 3;
    notas.placeholder = 'Cuéntalo si hace falta (opcional)';
    notas.className = 'denuncia-notas';
    notas.setAttribute('aria-label', 'Detalles de la denuncia (opcional)');
    form.appendChild(notas);
    const acciones = el('div', 'aceptacion-fotos-acciones');
    const cancelar = el('button', null, 'Cancelar');
    cancelar.type = 'button';
    const mandar = el('button', 'primario', 'Enviar denuncia');
    mandar.type = 'submit';
    acciones.append(cancelar, mandar);
    form.appendChild(acciones);
    d.appendChild(form);
    cancelar.addEventListener('click', function () { d.close(); });

    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const marcado = form.querySelector('input[name="motivo"]:checked');
      if (!marcado || !sb()) return;
      mandar.disabled = true;
      cancelar.disabled = true;
      let texto;
      try {
        const { data, error } = await sb().rpc('fn_denunciar_resena', {
          p_resena_id: fila.id,
          p_motivo: marcado.value,
          p_notas: notas.value.trim() || null,
        });
        if (error) throw error;
        if (data && data.ok) texto = 'Gracias. Una persona de SeviTime lo va a revisar.';
        else if (data && data.error === 'limite_dia') texto = 'Has denunciado mucho hoy. Prueba mañana.';
        else if (data && data.error === 'sin_cuenta') texto = 'Hace falta iniciar sesión.';
        else if (data && (data.error === 'es_tuya' || data.error === 'sin_resena')) texto = 'Esta reseña no se puede denunciar.';
        else texto = 'No se ha podido enviar. Inténtalo más tarde.';
      } catch (_) {
        texto = 'No se ha podido enviar. Inténtalo más tarde.';
      }
      d.close();
      aviso.textContent = texto;
    });

    document.body.appendChild(d);
    d.addEventListener('close', function () { d.remove(); });
    d.showModal();
  }

  // La llama la ficha al pintar cada reseña pública. En la propia no sale.
  // Sin sesión sí, como en la app: al pulsarlo se pide entrar.
  function botonDenunciar(fila) {
    if (fila.es_mia || fila.id == null) return null;
    const caja = el('span', 'resena-denunciar-caja');
    const b = el('button', 'resena-denunciar', 'Denunciar');
    b.type = 'button';
    b.setAttribute('aria-label', 'Denunciar esta reseña');
    const aviso = el('span', 'resena-denunciar-aviso', '');
    aviso.setAttribute('role', 'status');
    b.addEventListener('click', function () {
      if (!usuario) {
        aviso.textContent = 'Entra con Google para denunciar una reseña.';
        entrar();
        return;
      }
      abrirDenuncia(fila, aviso);
    });
    caja.append(b, aviso);
    return caja;
  }

  // Bloquear a quien escribió una reseña. La misma función de la app
  // (`fn_bloquear('resena', id)`, docs/sql/bloquear_personas.sql).
  function botonBloquear(fila) {
    if (fila.es_mia || fila.id == null) return null;
    const caja = el('span', 'resena-denunciar-caja');
    const b = el('button', 'resena-denunciar', 'Bloquear');
    b.type = 'button';
    b.setAttribute('aria-label', 'Bloquear a quien escribió esta reseña');
    const aviso = el('span', 'resena-denunciar-aviso', '');
    aviso.setAttribute('role', 'status');
    b.addEventListener('click', async function () {
      if (!usuario) {
        aviso.textContent = 'Entra con Google para bloquear a alguien.';
        entrar();
        return;
      }
      if (!window.SeviBloqueo) return;
      b.disabled = true;
      const quien = (fila.nombre_publico || '').trim();
      const nombre = quien && quien !== 'Usuario de SeviTime' ? quien : null;
      const hecho = await window.SeviBloqueo.bloquear('resena', String(fila.id), nombre);
      if (hecho) {
        if (window.SeviFicha && window.SeviFicha.recargarOpiniones) {
          window.SeviFicha.recargarOpiniones();
        }
      } else {
        b.disabled = false;
      }
    });
    caja.append(b, aviso);
    return caja;
  }

  // --- Arranque -------------------------------------------------------------

  function montar(donde) {
    seccion = el('section', 'tu-resena');
    seccion.id = 'tu-resena';
    seccion.appendChild(el('h2', null, '¿Has estado aquí? Valóralo'));
    seccion.appendChild(el('div', 'tu-resena-cuerpo'));
    donde.appendChild(seccion);
  }

  window.SeviResena = {
    botonBloquear,
    // La ficha llama a esto cuando ya sabe qué sitio es.
    iniciar(datos, donde) {
      lugar = datos;
      clave = datos.clave;
      montar(donde);
      pintar();

      // Quién era la última vez. Empieza en `false` —no en `null`— para que
      // el primer aviso «no hay sesión» no se confunda con un repetido.
      let ultimoId = false;
      async function cambioDeSesion(user) {
        const id = user ? user.id : null;
        if (id === ultimoId) return;  // la misma noticia dos veces
        const primeraVez = ultimoId === false;
        ultimoId = id;
        usuario = user;
        await cargarApodo();
        await cargarMia();
        pintar();
        // Con sesión, la lista pública se pide otra vez: solo entonces el
        // servidor puede decir cuáles son tuyas y a cuáles ya diste «me gusta».
        // Si lo primero que se sabe es que NO hay sesión, no hay nada que
        // volver a pedir: la ficha ya la está cargando con la clave pública.
        if (primeraVez && !user) return;
        if (window.SeviFicha && window.SeviFicha.recargarOpiniones) {
          window.SeviFicha.recargarOpiniones();
        }
      }

      window.SEVI.onAuth.push(cambioDeSesion);
      // Y además se pregunta: `auth.js` puede haber resuelto la sesión antes
      // de que esta ficha supiera qué sitio es, y entonces el aviso de
      // arriba ya habría pasado. `cambioDeSesion` ignora el repetido.
      const cliente = sb();
      if (cliente) {
        cliente.auth.getSession()
          .then((r) => cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null))
          .catch(() => {});
      }
    },
    botonUtil,
    botonDenunciar,
    get haySesion() { return Boolean(usuario); },
  };
})();
