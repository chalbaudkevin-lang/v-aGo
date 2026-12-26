// ===== INTERCEPTOR DEL BOTÓN CÓMO LLEGAR =====
window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';

    async function calcularRutaReal(origen, destino) {
      try {
        const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
        const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;
        const res = await fetch(WORKER, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlOSRM })
        });
        const data = await res.json();
        if (data.routes && data.routes[0]) return data.routes[0];
      } catch (e) { console.warn('Ruta falló:', e); }
      return null;
    }

    async function ejecutarRuta() {
      if (typeof destinoActual === 'undefined' || !destinoActual) {
        return alert('Toca primero un destino en el mapa.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await calcularRutaReal(origen, destinoActual);
        if (!ruta) return alert('No se pudo calcular la ruta.');

        document.getElementById('location-card').style.display = 'none';

        const panel = document.getElementById('route-panel');
        panel.style.display = 'block';

        const km = (ruta.distance / 1000).toFixed(1);
        const tiempo = Math.round(ruta.duration / 60);
        const trafico = '🟢 Tráfico fluido';

        document.getElementById('route-title').textContent = `🧭 Ruta hacia ${destinoActual.nombre}`;
        document.getElementById('route-stats').innerHTML = `<span>🚗 ${tiempo} min</span><span>📏 ${km} km</span><span>${trafico}</span>`;

        const pasos = [];
        (ruta.legs?.[0]?.steps || []).forEach(s => {
          const dist = s.distance > 1000 ? `${(s.distance/1000).toFixed(1)} km` : `${Math.round(s.distance)} m`;
          pasos.push(`${s.maneuver?.type || 'avanza'} en <b>${s.name || 'vía'}</b> (${dist})`);
        });
        document.getElementById('route-steps').innerHTML = pasos.slice(0, 15).map(p => `<li>${p}</li>`).join('') || '<li>Ruta calculada</li>';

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
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        ejecutarRuta();
      });
    }
  }, 1000);
});