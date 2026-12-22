# Claude

## basketball（Courtside 3v3）

手机横屏的 3D 网页篮球游戏。

- 游戏代码只有一份：`basketball/index.html`，所有改动都在这里做。
- `basketball/game.html` 只是一个跳转页，把旧链接转到 `index.html`。
- 模型和贴图在 `basketball/assets/`，要通过网页服务器打开才能加载（例如在 `basketball/` 里运行 `python3 -m http.server`，再打开 `http://localhost:8000/`）。
- 身体模型 `basketball/assets/body/body.json` 由 `basketball/tools/convert_mh.js` 从 MakeHuman 基础人体（CC0）生成；`convert_body.js` 是之前机器人素体用的旧转换脚本。

## moba（英雄荣耀）

5V5 三路推塔的 3D 网页 MOBA，单人带四名电脑队友对战电脑。手机触屏和电脑键鼠都能玩。英雄、地图、装备、图标、标志、音乐都是原创，模型、贴图和声音由代码生成，没有外部美术素材。

- 运行：在 `moba/` 里执行 `python3 -m http.server`，再打开 `http://localhost:8000/`。没有构建步骤。
- 手机：左侧摇杆移动，右侧按钮攻击；技能点一下自动瞄准，拖动手动瞄准，拖到“取消”收回。
- 电脑：右键移动和攻击，Q W E 技能，D F 召唤技能，A 普攻，B 回城，P 商店，Tab 战绩；设置里可换成 WASD 移动。
- 普攻范围：自己脚下的大圈就是普攻能打到的地方，敌人踩到圈线时变成金色。设置里可改成攻击时才显示，或关掉。
- 画质：设置里有流畅、标准、精细三档，也可以用网址参数 `?q=0`、`?q=1`、`?q=2` 指定。手机默认标准，变慢时自动降低清晰度。
- 规则与数值：`js/sim.js`（战斗与地图规则）、`js/heroes.js`（英雄）、`js/data.js`（装备、小兵、野怪、塔）、`js/map.js`（地图与寻路）、`js/ai.js`（电脑玩家）。这五个文件不依赖画面，可以在 Node 里运行。
- 画面：`js/gfx.js`（贴图、材质、环境光、后期）、`js/world.js`（场景）、`js/models.js`（英雄、野怪、小兵）、`js/fx.js`（技能特效）、`js/hud.js`（血条和飘字）、`js/view.js`（镜头、阴影、自动调清晰度）。所有着色器和模型在加载时就准备好，对局里不再临时创建，放技能不会卡。
- 界面与操作：`js/ui.js`、`js/icons.js`、`js/input.js`、`js/audio.js`、`js/main.js`。
- 界面图片：`img/` 里的标志、边框和图标由 `tools/forge` 生成，用法写在 `tools/forge/build.js` 开头。
- 标题字体：`css/font.css` 内嵌思源宋体的子集（OFL，许可见 `lib/OFL.txt`）。改了标题文字后用 `tools/forge/font.py` 重新生成。
- 平衡测试：`node moba/tools/simulate.js 局数 难度`，难度 0 入门、1 普通、2 高手。
- `lib/three.min.js` 是 three.js r160（MIT，许可见同目录）。
