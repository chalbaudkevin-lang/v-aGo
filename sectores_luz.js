// ===== SISTEMA DE LUZ POR CIRCUITO (POLÍGONOS GEOJSON + FIREBASE) =====
window.addEventListener('load', () => {
  setTimeout(() => {
    if (typeof mapa === 'undefined' || typeof dbLuz === 'undefined') {
      console.warn('Falta mapa o dbLuz');
      return;
    }
    if (typeof turf === 'undefined') {
      console.error('Falta Turf.js. Agrégalo en index.html');
      return;
    }

    const UMBRAL_APAGON = 10;
    const VENTANA_MS = 2 * 60 * 60 * 1000;
    const COOLDOWN_FALLA = 60 * 60 * 1000;
    const COOLDOWN_LUZ = 60 * 60 * 1000;

    const capaSectores = L.layerGroup().addTo(mapa);
    let geoJSONData = null;
    let conteoPorCircuito = {};
    let capasPorFeature = [];

    fetch('sectores.geojson')
      .then(r => r.json())
      .then(data => {
        geoJSONData = data;
        inicializarPoligonos();
        escucharReportes();
      })
      .catch(err => console.error('No se pudo cargar sectores.geojson:', err));

    // Estilos: interactive: false para que NO bloquee los toques del mapa
    function estiloPoligono(netos) {
      if (netos >= UMBRAL_APAGON) {
        return { color: '#ff0000', fillColor: '#ff0000', fillOpacity: 0.40, weight: 2, interactive: false };
      }
      if (netos >= 1) {
        return { color: '#ffaa00', fillColor: '#ffaa00', fillOpacity: 0.25, weight: 2, interactive: false };
      }
      return { color: 'transparent', fillColor: 'transparent', fillOpacity: 0, opacity: 0, interactive: false };
    }

    function inicializarPoligonos() {
      capaSectores.clearLayers();
      capasPorFeature = [];

      geoJSONData.features.forEach(feature => {
        const layer = L.geoJSON(feature, {
          style: estiloPoligono(0),
          interactive: false // 👈 clave para no bloquear clics
        });
        layer.addTo(capaSectores);
        capasPorFeature.push({ feature, layer });
      });
    }

    function escucharReportes() {
      const hace2h = Date.now() - VENTANA_MS;
      dbLuz.collection('reportes_luz')
        .where('fecha', '>=', hace2h)
        .onSnapshot(snapshot => {
          conteoPorCircuito = {};
          snapshot.forEach(doc => {
            const d = doc.data();
            if (!d.circuito) return;
            if (!conteoPorCircuito[d.circuito]) conteoPorCircuito[d.circuito] = 0;
            if (d.tipo === 'falla') conteoPorCircuito[d.circuito] += 1;
            else if (d.tipo === 'restablecido') conteoPorCircuito[d.circuito] = Math.max(0, conteoPorCircuito[d.circuito] - 2);
          });
          actualizarEstilos();
        });
    }

    function actualizarEstilos() {
      capasPorFeature.forEach(({ feature, layer }) => {
        const circ = feature.properties.circuito;
        const netos = conteoPorCircuito[circ] || 0;
        layer.setStyle(estiloPoligono(netos));
        if (layer.eachLayer) {
          layer.eachLayer(sub => {
            if (sub._path) {
              sub._path.style.pointerEvents = 'none'; // 👈 nunca intercepta clics
            }
          });
        }
      });
    }

    // --- Reportar FALLA con GPS ---
    window.reportarFalla = async () => {
      const ultimo = parseInt(localStorage.getItem('ultimo_reporte_falla') || '0');
      const ahora = Date.now();
      if (ahora - ultimo < COOLDOWN_FALLA) {
        return alert('Ya reportaste una falla hace poco. Espera 60 minutos.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        if (!geoJSONData || !geoJSONData.features) {
          return alert('Los sectores aún están cargando. Intenta de nuevo.');
        }

        const punto = turf.point([lng, lat]);
        let sectorEncontrado = null;

        for (const feature of geoJSONData.features) {
          if (turf.booleanPointInPolygon(punto, feature)) {
            sectorEncontrado = feature.properties;
            break;
          }
        }

        if (!sectorEncontrado) {
          return alert('Tu ubicación no está dentro de un circuito registrado.');
        }

        await dbLuz.collection('reportes_luz').add({
          circuito: sectorEncontrado.circuito,
          sector: sectorEncontrado.nombre,
          tipo: 'falla',
          fecha: ahora
        });
        localStorage.setItem('ultimo_reporte_falla', String(ahora));
        alert(`🔴 Reporte enviado en ${sectorEncontrado.nombre} (${sectorEncontrado.circuito}).`);
      }, () => alert('Activa la ubicación para reportar.'));
    };

    // --- Reportar LUZ RESTABLECIDA con GPS ---
    window.reportarLuzPorGPS = () => {
      const ultimo = parseInt(localStorage.getItem('ultimo_reporte_luz') || '0');
      const ahora = Date.now();
      if (ahora - ultimo < COOLDOWN_LUZ) {
        return alert('Ya confirmaste "llegó la luz" hace poco. Espera 60 minutos.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        if (!geoJSONData || !geoJSONData.features) {
          return alert('Los sectores aún están cargando.');
        }

        const punto = turf.point([lng, lat]);
        let sectorEncontrado = null;

        for (const feature of geoJSONData.features) {
          if (turf.booleanPointInPolygon(punto, feature)) {
            sectorEncontrado = feature.properties;
            break;
          }
        }

        if (!sectorEncontrado) {
          return alert('Tu ubicación no está dentro de un circuito registrado.');
        }

        await dbLuz.collection('reportes_luz').add({
          circuito: sectorEncontrado.circuito,
          sector: sectorEncontrado.nombre,
          tipo: 'restablecido',
          fecha: ahora
        });
        localStorage.setItem('ultimo_reporte_luz', String(ahora));
        alert('💡 Confirmado. Gracias por avisar.');
      }, () => alert('Activa la ubicación para confirmar.'));
    };

    // --- Botón rojo Reportar falla (si no existe ya) ---
    if (!document.getElementById('btn-reporte-luz')) {
      const btn = document.createElement('button');
      btn.id = 'btn-reporte-luz';
      btn.textContent = '🔴 Reportar falla';
      btn.style.cssText = 'position:absolute;top:110px;left:12px;z-index:1200;padding:10px 14px;background:#dc2626;color:#fff;border:none;border-radius:12px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,0.5);';
      btn.onclick = () => {
        if (confirm('¿Reportar que no hay luz en tu zona?')) {
          window.reportarFalla();
        }
      };
      document.body.appendChild(btn);
    }

    // --- Botón verde Ya llegó la luz (nuevo) ---
    if (!document.getElementById('btn-luz-restablecida')) {
      const btnLuz = document.createElement('button');
      btnLuz.id = 'btn-luz-restablecida';
      btnLuz.textContent = '💡 Ya llegó la luz';
      btnLuz.style.cssText = 'position:absolute;bottom:140px;right:12px;z-index:1200;padding:10px 14px;background:#16a34a;color:#fff;border:none;border-radius:12px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,0.5);';
      btnLuz.onclick = () => {
        if (confirm('¿Confirmar que ya llegó la luz en tu zona?')) {
          window.reportarLuzPorGPS();
        }
      };
      document.body.appendChild(btnLuz);
    }
  }, 1000);
// --- INTERFAZ: EVENTOS DE BOTONES Y SHEETS ---
const sheetReporte = document.getElementById('sheet-reporte');
const sheetCircuito = document.getElementById('sheet-circuito');

document.getElementById('btn-reportar-falla')?.addEventListener('click', () => {
  sheetReporte?.classList.add('abierto');
});

document.querySelectorAll('[data-cerrar]').forEach(el => {
  el.onclick = () => {
    const target = document.getElementById(el.dataset.cerrar);
    if (target) target.classList.remove('abierto');
  };
});

let tipoSeleccionado = 'sin_luz';
document.querySelectorAll('.opcion-reporte').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.opcion-reporte').forEach(b => b.classList.remove('activo'));
    btn.classList.add('activo');
    tipoSeleccionado = btn.dataset.tipo;
  };
});

document.getElementById('confirmar-reporte-falla')?.addEventListener('click', () => {
  window.reportarFalla(tipoSeleccionado);
  sheetReporte?.classList.remove('abierto');
});

document.getElementById('confirmar-luz-volvio')?.addEventListener('click', () => {
  window.reportarLuzPorGPS();
  sheetReporte?.classList.remove('abierto');
});

document.getElementById('sheet-luz-volvio')?.addEventListener('click', () => {
  window.reportarLuzPorGPS();
  sheetCircuito?.classList.remove('abierto');
});

document.getElementById('sheet-compartir-circ')?.addEventListener('click', () => {
  const titulo = document.getElementById('circ-titulo')?.textContent || 'Circuito';
  const txt = encodeURIComponent(`⚠️ Sin luz en ${titulo}. Reportado en la app comunitaria de Maracay.`);
  window.open(`https://wa.me/?text=${txt}`, '_blank');
});
});