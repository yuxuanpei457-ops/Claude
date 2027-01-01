// 操作：触屏（摇杆、技能键拖动瞄准、取消区、小地图）和键鼠，两套同时可用。
(function (G) {
  const M = (G.M = G.M || {}), { $, $$, dist } = M; const A = M.audio;
  const hyp = M.hyp;

  class Input {
    constructor(app) { this.app = app; this.kb = false; this.joyId = null; this.aim = null; this.hold = null; this.mouse = { x: 0, y: 0 }; this.keys = new Set(); this.camDrag = null; const t = $('#touch'); t.addEventListener('pointerdown', (e) => this.down(e)); addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', (e) => this.up(e, true)); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.release()); addEventListener('wheel', (e) => { if (this.me && !app.ui.open) app.view.zoom = M.clamp(app.view.zoom + Math.sign(e.deltaY) * 0.05, 0.8, 1.2); }, { passive: true }); document.addEventListener('touchmove', (e) => { const b = e.target.closest && e.target.closest('.scroll'); if (!b || this.own(b)) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault()); this.scrollFix(); this.taps(); }
    get me() { return this.app.state === 'play' ? this.app.me : null; }
    get sim() { return this.app.sim; }
    // 这几处自己滚动：竖屏时舞台旋转了 90 度，浏览器的滚动方向不对；商店开着时另一根手指还推着摇杆，浏览器不肯滚
    own(b) { return this.app.rot || !!b.closest('.dock'); }
    scrollFix() { let s = null; document.addEventListener('pointerdown', (e) => { const b = !s && e.pointerType !== 'mouse' && e.target.closest('.scroll'); if (b && this.own(b)) s = { b, id: e.pointerId, y: this.app.stage(e).y, t: b.scrollTop }; }); addEventListener('pointermove', (e) => { if (!s || s.id !== e.pointerId) return; const p = this.app.stage(e).y, d = p - s.y, v = p - (s.l === undefined ? s.y : s.l); s.v = v * 0.7 + (s.v || 0) * 0.3; s.l = p; s.b.scrollTop = s.t - d; }); const end = (e) => { if (!s || s.id !== e.pointerId) return; let { b, v = 0 } = s; s = null; const run = () => { if (Math.abs(v) < 0.4 || s || !b.isConnected) return; b.scrollTop -= v; v *= 0.93; requestAnimationFrame(run); }; run(); }; addEventListener('pointerup', end); addEventListener('pointercancel', end); }
    // 触屏上的按钮：浏览器只给第一根手指补发点击，推着摇杆时别的手指点按钮会没有反应。这里自己认点按，哪根手指都算，再把浏览器补发的那一次挡掉
    taps() {
      const live = new Map(); let ghost = []; const stay = (e) => { const t = performance.now(); ghost = ghost.filter((g) => t - g.t < 900); ghost.push({ x: e.clientX, y: e.clientY, t }); };
      const drop = (e) => { const q = live.get(e.pointerId); if (!q) return null; live.delete(e.pointerId); q.b.classList.remove('tap'); stay(e); return q; };
      document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || !e.target.closest) return; const b = e.target.closest('button'); if (!b || b.disabled || b.classList.contains('ab')) return; const p = this.app.stage(e); b.classList.add('tap'); live.set(e.pointerId, { b, x: p.x, y: p.y, r: b.closest('.scroll') ? 9 : 30 }); }, true);
      addEventListener('pointermove', (e) => { const q = live.get(e.pointerId); if (!q) return; const p = this.app.stage(e); if (hyp(p.x - q.x, p.y - q.y) > q.r) drop(e); }, true); addEventListener('pointercancel', drop, true);
      addEventListener('pointerup', (e) => { const q = drop(e); if (!q) return; let b = q.b; if (!b.isConnected) { const o = document.elementFromPoint(e.clientX, e.clientY), n = o && o.closest('button'); const key = (k) => k.id + JSON.stringify(k.dataset) + k.getAttribute('aria-label'); if (!n || key(n) !== key(b)) return; b = n; } if (!b.disabled) b.click(); }, true);
      addEventListener('click', (e) => { if (!e.isTrusted) return; const t = performance.now(); if (ghost.some((g) => t - g.t < 900 && hyp(g.x - e.clientX, g.y - e.clientY) < 40)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    }
    release() { this.joyId = null; this.aim = null; this.hold = null; this.keys.clear(); if (this.app.me) { this.app.me.joy = null; this.app.me.holdAtk = false; } const j = $('#joy'); if (j) { j.classList.remove('on'); $('i', j).style.transform = ''; } for (const b of $$('.ab.down')) b.classList.remove('down'); const c = $('#cancel'); if (c) c.classList.add('hide'); this.app.view.free = null; this.camDrag = null; }

    bindHud() {
      this.release(); const skb = this.app.ui.skb; skb.forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.target.closest('.up')) { this.levelUp(i); return; } this.kb = e.pointerType === 'mouse'; this.startAim(i, e); }));
      const atk = (c, kind) => $(c).addEventListener('pointerdown', (e) => { e.preventDefault(); $(c).classList.add('down'); this.hold = { id: e.pointerId, kind, el: $(c), t: 0 }; this.attackBtn(kind, true); }); atk('.atk', 'auto'); atk('.amin', 'creep'); atk('.atow', 'tower');
      const mm = $('#mm'); mm.addEventListener('pointerdown', (e) => { e.preventDefault(); this.mmId = e.pointerId; this.mmMove(e); if (e.button === 2 && this.me) { const p = this.mmPos(e); this.sim.moveTo(this.me, p.x, p.z); this.mmId = null; this.app.view.free = null; } }); this.placeJoy();
    }
    placeJoy(x, y) { const j = $('#joy'); if (!j) return; const s = this.app.uiSize(); this.jc = x === undefined ? { x: this.app.safe.l + 112, y: s.h - 98 } : { x, y }; j.style.left = this.jc.x + 'px'; j.style.top = this.jc.y + 'px'; }
    mmPos(e) { const r = $('#mm'), p = this.app.stageUI(e); const x = (p.x - r.offsetLeft) / r.offsetWidth, y = (p.y - r.offsetTop) / r.offsetHeight; return { x: M.clamp(x, 0, 1) * M.map.W - M.map.HX, z: M.clamp(y, 0, 1) * M.map.H - M.map.HZ }; }
    mmMove(e) { this.app.view.free = this.mmPos(e); }

    down(e) {
      A.unlock(); if (!this.me) return; const p = this.app.stageUI(e), s = this.app.uiSize(); if (e.pointerType === 'mouse') { this.kb = true; const w = this.app.world(e); if (e.button === 2) { this.order(w); } else if (e.button === 0) { const t = this.unitAt(w, 1.2); if (t) this.sim.attack(this.me, t); else if (this.amove) { this.attackMove(w); this.amove = false; } } return; }
      this.kb = false; if (p.x < s.w * 0.46 && this.joyId === null) { this.joyId = e.pointerId; if (!this.app.save.joyFix) this.placeJoy(Math.max(this.app.safe.l + 60, p.x), Math.min(s.h - 56, p.y)); $('#joy').classList.add('on'); this.joy(p); return; } const w = this.app.world(e), t = this.unitAt(w, 1.4); if (t) { this.sim.attack(this.me, t); A.play('click'); } else if (this.camDrag === null) this.camDrag = { id: e.pointerId, p, c: { ...this.app.view.cp } };
    }
    move(e) {
      if (!this.me) return; if (e.pointerType === 'mouse') { this.mouse = this.app.world(e); this.mraw = this.app.stageUI(e); } if (e.pointerId === this.joyId) return this.joy(this.app.stageUI(e)); if (this.aim && this.aim.id === e.pointerId) return this.moveAim(e); if (e.pointerId === this.mmId) return this.mmMove(e); const c = this.camDrag; if (c && c.id === e.pointerId) { const p = this.app.stageUI(e); if (hyp(p.x - c.p.x, p.y - c.p.y) > 12) this.app.view.free = { x: M.clamp(c.c.x + (c.p.x - p.x) * 0.075, -84, 84), z: M.clamp(c.c.z + (c.p.y - p.y) * 0.085, -46, 46) }; }
    }
    up(e, cancel) {
      if (e.pointerId === this.joyId) { this.joyId = null; const j = $('#joy'); if (j) { j.classList.remove('on'); $('i', j).style.transform = ''; } if (this.me) this.me.joy = null; if (!this.app.save.joyFix) this.placeJoy(); } if (this.aim && this.aim.id === e.pointerId) this.endAim(cancel); if (this.hold && this.hold.id === e.pointerId) { this.hold.el.classList.remove('down'); this.hold = null; if (this.me) this.me.holdAtk = false; } if (e.pointerId === this.mmId) { this.mmId = null; this.app.view.free = null; } if (this.camDrag && this.camDrag.id === e.pointerId) { this.camDrag = null; this.app.view.free = null; }
    }
    joy(p) {
      let dx = p.x - this.jc.x, dy = p.y - this.jc.y, l = hyp(dx, dy); if (l > 68 && !this.app.save.joyFix) { const f = 1 - 68 / l; this.placeJoy(this.jc.x + dx * f, this.jc.y + dy * f); dx *= 1 - f; dy *= 1 - f; l = 68; } // 手指拖远了，底盘跟过来，回头时不用拖一大段
      const k = Math.min(l, 46) / (l || 1); $('#joy i').style.transform = `translate(${dx * k}px,${dy * k}px)`; const me = this.me; if (l < 9) { me.joy = null; return; } me.joy = { x: dx / l, z: dy / l }; this.letGo(me);
    }

    // —— 目标选择 ——
    score(t, me) { return this.app.save.prio === 'low' ? t.hp / t.S.hp * 10 + dist(t, me) * 0.05 : dist(t, me) + t.hp / t.S.hp * 0.5; }
    pick(R, kinds) { const me = this.me, L = this.sim.foes(me.team, me.x, me.z, R, { vis: true, tower: true }); for (const k of kinds) { const c = L.filter(k); if (c.length) return c.sort((a, b) => this.score(a, me) - this.score(b, me))[0]; } return null; }
    // 推着摇杆走就放掉目标；刚按过普攻的那一小会儿留着，等攻击间隔一到就打出去，不会白按
    letGo(me) { if (!me.holdAtk && !(me.tapT > this.sim.time)) me.target = null; }
    attackBtn(kind, first) {
      const me = this.me, sim = this.sim; if (!me || !me.alive) return; me.holdAtk = true; if (first) { me.tapT = sim.time + 0.45; this.app.view.tapReach(); } this.aimAt(kind, first, me, sim);
      // 附近没人，或者推着摇杆还够不着：照样挥一下，按下去就有反应
      const t = me.target; if (!(t && t.alive && (!me.joy || dist(t, me) <= sim.atkRange(me) + t.r))) this.app.view.whiff(me);
    }
    aimAt(kind, first, me, sim) {
      const R = sim.atkRange(me), cur = me.target; const hero = (u) => u.kind === 'hero', creep = (u) => u.kind === 'minion' || u.kind === 'monster', tow = (u) => u.kind === 'tower' || u.kind === 'core'; if (kind === 'auto') { if (cur && cur.alive && !first && dist(cur, me) < R + cur.r + 2.5) return; if (cur && first && hero(cur) && cur.alive && dist(cur, me) < R + 2) return; const t = this.pick(R + 0.4, [hero, creep, tow]) || this.pick(R + 3, [hero, creep, tow]); if (t) sim.attack(me, t); } else if (kind === 'creep') { const L = sim.foes(me.team, me.x, me.z, R + 2.5, { vis: true, creep: true }).sort((a, b) => (dist(a, me) > R + a.r ? 1e5 : 0) + a.hp - ((dist(b, me) > R + b.r ? 1e5 : 0) + b.hp)); if (L[0] && (first || !cur || !cur.alive || !creep(cur))) sim.attack(me, L[0]); } else { const t = this.pick(R + 5, [tow]) || this.pick(R + 3, [(u) => u.epic, (u) => u.kind === 'monster']); if (t && cur !== t) sim.attack(me, t); }
    }

    // —— 施法 ——
    levelUp(i) { if (this.sim.levelUp(this.me, i)) A.play('level'); }
    startAim(i, e) { const me = this.me; if (!me || !me.alive) return; if (this.aim) this.endAim(true); if (i < 3 && me.sk[i] === 0) { if (this.sim.canLevel(me, i)) this.levelUp(i); else this.app.ui.toast(i === 2 ? '4 级可学习终极技能' : '还没有学习这个技能'); return; } const b = this.app.ui.skb[i]; b.classList.add('down'); const p = e ? this.app.stageUI(e) : null; this.aim = { i, id: e ? e.pointerId : 'key', p0: p, drag: false, dx: 0, dz: 0, k: 1, cancel: false, t: performance.now(), el: b }; }
    moveAim(e) { const a = this.aim, p = this.app.stageUI(e), dx = p.x - a.p0.x, dy = p.y - a.p0.y, l = hyp(dx, dy); if (l > 13) a.drag = true; if (a.drag) { $('#cancel').classList.remove('hide'); const S = this.app.save.sens; a.dx = dx / (l || 1); a.dz = dy / (l || 1); a.k = Math.min(1, l / S); const c = $('#cancel'), s = this.app.uiSize(), cx = c.offsetLeft + c.offsetWidth / 2, cy = c.offsetTop + c.offsetHeight / 2; a.cancel = hyp(p.x - cx, p.y - cy) < 50; c.classList.toggle('hot', a.cancel); if (this.info) { this.info = false; this.app.ui.skillInfo(null); } } }
    skOf(i) { return i < 3 ? this.sim.skillOf(this.me, i) : { ...M.SPELL[i === 4 ? 'blink' : this.me.spell] }; }
    // 自动瞄准：优先当前目标，其次范围内英雄，再次野怪小兵；位移技能优先跟随摇杆方向
    auto(i) {
      const me = this.me, sk = this.skOf(i), R = Math.min(sk.range || sk.radius || 4, 14), ai = sk.ai || {}; const f = { x: Math.sin(me.face), z: Math.cos(me.face) }; const dir = me.joy ? { x: me.joy.x, z: me.joy.z } : f; if (i === 4) return { x: me.x + dir.x * R, z: me.z + dir.z * R }; const t = me.target && me.target.alive && me.target.S.ms !== undefined && me.target.kind !== 'tower' && me.target.kind !== 'core' && dist(me.target, me) < R + 1.5 ? me.target : this.pick(R + 0.5, [(u) => u.kind === 'hero', (u) => u.kind === 'monster', (u) => u.kind === 'minion']); if (ai.esc || ((ai.dash || ai.use === 'kite') && me.joy && !ai.cc)) return { x: me.x + dir.x * R, z: me.z + dir.z * R }; if (t) { const lag = (sk.cast || 0.1) + (sk.aim === 'dir' ? dist(t, me) / 18 : 0.35); const vx = (t.x - t.px) * 30, vz = (t.z - t.pz) * 30; return { x: t.x + vx * lag * 0.7, z: t.z + vz * lag * 0.7, u: t }; } return { x: me.x + f.x * R * 0.8, z: me.z + f.z * R * 0.8 };
    }
    aimPoint() { const a = this.aim, me = this.me, sk = this.skOf(a.i), R = Math.min(sk.range || 4, 14); if (a.id === 'key') { let dx = this.mouse.x - me.x, dz = this.mouse.z - me.z; const l = hyp(dx, dz) || 1, r = Math.min(l, sk.aim === 'point' || a.i === 4 ? R : Math.max(l, 1)); return { x: me.x + dx / l * r, z: me.z + dz / l * r }; } if (a.drag) { const r = sk.aim === 'point' || a.i === 4 ? R * a.k : R; return { x: me.x + a.dx * r, z: me.z + a.dz * r }; } return this.auto(a.i); }
    endAim(cancel) {
      const a = this.aim; this.aim = null; if (!a) return; a.el.classList.remove('down'); const c = $('#cancel'); if (c) { c.classList.add('hide'); c.classList.remove('hot'); } if (this.info) { this.info = false; this.app.ui.skillInfo(null); if (!a.drag) return; } if (cancel || a.cancel || !this.me) return; this.aim = a; const p = this.aimPoint(); this.aim = null; this.fire(a.i, p);
    }
    fire(i, p) {
      const me = this.me, sim = this.sim; if (!me || !me.alive) return; if (i < 3) { const why = me.sk[i] === 0 ? '还没有学习这个技能' : me.cd[i] > 0 && !(me.st.alt && me.st.alt[i]) ? '技能冷却中' : me.mp < sim.mpOf(me, i) ? '法力不足' : sim.stunned(me) ? '被控制，无法施法' : sim.cc(me, 'silence') ? '被沉默' : ''; if (why) { if (me.cd[i] > 0.5 || why !== '技能冷却中') { this.app.ui.toast(why); A.play('deny'); } else me.buf = { i, aim: p, t: sim.time + 0.6 }; return; } const ok = sim.cast(me, i, p); if (ok) this.app.ui.casts++; } else { if (me.cd[i] > 0) { this.app.ui.toast('召唤技能冷却中'); return; } if (!sim.castSpell(me, i === 4 ? 'blink' : i, i === 4 ? p : null)) { const id = i === 4 ? 'blink' : me.spell; this.app.ui.toast(id === 'smite' ? '附近没有野怪或小兵' : id === 'reap' ? '附近没有敌方英雄' : '现在不能使用'); } }
    }
    recall() { const me = this.me; if (!me) return; if (me.recall) { this.sim.interrupt(me); return; } this.sim.startRecall(me); }

    // —— 键鼠 ——
    unitAt(w, pad) { let b = null, bd = 1e9; for (const u of this.sim.units) { if (!u.alive || u.team === this.me.team || !u.vis[this.me.team]) continue; const d = Math.min(hyp(u.x - w.x, u.z - w.z), hyp(u.x - w.x, u.z - 0.9 - w.z)) - u.r; if (d < pad * (u.kind === 'hero' ? 1 : 0.6) && d < bd) { bd = d; b = u; } } return b; }
    order(w) { const me = this.me, t = this.unitAt(w, 0.8); if (t) { this.sim.attack(me, t); this.app.view.fx.decal(1, t.x, t.z, t.r + 0.8, t.r + 0.8, 0, '#ff6a5a', 0.35, { add: 1 }); } else { this.sim.moveTo(me, w.x, w.z); this.app.view.fx.decal(1, me.goal.x, me.goal.z, 0.7, 0.7, 0, '#7dffa0', 0.4, { add: 1 }); } }
    attackMove(w) { const me = this.me; const t = this.pick(this.sim.atkRange(me) + 2, [(u) => u.kind === 'hero', () => true]); if (t) this.sim.attack(me, t); else this.sim.moveTo(me, w.x, w.z); }
    key(e, dn) {
      const k = e.key === ' ' ? 'space' : e.key.toLowerCase(); if (e.target && /input|textarea/i.test(e.target.tagName)) return; const me = this.me; if (!me) return; A.unlock(); if (['tab', 'space', 'control'].includes(k) || (e.ctrlKey && 'qwerdf'.includes(k))) e.preventDefault(); if (dn && e.repeat) return; if (dn) this.keys.add(k); else this.keys.delete(k); if (dn) this.kb = true; const W = this.app.save.wasd; const map = W ? { q: 0, e: 1, r: 2, c: 3, f: 4, 1: 0, 2: 1, 3: 2 } : { q: 0, w: 1, e: 2, r: 2, d: 3, f: 4 };
      if (k === 'escape' && dn) { if (this.aim) this.endAim(true); else if ($('.modal')) { for (const id of ['shop', 'score', 'set', 'help']) this.app.ui.close(id); } else this.app.ui.settings(true); return; } if (k === 'tab') { if (dn ? !$('#score') : $('#score')) this.app.ui.score(); return; } if (k === 'p' && dn) return this.app.ui.shop(); if (this.app.ui.open) return;
      if (W && 'wasd'.includes(k)) { this.wasd(); return; } if (k in map) { const i = map[k]; if (dn) { if (e.ctrlKey && i < 3) { this.levelUp(i); return; } this.startAim(i); } else if (this.aim && this.aim.id === 'key' && this.aim.i === i) this.endAim(); return; }
      if (k === 'a' || (W && k === 'space')) { if (dn) { this.hold = { id: 'k', kind: 'auto', el: $('.atk'), t: 0 }; this.attackBtn('auto', true); } else if (this.hold && this.hold.id === 'k') { this.hold = null; me.holdAtk = false; } return; } if (k === 'space') { this.app.view.free = null; return; } if (!dn) return; if (k === 's' && !W) this.sim.stop(me); if (k === 'b') this.recall(); if (k === 'g') this.sim.startRegen(me);
    }
    wasd() { const K = this.keys, x = (K.has('d') ? 1 : 0) - (K.has('a') ? 1 : 0), z = (K.has('s') ? 1 : 0) - (K.has('w') ? 1 : 0), me = this.me; if (!x && !z) me.joy = null; else { const l = hyp(x, z); me.joy = { x: x / l, z: z / l }; this.letGo(me); } }
    tick(dt) {
      const me = this.me; if (!me) return null; if (this.hold) { this.hold.t += dt; if (this.hold.t > 0.12) { this.hold.t = 0; this.attackBtn(this.hold.kind, false); } } const a = this.aim; if (!a) return null; if (!me.alive) { this.endAim(true); return null; } if (a.id !== 'key' && !a.drag && !this.info && performance.now() - a.t > 480) { this.info = true; this.app.ui.skillInfo(a.i); } if (a.i === 3) return { sk: this.skOf(3), R: this.skOf(3).range || 7, x: me.x, z: me.z, dx: 0, dz: 1 }; const p = this.aimPoint(), dx = p.x - me.x, dz = p.z - me.z, l = hyp(dx, dz) || 1; const sk = this.skOf(a.i), R = sk.range || 0, k = sk.aim === 'point' && l > R ? R / l : 1; return { sk: a.i === 4 ? { ...sk, aim: 'point', radius: 0.7 } : sk, x: me.x + dx * k, z: me.z + dz * k, dx: dx / l, dz: dz / l, cancel: a.cancel, drag: a.drag };
    }
  }
  M.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
