// ===== NAVEGACIÓN AVANZADA CON PROXY CORS =====
const ORS_KEY_RUTA = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6ImI3YTFhOWEzNjkyNTQ1MjJiM2Y1MDM4YjU4MjEzM2Q5IiwiaCI6Im11cm11cjY0In0=';

function decodePolylineRuta(str) {
  let index = 0, lat = 0, lng = 0;
  const coords = [];
  while (index < str.length) {
    let b, shift = 0, result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : (result >> 1);
    shift = 0; result = 0;
    do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += (result & 1) ? ~(result >> 1) : (result >> 1);
    coords.push([lng / 1000, lat / 1000]);
  }
  return coords;
}

window.calcularRuta = async function(origen, destino) {
  // 1. HeiGIT/ORS por proxy CORS (evita bloqueo de operadora)
  try {
    const urlOriginal = 'https://api.heigit.org/v2/directions/driving-car';
    const proxied = 'https://corsproxy.io/?' + encodeURIComponent(urlOriginal);
    const res = await fetch(proxied, {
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
      const r = data.routes[0];
      const coords = decodePolylineRuta(r.geometry);
      const pasos = (r.segments?.[0]?.steps || []).map(s => ({
        instruccion: s.instruction,
        distancia: s.distance
      }));
      return {
        distance: r.summary.distance * 1000,
        duration: r.summary.duration,
        geometry: { type: 'LineString', coordinates: coords },
        legs: [{ steps: pasos }]
      };
    }
  } catch (e) { console.warn('HeiGIT proxy falló:', e); }

  // 2. OSRM por proxy CORS
  try {
    const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
    const urlOriginal = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;
    const proxied = 'https://corsproxy.io/?' + encodeURIComponent(urlOriginal);
    const res = await fetch(proxied);
    const data = await res.json();
    if (data.routes && data.routes[0]) return data.routes[0];
  } catch (e) { console.warn('OSRM proxy falló:', e); }

  // 3. Último recurso: línea recta
  if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
};