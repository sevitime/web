// Un plan entre conocidos: `/plan/?p=<uuid>`. Quien recibe el enlace dice si
// va y vota el sitio sin cuenta y sin la app. Gemela de `plan_screen.dart`;
// crear, decidir el sitio y cancelar se hacen en la app.
//
// Las reglas están en el servidor (docs/sql/planes.sql de la app). Aquí solo
// se guarda, en este navegador, el token que deja cambiar la respuesta.
(function () {
  'use strict';

  // Por REST y sin supabase-js, como /encuentro/: son 216 KB menos para
  // alguien que abre esto con el móvil en la calle.
  const RPC = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  const VIENE = [['si', 'Voy'], ['quiza', 'Quizá'], ['no', 'No puedo']];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  const $ = (id) => document.getElementById(id);

  // Todo lo que llega lo ha escrito una persona: siempre `textContent`.
  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // «Hoy, 21:00», «Sábado 19 de diciembre, 21:00». Igual que `fechaPlan`.
  function fecha(d, ahora) {
    const dia = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
    const faltan = (dia(d) - dia(ahora)) / 86400000;
    let texto;
    if (faltan === 0) texto = 'Hoy';
    else if (faltan === 1) texto = 'Mañana';
    else {
      const s = DIAS[d.getDay()];
      texto = s[0].toUpperCase() + s.slice(1) + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    }
    const dos = (n) => String(n).padStart(2, '0');
    return texto + ', ' + dos(d.getHours()) + ':' + dos(d.getMinutes());
  }

  function resumen(gente) {
    const n = gente.filter((g) => g.viene === 'si').length;
    if (n === 0) return 'Todavía no va nadie';
    return n === 1 ? 'Va 1 persona' : 'Van ' + n + ' personas';
  }

  // Para las pruebas de `tool/plan.test.mjs`, que no tienen página.
  if (typeof document === 'undefined') {
    globalThis.SeviPlan = { fecha, resumen };
    return;
  }

  const id = (new URLSearchParams(location.search).get('p') || '').trim().toLowerCase();
  const CLAVE = 'sevi-plan-' + id;
  let plan = null;
  let ocupado = false;

  function token() {
    try { return localStorage.getItem(CLAVE); } catch (_) { return null; }
  }

  function guardarToken(t) {
    try { localStorage.setItem(CLAVE, t); } catch (_) { /* navegación privada */ }
  }

  async function rpc(nombre, datos) {
    const r = await fetch(RPC + nombre, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(datos),
    });
    const cuerpo = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error('rpc');
      // P0001: un RAISE de planes.sql, escrito para leerse.
      if (cuerpo && cuerpo.code === 'P0001' && cuerpo.message) {
        e.legible = cuerpo.message[0].toUpperCase() + cuerpo.message.slice(1) + '.';
      }
      throw e;
    }
    return cuerpo;
  }

  const leer = () => rpc('fn_plan', { p_id: id, p_token: token() });

  async function responder(cambio) {
    if (ocupado) return;
    const yo = plan.gente.find((g) => g.soy_yo);
    const nombre = yo ? yo.nombre : $('nombre').value.trim();
    if (!nombre) {
      $('aviso').textContent = 'Escribe tu nombre para que sepan quién eres.';
      $('nombre').focus();
      return;
    }
    ocupado = true;
    $('aviso').textContent = 'Guardando…';
    try {
      guardarToken(await rpc('fn_responder_plan', {
        p_id: id,
        p_nombre: nombre,
        // Votar un sitio sin haber contestado es decir que vas.
        p_viene: cambio.viene || (yo ? yo.viene : 'si'),
        p_opcion: cambio.opcion || (yo ? yo.opcion : null),
        p_token: token(),
      }));
      const nuevo = await leer();
      if (nuevo) { plan = nuevo; pintar(); }
      $('aviso').textContent = 'Guardado. Puedes cambiarlo cuando quieras.';
    } catch (e) {
      $('aviso').textContent = e.legible || 'No se ha podido guardar. Inténtalo de nuevo.';
    } finally {
      ocupado = false;
    }
  }

  function comoLlegar(o) {
    const a = el('a', 'cta-sec', 'Cómo llegar');
    a.href = 'https://www.google.com/maps/dir/?api=1&destination=' + o.lat + ',' + o.lon;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  function pintar() {
    const cuando = new Date(plan.cuando);
    const abierto = !plan.cancelado && Date.now() < cuando.getTime() + 6 * 3600000;
    const yo = plan.gente.find((g) => g.soy_yo);
    const elegida = plan.opciones.find((o) => o.orden === plan.elegida);

    document.title = plan.titulo + ' — SeviTime';
    $('titulo').textContent = plan.titulo;
    $('cuando').textContent = fecha(cuando, new Date());
    $('quien').textContent = plan.de ? plan.de + ' te invita' : '';
    $('quien').classList.toggle('oculto', !plan.de);
    $('nota').textContent = plan.nota ? '«' + plan.nota + '»' : '';
    $('nota').classList.toggle('oculto', !plan.nota);
    $('cancelado').classList.toggle('oculto', !plan.cancelado);

    // Al repintar se pierde el botón enfocado: se vuelve a él después.
    const foco = document.activeElement && document.activeElement.dataset.foco;

    const donde = $('donde');
    donde.textContent = '';
    $('donde-titulo').textContent = elegida ? 'Dónde' : 'Vota dónde vamos';
    if (elegida) {
      donde.appendChild(el('p', 'cuando', elegida.nombre));
      const acciones = el('div', 'acciones');
      acciones.appendChild(comoLlegar(elegida));
      donde.appendChild(acciones);
    } else {
      plan.opciones.forEach((o) => {
        const b = el('button', 'opcion');
        b.type = 'button';
        b.dataset.foco = 'o' + o.orden;
        b.disabled = !abierto;
        b.setAttribute('aria-pressed', String(!!yo && yo.opcion === o.orden));
        b.append(el('span', null, o.nombre),
          el('span', 'votos', o.votos === 1 ? '1 voto' : o.votos + ' votos'));
        b.addEventListener('click', () => responder({ opcion: o.orden }));
        donde.appendChild(b);
      });
    }

    $('responder').classList.toggle('oculto', !abierto);
    $('caja-nombre').classList.toggle('oculto', !!yo);
    const vienes = $('vienes');
    vienes.textContent = '';
    VIENE.forEach(([clave, texto]) => {
      const b = el('button', 'viene', texto);
      b.type = 'button';
      b.dataset.foco = clave;
      b.setAttribute('aria-pressed', String(!!yo && yo.viene === clave));
      b.addEventListener('click', () => responder({ viene: clave }));
      vienes.appendChild(b);
    });
    if (foco) {
      const antes = document.querySelector('[data-foco="' + foco + '"]');
      if (antes) antes.focus();
    }

    $('cuantos').textContent = resumen(plan.gente);
    const gente = $('gente');
    gente.textContent = '';
    plan.gente.forEach((g) => {
      const li = el('li', null, g.nombre + (g.soy_yo ? ' (tú)' : ''));
      const voto = !elegida && g.viene !== 'no' &&
        plan.opciones.find((o) => o.orden === g.opcion);
      const detalle = [
        g.organiza ? 'Organiza' : null,
        VIENE.find((v) => v[0] === g.viene)[1],
        voto ? voto.nombre : null,
      ].filter(Boolean).join(' · ');
      li.appendChild(el('small', null, detalle));
      gente.appendChild(li);
    });

    $('plan').classList.remove('oculto');
  }

  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    $('vacio').classList.remove('oculto');
    return;
  }
  leer().then((p) => {
    if (!p) { $('vacio').classList.remove('oculto'); return; }
    plan = p;
    // Quien instale la app desde aquí la abre ya en este plan.
    $('abrir-app').href += '&referrer=' + encodeURIComponent('plan=' + id);
    pintar();
  }).catch(() => $('sin-red').classList.remove('oculto'));

  // Quien deja la página abierta ve lo nuevo al volver a ella.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !plan || ocupado) return;
    leer().then((p) => { if (p && !ocupado) { plan = p; pintar(); } }).catch(() => {});
  });
})();
