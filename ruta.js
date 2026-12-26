// ===== NAVEGACIÓN CORREGIDA (sobrescribe calcularRuta global) =====
const WORKER_RUTA = 'https://vago-proxy-git.chalbaudkevin.workers.dev/?url=';

window.calcularRuta = async function(origen, destino) {
  try {
    const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
    const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;
    const res = await fetch(WORKER_RUTA + encodeURIComponent(urlOSRM));
    const data = await res.json();
    if (data.routes && data.routes[0]) {
      return data.routes[0];
    }
  } catch (e) { console.warn('OSRM Worker falló:', e); }

  if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
};