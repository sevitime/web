// Elegir o cambiar el apodo desde la web (20-dic-2026).
//
// Es el mismo editor que el de la app (`NombrePublicoEditor` en
// lib/widgets/nombre_publico_editor.dart) y las mismas reglas y textos que
// `lib/utils/nombre_publico.dart`: entre 3 y 24 caracteres, letras con
// acentos y eñe, números, espacio, punto, guion o guion bajo; ni empieza ni
// acaba con separador. Los nombres reservados se saben aquí; si está ocupado,
// es ofensivo o aún no toca cambiarlo (30 días) lo dice el servidor:
// `fn_comprobar_nombre_publico` mientras se escribe y
// `fn_guardar_nombre_publico` al guardar.
//
// Se monta en `/amigos/` (cuando todavía no hay apodo), `/perfil/` (al
// añadir a alguien), `/plan/crear/` y `/tu-perfil/` (para cambiarlo). La
// hoja de reseñas de `/lugar/` tiene su propio campo desde antes; este no lo
// toca.
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;

  const RESERVADOS = new Set([
    'sevitime', 'sevitimeapp', 'sevitimeoficial', 'admin', 'administrador',
    'administradora', 'moderador', 'moderadora', 'moderacion', 'oficial',
    'soporte', 'ayuda', 'equipo', 'anonimo', 'usuariodesevitime',
  ]);

  const FORMATO = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 ._-]{1,22}[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9.]$/;
  const MIN = 3;
  const MAX = 24;

  function normalizar(nombre) {
    return String(nombre || '').replace(/\s+/g, ' ').trim();
  }

  function sinAcentos(texto) {
    const acentos = 'áéíóúüñ';
    const llanas = 'aeiouun';
    let s = texto;
    for (let i = 0; i < acentos.length; i++) s = s.split(acentos[i]).join(llanas[i]);
    return s;
  }

  function esReservado(nombre) {
    return RESERVADOS.has(sinAcentos(nombre.toLowerCase()).replace(/[^a-z0-9]/g, ''));
  }

  // Lo que se puede saber sin preguntar al servidor.
  function validar(nombre) {
    const limpio = normalizar(nombre);
    if (!FORMATO.test(limpio)) return 'invalido';
    if (esReservado(limpio)) return 'reservado';
    return 'ok';
  }

  // Los mismos textos que `mensajeEstadoNombre` en la app.
  function mensaje(estado) {
    switch (estado) {
      case 'ok': return 'Disponible';
      case 'invalido':
        return 'Entre ' + MIN + ' y ' + MAX + ' caracteres: letras, números, ' +
          'espacio, punto, guion o guion bajo';
      case 'reservado': return 'Ese apodo está reservado, elige otro';
      case 'ofensivo': return 'Ese apodo no se puede usar, elige otro';
      case 'ocupado': return 'Ya lo está usando otra persona';
      case 'sin_sesion': return 'Inicia sesión para elegir tu apodo';
      case 'espera':
        return 'Ya lo cambiaste hace poco; podrás volver a cambiarlo más adelante';
      default: return 'Ese apodo no vale, prueba otro';
    }
  }

  // «Selu Galíndez» → «Selu G.», como `sugerenciaNombrePublico` de la app.
  // Se ofrece en un botón, no se escribe solo en el campo.
  function sugerencia(nombreDeGoogle) {
    const limpio = normalizar(nombreDeGoogle);
    if (!limpio) return null;
    const partes = limpio.split(' ');
    const propuesta = partes.length === 1
      ? partes[0]
      : partes[0] + ' ' + (partes[1] ? partes[1].charAt(0).toUpperCase() + '.' : '');
    const recortada = propuesta.length > MAX ? propuesta.slice(0, MAX).trim() : propuesta;
    return validar(recortada) === 'ok' ? recortada : null;
  }

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  let contador = 0;

  /// Monta el editor dentro de `contenedor`.
  /// opciones: { nombreActual, nombreGoogle, intro, textoBoton,
  ///             sb, alGuardar(nombre) }
  function montar(contenedor, opciones) {
    if (!contenedor) return;
    const op = opciones || {};
    const cliente = op.sb || sb;
    let actual = op.nombreActual || null;
    contenedor.textContent = '';

    const caja = el('div', 'apodo-caja');
    if (op.intro) caja.appendChild(el('p', 'apodo-intro', op.intro));

    const id = 'apodo-campo-' + (++contador);
    const etiqueta = el('label', 'apodo-etiqueta', 'Tu apodo');
    etiqueta.htmlFor = id;
    const campo = document.createElement('input');
    campo.id = id;
    campo.className = 'apodo-campo';
    campo.type = 'text';
    campo.maxLength = MAX;
    campo.autocomplete = 'off';
    campo.placeholder = 'Tu apodo';
    campo.value = actual || '';
    campo.setAttribute('aria-describedby', id + '-nota ' + id + '-estado');
    const nota = el('p', 'apodo-nota',
      'Con este apodo firmas tus reseñas y te encuentran tus amigos. Entre ' +
      MIN + ' y ' + MAX + ' caracteres: letras, números, espacio, punto, guion o guion bajo.');
    nota.id = id + '-nota';

    const cajaSug = el('p', 'apodo-sugerencia-caja');
    cajaSug.hidden = true;
    const verSug = sugerencia(op.nombreGoogle);
    const bSug = el('button', 'apodo-sugerencia', '');
    bSug.type = 'button';
    if (verSug && !actual) {
      cajaSug.hidden = false;
      bSug.textContent = 'Usar «' + verSug + '»';
      cajaSug.append(el('span', null, '¿Te vale el de Google?'), bSug);
    }

    const estado = el('p', 'apodo-estado', '');
    estado.id = id + '-estado';
    estado.setAttribute('role', 'status');

    const guardar = el('button', 'apodo-guardar', op.textoBoton || 'Guardar apodo');
    guardar.type = 'button';
    guardar.disabled = true;

    let espera = null;
    let ultimaPeticion = 0;

    function comprobar(valor) {
      const n = ++ultimaPeticion;
      if (!cliente || !cliente()) {
        estado.textContent = '';
        guardar.disabled = false;
        return;
      }
      cliente().rpc('fn_comprobar_nombre_publico', { p_nombre: valor })
        .then(function (res) {
          if (n !== ultimaPeticion || campo.value !== valor) return;
          const data = res && res.data;
          if (res && res.error) {
            // Sin respuesta no se sabe: que mande el guardado.
            estado.textContent = '';
            guardar.disabled = false;
            return;
          }
          estado.textContent = mensaje(data);
          guardar.disabled = data !== 'ok';
        })
        .catch(function () {
          if (n !== ultimaPeticion) return;
          estado.textContent = '';
          guardar.disabled = false;
        });
    }

    campo.addEventListener('input', function () {
      clearTimeout(espera);
      const valor = normalizar(campo.value);
      if (!valor) {
        estado.textContent = '';
        guardar.disabled = true;
        return;
      }
      const local = validar(valor);
      if (local !== 'ok') {
        estado.textContent = mensaje(local);
        guardar.disabled = true;
        return;
      }
      if (actual && valor === normalizar(actual)) {
        estado.textContent = '';
        guardar.disabled = true;
        return;
      }
      estado.textContent = 'Comprobando…';
      guardar.disabled = true;
      espera = setTimeout(function () { comprobar(valor); }, 450);
    });

    bSug.addEventListener('click', function () {
      if (!verSug) return;
      campo.value = verSug;
      campo.dispatchEvent(new Event('input'));
      campo.focus();
    });

    guardar.addEventListener('click', async function () {
      const valor = normalizar(campo.value);
      if (!valor) return;
      guardar.disabled = true;
      estado.textContent = 'Guardando…';
      try {
        if (!cliente || !cliente()) throw new Error('sin cliente');
        const res = await cliente().rpc('fn_guardar_nombre_publico', { p_nombre: valor });
        if (res.error) throw res.error;
        if (res.data !== 'ok') {
          estado.textContent = mensaje(res.data);
          guardar.disabled = false;
          return;
        }
        actual = valor;
        estado.textContent = 'Apodo guardado.';
        if (op.alGuardar) op.alGuardar(valor);
      } catch (_) {
        estado.textContent = 'No se ha podido guardar. Inténtalo más tarde.';
        guardar.disabled = false;
      }
    });

    // Con un apodo ya puesto se puede cambiar, pero no se guarda lo mismo
    // por error: el botón se activa al tocar el campo, no al abrirse.
    caja.append(etiqueta, campo, nota, cajaSug, estado, guardar);
    contenedor.appendChild(caja);
  }

  window.SeviApodo = { montar: montar, normalizar: normalizar, validar: validar, mensaje: mensaje, sugerencia: sugerencia };
})();
