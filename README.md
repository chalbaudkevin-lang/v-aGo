<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<title>v-aGo Earth</title>
<link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Roboto', system-ui, sans-serif; }
  body, html { width: 100%; height: 100%; overflow: hidden; background: #000; }
  #map { position: absolute; inset: 0; z-index: 1; }

  /* Barra superior estilo Earth */
  .search-bar {
    position: absolute; top: 12px; left: 12px; right: 12px; z-index: 10;
    background: rgba(32, 33, 36, 0.92); backdrop-filter: blur(10px);
    border-radius: 28px; padding: 10px 16px; display: flex; align-items: center; gap: 10px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.1);
  }
  .search-bar input {
    flex: 1; background: transparent; border: none; outline: none;
    color: #fff; font-size: 0.92rem;
  }
  .search-bar input::placeholder { color: #9aa0a6; }
  .search-icon { color: #8ab4f8; font-size: 1.1rem; }
  .clear-btn { color: #9aa0a6; background: none; border: none; font-size: 1.1rem; cursor: pointer; }

  /* Botones flotantes */
  .floating-controls {
    position: absolute; right: 12px; top: 72px; z-index: 10;
    display: flex; flex-direction: column; gap: 10px;
  }
  .earth-btn {
    width: 44px; height: 44px; border-radius: 50%;
    background: rgba(32, 33, 36, 0.88); backdrop-filter: blur(8px);
    color: #e8eaed; border: 1px solid rgba(255,255,255,0.12);
    font-size: 1.1rem; display: flex; align-items: center; justify-content: center;
    box-shadow: 0 4px 12px rgba(0,0,0,0.4); cursor: pointer;
  }
  .earth-btn.active { background: #8ab4f8; color: #202124; border-color: #8ab4f8; }

  /* Tarjeta inferior de ubicación */
  .location-card {
    position: absolute; bottom: 18px; left: 12px; right: 12px; z-index: 10;
    background: rgba(32, 33, 36, 0.94); backdrop-filter: blur(10px);
    border-radius: 16px; padding: 14px 16px; color: #fff;
    box-shadow: 0 6px 20px rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.1);
    display: none;
  }
  .location-card .title { font-size: 1rem; font-weight: 700; display: flex; align-items: center; gap: 6px; }
  .location-card .address { font-size: 0.82rem; color: #bdc1c6; margin-top: 4px; }
  .location-card .coords { font-size: 0.74rem; color: #8ab4f8; margin-top: 4px; }
  .location-card .extra { font-size: 0.74rem; color: #9aa0a6; margin-top: 4px; display: flex; justify-content: space-between; }

  /* Panel de resultados de búsqueda */
  .results-panel {
    position: absolute; top: 68px; left: 12px; right: 68px; z-index: 12;
    background: rgba(32, 33, 36, 0.96); backdrop-filter: blur(10px);
    border-radius: 14px; max-height: 40vh; overflow-y: auto; display: none;
    border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 8px 24px rgba(0,0,0,0.5);
  }
  .result-item {
    padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.08);
    color: #fff; font-size: 0.85rem; cursor: pointer;
  }
  .result-item:last-child { border-bottom: none; }
  .result-item .sub { font-size: 0.72rem; color: #9aa0a6; margin-top: 2px; }
</style>
</head>
<body>

<div id="map"></div>

<div class="search-bar">
  <span class="search-icon">🔍</span>
  <input id="search-input" type="text" placeholder="Buscar lugar, dirección o coordenadas..." oninput="buscarLugar(this.value)" />
  <button class="clear-btn" onclick="limpiarBusqueda()">✕</button>
</div>

<div class="results-panel" id="results-panel"></div>

<div class="floating-controls">
  <button class="earth-btn active" id="btn-3d" onclick="toggle3D()" title="3D">3D</button>
  <button class="earth-btn" onclick="irAMiUbicacion()" title="Mi ubicación">📍</button>
  <button class="earth-btn" onclick="toggleMapaBase()" title="Satélite/Mapa">🛰️</button>
</div>

<div class="location-card" id="location-card">
  <div class="title">📍 <span id="loc-title">Mi ubicación actual</span></div>
  <div class="address" id="loc-address">Obteniendo dirección...</div>
  <div class="coords" id="loc-coords"></div>
  <div class="extra">
    <span id="loc-altitude">Altitud: —</span>
    <span id="loc-precision">Precisión: —</span>
  </div>
</div>

<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script>
let mapa, modo3D = true, modoSatelite = true;
let marcadorUsuario = null, watchId = null;

function initMap() {
  mapa = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {
        'sat': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256, maxzoom: 19
        },
        'lab': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256
        },
        'streets': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256, maxzoom: 19
        }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#020617' } },
        { id: 'sat', type: 'raster', source: 'sat' },
        { id: 'lab', type: 'raster', source: 'lab', paint: { 'raster-opacity': 0.85 } },
        { id: 'streets', type: 'raster', source: 'streets', layout: { visibility: 'none' } }
      ]
    },
    center: [-66.5, 8.0],
    zoom: 5.5,
    pitch: 60,
    bearing: -15,
    maxBounds: [[-73.5, 0.5], [-59.5, 12.6]],
    antialias: true
  });

  mapa.on('load', () => {
    mapa.addSource('dem', {
      type: 'raster-dem',
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      encoding: 'terrarium', tileSize: 256, maxzoom: 11
    });
    mapa.setTerrain({ source: 'dem', exaggeration: 1.5 });
  });
}

// ===== BUSCADOR: Photon primero, Nominatim respaldo =====
let timeoutBusqueda = null;
function buscarLugar(texto) {
  clearTimeout(timeoutBusqueda);
  const panel = document.getElementById('results-panel');
  if (texto.trim().length < 3) { panel.style.display = 'none'; return; }

  panel.innerHTML = `<div class="result-item">Buscando...</div>`;
  panel.style.display = 'block';

  timeoutBusqueda = setTimeout(async () => {
    try {
      const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(texto)}&limit=6&lang=es`);
      const data = await res.json();
      const feats = (data.features || []).filter(f => f.geometry && f.geometry.coordinates);

      if (feats.length > 0) {
        panel.innerHTML = feats.map(f => {
          const p = f.properties || {};
          const nombre = [p.name, p.street].filter(Boolean).join(' · ') || 'Lugar';
          const sub = [p.city, p.state, p.country].filter(Boolean).join(', ');
          const lng = f.geometry.coordinates[0];
          const lat = f.geometry.coordinates[1];
          const safeName = (nombre + ', ' + sub).replace(/'/g, '');
          return `
            <div class="result-item" onclick="irAResultado(${lat}, ${lng}, '${safeName}')">
              <strong>${nombre}</strong>
              <div class="sub">${sub}</div>
            </div>
          `;
        }).join('');
        return;
      }

      // Respaldo: Nominatim
      const res2 = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(texto)}&limit=5&accept-language=es`);
      const data2 = await res2.json();

      if (data2.length > 0) {
        panel.innerHTML = data2.map(d => {
          const safe = d.display_name.replace(/'/g, '');
          return `
            <div class="result-item" onclick="irAResultado(${d.lat}, ${d.lon}, '${safe}')">
              ${d.display_name}
              <div class="sub">${d.type || ''}</div>
            </div>
          `;
        }).join('');
      } else {
        panel.innerHTML = `<div class="result-item">Sin resultados para "${texto}"</div>`;
      }
    } catch (e) {
      panel.innerHTML = `<div class="result-item">Error de conexión al buscar. Intenta de nuevo.</div>`;
    }
  }, 450);
}

window.irAResultado = (lat, lng, nombre) => {
  document.getElementById('results-panel').style.display = 'none';
  document.getElementById('search-input').value = nombre;
  mapa.flyTo({ center: [lng, lat], zoom: 15, pitch: modo3D ? 60 : 0, bearing: modo3D ? -15 : 0, speed: 1.2 });
};

window.limpiarBusqueda = () => {
  document.getElementById('search-input').value = '';
  document.getElementById('results-panel').style.display = 'none';
};

// ===== DIRECCIÓN DETALLADA: Photon reverse + Nominatim fallback =====
async function obtenerDireccionCompleta(lat, lng) {
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&lang=es`);
    const data = await res.json();
    const f = data.features && data.features[0];
    if (f && f.properties) {
      const p = f.properties;
      const via = p.street || p.name || p.locality || p.district;
      const ciudad = p.city || p.town || p.county || p.state;
      if (via || ciudad) {
        return {
          titulo: via || 'Área residencial',
          direccion: [p.district, ciudad, p.state, p.country].filter(Boolean).join(', ')
        };
      }
    }
  } catch {}

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es&zoom=18&addressdetails=1`);
    const data = await res.json();
    const a = data.address || {};
    const calle = a.road || a.pedestrian || a.footway || a.neighbourhood || a.suburb;
    const ciudad = a.city || a.town || a.village || a.municipality || a.county;
    const estado = a.state;
    if (calle || ciudad) {
      return {
        titulo: calle || 'Área residencial',
        direccion: [a.suburb, ciudad, estado].filter(Boolean).join(', ')
      };
    }
  } catch {}

  return { titulo: 'Ubicación actual', direccion: 'Sin datos de dirección' };
}

window.irAMiUbicacion = () => {
  if (!navigator.geolocation) return alert('Geolocalización no disponible');
  const card = document.getElementById('location-card');
  card.style.display = 'block';
  document.getElementById('loc-address').textContent = 'Obteniendo dirección detallada...';

  if (watchId !== null) navigator.geolocation.clearWatch(watchId);

  watchId = navigator.geolocation.watchPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const alt = pos.coords.altitude;
      const acc = pos.coords.accuracy;

      if (!marcadorUsuario) {
        const el = document.createElement('div');
        el.style.cssText = 'width:18px;height:18px;background:#8ab4f8;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 6px rgba(138,180,248,0.35),0 0 14px #8ab4f8;';
        marcadorUsuario = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(mapa);
      } else {
        marcadorUsuario.setLngLat([lng, lat]);
      }

      mapa.flyTo({ center: [lng, lat], zoom: 17, pitch: modo3D ? 65 : 0, bearing: modo3D ? -20 : 0, speed: 1.2 });

      document.getElementById('loc-coords').textContent = `Lat ${lat.toFixed(6)} · Lng ${lng.toFixed(6)}`;
      document.getElementById('loc-altitude').textContent = alt ? `Altitud: ${Math.round(alt)} m` : 'Altitud: —';
      document.getElementById('loc-precision').textContent = `Precisión: ±${Math.round(acc)} m`;

      const { titulo, direccion } = await obtenerDireccionCompleta(lat, lng);
      document.getElementById('loc-title').textContent = titulo;
      document.getElementById('loc-address').textContent = direccion;
    },
    () => alert('Activa el permiso de ubicación en tu navegador.'),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
  );
};

window.toggle3D = () => {
  modo3D = !modo3D;
  const btn = document.getElementById('btn-3d');
  btn.classList.toggle('active', modo3D);
  btn.textContent = modo3D ? '3D' : '2D';
  mapa.easeTo({ pitch: modo3D ? 60 : 0, bearing: modo3D ? -15 : 0, duration: 800 });
};

window.toggleMapaBase = () => {
  modoSatelite = !modoSatelite;
  if (modoSatelite) {
    mapa.setLayoutProperty('sat', 'visibility', 'visible');
    mapa.setLayoutProperty('lab', 'visibility', 'visible');
    mapa.setLayoutProperty('streets', 'visibility', 'none');
  } else {
    mapa.setLayoutProperty('sat', 'visibility', 'none');
    mapa.setLayoutProperty('lab', 'visibility', 'none');
    mapa.setLayoutProperty('streets', 'visibility', 'visible');
  }
};

initMap();
</script>
</body>
</html>