"""播报的台词。每条先英文后中文，都是自己写的；同一件事有几种说法，轮着念。名字对应 js/main.js 里 ann(...) 的 say。"""

LINES = {
    'welcome': ['炉火已燃，匠人登场。欢迎来到，英雄荣耀！'],
    'move': ['Move out! 全军出击！'],
    'first': ['First blood! 旗开得胜！'],
    'firstx': ['First blood. 敌方先下一城，稳住！'],
    'kill': ['漂亮！敌人倒下了！', '拿下了！击败敌人！', '干净利落！'],
    'dead': ['你被击败了。', '别急，马上回来。'],
    'double': ['Double kill! 双杀！'],
    'triple': ['Triple kill! 三杀！'],
    'quad': ['Quad kill! 四杀，锐不可当！'],
    'penta': ['Penta kill! 五杀，天下无双！'],
    'spree': ['On fire! 势不可挡！'],
    'spree2': ['Unreal! 出神入化！'],
    'spree3': ['Untouchable! 登峰造极！'],
    'ended': ['Streak over! 终结！'],
    'ace': ['Wiped out! 敌方全军覆没！'],
    'aced': ['We are down. 我方全员倒下，守住家门！'],
    'tower': ['Tower down! 摧毁敌方防御塔！', 'Break through! 又推掉一座塔！'],
    'towerx': ['We lost a tower. 我方防御塔被摧毁。'],
    'carpUp': ['织澜锦鲤出现了。'],
    'kilnUp': ['炉荒出现了，小心！'],
    'carp': ['Well done! 我方击败织澜锦鲤！'],
    'carpx': ['敌方击败织澜锦鲤。'],
    'kiln': ['Victory is near! 我方击败炉荒！'],
    'kilnx': ['敌方击败炉荒，守住三路！'],
    'core': ['Defend the core! 敌人打到家门口了！'],
    'win': ['Victory! 这一仗，赢得漂亮！'],
    'lose': ['Defeat. 胜败乃常事，再来一局。'],
}

# 语气：(音高 Hz, 起伏倍数, 英文语速, 中文语速)。连杀越多，喊得越高、起伏越大
MOODS = {'低': (108, 1.05, .84, .92), '稳': (116, 1.15, .82, .95), '亮': (126, 1.25, .8, .95), '燃': (136, 1.32, .78, .94), '炸': (148, 1.42, .74, .9)}
MOOD = {'dead': '低', 'aced': '低', 'towerx': '低', 'carpx': '低', 'lose': '低', 'firstx': '稳', 'carpUp': '稳', 'kilnUp': '稳', 'kilnx': '稳', 'kill': '亮', 'welcome': '亮', 'tower': '亮', 'carp': '亮', 'ended': '亮', 'double': '亮',
        'move': '燃', 'first': '燃', 'triple': '燃', 'spree': '燃', 'spree2': '燃', 'ace': '燃', 'kiln': '燃', 'core': '燃', 'spree3': '炸', 'quad': '炸', 'penta': '炸', 'win': '炸'}
