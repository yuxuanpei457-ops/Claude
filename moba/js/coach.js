// 教练：打开开关后，每隔一阵子（或者场上刚出了大事）把局面讲给 Claude 听，请它给对面的电脑队伍定打法。
// 它只管大局：谁去哪里、先打谁、要不要开龙、打得凶还是稳。走位、放技能仍由 ai.js 和 fight.js 实时来做。
// 只讲这支队伍自己看得见的事。没打开、没允许、断网、额度用完时，电脑英雄照自己的判断打，对局一刻不停。
(function (G) {
  const M = (G.M = G.M || {}), FIRST = 6, GAP = 32, LONG = 85, MAX = 14; // 秒：开局多久问第一次、两次至少隔多久、最多隔多久；一局最多问几次
  const LANE = ['上路', '中路', '下路'], EPIC = { carp: '织澜锦鲤', kiln: '炉荒' }, DO = { 补线: 'lane', 推塔: 'push', 打野: 'camp', 抓人: 'gank', 守塔: 'defend', 打龙: 'epic', 跟随: 'follow', 支援: 'help', 回家: 'home' }, MOOD = { 猛攻: 1, 稳健: 0, 保守: -1 };
  const KNOW = { taoyuan: '坦克，把人聚到一起再击飞', lingshuang: '辅助，护盾、回血、群体眩晕', tieyun: '战士，跃进眩晕，打残血很疼', zuichuan: '战士，近身喷火，越残越硬', caiyue: '刺客，切后排，收残血', xiuli: '刺客，拉近身，群体定身', yanqiu: '法师，远程爆发，能定住人', dengye: '法师，迷惑一个人，持续烧一圈', yuanfei: '射手，持续输出，远程眩晕', yantang: '射手，推塔快，大范围减速' };
  const OFF = { not_granted: '你没有允许使用 Claude', sampling_disabled: '这个账号现在用不了 Claude', not_declared: '这个页面用不了 Claude', capability_disabled: '这里用不了 Claude', capability_removed: '这里用不了 Claude' };
  const RULES = `你是一支五人电脑队伍的教练。这是一款五对五推塔游戏，对面有一位真人玩家和四个电脑队友。
规则：三条路，每条路每方三座塔（外塔、内塔、高地塔），推掉一条路的三座塔才能打对方基地，基地碎了就输。要有己方小兵在塔下，打塔才疼。小兵每 30 秒一波。织澜锦鲤在南侧河道，打掉后全队永久多 4% 伤害；炉荒在北侧河道，打掉后全队强化 90 秒并出巨型兵，适合接着推塔。
队员自己会补刀、走位、躲技能、残血撤退、家里告急时回守，你不用管这些。你只定大局，安排大约管用一分钟。
想清楚再定：现在谁强谁弱、对面几个人没露面、哪条路的兵线适合推、龙值不值得开、谁落单可以抓、要不要稳住等装备。人手要分开，每条有兵线的路最好有人管，不要五个人挤一处，除非对面倒了好几个人。也别整局只盯着真人玩家一个人打。
只回复一个 JSON，格式：
{"say":"喊给对面玩家听的一句话，16 个字以内，有性格但友善，不透露你的安排","note":"赛后给玩家看的教练笔记，40 个字以内，说清你看到了什么、为什么这么安排","mood":"猛攻、稳健、保守 三选一","focus":"团战先打的对方英雄名，没有就空着","avoid":"暂时别招惹的对方英雄名，没有就空着","orders":[{"who":"我方英雄名","do":"补线、推塔、打野、抓人、守塔、打龙、跟随、支援、回家 选一个","where":"上路、中路、下路、织澜锦鲤、炉荒 或英雄名，看情况填"}],"call":{"do":"推塔 或 打龙，不需要集体行动就空着","where":"上路、中路、下路、织澜锦鲤、炉荒","who":["一起去的我方英雄名"]}}
orders 写 2 到 5 个人，没把握的人不用写，他会自己判断。`;
  const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, pct = (v) => Math.round(v * 100) + '%';

  class Coach {
    constructor(app) { this.app = app; this.state = 'off'; this.why = ''; this.reset(); this.api = null; }
    // off 没打开  ask 正在等允许  ok 可以用  no 这里用不了
    get on() { return !!this.app.save.coach && this.state === 'ok'; }
    async get() { if (this.api) return this.api; const c = G.claude; if (!c || !c.use) return null; let tm; const f = await Promise.race([c.use('sample').catch(() => null), new Promise((r) => (tm = setTimeout(r, 20000, null)))]); clearTimeout(tm); return (this.api = f); }
    // 点开关的时候问一声：第一次会弹出系统的允许提示。之后每次进游戏静静地准备好，不再打扰
    async wake(show) {
      if (this.state === 'ask') return; this.state = 'ask'; if (show) show(); const f = await this.get(); if (!f) { this.state = 'no'; this.why = '这里连不上，要在 Claude 里打开'; if (show) show(); return; }
      try { await f.json('请只回复这个 JSON：{"ok":1}', { modelTier: 'quick', cache: { gcTime: 864e5 } }); this.state = 'ok'; } catch (e) { this.state = 'no'; this.why = this.say(e); } if (show) show();
    }
    say(e) { const c = e && e.code; return OFF[c] || (c === 'rate_limited' ? 'Claude 额度暂时用完了' : c === 'session_expired' ? 'Claude 登录过期了' : '暂时没连上 Claude'); }
    reset() { if (this.ctl) this.ctl.abort(); this.ctl = null; this.busy = false; this.n = 0; this.next = 0; this.last = -99; this.news = []; this.fails = 0; this.quit = ''; this.done = false; this.notes = []; this.prev = null; this.score = null; }

    stop() { if (this.ctl) this.ctl.abort(); this.ctl = null; this.busy = false; this.done = true; } // 打完了，不再问；笔记留着给结算页看
    // 场上的大事，留到下一次一起讲
    hear(t) { if (this.on && !this.quit && !this.done) { this.news.push(mmss(this.app.sim.time) + ' ' + t); if (this.news.length > 7) this.news.shift(); this.hot = true; } }
    tick(S) {
      if (!this.on || this.quit || this.done || this.busy || S.practice || S.over || this.n >= MAX) return; const T = S.time; if (T < (this.n ? this.next : FIRST)) return;
      if (!this.n || T - this.last > LONG || (this.hot && T - this.last > GAP)) this.ask(S);
    }
    async ask(S) {
      this.busy = true; this.hot = false; this.n++; this.last = S.time; const ctl = (this.ctl = new AbortController()), show = () => this.app.ui.coachChip && this.app.ui.coachChip(); show(); let p = null;
      try { const f = await this.get(); if (!f) throw { code: 'capability_disabled' }; const raw = await f.json(RULES + '\n\n' + this.brief(S), { modelTier: 'default', effort: 'low', cache: false, signal: ctl.signal }); if (this.ctl !== ctl || this.app.sim !== S || S.over) return; p = this.read(S, raw); this.fails = 0; } catch (e) {
        if (this.ctl !== ctl) return; const c = e && e.code; if (c === 'cancelled') { this.busy = false; return; } this.fails++; if (OFF[c]) { this.state = 'no'; this.why = this.say(e); } if (OFF[c] || c === 'rate_limited' || c === 'session_expired' || this.fails > 2) this.quit = this.say(e); this.next = S.time + 60 * this.fails; }
      this.busy = false; this.ctl = null; if (p) { this.news = []; this.next = S.time + GAP; M.AI.order(S, 1, p); this.prev = p; if (p.note || p.say) this.notes.push({ t: S.time, say: p.say, note: p.note, mood: p.mood }); if (p.say) this.app.ui.coachSay(p.say); } show();
    }

    // —— 把局面写成一段话 —— 只写这支队伍看得见的
    brief(S, team = 1) {
      const B = S.brain[team], T = S.time, mine = S.heroes.filter((h) => h.team === team), foes = S.heroes.filter((h) => h.team !== team), tw = (t) => LANE.map((n, l) => n + S.towers.filter((w) => w.alive && w.kind === 'tower' && w.team === t && w.lane === l).length + '座').join('、'), at = (o) => this.where(o, team), sk = (h) => (h.cd[2] <= 0 && h.sk[2] ? '大招好了' : h.sk[2] ? `大招还要${Math.ceil(h.cd[2])}秒` : '没大招'), L = [];
      const PLAN = { lane: '补线', push: '推塔', camp: '打野', gank: '抓人', defend: '守塔', epic: '打龙', follow: '跟随', help: '支援', home: '回家' }, lv = (t) => (t.reduce((s, h) => s + h.lv, 0) / t.length).toFixed(1);
      L.push(`比赛时间 ${mmss(T)}。人头 我方 ${S.team[team].kills} 比 ${S.team[1 - team].kills}。平均等级 我方 ${lv(mine)}，对方约 ${lv(foes)}。`, `我方剩余的塔：${tw(team)}。对方剩余的塔：${tw(1 - team)}。`, '我方：');
      for (const h of mine) L.push(`- ${h.name}（${KNOW[h.id]}，${M.LANE[h.lane]}）${h.lv}级 ${h.k}/${h.d}/${h.a} ${h.alive ? `血${pct(h.hp / h.S.hp)} ${sk(h)} 在${at(h)}${h.ai.plan ? `，正在${PLAN[h.ai.plan.k] || '走动'}` : ''}` : `阵亡，${Math.ceil(h.respawn)}秒后复活`}`);
      L.push('对方：'); for (const h of foes) { const m = B.mem && B.mem[h.idx], a = m ? T - m.t : 99; L.push(`- ${h.name}${h.player ? '（真人玩家）' : ''}（${KNOW[h.id]}）${h.lv}级 ${h.k}/${h.d}/${h.a} ${!h.alive ? `阵亡，${Math.ceil(h.respawn)}秒后复活` : h.vis[team] ? `血${pct(h.hp / h.S.hp)} 看得见，在${at(h)}` : a < 40 ? `${Math.round(a)}秒前在${at(m)}，现在看不见` : '很久没露面'}`); }
      if (B.lanes && B.lanes[0].E) { L.push('兵线：'); for (const l of B.lanes) L.push(`- ${LANE[l.l]}：${!l.wave ? '暂时没有兵' : l.at > 0.62 ? '推到对方那边了' : l.at < 0.38 ? '压到我方这边了' : '在中间'}，我方要面对的塔剩${pct(l.E.hp / l.E.S.hp)}血`); }
      for (const c of S.camps) if (c.epic) L.push(`${EPIC[c.type]}：${c.unit && c.unit.alive ? '活着，可以打' : `${Math.max(0, Math.round(c.next - T))}秒后出现`}`);
      if (this.news.length) L.push('刚发生：' + this.news.join('；')); if (this.prev) L.push(`你上一次的安排：${this.prev.note || this.prev.say || '无'}`); return L.join('\n');
    }
    where(o, team) {
      const f = M.map.fountain; if (M.hyp(o.x - f[team].x, o.z - f[team].z) < 14) return '我方基地'; if (M.hyp(o.x - f[1 - team].x, o.z - f[1 - team].z) < 14) return '对方基地'; let l = -1, d = 7; for (let i = 0; i < 3; i++) { const p = M.AI.laneP(i, M.AI.laneT(i, o.x, o.z)), e = M.hyp(p.x - o.x, p.z - o.z); if (e < d) { d = e; l = i; } }
      const s = team ? -o.x : o.x, side = s > 18 ? '靠对方一侧' : s < -18 ? '靠我方一侧' : '中段'; return l >= 0 ? LANE[l] + side : Math.abs(o.x) < 13 ? (o.z < 0 ? '北侧河道' : '南侧河道') : s > 0 ? '对方野区' : '我方野区';
    }

    // —— 读回来的安排 —— 一项一项核对，认不出来的就当没写
    read(S, r, team = 1) {
      if (!r || typeof r !== 'object') throw { code: 'invalid_json' }; const cut = (v, n) => (typeof v === 'string' ? [...v.replace(/\s+/g, ' ').trim()].slice(0, n).join('') : ''), who = (n, t) => { const h = typeof n === 'string' && S.heroes.find((q) => q.team === t && n.includes(q.name)); return h || null; };
      const spot = (v) => { const s = typeof v === 'string' ? v : ''; if (/锦鲤/.test(s)) return { type: 'carp' }; if (/炉荒/.test(s)) return { type: 'kiln' }; const l = LANE.findIndex((n) => s.includes(n[0])); return l >= 0 ? { lane: l } : {}; };
      const f = who(r.focus, 1 - team), a = who(r.avoid, 1 - team), o = { say: cut(r.say, 20), note: cut(r.note, 60), mood: MOOD[r.mood] || 0, focus: f ? f.idx : -1, avoid: a && a !== f ? a.idx : -1, orders: [], call: null };
      for (const q of Array.isArray(r.orders) ? r.orders.slice(0, 5) : []) { const h = q && who(q.who, team), k = q && DO[q.do]; if (!h || !k || o.orders.some((e) => e.idx === h.idx)) continue; const e = { idx: h.idx, k, ...spot(q.where) }; if (k === 'gank') { const t = who(q.where, 1 - team); if (t) e.u = t.idx; } if (k === 'follow' || k === 'help') { const t = who(q.where, team); if (t && t !== h) e.u = t.idx; } o.orders.push(e); }
      const c = r.call, k = c && { 推塔: 'push', 打龙: 'epic' }[c.do]; if (k) { const p = spot(c.where), L = (Array.isArray(c.who) ? c.who : []).map((n) => who(n, team)).filter((h, i, A) => h && A.indexOf(h) === i).map((h) => h.idx); if (L.length > 1 && (k === 'push' ? p.lane !== undefined : p.type)) o.call = { k, ...p, who: L }; } return o;
    }
  }
  M.Coach = Coach; Coach.MAX = MAX;
})(typeof window !== 'undefined' ? window : globalThis);
