// Ataque del Protector (v0.80): ondas de luz. Alza la espada y lanza medias lunas de luz hacia ti
// (abanico de 3 en fase 1, de 5 en fase 2, dos abanicos de 5 en fase 3). arcoLuz() lo usan también
// espadazo, giro, arcos y tajoluz.
import { defBossMove } from '../01a-registro.js';
import { sfx } from '../05-audio.js';
import { enemyShoot, leadAng } from '../14-enemigos.js';
import { bossIdle } from '../16-jefes.js';
/** media luna de luz del Protector */
function arcoLuz(e, a, sp = 300, dmg = 2) {
  const pr = enemyShoot(e, a, sp, 12, '#ffe08a', dmg);
  pr.anim = 'pr_onda'; pr.ss = 1.7; pr.rotOff = 0; pr.life = 2.6;
  return pr;
}
defBossMove('ondaluz', {
  hacer(e, dt, c) {
    const { ph2, ph3 } = c;
    e.timer += dt;
    const lanzar = n => {
      const a0 = leadAng(e, 300, .5);
      for (let i = 0; i < n; i++) arcoLuz(e, a0 + (i - (n - 1) / 2) * .26);
      sfx(900, .2, 'triangle', .05, -400);
    };
    if (e.k === 0 && e.timer >= .5) { e.k = 1; lanzar(ph2 ? 5 : 3); }
    if (e.k === 1 && ph3 && e.timer >= .95) { e.k = 2; lanzar(5); }
    if (e.timer >= (ph3 ? 1.35 : 1)) bossIdle(e);
  },
  // fila «caminar» de protector_atq: alza la espada, la baja, suelta la onda, termina
  pose(e, A) { const c = A.caminar.cuadros; if (e.st === 'prep') return c[0]; const t = e.timer % .45; return e.timer > (e.k === 2 ? 1.2 : .9) ? c[3] : c[t < .25 ? 1 : 2]; }
});
export { arcoLuz };
