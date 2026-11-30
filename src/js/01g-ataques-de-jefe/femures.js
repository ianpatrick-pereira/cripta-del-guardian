// Ataque del Señor del Osario (v0.72, fase 2+): Lluvia de fémures.
// Del techo caen fémures con punta de hielo sobre los círculos de aviso y estallan en hielo y astillas (os_femur, os_impacto).
import { rand } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { G } from '../07-estado.js';
import { hazard } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
defBossMove('femures', {
  hacer(e, dt, c) {
    const { p, ph3 } = c;
    e.timer += dt;
    const n = ph3 ? 10 : 7;
    while (e.k < n && e.timer >= .3 + e.k * .13) {
      const t = .5, j = e.k === 0 ? 0 : 95;
      hazard(p.x + G.pv.x * t * .8 + rand(-j, j), p.y + G.pv.y * t * .8 + rand(-j, j), 40, .85, 1, '#9bd8ff',
        { fx: 'os_femur', s: 2.8, fy: 20, fxT: .55, caida: 170, fxFin: 'os_impacto', sFin: 2.8, fyFin: 12 });
      e.k++;
    }
    if (e.timer > .3 + n * .13 + .7) bossIdle(e);
  }
});
