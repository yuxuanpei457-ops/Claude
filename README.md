# Claude

## basketball（Courtside 3v3）

手机横屏的 3D 网页篮球游戏。

- 游戏代码只有一份：`basketball/index.html`，所有改动都在这里做。
- `basketball/game.html` 只是一个跳转页，把旧链接转到 `index.html`。
- 模型和贴图在 `basketball/assets/`，要通过网页服务器打开才能加载（例如在 `basketball/` 里运行 `python3 -m http.server`，再打开 `http://localhost:8000/`）。
- 身体模型 `basketball/assets/body/body.json` 由 `basketball/tools/convert_mh.js` 从 MakeHuman 基础人体（CC0）生成；`convert_body.js` 是之前机器人素体用的旧转换脚本。
- 对手的大脑在 `basketball/coach.js`：记录玩家的打法，定出防守和战术，再由场上的判断执行。只有在 Claude 的 artifact 里打开、并且 artifact 声明了 `sample` 能力时才会请 Claude 来定战术；网页版用内置教练，页面里不放任何密钥。

## moba（英雄荣耀）

5V5 三路推塔的 3D 网页 MOBA，单人带四名电脑队友对战电脑。手机触屏和电脑键鼠都能玩。英雄、地图、装备、图标、标志、音乐都是原创，模型、贴图和声音由代码生成。外部素材有两样：英雄的人体底模来自 MakeHuman 的基础人体（CC0，公有领域），说明见 `moba/lib/MAKEHUMAN-CC0.txt`；播报的录音由开源语音模型 Kokoro（Apache-2.0）念出，嗓音是调出来的，不是任何真人，制作步骤见 `moba/tools/voice/`。

- 运行：在 `moba/` 里执行 `python3 -m http.server`，再打开 `http://localhost:8000/`。没有构建步骤。
- 手机：左侧摇杆移动，右侧按钮攻击；技能点一下自动瞄准，拖动手动瞄准，拖到“取消”收回。
- 边走边操作：左手推着摇杆，右手可以同时买装备、翻商店、攻击、放技能。对局里的商店停在右侧，不挡住战场。
- 电脑：右键移动和攻击，Q W E 技能，D F 召唤技能，A 普攻，B 回城，P 商店，Tab 战绩；设置里可换成 WASD 移动。
- 音乐开关：首页、选英雄页和对局右上角都有音符按钮，点一下关，再点一下开。
- 普攻范围：自己脚下的大圈就是普攻能打到的地方，敌人踩到圈线时变成金色。设置里可改成攻击时才显示，或关掉。
- 画质：设置里有流畅、标准、精细三档，也可以用网址参数 `?q=0`、`?q=1`、`?q=2` 指定。手机默认标准，变慢时自动降低清晰度。
- 规则与数值：`js/sim.js`（战斗与地图规则）、`js/heroes.js`（英雄）、`js/data.js`（装备、小兵、野怪、塔）、`js/map.js`（地图与寻路）、`js/ai.js`（电脑英雄的手上功夫：补刀、走位、放技能、躲技能）、`js/plan.js`（电脑英雄的大局：各自给守塔、补线、打野、抓人、推进打分，挑最值得的做，没有到点就触发的动作）、`js/fight.js`（开打之前先估胜负：人数、血量、技能冷却、站位，权重由 `tools/train` 练出来）。这些文件不依赖画面，可以在 Node 里运行。
- 教练：选英雄页里可以打开“请 Claude 当对面的教练”，默认关闭。打开后每隔三十多秒把对面看得见的局势发给 Claude，由它给电脑队伍定打法；走位和技能仍由电脑自己完成。每局最多十四次，用的是玩家自己的 Claude 用量；没允许、断网、额度用完时电脑照自己的判断打。代码在 `js/coach.js`。
- 画面：`js/gfx.js`（贴图、材质、环境光、后期）、`js/world.js`（场景）、`js/props.js`（路边摆件，坛子木箱可以打碎）、`js/kit.js`（建筑和摆件的模型）、`js/actor.js` 与 `js/models.js`（英雄和动作）、`js/beasts.js`（小兵和野怪）、`js/vfx.js`（特效引擎：显卡上跑的粒子、贴花、光壳、光束、拖尾）、`js/fx.js`（特效的积木和打击感）、`js/spells.js`（每位英雄每个技能的特效配方）、`js/hud.js`（血条和飘字）、`js/view.js`（镜头、阴影、自动调清晰度）。所有着色器和模型在加载时就准备好，对局里不再临时创建，放技能不会卡。iPhone 上每个着色器最多用 16 张贴图，超了整块东西会画不出来，加贴图前先数一遍。
- 出招动作：`js/motion.js`（按关键姿势解关节、画兵器弧光）、`js/moves.js`（每位英雄的普攻三连、三个技能和位移动作）、`js/gait.js`（走路：脚踩实地、起步、急停、转身，走着的时候上半身照样出招）。
- 模型：`assets/` 里的英雄、小兵、野怪、建筑、植物和地面由 `tools/atelier` 里的脚本生成（需要 Blender 的 Python 模块 `bpy`）。英雄用 `make.py <英雄>`，长相在 `faces.py` 里调，其余用 `makekit.py tower|props|beast`，用法写在文件开头。素材大小变了，记得改 `js/actor.js` 里的 `SIZE`，加载条靠它估算进度。
- 界面与操作：`js/ui.js`、`js/icons.js`、`js/input.js`、`js/audio.js`、`js/main.js`。
- 界面图片：`img/` 里的标志、边框、按钮由 `tools/forge` 生成，用法写在 `tools/forge/build.js` 开头。技能图标 `img/skills.webp` 和装备图标 `img/items.webp` 由 `tools/icons` 用 Blender 摆场景渲染，再磨成厚涂笔触：场景写在 `skills.py`、`items.py`，`make.py 输出目录` 出图，`pack.py 输出目录 skills|items moba目录` 拼成图集并更新 `js/icons-map.js`。
- 特效素材：`assets/vfx.js` 里的火焰、爆炸、水花、符纹由 `tools/vfx` 生成：`fluid.py` 算火苗和尘团，`blast.py` 算爆炸，`marks.py` 画地面图案，`pack.py` 打包。
- 播报：`assets/voice.js` 里是提前录好的真人感语音，由 `tools/voice` 生成。台词和语气写在 `lines.py`；`make.py` 用开源语音模型 Kokoro（Apache-2.0）调出一副原创嗓子，中英文都由它念，每句念十来遍，用语音识别挑咬字最准的一遍，再加上场馆混响打包。
- 标题字体：`css/font.css` 内嵌思源宋体的子集（OFL，许可见 `lib/OFL.txt`）。改了标题文字后用 `tools/forge/font.py` 重新生成。
- 平衡测试：`node moba/tools/simulate.js 局数 难度`，难度 0 入门、1 普通、2 高手。
- 电脑英雄新旧对打：`node moba/tools/train/arena.js 甲目录 乙目录 局数`，目录里各放一份 `ai.js` 和 `plan.js`，每组阵容互换红蓝各打一局，最后给出胜率和经济差。
- 训练电脑英雄：`tools/train/skirmish.js` 只打小规模团战，`tools/train/evolve.js` 让一组权重互相对打、留下赢的再变异，`tools/train/fit.py` 用对局记录拟合估胜负的权重。练出来的数写在 `js/fight.js` 开头。
- `lib/three.min.js` 是 three.js r160（MIT，许可见同目录）。
