// ===== RUTA REAL POR CALLES VIA WORKER CLOUDFLARE + TARJETA GRIDPULSE =====
window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER_RUTA = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';

    // Decodificador de polilínea de OSRM (formato Google/OSRM)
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

        coordinates.push([lng / 1e5, lat / 1e5]); // [lng, lat]
      }
      return coordinates;
    }

    async function calcularRutaReal(origen, destino) {
      // URL SIMPLE sin & (solo ?overview=full) para que el Worker no la corte
      const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
      const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full`;

      try {
        const res = await fetch(WORKER_RUTA, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlOSRM })
        });
        const data = await res.json();
        const r = data.routes?.[0];
        if (r && r.geometry) {
          // Si viene como polyline codificada, decodificar
          if (typeof r.geometry === 'string') {
            r.geometry = {
              type: 'LineString',
              coordinates: decodePolyline(r.geometry)
            };
          }
          return r;
        }
      } catch (e) { console.warn('Worker proxy falló:', e); }

      // Fallback: línea recta si el Worker falla
      const R = 6371;
      const dLat = (destino.lat - origen.lat) * Math.PI / 180;
      const dLng = (destino.lng - origen.lng) * Math.PI / 180;
      const x = Math.sin(dLat/2)**2 + Math.cos(origen.lat*Math.PI/180) * Math.cos(destino.lat*Math.PI/180) * Math.sin(dLng/2)**2;
      const km = R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
      return {
        distance: km * 1000,
        duration: Math.round((km / 40) * 60 * 60),
        geometry: {
          type: 'LineString',
          coordinates: [[origen.lng, origen.lat], [destino.lng, destino.lat]]
        },
        legs: [{ steps: [{ instruction: 'Ruta aproximada en línea recta', name: 'Vía directa' }] }]
      };
    }

    window.activarRutaHaciaMi = async function() {
      if (typeof destinoActual === 'undefined' || !destinoActual) {
        return alert('Toca primero un destino en el mapa.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await calcularRutaReal(origen, destinoActual);
        if (!ruta) return alert('No se pudo calcular la ruta.');

        const locCard = document.getElementById('location-card');
        if (locCard) locCard.style.display = 'none';

        const km = ruta.distance / 1000;
        const tiempo = Math.round(ruta.duration / 60);
        const instruccion = ruta.legs?.[0]?.steps?.[0]?.instruction || 'Sigue la ruta marcada';

        const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);

        // Dibujar ruta neón
        if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);
        window.rutaLayer = L.polyline(coords, {
          color: '#22d3ee', weight: 7, opacity: 0.95,
          lineCap: 'round', lineJoin: 'round', className: 'ruta-neon'
        }).addTo(mapa);

        // Ajustar vista con límite de zoom (maxZoom: 16)
        try {
          mapa.fitBounds(window.rutaLayer.getBounds(), {
            padding: [40, 40],
            maxZoom: 16
          });
        } catch (e) {}

        // Detectar si cruza zona sin luz
        let hayCorte = false;
        try {
          if (typeof geoJSONData !== 'undefined' && geoJSONData?.features && typeof conteoPorCircuito !== 'undefined') {
            const linea = turf.lineString(ruta.geometry.coordinates);
            hayCorte = geoJSONData.features.some(f => {
              const circ = f.properties.circuito;
              const netos = conteoPorCircuito[circ] || 0;
              return netos >= 1 && turf.booleanIntersects(linea, f);
            });
          }
        } catch (e) {}

        // Mostrar tarjeta nueva
        document.getElementById('ruta-resumen-txt').textContent =
          `${tiempo} min · ${km.toFixed(1)} km`;
        document.getElementById('ruta-instruccion-txt').textContent =
          instruccion;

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