// Avisos push en la web, para la web instalada en la pantalla de inicio.
//
// Por qué: en iPhone no hay app, y la web añadida a la pantalla de inicio es
// la forma de tenerla. Pero sin avisos nadie vuelve: lo que trae a la gente de
// vuelta es el aviso de los planes del fin de semana y el de las respuestas a
// lo suyo. En iOS los avisos web **solo** funcionan si la web está añadida a
// la pantalla de inicio (desde iOS 16.4), así que aquí se explica eso cuando
// toca en vez de ofrecer un botón que no haría nada.
//
// Cómo, y es lo que ahorra media aplicación: los avisos de la web usan
// **Firebase Cloud Messaging, el mismo que la app**. El token que da el
// navegador se guarda en la **misma tabla** (`push_tokens`, por
// `fn_registrar_push_token`, con `plataforma = 'web'`), así que **todo lo que
// ya manda avisos los manda también a la web** —moderación, respuestas a lo
// tuyo, el aviso semanal— sin tocar ni la función de envío ni el registro de
// envíos.
//
// Decisiones:
//
//  * **No pide cuenta** (27-dic-2026, lo decidió Selu): como en la app, los
//    planes del finde, las novedades y los avisos de Sevilla van al aparato.
//    Lo de los amigos y lo que se aporta sí la necesita, y se dice. Al entrar
//    después, la fila se vuelve a apuntar y el servidor le pone la cuenta
//    (`auth.uid()`). El `device_id` es de ESTE navegador y nunca el de la
//    cuenta: ver `idDeAparato` en `auth.js`.
//  * **Nada de Firebase se descarga hasta que se pulsa.** Los dos scripts de
//    gstatic.com son el único tercero que entra por esta vía, y solo para
//    quien enciende los avisos.
//  * **Sin configuración, no existe.** Mientras `/avisos-config.json` no
//    tenga `apiKey`, `appId` y `vapidKey`, la tarjeta no se pinta: es mejor
//    que no haya nada que un interruptor que falla.
(function () {
  'use strict';

  const VERSION_SDK = '10.14.1';
  const SUPABASE_URL = 'https://kdqiwhvtovafugpcrumf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  const sb = () => window.SEVI && window.SEVI.sb;

  let config = null;
  let usuario = null;
  let seccion = null;
  let activo = false;
  let trabajando = false;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function soportado() {
    return 'serviceWorker' in navigator && 'PushManager' in window &&
      'Notification' in window;
  }

  // En iOS los avisos web solo existen dentro de la web instalada. Fuera de
  // ahí, Safari ni siquiera deja pedir el permiso.
  function esIOSsinInstalar() {
    const io = window.SeviIOS;
    return Boolean(io && io.es && !io.instalada);
  }

  function conSupabase(fn) {
    if (sb()) { fn(); return; }
    if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(fn);
  }

  function entrar() {
    conSupabase(function () {
      sb().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href },
      });
    });
  }

  // --- Supabase ------------------------------------------------------------

  function token() {
    const c = sb();
    if (!c) return Promise.resolve(null);
    return c.auth.getSession()
      .then((r) => (r && r.data && r.data.session ? r.data.session.access_token : null))
      .catch(() => null);
  }

  // El id de ESTE navegador, no el de la cuenta: ver `idDeAparato` en
  // `auth.js` para el porqué, que no es evidente.
  function aparato() {
    return window.SEVI.idDeAparato();
  }

  async function rpc(nombre, cuerpo) {
    const t = await token();
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/' + nombre, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + (t || SUPABASE_KEY),
        'Content-Type': 'application/json',
        // Obligatoria: sin ella estas funciones se van en silencio con un
        // 200 y no guardan nada. Tiene que valer lo mismo que el
        // `p_device_id` que se manda en el cuerpo.
        'x-device-id': aparato(),
      },
      body: JSON.stringify(cuerpo),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  }

  // --- Firebase, solo cuando hace falta ------------------------------------

  async function pedirToken() {
    const [{ initializeApp }, { getMessaging, getToken }] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/' + VERSION_SDK + '/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/' + VERSION_SDK + '/firebase-messaging.js'),
    ]);
    const app = initializeApp({
      apiKey: config.apiKey,
      projectId: config.projectId,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId,
    });
    // El worker es el nuestro, que también recibe los avisos: ver `sw.js`.
    await navigator.serviceWorker.register('/sw.js');
    const registro = await navigator.serviceWorker.ready;
    return getToken(getMessaging(app), {
      vapidKey: config.vapidKey,
      serviceWorkerRegistration: registro,
    });
  }

  async function registrar() {
    const tk = await pedirToken();
    if (!tk) throw new Error('sin token');
    await rpc('fn_registrar_push_token', {
      p_device_id: aparato(),
      p_token: tk,
      p_plataforma: 'web',
      p_version: 'web',
    });
    const cuenta = (await token()) ? '1' : '0';
    try {
      localStorage.setItem('sevi-avisos-dia', String(Date.now()));
      localStorage.setItem('sevi-avisos-cuenta', cuenta);
    } catch (_) {}
  }

  // El navegador cambia de token sin avisar (iOS, sobre todo). `nav.js` trae
  // este fichero cada dos semanas a quien los tiene encendidos, y aquí se
  // vuelve a apuntar; también al entrar quien los encendió sin cuenta. Si se
  // apuntó con cuenta y ahora no hay sesión, no: la fila la perdería.
  function conCuentaApuntada() {
    // Lo de antes del 27-dic-2026 no llevaba esta marca, y pedía cuenta.
    try { return localStorage.getItem('sevi-avisos-cuenta') !== '0'; } catch (_) { return true; }
  }

  async function renovar() {
    if (!soportado() || !recordado() || Notification.permission !== 'granted') return;
    if (conCuentaApuntada() && !(await token())) return;
    try {
      config = config || await (await fetch('/avisos-config.json')).json();
      await registrar();
    } catch (_) { /* a la próxima */ }
  }

  // --- Encender y apagar ---------------------------------------------------

  async function encender(aviso) {
    if (trabajando) return;
    trabajando = true;
    aviso.textContent = 'Pidiendo permiso…';
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        aviso.textContent = permiso === 'denied'
          ? 'Los avisos están bloqueados para esta web en los ajustes de tu navegador.'
          : 'Sin permiso no se pueden mandar avisos.';
        trabajando = false;
        pintar(aviso.textContent);
        return;
      }
      await registrar();
      activo = true;
      recordar(true);
      // Lo que dice la tarjeta antes de pulsar: van encendidos y se quitan de
      // uno en uno. «Novedades» no se nombra, así que nace apagado.
      await guardarOpciones({ planes: true, ciudad: true, rutas: true, amigos: true, novedades: false });
      pintar('Avisos activados.');
    } catch (_) {
      pintar('No se han podido activar. Inténtalo más tarde.');
    } finally {
      trabajando = false;
    }
  }

  async function apagar() {
    if (trabajando) return;
    trabajando = true;
    try {
      await rpc('fn_baja_push_token', { p_device_id: aparato() });
      activo = false;
      recordar(false);
      pintar('Avisos desactivados.');
    } catch (_) {
      pintar('No se han podido desactivar. Inténtalo más tarde.');
    } finally {
      trabajando = false;
    }
  }

  // Los mismos interruptores que la app (`notifications_settings_section.dart`)
  // y sus mismas funciones; `true` es que necesita cuenta. Falta «Incidencias de Cercanías», que va por las
  // paradas con estrella.
  const OPCIONES = [
    ['planes', 'Planes del finde', 'Los jueves, los planes del fin de semana'],
    ['novedades', 'Novedades de la semana', 'Los viernes, lo nuevo en «Qué pasa»'],
    ['ciudad', 'Avisos de Sevilla', 'Cortes de tráfico, huelgas y alertas'],
    ['amigos', 'Tus amigos', 'Solicitudes, planes, listas y lo que le dicen a tus fotos', true],
    ['rutas', 'Rutas de tu gente', 'Cuando un amigo publica una', true],
  ];

  function opciones() {
    // Quien los encendió antes del 27-dic-2026 tiene los del servidor de serie.
    const serie = { planes: planesRecordado(), ciudad: true, rutas: true, amigos: true, novedades: false };
    try { return Object.assign(serie, JSON.parse(localStorage.getItem('sevi-avisos-opciones') || '{}')); } catch (_) { return serie; }
  }

  async function guardarOpciones(cambios) {
    const todas = Object.assign(opciones(), cambios);
    const id = aparato();
    const envios = [];
    if ('planes' in cambios) envios.push(rpc('fn_avisos_planes', { p_device_id: id, p_activo: todas.planes }));
    if ('novedades' in cambios) envios.push(rpc('fn_avisos_novedades', { p_device_id: id, p_activo: todas.novedades }));
    if ('amigos' in cambios) envios.push(rpc('fn_avisos_amigos', { p_device_id: id, p_activo: todas.amigos }));
    if ('ciudad' in cambios || 'rutas' in cambios) {
      envios.push(rpc('fn_avisos_categorias', { p_device_id: id, p_ciudad: todas.ciudad, p_rutas: todas.rutas }));
    }
    await Promise.all(envios);
    try { localStorage.setItem('sevi-avisos-opciones', JSON.stringify(todas)); } catch (_) {}
  }

  // Lo que el navegador no sabe decir: si ESTE usuario tiene el token dado de
  // alta. Se guarda aquí al encender y se cruza con el permiso, que sí se
  // puede leer; si el permiso ya no está, el interruptor vuelve a apagado.
  function recordar(valor) {
    try { localStorage.setItem('sevi-avisos', valor ? '1' : '0'); } catch (_) {}
  }
  function recordado() {
    try { return localStorage.getItem('sevi-avisos') === '1'; } catch (_) { return false; }
  }
  function planesRecordado() {
    try { return localStorage.getItem('sevi-avisos-planes') === '1'; } catch (_) { return false; }
  }

  // --- Pintado -------------------------------------------------------------

  function pintar(mensaje) {
    if (!seccion) return;
    const cuerpo = seccion.querySelector('.avisos-cuerpo');
    cuerpo.textContent = '';

    if (esIOSsinInstalar()) {
      cuerpo.appendChild(el('p', 'avisos-nota',
        'En iPhone los avisos llegan solo si añades SeviTime a tu pantalla ' +
        'de inicio. Es un momento y queda como una app.'));
      const a = el('a', 'avisos-enlace', 'Cómo añadirla');
      a.href = '/#llevatela';
      cuerpo.appendChild(a);
      return;
    }

    if (Notification.permission === 'denied') {
      cuerpo.appendChild(el('p', 'avisos-nota',
        'Los avisos están bloqueados para esta web en los ajustes de tu ' +
        'navegador. Si los permites ahí, vuelve a esta página.'));
      return;
    }

    const aviso = el('p', 'avisos-estado', mensaje || '');
    aviso.setAttribute('role', 'status');

    const boton = el('button', 'avisos-boton',
      activo ? 'Desactivar los avisos' : 'Activar los avisos');
    boton.type = 'button';
    boton.setAttribute('aria-pressed', activo ? 'true' : 'false');
    boton.addEventListener('click', function () {
      if (activo) apagar(); else encender(aviso);
    });

    cuerpo.appendChild(el('p', 'avisos-nota',
      activo ? 'Encendidos en este aparato.' + (usuario ? ' También te avisamos de lo que aportas.' : '')
        : 'Los planes del finde y los cortes y alertas de Sevilla' +
          (usuario ? ', lo de tus amigos y lo que aportas' : '') +
          '. Luego quitas los que no quieras.'));
    cuerpo.appendChild(boton);

    if (activo) {
      const puestas = opciones();
      OPCIONES.forEach(function ([clave, titulo, detalle, conCuenta]) {
        if (conCuenta && !usuario) return;
        const fila = el('label', 'avisos-opcion');
        const caja = document.createElement('input');
        caja.type = 'checkbox';
        caja.checked = puestas[clave];
        caja.addEventListener('change', async function () {
          const valor = caja.checked;
          caja.disabled = true;
          try {
            await guardarOpciones({ [clave]: valor });
            aviso.textContent = titulo + (valor ? ': activado.' : ': desactivado.');
          } catch (_) {
            caja.checked = !valor;
            aviso.textContent = 'No se ha podido guardar. Inténtalo más tarde.';
          }
          caja.disabled = false;
        });
        const texto = el('span', null, titulo);
        texto.appendChild(el('small', null, detalle));
        fila.append(caja, texto);
        cuerpo.appendChild(fila);
      });
      if (!usuario) {
        const nota = el('p', 'avisos-estado', 'Para lo de tus amigos y lo que aportas, ');
        const b = el('button', 'avisos-texto', 'entra con Google');
        b.type = 'button';
        b.addEventListener('click', entrar);
        nota.append(b, '.');
        cuerpo.appendChild(nota);
      }
    }

    cuerpo.appendChild(aviso);
  }

  // --- Arranque ------------------------------------------------------------

  async function iniciar(donde) {
    // En Safari de iPhone, sin instalar, `PushManager` ni existe: ahí no se
    // ofrece el botón, pero sí se cuenta cómo tenerlos.
    if (!donde || (!soportado() && !esIOSsinInstalar())) return;
    try {
      const r = await fetch('/avisos-config.json');
      config = await r.json();
    } catch (_) { return; }
    // Sin app web creada en Firebase no hay avisos que ofrecer.
    if (!config.apiKey || !config.appId || !config.vapidKey) return;

    activo = soportado() && recordado() && Notification.permission === 'granted';
    if (!activo) recordar(false);

    seccion = el('section', 'avisos');
    seccion.id = 'avisos';
    seccion.appendChild(el('h2', null, 'Avisos'));
    seccion.appendChild(el('div', 'avisos-cuerpo'));
    donde.appendChild(seccion);
    pintar();

    let ultimoId = false;
    function cambioDeSesion(user) {
      const id = user ? user.id : null;
      if (id === ultimoId) return;
      ultimoId = id;
      usuario = user;
      if (user && activo && !conCuentaApuntada()) renovar();
      pintar();
    }
    window.SEVI.onAuth.push(cambioDeSesion);
    const cliente = sb();
    if (cliente) {
      cliente.auth.getSession()
        .then((r) => cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null))
        .catch(() => {});
    }
  }

  window.SeviAvisos = { iniciar: iniciar };

  function haySesion() {
    try { return Object.keys(localStorage).some((k) => /^sb-.*-auth-token/.test(k)); } catch (_) { return false; }
  }

  function arrancar() {
    const donde = document.getElementById('hueco-avisos');
    if (donde) iniciar(donde); else if (window.SEVI) { if (conCuentaApuntada() || haySesion()) conSupabase(renovar); else renovar(); }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
})();
