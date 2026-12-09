// ================= Jugador =================
import { conSilencio, cortarSilencio, envainar } from './26f-silencio.js';
import { conGolond, disparosGolond, llamadaGolond } from './26d-golondrinas.js';
import { conPluma, trazarPluma } from './26g-pluma.js';
import { avisoLegendaria } from './39b-ayuda.js';
import { enBandera } from './26a-arquera.js';
import { reyCad, reyVel } from './25b-caballero.js';
import { bestiaVel, golpazoInmutable, punoInmutable, rugido } from './25c-bestia.js';
import { destelloDisparo, pulso } from './37i-pulido.js';
import { tr } from './00b-textos.js';
import { $ } from './00-inicio.js';
import { TAU, angDiff, angTo, dist, rand } from './01-utilidades.js';
import { ROOM_OBJ } from './01a-registro.js';
import { CHARS, RARITY, chgName, circ, cu } from './03-datos-del-juego.js';
import { noise, sfx } from './05-audio.js';
import { G, rc } from './07-estado.js';
import { moveEnt, pushOutProps } from './08-colisiones.js';
import { addText, breakCracks, burst, damageProp, explode, later, shake } from './09-efectos.js';
import { cssSize, keys, mouse, setWantAbil, setWantDash, setWantElem, setWantMagE, setWantQ, setWantSwap, setWantUse, touch,
  wantAbil, wantDash, wantElem, wantMagE, wantQ, wantSwap, wantUse } from './10-entrada.js';
import { MAGIAS, castMagia, cdMagia, esMagia } from './26c-magias.js';
import { styleAttack, styleCharge } from './12-armas-con-estilo-propio.js';
import { armorSh, interact } from './13-armadura.js';
import { hurtEnemy } from './14-enemigos.js';
import { syn } from './18-sinergias.js';
import { elemAbility } from './23-elementos.js';
import { SPECS, bestDmg, cadaHechizos, classDash, focusShot, shieldCharge, specAbility, subIs, subLv,
  tl } from './26-clases.js';
import { pact } from './27-pactos-de-piso.js';
import { endGame } from './33-bucle.js';
import { zoom } from './34-dibujo.js';
import { esKatana, esLanza, esMazo, espadaKey, impactoEspada, mazazoFx } from './37c-espada-hd.js';
// distancia (px) que recorre el personaje en un ciclo completo de pasos (las dos piernas): a velocidad 175, ~2 ciclos por segundo
const ZANCADA = 85;

function nearestEnemy(p, maxD) {
  let best = null, bd = maxD;
  for (const e of G.enemies) { if (e.air) continue; const d = dist(p, e); if (d < bd) { bd = d; best = e; } }
  return best;
}
function nearestInteract(p) {
  let best = null, bd = 48;
  for (const it of G.pickups) {
    const sala = ROOM_OBJ[it.kind];
    const ok = it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'shop' || it.kind === 'forge' || it.kind === 'note' || it.kind === 'exit' || it.kind === 'totem' ||
      it.kind === 'relic' || it.kind === 'portal' || (sala && sala.usable(it)) ||
      (it.kind === 'chest' && !it.opened) || (it.kind === 'altar' && !it.used);
    if (!ok) continue;
    const d = dist(p, it); if (d < bd) { bd = d; best = it; }
  }
  return best;
}
const dmgMul = () => (1 + .2 * rc('piedra')) * (pact('fragile') ? 1.4 : 1) * (G.player && G.player.earthT > 0 ? 1 + (G.player.earthK || .35) : 1) * (G.player && G.player.spec ? 1 + .08 * (subLv(G.player) - 1) + G.player.ms.senda : 1) * (G.player ? 1 + G.player.ms.dmg : 1);
/** segundos que tarda en recargarse una esquiva */
const dashEspera = p => .85 * (rc('reloj') ? .6 : 1) * (1 - (p.slots[p.cur].dodge || 0)) * (1 - p.ms.dash);
// v0.69: el Asesino tiene 35 % de crítico (los demás, 10 %)
const critChance = () => G.player.shadowT > 0 || G.player.halconT > 0 ? 1 : ((G.player.char === 'rogue' ? .35 : .1) + .15 * rc('ojo') + (tl('ojo2') ? .15 : 0) + G.player.ms.crit) * (pact('glass') ? 2 : 1);
const maxEnergy = p => p.maxEn + 40 * rc('bateria');

function updatePlayer(dt) {
  const p = G.player, ch = CHARS[p.char];
  avisoLegendaria(p);   // v0.86: «pulsa J» la primera vez que llevas un arma legendaria
  let mx = 0, my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (touch.stickId !== null) {
    const dx = touch.x - touch.ox, dy = touch.y - touch.oy, l = Math.hypot(dx, dy);
    if (l > 6) { const k = Math.min(1, l / 46); mx = dx / l * k; my = dy / l * k; }
  }
  const ml = Math.hypot(mx, my);
  if (ml > 1) { mx /= ml; my /= ml; }
  if (ml > .1) { p.mvx = mx; p.mvy = my; }

  if (touch.on) { const t = nearestEnemy(p, 460); p.aim = t ? angTo(p, t) : Math.atan2(p.mvy, p.mvx); p.aimD = t ? dist(p, t) : 200; }
  else if (mouse.moved) {
    const { w, h } = cssSize();
    const wx = (mouse.x - w / 2) / zoom + G.cam.x, wy = (mouse.y - h / 2) / zoom + G.cam.y;
    p.aim = Math.atan2(wy - p.y, wx - p.x); p.aimD = Math.hypot(wx - p.x, wy - p.y);   // v0.70: a qué distancia apuntas
  }
  p.flip = Math.cos(p.aim) < 0;

  // v0.69: esquivas guardadas (el Asesino tiene 2 seguidas); el tiempo de espera recarga una cada vez.
  // Poner p.dashCd = 0 (el Asesino al matar) recarga una enseguida.
  const cargas = p.char === 'rogue' ? 2 : 1;
  if (p.dashQ < cargas) { p.dashCd -= dt; if (p.dashCd <= 0) { p.dashQ++; if (p.dashQ < cargas) p.dashCd = dashEspera(p); } }
  if (wantDash && p.dashQ > 0 && p.dashT <= 0) {
    const a = ml > .1 ? Math.atan2(my, mx) : p.aim;
    const roll = p.char === 'archer', blink = p.char === 'rogue';
    p.dvx = Math.cos(a); p.dvy = Math.sin(a); p.dashT = roll ? .26 : blink ? .1 : .17; if (p.dashCd <= 0) p.dashCd = dashEspera(p); p.dashQ--; p.inv = Math.max(p.inv, roll ? .32 : .22);
    p.dashHit = new Set(); p.blink = blink;
    sfx(blink ? 520 : 220, .12, blink ? 'sine' : 'sawtooth', .03, blink ? -300 : 300);
    classDash(p);
    if (rc('polvora')) { const bx = p.x, by = p.y; G.parts.push({ x: bx, y: by, vx: 0, vy: 0, life: .8, max: .8, color: '#2a2433', size: 10 }); later(.8, () => explode(bx, by, 70, 8, true)); }
  }
  setWantDash(false);
  const speedMul = (1 + .15 * rc('botas') + (tl('frio') ? .1 : 0) + (p.slots[p.cur].spd || 0) + .03 * cu('r_veil') + (p.njVelT > 0 ? p.njVelK || 0 : 0) + (p.rageT > 0 && p.spec === 'furia' ? .2 : 0) + bestiaVel(p) + reyVel(p)) * (p.shadowT > 0 ? 1.25 : 1) * (p.rageT > 0 ? 1.2 : 1) * (pact('frenzy') ? 1.2 : 1) * (p.slow > 0 ? .55 : 1) * (p.charge > 0 ? .55 : 1) * (p.windT > 0 ? 1.35 : 1);
  if (p.dashT > 0) {
    p.dashT -= dt;
    const dsp = p.lunge ? 720 : p.blink ? 1150 : 560;
    moveEnt(p, p.dvx * dsp * dt, p.dvy * dsp * dt);
    if (!p.lunge && p.char === 'knight') shieldCharge(p);
    if (p.lunge) {
      for (const e of G.enemies) if (!e.dead && !e.air && !p.lunge.hit.has(e) && dist(e, p) < e.r + p.r + 16) { p.lunge.hit.add(e); hurtEnemy(e, p.lunge.dmg, Math.atan2(p.dvy, p.dvx), 360, { src: p.lunge.w, melee: true, fx: p.lunge.w.fx }); }
      for (const o of G.props) if (!o.dead && o.kind !== 'merchant' && dist(o, p) < o.r + p.r + 16) damageProp(o, p.lunge.dmg);
      if (p.dashT <= 0) {
        breakCracks(p.x, p.y, 40);
        const L = p.lunge;
        if (L.knives) for (let i = 0; i < L.knives; i++) { const an = p.aim + (i - (L.knives - 1) / 2) * .18; G.proj.push({ x: p.x, y: p.y, vx: Math.cos(an) * 520, vy: Math.sin(an) * 520, r: 4, dmg: Math.max(1, Math.round(L.dmg * .45)), owner: 'player', kind: 'arrow', pierce: 1, hit: new Set(), life: .5, color: '#d8e0ff', src: L.w }); }
        if (--L.reps > 0) { p.dvx = Math.cos(p.aim); p.dvy = Math.sin(p.aim); p.dashT = L.len; p.inv = Math.max(p.inv, .3); L.hit = new Set(); sfx(300, .15, 'sawtooth', .04, 400); }
        else p.lunge = null;
      }
    }
    // la embestida de la katana HD ya deja su estela de humo (37c): sin cuadrados
    if (!(p.lunge && esKatana(p.lunge.w))) G.parts.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: .22, max: .22, color: 'rgba(227,162,74,.5)', size: 9 });
  } else if (p.slick > 0) {
    // charco del Elemental de agua: resbalas, cuesta frenar y girar
    const k = Math.min(1, dt * 1.6);
    p.svx = (p.svx || 0) + (mx * ch.speed * speedMul * 1.15 - (p.svx || 0)) * k; p.svy = (p.svy || 0) + (my * ch.speed * speedMul * 1.15 - (p.svy || 0)) * k;
    moveEnt(p, p.svx * dt, p.svy * dt);
  } else { p.svx = mx * ch.speed * speedMul; p.svy = my * ch.speed * speedMul; moveEnt(p, p.svx * dt, p.svy * dt); }
  if (p.kbx || p.kby) { moveEnt(p, p.kbx * dt, p.kby * dt); const f = Math.exp(-7 * dt); p.kbx *= f; p.kby *= f; if (Math.abs(p.kbx) + Math.abs(p.kby) < 10) p.kbx = p.kby = 0; }
  pushOutProps(p);
  // v0.64: los pasos siguen a la distancia que de verdad recorre (más rápido = pasos más seguidos; contra una pared, quieto)
  const anduvo = Math.min(12, Math.hypot(p.x - (p.lx ?? p.x), p.y - (p.ly ?? p.y)));
  p.lx = p.x; p.ly = p.y;
  p.walk += p.dashT > 0 ? 0 : anduvo / ZANCADA * TAU;
  p.slow -= dt;
  if (p.burnT > 0) {
    p.burnT -= dt; p.burnTick -= dt;
    if (Math.random() < dt * 14) G.parts.push({ x: p.x + rand(-7, 7), y: p.y + rand(-8, 4), vx: 0, vy: -55, life: .35, max: .35, color: '#ff8a3a', size: 3 });
    if (p.burnTick <= 0 && !G.over) {
      p.burnTick = 1.1;
      if (p.sh > 0) p.sh--; else p.hp--;
      p.shT = 0; G.hurtFlash = .2; addText(p.x, p.y - 22, 1, '#ff6a3a', 12); sfx(160, .08, 'sawtooth', .03, -40);
      if (p.hp <= 0) { p.hp = 0; G.hitBy = tr('las quemaduras'); endGame(false); }
    }
  }

  // v0.72: con una magia del Nigromante la Q lanza su hechizo; sin magia, cambia de arma como siempre
  if (wantQ) { if (esMagia(p)) { if (!G.over) castMagia(p, 'Q'); } else setWantSwap(1); }
  setWantQ(false);
  if (wantSwap) {
    const prev = p.cur;
    p.cur = wantSwap === 'a' ? 0 : wantSwap === 'b' ? 1 : 1 - p.cur;
    if (p.cur !== prev) { p.cd = Math.max(p.cd, .12); p.charge = 0; sfx(520, .05, 'triangle', .03); }
  }
  setWantSwap(0);
  p.cd -= dt;
  const charging = touch.on ? touch.chg : mouse.right;
  if (conPluma(p)) { trazarPluma(p, charging && !G.over && !touch.on); p.charge = 0; }   // v0.85: Pluma de las Runas: dibujar
  else if (conSilencio(p)) {   // v0.86 (Patrick): mantener el clic derecho corta sin parar dejando los cortes en espera; al soltar, envaina
    if (charging && !G.over) { p.silAcum = true; if (p.cd <= 0) attack(p); }
    else if (p.silAcum) { p.silAcum = false; if (!G.over) envainar(p); }
    p.charge = 0;
  }
  else if (conGolond(p)) { if (charging && !p.rcAntes && !G.over) llamadaGolond(p); p.charge = 0; }   // v0.82: Llamada al instante
  else if (charging && !G.over) { p.charge += dt; if (p.charge >= .55 && p.charge - dt < .55) sfx(900, .08, 'sine', .03); }
  else if (p.charge > 0) { if (p.charge >= .55 && !G.over) chargedAttack(p); p.charge = 0; }
  p.rcAntes = charging;
  const attacking = touch.on ? touch.atk : mouse.down;
  if (attacking && p.cd <= 0 && !G.over && p.charge <= 0 && !(p.flame && p.flame.arma && p.flame.t > 0)) attack(p);   // con el lanzallamas de fuego, el arma solo echa fuego
  if (p.swing) { p.swing.t += dt; if (p.swing.t > p.swing.dur) p.swing = null; }
  p.golpeT -= dt;   // ventana para seguir el combo de la espada (v0.66)

  p.abilCd -= dt; p.bulwarkT -= dt; p.shadowT -= dt;
  p.veilT -= dt; p.parryT -= dt; p.parryCd -= dt; p.rageT -= dt;
  // poderes elementales del arma que duran (v0.58): viento = velocidad, roca = resistencia y daño
  if (p.windT > 0) { p.windT -= dt; if (Math.random() < dt * 20) G.parts.push({ x: p.x + rand(-10, 10), y: p.y + rand(-6, 10), vx: -(p.svx || 0) * .3, vy: -(p.svy || 0) * .3, life: .3, max: .3, color: 'rgba(200,240,224,.8)', size: 2 }); }
  if (p.earthT > 0) { p.earthT -= dt; if (Math.random() < dt * 10) G.parts.push({ x: p.x + rand(-14, 14), y: p.y + rand(-4, 12), vx: 0, vy: -30, life: .4, max: .4, color: '#c09060', size: 3 }); if (p.earthT <= 0) addText(p.x, p.y - 30, tr('La piel de roca se agrieta'), '#c09060', 11); }
  if ((p.comboT -= dt) <= 0) p.combo = 0;
  if (p.revUsed) { p.revenge = 0; p.revUsed = false; }
  if (wantAbil && p.abilCd <= 0 && !G.over) useAbility(p);
  setWantAbil(false);
  if (wantElem && !G.over) elemAbility(p);
  setWantElem(false);
  if (touch.on) $('bEle').hidden = !(p.slots[p.cur] && (p.slots[p.cur].elOn || (p.slots[p.cur].style === 'grimorio' && p.almasN > 0)));

  p.en = Math.min(maxEnergy(p), p.en + (3 + 3 * rc('bateria')) * dt);
  p.noEnT -= dt;

  const it = nearestInteract(p);
  G.interact = it;
  const bu = $('bUse');
  if (touch.on) bu.hidden = !it;
  if (it) bu.textContent = { chest: tr('ABRIR'), shop: tr('COMPRAR'), portal: tr('BAJAR'), altar: tr('ELEGIR'), note: tr('LEER'), totem: tr('LUCHAR'), armor: tr('EQUIPAR'), prisoner: tr('LIBERAR'), merc: tr('LIBERAR'), lever: tr('PALANCA'), gamble: tr('APOSTAR'), mirror: tr('TOCAR'), exit: tr('SALIR'), cursed: tr('PACTO'), trial: tr('ACEPTAR'), forge: tr('FORJA') }[it.kind] || tr('TOMAR');
  if (wantUse && it) interact(p, it);
  else if ((wantUse || wantMagE) && esMagia(p) && !G.over) castMagia(p, 'E');   // v0.72: la E abre lo que tengas al lado; si no hay nada, lanza el hechizo E
  setWantUse(false); setWantMagE(false);
  if (touch.on) {
    const mq = $('bMagQ'), me = $('bMagE'), on = esMagia(p);
    mq.hidden = me.hidden = !on;
    if (on) for (const [b, k] of [[mq, 'Q'], [me, 'E']]) { const c = cdMagia(p, k); b.textContent = c > 0 ? Math.ceil(c) + ' s' : MAGIAS[p.spec][k].n.split(' ')[0].toUpperCase(); }
  }

  p.inv -= dt; p.sqT = (p.sqT || 0) - dt;
  p.shT += dt;
  const maxSh = p.maxSh + rc('escudo') + armorSh(p);
  if (p.shT > (tl('aguante') ? 1.5 : 3) * (circ(5) ? 2 : 1) && p.sh < maxSh) { p.shAcc += dt; if (p.shAcc > (tl('aguante') ? .35 : .7)) { p.shAcc = 0; p.sh++; sfx(880, .05, 'sine', .02); } }

  // latido con poca vida (antes solo en los pisos de terror)
  if (p.hp <= 2 && p.hp > 0 && p.maxHp > 2) { G.heartT -= dt; if (G.heartT <= 0) { G.heartT = .9; sfx(60, .12, 'sine', .12); later(.16, () => sfx(52, .12, 'sine', .1)); } }
}

function useAbility(p) {
  const ch = CHARS[p.char];
  (G.vfx || (G.vfx = [])).push({ k: 'glyph', x: p.x, y: p.y + 6, t: 0, max: .7, r: 40, c: { knight: '#ffd27a', archer: '#9be07a', rogue: '#b98cff', necro: '#9be0a0', beast: '#d86a3a' }[p.char] || '#ffd27a' });
  pulso(p.x, p.y, { knight: '#ffd27a', archer: '#9be07a', rogue: '#b98cff', necro: '#9be0a0', beast: '#d86a3a' }[p.char] || '#ffd27a', 56);   // v0.71: onda al lanzar la habilidad
  if (p.spec) { p.abilCd = SPECS[p.spec].cd * (1 - p.ms.cd); specAbility(p); return; }
  p.abilCd = ch.cd * (1 - p.ms.cd);
  if (p.char === 'knight') { const t = 2.5 + rc('estandarte'); p.bulwarkT = t; p.inv = Math.max(p.inv, t); sfx(300, .4, 'triangle', .06, 300); burst(p.x, p.y, '#e3a24a', 18, 160); }
  else if (p.char === 'archer') {
    for (let wv = 0; wv < 3; wv++) later(wv * .22, () => {
      for (let i = 0; i < 20; i++) {
        const a = i * TAU / 20 + wv * .15;
        G.proj.push({ x: p.x, y: p.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 4, dmg: Math.max(3, Math.round(bestDmg(p) * .6)), owner: 'player', kind: 'arrow', pierce: 1, hit: new Set(), life: 1.1, color: '#6cc46a', bounce: rc('rebote') });
      }
      sfx(700, .08, 'triangle', .04, -300);
    });
  } else if (p.char === 'beast') rugido(p);
  else if (p.char === 'necro') { novaAlmas(p); if (rc('filacteria')) p.abilCd *= .7; }
  else { p.shadowT = 5 + rc('capa'); sfx(200, .5, 'sine', .05, -120); burst(p.x, p.y, '#3a3348', 20, 140, 5); }   // v0.69: 5 s (antes 3)
}
// v0.69: Nova de almas del Nigromante: daña, empuja y congela a todo lo cercano
function novaAlmas(p) {
  const R = 120 + 15 * cu('n_nova'), t = (1.2 + .2 * cu('n_nova')) * (tl('nova2') ? 2 : 1), dmg = Math.max(3, Math.round(bestDmg(p) * 2));
  for (const e of G.enemies) {
    if (e.dead || e.air || dist(e, p) > R + e.r) continue;
    hurtEnemy(e, dmg, angTo(p, e), 420, { cls: true, explosion: true });
    e.slowT = Math.max(e.slowT || 0, e.isBoss ? t / 3 : t); e.slowK = e.isBoss ? .5 : .05;
  }
  for (let i = 0; i < 24; i++) { const a = i * TAU / 24; G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * R * 2.4, vy: Math.sin(a) * R * 2.4, life: .4, max: .4, color: i % 2 ? '#9be0a0' : '#d8f0ff', size: 4 }); }
  (G.vfx || (G.vfx = [])).push({ k: 'glyph', x: p.x, y: p.y + 6, t: 0, max: .5, r: R, c: '#9be0a0' });
  p.novaAt = G.time;   // v0.70: alza los brazos (necro_nova)
  shake(7); sfx(180, .5, 'sine', .06, -80); noise(.3, .04, 900);
}

function attack(p) {
  p.atkN = (p.atkN || 0) + 1;   // la guía del primer piso cuenta los ataques
  if (punoInmutable(p)) return;   // v0.78: la Forma Inmutable pelea a puñetazos
  const w = p.slots[p.cur], cost = w.en || 0;
  p.cd = w.cd * (p.rageT > 0 ? .7 : 1) * (enBandera(p) ? .75 : 1) * reyCad(p);   // v0.80: el Rey ataca más rápido   // v0.74: el Estandarte de guerra acelera los disparos
  if (p.char === 'knight' && w.type === 'melee') p.parryT = tl('egida') ? .3 : .2;
  if (p.char === 'archer' && w.type !== 'melee') focusShot(p, w);
  if (w.style) {
    // v0.69: Nigromante: cada 4 hechizos el siguiente sale gratis, más grande, con +50 % de daño y atravesando 3 enemigos
    const pot = p.char === 'necro' && w.type === 'staff' && (p.hechN = (p.hechN || 0) + 1) % cadaHechizos(p) === 0;
    const n0 = G.proj.length, en0 = p.en;
    styleAttack(p, w, cost);
    if (pot) {
      p.en = Math.max(p.en, en0);
      const k = 1.5 * (1 + .15 * cu('n_alma'));
      for (const pr of G.proj.slice(n0)) if (pr.owner === 'player') { pr.dmg = Math.round(pr.dmg * k); pr.r *= 1.6; pr.pierce = (pr.pierce || 0) + 3; pr.color = '#e0c8ff'; if (tl('vacio')) pr.boom = 60; }
      burst(p.x + Math.cos(p.aim) * 14, p.y + Math.sin(p.aim) * 14, '#e0c8ff', 10, 140); sfx(980, .12, 'triangle', .04, -300);
    }
    return;
  }
  if (w.type === 'melee') {
    let dmg = w.dmg;
    if (p.en < cost) {
      dmg = Math.max(1, Math.floor(w.dmg / 2));
      if (p.noEnT <= 0) { addText(p.x, p.y - 26, tr('Agotado: daño a la mitad'), '#5aa4e8', 12); p.noEnT = 1.5; }
    } else p.en -= cost;
    let range = w.range, arc = w.arc, kb = w.shape === 'hammer' ? 380 : 260;
    if (espadaKey(w)) {
      // v0.66: la espada HD encadena 3 golpes si atacas seguido: tajo, revés y estocada (más alcance y daño, algo más lenta)
      const golpe = p.golpeT > 0 ? ((p.golpeN || 0) + 1) % 3 : 0;
      p.golpeN = golpe;
      // el mazo cambia la estocada por el mazazo: cae de arriba, pega más fuerte en un cono corto y frena un momento
      const mazo = esMazo(w);
      // la lanza: estocada, barrido corto con el asta que empuja y doble estocada (dos pinchazos)
      const lanza = esLanza(w);
      if (lanza && golpe === 1) { range *= .75; arc = 2; kb = 380; }
      else if (lanza && golpe === 2) { range *= 1.1; arc = .5; p.cd *= 1.15; }
      else if (golpe === 2 && mazo) { range *= 1.1; arc = 1.4; dmg = Math.round(dmg * 1.5); kb = 440; p.cd *= 1.35; }
      else if (golpe === 2) { range *= 1.35; arc = .6; dmg = Math.round(dmg * 1.3); kb = 340; p.cd *= 1.2; }
      p.golpeT = p.cd + .4;
      p.swing = { t: 0, dur: golpe === 2 && (mazo || lanza) ? .3 : w.id === 'shortsword' ? .17 : .24, a: p.aim, arc, range, dir: golpe === 1 ? -1 : 1, golpe };
      if (lanza && golpe === 2) { const R = range, A = arc, D = dmg, K = kb; later(.15, () => { if (p.slots[p.cur] === w) meleeHit(p, w, R, A, D, K, false); }); }
      if (golpe === 2 && mazo) {
        mazazoFx(p, w, range); shake(5);
        for (const e of G.enemies) if (!e.isBoss && !e.dead && dist(p, e) < range + e.r && Math.abs(angDiff(p.aim, angTo(p, e))) <= arc / 2) e.slowT = Math.max(e.slowT || 0, .8);
      }
    } else p.swing = { t: 0, dur: .16, a: p.aim, arc: w.arc, range: w.range, dir: (p.swingDir = -(p.swingDir || 1)) };
    // sonido por familia: los pesados retumban, los filos silban
    if (w.shape === 'hammer') { sfx(110, .09, 'sawtooth', .03, -50); noise(.09, .05, 450); } else { sfx(p.swing.golpe === 2 ? 240 : 190, .06, 'sawtooth', .018, -90); noise(.07, .035, 2600); }
    meleeHit(p, w, range, arc, dmg, kb, false);
    if (rc('onda')) {
      const a = p.aim;
      G.proj.push({ x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, r: 10, dmg: Math.max(1, Math.round(dmg * .6)),
        owner: 'player', kind: 'wave', pierce: syn('viento') ? 99 : 3, hit: new Set(), life: .45, color: '#ece4cf' });
      if (syn('viento')) G.proj[G.proj.length - 1].r = 18;
    }
  } else {
    if (p.en < cost) { p.cd = .25; if (p.noEnT <= 0) { addText(p.x, p.y - 26, tr`Sin energía (necesitas ${cost})`, '#5aa4e8', 12); p.noEnT = 1.2; sfx(120, .08, 'square', .03); } return; }
    p.en -= cost;
    const n = disparosGolond(p, w.shots + (w.type === 'bow' ? rc('carcaj') + (syn('lluvia') ? 1 : 0) + (tl('carcaj2') ? 1 : 0) : 0)), spread = .17;   // v0.82: Vuelo perfecto
    for (let i = 0; i < n; i++) shootPlayer(p, w, p.aim + (i - (n - 1) / 2) * spread + rand(-.025, .025), w.dmg);
    p.tiroAt = G.time;   // v0.68: la Arquera HD anima el disparo
    if (w.type === 'staff') { sfx(520, .09, 'sine', .03, 200); sfx(1040, .06, 'sine', .012, 300); }
    else if (w.type === 'bow') { sfx(330, .05, 'triangle', .03, -150); noise(.05, .025, 3200); }   // cuerda
    else sfx(700, .06, 'triangle', .03, -300);
  }
}
function shootPlayer(p, w, a, dmg, extra = {}) {
  const staff = w.type === 'staff';
  destelloDisparo(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16, staff ? w.gem : '#ffe8a0', a);   // v0.71: destello al disparar
  G.proj.push(Object.assign({
    x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
    r: staff ? (w.big ? 11 : 7) : 4, dmg, owner: 'player', kind: staff ? 'magic' : 'arrow', pierce: w.pierce + (w.elOn && w.el === 'air' ? 1 : 0) + (tl('perfora') && !staff ? 1 : 0), hit: new Set(),
    life: staff ? (w.big ? 2.6 : 1.8) : 1.3, color: staff ? w.gem : RARITY[w.rarity].c, src: w, fx: w.fx, bounce: staff ? 0 : rc('rebote') + (syn('lluvia') ? 1 : 0) + (tl('rebote2') ? 1 : 0),
  }, extra));
}
function meleeHit(p, w, range, arc, dmg, kb, full) {
  for (const e of G.enemies) {
    if (e.air || e.dead) continue;
    const d = dist(p, e);
    if (d > range + e.r) continue;
    if (!full && d > e.r + p.r + 4 && Math.abs(angDiff(p.aim, angTo(p, e))) > arc / 2) continue;
    if (!cortarSilencio(e, dmg, w, angTo(p, e))) hurtEnemy(e, dmg, angTo(p, e), kb, { src: w, melee: true, fx: w.fx });   // v0.83: Hoja del Silencio: el corte queda suspendido
    impactoEspada(w, e.x, e.y - 6, angTo(p, e));   // v0.66: chispa de la espada HD
    p.en = Math.min(maxEnergy(p), p.en + 2);
  }
  for (const o of G.props) {
    if (o.dead || o.kind === 'merchant' || dist(p, o) > range + o.r) continue;
    if (!full && Math.abs(angDiff(p.aim, angTo(p, o))) > arc / 2) continue;
    damageProp(o, dmg);
  }
  for (const pr of G.proj) {
    if (pr.owner !== 'enemy') continue;
    const d = dist(p, pr);
    if (d > range + 8 || (!full && Math.abs(angDiff(p.aim, angTo(p, pr))) > arc / 2)) continue;
    reflect(pr, full ? angTo(p, pr) : p.aim, dmg);
  }
}
function reflect(pr, a, dmg) {
  const sp = Math.max(260, Math.hypot(pr.vx, pr.vy) * 1.4);
  pr.owner = 'player'; pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp;
  pr.dmg = dmg; pr.hit = new Set(); pr.pierce = 0; pr.color = '#ffd27a'; pr.life = 2; pr.kind = 'orb'; pr.slowFx = false;
  addText(pr.x, pr.y - 8, tr('¡Desviado!'), '#ffd27a', 11);
  sfx(1200, .05, 'square', .02);
}
function chargedAttack(p) {
  if (golpazoInmutable(p)) return;
  const w = p.slots[p.cur], cost = w.chgEn || 10;
  if (p.en < cost) { addText(p.x, p.y - 26, tr`Carga: necesitas ${cost} de energía`, '#5aa4e8', 12); sfx(120, .08, 'square', .03); return; }
  p.en -= cost; p.chgN = (p.chgN || 0) + 1;
  p.cd = Math.max(p.cd, .3);
  const a = p.aim, S = w.stars || 1, M = w.chgMul || 1, col = RARITY[w.rarity].c;
  const dm = k => Math.max(1, Math.round(w.dmg * k * M));
  if (S >= 3) addText(p.x, p.y - 30, chgName(w), col, 12);
  // cortes / cuchillos / flechas que salen en abanico o en anillo
  const fan = (n, spread, k, o = {}) => { for (let i = 0; i < n; i++) { const an = a + (n > 1 ? (i - (n - 1) / 2) * spread : 0); G.proj.push({ x: p.x + Math.cos(an) * 16, y: p.y + Math.sin(an) * 16, vx: Math.cos(an) * 460, vy: Math.sin(an) * 460, r: 8, dmg: dm(k), owner: 'player', kind: 'wave', pierce: 2, hit: new Set(), life: .5, color: col, src: w, fx: w.fx, ...o }); } };
  const ring = (n, k, o = {}) => fan(n, TAU / n, k, o);
  if (w.style) { styleCharge(p, w, S, dm, col); return; }
  switch (w.chg) {
    case 'spin': {
      const R = w.range * (S >= 2 ? 1.8 : 1.5);
      const spin = () => {
        p.swing = { t: 0, dur: .28, a: p.aim, arc: TAU, range: R, dir: 1, spin: true };
        meleeHit(p, w, R, TAU, dm(S >= 2 ? 2.7 : 2.5), 420, true);
        breakCracks(p.x, p.y, R + 10);
        shake(6); sfx(120, .25, 'sawtooth', .05, -60); noise(.2, .05, 1200);
      };
      spin();
      if (S >= 3) later(.22, spin);
      if (S === 5) later(.44, spin);
      if (S >= 4) later(.1, () => ring(S === 5 ? 12 : 8, 1.2));
      break;
    }
    case 'quake': {
      const R = w.range * (S >= 2 ? 2.5 : 2.1);
      const quake = (k) => {
        p.swing = { t: 0, dur: .3, a: p.aim, arc: TAU, range: R, dir: 1, spin: true, smash: true };
        meleeHit(p, w, R, TAU, dm(k), 520, true);
        for (const e of G.enemies) if (!e.isBoss && dist(e, p) < R + e.r) e.slowT = S >= 2 ? 2.2 : 1.5;
        breakCracks(p.x, p.y, R);
        for (let i = 0; i < 24; i++) { const an = i * TAU / 24; G.parts.push({ x: p.x + Math.cos(an) * 20, y: p.y + Math.sin(an) * 20, vx: Math.cos(an) * 320, vy: Math.sin(an) * 320, life: .4, max: .4, color: '#8a84a0', size: 6 }); }
        shake(14); noise(.4, .1, 400); sfx(60, .4, 'sawtooth', .06, -20);
      };
      quake(2.2);
      if (S >= 3) later(.35, () => quake(1.4));
      if (S >= 4) for (let k = 0; k < 3; k++) later(.15 + k * .2, () => { for (let i = 0; i < 16; i++) { const an = i * TAU / 16 + k * .2; G.proj.push({ x: p.x, y: p.y, vx: Math.cos(an) * 300, vy: Math.sin(an) * 300, r: 9, dmg: dm(1), owner: 'player', kind: 'wave', pierce: 3, hit: new Set(), life: .6, color: '#a89ec0', src: w }); } });
      if (S === 5) later(.55, () => { explode(p.x, p.y, 170, dm(3), true); for (const e of G.enemies) if (!e.isBoss && dist(e, p) < 190) e.slowT = 3; shake(20); });
      break;
    }
    case 'lunge':
      p.dvx = Math.cos(a); p.dvy = Math.sin(a); p.dashT = S >= 2 ? .34 : .24; p.inv = Math.max(p.inv, .35);
      p.lunge = { dmg: dm(2.6), hit: new Set(), w, reps: S === 5 ? 3 : S >= 3 ? 2 : 1, knives: S >= 4 ? (S === 5 ? 9 : 7) : 0, len: p.dashT };
      sfx(260, .2, 'sawtooth', .05, 400);
      break;
    case 'volley': {
      const n = S >= 2 ? 13 : 9, sp = S >= 2 ? .1 : .12, o = S >= 4 ? { bounce: S === 5 ? 1 : 2 } : {};
      const shoot = () => {
        if (S === 5) for (let i = 0; i < 28; i++) shootPlayer(p, w, p.aim + i * TAU / 28, dm(1.3), { pierce: 2, bounce: 1 });
        else for (let i = 0; i < n; i++) shootPlayer(p, w, p.aim + (i - (n - 1) / 2) * sp, dm(1.3), o);
        shake(4); sfx(600, .15, 'triangle', .05, -300);
      };
      shoot();
      if (S === 3) later(.2, shoot);
      break;
    }
    case 'nova': {
      const n = S >= 2 ? 20 : 14;
      const nova = (off) => { for (let i = 0; i < n; i++) shootPlayer(p, w, p.aim + off + i * TAU / n, dm(1.3)); shake(5); sfx(300, .3, 'sine', .05, 500); };
      if (S === 4) { for (let k = 0; k < 14; k++) later(k * .08, () => { for (let i = 0; i < 4; i++) shootPlayer(p, w, k * .35 + i * TAU / 4, dm(1.2)); if (k % 3 === 0) sfx(500 + k * 20, .05, 'sine', .03); }); }
      else nova(0);
      if (S === 3) later(.25, () => nova(TAU / n / 2));
      if (S === 5) for (let i = 0; i < 8; i++) shootPlayer(p, w, a + i * TAU / 8, dm(1.8), { fx: 'homing', r: 8, life: 2.6 });
      break;
    }
    default: {
      // arcos de un disparo: disparo potente → perforante → tridente → divisoria → andanada
      const boom = w.fx === 'explode' ? 100 : S === 5 ? 70 : 0;
      const shot = (an, k) => shootPlayer(p, w, an, dm(k), { r: S >= 2 ? 9 : 7, kind: 'power', pierce: 99, life: 1.5, color: '#ffffff', vx: Math.cos(an) * w.speed * (S >= 2 ? 1.5 : 1.3), vy: Math.sin(an) * w.speed * (S >= 2 ? 1.5 : 1.3), bounce: 0, boom, split: S >= 4 ? (S === 5 ? 6 : 8) : 0 });
      if (S === 5) for (let i = -2; i <= 2; i++) shot(a + i * .12, 2.6);
      else if (S >= 3) { shot(a, 3.2); shot(a - .15, 2); shot(a + .15, 2); }
      else shot(a, S === 2 ? 3.4 : 3);
      shake(4); sfx(400, .2, 'sawtooth', .04, 600);
    }
  }
}

export { critChance, dmgMul, maxEnergy, meleeHit, nearestEnemy, reflect, shootPlayer, updatePlayer };
