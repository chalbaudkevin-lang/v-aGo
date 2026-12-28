// ===== SISTEMA DE LUZ POR CIRCUITO (PUNTOS + FIREBASE) =====
window.addEventListener('load', () => {
  setTimeout(() => {
    if (typeof mapa === 'undefined' || typeof dbLuz === 'undefined') {
      console.warn('Falta mapa o dbLuz');
      return;
    }

    const UMBRAL_APAGON = 10;
    const VENTANA_MS = 2 * 60 * 60 * 1000;
    const COOLDOWN_FALLA = 60 * 60 * 1000;
    const COOLDOWN_LUZ = 60 * 60 * 1000;

    const capaSectores = L.layerGroup().addTo(mapa);
    let sectores = [];
    let conteoPorCircuito = {};

    fetch('sectores.json')
      .then(r => r.json())
      .then(data => {
        sectores = data;
        dibujarSectores();
        escucharReportes();
      })
      .catch(err => console.error('No se pudo cargar sectores.json:', err));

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
      capaSectores.clearLayers();

      sectores.forEach(s => {
        const netos = conteoPorCircuito[s.circuito] || 0;
        if (netos === 0) return;

        const esRojo = netos >= UMBRAL_APAGON;
        const color = esRojo ? '#ff0000' : '#ffaa00';
        const radius = esRojo ? 250 : 200;
        const fillOpacity = esRojo ? 0.35 : 0.25;

        const circle = L.circle([s.lat, s.lng], {
          radius: radius,
          color: color,
          fillColor: color,
          fillOpacity: fillOpacity,
          weight: 2,
          interactive: true
        });

        circle.bindPopup(`
          <div style="font-family:system-ui;font-size:13px">
            <b>${s.sector}</b><br>
            Circuito: ${s.circuito}<br>
            Estado: <b>${netos} / ${UMBRAL_APAGON} reportes</b><br>
            <button onclick="window.reportarLuzRestablecida('${s.circuito}','${s.sector}')" style="margin-top:6px;padding:6px 10px;background:#16a34a;color:#fff;border:none;border-radius:6px;font-weight:700">💡 Ya llegó la luz aquí</button>
          </div>
        `);

        circle.addTo(capaSectores);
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

        let mejor = null;
        let mejorDist = Infinity;
        for (const s of sectores) {
          const d = Math.hypot(s.lat - lat, s.lng - lng);
          if (d < mejorDist) { mejorDist = d; mejor = s; }
        }

        if (!mejor || mejorDist > 0.02) {
          return alert('No se encontró un sector eléctrico cerca de tu ubicación.');
        }

        await dbLuz.collection('reportes_luz').add({
          circuito: mejor.circuito,
          sector: mejor.sector,
          tipo: 'falla',
          fecha: ahora
        });
        localStorage.setItem('ultimo_reporte_falla', String(ahora));
        alert(`🔴 Reporte enviado en ${mejor.sector} (${mejor.circuito}). Los vecinos lo verán en tiempo real.`);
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