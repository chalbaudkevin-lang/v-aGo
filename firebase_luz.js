// ===== SISTEMA DE LUZ EN TIEMPO REAL - FIREBASE FIRESTORE =====

const firebaseConfig = {
  apiKey: "AIzaSyDU9U7983qzTUYbXhTDmR3r1rSeQ2WfUmA",
  authDomain: "v-ago-c9c21.firebaseapp.com",
  projectId: "v-ago-c9c21",
  storageBucket: "v-ago-c9c21.firebasestorage.app",
  messagingSenderId: "1048221340621",
  appId: "1:1048221340621:web:925a419192eb7e3eb6ea84"
};

window.addEventListener('load', () => {
  setTimeout(async () => {
    const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js');
    const { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, query, where } = await import('https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js');

    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    const capaAlertas = L.layerGroup().addTo(mapa);
    const reportesCache = {};

    const q = query(collection(db, 'reportes'), where('estado', '==', 'activo'));
    onSnapshot(q, (snapshot) => {
      capaAlertas.clearLayers();
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        const id = docSnap.id;

        if (Date.now() > data.expira_en) {
          updateDoc(doc(db, 'reportes', id), { estado: 'resuelto' });
          return;
        }

        const confirmado = data.confirmaciones >= 3;
        const color = confirmado ? '#ff0000' : '#f59e0b';
        const radio = confirmado ? 400 : 250;

        if (data.tipo === 'sin_luz') {
          L.circle([data.latitud, data.longitud], {
            color: color,
            fillColor: color,
            fillOpacity: 0.35,
            radius: radio
          }).bindPopup(`
            <div style="font-family:system-ui;font-size:13px">
              <b>${confirmado ? '🔴 Sin luz confirmado' : '🟡 Posible falla'}</b><br>
              Confirmado por ${data.confirmaciones} vecino(s).<br>
              <button onclick="confirmarReporte('${id}')" style="margin-top:6px;padding:6px 10px;background:#dc2626;color:#fff;border:none;border-radius:6px;font-weight:700">Sigue sin luz</button>
            </div>
          `).addTo(capaAlertas);
          reportesCache[id] = data;
        }
      });
    });

    window.confirmarReporte = async (id) => {
      const data = reportesCache[id];
      if (!data) return;
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const dist = Math.hypot(data.latitud - pos.coords.latitude, data.longitud - pos.coords.longitude);
        if (dist > 0.01) return alert('Debes estar cerca del lugar para confirmar.');
        await updateDoc(doc(db, 'reportes', id), { confirmaciones: data.confirmaciones + 1 });
      });
    };

    window.reportarFalla = (tipoFalla) => {
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const ahora = Date.now();
        const cuatroHoras = 4 * 60 * 60 * 1000;

        await addDoc(collection(db, 'reportes'), {
          tipo: tipoFalla,
          latitud: lat,
          longitud: lng,
          confirmaciones: 1,
          estado: 'activo',
          creado_en: ahora,
          expira_en: ahora + cuatroHoras
        });
        alert('🔴 Reporte enviado. Los demás vecinos lo verán en tiempo real.');
      }, () => alert('Activa la ubicación para reportar.'));
    };

    if (!document.getElementById('btn-reporte-luz')) {
      const btn = document.createElement('button');
      btn.id = 'btn-reporte-luz';
      btn.textContent = '🔴 Reportar falla';
      btn.style.cssText = 'position:absolute;bottom:70px;left:12px;z-index:1200;padding:10px 14px;background:#dc2626;color:#fff;border:none;border-radius:12px;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,0.5);';
      btn.onclick = () => {
        if (confirm('¿Reportar que no hay luz en tu zona?')) {
          window.reportarFalla('sin_luz');
        }
      };
      document.body.appendChild(btn);
    }

    if (navigator.connection) {
      let eraWifi = navigator.connection.type === 'wifi';
      navigator.connection.addEventListener('change', () => {
        const esCelular = navigator.connection.type === 'cellular';
        if (eraWifi && esCelular) {
          if (confirm('📡 Detectamos caída de Wi-Fi. ¿Se fue la luz en tu zona?')) {
            window.reportarFalla('sin_luz');
          }
        }
        eraWifi = navigator.connection.type === 'wifi';
      });
    }
  }, 500);
});