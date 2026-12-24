<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<title>v-aGo Earth · Capas de Crisis</title>
<link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Roboto', system-ui, sans-serif; }
  body, html { width: 100%; height: 100%; overflow: hidden; background: #000; }
  #map { position: absolute; inset: 0; z-index: 1; }

  .search-bar {
    position: absolute; top: 12px; left: 12px; right: 12px; z-index: 10;
    background: rgba(32, 33, 36, 0.92); backdrop-filter: blur(10px);
    border-radius: 28px; padding: 10px 16px; display: flex; align-items: center; gap: 10px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.1);
  }
  .search-bar input { flex: 1; background: transparent; border: none; outline: none; color: #fff; font-size: 0.92rem; }
  .search-bar input::placeholder { color: #9aa0a6; }
  .search-icon { color: #8ab4f8; font-size: 1.1rem; }
  .clear-btn { color: #9aa0a6; background: none; border: none; font-size: 1.1rem; cursor: pointer; }

  .floating-controls {
    position: absolute; right: 12px; top: 72px; z-index: 10;
    display: flex; flex-direction: column; gap: 10px;
  }
  .earth-btn {
    width: 44px; height: 44px; border-radius: 50%;
    background: rgba(32, 33, 36, 0.88); backdrop-filter: blur(8px);
    color: #e8eaed; border: 1px solid rgba(255,255,255,0.12);
    font-size: 1.05rem; display: flex; align-items: center; justify-content: center;
    box-shadow: 0 4px 12px rgba(0,0,0,0.4); cursor: pointer;
  }
  .earth-btn.active { background: #8ab4f8; color: #202124; border-color: #8ab4f8; }

  /* Panel de capas */
  .capas-panel {
    position: absolute; top: 72px; left: 12px; right: 72px; z-index: 15;
    background: rgba(32, 33, 36, 0.96); backdrop-filter: blur(10px);
    border-radius: 16px; padding: 14px; color: #fff; display: none;
    border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 8px 24px rgba(0,0,0,0.5);
  }
  .capas-panel h3 { font-size: 0.9rem; margin-bottom: 10px; color: #8ab4f8; }
  .capa-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 0.84rem; }
  .capa-row:last-child { border-bottom: none; }
  .switch { width: 42px; height: 24px; border-radius: 999px; background: #334155; position: relative; cursor: pointer; transition: 0.2s; }
  .switch.on { background: #16a34a; }
  .switch::after { content: ''; position: absolute; width: 18px; height: 18px; border-radius: 50%; background: #fff; top: 3px; left: 3px; transition: 0.2s; }
  .switch.on::after { left: 21px; }

  .location-card {
    position: absolute; bottom: 18px; left: 12px; right: 12px; z-index: 10;
    background: rgba(32, 33, 36, 0.94); backdrop-filter: blur(10px);
    border-radius: 16px; padding: 14px 16px; color: #fff; display: none;
    box-shadow: 0 6px 20px rgba(0,0,0,0.5); border: 1px solid rgba(255,255,255,0.1);
  }
  .location-card .title { font-size: 1rem; font-weight: 700; display: flex; align-items: center; gap: 6px; }
  .location-card .address { font-size: 0.82rem; color: #bdc1c6; margin-top: 4px; }
  .location-card .coords { font-size: 0.74rem; color: #8ab4f8; margin-top: 4px; }
  .location-card .extra { font-size: 0.74rem; color: #9aa0a6; margin-top: 4px; display: flex; justify-content: space-between; }

  .results-panel {
    position: absolute; top: 68px; left: 12px; right: 68px; z-index: 12;
    background: rgba(32, 33, 36, 0.96); backdrop-filter: blur(10px);
    border-radius: 14px; max-height: 40vh; overflow-y: auto; display: none;
    border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 8px 24px rgba(0,0,0,0.5);
  }
  .result-item { padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.08); color: #fff; font-size: 0.85rem; cursor: pointer; }
  .result-item:last-child { border-bottom: none; }
  .result-item .sub { font-size: 0.72rem; color: #9aa0a6; margin-top: 2px; }

  .info-capa {
    position: absolute; bottom: 18px; left: 12px; right: 12px; z-index: 11;
    background: rgba(15,23,42,0.9); color: #fff; border-radius: 12px; padding: 10px 14px;
    font-size: 0.78rem; border: 1px solid rgba(255,255,255,0.15); display: none;
  }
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

<!-- Panel de capas de crisis -->
<div class="capas-panel" id="capas-panel">
  <h3>🚨 Capas de Crisis en Vivo</h3>
  <div class="capa-row">
    <span>🔥 Incendios satelitales (NASA)</span>
    <div class="switch" id="sw-fuego" onclick="toggleCapa('fuego')"></div>
  </div>
  <div class="capa-row">
    <span>🌧️ Lluvia y clima (Open-Meteo)</span>
    <div class="switch" id="sw-clima" onclick="toggleCapa('clima')"></div>
  </div>
  <div class="capa-row">
    <span>🔴 Apagones reportados</span>
    <div class="switch" id="sw-apagon" onclick="toggleCapa('apagon')"></div>
  </div>
  <div class="capa-row">
    <span>📶 Wi-Fi y puntos de auxilio</span>
    <div class="switch" id="sw-wifi" onclick="toggleCapa('wifi')"></div>
  </div>
</div>

<div class="floating-controls">
  <button class="earth-btn active" id="btn-3d" onclick="toggle3D()" title="3D">3D</button>
  <button class="earth-btn" onclick="irAMiUbicacion()" title="Mi ubicación">📍</button>
  <button class="earth-btn" onclick="toggleMapaBase()" title="Satélite/Mapa">🛰️</button>
  <button class="earth-btn" id="btn-capas" onclick="togglePanelCapas()" title="Capas de crisis">🚨</button>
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

<div class="info-capa" id="info-capa"></div>

<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<script>
let mapa, modo3D = true, modoSatelite = true;
let marcadorUsuario = null, watchId = null;
let capasActivas = { fuego: false, clima: false, apagon: false, wifi: false };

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

    // Fuente para capas de crisis (puntos geojson)
    mapa.addSource('crisis', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    mapa.addLayer({
      id: 'crisis-circles',
      type: 'circle',
      source: 'crisis',
      paint: {
        'circle-radius': ['coalesce', ['get', 'radius'], 9],
        'circle-color': ['coalesce', ['get', 'color'], '#dc2626'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#fff',
        'circle-opacity': 0.9
      }
    });
    mapa.addLayer({
      id: 'crisis-labels',
      type: 'symbol',
      source: 'crisis',
      layout: {
        'text-field': ['get', 'titulo'],
        'text-size': 10,
        'text-offset': [0, 1.2],
        'text-anchor': 'top'
      },
      paint: { 'text-color': '#fff', 'text-halo-color': '#020617', 'text-halo-width': 1.5 }
    });

    mapa.on('click', 'crisis-circles', (e) => {
      const p = e.features[0].properties;
      new maplibregl.Popup()
        .setLngLat(e.features[0].geometry.coordinates)
        .setHTML(`<div style="color:#0f172a"><b>${p.titulo}</b><br>${p.desc || ''}</div>`)
        .addTo(mapa);
    });
  });
}

// ===== CAPAS DE CRISIS =====
let featuresCrisis = [];

function togglePanelCapas() {
  const panel = document.getElementById('capas-panel');
  const visible = panel.style.display === 'block';
  panel.style.display = visible ? 'none' : 'block';
}

async function toggleCapa(tipo) {
  capasActivas[tipo] = !capasActivas[tipo];
  document.getElementById('sw-' + tipo).classList.toggle('on', capasActivas[tipo]);

  if (capasActivas[tipo]) {
    await cargarCapa(tipo);
  } else {
    featuresCrisis = featuresCrisis.filter(f => f.properties.capa !== tipo);
    actualizarCrisis();
  }
}

async function cargarCapa(tipo) {
  const info = document.getElementById('info-capa');
  info.style.display = 'block';
  info.textContent = `Cargando capa ${tipo}...`;

  try {
    if (tipo === 'fuego') {
      // NASA FIRMS CSV por coordenadas del centro actual (usamos datos globales recientes)
      const url = 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/c6/csv/MODIS_C6_Global_24h.csv';
      const res = await fetch(url);
      const text = await res.text();
      const lines = text.split('\n').slice(1);
      const nuevos = [];
      lines.forEach(line => {
        const parts = line.split(',');
        if (parts.length > 2) {
          const lat = parseFloat(parts[0]);
          const lng = parseFloat(parts[1]);
          if (lat > 0.5 && lat < 12.6 && lng > -73.5 && lng < -59.5) {
            nuevos.push({
              type: 'Feature',
              properties: { capa: 'fuego', titulo: '🔥 Incendio', desc: 'Detectado por satélite NASA', color: '#ef4444', radius: 8 },
              geometry: { type: 'Point', coordinates: [lng, lat] }
            });
          }
        }
      });
      featuresCrisis = [...featuresCrisis, ...nuevos];
      info.textContent = `🔥 Incendios detectados en Venezuela: ${nuevos.length}`;
    }

    if (tipo === 'clima') {
      // Clima con Open-Meteo (temperatura + lluvia) en ciudades principales
      const ciudades = [
        { nombre: 'Caracas', lat: 10.496, lng: -66.848 },
        { nombre: 'Maracaibo', lat: 10.642, lng: -71.612 },
        { nombre: 'Valencia', lat: 10.162, lng: -68.007 },
        { nombre: 'Barquisimeto', lat: 10.067, lng: -69.322 },
        { nombre: 'Mérida', lat: 8.598, lng: -71.145 }
      ];
      const nuevos = [];
      for (const c of ciudades) {
        const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&current=temperature_2m,precipitation,weather_code`);
        const data = await res.json();
        const cur = data.current || {};
        const temp = cur.temperature_2m ?? '—';
        const lluvia = cur.precipitation ?? 0;
        const color = lluvia > 0 ? '#2563eb' : '#f59e0b';
        nuevos.push({
          type: 'Feature',
          properties: {
            capa: 'clima',
            titulo: `${c.nombre} ${temp}°C`,
            desc: lluvia > 0 ? `Lluvia: ${lluvia} mm` : 'Sin lluvia',
            color, radius: 10
          },
          geometry: { type: 'Point', coordinates: [c.lng, c.lat] }
        });
      }
      featuresCrisis = [...featuresCrisis, ...nuevos];
      info.textContent = '🌧️ Clima cargado en ciudades principales.';
    }

    if (tipo === 'apagon') {
      // Apagones: usamos datos de ejemplo locales (puedes conectar con LuzVen)
      const apagones = [
        { titulo: 'Sin luz Caracas', lat: 10.496, lng: -66.848 },
        { titulo: 'Sin luz Maracaibo', lat: 10.642, lng: -71.612 },
        { titulo: 'Sin luz Valencia', lat: 10.162, lng: -68.007 }
      ];
      const nuevos = apagones.map(a => ({
        type: 'Feature',
        properties: { capa: 'apagon', titulo: a.titulo, desc: 'Reportado por vecinos', color: '#dc2626', radius: 12 },
        geometry: { type: 'Point', coordinates: [a.lng, a.lat] }
      }));
      featuresCrisis = [...featuresCrisis, ...nuevos];
      info.textContent = '🔴 Apagones reportados cargados.';
    }

    if (tipo === 'wifi') {
      // Wi-Fi / puntos de auxilio cercanos con Overpass API
      const centro = mapa.getCenter();
      const query = `[out:json][timeout:20];(node["amenity"="hospital"](around:30000,${centro.lat},${centro.lng});node["amenity"="police"](around:20000,${centro.lat},${centro.lng});node["amenity"="fire_station"](around:20000,${centro.lat},${centro.lng}););out body;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query)
      });
      const data = await res.json();
      const nuevos = (data.elements || []).slice(0, 20).map(el => {
        const t = el.tags || {};
        const tipo = t.amenity || 'punto';
        return {
          type: 'Feature',
          properties: {
            capa: 'wifi',
            titulo: t.name || tipo,
            desc: tipo,
            color: '#0ea5e9', radius: 9
          },
          geometry: { type: 'Point', coordinates: [el.lon, el.lat] }
        };
      });
      featuresCrisis = [...featuresCrisis, ...nuevos];
      info.textContent = `📶 Puntos de auxilio cercanos: ${nuevos.length}`;
    }

    actualizarCrisis();
    setTimeout(() => { info.style.display = 'none'; }, 4000);
  } catch (e) {
    info.textContent = `Error cargando capa ${tipo}.`;
  }
}

function actualizarCrisis() {
  if (!mapa || !mapa.getSource('crisis')) return;
  mapa.getSource('crisis').setData({
    type: 'FeatureCollection',
    features: featuresCrisis
  });
}

// ===== BUSCADOR =====
let timeoutBusqueda = null;
function buscarLugar(texto) {
  clearTimeout(timeoutBusqueda);
  const panel = document.getElementById('results-panel');
  if (texto.trim().length < 3) { panel.style.display = 'none'; return; }
  panel.innerHTML = `<div class="result-item">Buscando...</div>`;
  panel.style.display = 'block';

  timeoutBusqueda = setTimeout(async () => {
    try {
      const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(texto)}&f=json&maxLocations=6&outFields=PlaceName,Addr_type,City,RegionAbbr&location=-66.5,8.0`;
      const res = await fetch(url);
      const data = await res.json();
      const candidatos = data.candidates || [];
      if (candidatos.length > 0) {
        panel.innerHTML = candidatos.map(c => {
          const nombre = c.attributes.PlaceName || c.address || 'Lugar';
          const ciudad = [c.attributes.City, c.attributes.RegionAbbr].filter(Boolean).join(', ');
          const lng = c.location.x, lat = c.location.y;
          const safeName = nombre.replace(/'/g, '');
          return `
            <div class="result-item" onclick="irAResultado(${lat}, ${lng}, '${safeName}')">
              <strong>${nombre}</strong>
              <div class="sub">${ciudad}</div>
            </div>
          `;
        }).join('');
        return;
      }
      panel.innerHTML = `<div class="result-item">Sin resultados para "${texto}"</div>`;
    } catch {
      panel.innerHTML = `<div class="result-item">Error de red al buscar.</div>`;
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

// ===== UBICACIÓN DETALLADA =====
async function obtenerDireccionCompleta(lat, lng) {
  try {
    const res = await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=json&outFields=Match_addr,Address,City,RegionAbbr,CountryCode`);
    const data = await res.json();
    if (data.address) {
      const a = data.address;
      const titulo = a.Match_addr || a.LongLabel || a.ShortLabel || 'Ubicación actual';
      const direccion = [a.City, a.RegionAbbr, a.CountryCode].filter(Boolean).join(', ');
      return { titulo, direccion: direccion || titulo };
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
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      const alt = pos.coords.altitude, acc = pos.coords.accuracy;

      if (!marcadorUsuario) {
        const el = document.createElement('div');
        el.style.cssText = 'width:18px;height:18px;background:#8ab4f8;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 6px rgba(138,180,248,0.35),0 0 14px #8ab4f8;';
        marcadorUsuario = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(mapa);
      } else marcadorUsuario.setLngLat([lng, lat]);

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
    mapa.setLayoutProperty('sat', 'visi