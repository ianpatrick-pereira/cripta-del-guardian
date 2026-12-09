// Jefa opcional del piso 2: La Cazadora Errante (v0.82, diseño con Patrick). El fantasma de una arquera legendaria que
// cuida el Arco de las Golondrinas en su altar (src/js/01d-salas/altar.js). Sus flechas también van y vuelven, así que
// la pelea enseña la mecánica del arco: hay que esquivarlas a la ida y a la vuelta.
// Ataques propios (src/js/01g-ataques-de-jefe/): tiroespectral, lluviaflechas, bumeran, voltereta.
// Hoja HD «cazadora» (prompt enviado); mientras no exista, se dibuja por código (aspecto).
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { defBoss } from '../01a-registro.js';
import { G } from '../07-estado.js';
defBoss('cazadora', {
  orden: 10,
  datos: { name: tr('La Cazadora Errante'), spr: 'cazadora', s: 2.4, hp: 780, golpeK: .75, r: 24, minion: 'bat', col: '#9ff0ff', want: 230, poseFuria: true,
           p1: ['tiroespectral', 'bumeran', 'lluviaflechas', 'voltereta'], p2: ['tiroespectral', 'bumeran', 'lluviaflechas', 'voltereta'],
           p3: ['tiroespectral', 'bumeran', 'lluviaflechas', 'voltereta'] },
  // fantasma con capucha, capa que se deshace en niebla y arco
  aspecto(g, e, fill, ph2) {
    const t = G.time;
    g.globalAlpha = .85;
    g.fillStyle = fill(ph2 ? '#7fe0f0' : '#bff4ff');
    g.beginPath(); g.moveTo(-16, -18); g.quadraticCurveTo(0, -38, 16, -18); g.lineTo(20 + Math.sin(t * 4) * 3, 26); g.lineTo(8, 20); g.lineTo(0, 28 + Math.sin(t * 5) * 3); g.lineTo(-8, 20); g.lineTo(-20 + Math.sin(t * 4.5) * 3, 26); g.closePath(); g.fill();
    g.fillStyle = '#1a2a38'; g.beginPath(); g.ellipse(0, -16, 8, 9, 0, 0, TAU); g.fill();
    g.fillStyle = ph2 ? '#ff5060' : '#ffffff'; g.fillRect(-5, -18, 3, 3); g.fillRect(2, -18, 3, 3);
    g.strokeStyle = '#e8f8ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(14, 0, 18, -1.2, 1.2); g.stroke();
    g.globalAlpha = 1;
  }
});
