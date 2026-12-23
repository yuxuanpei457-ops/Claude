// 对局逻辑。不依赖浏览器，可以在 Node 里跑无画面对局。
// 固定步长 30Hz；所有画面和音效需要的信息通过 sim.events 发出去。
(function (G) {
  const M = (G.M = G.M || {});
  const hyp = M.hyp;
  const { map, CFG, clamp } = M;
  const TAU = Math.PI * 2;
  let UID = 1;

  function angLerp(a, b, k) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; }
  M.angLerp = angLerp;

  // 所有单位共用一套字段，先全部列出来：字段中途才加的话，引擎读写会慢好几倍
  class Unit {
    constructor() {
      this.uid = 0; this.kind = ''; this.id = undefined; this.type = undefined; this.team = 0; this.lane = undefined; this.name = ''; this.x = 0; this.z = 0; this.px = 0; this.pz = 0; this.r = 0.5; this.face = 0; this.alive = true; this.hp = 0; this.mp = 0; this.S = {}; this.base = undefined; this.shield = 0; this.buffs = [];
      this.vis = [true, true]; this.bush = 0; this.reveal = 0; this.hitT = 9; this.cmbT = 99; this.combatT = undefined; this.deadT = 0; this.moving = false; this.lastSrc = undefined; this.jump = 0; this.range = 0; this.target = null; this.atkCd = 0; this.wind = null; this.act = null; this.actT = 0; this.actD = 0; this.dash = null; this.casting = null; this.path = null; this.goal = undefined; this.repath = 0; this.joy = null;
      this.tier = undefined; this.gold = 0; this.ramp = 0; this.lockT = 0; this.aggroT = 0; this.pw = 0; this.xp = 0; this.wp = 0; this.emp = false; this.proj = undefined; this.acq = 0; this.tauntT = undefined; this.ret = false; this.lit = undefined; this.epic = undefined; this.big = undefined; this.camp = undefined; this.hx = 0; this.hz = 0; this.resetT = 0; this.n = 0; this.flee = undefined; this.fleeT = 0;
      this.D = undefined; this.player = false; this.bot = false; this.diff = 1; this.spot = undefined; this.handicap = undefined; this.lv = 0; this.tgold = 0; this.items = undefined; this.pas = undefined; this.sk = undefined; this.cd = undefined; this.cdm = undefined; this.pts = 0; this.spell = undefined; this.spell2 = undefined; this.k = 0; this.d = 0; this.a = 0; this.cs = 0; this.streak = 0; this.dstreak = 0; this.multi = 0; this.multiT = 0; this.best = 0; this.dHero = 0; this.dTaken = 0; this.dTower = 0; this.healed = 0; this.log = undefined; this.st = undefined;
      this.recall = 0; this.recallMax = 0; this.regenCd = 0; this.regenT = 0; this.idx = 0; this.build = undefined; this.jgs = 0; this.respawn = 0; this.respMax = 0; this.home = false; this.buf = null; this.ai = undefined; this.mg = null; this.mq = null; this.autoBuy = true; this.holdAtk = undefined; this.tapT = undefined; this.swing = 0; this.hitN = 0; this.hitHeroT = undefined; this.auraMs = undefined; this.chMove = undefined; this.rx = undefined; this.rz = undefined;
    }
  }

  class Sim {
    constructor(o) {
      this.opt = o; this.rand = M.rng(o.seed || 1); this.time = 0; this.dt = 1 / 30; this.frame = 0;
      this.units = []; this.heroes = []; this.towers = []; this.projs = []; this.zones = []; this.timers = []; this.events = []; this.reveals = []; this.warns = []; this.brain = [{}, {}];
      this.over = null; this.waveN = 0; this.nextWave = o.mode === 'practice' ? 5 : CFG.firstWave; this.firstBlood = false;
      this.team = [0, 1].map(() => ({ kills: 0, towers: 0, gold: 0, carp: 0, kilnT: 0, kiln: 0 }));
      this.goldLog = []; this.practice = o.mode === 'practice'; this.pace = o.pace || 1;
      for (const t of map.towers) this.spawnTower(t);
      for (const k of [0, 1]) this.spawnTower({ team: k, tier: 'core', lane: 1, x: map.core[k].x, z: map.core[k].z });
      this.camps = map.camps.map((c) => ({ ...c, next: CFG.campFirst, unit: null }));
      this.camps.push({ type: 'carp', ...map.pits.carp, next: CFG.carpFirst, unit: null, epic: 1 }, { type: 'kiln', ...map.pits.kiln, next: CFG.kilnFirst, unit: null, epic: 1 });
      map.drift.forEach((d) => this.camps.push({ type: 'drift', ...d, next: CFG.driftFirst, unit: null }));
      o.heroes.forEach((h, i) => this.spawnHero(h, i));
      this.vision();
    }

    // ———————————————— 生成 ————————————————
    unit(o) { const u = Object.assign(new Unit(), o); u.uid = UID++; u.px = u.x; u.pz = u.z; this.units.push(u); return u; }
    spawnTower(t) {
      const d = M.TOWER[t.tier]; const u = this.unit({ kind: t.tier === 'core' ? 'core' : 'tower', tier: t.tier, lane: t.lane, team: t.team, x: t.x, z: t.z, r: t.tier === 'core' ? 2.4 : 1.35, name: d.name, gold: d.gold, range: CFG.towerRange, face: t.team ? Math.PI : 0, ramp: 0 });
      u.S = { hp: d.hp, ad: d.ad, ap: 0, arm: d.arm, mr: d.mr, as: d.as, ms: 0 }; u.hp = d.hp; u.vis = [true, true]; this.towers.push(u); return u;
    }
    spawnHero(h, i) {
      const D = M.HEROES[h.id], f = map.fountain[h.team], n = i % 5;
      const u = this.unit({ kind: 'hero', id: h.id, D, team: h.team, lane: h.lane || D.lane, player: !!h.player, bot: !h.player, diff: h.diff === undefined ? 1 : h.diff, name: D.name, x: f.x + (h.team ? -1 : 1) * (1 + (n % 2) * 2), z: f.z + (n - 2) * 1.8, r: D.r || 0.5, range: D.range, face: h.team ? -Math.PI / 2 : Math.PI / 2 });
      Object.assign(u, { lv: 1, xp: 0, gold: CFG.startGold, tgold: CFG.startGold, items: [], pas: {}, sk: [0, 0, 0], cd: [0, 0, 0, 0, 0], cdm: [1, 1, 1, 1, 1], pts: 1, spell: h.spell || D.spell || 'blink', spell2: 'blink', k: 0, d: 0, a: 0, cs: 0, streak: 0, dstreak: 0, multi: 0, multiT: 0, best: 0, dHero: 0, dTaken: 0, dTower: 0, healed: 0, log: {}, st: {}, recall: 0, regenCd: 0, regenT: 0, idx: i, build: D.build.slice(), jgs: 0, respawn: 0, home: true, buf: null, ai: {}, autoBuy: h.autoBuy !== false });
      this.heroes.push(u); this.recalc(u); u.hp = u.S.hp; u.mp = u.S.mp; if (D.init) D.init(this, u); return u;
    }
    spawnMinion(team, lane, type) {
      const d = M.MINION[type], m = this.time / 60, g = 1 + d.grow * m; const pts = map.lanes[lane]; const p = team ? pts[pts.length - 1] : pts[0];
      const kb = this.team[team].kilnT > 0 ? 1.35 : 1;
      const u = this.unit({ kind: 'minion', type, team, lane, name: d.name, x: p[0] + (this.rand() - 0.5) * 1.2, z: p[1] + (this.rand() - 0.5) * 1.2, r: d.r, range: d.range, gold: Math.round(d.gold * (1 + m * 0.02)), xp: d.xp * (1 + m * 0.03), wp: 1, emp: kb > 1, proj: d.proj, face: team ? -Math.PI / 2 : Math.PI / 2, acq: this.rand() * 0.25 });
      u.S = { hp: d.hp * g * kb, ad: d.ad * g * kb, ap: 0, arm: d.arm, mr: d.mr, as: d.as, ms: d.ms * (kb > 1 ? 1.1 : 1) }; u.base = { ...u.S }; u.hp = u.S.hp; return u;
    }
    spawnMonster(c) {
      const d = M.MONSTER[c.type], m = this.time / 60, g = 1 + d.grow * m;
      const u = this.unit({ kind: 'monster', type: c.type, team: 2, epic: !!d.epic, big: !!d.big, name: d.name, x: c.x, z: c.z, r: d.r, range: d.range, gold: d.gold, xp: d.xp * (1 + m * 0.05), camp: c, hx: c.x, hz: c.z, face: d.epic ? (c.x < 0 ? Math.PI / 2 : -Math.PI / 2) : this.rand() * TAU, vis: [false, false] });
      u.S = { hp: d.hp * g, ad: d.ad * g, ap: 0, arm: d.arm, mr: d.mr, as: d.as, ms: d.ms }; u.base = { ...u.S }; u.hp = u.S.hp; c.unit = u; if (d.epic) this.ev('epicSpawn', { type: c.type }); return u;
    }

    ev(k, o) { this.events.push(Object.assign({ ev: k }, o)); }
    fx(name, o) { if (name === 'warn') this.warns.push({ x: o.x, z: o.z, r: o.r, team: o.team, t: this.time + o.t }); this.events.push(Object.assign({ ev: 'fx', name }, o)); }
    after(t, fn) { this.timers.push({ t: this.time + t, fn }); }

    // ———————————————— 属性 ————————————————
    recalc(u) {
      if (u.kind !== 'hero') {
        if (!u.base) return; const S = { ...u.base }; let as = 0; for (const b of u.buffs) if (b.s) { if (b.s.as) as += b.s.as * (b.stacks || 1); if (b.s.arm) S.arm += b.s.arm; } S.as = Math.max(0.2, S.as * (1 + as)); u.S = S; return;
      }
      const B = u.D.base, g = u.D.grow, L = u.lv - 1, S = { hp: B.hp + g.hp * L, mp: B.mp + (g.mp || 0) * L, ad: B.ad + g.ad * L, ap: 0, arm: B.arm + g.arm * L, mr: B.mr + g.mr * L, as: 0, crit: 0, critd: 0, ls: 0, sv: 0, cdr: 0, ms: 0, ap2: 0, app: 0, mp2: 0, mpp: 0, hpr: B.hpr || 45, mpr: B.mpr || 14, ten: 0, dr: 0, amp: 0 };
      S.hpr += L * 4; S.mpr += L * 1.2; const bad = S.ad; let boots = 0; u.pas = {};
      const plus = (s, n) => { for (const k in s) { if (k === 'app' || k === 'mpp') S[k] = 1 - (1 - S[k]) * (1 - s[k]); else S[k] = (S[k] || 0) + s[k] * n; } };
      for (const id of u.items) { const it = M.ITEM[id]; let s = it.s; if (it.cat === 'mov') { if (s.ms <= boots) { s = { ...s, ms: 0 }; } else { S.ms -= boots; boots = s.ms; } } plus(s, 1); if (it.p) u.pas[it.p] = id; }
      for (const b of u.buffs) if (b.s) plus(b.s, b.stacks || 1);
      S.ad += u.jgs * 2; const T = this.team[u.team]; if (T.carp) S.amp += Math.min(4, T.carp) * 0.04;
      if (u.pas.apmul) S.ap *= 1.28; if (S.adm) S.ad *= 1 + S.adm;
      S.bad = S.ad - bad; S.cdr = Math.min(0.4, S.cdr); S.crit = Math.min(1, S.crit); S.ten = Math.min(0.6, S.ten);
      S.as = Math.min(2.6, B.as * CFG.asK * (1 + (g.as || 0.02) * L + S.as)); S.ms = B.ms * (1 + S.ms);
      const oh = u.S.hp, om = u.S.mp; u.S = S; if (oh && S.hp !== oh) u.hp = Math.max(1, u.hp * (S.hp > oh ? 1 : S.hp / oh) + (S.hp > oh ? S.hp - oh : 0)); if (om && S.mp > om) u.mp += S.mp - om; u.hp = Math.min(u.hp, S.hp); u.mp = Math.min(u.mp || 0, S.mp);
    }
    speed(u) {
      let slow = 0, up = 1; for (const b of u.buffs) { if (b.slow > slow) slow = b.slow; if (b.haste) up += b.haste; }
      if (u.kind === 'hero') { if (u.auraMs > this.time) up += 0.06; if (this.time - (u.combatT === undefined ? -99 : u.combatT) > 5) up += 0.06; }
      return u.S.ms * up * (1 - Math.min(0.8, slow));
    }

    // ———————————————— 状态 ————————————————
    has(u, k) { for (const b of u.buffs) if (b.k === k) return b; return null; }
    cc(u, c) { for (const b of u.buffs) if (b.cc === c) return true; return false; }
    stunned(u) { for (const b of u.buffs) if (b.cc === 'stun' || b.cc === 'air' || b.cc === 'charm') return true; return false; }
    untar(u) { for (const b of u.buffs) if (b.untar) return true; return false; }
    stealth(u) { for (const b of u.buffs) if (b.stealth) return true; return false; }
    buff(u, b) {
      if (!u.alive) return null; if (b.cc || b.slow) {
        if (u.kind === 'tower' || u.kind === 'core') return null; if (u.epic && b.cc) return null;
        for (const q of u.buffs) if (q.immune) return null;
        if (b.cc) { b.t *= b.cc === 'air' ? 1 : 1 - (u.S.ten || 0); b.k = b.k || b.cc; if (b.cc !== 'root' && b.cc !== 'silence') this.interrupt(u, true); if (b.cc === 'root' && u.dash && !u.dash.forced) u.dash = null; if (u.kind === 'hero') this.ev('cc', { u, cc: b.cc }); if (b.src && b.src.kind === 'hero') this.assist(u, b.src); }
      }
      const o = this.has(u, b.k); if (o) { o.t = Math.max(o.t, b.t); o.dur = Math.max(o.t, 0.01); if (b.max) o.stacks = Math.min(b.max, (o.stacks || 1) + 1); if (b.shield) o.shield = b.addShield ? o.shield + b.shield : Math.max(o.shield, b.shield); if (b.slow) o.slow = Math.max(o.slow, b.slow); o.src = b.src || o.src; if (b.s) this.recalc(u); this.sumShield(u); return o; }
      const n = Object.assign({ stacks: 1, el: 0 }, b); n.dur = n.t; u.buffs.push(n); if (n.s) this.recalc(u); if (n.shield) this.sumShield(u); return n;
    }
    unbuff(u, k) { const i = u.buffs.findIndex((b) => b.k === k); if (i < 0) return false; const b = u.buffs[i]; u.buffs.splice(i, 1); if (b.s) this.recalc(u); if (b.shield) this.sumShield(u); if (b.onEnd) b.onEnd(this, u, true); return true; }
    sumShield(u) { let s = 0; for (const b of u.buffs) if (b.shield) s += b.shield; u.shield = s; }
    interrupt(u, hard) { u.wind = null; if (hard) { if (u.casting && !u.casting.sk.firm) { u.casting = null; u.act = null; } if (u.dash && !u.dash.forced) u.dash = null; } if (u.recall) { u.recall = 0; this.ev('recallStop', { u }); } }
    tickBuffs(u, dt) {
      let re = false, sh = false;
      for (let i = u.buffs.length - 1; i >= 0; i--) {
        const b = u.buffs[i]; if (!b) continue; b.t -= dt; if (b.every) { b.el += dt; while (b.el >= b.every && u.alive) { b.el -= b.every; b.tick(this, u, b); } }
        if (!u.alive) return; if (b.t <= 0) { const j = u.buffs.indexOf(b); if (j < 0) continue; u.buffs.splice(j, 1); if (b.s) re = true; if (b.shield) sh = true; if (b.onEnd) b.onEnd(this, u, false); }
      }
      if (re) this.recalc(u); if (sh) this.sumShield(u);
    }

    // ———————————————— 查询 ————————————————
    foes(team, x, z, r, o) {
      const out = []; o = o || {};
      for (const u of this.units) {
        if (!u.alive || u.team === team) continue; if ((u.kind === 'tower' || u.kind === 'core') && !o.tower) continue; if (o.hero && u.kind !== 'hero') continue; if (o.creep && u.kind === 'hero') continue; if (o.nomon && u.kind === 'monster') continue;
        const dx = u.x - x, dz = u.z - z, R = r + u.r; if (dx * dx + dz * dz > R * R) continue; if (this.untar(u)) continue; if (o.vis && !u.vis[team]) continue; out.push(u);
      }
      return out;
    }
    allies(team, x, z, r, hero) { return this.units.filter((u) => u.alive && u.team === team && (!hero || u.kind === 'hero') && u.kind !== 'tower' && u.kind !== 'core' && hyp(u.x - x, u.z - z) <= r + u.r); }
    cone(u, dx, dz, r, half, o) { const c = Math.cos(half); return this.foes(u.team, u.x, u.z, r, o).filter((t) => { const x = t.x - u.x, z = t.z - u.z, l = hyp(x, z) || 1; return l < 0.9 || (x * dx + z * dz) / l >= c - t.r / l * 0.5; }); }
    lineFoes(team, x0, z0, x1, z1, w, o) { const l = hyp(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / l, dz = (z1 - z0) / l; return this.foes(team, (x0 + x1) / 2, (z0 + z1) / 2, l / 2 + w, o).filter((t) => { const a = (t.x - x0) * dx + (t.z - z0) * dz; return a > -t.r && a < l + t.r && Math.abs((t.x - x0) * dz - (t.z - z0) * dx) < w + t.r; }); }

    // ———————————————— 伤害 ————————————————
    assist(t, src) { if (t.kind === 'hero' && src && src.kind === 'hero' && src.team !== t.team) t.log[src.idx] = this.time; }
    // type: 'p' 物理 'm' 法术 't' 真实；o.basic 普攻 o.skill 技能 o.dot 持续
    hurt(src, t, amt, type, o) {
      if (!t.alive || amt <= 0 || this.over) return 0; o = o || {}; for (const b of t.buffs) if (b.invul) return 0; if (this.untar(t) && !o.dot) return 0;
      const s = src && src.S, hero = src && src.kind === 'hero';
      if (type !== 't') {
        let df = type === 'p' ? t.S.arm : t.S.mr; if (s && df > 0) { df = type === 'p' ? df * (1 - (s.app || 0)) - (s.ap2 || 0) : df * (1 - (s.mpp || 0)) - (s.mp2 || 0); df = Math.max(0, df); }
        amt *= 600 / (600 + Math.max(-150, df));
      }
      if (hero) {
        amt *= 1 + (s.amp || 0); if (src.handicap) amt *= src.handicap; if (src.pas.giant && t.hp / t.S.hp > src.hp / s.hp) amt *= 1.12;
        if (t.kind === 'monster') { amt *= src.pas.jg2 ? 1.45 : src.pas.jg1 ? 1.3 : 1; if (src.spell === 'smite') amt *= 1.25; }
        if (t.kind === 'tower' || t.kind === 'core') { const cover = this.units.some((q) => q.alive && q.kind === 'minion' && q.team === src.team && M.dist(q, t) < 9.5); amt *= 0.72; if (!cover) amt *= 0.35; if (this.time < 240) amt *= 0.75; else if (this.time > 660 && t.tier !== 3) amt *= 1 + Math.min(0.5, (this.time - 660) / 900); } // 开局塔更硬；打得越久塔越撑不住，后期一波团就能分胜负
      } else if (src && src.kind === 'minion') { if (t.kind === 'hero') amt *= 0.55; else if (t.kind === 'tower' || t.kind === 'core') amt *= src.type === 'siege' ? 1.1 : src.type === 'super' ? 1 : 0.55; }
      else if (src && src.kind === 'tower' && t.kind === 'minion') amt = Math.max(amt, t.S.hp * (t.type === 'melee' ? 0.46 : t.type === 'range' ? 0.72 : t.type === 'siege' ? 0.2 : 0.1));
      if (t.kind === 'hero') {
        amt *= 1 - Math.min(0.7, t.S.dr || 0); if (t.auraMs > this.time) amt *= 0.96; if (o.basic && t.pas.bootA) amt *= 0.88;
        if (t.D.onDamaged) amt = t.D.onDamaged(this, t, src, amt, o, type) ?? amt;
        if (o.skill && t.pas.mshield && this.time > (t.st.ms || 0)) { t.st.ms = this.time + 14; this.buff(t, { k: 'mshield', t: 4, shield: 300 + t.S.hp * 0.05 }); }
        if (hero || (src && src.kind === 'tower')) { t.combatT = this.time; if (t.recall) { t.recall = 0; this.ev('recallStop', { u: t }); } } else if (src && t.recall && !o.dot) { t.recall = 0; this.ev('recallStop', { u: t }); }
        this.assist(t, src);
      }
      let left = amt; if (t.shield > 0) { for (const b of t.buffs) if (b.shield > 0 && left > 0) { const q = Math.min(b.shield, left); b.shield -= q; left -= q; } this.sumShield(t); }
      const real = Math.min(t.hp, left); t.hp -= left; t.hitT = 0; t.cmbT = 0; t.lastSrc = src;
      if (hero) { src.combatT = t.kind === 'hero' ? this.time : src.combatT; if (t.kind === 'hero') { src.dHero += amt; this.towerAggro(src, t); src.hitHeroT = this.time; } if (t.kind === 'tower' || t.kind === 'core') src.dTower += real; }
      if (t.kind === 'hero') t.dTaken += amt;
      if (hero && !o.noheal) { const ls = o.basic ? s.ls : o.skill ? (type === 'p' ? s.ls * 0.4 : 0) + (s.sv || 0) * (t.kind === 'hero' ? 1 : 0.4) : 0; if (ls > 0) this.heal(src, amt * ls, src, true); }
      if (t.kind === 'monster' && src && src.kind === 'hero') { if (!t.target || t.target.team === src.team) t.target = t.target && t.target.alive && this.rand() < 0.8 ? t.target : src; t.resetT = 0; }
      this.ev('dmg', { u: t, src, amt, type, crit: o.crit, dot: o.dot, basic: o.basic });
      if (hero && o.skill && !o.dot) this.skillProc(src, t, type);
      if (hero && this.has(src, 'cinnabar') && o.basic && t.kind !== 'tower' && t.kind !== 'core') { this.buff(t, { k: 'cinslow', t: 1.5, slow: src.range < 3 ? 0.3 : 0.14 }); this.dot(src, t, 'cinburn', 3, (30 + src.lv * 8) / 3, 't', 'fire'); }
      if (t.hp <= 0) this.kill(t, src, o); return amt;
    }
    dot(src, t, k, dur, per, type, vis) { this.buff(t, { k, t: dur + 0.05, every: 1, src, vis, tick: (S, u) => S.hurt(src, u, per, type, { dot: true }) }); }
    skillProc(src, t, type) {
      const p = src.pas; if (p.slowskill) this.buff(t, { k: 'islow', t: 1.5, slow: 0.25, src }); if (p.spellms) this.buff(src, { k: 'spellms', t: 2, haste: 0.12 });
      if (p.burn) this.dot(src, t, 'iburn', 3, (t.kind === 'hero' ? t.S.hp * 0.02 : Math.min(120, t.S.hp * 0.02)), 'm', 'fire');
      if (p.echo && t.kind === 'hero' && this.time > (src.st.echo || 0)) { src.st.echo = this.time + 5; this.fx('echo', { x: t.x, z: t.z, r: 2.6, team: src.team }); for (const q of this.foes(src.team, t.x, t.z, 2.6)) this.hurt(src, q, 160 + src.S.ap * 0.35, 'm', { proc: true }); }
      if (src.D.onSkillHit) src.D.onSkillHit(this, src, t);
    }
    heal(t, amt, src, quiet) { if (!t.alive || amt <= 0) return; if (this.has(t, 'grievous')) amt *= 0.6; const q = Math.min(amt, t.S.hp - t.hp); t.hp += q; if (src && src.kind === 'hero') src.healed += q; if (q > 15) this.ev('heal', { u: t, amt: q, quiet }); }
    towerAggro(src, victim) { for (const w of this.towers) if (w.alive && w.team === victim.team && M.dist(w, src) < w.range + src.r && M.dist(w, victim) < w.range + 4) { if (w.target !== src) { w.target = src; w.ramp = 0; } w.aggroT = this.time; } for (const m of this.units) if (m.kind === 'minion' && m.alive && m.team === victim.team && M.dist(m, src) < 6 && src.vis[m.team]) { m.target = src; m.tauntT = this.time + 2; } }

    kill(t, src, o) {
      if (!t.alive) return;
      if (t.kind === 'hero' && t.pas.revive && this.time > (t.st.rev || 0)) {
        t.st.rev = this.time + 150; t.hp = 1; t.buffs = t.buffs.filter((b) => b.perm); this.sumShield(t); this.recalc(t); this.interrupt(t, true); t.dash = null;
        this.buff(t, { k: 'reviving', t: 1.5, cc: null, untar: true, invul: true, lock: true, onEnd: (S, u) => { u.hp = u.S.hp * 0.45; S.fx('revive', { x: u.x, z: u.z }); } }); this.ev('revive', { u: t }); return;
      }
      t.hp = 0; t.alive = false; t.deadT = 0; t.wind = null; t.casting = null; t.dash = null; t.path = null; t.recall = 0; t.act = null; const old = t.buffs; t.buffs = []; t.shield = 0;
      const killer = src && src.kind === 'hero' ? src : null; this.ev('death', { u: t, src });
      if (t.kind === 'minion' || t.kind === 'monster') this.creepDeath(t, killer, src);
      else if (t.kind === 'hero') this.heroDeath(t, src, old);
      else this.towerDeath(t, src);
      if (killer && killer.D.onKill) killer.D.onKill(this, killer, t);
    }
    gain(h, g, x, show) { h.gold += g; h.tgold += g; this.team[h.team].gold += g; if (show) this.ev('gold', { u: h, amt: Math.round(g), x: x && x.x, z: x && x.z }); }
    giveXp(h, x) {
      if (h.lv >= CFG.maxLv) return; const avg = this.heroes.reduce((s, q) => s + q.lv, 0) / this.heroes.length; if (h.lv < avg - 1.2) x *= 1.3; h.xp += x;
      while (h.lv < CFG.maxLv && h.xp >= CFG.xpNeed[h.lv]) { h.xp -= CFG.xpNeed[h.lv]; h.lv++; h.pts++; this.recalc(h); this.ev('level', { u: h }); }
    }
    creepDeath(t, killer, src) {
      const team = killer ? killer.team : src ? src.team : 2; if (t.kind === 'minion' && t.camp) t.camp.unit = null;
      const near = this.heroes.filter((h) => h.alive && h.team !== t.team && (t.team !== 2 || h.team === team) && M.dist(h, t) < CFG.xpRange);
      if (near.length) { const f = [0, 1, 0.68, 0.5, 0.4, 0.33][near.length]; for (const h of near) { let x = t.xp * f; if (t.kind === 'monster' && (h.pas.jg1 || h.pas.jg2)) x *= h.pas.jg2 ? 1.3 : 1.2; if (t.kind === 'monster' && h.spell === 'smite') x *= 1.2; this.giveXp(h, x); } }
      if (t.kind === 'minion') {
        if (killer) { this.gain(killer, t.gold, t, true); killer.cs++; for (const h of near) if (h !== killer && h.team === killer.team) this.gain(h, t.gold * 0.25); }
        else if (near.length) for (const h of near) this.gain(h, t.gold * 0.45 / near.length);
        return;
      }
      const c = t.camp, D = M.MONSTER[t.type]; c.unit = null; c.next = this.time + (t.type === 'carp' ? CFG.carpEvery : t.type === 'kiln' ? CFG.kilnEvery : t.type === 'drift' ? CFG.driftEvery : D.buff ? CFG.buffEvery : CFG.campEvery);
      if (!killer) return; killer.cs++; this.gain(killer, t.gold * (killer.spell === 'smite' ? 1.35 : 1), t, true); if (killer.pas.jg2) { killer.jgs = Math.min(35, killer.jgs + 1); this.recalc(killer); }
      if (D.buff) this.giveBuff(killer, D.buff);
      if (t.type === 'drift') { this.reveals.push({ team: killer.team, x: t.x, z: t.z, r: 13, t: this.time + 45 }); this.buff(killer, { k: 'driftms', t: 6, haste: 0.25 }); this.fx('drift', { x: t.x, z: t.z, team: killer.team }); }
      if (t.epic) {
        const T = this.team[killer.team]; for (const h of this.heroes) if (h.team === killer.team) { this.gain(h, t.gold, h, true); if (h !== killer) this.giveXp(h, t.xp * 0.4); }
        if (t.type === 'carp') { T.carp++; for (const h of this.heroes) if (h.team === killer.team) { this.recalc(h); if (h.alive) this.buff(h, { k: 'carpsh', t: 40, shield: 250 + this.time * 0.5 }); } }
        else { T.kiln++; T.kilnT = 90; for (const h of this.heroes) if (h.team === killer.team && h.alive) this.buff(h, { k: 'kiln', t: 90, vis: 'kiln', s: { ad: 50, ap: 90 }, every: 1, tick: (S, u) => { if (S.time - (u.combatT || -9) > 4) S.heal(u, u.S.hp * 0.02, null, true); } }); }
        this.ev('epicKill', { type: t.type, team: killer.team, u: killer });
      }
    }
    giveBuff(h, k) {
      if (k === 'indigo') this.buff(h, { k, t: 70, vis: k, s: { cdr: 0.15 }, every: 1, tick: (S, u) => { u.mp = Math.min(u.S.mp, u.mp + u.S.mp * 0.02 + 5); } }); else this.buff(h, { k, t: 70, vis: k, s: { ad: 12 } });
      this.ev('buff', { u: h, k });
    }
    heroDeath(t, src, old) {
      let k = src && src.kind === 'hero' ? src : null; if (!k) { let bt = -1; for (const i in t.log) if (this.time - t.log[i] < 10 && t.log[i] > bt) { bt = t.log[i]; k = this.heroes[i]; } }
      t.d++; t.dstreak++; const min = this.time / 60; t.respawn = this.practice ? 3 : Math.min(56, 5 + t.lv * 1.5 + min * 0.9 + Math.max(0, min - 13) * 2); t.respMax = t.respawn;
      const helpers = []; for (const i in t.log) { const h = this.heroes[i]; if (h !== k && h.team !== t.team && this.time - t.log[i] < 10) helpers.push(h); } t.log = {};
      if (k) {
        let g = t.streak >= 3 ? 220 + Math.min(300, t.streak * 40) : Math.max(90, 220 - Math.max(0, t.dstreak - 2) * 35); const fb = !this.firstBlood; if (fb) { this.firstBlood = true; g += 80; }
        this.gain(k, g, t, true); k.k++; k.streak++; k.dstreak = 0; this.team[k.team].kills++; const lvx = 110 + t.lv * 42 * clamp(1 + (t.lv - k.lv) * 0.15, 0.4, 1.7); this.giveXp(k, helpers.length ? lvx * 0.65 : lvx);
        k.multi = this.time < k.multiT ? k.multi + 1 : 1; k.multiT = this.time + 10; k.best = Math.max(k.best, k.multi);
        for (const h of helpers) { h.a++; this.gain(h, Math.max(40, g * 0.55 / helpers.length), h, true); this.giveXp(h, lvx * 0.5 / Math.max(1, helpers.length * 0.7)); }
        for (const b of old) if (b.k === 'indigo' || b.k === 'cinnabar') this.giveBuff(k, b.k);
        const ace = !this.heroes.some((h) => h.team === t.team && h.alive); this.ev('kill', { u: t, k, helpers, fb, multi: k.multi, streak: k.streak, ended: t.streak, ace });
      } else { this.team[1 - t.team].kills++; this.ev('kill', { u: t, k: null, by: src, helpers: [], multi: 0, streak: 0, ended: 0 }); }
      t.streak = 0;
    }
    towerDeath(t, src) {
      if (t.kind === 'core') { this.over = { win: 1 - t.team, t: this.time }; this.ev('over', this.over); return; }
      const team = 1 - t.team; this.team[team].towers++; for (const h of this.heroes) if (h.team === team) { this.gain(h, t.gold * (h.alive && M.dist(h, t) < 14 ? 1.3 : 0.7), h, h.player); this.giveXp(h, 90); } this.ev('towerDown', { u: t, team, k: src && src.kind === 'hero' ? src : null });
    }

    // ———————————————— 弹道与区域 ————————————————
    shoot(u, o) { const l = hyp(o.dx, o.dz) || 1; const p = Object.assign({ id: UID++, src: u, team: u.team, x: u.x, z: u.z, speed: 14, range: 8, w: 0.5, dist: 0, hit: new Set(), vis: 'orb', y: 1 }, o); p.dx /= l; p.dz /= l; p.sx = p.x; p.sz = p.z; p.px = p.x; p.pz = p.z; this.projs.push(p); this.ev('proj', { p }); return p; }
    home(u, t, o) { const p = Object.assign({ id: UID++, src: u, team: u.team, x: u.x, z: u.z, tgt: t, speed: 14, vis: 'bolt', homing: true, y: 1 }, o); const l = hyp(t.x - p.x, t.z - p.z) || 1; p.dx = (t.x - p.x) / l; p.dz = (t.z - p.z) / l; p.px = p.x; p.pz = p.z; this.projs.push(p); this.ev('proj', { p }); return p; }
    zone(u, o) { const z = Object.assign({ id: UID++, src: u, team: u.team, x: u.x, z: u.z, r: 3, t: 3, every: 0.5, el: 0, age: 0 }, o); z.dur = z.t; if (z.first) z.el = z.every; this.zones.push(z); this.ev('zone', { z }); return z; }
    dash(u, o) { const l = hyp(o.dx, o.dz) || 1; u.dash = Object.assign({ speed: 18, dist: 4, hit: new Set(), w: 0.9 }, o, { dx: o.dx / l, dz: o.dz / l }); u.dash.left = u.dash.dist; u.path = null; u.wind = null; if (!o.forced && !o.keepFace) u.face = Math.atan2(u.dash.dx, u.dash.dz); if (o.wall) { // 穿墙位移：落点在墙里时缩短或延长到可站立处
        const d = u.dash; let L = d.dist; const ok = (q) => map.at(u.x + d.dx * q, u.z + d.dz * q) > u.r * 0.8; if (!ok(L)) { let f = 0; for (let e = 0.3; e < 3.5; e += 0.3) { if (e < 1.4 && ok(L + e)) { f = L + e; break; } if (L - e > 0 && ok(L - e)) { f = L - e; break; } } L = f || 0.2; } d.left = L; } return u.dash; }
    knock(t, src, dx, dz, dist, time, cc) { if (t.epic || t.kind === 'tower' || t.kind === 'core') return; if (!this.buff(t, { cc: cc || 'air', t: time, src })) return; if (dist > 0.05) this.dash(t, { dx, dz, dist, speed: dist / time, forced: true }); }
    blink(u, x, z) { const p = map.resolve({ x, z }, u.r); this.fx('blink', { x: u.x, z: u.z, x2: p.x, z2: p.z, team: u.team }); u.x = u.px = p.x; u.z = u.pz = p.z; u.path = null; u.wind = null; u.jump = (u.jump || 0) + 1; }

    // ———————————————— 指令 ————————————————
    canAct(u) { return u.alive && !this.stunned(u) && !this.has(u, 'reviving'); }
    skillOf(u, i) { const a = u.st.alt && u.st.alt[i]; return a || u.D.skills[i]; }
    cdOf(u, i) { const s = u.D.skills[i], lv = Math.max(1, u.sk[i]); return (s.cd[0] + (s.cd[1] - s.cd[0]) * (lv - 1) / (s.max - 1)) * (1 - u.S.cdr); }
    mpOf(u, i) { const s = u.D.skills[i]; if (u.st.alt && u.st.alt[i]) return 0; const lv = Math.max(1, u.sk[i]); return s.mp[0] + (s.mp[1] - s.mp[0]) * (lv - 1) / (s.max - 1); }
    ready(u, i) { return u.sk[i] > 0 && ((u.st.alt && u.st.alt[i]) || u.cd[i] <= 0) && u.mp >= this.mpOf(u, i) && this.canAct(u) && !this.cc(u, 'silence'); }
    levelUp(u, i) { if (u.pts <= 0 || !this.canLevel(u, i)) return false; u.sk[i]++; u.pts--; this.ev('skillUp', { u, i }); return true; }
    canLevel(u, i) { if (u.pts <= 0) return false; if (i === 2) return u.sk[2] < 3 && u.lv >= [4, 8, 12][u.sk[2]]; return u.sk[i] < 6 && u.sk[i] < Math.ceil(u.lv / 2) + (u.lv > 11 ? 1 : 0); }
    cast(u, i, aim) {
      if (!this.ready(u, i) || this.over) return false; if (u.casting) { u.buf = { i, aim, t: this.time + 0.45 }; return false; } if (u.dash && u.dash.forced) return false; const sk = this.skillOf(u, i); if (u.dash && !sk.inDash) { u.buf = { i, aim, t: this.time + 0.45 }; return false; }
      aim = aim || { x: u.x + Math.sin(u.face), z: u.z + Math.cos(u.face) }; let dx = aim.x - u.x, dz = aim.z - u.z, l = hyp(dx, dz); if (l < 0.01) { dx = Math.sin(u.face); dz = Math.cos(u.face); l = 0.01; } else { dx /= l; dz /= l; } const R = sk.range || 0; if (sk.aim === 'point' && l > R) { aim = { x: u.x + dx * R, z: u.z + dz * R, u: aim.u }; l = R; }
      const A = { x: aim.x, z: aim.z, dx, dz, d: l, u: aim.u }; const alt = u.st.alt && u.st.alt[i]; u.mp -= this.mpOf(u, i); if (!alt) { u.cd[i] = u.cdm[i] = this.cdOf(u, i); } if (alt) u.st.alt[i] = null;
      if (u.recall) this.interrupt(u); u.wind = null; if (sk.aim !== 'self') u.face = Math.atan2(dx, dz); if (!sk.mobile) u.path = null; if (u.pas.spellblade) u.st.sb = this.time + 5; if (!sk.quiet && this.stealth(u)) this.unbuff(u, 'stealth');
      u.casting = { sk, i, A, t: sk.cast || 0, lv: u.sk[i] }; u.act = sk.act || 's' + i; u.actT = 0; u.actD = (sk.cast || 0) + (sk.rec || 0.25); u.combatT = this.time - 3; this.ev('cast', { u, i, sk, A }); if (M.AI && M.AI.onCast && !alt) for (const k of [0, 1]) M.AI.onCast(this, u, i, k); if (sk.pre) sk.pre(this, u, A, u.sk[i]); if (!sk.cast) this.fire(u); return true;
    }
    fire(u) { const c = u.casting; u.casting = null; c.sk.fire(this, u, c.A, c.lv); this.ev('fired', { u, i: c.i, A: c.A }); }
    castSpell(u, which, aim) {
      const slot = which === 'blink' ? 4 : 3, id = slot === 4 ? 'blink' : u.spell; if (u.cd[slot] > 0 || !u.alive || this.over) return false; const s = M.SPELL[id]; if (id !== 'purge' && (this.stunned(u) || this.has(u, 'reviving'))) return false; if (id === 'blink' && (this.cc(u, 'root') || u.dash)) return false;
      if (id === 'blink') { let dx = aim ? aim.x - u.x : Math.sin(u.face), dz = aim ? aim.z - u.z : Math.cos(u.face), l = hyp(dx, dz) || 1, d = aim ? Math.min(s.range, l) : s.range; dx /= l; dz /= l; let e = d; while (e > 0.5 && map.at(u.x + dx * e, u.z + dz * e) < u.r * 0.7) e -= 0.3; if (e < d - 1.6) { for (let q = d; q < d + 1.6; q += 0.3) if (map.at(u.x + dx * q, u.z + dz * q) > u.r * 0.7) { e = q; break; } } this.blink(u, u.x + dx * e, u.z + dz * e); u.face = Math.atan2(dx, dz); }
      else if (id === 'mend') { for (const q of this.allies(u.team, u.x, u.z, 7, true)) { this.heal(q, q.S.hp * 0.15, u); this.buff(q, { k: 'mendms', t: 2, haste: 0.15 }); this.fx('mend', { u: q }); } }
      else if (id === 'smite') { const L = this.foes(u.team, u.x, u.z, s.range, { creep: true, vis: true }).sort((a, b) => (b.epic || 0) - (a.epic || 0) || b.S.hp - a.S.hp); if (!L.length) return false; this.fx('smite', { x: L[0].x, z: L[0].z }); this.hurt(u, L[0], 700 + u.lv * 90, 't', {}); }
      else if (id === 'reap') { const L = this.foes(u.team, u.x, u.z, s.range, { hero: true, vis: true }).sort((a, b) => a.hp - b.hp); if (!L.length) return false; this.fx('reap', { x: L[0].x, z: L[0].z, u: L[0] }); this.hurt(u, L[0], (L[0].S.hp - L[0].hp) * 0.16 + 60, 't', {}); }
      else if (id === 'haste') { u.buffs = u.buffs.filter((b) => !b.slow); this.buff(u, { k: 'haste', t: 4, haste: 0.4, vis: 'haste' }); this.fx('haste', { u }); }
      else if (id === 'purge') { u.buffs = u.buffs.filter((b) => !b.cc && !b.slow); if (u.dash && u.dash.forced) u.dash = null; this.buff(u, { k: 'purge', t: 1.2, immune: true, vis: 'purge' }); this.fx('mend', { u }); }
      u.cd[slot] = u.cdm[slot] = s.cd; if (u.recall) this.interrupt(u); this.ev('spell', { u, id }); return true;
    }
    startRecall(u) { if (!u.alive || this.stunned(u) || u.recall || u.casting || u.dash) return; u.recall = CFG.recallTime * (this.team[u.team].kilnT > 0 ? 0.6 : 1); u.recallMax = u.recall; u.path = null; u.joy = null; u.target = null; u.wind = null; this.ev('recall', { u }); }
    startRegen(u) { if (!u.alive || u.regenCd > 0) return; u.regenCd = CFG.regenCd; this.buff(u, { k: 'regen', t: 5, every: 0.5, vis: 'regen', tick: (S, q) => { S.heal(q, q.S.hp * 0.017, null, true); q.mp = Math.min(q.S.mp, q.mp + q.S.mp * 0.015); } }); this.ev('regen', { u }); }
    moveTo(u, x, z) { if (!u.alive) return; const p = map.resolve({ x, z }, u.r); u.path = map.path(u.x, u.z, p.x, p.z); u.goal = p; u.target = null; if (u.wind && !u.wind.done) u.wind = null; if (u.recall) this.interrupt(u); }
    attack(u, t) { if (!u.alive || !t || !t.alive) return; if (u.target !== t) { u.target = t; u.path = null; if (u.wind) u.wind = null; } if (u.recall) this.interrupt(u); }
    stop(u) { u.path = null; u.target = null; u.wind = null; u.joy = null; }

    // ———————————————— 商店 ————————————————
    // 计算考虑背包里已有小件后的差价，返回 {price, use}
    quote(u, id) {
      const pool = u.items.slice(), use = []; const go = (k) => { let c = M.ITEM[k].cost; for (const f of M.ITEM[k].from) { const i = pool.indexOf(f); if (i >= 0) { pool.splice(i, 1); use.push(f); c -= M.ITEM[f].cost; } else c -= M.ITEM[f].cost - go(f); } return c; };
      return { price: go(id), use, slots: pool.length + 1 };
    }
    buy(u, id) { const q = this.quote(u, id); if (u.gold < q.price || q.slots > 6) return false; if (M.ITEM[id].p && u.items.includes(id) && M.ITEM[id].from.length) return false; u.gold -= q.price; for (const f of q.use) u.items.splice(u.items.indexOf(f), 1); u.items.push(id); this.recalc(u); this.ev('buy', { u, id }); return true; }
    sell(u, i) { const id = u.items[i]; if (!id) return; u.items.splice(i, 1); u.gold += Math.floor(M.ITEM[id].cost * 0.6); this.recalc(u); this.ev('buy', { u, id, sell: 1 }); }
    // 按推荐出装找下一件：先看成品，买不起就买能买得起的小件
    nextBuy(u) {
      const owned = u.items.slice(); for (const id of u.build) { if (!owned.includes(id) && owned.some((o) => M.ITEM[o].from.includes(id) && u.build.includes(o) && !M.ITEM[id].from.length)) continue; const i = owned.indexOf(id); if (i >= 0) { owned.splice(i, 1); continue; } let pick = id, q = this.quote(u, id); let guard = 0; while (u.gold < q.price && guard++ < 4) { const kids = M.ITEM[pick].from.map((f) => ({ f, q: this.quote(u, f) })).filter((k) => { const have = u.items.filter((x) => x === k.f).length, need = M.ITEM[pick].from.filter((x) => x === k.f).length; return have < need && k.q.slots <= 6; }).sort((a, b) => b.q.price - a.q.price); if (!kids.length) break; const c = kids.find((k) => u.gold >= k.q.price) || kids[kids.length - 1]; pick = c.f; q = c.q; } return { id: pick, goal: id, price: q.price, ok: u.gold >= q.price && q.slots <= 6 }; } return null;
    }

    // ———————————————— 每帧 ————————————————
    step() {
      const dt = this.dt; if (this.over) { this.time += dt; this.moveProjs(dt); return; } this.time += dt; this.frame++;
      for (const u of this.units) { u.px = u.x; u.pz = u.z; }
      if (this.timers.length) { const due = this.timers.filter((t) => t.t <= this.time); if (due.length) { this.timers = this.timers.filter((t) => t.t > this.time); due.sort((a, b) => a.t - b.t); for (const d of due) d.fn(this); } }
      this.waves(dt); if (this.frame % 4 === 0) this.vision(); if (M.AI && this.frame % 20 === 0) { const f = this.frame / 20 & 1; M.AI.brain(this, f); M.AI.brain(this, 1 - f); }
      const order = this.units.slice(); if (this.frame & 1) order.reverse(); // 正反交替结算，避免先手一方长期占便宜
      for (const u of order) {
        u.hitT += dt; u.cmbT += dt; if (u.reveal > 0) u.reveal -= dt; if (!u.alive) { u.deadT += dt; if (u.kind === 'hero') this.deadHero(u, dt); continue; }
        this.tickBuffs(u, dt); if (!u.alive) continue; if (u.act) { u.actT += dt; if (u.actT > u.actD) u.act = null; }
        if (u.kind === 'hero') this.heroStep(u, dt); else if (u.kind === 'minion') this.minionStep(u, dt); else if (u.kind === 'monster') this.monsterStep(u, dt); else this.towerStep(u, dt);
      }
      this.separate(); this.moveProjs(dt); this.moveZones(dt);
      if (this.frame % 30 === 0) { this.units = this.units.filter((u) => u.alive || u.kind === 'hero' || u.kind === 'tower' || u.kind === 'core' || u.deadT < 2.5); this.reveals = this.reveals.filter((r) => r.t > this.time); this.warns = this.warns.filter((r) => r.t > this.time); if (this.frame % 300 === 0) this.goldLog.push([this.heroes.filter((h) => !h.team).reduce((s, h) => s + h.tgold, 0), this.heroes.filter((h) => h.team).reduce((s, h) => s + h.tgold, 0)]); }
    }
    waves(dt) {
      for (const T of this.team) if (T.kilnT > 0) T.kilnT -= dt;
      if (this.time >= this.nextWave) {
        this.nextWave += CFG.waveEvery; const n = ++this.waveN; if (n === 1) this.ev('waveFirst', {}); const late = this.time > 600;
        for (const team of [0, 1]) for (const lane of [0, 1, 2]) {
          const open = !this.towers.some((t) => t.alive && t.team !== team && t.lane === lane && t.tier === 3); const list = ['melee', 'melee', 'melee', 'range', 'range']; if (open) list.unshift('super'); else if (n % 3 === 0 || late) list.push('siege'); if (this.team[team].kilnT > 0 && !open) list.unshift('super');
          list.forEach((t, i) => this.after(i * CFG.waveGap, () => this.spawnMinion(team, lane, t)));
        }
      }
      for (const c of this.camps) if (!c.unit && this.time >= c.next) this.spawnMonster(c);
    }
    deadHero(u, dt) {
      u.respawn -= dt; this.income(u, dt); for (let i = 0; i < 5; i++) if (u.cd[i] > 0) u.cd[i] -= dt; if (u.bot && M.AI) M.AI.shop(this, u);
      if (u.respawn <= 0) { const f = u.spot || map.fountain[u.team], o = u.spot ? 0 : 1; u.alive = true; u.x = u.px = f.x + (this.rand() - 0.5) * 3 * o; u.z = u.pz = f.z + (this.rand() - 0.5) * 5 * o; u.hp = u.S.hp; u.mp = u.S.mp; u.buffs = []; this.recalc(u); u.hp = u.S.hp; u.shield = 0; u.face = u.team ? -Math.PI / 2 : Math.PI / 2; u.jump = (u.jump || 0) + 1; u.target = null; this.buff(u, { k: 'spawnms', t: 6, haste: 0.35 }); this.ev('respawn', { u }); if (u.D.init) u.D.init(this, u); }
    }
    income(u, dt) { if (this.time > CFG.firstWave) { const g = (CFG.goldPerSec + (u.lane === 'sup' ? CFG.supGold : 0)) * dt; u.gold += g; u.tgold += g; this.team[u.team].gold += g; } }

    heroStep(u, dt) {
      this.income(u, dt); if (u.regenCd > 0) u.regenCd -= dt; for (let i = 0; i < 5; i++) if (u.cd[i] > 0) u.cd[i] -= dt;
      const S = u.S; u.hp = Math.min(S.hp, u.hp + S.hpr / 5 * dt); u.mp = Math.min(S.mp, u.mp + S.mpr / 5 * dt);
      const f = map.fountain[u.team], e = map.fountain[1 - u.team]; u.home = hyp(u.x - f.x, u.z - f.z) < 7.5;
      if (u.home) { u.hp = Math.min(S.hp, u.hp + S.hp * 0.14 * dt); u.mp = Math.min(S.mp, u.mp + S.mp * 0.16 * dt); } if (hyp(u.x - e.x, u.z - e.z) < 7) this.hurt(null, u, S.hp * 0.5 * dt, 't', { dot: true }); if (!u.alive) return;
      if (u.pas.regen && this.time - (u.combatT || -9) > 5 && u.cmbT > 5) u.hp = Math.min(S.hp, u.hp + S.hp * 0.03 * dt);
      if (u.pas.lowshield && u.hp < S.hp * 0.3 && this.time > (u.st.ls || 0)) { u.st.ls = this.time + 90; this.buff(u, { k: 'lowshield', t: 5, shield: 500 + u.lv * 40 }); }
      if (this.frame % 30 === u.idx) { if (u.pas.aura) for (const t of this.foes(u.team, u.x, u.z, 3.2)) this.hurt(u, t, (40 + S.hp * 0.012) * (t.kind === 'hero' ? 1 : 1.8), 'm', { dot: true }); if (u.pas.drum) for (const q of this.allies(u.team, u.x, u.z, 9, true)) q.auraMs = this.time + 1.4; }
      if (u.D.tick) u.D.tick(this, u, dt);
      if (this.practice && u.player) { if (this.opt.free) { u.mp = S.mp; for (let i = 0; i < 5; i++) u.cd[i] = Math.min(u.cd[i], 0.6); } }
      if (u.bot) { if (this.opt.dummies && u.team === 1) { u.hp = Math.max(u.hp, 1); if (u.cmbT > 3) u.hp = S.hp; } else M.AI.think(this, u, dt); if (!u.alive) return; }
      if (u.recall) { u.recall -= dt; if (u.recall <= 0) { const x0 = u.x, z0 = u.z; u.recall = 0; u.x = u.px = f.x; u.z = u.pz = f.z; u.jump = (u.jump || 0) + 1; u.path = null; this.ev('recalled', { u, x0, z0 }); } }
      if (u.buf && !u.casting && !u.dash) { const b = u.buf; u.buf = null; if (b.t > this.time) this.cast(u, b.i, b.aim); }
      if (this.has(u, 'reviving')) return; if (u.casting) { u.casting.t -= dt; if (u.casting.sk.mobile && !this.cc(u, 'root')) this.walk(u, dt, u.casting.sk.mobile); if (u.casting && u.casting.t <= 0) this.fire(u); this.doDash(u, dt); return; }
      if (this.doDash(u, dt)) return; if (this.stunned(u)) { u.wind = null; const c = this.has(u, 'charm'); if (c && c.src && c.src.alive) this.moveDir(u, c.src.x - u.x, c.src.z - u.z, dt, 0.5); return; }
      this.combat(u, dt);
    }
    // 普攻：蓄力 → 打出去 → 收招随时能走开。推着摇杆时边走边打，脚步稍慢；近战差一两步够不着，会往前跨一步贴上去
    windup(u) { return Math.min(0.2, 0.24 / u.S.as); }
    combat(u, dt) {
      u.atkCd -= dt; if (u.target && (!u.target.alive || this.untar(u.target) || (!u.target.vis[u.team] && !(u.target.bush && M.dist(u, u.target) < 1.5)))) { u.target = null; u.wind = null; }
      if (u.wind) {
        const w = u.wind, t = w.tgt, d = M.dist(u, t); w.t -= dt; if (!t.alive || d > u.range + t.r + 2.2) u.wind = null; else {
          u.face = angLerp(u.face, Math.atan2(t.x - u.x, t.z - u.z), 0.6); if (!this.cc(u, 'root')) { if (w.go > 0 && d > w.near) { const v = Math.min(w.go, w.v * dt); w.go -= v; this.moveDir(u, t.x - u.x, t.z - u.z, dt, 9, v, true); } else if (u.joy && (u.joy.x || u.joy.z)) this.moveDir(u, u.joy.x, u.joy.z, dt, u.range < 3 ? 0.75 : 0.66, 0, true); }
          if (w.t <= 0) { u.wind = null; u.hitN = u.swing; this.strike(u, t); } return;
        }
      }
      if (u.act === 'channel') return this.walk(u, dt, u.chMove || 0.5);
      const j = u.joy && (u.joy.x || u.joy.z); const t = u.target;
      if (t && !(j && !u.holdAtk && !(u.tapT > this.time))) { const d = M.dist(u, t), R = this.atkRange(u) + t.r, step = u.range < 3 && d > R && u.atkCd <= 0 && !this.cc(u, 'root') && (!j || (t.x - u.x) * u.joy.x + (t.z - u.z) * u.joy.z > -0.3 * d) ? 1.1 : 0; if (d <= R + step) { u.path = null; if (u.atkCd <= 0) { const per = 1 / u.S.as, w = this.windup(u); u.wind = { t: w, tgt: t, go: d > R ? d - R + 0.3 : 0, v: (d - R + 0.3) / w * 1.2, near: R - 0.3 }; u.atkCd = per; u.act = 'atk'; u.actT = 0; u.actD = Math.min(0.75, per); u.swing = (u.swing || 0) + 1; this.stealth(u) && this.unbuff(u, 'stealth'); this.ev('swing', { u, tgt: t }); return; } if (j) return this.walk(u, dt); u.face = angLerp(u.face, Math.atan2(t.x - u.x, t.z - u.z), 0.35); return; }
        if (j) return this.walk(u, dt); // 目标在攻击范围外：追击
        if (!this.cc(u, 'root')) { if (map.los(u.x, u.z, t.x, t.z, 0.2)) { u.path = null; this.moveDir(u, t.x - u.x, t.z - u.z, dt); } else { if (!u.path || this.time > (u.repath || 0)) { u.repath = this.time + 0.5; u.path = map.path(u.x, u.z, t.x, t.z); } this.follow(u, dt); } } return; }
      this.walk(u, dt);
    }
    atkRange(u) { let r = u.range; for (const b of u.buffs) if (b.rangeUp) r += b.rangeUp; return r; }
    walk(u, dt, k) { if (this.cc(u, 'root')) return; if (u.joy && (u.joy.x || u.joy.z)) { if (u.recall) this.interrupt(u); u.path = null; this.moveDir(u, u.joy.x, u.joy.z, dt, k); } else if (u.path) this.follow(u, dt, k); }
    follow(u, dt, k) { const p = u.path && u.path[0]; if (!p) { u.path = null; return; } if (hyp(p.x - u.x, p.z - u.z) < 0.25) { u.path.shift(); if (!u.path.length) { u.path = null; return; } } const q = u.path[0]; this.moveDir(u, q.x - u.x, q.z - u.z, dt, k, hyp(q.x - u.x, q.z - u.z)); }
    moveDir(u, dx, dz, dt, k, cap, keep) { const l = hyp(dx, dz); if (l < 1e-4) return; const v = Math.min(this.speed(u) * (k || 1) * dt, cap || 1e9); dx /= l; dz /= l; u.x += dx * v; u.z += dz * v; map.resolve(u, u.r * 0.85); if (!keep) u.face = angLerp(u.face, Math.atan2(dx, dz), u.kind === 'hero' ? 0.42 : 0.25); u.moving = this.frame; }
    doDash(u, dt) {
      const d = u.dash; if (!d) return false; const v = Math.min(d.left, d.speed * dt); const ox = u.x, oz = u.z; u.x += d.dx * v; u.z += d.dz * v; d.left -= v;
      if (!d.wall) { const before = map.at(u.x, u.z); if (before < u.r * 0.7) { map.resolve(u, u.r * 0.85); const prog = (u.x - ox) * d.dx + (u.z - oz) * d.dz; if (prog < v * 0.35) { d.left = 0; if (d.onWall) d.onWall(this, u); } } }
      if (d.onHit) for (const t of this.foes(u.team, u.x, u.z, d.w)) if (!d.hit.has(t.uid)) { d.hit.add(t.uid); if (d.onHit(this, u, t) === 'stop') { d.left = 0; break; } }
      if (u.dash === d && d.left <= 1e-4) { u.dash = null; map.resolve(u, u.r * 0.85); if (d.onEnd && u.alive) d.onEnd(this, u); } return true;
    }
    strike(u, t) {
      if (u.kind === 'hero') { u.reveal = 1; if (t.kind === 'hero') t.reveal = Math.max(t.reveal, 0.4); const D = u.D; if (D.strike && D.strike(this, u, t)) return; if (u.range > 3) this.home(u, t, { speed: D.projSpeed || 17, vis: D.proj || 'bolt', basic: true, onHit: (S, q) => S.basicHit(u, q) }); else this.basicHit(u, t); return; }
      if (u.range > 3) this.home(u, t, { speed: u.proj || 13, vis: u.kind === 'tower' || u.kind === 'core' ? 'tower' : u.kind === 'monster' ? 'mon_' + u.type : 'min_' + u.type, y: u.kind === 'tower' ? 4.6 : u.kind === 'core' ? 4 : 1, basic: true, onHit: (S, q) => { let a = u.S.ad; if (u.kind === 'tower' || u.kind === 'core') { if (q.kind === 'hero') { a *= 1 + 0.4 * Math.min(4, u.ramp || 0); u.ramp = (u.ramp || 0) + 1; } } S.hurt(u, q, a, 'p', { basic: true }); if (u.epic) for (const w of S.foes(2, q.x, q.z, 2.2, { hero: true })) if (w !== q) S.hurt(u, w, a * 0.5, 'p'); } }); else this.hurt(u, t, u.S.ad, 'p', { basic: true });
    }
    basicDmg(u, t) { return u.S.ad * CFG.basicK * 600 / (600 + t.S.arm); } // 一下普攻打小兵大约多少血
    basicHit(u, t, o) {
      if (!t.alive) return; o = o || {}; const S = u.S; let a = (S.ad + (t.kind === 'tower' || t.kind === 'core' ? S.ap * 0.4 : 0)) * (o.mul || 1) * CFG.basicK; const crit = o.crit || this.rand() < S.crit; if (crit) a *= 2 + S.critd - 0.25;
      if (u.D.basic) { const r = u.D.basic(this, u, t, a, o); if (r) a = r; } if (u.pas.jg1 || u.pas.jg2) if (t.kind === 'monster') a += 25;
      const res = t.kind === 'tower' || t.kind === 'core';
      this.hurt(u, t, a, u.D.basicType || 'p', { basic: true, crit }); if (res || !u.alive) { if (u.st.sb > this.time) { u.st.sb = 0; if (t.alive) this.hurt(u, t, S.ad * 0.6, 'p'); } return; }
      if (u.pas.curhp && t.alive) this.hurt(u, t, Math.min(t.hp * 0.07, t.kind === 'hero' ? 1e9 : 120), 'p', { proc: true }); if (u.st.sb > this.time) { u.st.sb = 0; this.fx('spark', { x: t.x, z: t.z }); if (t.alive) this.hurt(u, t, S.ad * 0.9, 'p'); }
      if (u.pas.chain) { u.st.ch = (u.st.ch || 0) + 1; if (u.st.ch >= 4) { u.st.ch = 0; const L = this.foes(u.team, t.x, t.z, 4.5, { vis: true }).slice(0, 4); this.fx('chain', { pts: L.map((q) => ({ x: q.x, z: q.z })) }); for (const q of L) this.hurt(u, q, 110 + u.lv * 8, 'm', { proc: true }); } }
      if (t.kind === 'hero') { if (t.pas.thorn && u.alive) this.hurt(t, u, a * 0.2, 'm', { proc: true, dot: true }); if (t.pas.chill) this.buff(u, { k: 'chill', t: 2, s: { as: -0.25 } }); }
      if (u.D.afterBasic) u.D.afterBasic(this, u, t);
    }

    offLane(u, p) { return Math.abs(p.x) > 50 ? 0 : map.polyD(p.x, p.z, map.lanes[u.lane]); } // 离自己这条兵线的中线有多远，高地里不算
    pickTarget(u, r) { // 小兵选敌：最近的兵 > 英雄 > 塔；英雄钻进野区就不追了
      let best = null, bs = 1e9; for (const t of this.units) { if (!t.alive || t.team === u.team || t.team === 2) continue; const d = M.dist(u, t) - t.r; if (d > r || !t.vis[u.team] || this.untar(t)) continue; if (t.kind === 'hero' && (u.ret || this.offLane(u, t) > 6.5)) continue; let s = d; if (t.kind === 'hero') s += 6; else if (t.kind === 'tower' || t.kind === 'core') s += 3; if (u.type === 'siege' && (t.kind === 'tower' || t.kind === 'core')) s -= 4; if (s < bs) { bs = s; best = t; } } return best;
    }
    minionStep(u, dt) {
      if (this.doDash(u, dt)) return; if (this.stunned(u)) { u.wind = null; return; } u.acq -= dt; if (u.acq <= 0) { u.acq = 0.3; const off = this.offLane(u, u); u.ret = off > (u.ret ? 2.2 : 5.4); const keep = u.target && u.target.alive && u.tauntT > this.time && !u.ret && M.dist(u, u.target) < 7 && this.offLane(u, u.target) < 8; if (!keep && !u.wind) u.target = this.pickTarget(u, 6.6); }
      if (u.target && u.target.alive) { const t = u.target, d = M.dist(u, t), R = u.range + t.r + u.r * 0.5; u.atkCd -= dt; if (u.wind) { u.wind.t -= dt; if (u.wind.t <= 0) { u.wind = null; if (d < R + 1.5) this.strike(u, t); } return; }
        if (d <= R) { u.face = angLerp(u.face, Math.atan2(t.x - u.x, t.z - u.z), 0.3); if (u.atkCd <= 0) { u.atkCd = 1 / u.S.as; u.wind = { t: 0.3 }; u.act = 'atk'; u.actT = 0; u.actD = 0.7; } return; } this.steer(u, t.x, t.z, dt); return; } u.wind = null;
      const pts = map.lanes[u.lane], n = pts.length; let g = null; while (u.wp < n) { const p = pts[u.team ? n - 1 - u.wp : u.wp]; if (hyp(p[0] - u.x, p[1] - u.z) < 3.2) u.wp++; else { g = p; break; } }
      if (g && u.ret && u.wp) { const a = pts[u.team ? n - u.wp : u.wp - 1], lx = g[0] - a[0], lz = g[1] - a[1], k = M.clamp(((u.x - a[0]) * lx + (u.z - a[1]) * lz) / (lx * lx + lz * lz || 1), 0, 1), e = Math.min(1, k + 2 / (hyp(lx, lz) || 1)); g = [a[0] + lx * e, a[1] + lz * e]; } // 走偏了先回到路上
      if (!g) { const c = map.core[1 - u.team]; g = [c.x, c.z]; } this.steer(u, g[0], g[1], dt);
    }
    steer(u, x, z, dt) { // 绕开塔
      let dx = x - u.x, dz = z - u.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; for (const w of this.towers) { if (!w.alive || w === u.target) continue; const ox = w.x - u.x, oz = w.z - u.z, d = hyp(ox, oz); if (d < w.r + 1.8 && ox * dx + oz * dz > 0) { const s = ox * dz - oz * dx > 0 ? 1 : -1; dx += s * (-oz / d) * 0.9; dz += s * (ox / d) * 0.9; } } if (!this.cc(u, 'root')) this.moveDir(u, dx, dz, dt);
    }
    monsterStep(u, dt) {
      if (this.doDash(u, dt)) return; if (this.stunned(u)) { u.wind = null; return; } const hd = hyp(u.x - u.hx, u.z - u.hz); u.atkCd -= dt;
      if (u.type === 'drift') { if (u.target) { if (u.cmbT > 3) u.target = null; else { const t = u.target; if (!u.flee || this.time > u.fleeT) { u.fleeT = this.time + 1; u.flee = 1; } this.moveDir(u, u.x - t.x, u.z - t.z + 0.3, dt, 1.3); if (Math.abs(u.x) > 5 || Math.abs(u.z) > 36) this.moveDir(u, u.hx - u.x, u.hz - u.z, dt, 2); } } else { const a = this.time * 0.25 + u.uid; const gx = u.hx + Math.cos(a) * 0.8, gz = u.hz * (0.72 + 0.26 * Math.sin(a * 0.7)); if (hyp(gx - u.x, gz - u.z) > 0.4) this.moveDir(u, gx - u.x, gz - u.z, dt, 0.5); } return; }
      const L = u.epic ? 9 : 7.5, t = u.target; if (t && (!t.alive || hyp(t.x - u.hx, t.z - u.hz) > L + (u.epic ? 0 : 1) || hd > L || this.untar(t) || u.cmbT > 6)) { const alt = this.heroes.find((h) => h.alive && h.team !== 2 && hyp(h.x - u.hx, h.z - u.hz) < L - 1 && u.cmbT < 3 && h !== t); u.target = alt || null; u.wind = null; }
      if (!u.target) { if (hd > 0.4 && u.S.ms) this.moveDir(u, u.hx - u.x, u.hz - u.z, dt, 1.4); if (u.hp < u.S.hp && u.cmbT > 2) u.hp = Math.min(u.S.hp, u.hp + u.S.hp * 0.12 * dt); return; }
      const d = M.dist(u, u.target), R = u.range + u.target.r + (u.epic ? 2.5 : 0); if (u.wind) { u.wind.t -= dt; if (u.wind.t <= 0) { u.wind = null; if (d < R + 1.5) this.strike(u, u.target); } return; }
      u.face = angLerp(u.face, Math.atan2(u.target.x - u.x, u.target.z - u.z), 0.2);
      if (d <= R) { if (u.atkCd <= 0) { u.atkCd = 1 / u.S.as; u.n = (u.n || 0) + 1; if (u.epic && u.n % 4 === 0) { this.epicSlam(u); return; } u.wind = { t: 0.35 }; u.act = 'atk'; u.actT = 0; u.actD = 0.8; } } else if (u.S.ms) this.moveDir(u, u.target.x - u.x, u.target.z - u.z, dt);
    }
    epicSlam(u) { u.act = 'slam'; u.actT = 0; u.actD = 1.2; const x = u.target.x, z = u.target.z; this.fx('warn', { x, z, r: 2.8, t: 0.9, team: 2 }); this.after(0.9, () => { if (!u.alive) return; this.fx(u.type === 'carp' ? 'splash' : 'eruption', { x, z, r: 2.8 }); for (const t of this.foes(2, x, z, 2.8)) { this.hurt(u, t, u.S.ad * 1.1, 'm'); this.knock(t, u, 0, 0, 0, 0.6); } }); }
    towerStep(u, dt) {
      u.atkCd -= dt; let t = u.target; const inR = (q) => q && q.alive && !this.untar(q) && M.dist(u, q) <= u.range + q.r && q.vis[u.team]; if (!inR(t)) { t = null; u.ramp = 0; let bs = 1e9; for (const q of this.units) { if (q.team === u.team || q.team === 2 || !inR(q)) continue; const s = M.dist(u, q) + (q.kind === 'hero' ? 100 : 0); if (s < bs) { bs = s; t = q; } } if (t !== u.target) u.lockT = this.time; u.target = t; }
      if (t && u.atkCd <= 0 && this.time - (u.lockT || 0) > 0.35) { u.atkCd = 1 / u.S.as; this.strike(u, t); u.act = 'atk'; u.actT = 0; u.actD = 0.4; } if (u.kind === 'core' && u.cmbT > 12) u.hp = Math.min(u.S.hp, u.hp + 24 * dt);
    }
    separate() { // 单位之间软碰撞；塔是硬碰撞
      const L = this.units, n = L.length; for (let i = 0; i < n; i++) { const a = L[i]; if (!a.alive || a.kind === 'tower' || a.kind === 'core') continue; for (const w of this.towers) if (w.alive) { const dx = a.x - w.x, dz = a.z - w.z, d = hyp(dx, dz), R = w.r + a.r; if (d < R && !(a.dash && a.dash.wall)) { a.x = w.x + (dx / (d || 1)) * R; a.z = w.z + (dz / (d || 1)) * R; } }
        if (a.dash || a.kind === 'hero') continue; for (let j = i + 1; j < n; j++) { const b = L[j]; if (!b.alive || b.kind === 'tower' || b.kind === 'core' || b.kind === 'hero') continue; const dx = b.x - a.x; if (dx > 1.6 || dx < -1.6) continue; const dz = b.z - a.z; if (dz > 1.6 || dz < -1.6) continue; const d = hyp(dx, dz) || 0.01, R = (a.r + b.r) * 0.95; if (d < R) { const p = (R - d) * 0.25, ex = dx / d + (dx === 0 ? 0.1 : 0), ez = dz / d; if (a.team !== 2) { a.x -= ex * p; a.z -= ez * p; map.resolve(a, a.r * 0.6); } if (b.team !== 2) { b.x += ex * p; b.z += ez * p; map.resolve(b, b.r * 0.6); } } } }
      const H = this.heroes; for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { const a = H[i], b = H[j]; if (!a.alive || !b.alive || a.dash || b.dash) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || 0.01, R = a.team === b.team ? 0.8 : 0.98; if (d < R) { const p = (R - d) * 0.15; // 贴身对打时让开半个身位，两个人不会嵌在一起
        a.x -= dx / d * p; a.z -= dz / d * p; b.x += dx / d * p; b.z += dz / d * p + 0.001; map.resolve(a, a.r * 0.8); map.resolve(b, b.r * 0.8); } }
    }
    moveProjs(dt) {
      for (const p of this.projs) { p.px = p.x; p.pz = p.z;
        if (p.homing) { const t = p.tgt; if (!t.alive || (t.jump || 0) !== (p.tj === undefined ? (p.tj = t.jump || 0) : p.tj)) { p.dead = true; continue; } const dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz), v = p.speed * dt; p.dx = dx / (d || 1); p.dz = dz / (d || 1); if (d <= v + t.r * 0.5) { p.x = t.x; p.z = t.z; p.dead = true; if (!this.untar(t)) p.onHit(this, t, p); this.ev('projHit', { p, x: t.x, z: t.z }); } else { p.x += p.dx * v; p.z += p.dz * v; } continue; }
        if (p.back && p.dist >= p.range) { const t = p.src, dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz); if (!p.turned) { p.turned = true; p.hit.clear(); if (p.hold) { p.holdT = p.hold; } } if (p.holdT > 0) { p.holdT -= dt; } else { const v = p.speed * dt; if (d < v + 0.4 || !t.alive) { p.dead = true; if (p.onReturn && t.alive) p.onReturn(this); continue; } p.dx = dx / d; p.dz = dz / d; p.x += p.dx * v; p.z += p.dz * v; } }
        else { const v = Math.min(p.speed * dt, p.range - p.dist); p.x += p.dx * v; p.z += p.dz * v; p.dist += v; }
        for (const t of this.lineFoes(p.team, p.px, p.pz, p.x, p.z, p.w, p.heroOnly ? { hero: true } : undefined)) { if (p.hit.has(t.uid)) continue; p.hit.add(t.uid); p.onHit && p.onHit(this, t, p); if (!p.pierce) { p.dead = true; this.ev('projHit', { p, x: p.x, z: p.z }); break; } }
        if (p.onMove) p.onMove(this, p, dt); if (!p.dead && !p.back && p.dist >= p.range - 1e-3) { p.dead = true; if (p.onEnd) p.onEnd(this, p); this.ev('projEnd', { p, x: p.x, z: p.z }); } }
      if (this.projs.some((p) => p.dead)) this.projs = this.projs.filter((p) => !p.dead);
    }
    moveZones(dt) {
      for (const z of this.zones) { z.age += dt; z.t -= dt; if (z.follow) { if (!z.follow.alive) { z.t = 0; } z.x = z.follow.x; z.z = z.follow.z; } if (z.move) z.move(this, z, dt); z.el += dt; while (z.el >= z.every && !z.dead) { z.el -= z.every; if (z.tick) z.tick(this, z); } if (z.t <= 0 || z.dead) { z.dead = true; if (z.onEnd) z.onEnd(this, z); this.ev('zoneEnd', { z }); } } if (this.zones.some((z) => z.dead)) this.zones = this.zones.filter((z) => !z.dead);
    }

    // ———————————————— 视野 ————————————————
    vision() {
      const src = [[], []]; for (const u of this.units) { if (u.kind !== 'tower' && u.kind !== 'core') u.bush = u.alive ? map.bushAt(u.x, u.z) : 0; if (u.team < 2 && u.alive) src[u.team].push(u); } this.src = src;
      for (const u of this.units) { if (u.kind === 'tower' || u.kind === 'core') continue; for (const t of [0, 1]) { if (u.team === t) { u.vis[t] = true; continue; } if (!u.alive) continue; u.vis[t] = this.sees(t, u, src[t]); } }
    }
    sees(team, u, src) {
      if (this.stealth(u)) return false; for (const s of src) { const R = CFG.sight[s.kind] || 11, dx = s.x - u.x, dz = s.z - u.z, d2 = dx * dx + dz * dz; if (d2 > R * R) continue; if (u.bush && s.bush !== u.bush && u.reveal <= 0) continue; if (s.kind === 'hero' || s.kind === 'minion') { if (d2 > 9 && !map.los(s.x, s.z, u.x, u.z, -0.4)) continue; } return true; }
      for (const r of this.reveals) if (r.team === team && r.t > this.time && hyp(r.x - u.x, r.z - u.z) < r.r) return true; return false;
    }
  }
  M.Sim = Sim;
})(typeof window !== 'undefined' ? window : globalThis);
