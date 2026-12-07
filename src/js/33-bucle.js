// ================= Bucle =================
import { tiempoCongelado } from './26f-silencio.js';
import { caeGolond, clavarGolond, guiarGolond, pegoGolond } from './26d-golondrinas.js';
import { chispaGolpe } from './37i-pulido.js';
import { tr } from './00b-textos.js';
import { $ } from './00-inicio.js';
import { TAU, TILE, angDiff, angTo, clamp, dist, esc, rand } from './01-utilidades.js';
import { ROOM_DEFS, roomList } from './01a-registro.js';
import { CHARS, CIRC_MAX, CIRCLES, D, FLOORS, RELICS } from './03-datos-del-juego.js';
import { maesGanar } from './04b-maestria.js';
import { SAVE, writeSave } from './04-guardado.js';
import { noise, sfx } from './05-audio.js';
import { G, rc } from './07-estado.js';
import { moveEnt, solidAt } from './08-colisiones.js';
import { addText, breakCracks, burst, damageProp, explode, shake, showBanner } from './09-efectos.js';
import { touch } from './10-entrada.js';
import { maxEnergy, nearestEnemy, reflect, updatePlayer } from './11-jugador.js';
import { shieldBlock, updateStyles, updateThrown } from './12-armas-con-estilo-propio.js';
import { hurtPlayer, splitShot } from './13-armadura.js';
import { chainHit, elemHit, enemyShoot, hurtEnemy, mkBoss, mkEnemy, quien, updateEnemy,
  updateFlames } from './14-enemigos.js';
import { SUBS, mkSub } from './15-subjefes.js';
import { updateRooms } from './17-salas.js';
import { updateSyn } from './18-sinergias.js';
import { updatePet } from './19-companeros.js';
import { updateGuide } from './21b-guia.js';
import { openEpilogue } from './20-historia.js';
import { ach } from './21-logros-y-bestiario.js';
import { ELEMS, mkElem, shredShield, updateFlamer, updateTornados } from './23-elementos.js';
import { updateElemPowers } from './23b-poderes-elementales.js';
import { updateClass } from './26-clases.js';
import { dailyScore } from './31-reto-diario.js';
import { saveHistory } from './38b-historial.js';
import { iconImg } from './31b-iconos.js';
import { bombaHD, impactoFlecha } from './37e-arco-hd.js';
import { explosionHD } from './37g-baculo-hd.js';
const REFLEJOS_ASESINO = .8;
// v0.69: la Calavera aullante del Nigromante deja ardiendo a todos los que alcanza su explosión
function quemaZona(x, y, R) { for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < R + e.r) e.burn = 3; }
function endGame(won) {
  if (G.over) return;
  G.over = true; G.won = won; G.endT = won ? 2.6 : 1.4;
  G.gemsBanked = true;
  G.gemGain = Math.round(G.gems * D().gem * (1 + G.player.ms.gem));
  G.maesRes = maesGanar(G.player.char, G.kills, G.floor, won, D().gem);   // v0.76: experiencia de maestría (se gana siempre)
  SAVE.gems += G.gemGain; SAVE.best = Math.max(SAVE.best, G.floor); if (won && !G.wonOnce) SAVE.wins++;
  if (won && !G.wonOnce && !G.daily && (G.circ || 0) >= (SAVE.circ || 0) && (SAVE.circ || 0) < CIRC_MAX) { SAVE.circ = (SAVE.circ || 0) + 1; G.circNew = SAVE.circ; }
  SAVE.run = null;
  saveHistory(won);
  if (G.daily) {
    G.dailyPts = dailyScore();
    if (!SAVE.daily || SAVE.daily.date !== G.daily) SAVE.daily = { date: G.daily, best: 0 };
    G.dailyRec = G.dailyPts > SAVE.daily.best; SAVE.daily.best = Math.max(SAVE.daily.best, G.dailyPts);
  }
  writeSave();
  if (won && G.floor === 8) showBanner(tr('¡La cripta ha caído!'), '#e3a24a');
}
function showEnd() {
  if (!$('ovEpi').hidden) return;
  const won = G.won;
  // al salir victorioso tras vencer a Elena, primero el final de la historia
  if (won && G.wonOnce && !G.epiShown) { G.epiShown = true; openEpilogue(); return; }
  $('endEyebrow').textContent = won ? tr('Victoria') : G.wonOnce ? tr('Fin del descenso') : tr('Derrota');
  $('endTitle').textContent = won ? (G.floor > 8 ? tr`Saliste del Abismo en el piso ${G.floor}` : tr('Has conquistado la cripta')) : G.wonOnce ? tr`El Abismo te reclamó en el piso ${G.floor}` : tr`Caíste en el piso ${G.floor}`;
  $('endText').textContent = won || G.wonOnce
    ? tr('La victoria quedó registrada. Las gemas que juntaste ya están en el altar para desbloquear personajes, mejoras y compañeros.')
    : tr('Las gemas que juntaste se guardaron. Úsalas en el Altar de almas para volver más fuerte.');
  if (G.daily) $('endText').textContent = tr`Reto diario del ${G.daily}: ${G.dailyPts} puntos${G.dailyRec ? tr(' · ¡nuevo récord!') : tr` · tu récord: ${SAVE.daily.best}`}. Puntos: 1000 por piso superado, 10 por baja y 1 por moneda (+3000 si ganas).`;
  if (!won && G.hitBy) $('endText').textContent += tr` Te derrotó: ${G.hitBy}.`;
  if (G.circNew) $('endText').textContent += tr` Se abrió el ${CIRCLES[G.circNew].n.toLowerCase()} del Abismo: elígelo en Preparación.`;
  if (G.maesRes) { const M = G.maesRes; $('endText').textContent += tr` Maestría de ${CHARS[G.player.char].name}: +${M.xp} de experiencia · nivel ${M.lv}` + (M.sube ? ' (' + (M.sube === 1 ? tr('¡subiste un nivel!') : tr`¡subiste ${M.sube} niveles!`) + tr(' Gasta los puntos en la pestaña Maestría)') : '') + '.'; }
  const s = Math.floor(G.time);
  $('stFloor').textContent = G.floor;
  $('stTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  $('stKills').textContent = G.kills;
  $('stCoins').textContent = G.coins;
  $('stGems').textContent = '+' + (G.gemGain ?? G.gems);
  $('endRelics').innerHTML = relicChips(G.player.relics);
  $('ovEnd').hidden = false;
  $('btnAgain').focus();
}
function relicChips(list) {
  const counts = {}; list.forEach(id => counts[id] = (counts[id] || 0) + 1);
  return Object.entries(counts).map(([id, n]) => `<span style="color:${RELICS[id].c}">${iconImg(id, RELICS[id].c, 'rico')}${esc(RELICS[id].n)}${n > 1 ? ' ×' + n : ''}</span>`).join('') || tr('<span>Sin reliquias</span>');
}

function update(dt) {
  if (G.choice) return;
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  G.time += G.over ? 0 : dt;
  for (let i = G.timers.length - 1; i >= 0; i--) { const t = G.timers[i]; t.t -= dt; if (t.t <= 0) { G.timers.splice(i, 1); t.fn(); } }
  if (G.choice) return;
  if (G.over) { G.endT -= dt; if (G.endT <= 0 && $('ovEnd').hidden) showEnd(); }
  else {
    const p0x = G.player.x, p0y = G.player.y;
    updatePlayer(dt);
    updateGuide(dt);
    if (dt > 0) {
      const k = 1 - Math.exp(-8 * dt);
      G.pv.x += (clamp((G.player.x - p0x) / dt, -260, 260) - G.pv.x) * k;
      G.pv.y += (clamp((G.player.y - p0y) / dt, -260, 260) - G.pv.y) * k;
    }
  }
  updateRooms(dt);
  updatePet(dt);
  updateTornados(dt);
  updateFlamer(dt);
  updateStyles(dt);
  updateClass(dt);
  if (G.elFight && !G.enemies.some(e => !e.stray) && G.markers.length === 0) { G.elFight.room.locked = false; G.elFight = null; sfx(520, .3, 'triangle', .05, 400); }
  G.player.elCd -= dt;
  G.synT = (G.synT || 0) - dt;
  if (G.synT <= 0) { G.synT = .5; updateSyn(); }
  for (const k of roomList()) if (ROOM_DEFS[k].actualizar) ROOM_DEFS[k].actualizar(dt);   // salas de 01d-salas/
  if (G.toasts && G.toasts.length) { G.toasts[0].t -= dt; if (G.toasts[0].t <= 0) G.toasts.shift(); }   // de a uno
  // peligros de área: círculos que se llenan y estallan
  for (const h of G.hazards) {
    if (h.owner && h.owner.dead) { h.gone = true; continue; }
    h.t -= dt;
    if (h.t <= 0) {
      h.gone = true;
      const pl = G.player;
      if (!G.over && dist(h, pl) < h.r + pl.r * .4) { if (h.shred) shredShield(); if (hurtPlayer(h.dmg, h.por) && h.el) elemHit(h.el, h); }
      if (!h.sinChispas) { burst(h.x, h.y, h.color, 12, 190, 4, .4); shake(4); noise(.12, .05, 700); }
      if (h.fx || h.fxFin) G.parts.push({ x: h.x, y: h.y - (h.fxFin ? h.fyFin || 0 : h.fy || 0), vx: 0, vy: 0, life: h.fxT || .5, max: h.fxT || .5, fx: h.fxFin || h.fx, s: h.sFin || h.s || 3, rot: h.rotFin || 0, color: '', size: 0 });   // fxFin: lo que aparece al estallar (si no, el mismo dibujo del aviso)
      if (h.el === 'fire') { if (!G.flames) G.flames = []; G.flames.push({ x: h.x, y: h.y, r: h.r * .9, t: 3.2, fight: true }); }
      const prevSrc = G.elSrc; G.elSrc = h.src || null;
      if (h.ring) for (let i = 0; i < h.ring; i++) enemyShoot({ x: h.x, y: h.y, r: 10 }, i * TAU / h.ring, 150, 6, h.color);
      G.elSrc = prevSrc;
    }
  }
  G.hazards = G.hazards.filter(h => !h.gone);
  updateFlames(dt);
  updateElemPowers(dt);
  G.darkT -= dt;

  for (let i = G.markers.length - 1; i >= 0; i--) {
    const m = G.markers[i]; m.t -= dt;
    if (m.t <= 0) {
      G.markers.splice(i, 1);
      if (m.type === 'boss') { G.boss = mkBoss(m.kind || FLOORS[G.fi].boss, m.x, m.y); if (m.room) G.boss.room = m.room; G.enemies.push(G.boss); shake(10); burst(m.x, m.y, '#c77dff', 30, 260, 5); }
      else if (m.type === 'elem') { G.enemies.push(mkElem(m.el, m.x, m.y)); shake(10); burst(m.x, m.y, ELEMS[m.el].c, 30, 240, 5); }
      else if (m.type === 'sub') { const k = m.k || G.fi + 1; G.enemies.push(mkSub(k, m.x, m.y, m.ex)); shake(8); burst(m.x, m.y, SUBS[k].tint, 24, 220, 4); }
      else {
        if (m.type === 'toxic' || m.type === 'mini') G.parts.push({ x: m.x, y: m.y - 6, vx: 0, vy: 0, life: .45, max: .45, fx: 'l_huevo', s: m.type === 'mini' ? 1.1 : 1.6, color: '', size: 0 });   // v0.65: el huevo se rompe
        const ne = mkEnemy(m.type, m.x, m.y, m.depth, m.elite); if (m.el) { ne.el = m.el; ne.hp = ne.max = Math.round(ne.max * .85); } G.enemies.push(ne); burst(m.x, m.y, m.el ? ELEMS[m.el].c : '#d4474b', 6, 90); }
    }
  }

  const p = G.player;
  /** v0.86 (Patrick): el Asesino lo ve todo un poco más lento: enemigos, sus ataques y sus balas */
  const reflejos = () => p.char === 'rogue' ? REFLEJOS_ASESINO : 1;
  for (const e of [...G.enemies]) {
    if (e.dead) continue;
    if (e.almaT > 0) { e.almaT -= dt; if (Math.random() < dt * 6) G.parts.push({ x: e.x + rand(-6, 6), y: e.y - 10, vx: 0, vy: -30, life: .5, max: .5, color: '#c9a8ff', size: 2 }); }   // v0.70: sin alma (Grimorio)
    if (tiempoCongelado()) continue;   // v0.83: Instante eterno: el mundo se detiene
    G.actor = e; updateEnemy(e, dt * reflejos()); G.actor = null;   // v0.86: Reflejos del Asesino
    if (!G.over && !e.dead && !e.air && dist(e, p) < e.r + p.r - 2) { if (e.isBoss && e.st === 'charge') shredShield(); if (hurtPlayer(e.dmg, quien(e), e.almaT > 0 ? e.almaK || 0 : 0) && e.elem) elemHit(e.elem, e); }
  }
  const es = G.enemies;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j]; if (a.air || b.air) continue;
    const d = dist(a, b), min = a.r + b.r;
    if (d > 0 && d < min) {
      const push = (min - d) / 2, nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
      if (!a.isBoss && !a.isSub && a.type !== 'eye') moveEnt(a, -nx * push, -ny * push);
      if (!b.isBoss && !b.isSub && b.type !== 'eye') moveEnt(b, nx * push, ny * push);
    }
  }
  G.enemies = G.enemies.filter(e => !e.dead);

  for (const pr of G.proj) {
    const ox = pr.x, oy = pr.y;
    if ((pr.vuelta || pr.ida) && guiarGolond(pr, dt)) continue;   // v0.82: golondrinas que vuelven
    if (pr.thrown) updateThrown(pr, dt);
    if (pr.fx === 'homing' && pr.owner === 'player') {
      const t = nearestEnemy(pr, 280);
      if (t) {
        const cur = Math.atan2(pr.vy, pr.vx), sp = Math.hypot(pr.vx, pr.vy);
        const na = cur + clamp(angDiff(cur, angTo(pr, t)), -5 * dt, 5 * dt);
        pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
      }
    }
    let lento = pr.owner === 'enemy' && tiempoCongelado() ? 0 : pr.owner === 'enemy' && G.player.halconT > 0 ? .5 : 1;   // v0.83: con el tiempo congelado las balas se quedan quietas   // v0.74: Ojo de halcón frena las balas enemigas
    if (pr.owner === 'enemy') lento *= reflejos();   // v0.86: Reflejos del Asesino
    pr.x += pr.vx * dt * lento; pr.y += pr.vy * dt * lento; pr.life -= dt * lento;
    const tx = Math.floor(pr.x / TILE), ty = Math.floor(pr.y / TILE);
    if (!pr.ghost && solidAt(tx, ty)) {
      if (pr.thrown) { pr.x = ox; pr.y = oy; if (pr.thrown === 'boomer') { pr.ph = 'back'; pr.hit = new Set(); } else if (pr.ph === 'out') { pr.ph = 'spin'; pr.vx = pr.vy = 0; pr.st = 0; } continue; }
      if (clavarGolond(pr, null, ox, oy)) { pr.life = 0; continue; }   // v0.82: la flecha de las golondrinas se clava en la pared
      if (pr.kind === 'power') { breakCracks(pr.x, pr.y, 20); if (pr.split) { pr.x = ox; pr.y = oy; splitShot(pr); } }
      if (pr.bounce > 0) {
        pr.bounce--;
        if (solidAt(tx, Math.floor(oy / TILE))) pr.vx *= -1; else pr.vy *= -1;
        pr.x = ox; pr.y = oy; pr.hit = new Set();
        continue;
      }
      if (pr.owner === 'player' && (pr.fx === 'explode' || pr.boom)) { explode(ox, oy, pr.boom || 55, pr.dmg, true, bombaHD(pr) || explosionHD(pr)); if (pr.quema) quemaZona(ox, oy, pr.boom); }
      impactoFlecha(pr); pr.life = 0; burst(pr.x, pr.y, pr.color, 3, 80, 2, .25); continue;
    }
    for (const o of G.props) {
      if (o.dead || !o.solid || dist(pr, o) > o.r + pr.r) continue;
      if (o.kind !== 'merchant') damageProp(o, pr.owner === 'player' ? pr.dmg : 1);
      if (pr.kind !== 'power' && !pr.thrown) { pr.life = 0; burst(pr.x, pr.y, pr.color, 3, 80, 2, .25); }
      break;
    }
    if (pr.life <= 0) continue;
    if (pr.owner === 'player') {
      for (const e of G.enemies) {
        if (e.dead || e.air || pr.hit.has(e) || dist(pr, e) > e.r + pr.r) continue;
        pr.hit.add(e);
        hurtEnemy(e, pr.dmg, Math.atan2(pr.vy, pr.vx), pr.kb || (pr.kind === 'power' ? 300 : 140), { src: pr.src, fx: pr.fx });
        if (pr.alPegar) pr.alPegar(e);
        if (pr.vuelta || pr.ida) pegoGolond(pr, e); else if (clavarGolond(pr, e)) { chispaGolpe(pr.x, pr.y, pr.color); pr.life = 0; break; }   // v0.82   // v0.70: efecto propio al tocar (alma devoradora)
        chispaGolpe(pr.x, pr.y, pr.color);   // v0.71: anillo y chispas donde pega
        impactoFlecha(pr);   // v0.68: astillas de la flecha HD
        if (pr.fx === 'chain') chainHit(e, pr.dmg, pr.src);
        if (pr.split) splitShot(pr);
        // la hoz se clava en el primer enemigo que toca y gira ahí y lo sigue mientras gira (antes pasaba de largo y giraba en el vacío)
        if (pr.thrown === 'sickle' && pr.ph === 'out') { pr.ph = 'spin'; pr.vx = pr.vy = 0; pr.st = 0; pr.tick = .26; pr.stick = e; }
        if (pr.fx === 'explode' || pr.boom) { explode(pr.x, pr.y, pr.boom || 55, pr.dmg, true, bombaHD(pr) || explosionHD(pr)); if (pr.quema) quemaZona(pr.x, pr.y, pr.boom); pr.life = 0; break; }
        if (pr.pierce-- <= 0) { pr.life = 0; break; }
      }
    } else if (!G.over && dist(pr, p) < p.r + pr.r - 2) {
      if (p.blockT > 0 && shieldBlock(p, pr)) { /* bloqueada por el escudo */ }
      else if (p.bulwarkT > 0) reflect(pr, angTo(p, pr), 3);
      else if (p.inv <= 0) { if (pr.shred) shredShield(); G.golpeDist = true; const herido = hurtPlayer(pr.dmg, pr.por, pr.debil || 0); G.golpeDist = false; if (herido && pr.el) elemHit(pr.el, { x: pr.x - pr.vx, y: pr.y - pr.vy }); if (pr.slowFx) { p.slow = 2; addText(p.x, p.y - 26, tr('Atrapado'), '#e8e8d8', 12); } pr.life = 0; }
    }
  }
  // v0.70: lo que hace un proyectil al apagarse o chocar (el Orbe del vacío abre su agujero)
  for (const pr of G.proj) if (pr.life <= 0) caeGolond(pr);   // v0.82: la flecha de las golondrinas que se apaga cae al suelo
  for (const pr of G.proj) if (pr.life <= 0 && pr.alMorir) { const f = pr.alMorir; pr.alMorir = null; f(pr); }
  // los orbes de los enemigos estallan al chocar o apagarse (v0.64)
  for (const pr of G.proj) if (pr.life <= 0 && pr.owner === 'enemy' && pr.kind === 'orb' && !pr.spr && G.parts.length < 400)
    G.parts.push({ x: pr.x, y: pr.y, vx: 0, vy: 0, life: .29, max: .29, spr: 'orbe', muerte: true, s: pr.r * .32, tint: pr.color, flip: false, color: '', size: 0 });
  G.proj = G.proj.filter(pr => pr.life > 0);
  G.enemies = G.enemies.filter(e => !e.dead);
  for (const b of G.bolts) b.life -= dt;
  G.bolts = G.bolts.filter(b => b.life > 0);
  G.props = G.props.filter(o => !o.dead);
  for (const o of G.props) o.flash -= dt;

  const magnet = 110 + 160 * rc('iman');
  const maxEn = maxEnergy(p);
  for (const it of G.pickups) {
    if (it.kind === 'coin' || it.kind === 'gem' || it.kind === 'energy') {
      it.t = (it.t || 0) + dt;
      const d = dist(it, p);
      const pull = it.kind === 'coin' ? magnet : 120;
      if (d < pull && !G.over) { const a = angTo(it, p), s = 420 * (1 - d / (pull + 20)); it.vx += Math.cos(a) * s * dt * 8; it.vy += Math.sin(a) * s * dt * 8; }
      const f = Math.exp(-4 * dt); it.vx *= f; it.vy *= f;
      it.r = 4; moveEnt(it, it.vx * dt, it.vy * dt);
      if (d < p.r + 8 && !G.over) {
        if (it.kind === 'coin') { it.gone = true; G.coins++; sfx(1300 + Math.random() * 200, .05, 'sine', .025); }
        else if (it.kind === 'gem') { it.gone = true; G.gems++; addText(p.x, p.y - 24, tr('+1 gema'), '#c77dff', 12); sfx(1600, .12, 'triangle', .03, 400); }
        else if (p.en < maxEn) { it.gone = true; p.en = Math.min(maxEn, p.en + 20); sfx(900, .06, 'sine', .025, 300); }
      }
    } else if (it.kind === 'potion') {
      if (dist(it, p) < p.r + 12 && p.hp < p.maxHp && !G.over) {
        it.gone = true; const h = Math.min(3, p.maxHp - p.hp); p.hp += h;
        addText(p.x, p.y - 24, '+' + h + tr(' vida'), '#ff7a7e', 14); sfx(600, .18, 'sine', .04, 400);
      }
    } else if (it.kind === 'crystal') {
      it.bob = (it.bob || 0) + dt;
      if (dist(it, p) < p.r + 14 && !G.over) { it.gone = true; G.crystals[it.el]++; addText(p.x, p.y - 24, tr`+1 cristal de ${ELEMS[it.el].n.toLowerCase()}`, ELEMS[it.el].c, 13); sfx(1400, .2, 'triangle', .04, 600); ach('crystal'); }
    } else if (it.kind === 'totem') {
      it.rise = Math.min(1, (it.rise || 0) + dt * .8);
      if (it.rise < 1 && Math.random() < .5) G.parts.push({ x: it.x + rand(-16, 16), y: it.y, vx: rand(-40, 40), vy: rand(-60, -20), life: .5, max: .5, color: '#6b6480', size: 4 });
    } else if (it.kind === 'key') {
      if (dist(it, p) < p.r + 12 && !G.over) { it.gone = true; G.keys++; addText(p.x, p.y - 24, tr('+1 llave'), '#e3a24a', 13); sfx(1100, .1, 'triangle', .03, 300); }
    } else it.bob = (it.bob || 0) + dt;
  }
  G.pickups = G.pickups.filter(it => !it.gone);

  for (const pt of G.parts) { if (pt.g) pt.vy += pt.g * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; const f = Math.exp(-5 * dt); pt.vx *= f; pt.vy *= f; pt.life -= dt; }
  G.parts = G.parts.filter(pt => pt.life > 0);
  if (G.parts.length > 900) G.parts.splice(0, G.parts.length - 900);
  for (const t of G.texts) { t.y -= 34 * dt; t.life -= dt; }
  G.texts = G.texts.filter(t => t.life > 0);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  G.shake *= Math.exp(-9 * dt);
  G.hurtFlash -= dt;

  const lead = touch.on ? 30 : 46;
  const tx = p.x + Math.cos(p.aim) * lead, ty = p.y + Math.sin(p.aim) * lead;
  const k = 1 - Math.exp(-7 * dt);
  G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
}

export { endGame, relicChips, showEnd, update };
