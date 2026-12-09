// Jefe opcional del piso 3: El Rōnin sin Rostro (v0.83, diseño con Patrick). Fantasma de samurái que cuida la Hoja
// del Silencio en su santuario (src/js/01d-salas/dojo.js). Corta «en diferido», como la katana que protege: sus cortes
// dejan una línea en el suelo que estalla un momento después (lineaDiferida en 26f-silencio.js).
// Ataques propios (src/js/01g-ataques-de-jefe/): iaido, cruzado, torbellino, caida.
// Hojas HD de Patrick (v0.84): ronin, ronin_furia, ronin_atq; sin ellas se dibuja por código (aspecto).
import { tr } from '../00b-textos.js';
import { TAU } from '../01-utilidades.js';
import { defBoss } from '../01a-registro.js';
defBoss('ronin', {
  orden: 11,
  datos: { name: tr('El Rōnin sin Rostro'), spr: 'ronin', s: 2.4, hp: 1024, golpeK: .75, r: 26, minion: 'wraith', col: '#c9a0ff', want: 140, rastrero: true, poseFuria: true,
           p1: ['iaido', 'cruzado', 'caida'], p2: ['iaido', 'cruzado', 'torbellino', 'caida'], p3: ['iaido', 'cruzado', 'torbellino', 'caida'] },
  // armadura oscura, sombrero de paja y dos luces violetas en la sombra
  aspecto(g, e, fill, ph2) {
    g.fillStyle = fill('#2a2433'); g.beginPath(); g.ellipse(0, 6, 18, 22, 0, 0, TAU); g.fill();
    g.fillStyle = fill('#5a3a7a'); g.fillRect(-16, 0, 32, 6);
    g.fillStyle = fill('#c8a860'); g.beginPath(); g.moveTo(-28, -14); g.lineTo(0, -32); g.lineTo(28, -14); g.closePath(); g.fill();
    g.fillStyle = '#0a0810'; g.fillRect(-10, -14, 20, 10);
    g.fillStyle = ph2 ? '#ff4a6a' : '#c9a0ff'; g.fillRect(-6, -11, 3, 3); g.fillRect(3, -11, 3, 3);
    g.strokeStyle = '#d8d4e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 10); g.lineTo(30, -6); g.stroke();
  }
});
