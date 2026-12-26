// ===== INTERCEPTOR DEL BOTÓN CÓMO LLEGAR =====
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

    async function calcularRutaReal(origen, destino) {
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
            geometry: { type: 'LineString', coordinates: puntos }
          };
        }
      } catch (e) { console.warn('Ruta falló:', e); }
      return null;
    }

    async function ejecutarRuta() {
      if (!destinoActual) return alert('Toca primero un destino en el mapa.');

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await calcularRutaReal(origen, destinoActual);
        if (!ruta) return alert('No se pudo calcular la ruta.');

        // Ocultar panel de ubicación
        document.getElementById('location-card').style.display = 'none';

        // Mostrar panel de ruta
        const panel = document.getElementById('route-panel');
        panel.style.display = 'block';

        const km = (ruta.distance / 1000).toFixed(1);
        const tiempo = Math.round(ruta.duration / 60);
        const trafico = '🟢 Tráfico fluido';

        document.getElementById('route-title').textContent = `🧭 Ruta hacia ${destinoActual.nombre}`;
        document.getElementById('route-stats').innerHTML = `<span>🚗 ${tiempo} min</span><span>📏 ${km} km</span><span>${trafico}</span>`;
        document.getElementById('route-steps').innerHTML = `<li>Ruta por calles calculada correctamente</li>`;

        // Dibujar ruta
        if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);
        const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);
        window.rutaLayer = L.polyline(coords, { color: '#00d4ff', weight: 6 }).addTo(mapa);

        try {
          const bounds = L.latLngBounds(coords);
          mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
        } catch (e) { console.warn('fitBounds falló:', e); }
      }, () => alert('Activa la ubicación.'));
    }

    // Interceptar el botón "🧭 Cómo llegar a este punto"
    const btn = document.querySelector('button.how-to-btn');
    if (btn) {
      btn.removeAttribute('onclick');
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        ejecutarRuta();
      };
    }
  }, 1000);
});