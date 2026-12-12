// El enlace de alguien para añadirse como amigo: `/amigo/?c=<uuid>`. Con la
// app instalada se abre en ella; aquí solo se dice de quién es y cómo
// conseguirla. Las reglas están en docs/sql/amigos.sql de la app.
(function () {
  'use strict';

  const RPC = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/rpc/fn_invitacion_amigo';
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const $ = (id) => document.getElementById(id);
  const ver = (id) => $(id).classList.remove('oculto');

  async function cargar() {
    const codigo = (new URLSearchParams(location.search).get('c') || '').trim().toLowerCase();
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(codigo)) return ver('vacio');
    let de;
    try {
      const r = await fetch(RPC, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
        body: JSON.stringify({ p_codigo: codigo }),
      });
      if (!r.ok) throw new Error('rpc');
      de = await r.json();
    } catch (_) {
      return ver('sin-red');
    }
    if (!de) return ver('vacio');
    // El nombre lo ha escrito una persona: siempre `textContent`.
    $('titulo').textContent = de.nombre + ' te quiere añadir a sus amigos';
    // Play se lo entrega a la app al instalarse, y la invitación sale sola
    // (`InvitacionDeInstalacion` en la app).
    $('conseguir').href += '&referrer=' + encodeURIComponent('amigo=' + codigo);
    ver('invita');
  }

  cargar();
})();
