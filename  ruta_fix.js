// ===== FIX DE RUTA Y ZOOM CORREGIDO =====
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
        const dist = s.distance > 1000 ? `${(s.distance/1000).toFixed(1)} km` : `${Math.round(s.distance)} m`;
        pasos.push(`${s.maneuver?.type || 'avanza'} en <b>${s.name || 'vía'}</b> (${dist})`);
      }));
      document.getElementById('route-steps').innerHTML = pasos.slice(0, 15).map(p => `<li>${p}</li>`).join('');

      if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);

      // Asegurar coordenadas válidas antes de dibujar
      let coords = [];
      if (ruta.geometry && ruta.geometry.coordinates) {
        coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);
      }
      if (coords.length < 2) {
        alert('No se pudo calcular la ruta por calles. Se muestra línea recta.');
        return;
      }

      window.rutaLayer = L.polyline(coords, { color: '#00d4ff', weight: 6 }).addTo(mapa);

      // Zoom controlado con maxZoom 16 para no alejarse
      try {
        const bounds = L.latLngBounds(coords);
        mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      } catch (e) {
        console.warn('fitBounds falló:', e);
      }
    };

    window.activarRutaHaciaMi = () => {
      if (!destinoActual) return alert('Toca primero un destino en el mapa.');
      navigator.geolocation.getCurrentPosition(async (pos) => {
        document.getElementById('location-card').style.display = 'none';
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await window.calcularRuta(origen, destinoActual);
        window.mostrarRuta(ruta, destinoActual.nombre);
      }, () => alert('Activa la ubicación.'));
    };
  }, 800);
});