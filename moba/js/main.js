// 主流程：加载 → 首页 → 选英雄 → 对局 → 结算；以及对局事件到特效、声音、播报的转接。
(function (G) {
  const M = G.M, { $ } = M, A = M.audio; const PAIR = { tieyun: 'zuichuan', caiyue: 'xiuli', yanqiu: 'dengye', yuanfei: 'yantang', taoyuan: 'lingshuang' }; for (const k of Object.keys(PAIR)) PAIR[PAIR[k]] = k; const LANES = ['top', 'jg', 'mid', 'adc', 'sup'];
  const mobile = matchMedia('(pointer:coarse)').matches;

  class App {
    constructor() {
      this.el = $('#app'); this.state = 'boot'; let s = {}; try { s = JSON.parse(localStorage.getItem('baiyi.v1') || '{}'); } catch (e) { /* 没有存储也能玩 */ } this.save = Object.assign({ prio: 'near', zoom: 1, joyFix: false, sens: 70, autoLv: false, autoBuy: false, wasd: false, reach: 2, lastHit: true, music: true, sfx: true, voice: true, coach: false, q: mobile ? 1 : 2, games: 0, wins: 0 }, s); const qp = new URLSearchParams(location.search).get('q'); this.q = qp !== null ? +qp : this.save.q;
      this.view = new M.View($('#gl'), this.q, this.save.rs); M.onBreak = (k, x, z) => { const V = this.view; if (this.state === 'play' && Math.abs(x - V.cp.x) < 17 && Math.abs(z - V.cp.z) < 14) A.play(k, { x, z }, 0.9); }; this.coach = new M.Coach(this); this.ui = new M.UI(this); this.input = new M.Input(this); this.resize(); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250)); document.addEventListener('visibilitychange', () => { if (document.hidden) { A.suspend(); this.persist(); this.hidden = true; this.input.release(); } else { A.resume(); this.hidden = false; this.last = 0; if (this.lost) this.revive(); } }); this.guard();
      // 苹果手机要等手指抬起才准许发声，所以按下和抬起都试一次
      for (const k of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(k, () => { A.unlock(); }, true);
      this.applySave();
    }
    // 切到后台太久，系统可能收回显卡里的画面。回来后重建一次，对局接着打
    guard() { const c = this.view.gl; c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.view.gl !== c) return; this.lost = true; this.input.release(); if (!document.hidden) this.revive(); }); }
    async revive() {
      if (this.fixing || this.state === 'boot') return; this.fixing = true; const old = this.view, c = document.createElement('canvas'), show = old.show && old.show.id, box = document.createElement('div'); c.id = 'gl';
      box.id = 'boot'; box.innerHTML = '<img src="img/logo.webp" alt="英雄荣耀"><div class="bar"><i></i></div><p>正在恢复画面，马上接着打…</p>'; this.el.append(box); const bar = $('i', box);
      try {
        old.gl.replaceWith(c); old.r.dispose(); this.view = new M.View(c, this.q, [this.q, old.scale]); this.applySave(); this.resize(); const pr = (p) => { bar.style.width = Math.round(p * 100) + '%'; };
        await this.view.build(pr); this.view.start(this.sim, this.me); await this.view.warm(pr); if (this.state === 'home' || this.state === 'pick') this.view.showHero(show || 'yuanfei');
        this.lost = false; this.guard(); this.frame(0.001); this.last = 0; box.remove();
      } catch (e) { $('p', box).textContent = '画面没能恢复，请刷新页面'; console.error(e); } this.fixing = false;
    }
    persist() { this.save.rs = [this.q, +this.view.scale.toFixed(2)]; try { localStorage.setItem('baiyi.v1', JSON.stringify(this.save)); } catch (e) { /* 忽略 */ } }
    applySave() { const s = this.save; A.on = s.sfx; A.music = s.music; A.voice = s.voice; A.apply(); this.view.zoom = s.zoom; }
    // 竖屏时把舞台转 90 度，始终横着玩
    resize() {
      const w = innerWidth, h = innerHeight; this.rot = h > w; const W = this.rot ? h : w, H = this.rot ? w : h; this.W = W; this.H = H; const e = this.el; e.style.width = W + 'px'; e.style.height = H + 'px'; e.style.transform = this.rot ? `translate(${w}px,0) rotate(90deg)` : ''; e.classList.toggle('rot', this.rot); const u = (this.u = M.clamp(Math.min(H / 400, W / 780), 0.72, 1.7)); const cs = getComputedStyle($('#probe')), px = (k) => parseFloat(cs.getPropertyValue('padding-' + k)) || 0; const I = this.rot ? { t: px('right'), r: px('bottom'), b: px('left'), l: px('top') } : { t: px('top'), r: px('right'), b: px('bottom'), l: px('left') }; this.safe = { t: I.t / u, r: I.r / u, b: I.b / u, l: I.l / u }; const r = $('#ui'); r.style.width = W / u + 'px'; r.style.height = H / u + 'px'; r.style.transform = `scale(${u})`; for (const k of 'trbl') r.style.setProperty('--s' + k, this.safe[k] + 'px'); const free = W / u - this.safe.l - this.safe.r; r.classList.toggle('narrow', free < 1020); r.classList.toggle('tight', free < 864); this.view.us = u; this.view.resize(W, H); if (this.input) this.input.placeJoy();
    }
    uiSize() { return { w: this.W / this.u, h: this.H / this.u }; }
    stage(e) { return this.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; }
    stageUI(e) { const p = this.stage(e); return { x: p.x / this.u, y: p.y / this.u }; }
    world(e) { const p = this.stage(e); return this.view.ground(p.x, p.y); }
    fullscreen() { const d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => this.ui.toast('这个浏览器不支持全屏')); else this.ui.toast('这个浏览器不支持全屏'); } catch (e) { this.ui.toast('这个浏览器不支持全屏'); } }

    async boot() { M.loadLand().catch(() => {}); M.loadVfx().catch(() => {}); for (const k of ['tower', 'props']) M.loadKit(k).catch(() => {}); M.loadBeasts().catch(() => {}); for (const id of M.ACTORS) M.loadActor(id).catch(() => {}); let bp = 0; const bar = $('#bootbar'), tip = $('#boottip'), pr = (p) => { if (p !== undefined) bp = p; const d = M.netDone(); bar.style.width = Math.round((d * 0.6 + bp * 0.4) * 100) + '%'; tip.textContent = d < 1 ? `正在搬来英雄和地图，${Math.round(d * 100)}%` : bp > 0.88 ? '正在点亮火光，之后放技能不会再等…' : bp > 0.6 ? '匠人们正在入场…' : '正在铺设大地与河流…'; }; const tk = setInterval(pr, 200), art = M.loadUI(); await this.view.build(pr); await art; clearInterval(tk); this.stage0(); await this.view.warm(pr); this.home(); A.prebake(); M.loadVoice().catch(() => { /* 没取到就只显示文字 */ }); requestAnimationFrame((t) => this.loop(t)); const b = $('#boot'); setTimeout(() => { b.style.opacity = 0; setTimeout(() => b.remove(), 500); }, 250); }
    lineup(id, diff, spell, team0) { // 玩家一方用玩家选的英雄，另一方用同位置的另一位
      const role = id ? M.HEROES[id].lane : null; const L = [[], []]; for (const lane of LANES) { const two = M.ORDER.filter((k) => M.HEROES[k].lane === lane); let a = Math.random() < 0.5 ? two[0] : two[1]; if (lane === role) a = id; L[0].push({ id: a, team: 0, lane, diff: id && diff === 0 ? 0 : 1, player: a === id, spell: a === id ? spell : undefined }); L[1].push({ id: PAIR[a], team: 1, lane, diff }); } return L[0].concat(L[1]);
    }
    home() { this.state = 'home'; this.coach.reset(); const H = this.save.hero; this.view.showHero(H && M.HEROES[H] ? H : 'yuanfei'); this.ui.home(); A.mode('menu'); }
    // 预热用的一局：把塔和基地摆出来，让显卡提前把它们准备好
    stage0() { this.sim = new M.Sim({ seed: 1, heroes: this.lineup(null, 1) }); this.me = this.sim.heroes[2]; this.view.start(this.sim, this.me); this.acc = 0; }
    pick(mode) { this.state = 'pick'; this.ui.pick(mode); }
    begin(o) {
      const prac = o.mode === 'practice'; const sim = new M.Sim({ seed: (Math.random() * 1e9) | 0, mode: o.mode, dummies: prac, free: prac, heroes: prac ? [{ id: o.id, team: 0, player: true, spell: o.spell, lane: 'mid' }, { id: PAIR[o.id], team: 1, diff: 1, lane: 'mid' }, { id: 'taoyuan' === PAIR[o.id] ? 'lingshuang' : 'taoyuan', team: 1, diff: 1, lane: 'mid' }] : this.lineup(o.id, o.diff, o.spell) }); this.sim = sim; const me = (this.me = sim.heroes.find((h) => h.player)); if (o.diff === 0) for (const h of sim.heroes) if (h.team) h.handicap = 0.88;
      if (prac) { me.x = me.px = -9; me.z = me.pz = 0; sim.gain(me, 3000); sim.giveXp(me, 1500); sim.heroes.slice(1).forEach((h, i) => { h.x = h.px = 1 + i * 3; h.z = h.pz = i ? 2 : -1; h.spot = { x: h.x, z: h.z }; h.face = -Math.PI / 2; }); } this.view.start(sim, me); this.state = 'play'; this.acc = 0; this.paused = false; this.ended = false; this.input.kb = !mobile; this.ui.annQ = []; this.ui.annT = 0; this.coach.reset(); A.voiceReady(); this.coreT = -99; this.ui.hud(me, sim); this.ui.coachChip(); if (!prac && (!this.save.coached || o.diff === 0)) this.ui.startCoach(); else { this.ui.steps = null; this.ui.casts = 0; } A.mode('play'); if (!prac) { const role = { jg: '你负责打野', sup: '你负责辅助下路' }[me.lane] || `你走${M.LANE[me.lane]}`; const hi = () => this.ui.ann({ b: '英雄荣耀', s: `${role}，小兵 10 秒后出发`, say: 'welcome' }); if (o.skipVs) hi(); else { this.paused = true; A.play('horn'); this.ui.versus(sim, me, () => { this.paused = false; this.last = 0; hi(); }); } } this.input.mouse = { x: me.x + 5, z: me.z };
    }
    pause(v) { this.paused = v; }
    quit() { if (this.sim.practice) { this.home(); return; } this.finish(false, true); }
    finish(win, sur) { if (this.ended) return; this.ended = true; this.coach.stop(); this.save.games++; if (win) this.save.wins++; this.save.coached = 1; this.persist(); this.input.release(); if (sur) this.paused = true; const go = () => { if (this.state !== 'play') return; this.state = 'end'; this.ui.clear(); this.ui.result(this.sim, this.me, win); A.play(win ? 'win' : 'lose'); A.mode('menu'); setTimeout(() => A.say(win ? 'win' : 'lose'), 700); }; if (sur) go(); else setTimeout(go, 4200); }
    buy(id) { const me = this.me; if (this.sim.buy(me, id)) return true; const q = this.sim.quote(me, id); this.ui.toast(q.slots > 6 ? '装备栏已满，先卖掉一件' : me.gold < q.price ? '金币不足' : '已经有这件装备了'); A.play('deny'); return false; }
    signal(k) { const me = this.me, sim = this.sim, B = sim.brain[0]; const p = this.view.free || { x: me.x, z: me.z }; const T = { atk: ['发起进攻', '#ff8a6a'], back: ['开始撤退', '#7fc8ff'], here: ['请求集合', '#8dffa8'] }[k]; (this.view.pings = this.view.pings || []).push({ x: p.x, z: p.z, c: T[1], t: this.view.time }); if (this.view.pings.length > 6) this.view.pings.shift(); this.view.fx.decal(5, p.x, p.z, 2, 2, 0, T[1], 1.4, { add: 1 }); A.play('ping'); this.ui.toast(T[0]); B.sig = { k, x: p.x, z: p.z, t: sim.time + (k === 'back' ? 5 : 11) }; }

    // —— 事件转接 ——
    drain() {
      const sim = this.sim, me = this.me, V = this.view, F = V.fx, play = this.state === 'play' && !this.ended; const near = (o) => o && Math.abs(o.x - V.cp.x) < 17 && Math.abs(o.z - V.cp.z) < 14; const vis = (o) => near(o) && V.world.warValue(o.x, o.z) > 0.25; const snd = (n, o, v, rate) => { if (!o || near(o)) A.play(n, o, v, rate); }; const lay = (L, o, v = 1) => { if (L) for (const [n, dl, k = 1, r = 1] of L) { if (dl) F.after(dl, () => snd(n, o, k * v, r)); else snd(n, o, k * v, r); } };
      for (const e of sim.events) switch (e.ev) {
        case 'fx': { const o = e.u || e; if (vis(o) || (e.x2 !== undefined && vis({ x: e.x2, z: e.z2 }))) { F.fx(e); lay(A.LAND[e.name === 'inkburst' && e.r ? 'circle' : `${e.by && e.by.id}.${e.name}`] || A.LAND[e.name], o, e.small ? 0.5 : 1); } break; }
        case 'proj': F.addProj(e.p); break; case 'projHit': F.endProj(e.p, e); break; case 'projEnd': F.endProj(e.p, null); break; case 'zone': F.addZone(e.z); break; case 'zoneEnd': F.endZone(e.z); break; case 'shake': if (vis(e)) V.shake = Math.min(0.6, Math.max(V.shake, e.a)); break;
        case 'swing': {
          const u = e.u; if (u.kind !== 'hero' || !vis(u)) break; const wind = sim.windup(u); F.after(wind * (u.range < 3 ? 0.55 : 1), () => snd(A.SWING[u.id], u, u === me ? 1 : 0.4)); break;
        }
        case 'cast': if (vis(e.u)) { lay(A.SK[e.u.id][e.i], e.u, e.u === me ? 1 : 0.75); F.cast(e.u, e.i, M.GLOWC[e.u.id]); if (e.u === me && e.i === 2) V.shake = Math.max(V.shake, 0.28); } break;
        case 'dmg': {
          if (!play || e.amt < 1) break; const u = e.u, S = e.src, mine = S === me, hero = S && S.kind === 'hero', seen = vis(u); if (u.kind === 'core' && u.team === 0 && S && S.team === 1 && sim.time - this.coreT > 30) { this.coreT = sim.time; snd('horn'); this.ui.ann({ foe: 1, b: '窑心正在被攻击', s: '快回来守家', say: 'core' }); }
          if (S && !e.dot && seen) {
            const h = V.strike(u, S, e, mine), kind = M.HITK[S.id], c = e.crit ? '#ffc030' : (!e.basic && M.HITC[S.id]) || M.GLOWC[S.id];
            if (hero && (mine || u === me || Math.random() < 0.5)) F.hit(u, S, c, h.lv, kind, mine, !e.basic); if (mine && e.basic) this.ui.hitMark(h.lv);
            // 声音：打击方式一层，被打的东西一层，暴击再加一层
            if (hero && (mine || u === me || h.lv)) { const v = mine ? 1 : u === me ? 0.75 : 0.38; snd(e.basic ? A.HIT[S.id] : h.lv > 2 ? 'heavy' : e.type === 'm' ? 'orb' : 'cut', u, v, h.end ? 0.8 : e.basic ? 1 : 0.86); if (h.end && mine) snd('heavy', u, 0.5, 1.1); if (u.kind === 'tower' || u.kind === 'core') snd('stone', u, v * 0.6); else if (u.kind === 'minion' && mine) snd('clay', u, 0.35, 1.25); if (e.crit) snd('crit', u, v); }
            if (u === me && e.amt > 8) snd('hurt', u, M.clamp(e.amt / u.S.hp * 9, 0.35, 1));
          }
          if (mine && !e.basic && !e.dot && u.kind === 'hero') V.shake = Math.max(V.shake, 0.18);
          if (mine && u.vis[0]) { if (e.dot && e.amt < 25) break; V.text(u, Math.round(e.amt) + (e.crit ? '!' : ''), e.crit ? '#ffc21a' : e.type === 'p' ? '#ffa860' : e.type === 'm' ? '#c08cff' : '#ffffff', e.crit ? 30 : e.dot ? 14 : e.basic ? 21 : 25, { dy: Math.random() * 8, crit: e.crit, dir: Math.sign(u.x - me.x) || 1 }); }
          else if (u === me && e.amt > 8) { V.text(u, '-' + Math.round(e.amt), '#ff5040', 16, { dy: -14 }); if (!e.dot) V.hurt = Math.min(0.55, Math.max(V.hurt || 0, e.amt / u.S.hp * 3.2)); if (S && S.kind === 'tower') V.shake = Math.max(V.shake, 0.3); }
          if (S && S.kind === 'tower' && near(u)) snd('bolt', u, 0.8); break;
        }
        case 'heal': if (e.u === me && !e.quiet && play) V.text(me, '+' + Math.round(e.amt), '#7dff9a', 15, { dy: -4 }); break; case 'gold': if (e.u === me && play && e.amt > 1) { V.text({ x: e.x, z: e.z, kind: '' }, '+' + e.amt, '#ffd84a', 16, { life: 1, dy: 14 }); snd('coin'); } break;
        case 'level': if (e.u === me) snd('level'); if (vis(e.u)) F.fx({ name: 'level', u: e.u }); break; case 'buy': if (e.u === me && !e.sell) snd('buy'); break; case 'recall': if (e.u === me) snd('recall'); break; case 'recallStop': if (e.u === me && play) this.ui.toast('回城被打断'); break; case 'recalled': case 'respawn': if (e.x0 !== undefined && vis({ x: e.x0, z: e.z0 })) F.fx({ name: 'depart', x: e.x0, z: e.z0, team: e.u.team }); if (e.u === me || vis(e.u)) { F.fx({ name: 'revive', x: e.u.x, z: e.u.z }); if (e.u === me && play) snd('level', null, 0.6, 0.8); } break;
        case 'death': if (e.u.kind === 'minion') { const u = e.u, K = u.lastSrc; if (!vis(u)) break; const dx = u.x - (K ? K.x : u.x), dz = u.z - (K ? K.z : u.z), l = Math.hypot(dx, dz); u.ddx = l > 0.05 ? dx / l : 0; u.ddz = l > 0.05 ? dz / l : 0; F.after(0.27, () => { F.shatter(u, u.ddx, u.ddz, K === me); snd('clay', u, K === me ? 1 : 0.4); }); } else if (e.u.kind === 'hero' && vis(e.u)) { snd('die', e.u); F.fx({ name: 'fallen', u: e.u }); if (e.u === me) V.shake = 0.5; } else if (e.u.kind === 'monster' && vis(e.u)) F.fx({ name: 'topple', x: e.u.x, z: e.u.z, r: e.u.epic ? 4 : 1.4 }); break;
        case 'cc': if (e.u === me && play) V.shake = Math.max(V.shake, 0.25); break;
        case 'kill': if (play) this.onKill(e); break; case 'towerDown': if (play) this.coach.hear(`${e.team ? '我方推掉' : '我方丢掉'}了${['上路', '中路', '下路'][e.u.lane] || ''}一座塔`); if (vis(e.u)) { F.boom(e.u.x, e.u.z, 3.8, '#ffb060', '#fff0d0', { fire: 1 }); F.cracks(e.u.x, e.u.z, 4, '#ff9040', 3); V.shake = 0.6; } F.after(1.08, () => { snd('heavy', e.u, 0.9, 0.62); snd('stone', e.u, 0.9, 0.7); }); if (play) { snd('crash'); const us = e.team === 0; this.ui.ann({ foe: !us, b: us ? '摧毁敌方防御塔' : '我方防御塔被摧毁', s: e.u.name, say: us ? 'tower' : 'towerx' }); } break;
        case 'epicSpawn': if (play) { this.coach.hear(M.MONSTER[e.type].name + '出现了'); snd('horn'); this.ui.ann({ b: M.MONSTER[e.type].name + '出现了', s: e.type === 'carp' ? '南侧河道' : '北侧河道', say: e.type + 'Up' }); } break; case 'epicKill': if (play) { const us = e.team === 0; this.coach.hear(`${us ? '对方' : '我方'}打掉了${M.MONSTER[e.type].name}`); snd(us ? 'multi' : 'bad'); this.ui.ann({ foe: !us, l: e.u.id, lr: !us, b: `${us ? '我方' : '敌方'}击败${M.MONSTER[e.type].name}`, s: e.type === 'carp' ? '全队伤害提高 4%' : '全队强化 90 秒，三路出巨俑', say: e.type + (us ? '' : 'x') }); } break; case 'waveFirst': if (play && !sim.practice) { snd('horn'); this.ui.ann({ b: '全军出击', say: 'move' }); } break; case 'buff': if (e.u === me) snd('level'); break;
        case 'over': { for (const t of sim.towers) if (t.kind === 'core' && !t.alive) { V.shake = 0.9; F.boom(t.x, t.z, 7, '#ffe0a0', '#ffffff'); F.fx({ name: 'eruption', x: t.x, z: t.z, r: 6 }); V.free = { x: t.x, z: t.z }; } if (play) { snd('crash'); const at = M.map.core[1 - e.win]; for (const [t, n, v] of [[0.42, 'boom', 0.6], [0.85, 'boom', 0.65], [1.28, 'boom', 0.7], [1.7, 'crash', 1]]) F.after(t, () => snd(n, at, v)); this.finish(e.win === 0); V.free = { x: M.map.core[1 - e.win].x, z: 0 }; } break; }
      }
      sim.events.length = 0;
    }
    onKill(e) {
      const me = this.me, u = e.u, k = e.k; this.ui.feed(k, u); this.coach.hear(`${k ? k.name : '小兵或塔'}击败了${u.name}`); const foe = u.team === 0; if (this.sim.practice) return; const who = (h) => (h === me ? '你' : h.name); if (!k) { this.ui.ann({ foe, b: `${who(u)}被击败`, r: u.id, rr: !foe }); return; }
      const multi = ['', '', '双杀', '三杀', '四杀', '五杀'][Math.min(5, e.multi)]; const st = e.streak >= 7 ? '登峰造极' : e.streak >= 5 ? '出神入化' : e.streak >= 3 ? '势不可挡' : ''; const b = multi || (e.fb ? '首杀' : e.ended >= 3 ? '终结' : st || (k === me ? '你击败了敌人' : u === me ? '你被击败了' : '击败')); const s = e.ace ? '团灭' : `${who(k)} 击败 ${who(u)}`; this.ui.ann({ foe, l: k.id, lr: k.team === 1, r: u.id, rr: u.team === 1, b, s, say: ['', '', 'double', 'triple', 'quad', 'penta'][Math.min(5, e.multi)] || (e.fb ? (foe ? 'firstx' : 'first') : e.ace ? (foe ? 'aced' : 'ace') : e.ended >= 3 ? 'ended' : u === me ? 'dead' : e.streak >= 7 ? 'spree3' : e.streak >= 5 ? 'spree2' : e.streak >= 3 ? 'spree' : k === me ? 'kill' : null) }); A.play(k === me ? (e.multi > 1 ? 'multi' : 'kill') : u === me ? 'bad' : foe ? 'die' : 'kill');
      if (u === me) { const c = e.k; this.view.watch = c && c.alive ? null : null; }
    }

    loop(t) {
      requestAnimationFrame((q) => this.loop(q)); if (this.hidden || this.lost) return; const dt = Math.min(0.1, (t - (this.last || t)) / 1000); this.last = t; this.frame(dt);
    }
    frame(dt) {
      if (this.state === 'pick' || this.state === 'home') { // 英雄站在界面留出的空当里：首页在按钮右边，选人页在名单和说明之间
        const U = this.W / this.u, S = this.safe, home = this.state === 'home', l = S.l + 163, w = U - S.r - 350 - l, ox = home ? M.clamp((S.l + 430 + U) / 2 / U - 0.53, 0.17, 0.25) : (l + w / 2 + M.clamp((w - 250) * 0.6, 0, 70)) / U - 0.5; this.view.renderShow(dt, ox, home ? 0.0 : -0.03, home ? 1.12 : 1); return; }
      const run = !this.paused && this.state !== 'end'; const sim = this.sim; const A1 = this.input.tick(dt);
      if (run) { this.acc += Math.min(dt, 0.1); let n = 0; while (this.acc >= sim.dt && n < 4) { sim.step(); this.acc -= sim.dt; n++; } if (n === 4) this.acc = 0; this.drain(); if (this.state === 'play' && !this.ended) this.coach.tick(sim); }
      if (this.state === 'play') { const me = this.me; if (this.save.autoLv) M.AI.levels(sim, me); if (this.save.autoBuy && me.gold > 220 && sim.frame % 15 === 0) { const n = sim.nextBuy(me); if (n && n.ok) sim.buy(me, n.id); } const heat = sim.heroes.some((h) => h.team && h.alive && h.vis[0] && M.dist(h, me) < 11); this.calm = heat ? 4 : Math.max(0, (this.calm || 0) - dt); A.mode(this.ended ? 'menu' : this.calm > 0 ? 'fight' : 'play'); }
      this.view.render(this.paused ? 0.0001 : dt, this.acc / sim.dt, { aim: A1, play: this.state === 'play', hide: this.state === 'end', target: this.state === 'play' && this.me.target && this.me.target.alive ? this.me.target : null, lastHit: this.state === 'play' && this.save.lastHit, reach: this.save.reach }); if (this.state === 'play') this.ui.update(dt);
    }
  }
  const app = (G.app = new App()); app.boot().catch((e) => { $('#boottip').textContent = '加载失败：' + e.message; console.error(e); });
})(window);
