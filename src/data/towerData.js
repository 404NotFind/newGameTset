import { FACING, TERRAIN } from './constants.js';

export const TOWER_MAX_FLOOR = 12;

export const DEPLOY_CAP_BY_FLOOR = [
  { minFloor: 9, cap: 6 },
  { minFloor: 7, cap: 5 },
  { minFloor: 5, cap: 4 },
  { minFloor: 3, cap: 3 },
  { minFloor: 1, cap: 2 },
];

export function getDeployCapForFloor(floor) {
  for (const row of DEPLOY_CAP_BY_FLOOR) {
    if (floor >= row.minFloor) return row.cap;
  }
  return 2;
}

export const TOWER_NODE_TYPES = {
  ENCOUNTER: 'ENCOUNTER',
  ELITE: 'ELITE',
  CAMPFIRE: 'CAMPFIRE',
  SHOP: 'SHOP',
  EVENT: 'EVENT',
  BOSS: 'BOSS',
};

export const TOWER_NODE_META = {
  ENCOUNTER: { icon: '⚔️', label: '遭遇战', color: '#60a5fa' },
  ELITE: { icon: '💀', label: '精英战', color: '#f43f5e' },
  CAMPFIRE: { icon: '🏕️', label: '营火', color: '#34d399' },
  SHOP: { icon: '🏪', label: '行商铁匠', color: '#fbbf24' },
  EVENT: { icon: '❓', label: '奇遇', color: '#c084fc' },
  BOSS: { icon: '👑', label: '古龙 Boss', color: '#ef4444' },
};

export const TOWER_RELICS = {
  ember_furnace: {
    id: 'ember_furnace',
    name: '熔炉余烬',
    icon: '🔥',
    desc: '每场战斗首次通过「弃牌」消耗手牌，额外 +1 统帅能量。',
  },
  seer_hourglass: {
    id: 'seer_hourglass',
    name: '先知沙漏',
    icon: '⌛',
    desc: '每场开局多抽 1 张手牌；发动「战术重抽」时当前行动者额外 +10 CT。',
  },
  vanguard_banner: {
    id: 'vanguard_banner',
    name: '先锋战旗',
    icon: '🚩',
    desc: '战斗开局时，站在前两列（x >= 2）的己方单位立刻获得 +40 护盾。',
  },
  wind_chime: {
    id: 'wind_chime',
    name: '疾风风铃',
    icon: '🎐',
    desc: '全队每场战斗开局初始 CT +20，大幅抢占先手顺位。',
  },
  blood_chalice: {
    id: 'blood_chalice',
    name: '嗜血圣杯',
    icon: '🍷',
    desc: '每回合首次击杀敌人时，全队恢复 8% MaxHP 并 +1 统帅能量。',
  },
  codex_bookmark: {
    id: 'codex_bookmark',
    name: '秘法书签',
    icon: '🔖',
    desc: '团队所有种族与职业派系羁绊激活门槛 -1 人（1 人即可触发 2 人档）！',
  },
  shadow_cloak_pin: {
    id: 'shadow_cloak_pin',
    name: '影舞胸针',
    icon: '🗡️',
    desc: '我方单位发动侧击与背击时，伤害倍率额外 +15%。',
  },
  merchant_seal: {
    id: 'merchant_seal',
    name: '金商火漆',
    icon: '💰',
    desc: '行商所有商品、铁匠锻造与删卡源费用统统打 7.5 折。',
  },
  phoenix_ash: {
    id: 'phoenix_ash',
    name: '不死余灰',
    icon: '🪶',
    desc: '每场战斗限 1 次：我方任意角色首次即将阵亡时免死并保留 20% MaxHP（铁人模式救命神器）。',
  },
  mana_crystal_core: {
    id: 'mana_crystal_core',
    name: '魔能晶核',
    icon: '💎',
    desc: '每场开局初始统帅能量 +1，且战斗能量上限提升至 7 点。',
  },
  guardian_crest: {
    id: 'guardian_crest',
    name: '铁卫纹章',
    icon: '🛡️',
    desc: '我方单位通过羁绊、卡牌与技能获得的护盾量额外 +30%。',
  },
  tactical_dice: {
    id: 'tactical_dice',
    name: '命运双骰',
    icon: '🎲',
    desc: '战后混合战利品三选一扩为四选一，且每次胜利额外 +15 金币。',
  },
};

export const TOWER_EVENTS = [
  {
    id: 'blood_anvil',
    title: '🩸 血祭铁砧',
    desc: '一座仍在灼热跳动的古代锻造台矗立在石室中央，砧铭提示以鲜血可唤醒神兵锋芒。',
    options: [
      { id: 'forge_blood', label: '献祭全队 15% 当前生命：随机将 1 件已装备武器锻造 +1' },
      { id: 'buy_boots', label: '付出 40 金币从暗格取走 1 双精良战靴' },
      { id: 'rest_leave', label: '谨慎祈祷后离开（全队恢复 20% MaxHP）' },
    ],
  },
  {
    id: 'stray_tavern',
    title: '🍺 迷途英灵酒馆',
    desc: '高塔夹层中竟然灯火通明，几位散落各方的战士正在围炉低语。',
    options: [
      { id: 'recruit_discount', label: '支付 60 金币招募 1 名未入队的强力新英雄（无视部分开销）' },
      { id: 'learn_reaction', label: '与老兵切磋：免费解锁 1 个随机跨职业受击反应技能' },
      { id: 'drink_heal', label: '饮用麦酒休整（全队恢复 25% MaxHP，标准模式解除重伤）' },
    ],
  },
  {
    id: 'monolith_trial',
    title: '🗿 纯械试炼石碑',
    desc: '古碑刻着一道古老契约：“弃绝灵卡之助，以阵法与技艺破敌者，必获重赏。”',
    options: [
      { id: 'accept_trial', label: '立下契约：下场战斗强制开启【纯械无卡令】，但立刻获得 1 件遗物 + 50 金币！' },
      { id: 'rub_gold', label: '拓印古文售卖（安全获得 +55 金币）' },
      { id: 'leave', label: '不触碰石碑，转身离开' },
    ],
  },
  {
    id: 'arcane_phantom',
    title: '🔮 秘法导师残影',
    desc: '浮空的水晶球映出一名大魔导的残影，愿为有缘者重塑法典与职阶。',
    options: [
      { id: 'unlock_job_heal', label: '消耗 35 金币解锁 1 个高阶职业转职资格并恢复全队 20% 生命' },
      { id: 'prune_source', label: '请导师整理法典：免费将队伍首名角色的 1 个冗余卡源禁用' },
      { id: 'gain_skill', label: '领悟奥义残卷：免费解锁 1 个跨职业主动技能' },
    ],
  },
  {
    id: 'goblin_chest',
    title: '💣 贪婪哥布林宝箱',
    desc: '一只沉睡爆破手身旁放着一只镶金铁箱，锁孔周围隐约有火药气味。',
    options: [
      { id: 'pry_chest', label: '强行撬开宝箱（70% 获得 90 金币 + 1 件饰品；30% 炸伤全队 20% 生命）' },
      { id: 'safe_loot', label: '谨慎拆走外层金扣（稳定获得 45 金币）' },
    ],
  },
  {
    id: 'wyrm_altar',
    title: '🔥 古龙祭坛',
    desc: '赤焰龙巢前的献祭石柱，供奉黄金可换取对抗古龙之焰的战意庇佑。',
    options: [
      { id: 'gold_blessing', label: '献祭 75 金币：获得下场战斗【快速蓄能】（开局满 SP）+ 全队回满血' },
      { id: 'take_gold', label: '搜刮祭台残金（+40 金币）' },
    ],
  },
];

// 分层敌军配置池（floor 1~12，结合 Lv.1~10 温和等级曲线）
export const TOWER_ENCOUNTERS = {
  tier1: [
    {
      name: '哨卡双匪',
      terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE },
      enemyUnits: [
        { id: 'te1', name: '盗贼先锋', level: 1, raceId: 'human', jobId: 'fighter', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 72, atk: 17, spd: 17 } },
        { id: 'te2', name: '爆破哥布林', level: 1, raceId: 'human', jobId: 'goblin_sapper', x: 8, y: 1, facing: FACING.W, statOverrides: { hp: 58, atk: 15, spd: 20 } },
      ],
    },
    {
      name: '密林斥候组',
      terrain: { '5,2': TERRAIN.OBSTACLE, '4,2': TERRAIN.HAZARD },
      enemyUnits: [
        { id: 'te1', name: '巡林护卫', level: 1, raceId: 'human', jobId: 'paladin', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 78, atk: 16, def: 11, spd: 16 } },
        { id: 'te2', name: '森精灵游弓', level: 1, raceId: 'elf', jobId: 'sniper', x: 9, y: 3, facing: FACING.W, equipmentIds: ['training_bow'], statOverrides: { hp: 60, atk: 17, spd: 20 } },
      ],
    },
    {
      name: '裂核凝胶斥候',
      terrain: { '5,1': TERRAIN.OBSTACLE, '6,3': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '裂核史莱姆', level: 1, raceId: 'arcane_kin', jobId: 'crystal_slime', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 80, mag: 16, def: 9, spd: 16 } },
        { id: 'te2', name: '裂核子体', level: 1, raceId: 'arcane_kin', jobId: 'crystal_slime', x: 8, y: 3, facing: FACING.W, statOverrides: { hp: 68, mag: 15, def: 8, spd: 18 } },
      ],
    },
  ],
  tier2: [
    {
      name: '黑铁巡逻小队',
      terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '2,2': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '黑铁卫士', level: 3, raceId: 'dwarf', jobId: 'paladin', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 105, atk: 20, def: 13, spd: 18 } },
        { id: 'te2', name: '爆破哥布林', level: 3, raceId: 'human', jobId: 'goblin_sapper', x: 7, y: 0, facing: FACING.W, statOverrides: { hp: 68, atk: 18, spd: 21 } },
        { id: 'te3', name: '见习黑魔', level: 3, raceId: 'arcane_kin', jobId: 'black_mage', x: 9, y: 3, facing: FACING.W, equipmentIds: ['star_staff'], statOverrides: { hp: 68, mag: 22, spd: 19 } },
      ],
    },
    {
      name: '暗影伏兵团',
      terrain: { '5,2': TERRAIN.OBSTACLE, '6,1': TERRAIN.HAZARD, '6,3': TERRAIN.HAZARD },
      enemyUnits: [
        { id: 'te1', name: '狂暴斗士', level: 3, raceId: 'dragonkin', jobId: 'fighter', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 100, atk: 22, spd: 20 } },
        { id: 'te2', name: '影刃忍者', level: 3, raceId: 'human', jobId: 'ninja', x: 7, y: 4, facing: FACING.W, statOverrides: { hp: 70, atk: 21, spd: 24 } },
        { id: 'te3', name: '森卫祭司', level: 3, raceId: 'elf', jobId: 'white_mage', x: 9, y: 2, facing: FACING.W, equipmentIds: ['sacred_rod'], statOverrides: { hp: 76, mag: 20, spd: 20 } },
      ],
    },
    {
      name: '石像鬼与噬金宝箱',
      terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '7,2': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '黑曜石像鬼', level: 3, raceId: 'dwarf', jobId: 'obsidian_gargoyle', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 104, atk: 19, def: 13, spd: 19 } },
        { id: 'te2', name: '噬金宝箱怪', level: 3, raceId: 'dwarf', jobId: 'mimic_chest', x: 7, y: 1, facing: FACING.W, statOverrides: { hp: 92, atk: 21, def: 11, spd: 20 } },
        { id: 'te3', name: '荆棘邪教徒', level: 3, raceId: 'arcane_kin', jobId: 'thorn_cultist', x: 9, y: 3, facing: FACING.W, statOverrides: { hp: 72, mag: 18, spd: 19 } },
      ],
    },
  ],
  elite5: {
    name: '💀 第 5 层精英 · 骸骨守门卫队',
    rules: ['backstab_frenzy'],
    terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '2,2': TERRAIN.MANA_CIRCLE, '8,2': TERRAIN.MANA_CIRCLE },
    enemyUnits: [
      { id: 'te1', name: '骸骨巨兽', level: 5, raceId: 'dwarf', jobId: 'bone_behemoth', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 160, atk: 21, def: 15, spd: 16 } },
      { id: 'te2', name: '虚空凝视者', level: 5, raceId: 'arcane_kin', jobId: 'void_eye', x: 9, y: 1, facing: FACING.W, statOverrides: { hp: 76, mag: 20, spd: 20 } },
      { id: 'te3', name: '爆破哥布林', level: 5, raceId: 'human', jobId: 'goblin_sapper', x: 7, y: 3, facing: FACING.W, statOverrides: { hp: 66, atk: 17, spd: 22 } },
      { id: 'te4', name: '猩红狙击', level: 5, raceId: 'elf', jobId: 'sniper', x: 9, y: 4, facing: FACING.W, equipmentIds: ['hunters_bow'], statOverrides: { hp: 68, atk: 21, spd: 22 } },
    ],
  },
  tier3: [
    {
      name: '星辉秘廊守卫',
      terrain: { '5,0': TERRAIN.OBSTACLE, '5,4': TERRAIN.OBSTACLE, '2,2': TERRAIN.MANA_CIRCLE, '8,2': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '红莲圣骑', level: 6, raceId: 'human', jobId: 'paladin', x: 7, y: 2, facing: FACING.W, equipmentIds: ['iron_broadsword', 'knight_shield'], statOverrides: { hp: 128, atk: 21, def: 12, spd: 19 } },
        { id: 'te2', name: '霜寒巫妖', level: 6, raceId: 'arcane_kin', jobId: 'frost_lich', x: 9, y: 1, facing: FACING.W, equipmentIds: ['frost_scepter'], statOverrides: { hp: 86, mag: 21, spd: 19 } },
        { id: 'te3', name: '虚空凝视者', level: 6, raceId: 'arcane_kin', jobId: 'void_eye', x: 9, y: 3, facing: FACING.W, statOverrides: { hp: 74, mag: 20, spd: 21 } },
        { id: 'te4', name: '爆破哥布林', level: 6, raceId: 'human', jobId: 'goblin_sapper', x: 7, y: 0, facing: FACING.W, statOverrides: { hp: 64, atk: 16, spd: 23 } },
      ],
    },
    {
      name: '血斧掠夺军团',
      terrain: { '5,2': TERRAIN.OBSTACLE, '6,1': TERRAIN.HAZARD, '6,3': TERRAIN.HAZARD, '2,2': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '血怒狂战', level: 6, raceId: 'dragonkin', jobId: 'berserker', x: 7, y: 2, facing: FACING.W, equipmentIds: ['berserk_greataxe'], statOverrides: { hp: 125, atk: 24, spd: 20 } },
        { id: 'te2', name: '骸骨巨兽', level: 6, raceId: 'dwarf', jobId: 'bone_behemoth', x: 7, y: 3, facing: FACING.W, statOverrides: { hp: 145, atk: 19, def: 14, spd: 16 } },
        { id: 'te3', name: '炼金火铳手', level: 6, raceId: 'dwarf', jobId: 'alchemist', x: 9, y: 0, facing: FACING.W, equipmentIds: ['gunblade_cannon'], statOverrides: { hp: 78, atk: 18, mag: 15, spd: 21 } },
        { id: 'te4', name: '暗影忍者', level: 6, raceId: 'human', jobId: 'ninja', x: 8, y: 4, facing: FACING.W, statOverrides: { hp: 74, atk: 23, spd: 26 } },
      ],
    },
    {
      name: '邪教仪式与灵吸怪',
      terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '8,2': TERRAIN.MANA_CIRCLE },
      enemyUnits: [
        { id: 'te1', name: '黑曜石像鬼', level: 6, raceId: 'dwarf', jobId: 'obsidian_gargoyle', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 120, atk: 20, def: 14, spd: 19 } },
        { id: 'te2', name: '噬影恶灵', level: 6, raceId: 'arcane_kin', jobId: 'shadow_wraith', x: 7, y: 0, facing: FACING.W, statOverrides: { hp: 78, atk: 22, spd: 25 } },
        { id: 'te3', name: '噬魂灵吸怪', level: 6, raceId: 'arcane_kin', jobId: 'mind_flayer', x: 9, y: 2, facing: FACING.W, statOverrides: { hp: 82, mag: 21, spd: 21 } },
        { id: 'te4', name: '荆棘邪教徒', level: 6, raceId: 'arcane_kin', jobId: 'thorn_cultist', x: 9, y: 4, facing: FACING.W, statOverrides: { hp: 76, mag: 18, spd: 20 } },
      ],
    },
  ],
  elite9: {
    name: '💀 第 9 层精英 · 双巫妖冰渊仪阵',
    rules: ['mana_surge'],
    terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '2,2': TERRAIN.MANA_CIRCLE, '8,2': TERRAIN.MANA_CIRCLE, '6,2': TERRAIN.HAZARD },
    enemyUnits: [
      { id: 'te1', name: '骸骨巨兽', level: 8, raceId: 'dwarf', jobId: 'bone_behemoth', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 175, atk: 20, def: 15, spd: 16 } },
      { id: 'te2', name: '霜寒巫妖甲', level: 8, raceId: 'arcane_kin', jobId: 'frost_lich', x: 9, y: 1, facing: FACING.W, equipmentIds: ['frost_scepter'], statOverrides: { hp: 96, mag: 21, spd: 19 } },
      { id: 'te3', name: '虚空凝视者', level: 8, raceId: 'arcane_kin', jobId: 'void_eye', x: 9, y: 3, facing: FACING.W, statOverrides: { hp: 76, mag: 19, spd: 21 } },
      { id: 'te4', name: '狂暴龙骑', level: 8, raceId: 'dragonkin', jobId: 'dragoon', x: 8, y: 0, facing: FACING.W, equipmentIds: ['dragon_lance'], statOverrides: { hp: 100, atk: 22, spd: 20 } },
      { id: 'te5', name: '火药哥布林', level: 8, raceId: 'human', jobId: 'goblin_sapper', x: 7, y: 4, facing: FACING.W, statOverrides: { hp: 60, atk: 15, spd: 22 } },
    ],
  },
  tier4: [
    {
      name: '龙巢外围禁卫队',
      terrain: { '5,0': TERRAIN.OBSTACLE, '5,4': TERRAIN.OBSTACLE, '2,2': TERRAIN.MANA_CIRCLE, '8,2': TERRAIN.MANA_CIRCLE, '6,1': TERRAIN.HAZARD },
      enemyUnits: [
        { id: 'te1', name: '红莲圣骑', level: 9, raceId: 'human', jobId: 'paladin', x: 7, y: 2, facing: FACING.W, equipmentIds: ['iron_broadsword', 'knight_shield'], statOverrides: { hp: 132, atk: 21, def: 12, spd: 19 } },
        { id: 'te2', name: '骸骨巨兽', level: 9, raceId: 'dwarf', jobId: 'bone_behemoth', x: 7, y: 3, facing: FACING.W, statOverrides: { hp: 162, atk: 18, def: 13, spd: 16 } },
        { id: 'te3', name: '霜寒巫妖', level: 9, raceId: 'arcane_kin', jobId: 'frost_lich', x: 9, y: 1, facing: FACING.W, equipmentIds: ['frost_scepter'], statOverrides: { hp: 90, mag: 20, spd: 20 } },
        { id: 'te4', name: '苍鹰狙击', level: 9, raceId: 'elf', jobId: 'sniper', x: 10, y: 4, facing: FACING.W, equipmentIds: ['hunters_bow'], statOverrides: { hp: 68, atk: 21, spd: 23 } },
        { id: 'te5', name: '暗影死灵', level: 9, raceId: 'arcane_kin', jobId: 'necromancer', x: 9, y: 3, facing: FACING.W, equipmentIds: ['soul_lantern'], statOverrides: { hp: 72, mag: 20, spd: 20 } },
      ],
    },
    {
      name: '发条构装与幽影收割队',
      terrain: { '5,1': TERRAIN.OBSTACLE, '5,3': TERRAIN.OBSTACLE, '8,2': TERRAIN.MANA_CIRCLE, '6,2': TERRAIN.HAZARD },
      enemyUnits: [
        { id: 'te1', name: '发条构装巨像', level: 9, raceId: 'dwarf', jobId: 'clockwork_sentinel', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 160, atk: 20, mag: 16, def: 15, spd: 16 } },
        { id: 'te2', name: '噬金宝箱怪', level: 9, raceId: 'dwarf', jobId: 'mimic_chest', x: 7, y: 3, facing: FACING.W, statOverrides: { hp: 105, atk: 23, def: 12, spd: 21 } },
        { id: 'te3', name: '噬影恶灵', level: 9, raceId: 'arcane_kin', jobId: 'shadow_wraith', x: 8, y: 0, facing: FACING.W, statOverrides: { hp: 80, atk: 23, spd: 25 } },
        { id: 'te4', name: '噬魂灵吸怪', level: 9, raceId: 'arcane_kin', jobId: 'mind_flayer', x: 9, y: 1, facing: FACING.W, statOverrides: { hp: 84, mag: 22, spd: 21 } },
        { id: 'te5', name: '荆棘邪教徒', level: 9, raceId: 'arcane_kin', jobId: 'thorn_cultist', x: 9, y: 4, facing: FACING.W, statOverrides: { hp: 78, mag: 20, spd: 20 } },
      ],
    },
  ],
  boss12: {
    name: '👑 第 12 层关底 Boss · 赤焰古龙·伊格尼斯',
    rules: ['mana_surge'],
    terrain: {
      '5,0': TERRAIN.OBSTACLE,
      '5,4': TERRAIN.OBSTACLE,
      '2,2': TERRAIN.MANA_CIRCLE,
      '8,2': TERRAIN.MANA_CIRCLE,
      '6,1': TERRAIN.HAZARD,
      '6,3': TERRAIN.HAZARD,
    },
    enemyUnits: [
      { id: 'e_boss_wyrm', name: '赤焰古龙·伊格尼斯', level: 10, raceId: 'dragonkin', jobId: 'crimson_wyrm', x: 9, y: 2, facing: FACING.W, statOverrides: { hp: 400, atk: 24, mag: 20, def: 13, res: 11, spd: 17 } },
      { id: 'e_behemoth', name: '骸骨巨兽', level: 9, raceId: 'dwarf', jobId: 'bone_behemoth', x: 7, y: 2, facing: FACING.W, statOverrides: { hp: 175, atk: 18, def: 14, res: 7, spd: 15 } },
      { id: 'e_lich', name: '霜寒巫妖', level: 9, raceId: 'arcane_kin', jobId: 'frost_lich', x: 8, y: 0, facing: FACING.W, equipmentIds: ['frost_scepter'], statOverrides: { hp: 92, mag: 21, res: 13, spd: 19 } },
      { id: 'e_void_eye', name: '虚空凝视者', level: 9, raceId: 'arcane_kin', jobId: 'void_eye', x: 8, y: 4, facing: FACING.W, statOverrides: { hp: 70, mag: 18, res: 12, spd: 20 } },
      { id: 'e_sapper_boss', name: '火药哥布林', level: 9, raceId: 'human', jobId: 'goblin_sapper', x: 7, y: 1, facing: FACING.W, statOverrides: { hp: 56, atk: 15, spd: 22 } },
    ],
  },
};
