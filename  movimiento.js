// ===== MOVIMIENTO 360°, 3D Y 4D (slider de tiempo) =====
// Controles de rotación y perspectiva sobre Leaflet

// Activar controles de rotación/inclinación si el plugin está disponible
if (typeof L.control.rotate !== 'undefined') {
  mapa.addControl(new L.control.rotate({ position: 'bottomright' }));
}

// Añadir botones flotantes para rotar e inclinar el mapa
const panelMov = document.createElement('div');
panelMov.style.cssText = 'position:absolute;bottom:70px;right:12px;z-index:1100;display:flex;flex-direction:column;gap:6px;';
panelMov.innerHTML = `
  <button id="btn-rot-left" style="width:40px;height:40px;border-radius:50%;background:rgba(32,33,36,0.9);color:#fff;border:1px solid rgba(255,255,255,0.15);font-size:1.1rem;">⟲</button>
  <button id="btn-rot-right" style="width:40px;height:40px;border-radius:50%;background:rgba(32,33,36,0.9);color:#fff;border:1px solid rgba(255,255,255,0.15);font-size:1.1rem;">⟳</button>
  <button id="btn-3d" style="width:40px;height:40px;border-radius:50%;background:rgba(32,33,36,0.9);color:#fff;border:1px solid rgba(255,255,255,0.15);font-size:1.1rem;">3D</button>
`;
document.body.appendChild(panelMov);

// Rotación 360° suave
let angulo = 0;
document.getElementById('btn-rot-left').onclick = () => {
  angulo -= 30;
  mapa.getContainer().style.transform = `rotate(${angulo}deg)`;
};
document.getElementById('btn-rot-right').onclick = () => {
  angulo += 30;
  mapa.getContainer().style.transform = `rotate(${angulo}deg)`;
};

// Perspectiva 3D (inclinación)
let modo3D = false;
document.getElementById('btn-3d').onclick = () => {
  modo3D = !modo3D;
  mapa.getContainer().style.transform = modo3D
    ? `rotate(${angulo}deg) perspective(1000px) rotateX(55deg)`
    : `rotate(${angulo}deg)`;
};

// ===== 4D: Slider de tiempo para capa de nubes / lluvia =====
const slider4D = document.createElement('div');
slider4D.style.cssText = 'position:absolute;bottom:70px;left:12px;z-index:1100;background:rgba(32,33,36,0.95);color:#fff;padding:10px 14px;border-radius:14px;font-size:0.78rem;width:210px;border:1px solid rgba(255,255,255,0.15);';
slider4D.innerHTML = `
  <div style="font-weight:700;color:#8ab4f8;margin-bottom:6px">⏳ Tiempo (4D)</div>
  <input id="slider-tiempo" type="range" min="0" max="6" value="0" style="width:100%;accent-color:#38bdf8;">
  <div id="tiempo-label" style="margin-top:4px;color:#94a3b8;">Ahora</div>
`;
document.body.appendChild(slider4D);

let capaNubes = null;

function cargarNubes(horaOffset) {
  // RainViewer: imagen de radar/lluvia por hora
  if (capaNubes) mapa.removeLayer(capaNubes);

  // Usamos RainViewer con el timestamp más cercano (últimas 6 horas)
  fetch('https://api.rainviewer.com/public/weather-maps.json')
    .then(r => r.json())
    .then(data => {
      const pasados = data.radar.past || [];
      const idx = Math.max(0, pasados.length - 1 - horaOffset);
      const path = pasados[idx]?.path;
      if (!path) return;
      capaNubes = L.tileLayer(`https://tilecache.rainviewer.com${path}/256/{z}/{x}/{y}/2/1_1.png`, {
        opacity: 0.55,
        attribution: ''
      }).addTo(mapa);
    })
    .catch(() => {});
}

document.getElementById('slider-tiempo').oninput = (e) => {
  const h = parseInt(e.target.value);
  document.getElementById('tiempo-label').textContent = h === 0 ? 'Ahora' : `Hace ${h} h`;
  cargarNubes(h);
};

// Cargar nubes al inicio (opcional)
// cargarNubes(0);