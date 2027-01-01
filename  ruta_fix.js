// ===== RUTA REAL POR CALLES + TARJETA GRIDPULSE =====
window.addEventListener('load', () => {
  setTimeout(() => {
    const WORKER_RUTA = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';

    async function calcularRutaReal(origen, destino) {
      const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
      const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true&language=es`;

      // 1. Intentar con el Worker proxy
      try {
        const res = await fetch(WORKER_RUTA, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlOSRM })
        });
        const data = await res.json();
        const r = data.routes?.[0] || (data.geometry ? data : null);
        if (r && r.geometry) return r;
      } catch (e) { console.warn('Proxy falló:', e); }

      // 2. Intentar directo con OSRM
      try {
        const res2 = await fetch(urlOSRM);
        const data2 = await res2.json();
        if (data2.routes && data2.routes[0]) return data2.routes[0];
      } catch (e) { console.warn('OSRM directo falló:', e); }

      // 3. Fallback con OpenRouteService usando ORS_KEY
      try {
        const res3 = await fetch('https://api.openrouteservice.org/v2/directions/driving-car/geojson', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': ORS_KEY
          },
          body: JSON.stringify({
            coordinates: [[origen.lng, origen.lat], [destino.lng, destino.lat]],
            language: 'es'
          })
        });
        const data3 = await res3.json();
        const feat = data3.features?.[0];
        if (feat) {
          const props = feat.properties?.summary || {};
          return {
            distance: props.distance || 0,
            duration: props.duration || 0,
            geometry: feat.geometry,
            legs: [{ steps: [] }]
          };
        }
      } catch (e) { console.warn('ORS falló:', e); }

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

        const locCard = document.getElementById('location-card');
        if (locCard) locCard.style.display = 'none';

        const km = ruta.distance / 1000;
        const tiempo = Math.round(ruta.duration / 60);
        const instruccion = ruta.legs?.[0]?.steps?.[0]?.instruction
          || (ruta.legs?.[0]?.steps?.[0]?.name
            ? `Avanza por ${ruta.legs[0].steps[0].name}`
            : 'Sigue la ruta marcada');

        const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);

        dibujarRutaNeon(coords);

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
        } catch (e) { console.warn('Chequeo corte falló:', e); }

        mostrarRutaNueva(km, tiempo, instruccion, hayCorte);

        if (typeof agregarFlechasRuta === 'function') {
          agregarFlechasRuta(coords);
        }
      }, () => alert('Activa la ubicación.'));
    };

    // ===== TARJETA NUEVA =====
    window.mostrarRutaNueva = function(distanciaKm, tiempoMin, instruccion, hayCorte) {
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
    };

    window.cerrarRutaNueva = function() {
      document.getElementById('ruta-sheet').classList.remove('abierto');
    };

    window.finalizarRuta = function() {
      window.cerrarRutaNueva();
      if (typeof rutaLayer !== 'undefined' && rutaLayer) {
        mapa.removeLayer(rutaLayer);
        rutaLayer = null;
      }
    };

    window.dibujarRutaNeon = function(coords) {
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

      mapa.fitBounds(rutaLayer.getBounds(), { padding: [40, 40] });
    };

  }, 800);
});