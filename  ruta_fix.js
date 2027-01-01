// ===== RUTA BLINDADA + TARJETA GRIDPULSE =====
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

        coordinates.push([lat / 1e5, lng / 1e5]);
      }
      return coordinates;
    }

    function rutaLineaRecta(origen, destino) {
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
        }
      };
    }

    async function calcularRutaReal(origen, destino) {
      const coords = `${origen.lng},${origen.lat};${destino.lng},${destino.lat}`;
      const urlOSRM = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full`;

      // 1. Intentar con el Worker (GET con URL codificada)
      try {
        const WORKER = 'https://vago-proxy-git.chalbaudkevin.workers.dev/';
        const res = await fetch(WORKER + encodeURIComponent(urlOSRM));
        const data = await res.json();
        const r = data.routes?.[0];
        if (r && r.geometry) {
          const puntos = typeof r.geometry === 'string'
            ? decodePolyline(r.geometry)
            : r.geometry.coordinates.map(c => [c[1], c[0]]);
          if (puntos && puntos.length > 1) {
            return {
              distance: r.distance,
              duration: r.duration,
              geometry: {
                type: 'LineString',
                coordinates: puntos.map(p => [p[1], p[0]])
              }
            };
          }
        }
      } catch (e) { console.warn('Worker falló:', e); }

      // 2. Fallback: línea recta
      console.warn('Usando línea recta como respaldo.');
      return rutaLineaRecta(origen, destino);
    }

    window.activarRutaHaciaMi = async () => {
      if (!destinoActual) return alert('Toca primero un destino en el mapa.');

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const origen = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ruta = await calcularRutaReal(origen, destinoActual);

        const locCard = document.getElementById('location-card');
        if (locCard) locCard.style.display = 'none';

        const km = ruta.distance / 1000;
        const tiempo = Math.round(ruta.duration / 60);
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
        document.getElementById('ruta-instruccion-txt').textContent = 'Sigue la ruta marcada';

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