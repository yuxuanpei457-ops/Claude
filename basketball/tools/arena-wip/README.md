# 看台红色助威衫：暂停时的存档

这个分支没有做完，不要合并。它从 PR 255（LED 大屏）的最后一个提交 `f584d1b` 开始。

## 现在到哪里

- 第一个提交是游戏本身的改动：`arena.js` 的衣服颜色和 `crowdLook`，`crowd.js` 和 `courtside.js` 里球衣底下那件衣服的颜色。
- 还不能运行：`arena.js` 的 `crowdLook` 里 `u` 声明了两次，把后加的那个改名即可。
- 没有拍过图，没有跑过测试。

## 接下来的打算

1. 主场球迷大多穿红色助威衫，白色和花哨的颜色少见，客队球迷区仍是蓝色。
2. 看台从场边往上有明暗层次，整体不变暗。
3. LED 屏换色时，上面几排观众被照亮。
4. 台阶的灯带更亮。
5. 身后视角的镜头虚化属于灯光和镜头那条线，改之前先问。

## 这里的脚本

都是拍图和检查用的，不进游戏。原来放在 `/tmp/w`，里面的路径按那里写。

- `var.js`：同一瞬间换几种看台拍图；`v2.js`、`v3.js`、`v5.js` 是试过的参数；`cols.py` 把几张图叠在一起。
- `fatlas.js`：看观众贴图。`p37a.py`：第一个提交是用它改出来的。
- `moment.js`、`shots.js`、`shott.js`、`led.js`、`ft.sh`、`ev.sh`、`endshow.js`、`qbreak2.js`、`intro.js`、`menu.js`、`tiers.js`：各个镜头和场面。
- `lost.js`、`warmstar.js`、`warmreal.js`、`trilist.js`、`rim.js`：检查。
- `srv.sh`、`freeze.sh`、`testall.sh`：本地服务器、冻结一份、跑全部测试。
