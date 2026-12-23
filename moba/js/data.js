// 数值表：等级、小兵、野怪、装备、召唤技能。改平衡只需要动这个文件和 heroes.js。
(function (G) {
  const M = (G.M = G.M || {});

  M.CFG = {
    maxLv: 15,
    xpNeed: [0, 140, 220, 300, 385, 470, 555, 650, 745, 850, 960, 1080, 1210, 1350, 1500], // 升到第 i+1 级需要的经验
    startGold: 300, goldPerSec: 2.6, supGold: 1.5,
    firstWave: 10, waveEvery: 30, waveGap: 0.75,
    towerRange: 8.2, sight: { hero: 11, minion: 8, tower: 11, ward: 7 },
    asK: 1.2, basicK: 0.84, // 普攻节奏：出手更密，单下轻一点，总伤害不变
    recallTime: 7, regenCd: 90, xpRange: 13,
    carpFirst: 120, carpEvery: 150, kilnFirst: 360, kilnEvery: 210, driftFirst: 35, driftEvery: 70,
    campFirst: 28, campEvery: 70, buffEvery: 90,
  };
  M.TEAM = [{ name: '青瓷', color: '#3fb8ff', hex: 0x3fb8ff }, { name: '朱砂', color: '#ff5a48', hex: 0xff5a48 }];
  M.LANE = { top: '上路', jg: '打野', mid: '中路', adc: '下路', sup: '游走' };
  M.ROLE = { tank: '坦克', fighter: '战士', assassin: '刺客', mage: '法师', marksman: '射手', support: '辅助' };

  // grow = 每分钟增长比例
  M.MINION = {
    melee: { name: '短刀俑', hp: 1050, ad: 48, arm: 0, mr: 0, as: 0.85, range: 1.3, ms: 3.1, gold: 48, xp: 46, r: 0.42, grow: 0.085 },
    range: { name: '弩手俑', hp: 640, ad: 78, arm: 0, mr: 0, as: 0.8, range: 6, ms: 3.1, gold: 38, xp: 34, r: 0.38, grow: 0.085, proj: 13 },
    siege: { name: '窑车', hp: 1900, ad: 130, arm: 60, mr: 30, as: 0.6, range: 7, ms: 3.1, gold: 82, xp: 70, r: 0.6, grow: 0.085, proj: 11 },
    super: { name: '镇窑巨俑', hp: 4200, ad: 210, arm: 160, mr: 90, as: 0.7, range: 1.8, ms: 3.1, gold: 60, xp: 60, r: 0.75, grow: 0.07 },
  };
  M.MONSTER = {
    indigo: { name: '靛泉灵', hp: 5200, ad: 150, arm: 90, mr: 60, as: 0.7, range: 1.9, ms: 3.4, gold: 92, xp: 150, r: 0.95, grow: 0.05, buff: 'indigo', big: 1 },
    cinnabar: { name: '丹砂兽', hp: 5200, ad: 165, arm: 90, mr: 60, as: 0.7, range: 1.9, ms: 3.4, gold: 92, xp: 150, r: 0.95, grow: 0.05, buff: 'cinnabar', big: 1 },
    inkstone: { name: '石砚龟', hp: 3700, ad: 110, arm: 140, mr: 40, as: 0.6, range: 1.7, ms: 2.8, gold: 72, xp: 105, r: 0.85, grow: 0.05 },
    bamboo: { name: '竹节虫', hp: 3300, ad: 130, arm: 40, mr: 40, as: 0.85, range: 1.6, ms: 3.6, gold: 72, xp: 105, r: 0.75, grow: 0.05 },
    deer: { name: '铜铃鹿', hp: 3400, ad: 120, arm: 60, mr: 60, as: 0.75, range: 1.7, ms: 3.6, gold: 72, xp: 105, r: 0.75, grow: 0.05 },
    cricket: { name: '陶哨蛐', hp: 3000, ad: 125, arm: 40, mr: 60, as: 0.9, range: 1.6, ms: 3.6, gold: 72, xp: 105, r: 0.7, grow: 0.05 },
    drift: { name: '河灯精', hp: 1900, ad: 0, arm: 60, mr: 60, as: 1, range: 1, ms: 2.2, gold: 60, xp: 80, r: 0.6, grow: 0.06 },
    carp: { name: '织澜锦鲤', hp: 13500, ad: 290, arm: 150, mr: 110, as: 0.6, range: 4.5, ms: 0, gold: 100, xp: 170, r: 1.7, grow: 0.045, epic: 1, team: 1 },
    kiln: { name: '炉荒', hp: 19000, ad: 420, arm: 190, mr: 150, as: 0.55, range: 4.5, ms: 0, gold: 160, xp: 260, r: 1.9, grow: 0.045, epic: 1, team: 1 },
  };
  M.TOWER = {
    1: { name: '一塔', hp: 11500, ad: 400, arm: 110, mr: 110, as: 1, gold: 160 },
    2: { name: '二塔', hp: 13000, ad: 460, arm: 140, mr: 140, as: 1, gold: 160 },
    3: { name: '高地塔', hp: 19500, ad: 520, arm: 170, mr: 170, as: 1, gold: 180 },
    core: { name: '窑心', hp: 32000, ad: 560, arm: 180, mr: 180, as: 1, gold: 0 },
  };

  // 召唤技能
  M.SPELL = {
    blink: { name: '瞬步', cd: 110, range: 4.6, aim: 'point', desc: '向指定方向瞬间移动一段距离，可以穿墙。' },
    mend: { name: '回春', cd: 110, aim: 'self', desc: '为自己和附近队友回复 15% 最大生命，并提速 15%，持续 2 秒。' },
    smite: { name: '镇兽', cd: 26, range: 6, aim: 'self', desc: '对附近的野怪或小兵造成大量真实伤害。携带后打野收益提高 35%，对野怪伤害提高。' },
    reap: { name: '收锋', cd: 80, range: 6.2, aim: 'self', desc: '对附近生命最低的敌方英雄造成其已损生命 16% 的真实伤害。' },
    haste: { name: '疾行', cd: 80, aim: 'self', desc: '4 秒内移动速度提高 40%，并解除减速。' },
    purge: { name: '解缚', cd: 110, aim: 'self', desc: '解除自身所有控制，1.2 秒内免疫控制。' },
  };

  // 属性键：hp mp ad ap arm mr as crit critd ls sv cdr ms(百分比) ap2(物理穿透固定) app(物理穿透%) mp2 mpp hpr mpr ten
  const I = (M.ITEM = {});
  const add = (id, name, cat, cost, from, s, p, desc) => { I[id] = { id, name, cat, cost, from: from ? from.split(' ') : [], s, p: p || null, desc: desc || '' }; };
  // 小件
  add('blade', '铁胚', 'atk', 250, '', { ad: 20 });
  add('awl', '铜锥', 'atk', 290, '', { as: 0.1 });
  add('glove', '皮护指', 'atk', 320, '', { crit: 0.08 });
  add('redyarn', '赤丝线', 'atk', 410, '', { ls: 0.08 });
  add('soot', '松烟墨', 'mag', 300, '', { ap: 40 });
  add('bead', '青檀珠', 'mag', 300, '', { cdr: 0.05, mpr: 6 });
  add('glaze', '蓝釉片', 'mag', 220, '', { mp: 300 });
  add('hemp', '麻布甲', 'def', 220, '', { arm: 90 });
  add('kudzu', '葛布衣', 'def', 220, '', { mr: 90 });
  add('shard', '红陶片', 'def', 300, '', { hp: 300 });
  add('sandal', '草编鞋', 'mov', 250, '', { ms: 0.06 });
  add('bellseed', '寻踪铃', 'jg', 250, '', {}, 'jg1', '对野怪伤害提高 30%，击杀野怪额外获得 20% 经验。');
  // 中件
  add('steel', '百炼钢', 'atk', 900, 'blade blade', { ad: 80 });
  add('spring', '机括弩', 'atk', 780, 'awl awl', { as: 0.25 });
  add('needlebox', '针匣', 'atk', 820, 'glove blade', { crit: 0.1, ad: 25 });
  add('dyesilk', '染丝轴', 'atk', 900, 'redyarn blade', { ls: 0.1, ad: 35 });
  add('hilt', '缠藤柄', 'atk', 750, 'blade bead', { ad: 40, cdr: 0.05 });
  add('inkcake', '描金墨锭', 'mag', 820, 'soot soot', { ap: 110 });
  add('brushpot', '湘竹笔筒', 'mag', 760, 'soot bead', { ap: 55, cdr: 0.08 });
  add('celadon', '影青盏', 'mag', 800, 'soot glaze', { ap: 60, mp: 400, hp: 200 });
  add('quilt', '夹棉甲', 'def', 730, 'hemp hemp', { arm: 210 });
  add('gauze', '香云纱', 'def', 700, 'kudzu shard', { mr: 120, hp: 300 });
  add('urn', '厚胎瓮', 'def', 900, 'shard shard', { hp: 900 });
  // 鞋
  add('b_arm', '千层底', 'mov', 700, 'sandal hemp', { ms: 0.12, arm: 110 }, 'bootA', '受到的普通攻击伤害降低 12%。');
  add('b_mr', '登云履', 'mov', 700, 'sandal kudzu', { ms: 0.12, mr: 110, ten: 0.3 }, null, '受控制时间缩短 30%。');
  add('b_as', '踏燕靴', 'mov', 700, 'sandal awl', { ms: 0.12, as: 0.25 });
  add('b_mp', '洗砚靴', 'mov', 700, 'sandal bead', { ms: 0.12, mp2: 90 }, null, '法术穿透 +90。');
  add('b_cd', '听更靴', 'mov', 700, 'sandal bead', { ms: 0.12, cdr: 0.15 });
  // 攻击大件
  add('thunder', '惊蛰刃', 'atk', 2150, 'steel needlebox', { ad: 110, crit: 0.22, critd: 0.4 }, null, '暴击伤害提高 40%。');
  add('awlking', '破阵锥', 'atk', 2080, 'steel hilt', { ad: 80, cdr: 0.1, app: 0.38 }, null, '无视目标 38% 物理防御。');
  add('rainbow', '饮虹轴', 'atk', 1950, 'steel dyesilk', { ad: 100, ls: 0.22 }, 'lowshield', '生命低于 30% 时获得护盾，90 秒触发一次。');
  add('gale', '追风弩', 'atk', 1880, 'spring needlebox', { as: 0.35, crit: 0.12, ad: 30 }, 'chain', '每第 4 次普通攻击弹射附近 3 个敌人，造成法术伤害。');
  add('dusk', '薄暮剪', 'atk', 2160, 'spring dyesilk', { as: 0.28, ad: 55, ls: 0.08 }, 'curhp', '普通攻击附带目标当前生命 7% 的物理伤害。');
  add('quench', '淬火锤', 'atk', 2100, 'steel hilt', { ad: 80, cdr: 0.12, hp: 450, ms: 0.04 }, 'spellblade', '释放技能后，下一次普通攻击额外造成 90% 物理攻击的伤害。');
  add('frostaxe', '寒铁斧', 'atk', 1900, 'steel urn', { ad: 80, hp: 600, cdr: 0.12 }, 'slowskill', '物理技能命中使目标减速 25%，持续 1.5 秒。');
  add('hairpin', '封喉簪', 'atk', 1900, 'hilt steel', { ad: 105, cdr: 0.1, ap2: 110 }, null, '物理穿透 +110。');
  add('ridge', '镇岳刀', 'atk', 1950, 'steel quilt', { ad: 75, arm: 150, hp: 350 }, 'giant', '对生命百分比高于自己的目标，伤害提高 12%。');
  // 法术大件
  add('qin', '焦尾琴', 'mag', 1950, 'inkcake celadon', { ap: 190, mp: 500, ms: 0.05 }, 'spellms', '技能命中后移动速度提高 12%，持续 2 秒。');
  add('myriad', '万象砚', 'mag', 2300, 'inkcake inkcake', { ap: 230 }, 'apmul', '法术攻击总量提高 28%。');
  add('lampeater', '噬光灯', 'mag', 2000, 'inkcake celadon', { ap: 150, hp: 500, ms: 0.04 }, 'burn', '技能命中灼烧目标，3 秒内造成其最大生命 6% 的法术伤害。');
  add('crackle', '裂釉杖', 'mag', 2110, 'inkcake brushpot', { ap: 180, cdr: 0.08, mpp: 0.4 }, null, '无视目标 40% 法术防御。');
  add('frostpot', '霜纹壶', 'mag', 1950, 'inkcake urn', { ap: 150, hp: 800 }, 'slowskill', '技能命中使目标减速 25%，持续 1.5 秒。');
  add('chime', '回音磬', 'mag', 2050, 'inkcake brushpot', { ap: 170, cdr: 0.1, ms: 0.05 }, 'echo', '技能命中英雄引发回音，在小范围内造成法术伤害，5 秒触发一次。');
  add('wellspring', '引泉瓶', 'mag', 1900, 'inkcake celadon', { ap: 130, hp: 400, cdr: 0.1, sv: 0.2 });
  // 防御大件
  add('kintsugi', '金缮甲', 'def', 2080, 'quilt gauze', { arm: 150, mr: 150 }, 'revive', '受到致命伤害时，1.5 秒后以 45% 生命重生，150 秒触发一次。');
  add('thorn', '荆棘窑衣', 'def', 1840, 'quilt hilt', { arm: 360, ad: 40, cdr: 0.05 }, 'thorn', '受到普通攻击时，将 20% 伤害反弹给攻击者。');
  add('cracked', '冰裂纹铠', 'def', 1900, 'quilt shard', { arm: 280, hp: 500, cdr: 0.12 }, 'chill', '受到普通攻击时，降低攻击者 25% 攻击速度。');
  add('charmrobe', '法纹氅', 'def', 2000, 'gauze urn', { mr: 260, hp: 900 }, 'mshield', '每 14 秒获得一个抵挡技能伤害的护盾。');
  add('ember', '余烬炉', 'def', 1850, 'urn quilt', { hp: 950, arm: 190 }, 'aura', '每秒灼烧周围敌人，对小兵和野怪伤害更高。');
  add('mound', '厚土墩', 'def', 2050, 'urn urn', { hp: 1700, cdr: 0.05 }, 'regen', '脱离战斗 5 秒后，每秒回复 3% 最大生命。');
  // 辅助、打野
  add('drum', '聚宝鼓', 'jg', 1500, 'urn sandal', { hp: 700, cdr: 0.1, arm: 90, mr: 90 }, 'drum', '附近队友移动速度提高 6%，所受伤害降低 4%。');
  add('huntblade', '猎纹刃', 'jg', 1650, 'bellseed steel', { ad: 75, cdr: 0.1, as: 0.12 }, 'jg2', '对野怪伤害提高 45%，击杀野怪额外获得 30% 经验，并叠加物理攻击。');
  M.CATS = { rec: '推荐', atk: '攻击', mag: '法术', def: '防御', mov: '移动', jg: '打野辅助' };
  const BUILDCOST = {}; for (const k in I) BUILDCOST[k] = I[k].cost;

  M.STATNAME = { hp: '最大生命', mp: '最大法力', ad: '物理攻击', ap: '法术攻击', arm: '物理防御', mr: '法术防御', as: '攻击速度', crit: '暴击率', critd: '暴击伤害', ls: '物理吸血', sv: '法术吸血', cdr: '冷却缩减', ms: '移动速度', ap2: '物理穿透', app: '物理穿透', mp2: '法术穿透', mpp: '法术穿透', mpr: '每5秒回蓝', hpr: '每5秒回血', ten: '韧性' };
  M.PCT = { as: 1, crit: 1, critd: 1, ls: 1, sv: 1, cdr: 1, ms: 1, app: 1, mpp: 1, ten: 1 };
  M.fmtStat = (k, v) => `${M.STATNAME[k]} +${M.PCT[k] ? Math.round(v * 100) + '%' : v}`;
})(typeof window !== 'undefined' ? window : globalThis);
