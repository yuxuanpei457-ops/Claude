// 主流程：加载 → 首页 → 选英雄 → 对局 → 结算；以及对局事件到特效、声音、播报的转接。
(function (G) {
  const M = G.M, { $ } = M, A = M.audio; const PAIR = { tieyun: 'zuichuan', caiyue: 'xiuli', yanqiu: 'dengye', yuanfei: 'yantang', taoyuan: 'lingshuang' }; for (const k of Object.keys(PAIR)) PAIR[PAIR[k]] = k; const LANES = ['top', 'jg', 'mid', 'adc', 'sup'];
  const mobile = matchMedia('(pointer:coarse)').matches;

  class App {
    constructor() {
      this.el = $('#app'); this.state = 'boot'; let s = {}; try { s = JSON.parse(localStorage.getItem('baiyi.v1') || '{}'); } catch (e) { /* 没有存储也能玩 */ } this.save = Object.assign({ prio: 'near', zoom: 1, joyFix: false, sens: 70, autoLv: false, autoBuy: false, wasd: false, lastHit: true, music: true, sfx: true, voice: true, q: mobile ? 1 : 2, games: 0, wins: 0 }, s); const qp = new URLSearchParams(location.search).get('q'); this.q = qp !== null ? +qp : this.save.q;
      this.view = new M.View($('#gl'), $('#hud'), this.q); this.ui = new M.UI(this); this.input = new M.Input(this); this.resize(); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250)); document.addEventListener('visibilitychange', () => { if (document.hidden) { A.suspend(); this.hidden = true; this.input.release(); } else { A.resume(); this.hidden = false; this.last = 0; } }); addEventListener('pointerdown', () => A.unlock(), true); this.applySave();
    }
    persist() { try { localStorage.setItem('baiyi.v1', JSON.stringify(this.save)); } catch (e) { /* 忽略 */ } }
    applySave() { const s = this.save; A.on = s.sfx; A.music = s.music; A.voice = s.voice; A.apply(); this.view.zoom = s.zoom; }
    // 竖屏时把舞台转 90 度，始终横着玩
    resize() {
      const w = innerWidth, h = innerHeight; this.rot = h > w; const W = this.rot ? h : w, H = this.rot ? w : h; this.W = W; this.H = H; const e = this.el; e.style.width = W + 'px'; e.style.height = H + 'px'; e.style.transform = this.rot ? `translate(${w}px,0) rotate(90deg)` : ''; e.classList.toggle('rot', this.rot); const u = (this.u = M.clamp(Math.min(H / 400, W / 780), 0.72, 1.7)); const cs = getComputedStyle($('#probe')), px = (k) => parseFloat(cs.getPropertyValue('padding-' + k)) || 0; const I = this.rot ? { t: px('right'), r: px('bottom'), b: px('left'), l: px('top') } : { t: px('top'), r: px('right'), b: px('bottom'), l: px('left') }; this.safe = { t: I.t / u, r: I.r / u, b: I.b / u, l: I.l / u }; const r = $('#ui'); r.style.width = W / u + 'px'; r.style.height = H / u + 'px'; r.style.transform = `scale(${u})`; for (const k of 'trbl') r.style.setProperty('--s' + k, this.safe[k] + 'px'); r.classList.toggle('narrow', W / u < 905); this.view.us = u; this.view.resize(W, H); if (this.input) this.input.placeJoy();
    }
    uiSize() { return { w: this.W / this.u, h: this.H / this.u }; }
    stage(e) { return this.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; }
    stageUI(e) { const p = this.stage(e); return { x: p.x / this.u, y: p.y / this.u }; }
    world(e) { const p = this.stage(e); return this.view.ground(p.x, p.y); }
    fullscreen() { const d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => this.ui.toast('这个浏览器不支持全屏')); else this.ui.toast('这个浏览器不支持全屏'); } catch (e) { this.ui.toast('这个浏览器不支持全屏'); } }

    async boot() { const bar = $('#bootbar'); await this.view.world.build((p) => (bar.style.width = Math.round(p * 88) + '%')); $('#boottip').textContent = '匠人们正在入场…'; await new Promise((r) => setTimeout(r, 30)); this.view.portraits(); bar.style.width = '100%'; this.home(); requestAnimationFrame((t) => this.loop(t)); const b = $('#boot'); setTimeout(() => { b.style.opacity = 0; setTimeout(() => b.remove(), 500); }, 250); }
    lineup(id, diff, spell, team0) { // 玩家一方用玩家选的英雄，另一方用同位置的另一位
      const role = id ? M.HEROES[id].lane : null; const L = [[], []]; for (const lane of LANES) { const two = M.ORDER.filter((k) => M.HEROES[k].lane === lane); let a = Math.random() < 0.5 ? two[0] : two[1]; if (lane === role) a = id; L[0].push({ id: a, team: 0, lane, diff: id && diff === 0 ? 0 : 1, player: a === id, spell: a === id ? spell : undefined }); L[1].push({ id: PAIR[a], team: 1, lane, diff }); } return L[0].concat(L[1]);
    }
    home() { this.state = 'home'; this.el.classList.remove('gray'); this.demo(); this.ui.home(); A.mode('menu'); }
    demo() { this.sim = new M.Sim({ seed: (Math.random() * 1e9) | 0, heroes: this.lineup(null, 1) }); for (let i = 0; i < 30 * 62; i++) { this.sim.step(); this.sim.events.length = 0; } const s = this.sim; this.me = s.heroes[2]; this.view.start(s, this.me); this.acc = 0; for (let i = 0; i < 12; i++) this.view.world.updateWar(s, 0, 0.4); }
    pick(mode) { this.state = 'pick'; this.ui.pick(mode); }
    begin(o) {
      const prac = o.mode === 'practice'; const sim = new M.Sim({ seed: (Math.random() * 1e9) | 0, mode: o.mode, dummies: prac, free: prac, heroes: prac ? [{ id: o.id, team: 0, player: true, spell: o.spell, lane: 'mid' }, { id: PAIR[o.id], team: 1, diff: 1, lane: 'mid' }, { id: 'taoyuan' === PAIR[o.id] ? 'lingshuang' : 'taoyuan', team: 1, diff: 1, lane: 'mid' }] : this.lineup(o.id, o.diff, o.spell) }); this.sim = sim; const me = (this.me = sim.heroes.find((h) => h.player)); if (o.diff === 0) for (const h of sim.heroes) if (h.team) h.handicap = 0.88;
      if (prac) { me.x = me.px = -9; me.z = me.pz = 0; sim.gain(me, 3000); sim.giveXp(me, 1500); sim.heroes.slice(1).forEach((h, i) => { h.x = h.px = 1 + i * 3; h.z = h.pz = i ? 2 : -1; h.face = -Math.PI / 2; }); } this.view.start(sim, me); this.state = 'play'; this.acc = 0; this.paused = false; this.ended = false; this.input.kb = !mobile; this.ui.annQ = []; this.ui.annT = 0; this.ui.hud(me, sim); if (!prac && (!this.save.coached || o.diff === 0)) this.ui.startCoach(); else { this.ui.steps = null; this.ui.casts = 0; } A.mode('play'); if (!prac) this.ui.ann({ b: '百艺争锋', s: `你走${M.LANE[me.lane]}，小兵 10 秒后出发`, say: '欢迎来到百艺争锋' }); this.input.mouse = { x: me.x + 5, z: me.z };
    }
    pause(v) { this.paused = v; }
    quit() { if (this.sim.practice) { this.home(); return; } this.finish(false, true); }
    finish(win, sur) { if (this.ended) return; this.ended = true; this.save.games++; if (win) this.save.wins++; this.save.coached = 1; this.persist(); this.input.release(); this.el.classList.remove('gray'); if (sur) this.paused = true; const go = () => { if (this.state !== 'play') return; this.state = 'end'; this.ui.clear(); this.ui.result(this.sim, this.me, win); A.play(win ? 'win' : 'lose'); A.mode('menu'); }; if (sur) go(); else setTimeout(go, 4200); }
    buy(id) { const me = this.me; if (this.sim.buy(me, id)) return true; const q = this.sim.quote(me, id); this.ui.toast(q.slots > 6 ? '装备栏已满，先卖掉一件' : me.gold < q.price ? '金币不足' : '已经有这件装备了'); A.play('deny'); return false; }
    signal(k) { const me = this.me, sim = this.sim, B = sim.brain[0]; const p = this.view.free || { x: me.x, z: me.z }; const T = { atk: ['发起进攻', '#ff8a6a'], back: ['开始撤退', '#7fc8ff'], here: ['请求集合', '#8dffa8'] }[k]; (this.view.pings = this.view.pings || []).push({ x: p.x, z: p.z, c: T[1], t: this.view.time }); if (this.view.pings.length > 6) this.view.pings.shift(); this.view.fx.decal(5, p.x, p.z, 2, 2, 0, T[1], 1.4, { add: 1 }); A.play('ping'); this.ui.toast(T[0]); B.sig = { k, x: p.x, z: p.z, t: sim.time + (k === 'back' ? 5 : 11) }; }

    // —— 事件转接 ——
    drain() {
      const sim = this.sim, me = this.me, V = this.view, F = V.fx, play = this.state === 'play' && !this.ended; const near = (o) => o && Math.abs(o.x - V.cp.x) < 17 && Math.abs(o.z - V.cp.z) < 14; const vis = (o) => near(o) && V.world.warValue(o.x, o.z) > 0.25; const snd = (n, o) => { if (this.state !== 'home' && (!o || near(o))) A.play(n); };
      for (const e of sim.events) switch (e.ev) {
        case 'fx': { const o = e.u || e; if (vis(o) || (e.x2 !== undefined && vis({ x: e.x2, z: e.z2 }))) { F.fx(e); const S = { eruption: 'boom', firepop: 'boom', firework: 'crack', inkburst: 'ink', inkmount: 'ink', impact: 'heavy', slam: 'heavy', firebreath: 'fire', thousand: 'paper', blink: 'blink', mend: 'heal', ring: 'bell', echo: 'bell', smite: 'boom', reap: 'metal', spark: 'metal', splash: 'boom', revive: 'heal' }[e.name]; if (S) snd(S, o); } break; }
        case 'proj': if (vis(e.p)) F.addProj(e.p); break; case 'projHit': F.endProj(e.p, vis(e) ? e : null); break; case 'projEnd': F.endProj(e.p, null); break; case 'zone': F.addZone(e.z); break; case 'zoneEnd': F.endZone(e.z); break; case 'shake': if (vis(e)) V.shake = Math.min(0.6, Math.max(V.shake, e.a)); break;
        case 'swing': { if (!vis(e.u)) break; const u = e.u; if (u.range < 3) { const c = u.id === 'tieyun' ? '#ffb060' : u.id === 'caiyue' ? '#ff9aa8' : u.id === 'xiuli' ? '#e0a8ff' : '#ffe0b0'; setTimeout(() => F.slashArc(u.x, u.z, u.face, 1.9, c, 1, (u.swing % 2 ? 0.25 : -0.25), u.swing % 2), 90); } const R = M.makeRig ? { tieyun: 'metal', zuichuan: 'heavy', caiyue: 'swing', xiuli: 'needle', yanqiu: 'orb', dengye: 'orb', yuanfei: 'arrow', yantang: 'gun', taoyuan: 'heavy', lingshuang: 'orb' }[u.id] : null; if (u === me || Math.random() < 0.4) snd(R, u); break; }
        case 'cast': if (vis(e.u)) snd(A.SK[e.u.id][e.i], e.u); break;
        case 'dmg': { if (!play) break; const u = e.u, big = e.amt >= 1; if (!big) break; if (e.src === me && u.vis[0]) { const c = e.crit ? '#ffcf3a' : e.type === 'p' ? '#ffb27a' : e.type === 'm' ? '#c9a0ff' : '#ffffff'; if (e.dot && e.amt < 25) break; V.text(u, Math.round(e.amt) + (e.crit ? '!' : ''), c, e.crit ? 25 : e.dot ? 13 : 18, { dy: Math.random() * 10 }); if (e.basic) snd('hit', u); } else if (u === me && e.amt > 8) { V.text(u, '-' + Math.round(e.amt), '#ff6a5a', 15, { dy: -14 }); if (e.src && e.src.kind === 'tower') V.shake = Math.max(V.shake, 0.3); } if (e.src && e.src.kind === 'tower' && near(u)) snd('tower', u); break; }
        case 'heal': if (e.u === me && !e.quiet && play) V.text(me, '+' + Math.round(e.amt), '#7dff9a', 15, { dy: -4 }); break; case 'gold': if (e.u === me && play && e.amt > 1) { V.text({ x: e.x, z: e.z, kind: '' }, '+' + e.amt, '#ffd84a', 16, { life: 1, dy: 14 }); snd('coin'); } break;
        case 'level': if (e.u === me) { snd('level'); F.burst(true, 26, { x: me.x, z: me.z, y: 0, rad: 0.8, up0: 2, up: 5, life: 0.9, s: 0.28, c: ['#ffe27a', '#ffffff'] }); } if (vis(e.u)) F.decal(1, e.u.x, e.u.z, 2, 2, 0, '#ffe27a', 0.5, { add: 1, follow: e.u }); break; case 'buy': if (e.u === me && !e.sell) snd('buy'); break; case 'recall': if (e.u === me) snd('recall'); break; case 'recallStop': if (e.u === me && play) this.ui.toast('回城被打断'); break; case 'recalled': case 'respawn': if (vis(e.u)) F.fx({ name: 'revive', x: e.u.x, z: e.u.z }); break;
        case 'death': if (e.u.kind === 'hero' && vis(e.u)) { snd('die', e.u); F.burst(true, 24, { x: e.u.x, z: e.u.z, y: 0.6, sp: 4, up: 4, life: 0.8, s: 0.3, c: M.TC[e.u.team] }); } else if (e.u.kind === 'monster' && vis(e.u)) F.boom(e.u.x, e.u.z, e.u.epic ? 4 : 1.4, '#ffe0a0', '#ffffff'); break;
        case 'cc': if (e.u === me && play) V.shake = Math.max(V.shake, 0.25); break;
        case 'kill': if (play) this.onKill(e); break; case 'towerDown': if (vis(e.u)) { F.boom(e.u.x, e.u.z, 3.4, '#ffd0a0', '#ffffff'); } if (play) { snd('crash'); const us = e.team === 0; this.ui.ann({ foe: !us, b: us ? '摧毁敌方防御塔' : '我方防御塔被摧毁', s: e.u.name, say: us ? '摧毁敌方防御塔' : '我方防御塔被摧毁' }); } break;
        case 'epicSpawn': if (play) { snd('horn'); this.ui.ann({ b: M.MONSTER[e.type].name + '出现了', s: e.type === 'carp' ? '南侧河道' : '北侧河道' }); } break; case 'epicKill': if (play) { const us = e.team === 0; snd(us ? 'multi' : 'bad'); this.ui.ann({ foe: !us, l: e.u.id, lr: !us, b: `${us ? '我方' : '敌方'}击败${M.MONSTER[e.type].name}`, s: e.type === 'carp' ? '全队伤害提高 4%' : '全队强化 90 秒，三路出巨俑', say: `${us ? '我方' : '敌方'}击败${M.MONSTER[e.type].name}` }); } break; case 'waveFirst': if (play && !sim.practice) { snd('horn'); this.ui.ann({ b: '全军出击', say: '全军出击' }); } break; case 'buff': if (e.u === me) snd('level'); break;
        case 'over': { for (const t of sim.towers) if (t.kind === 'core' && !t.alive) { V.shake = 0.9; F.boom(t.x, t.z, 7, '#ffe0a0', '#ffffff'); F.fx({ name: 'eruption', x: t.x, z: t.z, r: 6 }); V.free = { x: t.x, z: t.z }; } if (play) { snd('crash'); this.finish(e.win === 0); V.free = { x: M.map.core[1 - e.win].x, z: 0 }; } break; }
      }
      sim.events.length = 0;
    }
    onKill(e) {
      const me = this.me, u = e.u, k = e.k; this.ui.feed(k, u); const foe = u.team === 0; if (this.sim.practice) return; const who = (h) => (h === me ? '你' : h.name); if (!k) { this.ui.ann({ foe, b: `${who(u)}被击败`, r: u.id, rr: !foe }); return; }
      const multi = ['', '', '双杀', '三杀', '四杀', '五杀'][Math.min(5, e.multi)]; const st = e.streak >= 7 ? '登峰造极' : e.streak >= 5 ? '出神入化' : e.streak >= 3 ? '势不可挡' : ''; const b = multi || (e.fb ? '首杀' : e.ended >= 3 ? '终结' : st || (k === me ? '你击败了敌人' : u === me ? '你被击败了' : '击败')); const s = e.ace ? '团灭' : `${who(k)} 击败 ${who(u)}`; this.ui.ann({ foe, l: k.id, lr: k.team === 1, r: u.id, rr: u.team === 1, b, s, say: multi || (e.fb ? '首杀' : e.ace ? '团灭' : k === me ? '击败敌人' : u === me ? '你被击败' : '') || null }); A.play(k === me ? (e.multi > 1 ? 'multi' : 'kill') : u === me ? 'bad' : foe ? 'die' : 'kill');
      if (u === me) { const c = e.k; this.view.watch = c && c.alive ? null : null; }
    }

    loop(t) {
      requestAnimationFrame((q) => this.loop(q)); if (this.hidden) return; const dt = Math.min(0.1, (t - (this.last || t)) / 1000); this.last = t; this.frame(dt);
    }
    frame(dt) {
      if (this.state === 'pick') { const g = this.view.w / this.view.h; this.view.renderShow(dt, 0.045 * (g > 1.5 ? 1 : 0.5), 0); this.view.cx.clearRect(0, 0, 9999, 9999); return; }
      const run = !this.paused && this.state !== 'end'; const sim = this.sim; const A1 = this.input.tick(dt);
      if (run) { this.acc += Math.min(dt, 0.1); let n = 0; while (this.acc >= sim.dt && n < 4) { sim.step(); this.acc -= sim.dt; n++; } if (n === 4) this.acc = 0; this.drain(); }
      if (this.state === 'play') { const me = this.me; if (this.save.autoLv) M.AI.levels(sim, me); if (this.save.autoBuy && me.gold > 220 && sim.frame % 15 === 0) { const n = sim.nextBuy(me); if (n && n.ok) sim.buy(me, n.id); } const heat = sim.heroes.some((h) => h.team && h.alive && h.vis[0] && M.dist(h, me) < 11); this.calm = heat ? 4 : Math.max(0, (this.calm || 0) - dt); A.mode(this.ended ? 'menu' : this.calm > 0 ? 'fight' : 'play'); }
      if (this.state === 'home') { const h = sim.heroes.filter((x) => x.alive).sort((a, b) => (b.cmbT < 2) - (a.cmbT < 2) || a.idx - b.idx)[0]; if (!this.cam || this.cam.t < sim.time || this.cam.s !== sim) { this.cam = { t: sim.time + 9, u: h || sim.heroes[0], s: sim }; } const u = this.cam.u; this.view.free = { x: M.lerp(this.view.cp.x, u.x - 5, Math.min(1, dt * 1.2)), z: M.lerp(this.view.cp.z, u.z, Math.min(1, dt * 1.2)) }; if (sim.over && sim.time > sim.over.t + 3) this.demo(); }
      this.view.render(this.paused ? 0.0001 : dt, this.acc / sim.dt, { aim: A1, target: this.state === 'play' ? this.me.target : null, lastHit: this.state === 'play' && this.save.lastHit }); if (this.state === 'play') this.ui.update(dt);
    }
  }
  const app = (G.app = new App()); app.boot().catch((e) => { $('#boottip').textContent = '加载失败：' + e.message; console.error(e); });
})(window);
