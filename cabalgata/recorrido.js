// La Cabalgata de Reyes: recorrido, horas de paso y la calle más cercana.
// Es lo mismo que lib/data/cabalgata.dart en la app, y los datos son los de
// su test/fixtures/cabalgata_2027.json (app_config, clave «cabalgata»).
// El bloque de datos lo escribe tool/generar_cabalgata.mjs: no tocarlo a mano.
(function (raiz) {
  'use strict';

  // datos
  const DATOS = {"anio":2027,"dia":"2027-01-05","fuente":"Plan de Movilidad de Navidad del Ayuntamiento de Sevilla","linea":"ypccFfxpc@Ge@_@RQ_@_@I^mAMAGb@{G}AG`@oAo@aCWPTSf@{D}Bq[qNiKgCLc@SGKPyD{@qNIcAQBQCPaC[oBk@{NgJQOD[aBu@_AF@\\aDh@gA`A}EjNg@f@Q]P\\cDnCsDdBeDtGq@dDHbEUITH@|Ay@zKQClNHjPk@n@zBlCjEZ\\j@]k@\\T~AW~AvEfB~FfA|CPlAx@KdAxCd@@qCRAAm@@l@jBPlEQRrCvAjI|CxFnBtBhAkA|GlISl@r@x@CZhKxIkAoA|@Z}@[lAbACp@h@HlCnCfBrCHj@LCnG~KHGV`@~I_Kh@kA\\yC`@s@zLqIQNoGqOPMcAaCTQ_A{Bd@i@HiA`[i@AQ\\AAiPwByPRqBSpBa@Ju@SiXnNaBZLYIg@_DaADW","tramos":[{"n":"Avenida de María Luisa","m":0,"h":"16:00","o":true},{"n":"Glorieta de San Diego","m":73,"h":"16:00"},{"n":"Avenida del Cid","m":235,"h":"16:05"},{"n":"Plaza Don Juan de Austria","m":379,"h":"16:10"},{"n":"Menéndez y Pelayo","m":437,"h":"16:10"},{"n":"Recaredo","m":1389,"h":"16:45"},{"n":"María Auxiliadora","m":1841,"h":"17:00"},{"n":"Ronda de Capuchinos","m":2397,"h":"17:15"},{"n":"Muñoz León","m":2883,"h":"17:35"},{"n":"Resolana","m":3452,"h":"17:55","o":true},{"n":"Feria","m":3703,"h":"18:00"},{"n":"Correduría","m":4288,"h":"18:15"},{"n":"Plaza de Europa","m":4517,"h":"18:20"},{"n":"Trajano","m":4648,"h":"18:25"},{"n":"Plaza del Duque","m":5131,"h":"18:40"},{"n":"Plaza de la Campana","m":5264,"h":"18:45","o":true},{"n":"Velázquez","m":5345,"h":"18:45"},{"n":"Rioja","m":5460,"h":"18:45"},{"n":"Plaza de la Magdalena","m":5573,"h":"18:50"},{"n":"San Pablo","m":5604,"h":"18:50"},{"n":"Reyes Católicos","m":5903,"h":"19:00"},{"n":"Puente de Triana (Isabel II)","m":6354,"h":"19:10"},{"n":"Plaza del Altozano","m":6606,"h":"19:15"},{"n":"San Jacinto","m":6668,"h":"19:20"},{"n":"Esperanza de Triana","m":7222,"h":"19:30"},{"n":"República Argentina","m":7911,"h":"19:50"},{"n":"Plaza de Cuba","m":8254,"h":"20:00","o":true},{"n":"Asunción","m":8423,"h":"20:00"},{"n":"Virgen de Luján","m":8946,"h":"20:15"},{"n":"Glorieta de las Cigarreras","m":9191,"h":"20:25"},{"n":"Puente de los Remedios","m":9347,"h":"20:30","o":true},{"n":"Glorieta de los Marineros","m":9503,"h":"20:30"},{"n":"Paseo de las Delicias","m":9503,"h":"20:30"},{"n":"Avenida de Roma","m":10161,"h":"20:50"},{"n":"Palos de la Frontera","m":10299,"h":"22:00","o":true,"fin":true}],"secciones":[{"t":"Cortes y dónde no aparcar","l":["Avenida de María Luisa: cortada desde las 12:30.","La Rábida, desde el paseo de las Delicias, y Palos de la Frontera, entre La Rábida y la glorieta de San Diego: cortadas desde las 13:45.","El resto del recorrido no tiene hora de corte publicada: evita pasar en coche esa tarde.","El día 5 no se puede aparcar en Feria (entre Correduría y Escoberos), Trajano, la plaza del Duque (junto al hotel y El Corte Inglés), San Pablo ni San Jacinto (entre Pagés del Corro y Esperanza de Triana).","El tranvía solo llega a Puerta de Jerez, de 16:00 a 22:30 más o menos. Los autobuses pueden cambiar su recorrido."]},{"t":"El Heraldo Real, el 4 de enero","l":["Sale el lunes 4 a las 17:30 de la calle Orfila y termina sobre las 20:30.","Ida: Orfila, Cuna, plaza de Villasís, plaza del Salvador, Francisco Bruna, plaza de San Francisco, Hernando Colón, Alemanes, Placentines, plaza Virgen de los Reyes, plaza del Triunfo, Fray Ceferino González y avenida de la Constitución.","Vuelta: plaza Nueva, Méndez Núñez, plaza de la Magdalena, O'Donnell, Campana, Martín Villa, plaza de Villasís y Orfila."]}]};
  // /datos

  function decodificar(s) {
    const puntos = [];
    let i = 0, lat = 0, lon = 0;
    const siguiente = () => {
      let r = 0, d = 0, b;
      do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << d; d += 5; } while (b >= 0x20);
      return (r & 1) ? ~(r >> 1) : r >> 1;
    };
    while (i < s.length) { lat += siguiente(); lon += siguiente(); puntos.push([lat / 1e5, lon / 1e5]); }
    return puntos;
  }

  function metros(la1, lo1, la2, lo2) {
    const R = 6371000, r = Math.PI / 180;
    const df = (la2 - la1) * r, dl = (lo2 - lo1) * r;
    const h = Math.sin(df / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const minutos = (h) => { const [a, b] = h.split(':'); return +a * 60 + +b; };
  const horaTexto = (h) => { const m = minutos(h); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const linea = DATOS.linea ? decodificar(DATOS.linea) : [];

  // El punto del recorrido más cercano: la calle en la que cae y a cuántos
  // metros está.
  // Un PC no tiene GPS: el navegador estima la posición por la conexión y da
  // la del proveedor, a kilómetros. El navegador dice cuánto puede fallar; con
  // más de 500 m ya no se sabe la calle. Y a más de 30 km del recorrido, o es
  // eso mismo o es alguien que está fuera: a los dos les vale tocar el mapa.
  function ubicacionFiable(precision, distancia) {
    return precision > 0 && precision <= 500 && distancia <= 30000;
  }

  function masCercano(lat, lon) {
    let mejor = Infinity, mejorM = 0, acum = 0;
    for (let i = 1; i < linea.length; i++) {
      const [alat, alon] = linea[i - 1], [blat, blon] = linea[i];
      const largo = metros(alat, alon, blat, blon);
      const kx = 111195 * Math.cos(alat * Math.PI / 180), ky = 111195;
      const bx = (blon - alon) * kx, by = (blat - alat) * ky;
      const px = (lon - alon) * kx, py = (lat - alat) * ky;
      const l2 = bx * bx + by * by;
      const t = l2 === 0 ? 0 : Math.min(1, Math.max(0, (px * bx + py * by) / l2));
      const d = Math.hypot(px - t * bx, py - t * by);
      if (d < mejor) { mejor = d; mejorM = acum + largo * t; }
      acum += largo;
    }
    let tramo = DATOS.tramos[0];
    for (const t of DATOS.tramos) if (t.m <= mejorM + 1) tramo = t;
    return { tramo, distancia: mejor };
  }

  function textoDistancia(m) {
    if (m < 75) return 'al lado';
    if (m < 1000) return 'a ' + Math.round(m / 50) * 50 + ' m';
    return 'a ' + (Math.round(m / 100) / 10).toFixed(1).replace('.', ',') + ' km';
  }

  // En enero, Sevilla va a UTC+1.
  const horaDelDia = (h) => new Date(DATOS.dia + 'T' + h.padStart(5, '0') + ':00+01:00');
  const termina = () => new Date(horaDelDia(DATOS.tramos[DATOS.tramos.length - 1].h).getTime() + 30 * 60000);
  const yaPaso = (ahora) => ahora >= termina();

  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function fechaLarga() {
    const [a, m, d] = DATOS.dia.split('-').map(Number);
    const dia = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
    return dia[0].toUpperCase() + dia.slice(1) + ' ' + d + ' de ' + MESES[m - 1];
  }

  // Más lejos, «lo más cerca de ti» ya no es un sitio al que ir andando.
  const CERCA = 2500;

  raiz.SeviCabalgata = {
    DATOS, CERCA, linea, decodificar, metros, masCercano, ubicacionFiable, textoDistancia,
    horaTexto, yaPaso, termina, fechaLarga,
  };
})(typeof window !== 'undefined' ? window : globalThis);
