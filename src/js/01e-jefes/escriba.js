// Jefe opcional (v0.85, diseño con Patrick): El Escriba Ciego. Un monje de cuatro brazos con los ojos vendados que
// cuida la Pluma de las Runas en su biblioteca (src/js/01d-salas/biblioteca.js). Pelea dibujando runas, como la pluma.
// Ataques propios (src/js/01g-ataques-de-jefe/): runagigante, tintazo, librazo, lluviapaginas.
// Hojas HD de Patrick: escriba, escriba_furia, escriba_atq; sin ellas, se dibuja por código (aspecto).
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { defBoss } from '../01a-registro.js';
import { G } from '../07-estado.js';
defBoss('escriba', {
  orden: 12,
  datos: { name: tr('El Escriba Ciego'), spr: 'escriba', s: 2.4, hp: 390, golpeK: .75, r: 26, minion: 'bat', col: '#b070ff', want: 200, poseFuria: true,
           p1: ['runagigante', 'tintazo', 'librazo'], p2: ['runagigante', 'tintazo', 'librazo', 'lluviapaginas'], p3: ['runagigante', 'tintazo', 'librazo', 'lluviapaginas'] },
  // monje alto con túnica, venda con runas, cuatro brazos con plumas y libros flotando
  aspecto(g, e, fill, ph2) {
    const t = G.time;
    g.fillStyle = fill('#2a2038'); g.beginPath(); g.moveTo(-16, -14); g.lineTo(16, -14); g.lineTo(22, 26); g.lineTo(-22, 26); g.closePath(); g.fill();
    g.fillStyle = fill('#3a2c4e'); g.beginPath(); g.ellipse(0, -20, 10, 11, 0, 0, TAU); g.fill();
    g.fillStyle = ph2 ? '#ff4a8a' : '#b070ff'; g.fillRect(-10, -23, 20, 5);
    g.strokeStyle = fill('#3a2c4e'); g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { const s = i < 2 ? -1 : 1, y = -8 + (i % 2) * 12, w = Math.sin(t * 3 + i) * 4; g.beginPath(); g.moveTo(s * 12, y); g.lineTo(s * 26, y - 6 + w); g.stroke(); g.fillStyle = '#e8d8ff'; g.fillRect(s * 26 - 1, y - 12 + w, 2, 8); }
    for (let i = 0; i < 2; i++) { const a = t * 1.5 + i * Math.PI; g.fillStyle = fill('#6a4a2a'); g.fillRect(Math.cos(a) * 30 - 6, -30 + Math.sin(a) * 6, 12, 9); g.fillStyle = '#e8e0c8'; g.fillRect(Math.cos(a) * 30 - 5, -29 + Math.sin(a) * 6, 10, 2); }
  }
});
