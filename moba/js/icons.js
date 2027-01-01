// 图标：技能、信号和常用按钮在 img/skills.webp，装备在 img/items.webp，都由 tools/icons 渲染。格子名字见 icons-map.js。
(function (G) {
  const M = (G.M = G.M || {}), index = (m) => { const o = {}; m.cells.split(' ').forEach((k, i) => (o[k] = i)); return o; }, SK = index(M.ICS), IT = index(M.ICI);
  const cell = (m, i, c) => `<m-i${c} style="background-position:${((i % m.cols) / (m.cols - 1) * 100).toFixed(3)}% ${(((i / m.cols) | 0) / (m.rows - 1) * 100).toFixed(3)}%"></m-i>`;
  M.icon = (k, item) => (item ? cell(M.ICI, IT[k] || 0, ' class="e"') : cell(M.ICS, SK[k] || 0, ''));
  // 进游戏前先把界面图片解码好，避免第一次打开商店时一格格冒出来
  M.UIIMG = ['skills', 'items', 'ring', 'ringa', 'rings', 'panel', 'btnp-l', 'btnp-m', 'btnp-r', 'btn-l', 'btn-m', 'btn-r', 'face', 'faceon', 'topl', 'topm', 'topr', 'bana', 'banb', 'plus', 'joy', 'knob', 'win', 'lose'];
  M.loadUI = () => Promise.all(M.UIIMG.map((k) => { const i = new Image(); i.src = `img/${k}.webp`; (M.uiKeep = M.uiKeep || []).push(i); return i.decode ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; }); }));
})(typeof window !== 'undefined' ? window : globalThis);
