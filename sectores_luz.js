// ===== SISTEMA DE POLÍGONOS POR CIRCUITO ELÉCTRICO =====
window.addEventListener('load', () => {
  setTimeout(() => {
    if (typeof mapa === 'undefined' || typeof dbLuz === 'undefined' || typeof turf === 'undefined') {
      console.warn('Falta mapa, dbLuz o turf. Revisa index.html');
      return;
    }

    const UMBRAL_APAGON = 10;
    const VENTANA_MS = 2 * 60 * 60 * 1000;
    const COOLDOWN_FALLA = 60 * 60 * 1000;
    const COOLDOWN_LUZ = 60 * 60 * 1000;

    const capaSectores = L.layerGroup().addTo(mapa);
    let sectoresGeo = null;
    let conteoPorCircuito = {};

    fetch('sectores.geojson')
      .then(r => r.json())
      .then(geo => {
        sectoresGeo = geo;
        dibujarSectores();
        escucharReportes();
      })
      .catch(err => console.error('No se pudo cargar sectores.geojson:', err));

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
          dibujarSectores();
        });
    }

    function dibujarSectores() {
      if (!sectoresGeo) return;
      capaSectores.clearLayers();

      sectoresGeo.features.forEach(feat => {
        const circuito = feat.properties.circuito;
        const netos = conteoPorCircuito[circuito] || 0;

        let style;
        if (netos === 0) {
          style = { opacity: 0, fillOpacity: 0, color: 'transparent', fillColor: 'transparent' };
        } else if (netos >= UMBRAL_APAGON) {
          style = { color: '#ff0000', fillColor: '#ff0000', fillOpacity: 0.40, weight: 2 };
        } else {
          style = { color: '#ffaa00', fillColor: '#ffaa00', fillOpacity: 0.25, weight: 2 };
        }

        const layer = L.geoJSON(feat, {
          style: style,
          interactive: netos > 0, // solo clickeable si hay reportes
          onEachFeature: (feature, layer) => {
            layer.bindPopup(`
              <div style="font-family:system-ui;font-size:13px">
                <b>${feature.properties.nombre}</b><br>
                Circuito: ${feature.properties.circuito}<br>
                Estado: <b>${netos} / ${UMBRAL_APAGON} reportes</b><br>
                <button onclick="window.reportarLuzRestablecida('${circuito}','${feature.properties.nombre}')" style="margin-top:6px;padding:6px 10px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-weight:700">💡 Ya llegó la luz aquí</button>
              </div>
            `);
            layer.on('click', () => layer.openPopup());
          }
        }).addTo(capaSectores);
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

    window.reportarFalla = async (tipoFalla) => {
      const ultimo = parseInt(localStorage.getItem('ultimo_reporte_falla') || '0');
      const ahora = Date.now();
      if (ahora - ultimo < COOLDOWN_FALLA) {
        return alert('Ya reportaste una falla hace poco. Espera 60 minutos.');
      }

      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        let sectorEncontrado = null;
        if (sectoresGeo) {
          for (const feat of sectoresGeo.features) {
            if (turf.booleanPointInPolygon([lng, lat], feat)) {
              sectorEncontrado = feat;
              break;
            }
          }
        }

        if (!sectorEncontrado) {
          return alert('No se encontró un sector eléctrico registrado en tu ubicación.');
        }

        const circuito = sectorEncontrado.properties.circuito;
        const nombreSector = sectorEncontrado.properties.nombre;

        await dbLuz.collection('reportes_luz').add({
          circuito,
          sector: nombreSector,
          tipo: 'falla',
          fecha: ahora
        });
        localStorage.setItem('ultimo_reporte_falla', String(ahora));
        alert(`🔴 Reporte enviado en ${nombreSector}. Los vecinos del circuito lo verán en tiempo real.`);
      }, () => alert('Activa la ubicación para reportar.'));
    };

    // Botón flotante de reporte
    if (!document.getElementById('btn-reporte-luz')) {
      const btn = document.createElement('button');
      btn.id = 'btn-reporte-luz';
      btn.textContent = '🔴 Reportar falla';
      btn.style.cssText = 'position:absolute;top:110px;left:12px;z-index:1200;padding:10px 14px;background:#dc2626;color:#fff;border:none;border-radius:12px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,0.5);';
      btn.onclick = () => {
        if (confirm('¿Reportar que no hay luz en tu zona?')) {
          window.reportarFalla('sin_luz');
        }
      };
      document.body.appendChild(btn);
    }
  }, 1000);
});