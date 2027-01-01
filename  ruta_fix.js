// ===== RUTA VIA WORKER + DIAGNÓSTICO =====
window.addEventListener('load', () => {
  setTimeout(() => {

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

        coordinates.push([lng / 1e5, lat / 1e5]);
      }
      return coordinates;
    }

    async function calcularRutaReal(origen, destino) {
      const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
      const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full`;

      try {
        const res = await fetch('https://vago-proxy-git.chalbaudkevin.workers.dev/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urlOSRM })
        });

        const texto = await res.text();
        console.log('Worker respondió:', texto);

        const data = JSON.parse(texto);
        const r = data.routes?.[0];
        if (r) {
          if (typeof r.geometry === 'string') {
            r.geometry = { type: 'LineString', coordinates: decodePolyline(r.geometry) };
          } else if (r.geometry && r.geometry.coordinates) {
            // ya viene como GeoJSON
          } else {
            alert('Worker devolvió geometry vacía: ' + JSON.stringify(data).slice(0, 300));
            return null;
          }
          return r;
        } else {
          alert('Worker devolvió sin routes: ' + texto.slice(0, 300));
          return null;
        }
      } catch (e) {
        alert('Error con el Worker: ' + e.message);
        console.error(e);
        return null;
      }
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

        if (window.rutaLayer) mapa.removeLayer(window.rutaLayer);
        window.rutaLayer = L.polyline(coords, {
          color: '#22d3ee', weight: 7, opacity: 0.95,
          lineCap: 'round', lineJoin: 'round', className: 'ruta-neon'
        }).addTo(mapa);

        try {
          mapa.fitBounds(window.rutaLayer.getBounds(), { padding: [40, 40], maxZoom: 16 });
        } catch (e) {}

        document.getElementById('ruta-resumen-txt').textContent = `${tiempo} min · ${km.toFixed(1)} km`;
        document.getElementById('ruta-instruccion-txt').textContent = instruccion;
        const chip = document.getElementById('ruta-chip-luz');
        chip.textContent = '✓ Ruta con luz estable';
        chip.style.background = 'rgba(34,197,94,0.16)';
        chip.style.borderColor = 'rgba(34,197,94,0.45)';
        chip.style.color = '#86efac';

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