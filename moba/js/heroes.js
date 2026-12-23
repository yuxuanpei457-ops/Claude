// 十位匠人英雄。每个技能的数值写在 v(lv) 里，说明文字和实际伤害用同一份数。
// aim: 'dir' 方向 | 'point' 落点 | 'self' 立即。ai 字段告诉电脑怎么用这个技能。
(function (G) {
  const M = (G.M = G.M || {});
  const hyp = M.hyp;
  const { map } = M;
  const up = (a, b) => (l) => Math.round(a + b * (l - 1));
  const PI = Math.PI;
  const slowOf = (src, t, sl) => ({ k: 'slow_' + src.id, t, slow: sl, src });
  const hitAll = (S, u, L, dmg, type, f) => { for (const t of L) { S.hurt(u, t, dmg, type, { skill: true }); if (f && t.alive) f(t); } };
  const creepMul = (t) => (t.kind === 'hero' ? 1 : 0.8);

  M.HEROES = {
    // ———————— 坦克 ————————
    taoyuan: {
      name: '陶垣', title: '筑窑人', role: 'tank', lane: 'sup', diff: 1, spell: 'mend', range: 1.7, r: 0.62, color: '#c9764a',
      lore: '砌了四十年的窑，身上的泥一层叠一层，烧成了谁也敲不碎的壳。',
      base: { hp: 3500, mp: 480, ad: 162, arm: 125, mr: 60, as: 0.78, ms: 3.75, hpr: 62, mpr: 17 }, grow: { hp: 285, mp: 80, ad: 11, arm: 21, mr: 9, as: 0.015 },
      build: ['b_arm', 'drum', 'cracked', 'charmrobe', 'kintsugi', 'ember'],
      passive: { name: '层釉', icon: 'glaze', desc: '每受到 6 次伤害结成一层釉，获得相当于 7% 最大生命的护盾，持续 4 秒（5 秒冷却）。' },
      onDamaged(S, u, src, amt) { u.st.gl = (u.st.gl || 0) + 1; if (u.st.gl >= 6 && S.time > (u.st.glt || 0)) { u.st.gl = 0; u.st.glt = S.time + 5; S.buff(u, { k: 'glaze', t: 4, shield: u.S.hp * 0.07, vis: 'glaze' }); } return amt; },
      skills: [
        { name: '掷泥', icon: 'mud', aim: 'point', range: 7, radius: 2, cast: 0.22, cd: [9, 6.5], mp: [55, 80], max: 6, v: up(280, 65), ai: { use: 'poke', cc: 1 },
          desc: (l, u) => `抛出一团湿泥，造成 ${M.val(280, 65, l, u, 0, 0, 0.03)} 法术伤害，并留下持续 2.5 秒的泥沼，泥沼里的敌人减速 45%。`,
          fire(S, u, A, l) { S.fx('lob', { by: u, x: u.x, z: u.z, x2: A.x, z2: A.z, t: 0.45, vis: 'mud', team: u.team }); const d = this.v(l) + u.S.hp * 0.03; S.after(0.45, () => { hitAll(S, u, S.foes(u.team, A.x, A.z, 2), d, 'm'); S.zone(u, { x: A.x, z: A.z, r: 2, t: 2.5, every: 0.25, first: true, vis: 'mud', tick: (q, z) => { for (const t of q.foes(u.team, z.x, z.z, z.r)) q.buff(t, slowOf(u, 0.5, 0.45)); } }); }); } },
        { name: '转坯', icon: 'wheel', aim: 'dir', range: 6, width: 1.1, cast: 0.15, cd: [13, 9], mp: [60, 90], max: 6, v: up(320, 70), ai: { use: 'engage', cc: 1, dash: 1 },
          desc: (l, u) => `像陶轮一样旋转冲锋，撞飞第一个英雄并把他推到终点，造成 ${M.val(320, 70, l, u, 0, 0, 0.04)} 物理伤害；撞到小兵只会推开。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.hp * 0.04; S.buff(u, { k: 'spin', t: 0.45, vis: 'spin' }); S.dash(u, { dx: A.dx, dz: A.dz, dist: 6, speed: 17, w: 1, onHit: (q, me, t) => { q.hurt(me, t, d, 'p', { skill: true }); if (t.kind === 'hero') { q.knock(t, me, A.dx, A.dz, 1.6, 0.75); me.dash && (me.dash.left = Math.min(me.dash.left, 0.8)); q.fx('impact', { by: u, x: t.x, z: t.z, r: 1.6 }); q.ev('shake', { x: me.x, z: me.z, a: 0.25 }); return; } q.knock(t, me, -A.dz * (q.rand() < 0.5 ? 1 : -1), A.dx, 1, 0.4); } }); } },
        { name: '开窑', icon: 'kiln', aim: 'self', radius: 4.6, cast: 0.4, firm: true, cd: [48, 36], mp: [110, 140], max: 3, v: up(450, 200), ai: { use: 'aoe', r: 4.2, n: 2, cc: 1, ult: 1 },
          desc: (l, u) => `在身边筑起一座窑，把敌人拉向中心；1 秒后开窑，造成 ${M.val(450, 200, l, u, 0, 0, 0.06)} 法术伤害并击飞 1 秒。期间自身减伤 30%。`,
          fire(S, u, A, l) { const x = u.x, z = u.z, d = this.v(l) + u.S.hp * 0.06; S.buff(u, { k: 'kilnarm', t: 2, s: { dr: 0.3 } }); S.zone(u, { x, z, r: 4.6, t: 1, every: 0.1, vis: 'kilnult', tick: (q, zn) => { for (const t of q.foes(u.team, x, z, 4.6)) { q.buff(t, slowOf(u, 0.3, 0.5)); if (t.epic || t.kind !== 'hero' && t.kind !== 'minion') continue; const dx = x - t.x, dz = z - t.z, L = hyp(dx, dz); if (L > 1) { t.x += dx / L * 0.2; t.z += dz / L * 0.2; map.resolve(t, t.r * 0.8); } } }, onEnd: (q) => { q.fx('eruption', { by: u, x, z, r: 4.6 }); q.ev('shake', { x, z, a: 0.5 }); hitAll(q, u, q.foes(u.team, x, z, 4.6), d, 'm', (t) => q.knock(t, u, 0, 0, 0, 1)); } }); } },
      ],
    },
    // ———————— 辅助 ————————
    lingshuang: {
      name: '铃霜', title: '铸钟师', role: 'support', lane: 'sup', diff: 1, spell: 'mend', range: 6, color: '#8fd6e8', proj: 'note', projSpeed: 14, basicType: 'm',
      lore: '她铸的钟只响三声：一声唤醒，一声护佑，最后一声让世界安静。',
      base: { hp: 3050, mp: 620, ad: 155, arm: 88, mr: 58, as: 0.78, ms: 3.7, mpr: 24 }, grow: { hp: 175, mp: 110, ad: 9, arm: 13, mr: 8, as: 0.012 },
      build: ['b_cd', 'drum', 'chime', 'wellspring', 'frostpot', 'charmrobe'],
      passive: { name: '余韵', icon: 'note', desc: '技能命中敌人或帮助队友时，自己和附近生命最低的队友回复 60（+15% 法术攻击）生命，每秒最多触发一次。' },
      onSkillHit(S, u) { M.HEROES.lingshuang.echo(S, u); },
      echo(S, u) { if (S.time < (u.st.ec || 0)) return; u.st.ec = S.time + 1; const a = 60 + u.lv * 6 + u.S.ap * 0.15; S.heal(u, a, u, true); const L = S.allies(u.team, u.x, u.z, 8, true).filter((q) => q !== u).sort((p, q) => p.hp / p.S.hp - q.hp / q.S.hp); if (L[0]) S.heal(L[0], a, u); },
      skills: [
        { name: '清音', icon: 'wave', aim: 'dir', range: 8, width: 1.3, cast: 0.2, cd: [8, 5.5], mp: [60, 90], max: 6, v: up(330, 75), ai: { use: 'poke' },
          desc: (l, u) => `敲出一道音浪，对经过的敌人造成 ${M.val(330, 75, l, u, 0, 0.55)} 法术伤害并减速 30%，为经过的队友回复 ${M.val(140, 40, l, u, 0, 0.3)} 生命。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.55, h = 140 + 40 * (l - 1) + u.S.ap * 0.3, done = new Set([u]); S.shoot(u, { dx: A.dx, dz: A.dz, speed: 15, range: 8, w: 1.1, pierce: true, vis: 'wave', onHit: (q, t) => { q.hurt(u, t, d, 'm', { skill: true }); q.buff(t, slowOf(u, 1.2, 0.3)); }, onMove: (q, p) => { for (const f of q.allies(u.team, p.x, p.z, 1.3, true)) if (!done.has(f)) { done.add(f); q.heal(f, h, u); M.HEROES.lingshuang.echo(q, u); } } }); } },
        { name: '护钟', icon: 'bell', aim: 'self', radius: 7, cast: 0.1, mobile: 1, cd: [14, 10], mp: [80, 110], max: 6, v: up(380, 90), ai: { use: 'shield' },
          desc: (l, u) => `为自己和 7 米内生命最低的队友罩上铜钟，抵挡 ${M.val(380, 90, l, u, 0, 0.6)} 伤害并提速 25%，持续 3 秒；护盾结束时钟声震开敌人，造成一半数值的法术伤害。`,
          fire(S, u, A, l) { const s = this.v(l) + u.S.ap * 0.6; const L = S.allies(u.team, u.x, u.z, 7, true).filter((q) => q !== u).sort((p, q) => p.hp / p.S.hp - q.hp / q.S.hp).slice(0, 1).concat([u]); for (const t of L) { S.buff(t, { k: 'bell', t: 3, shield: s, vis: 'bell', haste: 0.25, onEnd: (q, w) => { if (!w.alive) return; q.fx('ring', { by: u, x: w.x, z: w.z, r: 2.8, team: u.team }); hitAll(q, u, q.foes(u.team, w.x, w.z, 2.8), s * 0.5, 'm'); } }); } M.HEROES.lingshuang.echo(S, u); } },
        { name: '定音', icon: 'gong', aim: 'point', range: 8, radius: 3.6, cast: 0.3, cd: [60, 46], mp: [130, 160], max: 3, v: up(500, 200), ai: { use: 'aoe', r: 3.4, n: 2, cc: 1, ult: 1 },
          desc: (l, u) => `一口巨钟从天而降，0.7 秒后落地，造成 ${M.val(500, 200, l, u, 0, 0.7)} 法术伤害，中心眩晕 1.4 秒，边缘沉默并减速 1.4 秒。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.7; S.fx('warn', { by: u, x: A.x, z: A.z, r: 3.6, t: 0.7, team: u.team }); S.fx('bigbell', { by: u, x: A.x, z: A.z, t: 0.7 }); S.after(0.7, () => { S.fx('impact', { by: u, x: A.x, z: A.z, r: 3.6 }); S.ev('shake', { x: A.x, z: A.z, a: 0.5 }); hitAll(S, u, S.foes(u.team, A.x, A.z, 3.6), d, 'm', (t) => { const c = hyp(t.x - A.x, t.z - A.z) < 2.2 + t.r; S.buff(t, { cc: c ? 'stun' : 'silence', t: 1.4, src: u }); if (!c) S.buff(t, slowOf(u, 1.4, 0.4)); }); }); } },
      ],
    },
    // ———————— 战士 ————————
    tieyun: {
      name: '铁昀', title: '锻星匠', role: 'fighter', lane: 'top', diff: 1, spell: 'reap', range: 1.9, r: 0.58, color: '#e2633a',
      lore: '师父说好铁要趁热。他便一路打，一路把自己烧得更热。',
      base: { hp: 3500, mp: 470, ad: 176, arm: 118, mr: 58, as: 0.82, ms: 3.8, hpr: 60 }, grow: { hp: 238, mp: 60, ad: 14, arm: 17, mr: 8, as: 0.02 },
      build: ['quench', 'b_arm', 'frostaxe', 'cracked', 'awlking', 'kintsugi'],
      passive: { name: '趁热', icon: 'heat', desc: '技能每命中一次敌人，锤子升温一层（最多 3 层）。满 3 层后，下一次普攻额外造成 120（+60% 额外物攻）加目标最大生命 5% 的伤害，并回复自身 8% 最大生命。' },
      onSkillHit(S, u, t) { if (S.time < (u.st.ht || 0)) return; u.st.ht = S.time + 0.2; S.buff(u, { k: 'heat', t: 8, max: 3, vis: 'heat' }); },
      afterBasic(S, u, t) { const b = S.has(u, 'heat'); if (b && b.stacks >= 3) { S.unbuff(u, 'heat'); S.fx('spark', { by: u, x: t.x, z: t.z, big: 1 }); S.heal(u, u.S.hp * 0.08, u); if (t.alive) S.hurt(u, t, 120 + u.S.bad * 0.6 + (t.kind === 'hero' ? t.S.hp * 0.05 : 100), 'p', { proc: true }); } },
      skills: [
        { name: '重锻', icon: 'hammer', aim: 'dir', range: 3.4, angle: 0.75, cast: 0.28, cd: [5.5, 3.8], mp: [35, 50], max: 6, v: up(310, 68), ai: { use: 'melee', r: 3.2 },
          desc: (l, u) => `抡锤砸向前方扇形区域，造成 ${M.val(310, 68, l, u, 0.95)} 物理伤害并减速 35%，持续 1.2 秒。`,
          fire(S, u, A, l) { S.fx('slam', { by: u, x: u.x + A.dx * 1.9, z: u.z + A.dz * 1.9, dx: A.dx, dz: A.dz, r: 3.4, team: u.team }); S.ev('shake', { x: u.x, z: u.z, a: 0.14 }); hitAll(S, u, S.cone(u, A.dx, A.dz, 3.4, 0.75), this.v(l) + u.S.bad * 0.95, 'p', (t) => S.buff(t, slowOf(u, 1.2, 0.35))); } },
        { name: '鼓风', icon: 'bellows', aim: 'dir', range: 4.6, width: 1, cast: 0.05, cd: [11, 8], mp: [45, 60], max: 6, v: up(180, 45), ai: { use: 'engage', dash: 1 },
          desc: (l, u) => `借风箱之力向前突进，对沿途敌人造成 ${M.val(180, 45, l, u, 0.6)} 物理伤害，并获得 ${M.val(260, 60, l, u, 0, 0, 0.05)} 护盾，持续 3 秒。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.6; S.buff(u, { k: 'bellow', t: 3, shield: 260 + 60 * (l - 1) + u.S.hp * 0.05, vis: 'fireshield' }); S.fx('dashfire', { by: u, u }); S.dash(u, { dx: A.dx, dz: A.dz, dist: 4.6, speed: 19, w: 0.9, onHit: (q, me, t) => { q.hurt(me, t, d, 'p', { skill: true }); } }); } },
        { name: '锻天', icon: 'anvil', aim: 'point', range: 7, radius: 2.7, cast: 0.18, cd: [50, 38], mp: [90, 110], max: 3, v: up(420, 180), ai: { use: 'engage', r: 2.4, cc: 1, ult: 1, dash: 1, kill: 1 },
          desc: (l, u) => `高高跃起砸向目标区域，造成 ${M.val(420, 180, l, u, 1.1)} 物理伤害，目标每损失 1% 生命伤害提高 0.8%，并眩晕 1 秒。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 1.1; const D = Math.max(0.5, A.d), T = 0.5; S.buff(u, { k: 'leap', t: T, untar: true, vis: 'leap', dur0: T }); S.fx('warn', { by: u, x: A.x, z: A.z, r: 2.7, t: T, team: u.team }); S.dash(u, { dx: A.dx, dz: A.dz, dist: D, speed: D / T, wall: true, onEnd: (q, me) => { q.unbuff(me, 'leap'); q.fx('eruption', { by: u, x: me.x, z: me.z, r: 2.7 }); q.ev('shake', { x: me.x, z: me.z, a: 0.5 }); for (const t of q.foes(me.team, me.x, me.z, 2.7)) { q.hurt(me, t, d * (1 + 0.8 * (1 - t.hp / t.S.hp)), 'p', { skill: true }); q.buff(t, { cc: 'stun', t: 1, src: me }); } } }); } },
      ],
    },
    zuichuan: {
      name: '醉川', title: '酿酒翁', role: 'fighter', lane: 'top', diff: 2, spell: 'haste', range: 1.8, r: 0.6, color: '#d9a13b',
      lore: '酒越烈，步子越歪；步子越歪，越没人打得中他。',
      base: { hp: 3400, mp: 420, ad: 170, arm: 100, mr: 60, as: 0.85, ms: 3.8, hpr: 66 }, grow: { hp: 245, mp: 58, ad: 13, arm: 16, mr: 8, as: 0.022 },
      build: ['rainbow', 'b_arm', 'dusk', 'mound', 'frostaxe', 'charmrobe'],
      passive: { name: '微醺', icon: 'gourd', desc: '生命越低越清醒：每损失 10% 生命，减伤 2.5% 并提高 4% 攻击速度。' },
      tick(S, u) { const n = Math.floor((1 - u.hp / u.S.hp) * 10); if (n !== u.st.dk) { u.st.dk = n; const b = S.has(u, 'drunk'); if (b) u.buffs.splice(u.buffs.indexOf(b), 1); if (n > 0) u.buffs.push({ k: 'drunk', t: 1e9, dur: 1e9, perm: 1, stacks: n, s: { dr: 0.025, as: 0.04 } }); S.recalc(u); } },
      init(S, u) { u.st.dk = -1; },
      skills: [
        { name: '泼醅', icon: 'splash', aim: 'dir', range: 4.8, angle: 0.55, cast: 0.2, cd: [8, 5.5], mp: [45, 60], max: 6, v: up(230, 55), ai: { use: 'melee', r: 4.4 },
          desc: (l, u) => `喷出烈酒并点燃，对前方扇形造成 ${M.val(230, 55, l, u, 0.75)} 物理伤害，随后 3 秒每秒灼烧 ${M.val(50, 15, l, u, 0.12)} 法术伤害。`,
          fire(S, u, A, l) { S.fx('firebreath', { by: u, x: u.x, z: u.z, dx: A.dx, dz: A.dz, r: 4.8, team: u.team }); const b = 50 + 15 * (l - 1) + u.S.bad * 0.12; hitAll(S, u, S.cone(u, A.dx, A.dz, 4.8, 0.55), this.v(l) + u.S.bad * 0.75, 'p', (t) => S.dot(u, t, 'wine', 3, b, 'm', 'fire')); } },
        { name: '踉跄', icon: 'steps', aim: 'dir', range: 3.4, width: 1, cast: 0, inDash: false, cd: [12, 8.5], mp: [40, 55], max: 6, v: up(150, 35), ai: { use: 'engage', dash: 1 },
          desc: (l, u) => `向前踉跄一段并撞伤沿途敌人，造成 ${M.val(150, 35, l, u, 0.5)} 物理伤害。5 秒内可再用两次，第三次击飞敌人 0.6 秒。`,
          fire(S, u, A, l) { const n = (S.time < (u.st.stT || 0) ? u.st.stN || 0 : 0) + 1; u.st.stN = n; u.st.stT = S.time + 5; if (n < 3) { (u.st.alt = u.st.alt || {})[1] = { ...this, name: '踉跄·' + '一二三'[n], isAlt: 1 }; const tag = (u.st.stTag = (u.st.stTag || 0) + 1); S.after(5, () => { if (u.st.stTag === tag && u.st.alt) u.st.alt[1] = null; }); } else { u.st.stN = 0; u.st.stTag++; }
            const d = this.v(l) + u.S.bad * 0.5; S.fx('dashwine', { by: u, u, n }); S.dash(u, { dx: A.dx, dz: A.dz, dist: 3.4, speed: 16, w: 1, onHit: (q, me, t) => { q.hurt(me, t, d, 'p', { skill: true }); if (n === 3) q.knock(t, me, 0, 0, 0, 0.6); } }); } },
        { name: '千杯', icon: 'jar', aim: 'self', radius: 3, cast: 0.25, cd: [55, 42], mp: [80, 100], max: 3, v: up(300, 130), ai: { use: 'brawl', ult: 1 },
          desc: (l, u) => `痛饮一坛，震伤周围敌人造成 ${M.val(300, 130, l, u, 0.7)} 物理伤害，7 秒内攻速提高 40%、吸血提高 20%、移速提高 20%，并立刻回复 12% 最大生命，普攻带溅射。`,
          fire(S, u, A, l) { S.fx('ring', { by: u, x: u.x, z: u.z, r: 3, team: u.team, c: '#ffb648' }); hitAll(S, u, S.foes(u.team, u.x, u.z, 3), this.v(l) + u.S.bad * 0.7, 'p', (t) => S.buff(t, slowOf(u, 1, 0.4))); S.heal(u, u.S.hp * 0.12, u); S.buff(u, { k: 'qianbei', t: 7, haste: 0.2, s: { as: 0.4, ls: 0.2 }, vis: 'big' }); } },
      ],
      afterBasic(S, u, t) { if (S.has(u, 'qianbei')) for (const q of S.foes(u.team, t.x, t.z, 1.8)) if (q !== t) S.hurt(u, q, u.S.ad * 0.4, 'p', { proc: true }); },
    },
    // ———————— 刺客 ————————
    caiyue: {
      name: '裁月', title: '剪纸客', role: 'assassin', lane: 'jg', diff: 3, spell: 'smite', range: 1.7, color: '#e84a5f',
      lore: '一张红纸对折三次，剪开便是三个她。真的那个，在你背后。',
      base: { hp: 3000, mp: 420, ad: 174, arm: 92, mr: 55, as: 0.88, ms: 3.95, hpr: 50 }, grow: { hp: 195, mp: 58, ad: 15, arm: 14, mr: 7, as: 0.022 },
      build: ['bellseed', 'huntblade', 'b_arm', 'hairpin', 'awlking', 'thunder', 'kintsugi'],
      passive: { name: '背影', icon: 'fold', desc: '从背后攻击目标时，普攻和技能额外造成 12% 伤害。击杀或助攻英雄后，「裁纸」立即冷却完毕。' },
      back(u, t) { const x = u.x - t.x, z = u.z - t.z, l = hyp(x, z) || 1; return (x * Math.sin(t.face) + z * Math.cos(t.face)) / l < -0.2 ? 1.12 : 1; },
      basic(S, u, t, a) { return a * this.back(u, t); },
      onKill(S, u, t) { if (t.kind === 'hero') u.cd[0] = 0; },
      skills: [
        { name: '裁纸', icon: 'scissor', aim: 'dir', range: 5, width: 1, cast: 0, cd: [10, 7], mp: [45, 55], max: 6, v: up(250, 55), ai: { use: 'engage', dash: 1, reset: 1 },
          desc: (l, u) => `挥剪向前突进，对沿途敌人造成 ${M.val(250, 55, l, u, 0.9)} 物理伤害。命中英雄后 4 秒内可以再用一次。`,
          fire(S, u, A, l, again) { const d = this.v(l) + u.S.bad * 0.9, H = M.HEROES.caiyue, alt = this.isAlt; let got = false; S.fx('dashcut', { by: u, u }); S.dash(u, { dx: A.dx, dz: A.dz, dist: 5, speed: 24, w: 0.9, onHit: (q, me, t) => { q.hurt(me, t, d * H.back(me, t), 'p', { skill: true }); q.fx('cut', { by: u, x: t.x, z: t.z, dx: A.dx, dz: A.dz }); if (t.kind === 'hero' && !got && !alt) { got = true; (u.st.alt = u.st.alt || {})[0] = { ...this, isAlt: 1, name: '再裁' }; const tag = (u.st.cz = (u.st.cz || 0) + 1); q.after(4, () => { if (u.st.cz === tag && u.st.alt) u.st.alt[0] = null; }); } } }); } },
        { name: '纸鹤', icon: 'crane', aim: 'dir', range: 7.5, width: 0.8, cast: 0.15, cd: [9, 6.5], mp: [50, 65], max: 6, v: up(210, 50), ai: { use: 'poke' },
          desc: (l, u) => `放出一只纸鹤，飞到尽头再折返，每次穿过造成 ${M.val(210, 50, l, u, 0.7)} 物理伤害并减速 30%。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.7; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 15, range: 7.5, w: 0.8, pierce: true, back: true, hold: 0.15, vis: 'crane', onHit: (q, t) => { q.hurt(u, t, d, 'p', { skill: true }); q.buff(t, slowOf(u, 1, 0.3)); } }); } },
        { name: '叠影', icon: 'paperman', aim: 'self', radius: 3.4, cast: 0.05, cd: [48, 36], mp: [80, 100], max: 3, v: up(400, 170), ai: { use: 'engage', self: 1, ult: 1, kill: 1, esc: 1 },
          desc: (l, u) => `把自己折成纸片，1.1 秒内无法被选中且移速提高 60%；展开时剪碎周围，造成 ${M.val(400, 170, l, u, 1.2)} 物理伤害，生命低于 35% 的目标承受 1.5 倍伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 1.2, H = M.HEROES.caiyue; u.buffs = u.buffs.filter((b) => !b.slow); S.fx('fold', { by: u, x: u.x, z: u.z, team: u.team }); S.buff(u, { k: 'paper', t: 1.1, untar: true, haste: 0.6, vis: 'paper', onEnd: (q, me) => { if (!me.alive) return; q.fx('thousand', { by: u, x: me.x, z: me.z, r: 3.4 }); q.ev('shake', { x: me.x, z: me.z, a: 0.3 }); for (const t of q.foes(me.team, me.x, me.z, 3.4)) q.hurt(me, t, d * H.back(me, t) * (t.hp < t.S.hp * 0.35 ? 1.5 : 1), 'p', { skill: true }); } }); } },
      ],
    },
    xiuli: {
      name: '绣离', title: '飞针女', role: 'assassin', lane: 'jg', diff: 3, spell: 'smite', range: 1.8, color: '#b25bd6',
      lore: '她能把山河绣进方帕，也能把两个陌生人的命，缝在同一根线上。',
      base: { hp: 3050, mp: 430, ad: 170, arm: 90, mr: 56, as: 0.9, ms: 3.9, hpr: 52 }, grow: { hp: 200, mp: 60, ad: 14.5, arm: 14, mr: 7, as: 0.026 },
      build: ['bellseed', 'huntblade', 'b_as', 'dusk', 'hairpin', 'awlking', 'kintsugi'],
      passive: { name: '留针', icon: 'needle', desc: '技能在目标身上留下绣针，最多 5 枚。普攻引爆所有绣针，每枚造成 30 到 58（随等级，+12% 额外物攻）真实伤害，并回复等量生命。' },
      pin(S, u, t, n) { for (let i = 0; i < n; i++) S.buff(t, { k: 'pin' + u.idx, t: 6, max: 5, src: u, vis: 'pin' }); },
      afterBasic(S, u, t) { const k = 'pin' + u.idx, b = S.has(t, k); if (!b || !t.alive) return; S.unbuff(t, k); const d = b.stacks * (28 + u.lv * 2 + u.S.bad * 0.12); S.fx('pins', { by: u, x: t.x, z: t.z, n: b.stacks }); S.hurt(u, t, d, 't', { proc: true }); S.heal(u, d, u); },
      skills: [
        { name: '飞针', icon: 'needles', aim: 'dir', range: 6.5, width: 0.5, cast: 0.12, cd: [6.5, 4], mp: [40, 50], max: 6, v: up(145, 30), ai: { use: 'poke' },
          desc: (l, u) => `甩出三枚绣针，每枚造成 ${M.val(145, 30, l, u, 0.42)} 物理伤害并留针，近距离三枚可命中同一目标。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.42, a = Math.atan2(A.dx, A.dz), H = M.HEROES.xiuli; for (let i = -1; i <= 1; i++) S.shoot(u, { dx: Math.sin(a + i * 0.13), dz: Math.cos(a + i * 0.13), speed: 22, range: 6.5, w: 0.4, vis: 'needle', onHit: (q, t) => { q.hurt(u, t, d * creepMul(t), 'p', { skill: true }); H.pin(q, u, t, 1); } }); } },
        { name: '穿线', icon: 'thread', aim: 'dir', range: 7, width: 0.6, cast: 0.15, cd: [12, 8.5], mp: [50, 60], max: 6, v: up(200, 50), ai: { use: 'engage', dash: 1, line: 1 },
          desc: (l, u) => `掷出系着丝线的长针，命中第一个敌人造成 ${M.val(200, 50, l, u, 0.7)} 物理伤害并留 2 针，随即把自己拉到目标身后；命中野怪或英雄时返还一半冷却。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.7, H = M.HEROES.xiuli; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 24, range: 7, w: 0.55, vis: 'thread', onHit: (q, t) => { q.hurt(u, t, d, 'p', { skill: true }); H.pin(q, u, t, 2); if (t.kind !== 'minion') u.cd[1] *= 0.5; if (!u.alive || q.stunned(u) || q.cc(u, 'root')) return; const dx = t.x - u.x, dz = t.z - u.z, D = hyp(dx, dz) + 0.9; q.fx('dashcut', { by: u, u, c: '#c98cff' }); q.dash(u, { dx, dz, dist: D, speed: 26, wall: true, onEnd: (w, me) => { me.face = Math.atan2(-dx, -dz); if (me.alive && t.alive) me.target = t; } }); } }); } },
        { name: '锦绣', icon: 'web', aim: 'self', radius: 5, cast: 0.3, cd: [50, 38], mp: [80, 100], max: 3, v: up(380, 160), ai: { use: 'aoe', r: 4.4, n: 1, cc: 1, ult: 1, kill: 1 },
          desc: (l, u) => `把周围 5 米的敌人全部缝住：造成 ${M.val(380, 160, l, u, 1)} 物理伤害、留 3 针并定身 1.2 秒，自身攻速提高 50%，持续 4 秒。`,
          fire(S, u, A, l) { const H = M.HEROES.xiuli, L = S.foes(u.team, u.x, u.z, 5, { vis: true }); S.fx('embroider', { by: u, x: u.x, z: u.z, r: 5, pts: L.map((t) => ({ x: t.x, z: t.z })) }); hitAll(S, u, L, this.v(l) + u.S.bad, 'p', (t) => { H.pin(S, u, t, 3); S.buff(t, { cc: 'root', t: 1.2, src: u, vis: 'root' }); }); S.buff(u, { k: 'jinxiu', t: 4, s: { as: 0.5 } }); } },
      ],
    },
    // ———————— 法师 ————————
    yanqiu: {
      name: '砚秋', title: '泼墨生', role: 'mage', lane: 'mid', diff: 2, spell: 'blink2', range: 6.2, color: '#5b6b8c', proj: 'ink', projSpeed: 15,
      lore: '他只画山水，从不画人。因为画里的人，最后都没走出来。',
      base: { hp: 2950, mp: 640, ad: 158, arm: 82, mr: 56, as: 0.78, ms: 3.7, mpr: 26 }, grow: { hp: 165, mp: 115, ad: 9, arm: 12, mr: 7, as: 0.012 },
      build: ['qin', 'b_mp', 'chime', 'crackle', 'myriad', 'lampeater'],
      passive: { name: '积墨', icon: 'ink', desc: '技能命中叠加一层墨迹，第三层时墨迹爆开，造成 180（+30% 法术攻击）法术伤害并减速 50%，持续 1 秒。' },
      onSkillHit(S, u, t) { const k = 'ink' + u.idx, b = S.has(t, k); if (b && b.stacks >= 2) { S.unbuff(t, k); S.fx('inkburst', { by: u, x: t.x, z: t.z }); S.hurt(u, t, 180 + u.lv * 12 + u.S.ap * 0.3, 'm', { proc: true }); S.buff(t, slowOf(u, 1, 0.5)); } else S.buff(t, { k, t: 5, max: 3, src: u, vis: 'ink' }); },
      skills: [
        { name: '泼墨', icon: 'inkline', aim: 'dir', range: 8.5, width: 0.9, cast: 0.22, cd: [6, 4], mp: [60, 95], max: 6, v: up(380, 85), ai: { use: 'poke' },
          desc: (l, u) => `泼出一道墨痕，对直线上的敌人造成 ${M.val(380, 85, l, u, 0, 0.7)} 法术伤害，墨痕停留 1.2 秒后再次爆开，造成 35% 伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.7, x0 = u.x, z0 = u.z, x1 = u.x + A.dx * 8.5, z1 = u.z + A.dz * 8.5; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 22, range: 8.5, w: 0.8, pierce: true, vis: 'inkline', onHit: (q, t) => q.hurt(u, t, d * (t.kind === 'hero' ? 1 : 0.9), 'm', { skill: true }) }); S.fx('inktrail', { by: u, x: x0, z: z0, x2: x1, z2: z1, t: 1.3, w: 0.9 }); S.after(1.3, () => { S.fx('inkpop', { by: u, x: x0, z: z0, x2: x1, z2: z1 }); hitAll(S, u, S.lineFoes(u.team, x0, z0, x1, z1, 0.8), d * 0.35, 'm'); }); } },
        { name: '圈点', icon: 'circle', aim: 'point', range: 8, radius: 2.3, cast: 0.2, cd: [12, 9], mp: [80, 110], max: 6, v: up(320, 70), ai: { use: 'ccfirst', cc: 1 },
          desc: (l, u) => `在地上画一个圈，0.6 秒后收笔，造成 ${M.val(320, 70, l, u, 0, 0.55)} 法术伤害并眩晕 1.1 秒。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.55; S.fx('warn', { by: u, x: A.x, z: A.z, r: 2.3, t: 0.6, team: u.team, ink: 1 }); S.after(0.6, () => { S.fx('inkburst', { by: u, x: A.x, z: A.z, r: 2.3 }); hitAll(S, u, S.foes(u.team, A.x, A.z, 2.3), d, 'm', (t) => S.buff(t, { cc: 'stun', t: 1.1, src: u })); }); } },
        { name: '山河卷', icon: 'scroll', aim: 'dir', range: 11, width: 2, cast: 0.35, cd: [46, 34], mp: [130, 170], max: 3, v: up(260, 95), ai: { use: 'line', ult: 1, kill: 1 },
          desc: (l, u) => `展开一幅长卷，五座墨山沿直线依次拔地而起，每座造成 ${M.val(260, 95, l, u, 0, 0.45)} 法术伤害，同一目标最多承受三座。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.45, cnt = new Map(); S.fx('scroll', { by: u, x: u.x, z: u.z, dx: A.dx, dz: A.dz, len: 11, t: 1.5 }); for (let i = 0; i < 6; i++) { const x = u.x + A.dx * (1.6 + i * 1.75), z = u.z + A.dz * (1.6 + i * 1.75); S.after(0.12 + i * 0.13, () => { S.fx('inkmount', { by: u, x, z, r: 2.1 }); S.ev('shake', { x, z, a: 0.12 }); for (const t of S.foes(u.team, x, z, 2.1)) { const n = cnt.get(t.uid) || 0; if (n >= 3) continue; cnt.set(t.uid, n + 1); S.hurt(u, t, d, 'm', { skill: true }); S.buff(t, slowOf(u, 0.6, 0.35)); } }); } } },
      ],
    },
    dengye: {
      name: '灯夜', title: '守灯人', role: 'mage', lane: 'mid', diff: 1, spell: 'purge', range: 6, color: '#ffb347', proj: 'flame', projSpeed: 14,
      lore: '城里最后一盏灯归她管。她走到哪里，天就晚到哪里。',
      base: { hp: 3000, mp: 620, ad: 156, arm: 84, mr: 56, as: 0.78, ms: 3.75, mpr: 25 }, grow: { hp: 172, mp: 112, ad: 9, arm: 12, mr: 7, as: 0.012 },
      build: ['lampeater', 'b_mp', 'qin', 'crackle', 'myriad', 'frostpot'],
      passive: { name: '添灯', icon: 'lamp', desc: '附近有敌方单位死亡时点亮一盏小灯（最多 4 盏）。技能命中英雄时，所有小灯飞向他，每盏造成 60（+12% 法术攻击）法术伤害。' },
      tick(S, u) { if (S.frame % 10) return; for (const t of S.units) if (!t.alive && t.deadT < 0.34 && t.team !== u.team && !t.lit && M.dist(u, t) < 9) { t.lit = 1; S.buff(u, { k: 'lamps', t: 20, max: 4, vis: 'lamps' }); } },
      onSkillHit(S, u, t) { const b = S.has(u, 'lamps'); if (!b || t.kind !== 'hero') return; const n = b.stacks; S.unbuff(u, 'lamps'); for (let i = 0; i < n; i++) S.after(i * 0.09, () => { if (t.alive && u.alive) S.home(u, t, { speed: 16, vis: 'flame', y: 1.8, onHit: (q, w) => q.hurt(u, w, 60 + u.lv * 5 + u.S.ap * 0.12, 'm', { proc: true }) }); }); },
      skills: [
        { name: '放灯', icon: 'lantern', aim: 'point', range: 8, radius: 2.2, cast: 0.2, cd: [6.5, 4.5], mp: [65, 95], max: 6, v: up(400, 90), ai: { use: 'poke' },
          desc: (l, u) => `抛出一盏灯，落地炸开造成 ${M.val(400, 90, l, u, 0, 0.75)} 法术伤害，地上的余火燃烧 2 秒，每秒造成 20% 伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.75; S.fx('lob', { by: u, x: u.x, z: u.z, x2: A.x, z2: A.z, t: 0.5, vis: 'lantern', team: u.team }); S.after(0.5, () => { S.fx('firepop', { by: u, x: A.x, z: A.z, r: 2.2 }); hitAll(S, u, S.foes(u.team, A.x, A.z, 2.2), d, 'm'); S.zone(u, { x: A.x, z: A.z, r: 2.2, t: 2, every: 0.5, vis: 'fire', tick: (q, z) => { for (const t of q.foes(u.team, z.x, z.z, z.r)) q.hurt(u, t, d * 0.1, 'm', { dot: true }); } }); }); } },
        { name: '引路', icon: 'guide', aim: 'dir', range: 7.5, width: 0.7, cast: 0.2, cd: [13, 10], mp: [80, 105], max: 6, v: up(280, 60), ai: { use: 'ccfirst', cc: 1, line: 1 },
          desc: (l, u) => `点亮一盏引路灯，迷住命中的第一个敌人 1.3 秒，使其不由自主走向灯夜，并造成 ${M.val(280, 60, l, u, 0, 0.5)} 法术伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.5; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 15, range: 7.5, w: 0.6, vis: 'guide', onHit: (q, t) => { q.hurt(u, t, d, 'm', { skill: true }); q.buff(t, { cc: 'charm', t: 1.3, src: u, vis: 'charm' }); } }); } },
        { name: '万家灯火', icon: 'lights', aim: 'self', radius: 5.2, cast: 0.3, cd: [52, 40], mp: [130, 170], max: 3, v: up(150, 55), ai: { use: 'aoe', r: 4.6, n: 1, ult: 1, stay: 1 },
          desc: (l, u) => `身边升起无数灯火，持续 4 秒，每 0.5 秒对 5 米内敌人造成 ${M.val(150, 55, l, u, 0, 0.2)} 法术伤害，对英雄每次命中额外减速 20%；期间自身移速提高 20%。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.ap * 0.2; S.buff(u, { k: 'lights', t: 4, haste: 0.2 }); S.zone(u, { follow: u, r: 5.2, t: 4, every: 0.5, first: true, vis: 'lights', tick: (q, z) => { for (const t of q.foes(u.team, z.x, z.z, z.r)) { q.hurt(u, t, d, 'm', { skill: true }); if (t.kind === 'hero') q.buff(t, slowOf(u, 0.8, 0.2)); } } }); } },
      ],
    },
    // ———————— 射手 ————————
    yuanfei: {
      name: '鸢飞', title: '纸鸢手', role: 'marksman', lane: 'adc', diff: 2, spell: 'mend', range: 7, color: '#48c78e', proj: 'arrow', projSpeed: 22,
      lore: '她的箭都系着线。线断的时候，箭才真正开始飞。',
      base: { hp: 2900, mp: 430, ad: 170, arm: 85, mr: 52, as: 0.86, ms: 3.65 }, grow: { hp: 165, mp: 58, ad: 15, arm: 12, mr: 7, as: 0.028 },
      build: ['gale', 'b_as', 'thunder', 'dusk', 'awlking', 'kintsugi'],
      passive: { name: '顺风', icon: 'wind', desc: '普攻同一目标叠加风势，每层提高 6% 攻速（最多 5 层），持续 3 秒。满层时射程提高 0.8 米。' },
      afterBasic(S, u, t) { const b = S.buff(u, { k: 'wind', t: 3, max: 5, s: { as: 0.06 }, vis: 'wind' }); if (b && b.stacks >= 5) b.rangeUp = 0.8; if (S.has(u, 'triple')) for (const q of S.foes(u.team, t.x, t.z, 4, { vis: true }).filter((q) => q !== t).slice(0, 2)) S.home(u, q, { speed: 22, vis: 'arrow', x: u.x, z: u.z, onHit: (w, e) => w.hurt(u, e, u.S.ad * 0.45, 'p', { proc: true }) }); },
      skills: [
        { name: '三尾', icon: 'tails', aim: 'self', cast: 0, mobile: 1, cd: [14, 10], mp: [50, 70], max: 6, v: up(20, 6), ai: { use: 'steroid' },
          desc: (l) => `4 秒内攻速提高 ${20 + 6 * (l - 1)}%、物攻提高 ${6 + 2 * (l - 1)}%，每次普攻额外射出两支箭攻击附近敌人，造成 45% 物攻的伤害。`,
          fire(S, u, A, l) { S.buff(u, { k: 'triple', t: 4, s: { as: this.v(l) / 100, adm: (6 + 2 * (l - 1)) / 100 }, vis: 'wind' }); S.fx('haste', { by: u, u }); } },
        { name: '乘鸢', icon: 'kite', aim: 'dir', range: 4.4, width: 0.6, cast: 0, cd: [13, 9], mp: [40, 55], max: 6, v: up(140, 40), ai: { use: 'kite', dash: 1, esc: 1 },
          desc: (l, u) => `抓住纸鸢滑翔一段，可以越过矮墙。落地后下一次普攻额外造成 ${M.val(140, 40, l, u, 0.5)} 物理伤害并减速 35%。`,
          fire(S, u, A, l) { S.buff(u, { k: 'glide', t: 0.3, vis: 'glide' }); S.dash(u, { dx: A.dx, dz: A.dz, dist: 4.4, speed: 15, wall: true, onEnd: (q, me) => { me.atkCd = 0; q.buff(me, { k: 'kiteshot', t: 4, amt: this.v(l) + me.S.bad * 0.5 }); } }); } },
        { name: '断线', icon: 'kitebig', aim: 'dir', range: 40, width: 1, cast: 0.4, cd: [55, 42], mp: [100, 100], max: 3, v: up(480, 220), ai: { use: 'snipe', cc: 1, ult: 1, kill: 1, line: 1 },
          desc: (l, u) => `放飞一只挂满炮仗的巨鸢，一直飞到撞上英雄为止，造成 ${M.val(480, 220, l, u, 1)} 物理伤害并眩晕 0.8 至 2 秒（飞得越远越久），周围敌人承受 60% 伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad; const p = S.shoot(u, { dx: A.dx, dz: A.dz, speed: 16, range: 60, w: 0.9, vis: 'bigkite', y: 1.6, heroOnly: true, onHit: (q, t, pr) => { q.hurt(u, t, d, 'p', { skill: true }); q.buff(t, { cc: 'stun', t: Math.min(2, 0.8 + pr.dist * 0.05), src: u }); q.fx('firework', { by: u, x: t.x, z: t.z, r: 3 }); q.ev('shake', { x: t.x, z: t.z, a: 0.4 }); for (const w of q.foes(u.team, t.x, t.z, 3)) if (w !== t) { q.hurt(u, w, d * 0.6, 'p', { skill: true }); q.buff(w, slowOf(u, 1.5, 0.4)); } } }); } },
      ],
      strike(S, u, t) { const b = S.has(u, 'kiteshot'); if (!b) return false; S.unbuff(u, 'kiteshot'); S.home(u, t, { speed: 24, vis: 'arrowbig', basic: true, onHit: (q, w) => { q.basicHit(u, w); if (w.alive && w.kind !== 'tower' && w.kind !== 'core') { q.hurt(u, w, b.amt, 'p', { skill: true }); q.buff(w, slowOf(u, 1.2, 0.35)); } } }); return true; },
    },
    yantang: {
      name: '焰棠', title: '烟火匠', role: 'marksman', lane: 'adc', diff: 1, spell: 'haste', range: 6.6, color: '#ff7ab8', proj: 'spark', projSpeed: 19,
      lore: '别人怕火药，她只怕冷清。所以她到哪儿，哪儿就过年。',
      base: { hp: 2950, mp: 430, ad: 176, arm: 86, mr: 52, as: 0.8, ms: 3.65 }, grow: { hp: 168, mp: 58, ad: 16, arm: 12, mr: 7, as: 0.024 },
      build: ['thunder', 'b_as', 'gale', 'awlking', 'rainbow', 'kintsugi'],
      passive: { name: '火药', icon: 'powder', desc: '普攻和技能在目标身上撒火药，第 4 层引爆，造成 90（+50% 额外物攻）物理伤害，并波及 2 米内敌人。对塔也有效。' },
      powder(S, u, t) { const k = 'pw' + u.idx; if (!t.alive) return; if (t.kind === 'tower' || t.kind === 'core') { t.pw = (t.pw || 0) + 1; if (t.pw >= 4) { t.pw = 0; S.fx('firepop', { by: u, x: t.x, z: t.z, r: 1.6 }); S.hurt(u, t, 90 + u.lv * 8 + u.S.bad * 0.5, 'p'); } return; } const b = S.has(t, k); if (b && b.stacks >= 3) { S.unbuff(t, k); S.fx('firework', { by: u, x: t.x, z: t.z, r: 2, small: 1 }); for (const q of S.foes(u.team, t.x, t.z, 2)) S.hurt(u, q, 90 + u.lv * 8 + u.S.bad * 0.5, 'p', { proc: true }); } else S.buff(t, { k, t: 5, max: 4, src: u, vis: 'powder' }); },
      basic(S, u, t) { if (t.kind === 'tower' || t.kind === 'core') this.powder(S, u, t); }, afterBasic(S, u, t) { this.powder(S, u, t); }, onSkillHit(S, u, t) { this.powder(S, u, t); },
      skills: [
        { name: '窜天猴', icon: 'rocket', aim: 'dir', range: 9, width: 0.7, cast: 0.22, cd: [8, 5.5], mp: [55, 75], max: 6, v: up(300, 65), ai: { use: 'poke', line: 1 },
          desc: (l, u) => `射出一枚火箭，命中第一个敌人后爆炸，对 2 米内造成 ${M.val(300, 65, l, u, 0.9)} 物理伤害。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.9; const boom = (q, x, z) => { q.fx('firepop', { by: u, x, z, r: 2 }); hitAll(q, u, q.foes(u.team, x, z, 2), d, 'p'); }; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 19, range: 9, w: 0.5, vis: 'rocket', onHit: (q, t, p) => boom(q, t.x, t.z), onEnd: (q, p) => boom(q, p.x, p.z) }); } },
        { name: '地老鼠', icon: 'spinner', aim: 'dir', range: 6, width: 1.2, cast: 0.05, cd: [13, 9.5], mp: [50, 65], max: 6, v: up(170, 40), ai: { use: 'peel', cc: 1, esc: 1 },
          desc: (l, u) => `甩出一只旋转爆竹并借后坐力后跳一小段。爆竹沿途造成 ${M.val(170, 40, l, u, 0.6)} 物理伤害，减速 50%，持续 1.5 秒。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.6; S.shoot(u, { dx: A.dx, dz: A.dz, speed: 10, range: 6, w: 1, pierce: true, vis: 'spinner', y: 0.3, onHit: (q, t) => { q.hurt(u, t, d, 'p', { skill: true }); q.buff(t, slowOf(u, 1.5, 0.5)); } }); S.dash(u, { dx: -A.dx, dz: -A.dz, dist: 2.8, speed: 14, keepFace: true }); } },
        { name: '满城烟花', icon: 'fireworks', aim: 'point', range: 9.5, radius: 3.4, cast: 0.3, cd: [50, 38], mp: [100, 120], max: 3, v: up(170, 70), ai: { use: 'aoe', r: 3, n: 1, ult: 1, kill: 1 },
          desc: (l, u) => `在远处连放八轮烟花，持续 2.4 秒，每轮造成 ${M.val(170, 70, l, u, 0.35)} 物理伤害并减速 25%。期间可以自由移动和攻击。`,
          fire(S, u, A, l) { const d = this.v(l) + u.S.bad * 0.35; S.zone(u, { x: A.x, z: A.z, r: 3.4, t: 2.45, every: 0.3, vis: 'barrage', tick: (q, z) => { q.fx('firework', { by: u, x: z.x + (q.rand() - 0.5) * 4, z: z.z + (q.rand() - 0.5) * 4, r: 2, small: 1 }); for (const t of q.foes(u.team, z.x, z.z, z.r)) { q.hurt(u, t, d, 'p', { skill: true }); q.buff(t, slowOf(u, 0.5, 0.25)); } } }); } },
      ],
    },
  };
  M.HEROES.yanqiu.spell = 'purge';
  M.ORDER = ['tieyun', 'zuichuan', 'caiyue', 'xiuli', 'yanqiu', 'dengye', 'yuanfei', 'yantang', 'taoyuan', 'lingshuang'];
  for (const k in M.HEROES) M.HEROES[k].id = k;

  // 说明文字里的数值：a + b*(lv-1) + 额外物攻*ad + 法强*ap + 最大生命*hp
  M.val = (a, b, l, u, ad, ap, hp) => { const base = Math.round(a + b * (l - 1)); if (!u) return base + (ad ? `（+${Math.round(ad * 100)}% 额外物攻）` : ap ? `（+${Math.round(ap * 100)}% 法攻）` : hp ? `（+${Math.round(hp * 100)}% 最大生命）` : ''); return String(Math.round(base + (ad || 0) * (u.S.bad || 0) + (ap || 0) * u.S.ap + (hp || 0) * u.S.hp)); };
})(typeof window !== 'undefined' ? window : globalThis);
