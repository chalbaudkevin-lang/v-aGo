// ===== MAPA DE VENEZUELA HD =====
// Mejora la calidad del satélite y restringe el área a Venezuela

function mejorarMapaVenezuela() {
  if (typeof mapa === 'undefined') return;

  // 1. Restringir el área a Venezuela
  const boundsVenezuela = L.latLngBounds(
    [0.5, -73.5],   // Suroeste
    [12.6, -59.5]   // Noreste
  );
  mapa.setMaxBounds(boundsVenezuela);
  mapa.setMinZoom(5);
  mapa.setMaxZoom(19);

  // 2. Añadir capa de Google Satellite (mayor calidad en Venezuela)
  const capaGoogleSat = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
    maxZoom: 19,
    attribution: 'Google Satellite',
    opacity: 1
  });

  // 3. Añadir capa de etiquetas de Google (calles y nombres)
  const capaGoogleLabels = L.tileLayer('https://mt1.google.com/vt/lyrs=h&x={x}&y={y}&z={z}', {
    maxZoom: 19,
    opacity: 0.9
  });

  // 4. Añadir capa híbrida de Google (satélite + etiquetas)
  const capaGoogleHybrid = L.layerGroup([capaGoogleSat, capaGoogleLabels]);

  // 5. Botón para alternar entre ESRI y Google HD
  const btnHD = document.createElement('button');
  btnHD.textContent = '🇻🇪 HD';
  btnHD.style.cssText = 'position:absolute;right:12px;top:280px;z-index:1100;width:44px;height:44px;border-radius:50%;background:rgba(32,33,36,0.9);color:#e8eaed;border:1px solid rgba(255,255,255,0.14);font-size:1.1rem;';
  document.body.appendChild(btnHD);

  let modoHD = false;

  btnHD.onclick = () => {
    modoHD = !modoHD;
    if (modoHD) {
      // Cambiar a Google HD
      if (typeof capaSat !== 'undefined') mapa.removeLayer(capaSat);
      if (typeof capaCalles !== 'undefined') mapa.removeLayer(capaCalles);
      if (typeof capaEtiquetas !== 'undefined') mapa.removeLayer(capaEtiquetas);
      if (typeof capaOSM !== 'undefined') mapa.removeLayer(capaOSM);
      capaGoogleHybrid.addTo(mapa);
      btnHD.style.background = '#16a34a';
      btnHD.style.color = '#fff';
    } else {
      // Volver a ESRI
      mapa.removeLayer(capaGoogleHybrid);
      if (typeof capaSat !== 'undefined') capaSat.addTo(mapa);
      if (typeof capaEtiquetas !== 'undefined') capaEtiquetas.addTo(mapa);
      if (typeof capaOSM !== 'undefined') capaOSM.addTo(mapa);
      btnHD.style.background = 'rgba(32,33,36,0.9)';
      btnHD.style.color = '#e8eaed';
    }
  };

  // 6. Forzar zoom inicial en Venezuela
  mapa.setView([8.0, -66.5], 6);
}

// Ejecutar cuando el mapa esté listo
if (document.readyState === 'complete') {
  setTimeout(mejorarMapaVenezuela, 500);
} else {
  window.addEventListener('load', () => setTimeout(mejorarMapaVenezuela, 500));
}