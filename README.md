# Claude

## basketball（Courtside 3v3）

手机横屏的 3D 网页篮球游戏。

- 游戏代码只有一份：`basketball/index.html`，所有改动都在这里做。
- `basketball/game.html` 只是一个跳转页，把旧链接转到 `index.html`。
- 模型和贴图在 `basketball/assets/`，要通过网页服务器打开才能加载（例如在 `basketball/` 里运行 `python3 -m http.server`，再打开 `http://localhost:8000/`）。
- 身体模型 `basketball/assets/body/body.json` 由 `basketball/tools/convert_mh.js` 从 MakeHuman 基础人体（CC0）生成；`convert_body.js` 是之前机器人素体用的旧转换脚本。
