// ===== INFO DE NEGOCIOS AL TOCAR (con proxy CORS) =====
function estaAbierto(horario) {
  if (!horario) return null;
  if (horario.includes('24/7')) return true;
  const ahora = new Date();
  const dia = ahora.getDay();
  const minutos = ahora.getHours() * 60 + ahora.getMinutes();
  const bloques = horario.split(';').map(s => s.trim().toLowerCase());
  const diasMap = { su: 0, mo: 1, tu: 2, we: 3, th: 4, fr: 5, sa: 6 };
  for (const b of bloques) {
    const m = b.match(/^([a-z,\-]+)\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})/);
    if (!m) continue;
    const [, dias, h1, m1, h2, m2] = m;
    const ini = parseInt(h1) * 60 + parseInt(m1);
    const fin = parseInt(h2) * 60 + parseInt(m2);
    let aplica = false;
    if (dias.includes(',')) aplica = dias.split(',').some(d => diasMap[d] === dia);
    else if (dias.includes('-')) {
      const [d1, d2] = dias.split('-');
      const n1 = diasMap[d1], n2 = diasMap[d2];
      aplica = n1 <= n2 ? (dia >= n1 && dia <= n2) : (dia >= n1 || dia <= n2);
    } else aplica = diasMap[dias] === dia;
    if (aplica && minutos >= ini && minutos <= fin) return true;
  }
  return false;
}

async function consultarPOI(lat, lng) {
  const q = `[out:json][timeout:15];(node["name"](around:80,${lat},${lng});node["amenity"](around:80,${lat},${lng});node["shop"](around:80,${lat},${lng});way["name"](around:80,${lat},${lng}););out center tags 10;`;
  const servidores = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
  ];
  for (const url of servidores) {
    try {
      const proxied = 'https://corsproxy.io/?' + encodeURIComponent(url);
      const res = await fetch(proxied, { method: 'POST', body: 'data=' + encodeURIComponent(q) });
      const data = await res.json();
      if (data.elements && data.elements.length) {
        let mejor = null, dist = Infinity;
        data.elements.forEach(el => {
          const t = el.tags || {};
          if (!t.name && !t.shop && !t.amenity) return;
          const elLat = el.lat || (el.center && el.center.lat);
          const elLng = el.lon || (el.center && el.center.lon);
          if (!elLat || !elLng) return;
          const d = Math.hypot(elLat - lat, elLng - lng);
          if (d < dist) { dist = d; mejor = el; }
        });
        if (mejor) return mejor;
      }
    } catch (e) { console.warn('Overpass proxy falló:', url); }
  }
  return null;
}

async function mostrarLugar(lat, lng) {
  let panel = document.getElementById('poi-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'poi-panel';
    panel.style.cssText = 'position:absolute;bottom:18px;left:12px;right:12px;z-index:1500;background:rgba(32,33,36,0.97);color:#fff;padding:14px 16px;border-radius:16px;box-shadow:0 6px 20px rgba(0,0,0,0.55);max-height:55vh;overflow-y:auto;';
    document.body.appendChild(panel);
  }
  panel.innerHTML = `<div style="font-size:0.85rem;color:#94a3b8">Buscando lugar cercano...</div>`;
  panel.style.display = 'block';

  const poi = await consultarPOI(lat, lng);
  if (!poi) {
    panel.innerHTML = `<div style="font-size:0.85rem;color:#f59e0b">No hay comercios registrados en 80 metros alrededor. Intenta tocar justo sobre el icono del comercio.</div>`;
    return;
  }
  const t = poi.tags || {};
  const nombre = t.name || 'Lugar sin nombre';
  const tipo = t.shop || t.amenity || t.tourism || t.healthcare || 'Lugar';
  const direccion = [t['addr:street'], t['addr:housenumber'], t['addr:suburb'], t['addr:city']].filter(Boolean).join(', ') || 'Sin dirección registrada';
  const horario = t.opening_hours || '';
  const telefono = t.phone || t['contact:phone'] || '';
  const web = t.website || t['contact:website'] || '';
  const abierto = estaAbierto(horario);
  const estado = abierto === true ? '🟢 ABIERTO ahora' : abierto === false ? '🔴 CERRADO ahora' : '⚪ Horario desconocido';

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:start">
      <div style="font-size:1rem;font-weight:700;color:#8ab4f8">📍 ${nombre}</div>
      <button onclick="document.getElementById('poi-panel').style.display='none'" style="background:none;border:none;color:#94a3b8;font-size:1.1rem">✕</button>
    </div>
    <div style="font-size:0.82rem;color:#cbd5e1;margin-top:6px">🏷️ ${tipo}</div>
    <div style="font-size:0.82rem;color:#cbd5e1;margin-top:4px">${estado}</div>
    ${horario ? `<div style="font-size:0.78rem;color:#94a3b8;margin-top:4px">🕒 ${horario}</div>` : ''}
    <div style="font-size:0.8rem;color:#bdc1c6;margin-top:6px">📌 ${direccion}</div>
    ${telefono ? `<div style="font-size:0.8rem;color:#bdc1c6;margin-top:4px">📞 ${telefono}</div>` : ''}
    ${web ? `<div style="font-size:0.8rem;color:#8ab4f8;margin-top:4px">🌐 ${web}</div>` : ''}
    <div style="font-size:0.72rem;color:#64748b;margin-top:6px">Lat ${lat.toFixed(5)} · Lng ${lng.toFixed(5)}</div>
  `;
}

if (typeof mapa !== 'undefined') {
  mapa.on('click', (e) => {
    mostrarLugar(e.latlng.lat, e.latlng.lng);
  });
}