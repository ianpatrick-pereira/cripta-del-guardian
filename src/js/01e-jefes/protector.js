// Jefe opcional del piso 1: El Protector (v0.80, diseño de Patrick). Caballero alado que cuida Excalibur en su
// santuario (sala src/js/01d-salas/santuario.js). v0.81 (Patrick): más ataques (la vida se queda en 546).
// Ataques propios: espadazo, tajoluz, ondaluz, arcos, giro, vuelo y columnas (src/js/01g-ataques-de-jefe/).
// Hojas HD de Patrick: protector (reposo, camina, herido, muerte), protector_furia (fase 2), protector_atq, pr_*.
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { defBoss } from '../01a-registro.js';
defBoss('protector', {
  orden: 9,
  datos: { name: tr('El Protector'), spr: 'protector', s: 2.4, hp: 410, golpeK: .75, r: 26, minion: 'bat', col: '#ffe08a', want: 150, rastrero: true, poseFuria: true,
           p1: ['espadazo', 'tajoluz', 'ondaluz', 'arcos', 'vuelo'], p2: ['espadazo', 'tajoluz', 'ondaluz', 'arcos', 'giro', 'vuelo', 'columnas'],
           p3: ['espadazo', 'tajoluz', 'ondaluz', 'arcos', 'giro', 'vuelo', 'columnas'] },
  // retrato y respaldo si faltara la hoja: armadura blanca con alas
  aspecto(g, e, fill) {
    g.fillStyle = fill('#f2ecdc'); g.beginPath(); g.ellipse(-30, -6, 16, 30, -.4, 0, TAU); g.ellipse(30, -6, 16, 30, .4, 0, TAU); g.fill();
    g.fillStyle = fill('#c9c3b5'); g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill();
    g.fillStyle = '#ffd27a'; g.fillRect(-4, -4, 8, 8);
    g.fillStyle = fill('#8a8478'); g.fillRect(-12, -20, 24, 6);
  }
});
