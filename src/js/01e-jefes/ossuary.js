// Jefe del piso 4: El Señor del Osario
import { tr } from '../00b-textos.js';
import { defBoss } from '../01a-registro.js';
// v0.72: hoja HD por fase (ossuary: el Señor; ossuary_f2: el Señor Quebrado; ossuary_f3: el Osario Viviente)
// y sus 5 ataques propios (01g-ataques-de-jefe/): calaveras, carga, cadenas, femures (fase 2+) y manos (fase 3)
defBoss('ossuary', {
  orden: 4,
  datos: { name: tr('El Señor del Osario'), spr: 'ossuary', s: 4.4, fases: true, ojo: '120,200,255', hp: 1600, r: 32, minion: 'warden', tint: '#9bd8ff', col: '#bfe8ff', want: 150,
           poseAtq: ['calaveras', 'femures', 'manos'],
           p1: ['calaveras', 'carga', 'cadenas'], p2: ['calaveras', 'carga', 'cadenas', 'femures'], p3: ['calaveras', 'carga', 'cadenas', 'femures', 'manos'] }
});
