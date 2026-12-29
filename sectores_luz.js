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

    function estiloPoligono(netos) {
      if (netos >= UMBRAL_APAGON) {
        return { color: '#ff0000', fillColor: '#ff0000', fillOpacity: 0.40, weight: 2 };
      }
      if (netos >= 1) {
        return { color: '#ffaa00', fillColor: '#ffaa00', fillOpacity: 0.25, weight: 2 };
      }
      return { color: 'transparent', fillColor: 'transparent', fillOpacity: 0, opacity: 0 };
    }

    function inicializarPoligonos() {
      capaSectores.clearLayers();
      capasPorFeature = [];

      geoJSONData.features.forEach(feature => {
        const layer = L.geoJSON(feature, {
          style: estiloPoligono(0),
          onEachFeature: (f, l) => {
            l.on('click', () => {
              const circ = f.properties.circuito;
              const netos = conteoPorCircuito[circ] || 0;
              if (netos > 0) {
                mostrarPopup(f, l, netos);
              }
            });
          }
        });
        layer.addTo(capaSectores);
        capasPorFeature.push({ feature, layer });
      });
    }

    function mostrarPopup(feature, layer, netos) {
      const p = feature.properties;
      const popupHtml = `
        <div style="font-family:system-ui;font-size:13px;min-width:180px">
          <b>${p.nombre}</b><br>
          Circuito: ${p.circuito}<br>
          Subestación: ${p.subestacion || ''}<br>
          Estado: <b>${netos} / ${UMBRAL_APAGON} reportes</b><br>
          <button onclick="window.reportarLuzRestablecida('${p.circuito}','${p.nombre}')" style="margin-top:6px;padding:6px 10px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-weight:700">💡 Ya llegó la luz aquí</button>
        </div>
      `;
      layer.bindPopup(popupHtml).openPopup();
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
      });
    }

    window.reportarLuzRestablecida = async (circuito, sectorNombre) => {
      const ultimo = parseInt(localStorage.getItem('ultimo_reporte_luz') || '0');
      const ahora = Date.now();
      if (ahora - ultimo < COOLDOWN_LUZ) {
        return alert('Ya confirmaste "llegó la luz" hace poco. Espera 60 minutos.');
      }
      if (!confirm(`¿Confirmas que ya llegó la luz en ${sectorNombre}?`)) return;

      await dbLuz.collection('reportes_luz').add({
        circuito,
        sector: sectorNombre,
        tipo: 'restablecido',
        fecha: ahora
      });
      localStorage.setItem('ultimo_reporte_luz', String(ahora));
      alert('💡 Confirmado. Gracias por avisar a tus vecinos.');
    };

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
  }, 1000);
});