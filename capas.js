// ===== CAPAS OPERATIVAS v-aGo =====
let grupoTransporte = L.layerGroup();
let grupoSismico = L.layerGroup();
let grupoHidro = L.layerGroup();
let grupoInfra = L.layerGroup();

const panelCapas = document.createElement('div');
panelCapas.style.cssText = 'position:absolute;top:72px;left:12px;z-index:1550;background:rgba(32,33,36,0.95);color:#fff;padding:12px;border-radius:14px;font-size:0.8rem;display:none;width:230px;border:1px solid rgba(255,255,255,0.15);';
panelCapas.innerHTML = `
  <div style="font-weight:700;color:#8ab4f8;margin-bottom:8px">🚨 Capas Operativas</div>
  <label style="display:flex;justify-content:space-between;margin:6px 0"><span>🚌 Transporte informal</span><input type="checkbox" id="chk-transporte"></label>
  <label style="display:flex;justify-content:space-between;margin:6px 0"><span>🌋 Riesgo sísmico</span><input type="checkbox" id="chk-sismico"></label>
  <label style="display:flex;justify-content:space-between;margin:6px 0"><span>💧 Hidrografía</span><input type="checkbox" id="chk-hidro"></label>
  <label style="display:flex;justify-content:space-between;margin:6px 0"><span>🏥 Infraestructura crítica</span><input type="checkbox" id="chk-infra"></label>
`;
document.body.appendChild(panelCapas);

const btnCapas = document.createElement('button');
btnCapas.id = 'btn-capas';
btnCapas.className = 'earth-btn';
btnCapas.setAttribute('aria-label', 'Capas operativas');
btnCapas.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>';
btnCapas.onclick = () => {
  const abrir = panelCapas.style.display !== 'block';
  panelCapas.style.display = abrir ? 'block' : 'none';
  btnCapas.classList.toggle('active', abrir);
};
document.querySelector('.floating-controls').appendChild(btnCapas);

document.getElementById('chk-transporte').onchange = (e) => toggleCapaCrisis('transporte', e.target.checked);
document.getElementById('chk-sismico').onchange = (e) => toggleCapaCrisis('sismico', e.target.checked);
document.getElementById('chk-hidro').onchange = (e) => toggleCapaCrisis('hidro', e.target.checked);
document.getElementById('chk-infra').onchange = (e) => toggleCapaCrisis('infra', e.target.checked);

function toggleCapaCrisis(tipo, activar) {
  const grupos = { transporte: grupoTransporte, sismico: grupoSismico, hidro: grupoHidro, infra: grupoInfra };
  if (activar) {
    cargarCapaCrisis(tipo);
    grupos[tipo].addTo(mapa);
  } else {
    mapa.removeLayer(grupos[tipo]);
  }
}

async function cargarCapaCrisis(tipo) {
  const g = { transporte: grupoTransporte, sismico: grupoSismico, hidro: grupoHidro, infra: grupoInfra }[tipo];
  g.clearLayers();

  if (tipo === 'transporte') {
    [
      { nombre: 'Parada Por Puesto Maracay', lat: 10.25, lng: -67.60 },
      { nombre: 'Parada Mototaxis Coromoto', lat: 10.26, lng: -67.61 },
      { nombre: 'Ruta Bus Caracas', lat: 10.49, lng: -66.85 },
      { nombre: 'Línea Bus Valencia', lat: 10.16, lng: -68.00 }
    ].forEach(p => {
      L.circleMarker([p.lat, p.lng], {
        radius: 8, color: '#fff', weight: 2, fillColor: '#f59e0b', fillOpacity: 1
      }).bindPopup(`<b>🚌 ${p.nombre}</b>`).addTo(g);
    });
  }

  if (tipo === 'sismico') {
    [
      { nombre: 'Falla de Boconó', coords: [[7.8,-71.2],[8.5,-71.0],[9.2,-70.6],[10.0,-70.2],[10.6,-69.8]] },
      { nombre: 'Falla de San Sebastián', coords: [[10.3,-66.9],[10.1,-66.2],[9.8,-65.5]] },
      { nombre: 'Falla El Pilar', coords: [[10.4,-63.2],[10.2,-62.6],[10.0,-62.0]] }
    ].forEach(f => {
      L.polyline(f.coords, { color: '#ef4444', weight: 4, dashArray: '6 6' })
        .bindPopup(`<b>🌋 ${f.nombre}</b>`).addTo(g);
    });
  }

  if (tipo === 'hidro') {
    try {
      const c = mapa.getCenter();
      const q = `[out:json][timeout:20];way["waterway"](around:30000,${c.lat},${c.lng});out body;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) });
      const data = await res.json();
      (data.elements || []).forEach(el => {
        if (el.type === 'way' && el.geometry) {
          const coords = el.geometry.map(p => [p.lat, p.lon]);
          if (coords.length > 1) L.polyline(coords, { color: '#38bdf8', weight: 2.5 }).addTo(g);
        }
      });
    } catch {}
  }

  if (tipo === 'infra') {
    try {
      const c = mapa.getCenter();
      const q = `[out:json][timeout:20];(node["amenity"~"hospital|clinic"](around:25000,${c.lat},${c.lng});node["man_made"="water_tower"](around:25000,${c.lat},${c.lng});node["power"="substation"](around:25000,${c.lat},${c.lng}););out body;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q) });
      const data = await res.json();
      (data.elements || []).forEach(el => {
        const t = el.tags || {};
        let color = '#0ea5e9', ico = '🏥', label = t.name || 'Hospital';
        if (t.power === 'substation') { color = '#f59e0b'; ico = '⚡'; label = t.name || 'Subestación'; }
        else if (t.man_made === 'water_tower') { color = '#38bdf8'; ico = '💧'; label = t.name || 'Punto de agua'; }
        L.circleMarker([el.lat, el.lon], {
          radius: 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1
        }).bindPopup(`<b>${ico} ${label}</b>`).addTo(g);
      });
    } catch {}
  }
}