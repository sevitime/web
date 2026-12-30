// Crear un plan desde la web: `/plan/crear/`.
//
// Gemela de `CrearPlanScreen` en la app: qué, cuándo, de uno a tres sitios y,
// si ya hay amigos, a quién invitar. Pide cuenta (y nombre en el perfil y las
// normas, como «Ir con amigos» en la app). Las reglas viven en el servidor
// (`docs/sql/planes.sql`); al crearlo se abre su página para mandar el enlace.
(function () {
  'use strict';

  const { SEVILLA, colorFor, emojiFor, labelFor, normalizar, metros, claveDe, cargar } = window.sevitimeLugares;
  const $ = (id) => document.getElementById(id);
  const MAX_SITIOS = 3;

  let usuario = null;
  let ultimoUsuario;
  let catalogo = null;
  let cargandoCatalogo = false;
  let amigos = [];
  const sitios = [];
  const seleccionAmigos = new Set();
  let enviando = false;
  let prefillHecho = false;

  const sb = () => window.SEVI && window.SEVI.sb;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function avisar(texto) {
    $('aviso').textContent = texto;
  }

  function conSupabase(fn) {
    if (sb()) { fn(); return; }
    if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(fn);
  }

  function entrar() {
    conSupabase(function () {
      sb().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname + window.location.search,
        },
      });
    });
  }

  function mensajeError(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message[0].toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido crear el plan. Inténtalo de nuevo.';
  }

  // --- Fecha propuesta -----------------------------------------------------

  function dos(n) { return String(n).padStart(2, '0'); }

  function ymd(d) {
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }

  function ponerFechaPropuesta() {
    const ahora = new Date();
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 21, 0, 0, 0);
    const propuesta = hoy.getTime() - ahora.getTime() >= 2 * 3600000
      ? hoy
      : new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 21, 0, 0, 0);
    $('f-dia').value = ymd(propuesta);
    $('f-hora').value = '21:00';
    const min = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const max = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 59);
    $('f-dia').min = ymd(min);
    $('f-dia').max = ymd(max);
  }

  // --- Ideas ---------------------------------------------------------------

  // Las mismas que `ideasPlan` en la app: un toque pone el nombre.
  const IDEAS = [['🍢', 'Tapas'], ['🍺', 'Cervezas'], ['☕', 'Café'],
    ['🍽️', 'Cena'], ['🚶', 'Paseo'], ['🎵', 'Concierto']];

  function marcarIdea() {
    const puesta = $('f-titulo').value.trim();
    for (const b of $('ideas').children) {
      b.setAttribute('aria-pressed', String(b.dataset.idea === puesta));
    }
  }

  function pintarIdeas() {
    for (const [emoji, nombre] of IDEAS) {
      const b = el('button', 'idea');
      b.type = 'button';
      b.dataset.idea = nombre;
      const dibujo = el('span', null, emoji + ' ');
      dibujo.setAttribute('aria-hidden', 'true');
      b.append(dibujo, document.createTextNode(nombre));
      b.addEventListener('click', () => {
        $('f-titulo').value = nombre;
        marcarIdea();
      });
      $('ideas').appendChild(b);
    }
    $('f-titulo').addEventListener('input', marcarIdea);
    marcarIdea();
  }

  // Sin nombre, el plan se llama como el sitio, igual que en la app.
  function nombrePorDefecto(sitio) {
    const letras = [...('Vamos a ' + sitio)];
    return letras.length <= 60 ? letras.join('') : letras.slice(0, 59).join('') + '…';
  }

  // --- Sitios --------------------------------------------------------------

  async function asegurarCatalogo() {
    if (catalogo || cargandoCatalogo) return;
    cargandoCatalogo = true;
    try { catalogo = await cargar(); } catch (_) { catalogo = null; } finally { cargandoCatalogo = false; }
  }

  function relevancia(nombre, q) {
    const n = normalizar(nombre);
    if (n === q) return 0;
    const palabras = n.split(/[\s,.\-–()]+/);
    if (palabras.indexOf(q) >= 0) return 1;
    if (palabras.some((w) => w.startsWith(q))) return 2;
    return 3;
  }

  function anadirSitio(p) {
    if (sitios.length >= MAX_SITIOS) {
      avisar('Un plan lleva como mucho tres sitios.');
      return;
    }
    const clave = claveDe(p.lat, p.lon);
    if (sitios.some((s) => s.place_key === clave)) {
      avisar('Ese sitio ya está en el plan.');
      return;
    }
    sitios.push({ place_key: clave, nombre: p.nombre, lat: p.lat, lon: p.lon, tipo: p.tipo });
    avisar('');
    pintarSitios();
  }

  function pintarSitios() {
    const ul = $('sitios');
    ul.textContent = '';
    sitios.forEach((s, i) => {
      const li = el('li');
      const nombre = el('span', null, (emojiFor(s.tipo) ? emojiFor(s.tipo) + ' ' : '') + s.nombre);
      const quitar = el('button', 'quitar', '✕');
      quitar.type = 'button';
      quitar.setAttribute('aria-label', 'Quitar ' + s.nombre);
      quitar.addEventListener('click', () => {
        sitios.splice(i, 1);
        pintarSitios();
      });
      li.append(nombre, quitar);
      ul.appendChild(li);
    });
    if (sitios.length === 1) {
      const li = el('li');
      li.style.border = 'none';
      li.style.padding = '0';
      li.style.color = 'var(--tenue)';
      li.style.fontSize = 'var(--t-etiqueta)';
      li.textContent = 'Con un solo sitio no hay votación: ya queda decidido.';
      ul.appendChild(li);
    }
  }

  function pintarResultados(lista) {
    const ul = $('resultados');
    ul.textContent = '';
    lista.forEach((p) => {
      const li = el('li');
      const b = el('button', 'resultado');
      b.type = 'button';
      const punto = el('span', 'punto');
      punto.style.width = '28px';
      punto.style.height = '28px';
      punto.style.flex = '0 0 auto';
      punto.style.borderRadius = '8px';
      punto.style.display = 'inline-flex';
      punto.style.alignItems = 'center';
      punto.style.justifyContent = 'center';
      punto.style.background = colorFor(p.tipo);
      punto.textContent = emojiFor(p.tipo);
      const texto = el('span');
      texto.appendChild(el('span', 'r-nombre', p.nombre));
      texto.appendChild(el('span', 'r-meta', labelFor(p.tipo)));
      b.append(punto, texto);
      b.addEventListener('click', () => {
        anadirSitio(p);
        $('f-buscar').value = '';
        ul.textContent = '';
        $('f-buscar').focus();
      });
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  $('f-buscar').addEventListener('input', async () => {
    const q = normalizar($('f-buscar').value);
    if (q.length < 2) { $('resultados').textContent = ''; return; }
    await asegurarCatalogo();
    if (!catalogo) return;
    const ya = new Set(sitios.map((s) => s.place_key));
    const encontrados = catalogo
      .filter((p) => normalizar(p.nombre).includes(q))
      .filter((p) => !ya.has(claveDe(p.lat, p.lon)))
      .map((p) => ({ p, d: metros(SEVILLA, p), r: relevancia(p.nombre, q) }))
      .sort((a, b) => a.r - b.r || a.d - b.d)
      .slice(0, 10)
      .map((x) => x.p);
    pintarResultados(encontrados);
  });

  async function aplicarPrefill() {
    if (prefillHecho) return;
    prefillHecho = true;
    let params;
    try { params = new URLSearchParams(location.search); } catch (_) { return; }
    const clave = params.get('k') || '';
    const titulo = (params.get('titulo') || '').trim();
    if (titulo && !$('f-titulo').value) {
      $('f-titulo').value = titulo.slice(0, 60);
      marcarIdea();
    }
    const amigosParam = (params.get('amigos') || '').split(',')
      .map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
    if (amigosParam.length) {
      const ids = new Set(amigos.map((a) => a.id));
      amigosParam.forEach((id) => { if (ids.has(id)) seleccionAmigos.add(id); });
      pintarAmigos();
      actualizarBoton();
    }
    if (params.get('hoy') === '1') {
      // La misma propuesta que `horaParaHoy` en la app: a las 21:00 si da
      // tiempo a avisar; si no, dentro de una hora, al cuarto siguiente.
      const ahora = new Date();
      const nueve = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 21, 0, 0, 0);
      let cuando;
      if (nueve.getTime() - ahora.getTime() >= 2 * 3600000) {
        cuando = nueve;
      } else {
        const cuarto = Math.ceil(ahora.getMinutes() / 15) * 15;
        cuando = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(),
          ahora.getHours() + 1, cuarto, 0, 0);
      }
      $('f-dia').value = ymd(cuando);
      $('f-hora').value = dos(cuando.getHours()) + ':' + dos(cuando.getMinutes());
    }
    if (!clave) return;
    await asegurarCatalogo();
    if (!catalogo) return;
    const p = catalogo.find((x) => claveDe(x.lat, x.lon) === clave);
    if (p) anadirSitio(p);
  }

  // --- Amigos --------------------------------------------------------------

  function pintarAmigos() {
    const caja = $('amigos-caja');
    const lista = $('amigos-lista');
    lista.textContent = '';
    if (!amigos.length) { caja.hidden = true; return; }
    caja.hidden = false;
    amigos.forEach((a) => {
      const etiqueta = el('label', 'amigo-opcion');
      const casilla = el('input');
      casilla.type = 'checkbox';
      casilla.value = String(a.id);
      casilla.checked = seleccionAmigos.has(a.id);
      casilla.addEventListener('change', () => {
        if (casilla.checked) seleccionAmigos.add(a.id);
        else seleccionAmigos.delete(a.id);
        actualizarBoton();
      });
      etiqueta.append(casilla, document.createTextNode(a.nombre));
      lista.appendChild(etiqueta);
    });
  }

  function actualizarBoton() {
    const b = $('btn-crear');
    if (!b) return;
    b.textContent = enviando ? 'Creando…' : (seleccionAmigos.size ? 'Crear e invitar' : 'Crear y mandar');
  }

  async function cargarAmigos() {
    amigos = [];
    if (!usuario || !sb()) return;
    try {
      const { data, error } = await sb().rpc('fn_mis_amigos');
      if (error) throw error;
      amigos = (data || []).filter((a) => a && a.estado === 'amigos');
    } catch (_) { amigos = []; }
    pintarAmigos();
    actualizarBoton();
  }

  // --- Sesión --------------------------------------------------------------

  async function actualizarSesion(user) {
    const uid = user ? user.id : null;
    if (uid === ultimoUsuario) return;
    ultimoUsuario = uid;
    usuario = user || null;
    if (!usuario) {
      $('form').hidden = true;
      $('aviso-perfil').hidden = true;
      $('aviso-login').hidden = false;
      return;
    }
    $('aviso-login').hidden = true;
    conSupabase(async function () {
      const cliente = sb();
      if (!cliente) return;
      let nombre = null;
      try {
        const { data, error } = await cliente.rpc('fn_mi_perfil');
        if (error) throw error;
        const fila = Array.isArray(data) ? data[0] : data;
        nombre = fila && fila.nombre_publico;
      } catch (_) { /* sin saberlo no se inventa */ }
      if (!nombre) {
        $('form').hidden = true;
        $('aviso-login').hidden = true;
        const caja = $('aviso-perfil');
        caja.hidden = false;
        caja.textContent = '';
        if (window.SeviApodo) {
          const meta = (usuario && usuario.user_metadata) || {};
          window.SeviApodo.montar(caja, {
            intro: 'Para crear un plan elige antes tu apodo: así queda firmado y tus amigos te reconocen.',
            nombreGoogle: meta.full_name || meta.name || null,
            alGuardar: function () {
              ultimoUsuario = null;
              actualizarSesion(usuario);
            },
          });
        } else {
          const p = document.createElement('p');
          p.textContent = 'Elige antes tu apodo en Tu perfil y vuelve a esta página para crear el plan.';
          caja.appendChild(p);
        }
        return;
      }
      $('aviso-perfil').hidden = true;
      $('form').hidden = false;
      await cargarAmigos();
      await aplicarPrefill();
      actualizarBoton();
    });
  }

  // --- Envío ---------------------------------------------------------------

  $('btn-login').addEventListener('click', entrar);

  $('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (enviando) return;
    if (!sitios.length) { avisar('Añade al menos un sitio.'); $('f-buscar').focus(); return; }
    const titulo = $('f-titulo').value.trim() || nombrePorDefecto(sitios[0].nombre);
    const dia = $('f-dia').value;
    const hora = $('f-hora').value;
    if (!dia || !hora) { avisar('Elige el día y la hora.'); return; }
    const [y, m, d] = dia.split('-').map(Number);
    const [hh, mm] = hora.split(':').map(Number);
    const cuando = new Date(y, m - 1, d, hh, mm, 0, 0);
    if (!(cuando.getTime() > Date.now())) { avisar('Esa hora ya ha pasado.'); return; }
    if (!usuario || !sb()) { avisar('Entra con Google para crear un plan.'); return; }
    if (window.SeviNormas && !(await window.SeviNormas.asegurar())) return;

    enviando = true;
    const boton = $('btn-crear');
    boton.disabled = true;
    actualizarBoton();
    avisar('Creando el plan…');
    try {
      const { data, error } = await sb().rpc('fn_crear_plan', {
        p_titulo: titulo,
        p_cuando: cuando.toISOString(),
        p_opciones: sitios.map((s) => ({
          place_key: s.place_key, nombre: s.nombre, lat: s.lat, lon: s.lon,
        })),
        p_nota: $('f-nota').value.trim() || null,
      });
      if (error) throw error;
      const id = data;
      if (seleccionAmigos.size) {
        try {
          const { error: errInv } = await sb().rpc('fn_invitar_a_plan', {
            p_id: id, p_amigos: [...seleccionAmigos],
          });
          if (errInv) throw errInv;
        } catch (_) {
          try {
            sessionStorage.setItem('sevi-plan-aviso',
              'El plan está creado, pero no se ha podido invitar. Prueba otra vez desde él.');
          } catch (_e) { /* nada */ }
        }
      }
      location.href = '/plan/?p=' + encodeURIComponent(id) + '&nuevo=1';
    } catch (e) {
      enviando = false;
      boton.disabled = false;
      actualizarBoton();
      avisar(mensajeError(e));
    }
  });

  ponerFechaPropuesta();
  pintarIdeas();
  actualizarBoton();

  if (window.SEVI) {
    window.SEVI.onAuth.push(actualizarSesion);
    if (window.SEVI.sb) {
      window.SEVI.sb.auth.getSession()
        .then((r) => actualizarSesion(r && r.data && r.data.session ? r.data.session.user : null))
        .catch(() => {});
    }
  }
  actualizarSesion(null);
})();
