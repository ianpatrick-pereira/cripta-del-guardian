// Ataque del Señor del Osario (v0.72, fase 3): Manos del osario.
// Se abren círculos de huesos en el suelo alrededor de ti y de ellos brotan manos esqueléticas;
// de algunos salen además sus escuderos (os_circulo, os_mano).
import { TAU, rand } from '../01-utilidades.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { G } from '../07-estado.js';
import { hitsWall } from '../08-colisiones.js';
import { hazard } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
defBossMove('manos', {
  hacer(e, dt, c) {
    const { p, B } = c;
    e.timer += dt;
    if (e.k === 0) {
      e.k = 1; sfx(140, .5, 'triangle', .05, -80);
      const off = rand(0, TAU), pts = [[p.x, p.y]];
      for (let i = 0; i < 6; i++) pts.push([p.x + Math.cos(off + i * TAU / 6) * 95, p.y + Math.sin(off + i * TAU / 6) * 95]);
      for (const [x, y] of pts) if (!hitsWall(x, y, 10)) hazard(x, y, 34, 1, 1, '#9bd8ff', { fx: 'os_circulo', s: 2.2, fxT: .6, fxFin: 'os_mano', sFin: 2.4, fyFin: 16 });
      // dos esbirros salen de círculos junto al jefe
      for (let i = 0; i < 2; i++) {
        const ang = rand(0, TAU), x = e.x + Math.cos(ang) * 90, y = e.y + Math.sin(ang) * 90;
        if (hitsWall(x, y, 12)) continue;
        G.markers.push({ x, y, t: .8, type: B.minion, depth: 4 });
        G.parts.push({ x, y, vx: 0, vy: 0, life: 1.15, max: 1.15, fx: 'os_circulo', pre: .8, s: 3, color: '', size: 0 });
      }
    }
    if (e.timer > 1.6) bossIdle(e);
  }
});
