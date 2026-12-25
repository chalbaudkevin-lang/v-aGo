// ===== INFO DE LUGARES AL TOCAR (por geocodificación inversa) =====
async function obtenerLugarCercano(lat, lng) {
  // 1. Intentar Nominatim (OpenStreetMap) - trae nombre de comercio/calle
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es&zoom=18&addressdetails=1&extratags=1`);
    const data = await res.json();
    if (data && data.display_name) {
      const a = data.address || {};
      const extra = data.extratags || {};
      return {
        nombre: data.name || extra.name || a.shop || a.amenity || a.road || 'Lugar',
        tipo: data.type || a.amenity || a.shop || 'Punto de interés',
        direccion: data.display_name,
        telefono: extra.phone || extra['contact:phone'] || '',
        web: extra.website || extra['contact:website'] || '',
        horario: extra.opening_hours || ''
      };
    }
  } catch {}

  // 2. Respaldo ArcGIS
  try {
    const res = await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=json&outFields=Match_addr,PlaceName,City,RegionAbbr,Type`);
    const data = await res.json();
    if (data.address) {
      const a = data.address;
      return {
        nombre: a.PlaceName || a.Match_addr || 'Lugar',
        tipo: a.Type || 'Dirección',
        direccion: a.Match_addr || '',
        telefono: '',
        web: '',
        horario: ''
      };
    }
  } catch {}

  return null;
}

async function mostrarLugar(lat, lng) {
  const info = await obtenerLugarCercano(lat, lng);
  if (!info) return;

  let panel = document.getElementById('poi-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'poi-panel';
    panel.style.cssText = 'position:absolute;bottom:18px;left:12px;right:12px;z-index:1500;background:rgba(32,33,36,0.97);color:#fff;padding:14px 16px;border-radius:16px;box-shadow:0 6px 20px rgba(0,0,0,0.55);max-height:55vh;overflow-y:auto;';
    document.body.appendChild(panel);
  }

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:start">
      <div style="font-size:1rem;font-weight:700;color:#8ab4f8">📍 ${info.nombre}</div>
      <button onclick="document.getElementById('poi-panel').style.display='none'" style="background:none;border:none;color:#94a3b8;font-size:1.1rem">✕</button>
    </div>
    <div style="font-size:0.82rem;color:#cbd5e1;margin-top:6px">🏷️ ${info.tipo}</div>
    <div style="font-size:0.8rem;color:#bdc1c6;margin-top:6px">📌 ${info.direccion}</div>
    ${info.telefono ? `<div style="font-size:0.8rem;color:#bdc1c6;margin-top:4px">📞 ${info.telefono}</div>` : ''}
    ${info.web ? `<div style="font-size:0.8rem;color:#8ab4f8;margin-top:4px">🌐 ${info.web}</div>` : ''}
    ${info.horario ? `<div style="font-size:0.78rem;color:#94a3b8;margin-top:4px">🕒 ${info.horario}</div>` : ''}
    <div style="font-size:0.72rem;color:#64748b;margin-top:6px">Lat ${lat.toFixed(5)} · Lng ${lng.toFixed(5)}</div>
  `;
  panel.style.display = 'block';
}

// Al tocar cualquier punto del mapa, mostrar la info del lugar
if (typeof mapa !== 'undefined') {
  mapa.on('click', (e) => {
    mostrarLugar(e.latlng.lat, e.latlng.lng);
  });
}