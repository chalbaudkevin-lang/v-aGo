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

    // Ocultar tarjeta de ubicación vieja
document.getElementById('location-card').style.display = 'none';

const km = ruta.distance / 1000;
const tiempo = Math.round(ruta.duration / 60);
const instruccion = ruta.legs?.[0]?.steps?.[0]?.instruction
  || (ruta.legs?.[0]?.steps?.[0]?.name
    ? `Avanza por ${ruta.legs[0].steps[0].name}`
    : 'Sigue la ruta marcada');

// Convertir coords [lng, lat] a Leaflet [lat, lng]
const coords = ruta.geometry.coordinates.map(c => [c[1], c[0]]);

// Dibujar ruta neón
dibujarRutaNeon(coords);

// Detectar si cruza una zona con corte de luz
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

// Mostrar tarjeta nueva
mostrarRutaNueva(km, tiempo, instruccion, hayCorte);


// ===== RUTA NUEVA ESTILO GRIDPULSE =====
        // Flechas opcionales
        if (typeof agregarFlechasRuta === 'function') {
          agregarFlechasRuta(coords);
        }
      }, () => alert('Activa la ubicación.'));
    };
  }, 800);
});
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