// ===== INFORMACIÓN DE NEGOCIOS AL TOCAR EL MAPA (datos de OpenStreetMap) =====
const TIPOS_NEGOCIO = {
  pharmacy: '💊 Farmacia', hospital: '🏥 Hospital', clinic: '🏥 Clínica', doctors: '🩺 Consultorio', dentist: '🦷 Odontólogo',
  restaurant: '🍽️ Restaurante', fast_food: '🍔 Comida rápida', cafe: '☕ Café', bar: '🍺 Bar', bank: '🏦 Banco', atm: '🏧 Cajero',
  fuel: '⛽ Gasolinera', police: '👮 Policía', fire_station: '🚒 Bomberos', school: '🏫 Escuela', university: '🎓 Universidad',
  place_of_worship: '⛪ Iglesia', supermarket: '🛒 Supermercado', convenience: '🛒 Abasto', bakery: '🥖 Panadería',
  butcher: '🥩 Carnicería', hardware: '🔧 Ferretería', clothes: '👕 Ropa', hairdresser: '💈 Peluquería', hotel: '🏨 Hotel'
};
const DIAS_OSM = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// true = abierto, false = cerrado, null = no se puede saber con este horario
function estaAbiertoAhora(horario, ahora = new Date()) {
  if (!horario) return null;
  if (horario.trim() === '24/7') return true;
  const dia = ahora.getDay(), ayer = (dia + 6) % 7;
  const minuto = ahora.getHours() * 60 + ahora.getMinutes();
  const semana = Array.from({ length: 7 }, () => []);

  for (const regla of horario.split(';').map(r => r.trim()).filter(Boolean)) {
    if (/^PH\b/.test(regla)) continue; // feriados: no se evalúan
    const m = regla.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?\s*)*)(off|closed|24\/7|[\d:,\s-]+)$/);
    if (!m) return null;

    let dias = [0, 1, 2, 3, 4, 5, 6];
    if (m[1].trim()) {
      dias = [];
      for (const parte of m[1].split(',').map(x => x.trim()).filter(x => x && x !== 'PH')) {
        const [a, b = a] = parte.split('-').map(x => DIAS_OSM.indexOf(x));
        for (let d = a; ; d = (d + 1) % 7) { dias.push(d); if (d === b) break; }
      }
    }

    let tramos = [];
    const horas = m[2].trim();
    if (horas === '24/7') tramos = [[0, 1440]];
    else if (horas !== 'off' && horas !== 'closed') {
      for (const t of horas.split(',')) {
        const h = t.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
        if (!h) return null;
        const ini = h[1] * 60 + +h[2];
        let fin = h[3] * 60 + +h[4];
        if (fin <= ini) fin += 1440; // cierra después de medianoche
        tramos.push([ini, fin]);
      }
    }
    dias.forEach(d => semana[d] = tramos);
  }

  return semana[dia].some(([i, f]) => minuto >= i && minuto < f) ||
    semana[ayer].some(([, f]) => f > 1440 && minuto < f - 1440);
}

async function buscarNegocio(lat, lng) {
  // Radio según el zoom: unos 40 píxeles alrededor del toque
  const metrosPorPixel = 156543 * Math.cos(lat * Math.PI / 180) / 2 ** mapa.getZoom();
  const radio = Math.round(Math.min(80, Math.max(20, metrosPorPixel * 40)));
  const cerca = `(around:${radio},${lat},${lng})["name"]`;
  const claves = ['amenity', 'shop', 'healthcare', 'office', 'tourism', 'leisure', 'craft'];
  const consulta = `[out:json][timeout:12];(${claves.map(k => `nwr${cerca}["${k}"];`).join('')});out center tags 30;`;

  let error;
  for (const servidor of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
    try {
      const res = await fetch(`${servidor}?data=${encodeURIComponent(consulta)}`, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      const toque = L.latLng(lat, lng);
      return (data.elements || [])
        .map(e => ({ tags: e.tags || {}, pos: L.latLng(e.lat ?? e.center?.lat, e.lon ?? e.center?.lon) }))
        .sort((a, b) => toque.distanceTo(a.pos) - toque.distanceTo(b.pos))[0] || null;
    } catch (e) { error = e; }
  }
  throw error;
}

let marcadorNegocio = null;
function limpiarNegocio() {
  document.getElementById('loc-negocio').replaceChildren();
  if (marcadorNegocio) mapa.removeLayer(marcadorNegocio);
  marcadorNegocio = null;
}

function lineaNegocio(texto, color, enlace) {
  const el = document.createElement(enlace ? 'a' : 'div');
  el.textContent = texto;
  if (color) el.style.color = color;
  if (enlace) { el.href = enlace; if (enlace.startsWith('http')) { el.target = '_blank'; el.rel = 'noopener'; } }
  document.getElementById('loc-negocio').appendChild(el);
}

// punto es el objeto de la tarjeta abierta; si cambia, la respuesta se descarta
async function mostrarNegocio(punto) {
  lineaNegocio('Buscando negocio...', '#9aa0a6');
  let negocio;
  try { negocio = await buscarNegocio(punto.lat, punto.lng); }
  catch (e) {
    console.warn('Overpass falló:', e);
    if (punto === puntoTarjeta) { limpiarNegocio(); lineaNegocio('No se pudo consultar los negocios. Toca de nuevo.', '#fbbf24'); }
    return;
  }
  if (punto !== puntoTarjeta) return;
  limpiarNegocio();
  if (!negocio) return lineaNegocio('No hay negocios registrados en este punto.', '#9aa0a6');

  const t = negocio.tags;
  punto.negocio = t.name;
  destinoActual = { lat: negocio.pos.lat, lng: negocio.pos.lng, nombre: t.name };
  marcadorNegocio = L.circleMarker(negocio.pos, { radius: 11, color: '#fff', weight: 3, fillColor: '#f97316', fillOpacity: 1, interactive: false }).addTo(mapa);
  document.getElementById('loc-title').textContent = t.name;

  const tipo = t.amenity || t.shop || t.healthcare || t.tourism || t.office || t.leisure || t.craft;
  lineaNegocio(TIPOS_NEGOCIO[tipo] || `🏷️ ${tipo.replace(/_/g, ' ')}`);

  const horario = t.opening_hours;
  const abierto = estaAbiertoAhora(horario);
  if (abierto === true) lineaNegocio('🟢 Abierto ahora (según su horario)', '#4ade80');
  else if (abierto === false) lineaNegocio('🔴 Cerrado ahora (según su horario)', '#f87171');
  else if (!horario) lineaNegocio('🕒 Horario no registrado', '#9aa0a6');
  if (horario) lineaNegocio(`🕒 ${horario}`, '#9aa0a6');

  const telefono = (t.phone || t['contact:phone'] || t['contact:mobile'] || '').split(';')[0].trim();
  if (telefono) lineaNegocio(`📞 Llamar: ${telefono}`, '', `tel:${telefono.replace(/[^\d+]/g, '')}`);
  else lineaNegocio('📞 Teléfono no registrado', '#9aa0a6');

  const web = t.website || t['contact:website'];
  if (/^https?:\/\//i.test(web || '')) lineaNegocio('🌐 Sitio web', '', web);

  const calle = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  if (calle) lineaNegocio(`📌 ${calle}`);
}
