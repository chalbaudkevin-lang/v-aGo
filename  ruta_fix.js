// ===== RUTA REAL POR CALLES (WORKER GET) + TARJETA GRIDPULSE =====
window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER_RUTA = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';

    function decodePolyline(str) {
      let index = 0, lat = 0, lng = 0, coordinates = [];
      while (index < str.length) {
        let b, shift = 0, result = 0;
        do {
          b = str.charCodeAt(index++) - 63;
          result |= (b & 0x1f) << shift;
          shift += 5;
        } while (b >= 0x20);
        let dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
        lat += dlat;

        shift = 0; result = 0;
        do {
          b = str.charCodeAt(index++) - 63;
          result |= (b & 0x1f) << shift;
          shift += 5;
        } while (b >= 0x20);
        let dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
        lng += dlng;

        coordinates.push([lat / 1e5, lng / 1e5]); // Leaflet usa [lat, lng]
      }
      return coordinates;
    }

    window.activarRutaHaciaMi = async () => {
      if (!destinoActual) return alert('Toca primero un destino en el mapa.');

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const coords = `${origen.lng},${origen.lat};${destinoActual.lng},${destinoActual.lat}`;
        const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full`;

        try {
          const res = await fetch(WORKER_RUTA + encodeURIComponent(urlOSRM));
          const data = await res.json();

          if (!data.routes || !data.routes[0]) {
            return alert('No se pudo calcular la ruta.');
          }

          const r = data.routes[0];
          const puntos = decodePolyline(r.geometry);

          // Ocultar tarjeta de ubicación
          const locCard = document.getElementById('location-card');
          if (locCard) locCard.style.display = 'none';

          // Dibujar ruta neón
          if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);
          window.rutaLayer = L.polyline(puntos, {
            color: '#22d3ee',
            weight: 7,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
            className: 'ruta-neon'
          }).addTo(mapa);

          // Zoom controlado
          const bounds = L.latLngBounds(puntos);
          mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });

          // Calcular km y tiempo
          const km = r.distance / 1000;
          const tiempo = Math.round(r.duration / 60);

          // Detectar si cruza zona sin luz
          let hayCorte = false;
          try {
            if (typeof geoJSONData !== 'undefined' && geoJSONData?.features && typeof conteoPorCircuito !== 'undefined') {
              const coordsLngLat = puntos.map(p => [p[1], p[0]]);
              const linea = turf.lineString(coordsLngLat);
              hayCorte = geoJSONData.features.some(f => {
                const circ = f.properties.circuito;
                const netos = conteoPorCircuito[circ] || 0;
                return netos >= 1 && turf.booleanIntersects(linea, f);
              });
            }
          } catch (e) {}

          // Mostrar tarjeta nueva
          document.getElementById('ruta-resumen-txt').textContent = `${tiempo} min · ${km.toFixed(1)} km`;
          document.getElementById('ruta-instruccion-txt').textContent = 'Sigue la ruta marcada por las calles';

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

        } catch (e) {
          console.warn('Error ruta:', e);
          alert('No se pudo calcular la ruta.');
        }
      }, () => alert('Activa la ubicación.'));
    };

    window.cerrarRutaNueva = function() {
      document.getElementById('ruta-sheet').classList.remove('abierto');
    };

    window.finalizarRuta = function() {
      window.cerrarRutaNueva();
      if (window.rutaLayer) {
        mapa.removeLayer(window.rutaLayer);
        window.rutaLayer = null;
      }
    };

  }, 800);
});