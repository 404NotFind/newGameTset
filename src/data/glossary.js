export const GLOSSARY_TERMS = {
  ct: {
    title: 'CT（蓄力时间轴）',
    badge: '行动顺序',
    body: '每单位初始依种族/装备起步，按 SPD 累加至 100 即可行动。移动+行动扣 100 CT，仅移动或仅攻击扣 80 CT，待机或受控扣 60 CT。同值时优先顺序：CT 高 > SPD 高 > 我方优先 > 站位序号。',
  },
  sp: {
    title: 'SP（技能充能点）',
    badge: '奥义资源',
    body: '普通攻击（含法杖魔力弹与长弓狙射）命中后自动 +1 SP（站在魔力法阵上回合末再 +1 SP）。SP 蓄满（通常 4 点，白魔导 3 点）时，角色下一次行动优先施放强力主动技「奥义」并耗尽 SP。',
  },
  facing: {
    title: '4 方向朝向与正/侧/背击',
    badge: '站位倍率',
    body: '朝向决定受击方向倍率：正面 1.00×（可触发「正面格挡」减伤 15%）、侧面 1.15×、背面 1.35×（【背击狂潮】局升至 1.80×）且无视正面格挡。',
  },
  lockedTarget: {
    title: '自走棋锁敌对决与职业索敌策略',
    badge: '自走棋特性',
    body: '布阵时可查看各单位开战默认锁定目标（近战/法师默认「就近接敌」、狙击手/炼金/魔眼为「远距狙杀」、忍者/死灵为「残血收割」、龙骑/巫妖为「强敌锁定」）。锁定目标后，双方将原地站桩对决直至分出胜负，期间不会多余走位，施放常规主动技或增益卡牌也不会转移仇恨；仅「疾步换向」「林风迅步」「战术号令」「苍穹跳跃」「盾卫援护」「替身术」「烟幕药瓶」等少数专属脱锁/转火机制及击退位移会重置锁定。',
  },
  energy: {
    title: '统帅能量与产费（初始 1 / 上限 6）',
    badge: '卡牌费用',
    body: '开局初始 1 点能量（部分羁绊可额外 +1），上限 6 点。每次己方单位完成行动 +1 能量，己方单位受到伤害（含反伤）+1 能量。高价值逆转牌消耗 1~4 费。',
  },
  windowLimit: {
    title: '每轮限用 1 张卡牌',
    badge: '出牌节律',
    body: '每次轮到我方单位行动前的决策暂停窗口，统帅至多打出/附着 1 张牌。点击「执行回合」推进后，下一我方决策窗口会自动刷新出牌限额；敌方回合由敌方 AI 自动连续打完。',
  },
  exhaustDeck: {
    title: '法典牌源与一次性牌库',
    badge: '牌库机制',
    body: '卡池由「血脉（种族）+ 职阶（职业）+ 器物（四槽装备）+ 共鸣（激活羁绊）」4 大法典来源汇总！每次行动完随机抽取 1 张；牌打出或随载体阵亡/耗尽有效期后永久进入消耗区（Exhaust），不再洗回卡池。',
  },
  airborne: {
    title: '滞空（Airborne）',
    badge: '龙骑机制',
    body: '龙骑士施放「苍穹跳跃」后进入高空滞空态，期间免疫所有地面普通攻击与法术，且解除地面锁定；下一次轮到其行动时从天砸落造成 1.75× ATK 无视障碍重击！',
  },
  dualWield: {
    title: '二刀流（Dual Wield）',
    badge: '忍者被动',
    body: '普通攻击改为连续两次物理斩击（总期望 1.30× ATK），可连续叠加伤害并破除单次护盾。',
  },
  reaction: {
    title: '受击反应槽（Reaction）',
    badge: '三槽技能',
    body: '单位受到敌方攻击时自动判定触发：如近战反击、先制反击、替身术（每第2次非背刺闪避）、箭矢格挡、魔力护盾（耗1SP减伤40%）、不屈怒火（致命免死）等。',
  },
  raceAffinity: {
    title: '种族亲和与双层羁绊',
    badge: '自走棋羁绊',
    body: '角色转职为本种族亲和职业时，立刻获得 主属性 +5%、SPD +1 的个人亲和红利；同时上场同种族或同派系职业达 (2)/(3)/(4) 人时解锁强力全队光环。',
  },
  terrainMana: {
    title: '魔力法阵（Mana Circle）',
    badge: '地形',
    body: '站在法阵上施放法术或混伤技能时伤害与治疗 +20%（法阵共鸣规则下 +40%），且回合结束若 SP 未满额外 +1 SP。',
  },
  terrainHazard: {
    title: '荆棘泥沼（Hazard）',
    badge: '地形',
    body: '进入泥沼需消耗 2 点移动力（障碍翻倍），且踏入瞬间受到 5% MaxHP 真实伤害。',
  },
  terrainObstacle: {
    title: '石柱障碍（Obstacle）',
    badge: '地形',
    body: '不可通行并阻挡直线贯穿弹道（如贯通狙击），但定点法术与龙骑跳跃可越过；若敌人被斗气冲击击退撞上石柱，额外承受 0.65× ATK 碰撞伤害！',
  },
};

export const GUIDE_SECTIONS = [
  {
    id: 'combat',
    title: '核心机制与自走棋规则',
    icon: '⚔️',
    items: [
      GLOSSARY_TERMS.ct,
      GLOSSARY_TERMS.sp,
      GLOSSARY_TERMS.facing,
      GLOSSARY_TERMS.lockedTarget,
      GLOSSARY_TERMS.airborne,
      {
        title: '移动阻挡、友军借道、ZOC 与忍者穿人',
        badge: '战棋走位',
        body: '友军之间允许借道穿过（不可同格停留）；圣骑与斗士在正交 4 格展开「ZOC 控制区」，敌方非影步单位踏入即强制止步无法绕后；忍者拥有「影步穿人」，可无视敌方单位碰撞与 ZOC 直切后排。',
      },
    ],
  },
  {
    id: 'cards',
    title: '统帅能量与一次性牌库',
    icon: '🃏',
    items: [
      GLOSSARY_TERMS.energy,
      GLOSSARY_TERMS.windowLimit,
      GLOSSARY_TERMS.exhaustDeck,
      {
        title: '扇形手牌与曲线拖拽瞄准',
        badge: '操作交互',
        body: '底部手牌呈弧形扇面展开，悬浮卡牌自动放大立起。直接从手牌按住拖拽到舞台目标单位上即可沿贝塞尔曲线瞄准打出（也支持先点击卡牌再点选目标）。',
      },
      {
        title: '卡牌附着与有效期（validActions）',
        badge: '延迟战术',
        body: '附着/修饰牌附在对应载体角色身上后，会在其接下来 N 次行动内生效（含眩晕扣 CT 消耗）；瞬发指令则立即结算效果并进入消耗区。单名角色最多同时挂载 3 张卡牌。',
      },
      {
        title: '卡牌打断锁敌战术',
        badge: '高阶技巧',
        body: '当核心输出被前排坦克锁死、或被敌方剑士盯上时，为其使用/附着卡牌或对己方施放「疾步换向」位移，即可立刻清空锁定、触发新一轮最优索敌或脱险！',
      },
    ],
  },
  {
    id: 'traits',
    title: '三槽技能与团队羁绊',
    icon: '🛡️',
    items: [
      {
        title: '主动 / 被动 / 受击反应三槽',
        badge: '三槽体系',
        body: '每个角色都能在「部队整备与转职」中跨职业自由混搭主动技、被动技与受击反应技，打造魔武双修的圣骑士或带替身术的黑魔导。',
      },
      GLOSSARY_TERMS.dualWield,
      GLOSSARY_TERMS.reaction,
      GLOSSARY_TERMS.raceAffinity,
      {
        title: '四槽装备与一键自动配装',
        badge: '便利功能',
        body: '角色拥有主手、副手、靴子、饰品 4 个装备栏。点击「⚡ 自动装备」或「⚡ 全队自动配装」，系统会依据该职业权重及卡牌价值自动搭配最优四槽装备。',
      },
      {
        title: 'Boss 与怪物特性',
        badge: '首领机制',
        body: '第 1 关起出现怪物单位，第 4 关可挑战「赤焰古龙 Boss」：免疫击退与眩晕并展开 ZOC；「哥布林爆破手」阵亡会自爆波及周围敌军；「骸骨巨兽」正面减伤且阻挡绕后。',
      },
    ],
  },
  {
    id: 'terrain',
    title: '平面地形与关卡局规则',
    icon: '🗺️',
    items: [
      {
        title: '石砖平地（Plain）',
        badge: '地形',
        body: '标准可通行石砖地面（消耗 1 MOV），不阻挡移动与任何弹道视线。',
      },
      GLOSSARY_TERMS.terrainObstacle,
      GLOSSARY_TERMS.terrainMana,
      GLOSSARY_TERMS.terrainHazard,
      {
        title: '关卡特殊局规则',
        badge: '环境修饰',
        body: '【法阵共鸣】法阵加成升至 +40%；【背击狂潮】背击倍率升至 1.80×；【开局满 SP】全员开场即可直接施放奥义；【纯械无卡令】双方禁用统帅卡牌，纯靠站位与配装破局！',
      },
    ],
  },
];

export function tipAttrs(title, body) {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return `data-tip-title="${esc(title)}" data-tip-body="${esc(body)}"`;
}
