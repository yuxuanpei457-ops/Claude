// 图标：技能和常用按钮在 img/skills.webp（tools/icons 渲染），装备和界面符号在 img/icons.webp（tools/forge）。格子名字见 icons-map.js。
(function (G) {
  const M = (G.M = G.M || {}), index = (m) => { const o = {}; m.cells.split(' ').forEach((k, i) => (o[k] = i)); return o; }, AT = index(M.ICO), SK = index(M.ICS);
  // 装备 → 图形
  const ITEM = { blade: 'blade', awl: 'awl', glove: 'glove', redyarn: 'yarn', soot: 'inkcake', bead: 'bead', glaze: 'glazebit', hemp: 'vest', kudzu: 'robe', shard: 'shard', sandal: 'boots', bellseed: 'tracker', steel: 'sword', spring: 'bow', needlebox: 'box', dyesilk: 'spool', hilt: 'hilt', inkcake: 'inkcake', brushpot: 'pot2', celadon: 'cup', quilt: 'vest', gauze: 'robe', urn: 'urn', b_arm: 'boots', b_mr: 'boots', b_as: 'boots', b_mp: 'boots', b_cd: 'boots', thunder: 'bolt', awlking: 'drill', rainbow: 'rainbow', gale: 'bow', dusk: 'scissor', quench: 'hammer', frostaxe: 'axe', hairpin: 'pin', ridge: 'blade2', qin: 'qin', myriad: 'palette', lampeater: 'lamp', crackle: 'staff', frostpot: 'pot3', chime: 'chime', wellspring: 'bottle', kintsugi: 'kintsugi', thorn: 'thorn', cracked: 'shield', charmrobe: 'robe', ember: 'ember', mound: 'mound', drum: 'drum', huntblade: 'hunt' };
  const find = (k, item) => (item ? (AT['i:' + k] !== undefined ? AT['i:' + k] : AT[ITEM[k]]) : AT[k]);
  const cell = (m, i, c) => `<m-i${c} style="background-position:${((i % m.cols) / (m.cols - 1) * 100).toFixed(3)}% ${(((i / m.cols) | 0) / (m.rows - 1) * 100).toFixed(3)}%"></m-i>`;
  M.icon = (k, item) => (!item && SK[k] !== undefined ? cell(M.ICS, SK[k], ' class="s"') : cell(M.ICO, find(k, item) || 0, ''));
  M.hasIcon = (k, item) => find(k, item) !== undefined;
  // 进游戏前先把界面图片解码好，避免第一次打开商店时一格格冒出来
  M.UIIMG = ['icons', 'skills', 'ring', 'ringa', 'rings', 'panel', 'btnp-l', 'btnp-m', 'btnp-r', 'btn-l', 'btn-m', 'btn-r', 'face', 'faceon', 'topl', 'topm', 'topr', 'bana', 'banb', 'plus', 'joy', 'knob', 'win', 'lose'];
  M.loadUI = () => Promise.all(M.UIIMG.map((k) => { const i = new Image(); i.src = `img/${k}.webp`; (M.uiKeep = M.uiKeep || []).push(i); return i.decode ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; }); }));
})(typeof window !== 'undefined' ? window : globalThis);
