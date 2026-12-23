# Where the assets come from

| What | Source | Licence |
| --- | --- | --- |
| Human base mesh, body shapes, skins, eyes, lashes, teeth and tongue, face movements (blink, smile, open mouth …), the spectators' hair and the referee suit (`assets/human/*.json`, `skin_*`, `eye.jpg`, `face.webp`, `ref_suit*`, `crowd.*`) | [MakeHuman](https://static.makehumancommunity.org/about/license.html) core and [system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), reshaped, dressed, simulated and re-baked by the scripts in `tools/human` | CC0 1.0 |
| Movement (`assets/human/motion.json`, clips in `assets/body/body.json`) | [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu), cut and retargeted by `tools/human/motion.py` | free to use, credit below |
| Typefaces of the jerseys, the boards, the score and the menus (`type.js`, cut down to the signs in use): Oswald, © 2016 The Oswald Project Authors, and Barlow Condensed, © 2017 The Barlow Project Authors | [Oswald](https://github.com/googlefonts/OswaldFont), [Barlow](https://github.com/jpt/barlow) | [SIL Open Font License 1.1](https://scripts.sil.org/OFL) |
| Basketball shoes, uniforms, headbands, sleeves, the players' hair, beards and eyebrows, the spectators' clothes, floor, ball, basket, nets, seats, benches, scorer's table, boards | made for this game (code in `tools/human`, `human.js`, `gfx.js`, `hoop.js`, `crowd.js`) | part of this project |

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The MakeHuman files used here were taken from the 2017 packages, whose file headers still name the older AGPL licence. The MakeHuman project has since released the same core and system assets under CC0 (see the links above); the game uses them on those terms.

NBA 2K served only as a visual reference for light, camera and rhythm. No model, texture, animation, sound or interface element of that game is used.
