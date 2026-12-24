const ORS_KEY_RUTA = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImI3YTFhOWEzNjkyNTQ1MjJiM2Y1MDM4YjU4MjEzM2Q5IiwiaCI6Im11cm11cjY0In0=';

window.calcularRuta = async function(origen, destino) {
  // 1. GraphHopper (más abierto, sin API key)
  try {
    const url = `https://graphhopper.com/api/1/route?point=${origen.lat},${origen.lng}&point=${destino.lat},${destino.lng}&vehicle=car&locale=es&instructions=true&points_encoded=false&key=`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.paths && data.paths[0]) {
      const p = data.paths[0];
      const coords = p.points.coordinates.map(c => [c[1], c[0]]);
      const pasos = (p.instructions || []).map(s => ({
        instruccion: s.text,
        distancia: s.distance
      }));
      return {
        distance: p.distance,
        duration: p.time / 1000,
        geometry: { type: 'LineString', coordinates: p.points.coordinates },
        legs: [{ steps: pasos }]
      };
    }
  } catch (e) { console.warn('GraphHopper falló:', e); }

  // 2. Respaldo: OSRM
  const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
  const servidores = [
    `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`
  ];
  for (const url of servidores) {
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (data.routes && data.routes[0]) return data.routes[0];
    } catch {}
  }

  // 3. Último recurso: línea recta
  if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
};
  try {
    const res = await fetch('https://api.heigit.org/v2/directions/driving-car/geojson', {
      method: 'POST',
      headers: {
        'Authorization': ORS_KEY_RUTA,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        coordinates: [[origen.lng, origen.lat], [destino.lng, destino.lat]],
        language: 'es',
        instructions: true
      })
    });
    const data = await res.json();
    if (data.features && data.features[0]) {
      const f = data.features[0];
      const props = f.properties;
      const pasos = (props.segments?.[0]?.steps || []).map(s => ({
        instruccion: s.instruction,
        distancia: s.distance
      }));
      return {
        distance: props.summary.distance,
        duration: props.summary.duration,
        geometry: f.geometry,
        legs: [{ steps: pasos }]
      };
    }
  } catch (e) { console.warn('HeiGIT falló:', e); }

  const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
  const servidores = [
    `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`
  ];
  for (const url of servidores) {
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (data.routes && data.routes[0]) return data.routes[0];
    } catch {}
  }

  if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
};

window.mostrarRuta = function(ruta, destinoNombre) {
  const panel = document.getElementById('route-panel');
  panel.style.display = 'block';

  const km = (ruta.distance / 1000).toFixed(1);
  const hora = new Date().getHours();
  const esPico = (hora >= 7 && hora <= 9) || (hora >= 17 && hora <= 19);
  const tiempo = Math.round((ruta.duration / 60) * (esPico ? 1.35 : 1.1));
  const trafico = esPico ? '🔴 Tráfico pesado' : '🟢 Tráfico fluido';

  document.getElementById('route-title').textContent = `🧭 Ruta hacia ${destinoNombre}`;
  document.getElementById('route-stats').innerHTML = `<span>🚗 ${tiempo} min</span><span>📏 ${km} km</span><span>${trafico}</span>`;

  const pasos = [];
  (ruta.legs || []).forEach(leg => (leg.steps || []).forEach(s => {
    const dist = s.distancia ?? s.distance ?? 0;
    const texto = s.instruccion ? s.instruccion : `${s.maneuver?.type || 'avanza'} en <b>${s.name || 'vía'}</b>`;
    const distStr = dist > 1000 ? `${(dist/1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    pasos.push(`${texto} <span style="color:#94a3b8">(${distStr})</span>`);
  }));
  document.getElementById('route-steps').innerHTML = pasos.slice(0, 20).map(p => `<li>${p}</li>`).join('');

  if (rutaLayer) mapa.removeLayer(rutaLayer);
  const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);
  rutaLayer = L.polyline(coords, { color: '#00d4ff', weight: 6 }).addTo(mapa);

  if (window.rutaSombra) mapa.removeLayer(window.rutaSombra);
  window.rutaSombra = L.polyline(coords, { color: '#000', weight: 10, opacity: 0.35 }).addTo(mapa);

  if (window.marcadorDestinoRuta) mapa.removeLayer(window.marcadorDestinoRuta);
  const fin = coords[coords.length - 1];
  const icono = L.divIcon({ html: '<div style="font-size:22px">🏁</div>', iconSize: [22,22], iconAnchor: [11,22] });
  window.marcadorDestinoRuta = L.marker(fin, { icon: icono }).addTo(mapa);

  mapa.fitBounds(rutaLayer.getBounds(), { padding: [60, 60] });
};