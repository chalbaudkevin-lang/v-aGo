// ===== RUTA REAL POR CALLES =====
window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER_RUTA = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';

    async function calcularRutaReal(origen, destino) {
      try {
        const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
        const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;
        const res = await fetch(WORKER_RUTA, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlOSRM })
        });
        const data = await res.json();
        if (data.routes && data.routes[0]) return data.routes[0];
      } catch (e) { console.warn('Ruta falló:', e); }
      return null;
    }

    window.activarRutaHaciaMi = async function() {
      if (typeof destinoActual === 'undefined' || !destinoActual) {
        return alert('Toca primero un destino en el mapa.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await calcularRutaReal(origen, destinoActual);
        if (!ruta) return alert('No se pudo calcular la ruta.');

        document.getElementById('location-card').style.display = 'none';
        document.getElementById('route-panel').style.display = 'block';

        const km = (ruta.distance / 1000).toFixed(1);
        const tiempo = Math.round(ruta.duration / 60);

        document.getElementById('route-title').textContent = `🧭 Ruta hacia ${destinoActual.nombre}`;
        document.getElementById('route-stats').innerHTML = `<span>🚗 ${tiempo} min</span><span>📏 ${km} km</span><span>🟢 Tráfico fluido</span>`;

        const pasos = [];
        (ruta.legs?.[0]?.steps || []).forEach(s => {
          const dist = s.distance > 1000 ? `${(s.distance/1000).toFixed(1)} km` : `${Math.round(s.distance)} m`;
          pasos.push(`${s.maneuver?.type || 'avanza'} en <b>${s.name || 'vía'}</b> (${dist})`);
        });
        document.getElementById('route-steps').innerHTML = pasos.slice(0, 15).map(p => `<li>${p}</li>`).join('');

        if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);
        const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);
        window.rutaLayer = L.polyline(coords, { color: '#00d4ff', weight: 6 }).addTo(mapa);

        try {
          const bounds = L.latLngBounds(coords);
          mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
        } catch (e) { console.warn('fitBounds falló:', e); }
      }, () => alert('Activa la ubicación.'));
    };
  }, 800);
});
// ===== RUTA NUEVA ESTILO GRIDPULSE =====
function mostrarRutaNueva(distanciaKm, tiempoMin, instruccion, hayCorte) {
  document.getElementById('ruta-resumen-txt').textContent =
    `${tiempoMin} min · ${distanciaKm.toFixed(1)} km`;
  document.getElementById('ruta-instruccion-txt').textContent =
    instruccion || 'Sigue la ruta marcada';

  const chip = document.getElementById('ruta-chip-luz');
  if (hayCorte) {
    chip.textContent = '⚠ Ruta cruza zona sin luz';
    chip.style.background = 'rgba(239,68,68,0.16)';
    chip.style.borderColor = 'rgba(239,68,68,0.5)';
    chip.style.color = '#fca5a5';
  } else {
    chip.textContent = '✓ Ruta con luz estable';
    chip.style.background = 'rgba(34,197,94,0.16)';
    chip.style.borderColor = 'rgba(34,197,94,0.45)';
    chip.style.color = '#86efac';
  }

  document.getElementById('ruta-sheet').classList.add('abierto');
}

function cerrarRutaNueva() {
  document.getElementById('ruta-sheet').classList.remove('abierto');
}

function finalizarRuta() {
  cerrarRutaNueva();
  if (typeof rutaLayer !== 'undefined' && rutaLayer) {
    mapa.removeLayer(rutaLayer);
    rutaLayer = null;
  }
}

// Dibujar ruta con estilo neón
function dibujarRutaNeon(coords) {
  if (typeof rutaLayer !== 'undefined' && rutaLayer) {
    mapa.removeLayer(rutaLayer);
  }
  rutaLayer = L.polyline(coords, {
    color: '#22d3ee',
    weight: 7,
    opacity: 0.95,
    lineCap: 'round',
    lineJoin: 'round',
    className: 'ruta-neon'
  }).addTo(mapa);

  // Ajustar vista a la ruta
  mapa.fitBounds(rutaLayer.getBounds(), { padding: [40, 40] });
}