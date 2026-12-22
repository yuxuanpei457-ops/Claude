// 图标：全部来自 img/icons.webp 图集，格子名字见 icons-map.js，图形由 tools/forge 生成。
(function (G) {
  const M = (G.M = G.M || {}), { cols, rows, cells } = M.ICO, AT = {}; cells.split(' ').forEach((k, i) => (AT[k] = i));
  // 装备 → 图形
  const ITEM = { blade: 'blade', awl: 'awl', glove: 'glove', redyarn: 'yarn', soot: 'inkcake', bead: 'bead', glaze: 'glazebit', hemp: 'vest', kudzu: 'robe', shard: 'shard', sandal: 'boots', bellseed: 'tracker', steel: 'sword', spring: 'bow', needlebox: 'box', dyesilk: 'spool', hilt: 'hilt', inkcake: 'inkcake', brushpot: 'pot2', celadon: 'cup', quilt: 'vest', gauze: 'robe', urn: 'urn', b_arm: 'boots', b_mr: 'boots', b_as: 'boots', b_mp: 'boots', b_cd: 'boots', thunder: 'bolt', awlking: 'drill', rainbow: 'rainbow', gale: 'bow', dusk: 'scissor', quench: 'hammer', frostaxe: 'axe', hairpin: 'pin', ridge: 'blade2', qin: 'qin', myriad: 'palette', lampeater: 'lamp', crackle: 'staff', frostpot: 'pot3', chime: 'chime', wellspring: 'bottle', kintsugi: 'kintsugi', thorn: 'thorn', cracked: 'shield', charmrobe: 'robe', ember: 'ember', mound: 'mound', drum: 'drum', huntblade: 'hunt' };
  const find = (k, item) => (item ? (AT['i:' + k] !== undefined ? AT['i:' + k] : AT[ITEM[k]]) : AT[k]);
  M.icon = (k, item) => { const i = find(k, item) || 0; return `<m-i style="background-position:${((i % cols) / (cols - 1) * 100).toFixed(3)}% ${(((i / cols) | 0) / (rows - 1) * 100).toFixed(3)}%"></m-i>`; };
  M.hasIcon = (k, item) => find(k, item) !== undefined;
  // 进游戏前先把界面图片解码好，避免第一次打开商店时一格格冒出来
  M.UIIMG = ['icons', 'ring', 'ringa', 'rings', 'panel', 'btnp-l', 'btnp-m', 'btnp-r', 'btn-l', 'btn-m', 'btn-r', 'face', 'faceon', 'topl', 'topm', 'topr', 'bana', 'banb', 'plus', 'joy', 'knob', 'win', 'lose'];
  M.loadUI = () => Promise.all(M.UIIMG.map((k) => { const i = new Image(); i.src = `img/${k}.webp`; (M.uiKeep = M.uiKeep || []).push(i); return i.decode ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; }); }));
})(typeof window !== 'undefined' ? window : globalThis);
