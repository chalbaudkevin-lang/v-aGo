// ===== NAVEGACIÓN AVANZADA CON WORKER CORREGIDO =====
const ORS_KEY_RUTA = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImI3YTFhOWEzNjkyNTQ1MjJiM2Y1MDM4YjU4MjEzM2Q5IiwiaCI6Im11cm11cjY0In0=';
const WORKER_BASE = 'https://vago-proxy-git.chalbaudkevin.workers.dev/?url=';

window.calcularRuta = async function(origen, destino) {
  // 1. OSRM por Worker (con geometría real y pasos)
  try {
    const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
    const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;
    const res = await fetch(WORKER_BASE + encodeURIComponent(urlOSRM));
    const data = await res.json();
    if (data.routes && data.routes[0]) {
      return data.routes[0];
    }
  } catch (e) { console.warn('OSRM Worker falló:', e); }

  // 2. HeiGIT/ORS por Worker (respaldo)
  try {
    const urlORS = 'https://api.heigit.org/v2/directions/driving-car';
    const res = await fetch(WORKER_BASE + encodeURIComponent(urlORS), {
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
    if (data.routes && data.routes[0]) {
      return data.routes[0];
    }
  } catch (e) { console.warn('HeiGIT Worker falló:', e); }

  // 3. Último recurso: línea recta
  if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
};