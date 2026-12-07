// Ataque de La Cazadora Errante (v0.82): flechas bumerán. Lanza un abanico de flechas que se frenan en el aire y
// VUELVEN hacia ella: hay que esquivarlas a la ida y a la vuelta (como el Arco de las Golondrinas que protege).
// 5 flechas en fase 1, 7 en fase 2, dos abanicos de 7 en fase 3.
import { G } from '../07-estado.js';
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
import { flechaEspectral } from './tiroespectral.js';
const VUELTA_BUM = .75;   // segundos de ida antes de frenar y volver
defBossMove('bumeran', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const abanico = off => {
      const n = ph2 ? 7 : 5, a0 = leadAng(e, 380, .3) + off;
      for (let i = 0; i < n; i++) { const pr = flechaEspectral(e, a0 + (i - (n - 1) / 2) * .3, 380); pr.bum = { t: 0, dueno: e }; pr.life = 4; }
      sfx(800, .2, 'triangle', .04, 400);
    };
    if (e.k === 0 && e.timer >= .5) { e.k = 1; abanico(0); }
    if (e.k === 1 && ph3 && e.timer >= 1) { e.k = 2; abanico(.15); }
    // las flechas bumerán: ida, se frenan, vuelven hacia ella (la siguen aunque se mueva)
    for (const pr of G.proj) {
      if (!pr.bum || pr.bum.dueno !== e) continue;
      pr.bum.t += dt;
      if (pr.bum.t > VUELTA_BUM) {
        const a = Math.atan2(e.y - pr.y, e.x - pr.x), sp = Math.min(460, 120 + (pr.bum.t - VUELTA_BUM) * 900);
        pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp; pr.ghost = true;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r) pr.life = 0;
      } else { pr.vx *= 1 - dt * 1.6; pr.vy *= 1 - dt * 1.6; }
    }
    if (e.timer >= (ph3 ? 3 : 2.6) || (e.k >= 1 && e.timer > 1.2 && !G.proj.some(pr => pr.bum && pr.bum.dueno === e))) {
      for (const pr of G.proj) if (pr.bum && pr.bum.dueno === e) pr.life = 0;
      bossIdle(e);
    }
  },
  // fila «muerte» de cazadora_atq: lanza, pose, tira del brazo, atrapa
  pose(e, A) { const c = A.muerte.cuadros; return e.st === 'prep' ? c[1] : e.timer < .8 ? c[1] : e.timer < 2 ? c[2] : c[3]; }
});
