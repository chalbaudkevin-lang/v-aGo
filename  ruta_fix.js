// ===== FIX DE RUTA SIN TOCAR index.html =====
// Reemplaza la función interna calcularRuta y mostrarRuta usando el Worker

window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER = 'https://vago-proxy-git.chalbaudkevin.workers.dev/?url=';

    function decodePolyline(str) {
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

    // Sobrescribe la función global de ruta
    window.calcularRuta = async function(origen, destino) {
      try {
        const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
        const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full`;
        const res = await fetch(WORKER + encodeURIComponent(urlOSRM));
        const data = await res.json();
        if (data.routes && data.routes[0]) {
          const r = data.routes[0];
          const puntos = decodePolyline(r.geometry);
          return {
            distance: r.distance,
            duration: r.duration,
            geometry: { type: 'LineString', coordinates: puntos },
            legs: [{
              steps: [
                { maneuver: { type: 'depart' }, name: 'Origen', distance: 0 },
                { maneuver: { type: 'arrive' }, name: 'Destino', distance: r.distance }
              ]
            }]
          };
        }
      } catch (e) { console.warn('Ruta Worker falló:', e); }
      if (typeof rutaRecta === 'function') return rutaRecta(origen, destino);
    };

    // Sobrescribe activarRutaHaciaMi para usar window.calcularRuta
    window.activarRutaHaciaMi = () => {
      if (!destinoActual) return alert('Toca primero un destino en el mapa.');
      navigator.geolocation.getCurrentPosition(async (pos) => {
        document.getElementById('location-card').style.display = 'none';
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await window.calcularRuta(origen, destinoActual);
        mostrarRuta(ruta, destinoActual.nombre);
      }, () => alert('Activa la ubicación.'));
    };
  }, 800);
});