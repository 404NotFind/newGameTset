import { PASSIVE_SKILLS } from './skills.js';
import { getTraitForJob, isRaceAffinityJob, RACES } from './races.js';

export const MAX_UNIT_LEVEL = 10;
export const EXP_PER_LEVEL = 100;

export const TARGETING_STRATEGIES = {
  nearest: {
    id: 'nearest',
    icon: '🎯',
    name: '就近接敌',
    shortLabel: '最近',
    desc: '优先锁定移动+攻击范围内距离最近的敌军（同距优先低血）。',
  },
  farthest: {
    id: 'farthest',
    icon: '🏹',
    name: '远距狙杀',
    shortLabel: '最远',
    desc: '优先锁定移动+攻击范围内距离最远的敌军，专点敌方后排！',
  },
  lowest_hp: {
    id: 'lowest_hp',
    icon: '🗡️',
    name: '残血收割',
    shortLabel: '残血',
    desc: '优先锁定移动+攻击范围内当前生命值最低的敌军。',
  },
  highest_threat: {
    id: 'highest_threat',
    icon: '🐉',
    name: '强敌锁定',
    shortLabel: '强敌',
    desc: '优先锁定移动+攻击范围内主攻属性(ATK/MAG)最高的敌方核心。',
  },
};

export const LEVEL_BASE_LV1 = {
  hp: 120,
  atk: 20,
  mag: 20,
  def: 10,
  res: 10,
  spd: 20,
  mov: 3,
  rng: 1,
  maxSp: 4,
};

export function getLevelBaseStats(level = 1) {
  const lv = Math.max(1, Math.min(MAX_UNIT_LEVEL, Math.floor(level || 1)));
  const d = lv - 1;
  return {
    hp: LEVEL_BASE_LV1.hp + d * 8,
    atk: LEVEL_BASE_LV1.atk + d * 2,
    mag: LEVEL_BASE_LV1.mag + d * 2,
    def: LEVEL_BASE_LV1.def + d * 1,
    res: LEVEL_BASE_LV1.res + d * 1,
    spd: LEVEL_BASE_LV1.spd + Math.floor(d / 3),
    mov: LEVEL_BASE_LV1.mov,
    rng: LEVEL_BASE_LV1.rng,
    maxSp: LEVEL_BASE_LV1.maxSp,
  };
}

export const JOBS = {
  paladin: {
    id: 'paladin',
    name: '圣骑士',
    shortTitle: '圣骑',
    short: '骑',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { hp: 3 },
    targetingStrategy: 'nearest',
    classTrait: 'vanguard',
    color: '#d97706',
    baseStats: { hp: 168, atk: 33, mag: 16, def: 16, res: 12, spd: 20, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'holy_blade',
    defaultPassive: 'front_guard',
    defaultReaction: 'counter_strike',
    defaultWeapon: 'iron_broadsword',
    jobCards: ['iron_fortress'],
    desc: '前排圣盾核心，能挥出吸血圣光剑并以骑士盾拦截刺杀。',
  },
  dragoon: {
    id: 'dragoon',
    name: '龙骑士',
    shortTitle: '龙骑',
    short: '龙',
    tier: 3,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'paladin', need: 1 },
      { jobId: 'berserker', need: 1 },
    ],
    masteryBonus: { hp: 5, atk: 2, spd: 1 },
    targetingStrategy: 'highest_threat',
    classTrait: 'vanguard',
    color: '#ea580c',
    baseStats: { hp: 152, atk: 38, mag: 10, def: 13, res: 9, spd: 22, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'dragon_jump',
    defaultPassive: 'pierce_mastery',
    defaultReaction: 'dragon_heart',
    defaultWeapon: 'dragon_lance',
    jobCards: ['war_cry'],
    desc: '高空跃起免疫地面攻击，下回合降下无视障碍的毁灭枪击！',
  },
  fighter: {
    id: 'fighter',
    name: '斗士',
    shortTitle: '斗士',
    short: '斗',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { atk: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'vanguard',
    color: '#ca8a04',
    baseStats: { hp: 148, atk: 39, mag: 8, def: 12, res: 8, spd: 23, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'aura_blast',
    defaultPassive: 'weapon_atk_up',
    defaultReaction: 'strike_back',
    defaultWeapon: 'heavy_warhammer',
    jobCards: ['war_cry'],
    desc: '近战破阵猛将，擅长击退撞墙与近战先制反击。',
  },
  ninja: {
    id: 'ninja',
    name: '忍者',
    shortTitle: '忍者',
    short: '忍',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'fighter', need: 1 },
      { jobId: 'sniper', need: 1 },
    ],
    masteryBonus: { atk: 1, spd: 1 },
    targetingStrategy: 'lowest_hp',
    classTrait: 'shadow',
    color: '#dc2626',
    baseStats: { hp: 112, atk: 35, mag: 12, def: 7, res: 9, spd: 28, mov: 4, rng: 1, maxSp: 4 },
    defaultSkill: 'shadow_backstab',
    defaultPassive: 'dual_wield',
    defaultReaction: 'shadow_evade',
    defaultWeapon: 'shadow_dagger',
    jobCards: ['shadow_ambush'],
    desc: '极限速度与高机动，二刀流双段连斩与替身闪避令后排胆寒。',
  },
  sniper: {
    id: 'sniper',
    name: '狙击手',
    shortTitle: '狙击',
    short: '狙',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { spd: 1 },
    targetingStrategy: 'farthest',
    classTrait: 'shadow',
    color: '#0ea5e9',
    baseStats: { hp: 108, atk: 34, mag: 10, def: 7, res: 8, spd: 24, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'piercing_arrow',
    defaultPassive: 'concentration',
    defaultReaction: 'arrow_guard',
    defaultWeapon: 'hunters_bow',
    jobCards: ['shadow_ambush'],
    desc: '超远射程穿云矢手，集中无视正面格挡并能反制远程对射。',
  },
  monk: {
    id: 'monk',
    name: '武僧',
    shortTitle: '武僧',
    short: '僧',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'fighter', need: 1 },
      { jobId: 'white_mage', need: 1 },
    ],
    masteryBonus: { hp: 4, def: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'sanctum',
    color: '#f59e0b',
    baseStats: { hp: 145, atk: 36, mag: 16, def: 11, res: 11, spd: 24, mov: 4, rng: 1, maxSp: 4 },
    defaultSkill: 'earth_render',
    defaultPassive: 'chakra_body',
    defaultReaction: 'counter_strike',
    defaultWeapon: 'iron_knuckles',
    jobCards: ['sanctum_blessing'],
    desc: '高续航气功大师，地裂波动可无视石柱轰击一条直线。',
  },
  black_mage: {
    id: 'black_mage',
    name: '黑魔导士',
    shortTitle: '黑魔',
    short: '黑',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { mag: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'elemental',
    color: '#6366f1',
    baseStats: { hp: 104, atk: 10, mag: 41, def: 6, res: 15, spd: 21, mov: 3, rng: 3, maxSp: 4 },
    defaultSkill: 'fireball',
    defaultPassive: 'magic_power_up',
    defaultReaction: 'mana_shield',
    defaultWeapon: 'storm_arcane_staff',
    jobCards: ['mana_focus'],
    desc: '爆裂面伤核心，自带职业超魔卡「魔力聚焦」与耗SP护盾。',
  },
  white_mage: {
    id: 'white_mage',
    name: '白魔导士',
    shortTitle: '白魔',
    short: '白',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { res: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'sanctum',
    color: '#10b981',
    baseStats: { hp: 118, atk: 12, mag: 35, def: 8, res: 16, spd: 22, mov: 3, rng: 3, maxSp: 3 },
    defaultSkill: 'holy_heal',
    defaultPassive: 'swift_prayer',
    defaultReaction: 'auto_regen',
    defaultWeapon: 'sacred_rod',
    jobCards: ['sanctum_blessing'],
    desc: '圣光支援核心，高频率抬血并能在受击后自动再生回转。',
  },
  time_mage: {
    id: 'time_mage',
    name: '时魔导士',
    shortTitle: '时魔',
    short: '时',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'black_mage', need: 1 },
      { jobId: 'white_mage', need: 1 },
    ],
    masteryBonus: { mag: 1, spd: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'sanctum',
    color: '#a855f7',
    baseStats: { hp: 106, atk: 11, mag: 36, def: 7, res: 15, spd: 24, mov: 3, rng: 3, maxSp: 4 },
    defaultSkill: 'chrono_slow',
    defaultPassive: 'quick_cast',
    defaultReaction: 'time_warp',
    defaultWeapon: 'star_staff',
    jobCards: ['chrono_boost'],
    desc: '时间轴操控者，重力迟滞直接削减敌方 CT，受击还可加速拉条。',
  },
  spellblade: {
    id: 'spellblade',
    name: '魔剑士',
    shortTitle: '魔剑',
    short: '剑',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'paladin', need: 1 },
      { jobId: 'black_mage', need: 1 },
    ],
    masteryBonus: { atk: 1, mag: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'elemental',
    color: '#8b5cf6',
    baseStats: { hp: 136, atk: 29, mag: 29, def: 11, res: 13, spd: 23, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'thunder_slash',
    defaultPassive: 'arcane_blade',
    defaultReaction: 'spell_counter',
    defaultWeapon: 'rune_saber',
    jobCards: ['mana_focus'],
    desc: '物魔双修近战法师，普攻附魔且自带「魔力聚焦」强化雷光魔剑。',
  },
  berserker: {
    id: 'berserker',
    name: '狂战士',
    shortTitle: '狂战',
    short: '狂',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'fighter', need: 1 },
      { jobId: 'paladin', need: 1 },
    ],
    masteryBonus: { hp: 4, atk: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'vanguard',
    color: '#b91c1c',
    baseStats: { hp: 162, atk: 34, mag: 6, def: 13, res: 8, spd: 21, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'blood_cleave',
    defaultPassive: 'blood_frenzy',
    defaultReaction: 'undying_rage',
    defaultWeapon: 'berserk_greataxe',
    jobCards: ['blood_rage'],
    desc: '血量越低越狂暴的近战战神，十字重劈回盾且濒死触发一次不屈怒火。',
  },
  necromancer: {
    id: 'necromancer',
    name: '死灵术士',
    shortTitle: '死灵',
    short: '灵',
    tier: 3,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'black_mage', need: 1 },
      { jobId: 'time_mage', need: 1 },
    ],
    masteryBonus: { hp: 4, mag: 2, res: 1 },
    targetingStrategy: 'lowest_hp',
    classTrait: 'elemental',
    color: '#7e22ce',
    baseStats: { hp: 112, atk: 10, mag: 34, def: 9, res: 18, spd: 21, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'soul_drain',
    defaultPassive: 'curse_aura',
    defaultReaction: 'bone_armor',
    defaultWeapon: 'soul_lantern',
    jobCards: ['soul_harvest'],
    desc: '汲取敌人灵魂转化为自身护盾并削减 CT，携带「灵魂收割」击杀可回能量。',
  },
  bard: {
    id: 'bard',
    name: '吟游诗人',
    shortTitle: '诗人',
    short: '诗',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'white_mage', need: 1 },
      { jobId: 'sniper', need: 1 },
    ],
    masteryBonus: { mag: 1, spd: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'sanctum',
    color: '#ec4899',
    baseStats: { hp: 118, atk: 12, mag: 27, def: 11, res: 17, spd: 24, mov: 3, rng: 4, maxSp: 3 },
    defaultSkill: 'inspiring_ballad',
    defaultPassive: 'tempo_melody',
    defaultReaction: 'encore_step',
    defaultWeapon: 'celestial_harp',
    jobCards: ['war_anthem'],
    desc: '群体治疗并全队推进 CT 的节奏核心，受击触发返场舞步快速拉条。',
  },
  alchemist: {
    id: 'alchemist',
    name: '炼金枪手',
    shortTitle: '炼金',
    short: '炼',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'sniper', need: 1 },
      { jobId: 'black_mage', need: 1 },
    ],
    masteryBonus: { atk: 1, mag: 1 },
    targetingStrategy: 'farthest',
    classTrait: 'shadow',
    color: '#0d9488',
    baseStats: { hp: 120, atk: 27, mag: 23, def: 11, res: 13, spd: 23, mov: 3, rng: 5, maxSp: 4 },
    defaultSkill: 'alchemical_bomb',
    defaultPassive: 'volatile_mix',
    defaultReaction: 'smoke_flask',
    defaultWeapon: 'gunblade_cannon',
    jobCards: ['shadow_ambush'],
    desc: '远程混伤爆破专家，投掷十字烈弹无视防御，受击扔出烟幕打断敌方锁敌。',
  },
  // ===== 新增一/二/三级职业与五大种族专属职业 =====
  scout: {
    id: 'scout',
    name: '斥候游侠',
    shortTitle: '斥候',
    short: '斥',
    tier: 1,
    masteryNeed: 1,
    prereqs: [],
    masteryBonus: { spd: 1 },
    targetingStrategy: 'lowest_hp',
    weaponStyle: 'bow',
    classTrait: 'shadow',
    color: '#14b8a6',
    baseStats: { hp: 116, atk: 32, mag: 10, def: 8, res: 8, spd: 26, mov: 4, rng: 3, maxSp: 4 },
    defaultSkill: 'quick_volley',
    defaultPassive: 'fleet_foot',
    defaultReaction: 'evasive_roll',
    defaultWeapon: 'wind_longbow',
    jobCards: ['shadow_ambush'],
    desc: '高机动 T1 游击弓手，追击残血目标并在每次奥义后自动拉条抢先手。',
  },
  templar: {
    id: 'templar',
    name: '圣殿骑士',
    shortTitle: '圣殿',
    short: '殿',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'paladin', need: 1 },
      { jobId: 'white_mage', need: 1 },
    ],
    masteryBonus: { hp: 4, res: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'vanguard',
    color: '#f59e0b',
    baseStats: { hp: 158, atk: 30, mag: 25, def: 15, res: 16, spd: 21, mov: 3, rng: 2, maxSp: 4 },
    defaultSkill: 'radiant_lance',
    defaultPassive: 'aegis_vow',
    defaultReaction: 'holy_barrier',
    defaultWeapon: 'iron_broadsword',
    jobCards: ['iron_fortress'],
    desc: 'T2 圣光前排骑士，展开 ZOC 阻滞敌军并以混伤圣枪穿刺直线敌人。',
  },
  elementalist: {
    id: 'elementalist',
    name: '元素使',
    shortTitle: '元素',
    short: '元',
    tier: 2,
    masteryNeed: 2,
    prereqs: [
      { jobId: 'black_mage', need: 1 },
      { jobId: 'sniper', need: 1 },
    ],
    masteryBonus: { mag: 1, res: 1 },
    targetingStrategy: 'farthest',
    weaponStyle: 'staff',
    classTrait: 'elemental',
    color: '#38bdf8',
    baseStats: { hp: 108, atk: 12, mag: 38, def: 7, res: 15, spd: 23, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'tempest_bolt',
    defaultPassive: 'elemental_flow',
    defaultReaction: 'static_field',
    defaultWeapon: 'thunder_staff',
    jobCards: ['mana_focus'],
    desc: 'T2 远程点杀法师，专锁敌方最远后排并以风暴雷矢穿透魔抗削减 CT。',
  },
  royal_commander: {
    id: 'royal_commander',
    name: '圣冠剑圣',
    shortTitle: '剑圣',
    short: '王',
    tier: 3,
    raceOnly: 'human',
    masteryNeed: 2,
    prereqs: [
      { jobId: 'paladin', need: 1 },
      { jobId: 'spellblade', need: 1 },
    ],
    masteryBonus: { hp: 5, atk: 1, def: 1 },
    targetingStrategy: 'highest_threat',
    classTrait: 'vanguard',
    color: '#eab308',
    baseStats: { hp: 164, atk: 34, mag: 27, def: 15, res: 14, spd: 23, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'sovereign_slash',
    defaultPassive: 'royal_aura',
    defaultReaction: 'parry_riposte',
    defaultWeapon: 'rune_saber',
    jobCards: ['war_cry'],
    desc: '【人类专属 T3】统御前排的王权剑圣，十字圣裁鼓舞全队加速，受击亦可精准招架反击！',
  },
  dragon_sovereign: {
    id: 'dragon_sovereign',
    name: '古龙圣武',
    shortTitle: '龙武',
    short: '皇',
    tier: 3,
    raceOnly: 'dragonkin',
    masteryNeed: 2,
    prereqs: [
      { jobId: 'berserker', need: 1 },
      { jobId: 'monk', need: 1 },
    ],
    masteryBonus: { hp: 6, atk: 2, def: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'vanguard',
    color: '#dc2626',
    baseStats: { hp: 174, atk: 38, mag: 12, def: 15, res: 12, spd: 22, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'draconic_nova',
    defaultPassive: 'dragon_scales',
    defaultReaction: 'molten_counter',
    defaultWeapon: 'dragon_lance',
    jobCards: ['blood_rage'],
    desc: '【龙裔专属 T3】觉醒太古龙脉的战神，展开重装 ZOC 并以破甲龙息配合龙焰反噬压制敌阵。',
  },
  starlight_archer: {
    id: 'starlight_archer',
    name: '星辉魔弓',
    shortTitle: '星弓',
    short: '星',
    tier: 3,
    raceOnly: 'elf',
    masteryNeed: 2,
    prereqs: [
      { jobId: 'sniper', need: 1 },
      { jobId: 'bard', need: 1 },
    ],
    masteryBonus: { atk: 1, mag: 1, spd: 1 },
    targetingStrategy: 'farthest',
    weaponStyle: 'bow',
    classTrait: 'shadow',
    color: '#34d399',
    baseStats: { hp: 112, atk: 30, mag: 26, def: 8, res: 13, spd: 26, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'starfall_arrow',
    defaultPassive: 'starlight_sight',
    defaultReaction: 'wind_veil',
    defaultWeapon: 'wind_longbow',
    jobCards: ['shadow_ambush'],
    desc: '【精灵专属 T3】超远程物魔双修神射手，星陨魔矢削减敌人 CT 并自带清风防锁定护幕。',
  },
  archmage: {
    id: 'archmage',
    name: '星界大魔导',
    shortTitle: '星魔',
    short: '界',
    tier: 3,
    raceOnly: 'arcane_kin',
    masteryNeed: 2,
    prereqs: [
      { jobId: 'black_mage', need: 1 },
      { jobId: 'time_mage', need: 1 },
    ],
    masteryBonus: { mag: 2, res: 1, spd: 1 },
    targetingStrategy: 'highest_threat',
    weaponStyle: 'staff',
    classTrait: 'elemental',
    color: '#818cf8',
    baseStats: { hp: 108, atk: 10, mag: 44, def: 7, res: 18, spd: 23, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'astral_meteor',
    defaultPassive: 'arcane_font',
    defaultReaction: 'spell_absorption',
    defaultWeapon: 'storm_arcane_staff',
    jobCards: ['mana_focus'],
    desc: '【秘法裔专属 T3】奥术顶点支配者，召唤星界陨灭轰击敌方核心并可虹吸法术回 SP。',
  },
  rune_smith: {
    id: 'rune_smith',
    name: '符文铁匠',
    shortTitle: '铁匠',
    short: '匠',
    tier: 3,
    raceOnly: 'dwarf',
    masteryNeed: 2,
    prereqs: [
      { jobId: 'alchemist', need: 1 },
      { jobId: 'paladin', need: 1 },
    ],
    masteryBonus: { hp: 5, def: 2, atk: 1 },
    targetingStrategy: 'nearest',
    classTrait: 'sanctum',
    color: '#d97706',
    baseStats: { hp: 162, atk: 33, mag: 18, def: 18, res: 14, spd: 19, mov: 3, rng: 2, maxSp: 4 },
    defaultSkill: 'runic_cannon',
    defaultPassive: 'forge_mastery',
    defaultReaction: 'rune_bulwark',
    defaultWeapon: 'heavy_warhammer',
    jobCards: ['iron_fortress'],
    desc: '【矮人专属 T3】矮人古锻重炮大师，可从次排轰出十字震退炮击并层层叠加符文护盾。',
  },
};

export const MONSTER_JOBS = {
  goblin_sapper: {
    id: 'goblin_sapper',
    name: '哥布林爆破手',
    shortTitle: '爆破',
    short: '爆',
    isMonster: true,
    isBoss: false,
    classTrait: null,
    color: '#65a30d',
    baseStats: { hp: 108, atk: 25, mag: 6, def: 8, res: 6, spd: 24, mov: 4, rng: 1, maxSp: 4 },
    defaultSkill: 'aura_blast',
    defaultPassive: 'goblin_boom_passive',
    defaultReaction: 'counter_strike',
    defaultWeapon: 'shadow_dagger',
    jobCards: [],
    desc: '高机动爆破怪物，阵亡时引爆火药桶对周围敌人造成 38 点真实爆炸伤害！',
  },
  void_eye: {
    id: 'void_eye',
    name: '虚空凝视者',
    shortTitle: '魔眼',
    short: '眼',
    isMonster: true,
    isBoss: false,
    weaponStyle: 'staff',
    targetingStrategy: 'farthest',
    classTrait: null,
    color: '#9333ea',
    baseStats: { hp: 125, atk: 10, mag: 32, def: 8, res: 18, spd: 22, mov: 3, rng: 5, maxSp: 4 },
    defaultSkill: 'void_gaze',
    defaultPassive: 'curse_aura',
    defaultReaction: 'void_phase',
    defaultWeapon: 'star_staff',
    jobCards: [],
    desc: '远距浮空深渊魔眼，射线无视魔抗并在受击时相位跃迁加速。',
  },
  bone_behemoth: {
    id: 'bone_behemoth',
    name: '骸骨巨兽',
    shortTitle: '骨兽',
    short: '骨',
    isMonster: true,
    isBoss: false,
    classTrait: null,
    color: '#94a3b8',
    baseStats: { hp: 245, atk: 31, mag: 8, def: 22, res: 12, spd: 16, mov: 2, rng: 1, maxSp: 4 },
    defaultSkill: 'bone_slam',
    defaultPassive: 'bone_bulwark',
    defaultReaction: 'bone_armor',
    defaultWeapon: 'heavy_warhammer',
    jobCards: [],
    desc: '重装白骨巨壁，展开 ZOC 阻挡绕后并在受击时自动叠甲。',
  },
  frost_lich: {
    id: 'frost_lich',
    name: '霜寒巫妖',
    shortTitle: '巫妖',
    short: '霜',
    isMonster: true,
    isBoss: false,
    weaponStyle: 'staff',
    targetingStrategy: 'highest_threat',
    classTrait: null,
    color: '#0284c7',
    baseStats: { hp: 155, atk: 12, mag: 34, def: 10, res: 20, spd: 21, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'frost_nova_skill',
    defaultPassive: 'magic_power_up',
    defaultReaction: 'mana_shield',
    defaultWeapon: 'frost_scepter',
    jobCards: [],
    desc: '高魔抗亡灵大法师，寒冰爆环大范围伤害并削减命中者 35 CT。',
  },
  crimson_wyrm: {
    id: 'crimson_wyrm',
    name: '赤焰古龙·Boss',
    shortTitle: '古龙',
    short: '龙王',
    isMonster: true,
    isBoss: true,
    immuneKnockback: true,
    immuneStun: true,
    weaponStyle: 'staff',
    targetingStrategy: 'nearest',
    classTrait: null,
    color: '#dc2626',
    baseStats: { hp: 480, atk: 40, mag: 36, def: 21, res: 19, spd: 20, mov: 3, rng: 2, maxSp: 3 },
    defaultSkill: 'inferno_breath',
    defaultPassive: 'boss_resilience',
    defaultReaction: 'dragon_heart',
    defaultWeapon: 'heavy_warhammer',
    jobCards: [],
    desc: '关底古龙 Boss：免疫击退与眩晕，展开 ZOC 威压并每隔 3 次攻击喷吐十字龙息！',
  },
  // ===== 新增 7 种异兽与地下城怪物 =====
  crystal_slime: {
    id: 'crystal_slime',
    name: '裂核史莱姆',
    shortTitle: '泥怪',
    short: '泥',
    isMonster: true,
    isBoss: false,
    weaponStyle: 'staff',
    targetingStrategy: 'nearest',
    classTrait: null,
    color: '#22c55e',
    baseStats: { hp: 145, atk: 12, mag: 27, def: 13, res: 11, spd: 19, mov: 3, rng: 2, maxSp: 3 },
    defaultSkill: 'acid_splash',
    defaultPassive: 'slime_split_passive',
    defaultReaction: 'corrosive_ooze',
    defaultWeapon: 'apprentice_wand',
    jobCards: [],
    desc: '凝胶分裂系怪物：受到物理伤害降低 15%，回合结束自动再生，受击还会反溅酸液！',
  },
  obsidian_gargoyle: {
    id: 'obsidian_gargoyle',
    name: '黑曜石像鬼',
    shortTitle: '石鬼',
    short: '鬼',
    isMonster: true,
    isBoss: false,
    targetingStrategy: 'highest_threat',
    classTrait: null,
    color: '#475569',
    baseStats: { hp: 165, atk: 30, mag: 10, def: 19, res: 14, spd: 21, mov: 3, rng: 1, maxSp: 4 },
    defaultSkill: 'stone_dive',
    defaultPassive: 'stone_skin_passive',
    defaultReaction: 'petrify_shell',
    defaultWeapon: 'heavy_warhammer',
    jobCards: [],
    desc: '高塔警戒石翼怪：展开 ZOC 拦截绕后，正面受击减伤 20% 并在回合末硬化叠盾。',
  },
  mimic_chest: {
    id: 'mimic_chest',
    name: '噬金宝箱怪',
    shortTitle: '宝箱',
    short: '箱',
    isMonster: true,
    isBoss: false,
    targetingStrategy: 'lowest_hp',
    classTrait: null,
    color: '#b45309',
    baseStats: { hp: 150, atk: 34, mag: 10, def: 15, res: 10, spd: 22, mov: 2, rng: 1, maxSp: 3 },
    defaultSkill: 'jaw_crunch',
    defaultPassive: 'greedy_ambush',
    defaultReaction: 'sticky_tongue',
    defaultWeapon: 'heavy_warhammer',
    jobCards: [],
    desc: '拟态伏击怪物：开局 +1 SP 蓄势，攻势无视正面格挡，受击还能黏液减敌人 CT！',
  },
  mind_flayer: {
    id: 'mind_flayer',
    name: '噬魂灵吸怪',
    shortTitle: '灵吸',
    short: '脑',
    isMonster: true,
    isBoss: false,
    weaponStyle: 'staff',
    targetingStrategy: 'farthest',
    classTrait: null,
    color: '#a855f7',
    baseStats: { hp: 132, atk: 10, mag: 36, def: 8, res: 19, spd: 23, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'mind_blast',
    defaultPassive: 'psionic_drain',
    defaultReaction: 'psychic_cloak',
    defaultWeapon: 'star_staff',
    jobCards: [],
    desc: '深渊灵能怪物：专锁最远后排施放心灵震爆（-30 CT），受击触发干扰打断所有锁敌！',
  },
  thorn_cultist: {
    id: 'thorn_cultist',
    name: '荆棘邪教徒',
    shortTitle: '教徒',
    short: '邪',
    isMonster: true,
    isBoss: false,
    weaponStyle: 'staff',
    targetingStrategy: 'nearest',
    classTrait: null,
    color: '#be123c',
    baseStats: { hp: 118, atk: 10, mag: 29, def: 8, res: 15, spd: 21, mov: 3, rng: 4, maxSp: 4 },
    defaultSkill: 'ritual_bolt',
    defaultPassive: 'dark_ritual_passive',
    defaultReaction: 'thorn_ward',
    defaultWeapon: 'soul_lantern',
    jobCards: [],
    desc: '叠攻型仪式施法者：每回合结束永久成长 MAG +3、SPD +1，拖延越久威胁越致命！',
  },
  clockwork_sentinel: {
    id: 'clockwork_sentinel',
    name: '发条构装巨像',
    shortTitle: '巨像',
    short: '机',
    isMonster: true,
    isBoss: false,
    immuneKnockback: true,
    targetingStrategy: 'nearest',
    classTrait: null,
    color: '#d97706',
    baseStats: { hp: 235, atk: 30, mag: 24, def: 21, res: 16, spd: 17, mov: 2, rng: 2, maxSp: 4 },
    defaultSkill: 'hyper_beam',
    defaultPassive: 'clockwork_plating',
    defaultReaction: 'barricade_mode',
    defaultWeapon: 'gunblade_cannon',
    jobCards: [],
    desc: '精密机械防壁：免疫击退且展开 ZOC，受击开启铁壁减伤加盾，满 SP 射出穿甲光束。',
  },
  shadow_wraith: {
    id: 'shadow_wraith',
    name: '噬影恶灵',
    shortTitle: '恶灵',
    short: '灵',
    isMonster: true,
    isBoss: false,
    targetingStrategy: 'lowest_hp',
    classTrait: null,
    color: '#6366f1',
    baseStats: { hp: 116, atk: 33, mag: 16, def: 7, res: 14, spd: 27, mov: 4, rng: 1, maxSp: 4 },
    defaultSkill: 'reaper_scythe',
    defaultPassive: 'ethereal_body',
    defaultReaction: 'phase_fade',
    defaultWeapon: 'shadow_dagger',
    jobCards: [],
    desc: '穿人幽影刺客：无视敌军碰撞与 ZOC 直切残血目标，且每 2 次非背刺受击虚化完全闪避！',
  },
};

export function getJob(jobId) {
  return JOBS[jobId] || MONSTER_JOBS[jobId] || null;
}

export function getJobTargetingStrategy(jobId) {
  const job = getJob(jobId);
  const key = job?.targetingStrategy || 'nearest';
  return TARGETING_STRATEGIES[key] || TARGETING_STRATEGIES.nearest;
}

export const SLOT_LABELS = {
  weapon: '主手武器',
  offhand: '副手 / 防具',
  boots: '靴子',
  accessory: '饰品',
};

export const EQUIPMENT = {
  // ===== 主手武器 (weapon) =====
  storm_arcane_staff: {
    id: 'storm_arcane_staff',
    name: '奥术雷杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'time_mage', 'spellblade', 'necromancer', 'elementalist', 'archmage'],
    bonus: { mag: 6, rng: 1 },
    cards: ['chain_lightning', 'chain_lightning', 'arcane_missile'],
    description: 'MAG+6, RNG+1 | 绑定 3 张卡（闪电链×2 + 奥术飞弹×1）提升抽率',
  },
  star_staff: {
    id: 'star_staff',
    name: '星木法杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'elementalist', 'archmage'],
    bonus: { mag: 8, rng: 1 },
    cards: ['arcane_missile', 'arcane_missile'],
    description: 'MAG+8, RNG+1 | 绑定 2 张卡（奥术飞弹×2）',
  },
  thunder_staff: {
    id: 'thunder_staff',
    name: '雷鸣法杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'time_mage', 'necromancer', 'elementalist', 'archmage'],
    bonus: { mag: 5, spd: 2, rng: 1 },
    cards: ['chain_lightning', 'chain_lightning'],
    description: 'MAG+5, SPD+2, RNG+1 | 绑定 2 张卡（闪电链×2）',
  },
  sacred_rod: {
    id: 'sacred_rod',
    name: '圣辉权杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['white_mage', 'paladin', 'time_mage', 'bard', 'templar'],
    bonus: { mag: 5, res: 3, rng: 1 },
    cards: ['sanctuary_ward', 'sanctuary_ward'],
    description: 'MAG+5, RES+3, RNG+1 | 绑定 2 张卡（圣域加护×2）',
  },
  frost_scepter: {
    id: 'frost_scepter',
    name: '霜寒权杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'time_mage', 'necromancer', 'white_mage', 'elementalist', 'archmage'],
    bonus: { mag: 10, res: 4, rng: 1 },
    cards: ['frost_nova', 'frost_nova'],
    description: 'MAG+10, RES+4, RNG+1 | 绑定 2 张卡（极寒新星×2）',
  },
  soul_lantern: {
    id: 'soul_lantern',
    name: '幽魂提灯',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['necromancer', 'black_mage', 'time_mage', 'archmage'],
    bonus: { mag: 11, hp: 12, rng: 1 },
    cards: ['soul_harvest', 'soul_harvest'],
    description: 'MAG+11, HP+12, RNG+1 | 绑定 2 张卡（灵魂收割×2）',
  },
  celestial_harp: {
    id: 'celestial_harp',
    name: '天籁竖琴',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['bard', 'white_mage', 'time_mage'],
    bonus: { mag: 8, spd: 3, rng: 1 },
    cards: ['war_anthem', 'sanctuary_ward'],
    description: 'MAG+8, SPD+3, RNG+1 | 绑定（凯旋战歌 + 圣域加护）',
  },
  rune_saber: {
    id: 'rune_saber',
    name: '魔纹佩剑',
    slot: 'weapon',
    allowedJobs: ['spellblade', 'paladin', 'ninja', 'templar', 'royal_commander'],
    bonus: { atk: 4, mag: 5 },
    cards: ['elemental_surge', 'elemental_surge'],
    description: 'ATK+4, MAG+5 | 绑定 2 张卡（元素超载×2）',
  },
  dragon_lance: {
    id: 'dragon_lance',
    name: '苍龙长枪',
    slot: 'weapon',
    allowedJobs: ['dragoon', 'paladin', 'fighter', 'berserker', 'templar', 'royal_commander', 'dragon_sovereign'],
    bonus: { atk: 6, hp: 10 },
    cards: ['dragon_dive', 'dragon_dive'],
    description: 'ATK+6, HP+10 | 绑定 2 张卡（苍龙破阵×2）',
  },
  berserk_greataxe: {
    id: 'berserk_greataxe',
    name: '嗜血巨斧',
    slot: 'weapon',
    allowedJobs: ['berserker', 'fighter', 'dragoon', 'dragon_sovereign', 'rune_smith'],
    bonus: { atk: 12, hp: 15, spd: -1 },
    cards: ['blood_rage', 'blood_rage'],
    description: 'ATK+12, HP+15, SPD-1 | 绑定 2 张卡（鲜血狂怒×2）',
  },
  hunters_bow: {
    id: 'hunters_bow',
    name: '猎鹰长弓',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['sniper', 'alchemist', 'scout', 'starlight_archer'],
    bonus: { atk: 4, rng: 2 },
    cards: [],
    description: 'ATK+4, RNG+2 | 超远狙击长弓（总射程6，无卡不稀释卡池）',
  },
  wind_longbow: {
    id: 'wind_longbow',
    name: '疾风长弓',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['sniper', 'alchemist', 'scout', 'starlight_archer'],
    bonus: { atk: 2, spd: 3, rng: 1 },
    cards: [],
    description: 'ATK+2, SPD+3, RNG+1 | 高速先手长弓（总射程5，无卡）',
  },
  gunblade_cannon: {
    id: 'gunblade_cannon',
    name: '炼金火铳',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['alchemist', 'sniper', 'starlight_archer', 'rune_smith'],
    bonus: { atk: 7, mag: 6, rng: 1 },
    cards: ['shadow_ambush'],
    description: 'ATK+7, MAG+6, RNG+1 | 绑定 1 张卡（暗影奇袭×1）',
  },
  iron_broadsword: {
    id: 'iron_broadsword',
    name: '铁制阔剑',
    slot: 'weapon',
    allowedJobs: ['paladin', 'fighter', 'spellblade', 'berserker', 'templar', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { atk: 5 },
    cards: [],
    description: 'ATK+5 | 纯属性单手剑（无卡）',
  },
  heavy_warhammer: {
    id: 'heavy_warhammer',
    name: '破甲战锤',
    slot: 'weapon',
    allowedJobs: ['fighter', 'paladin', 'dragoon', 'berserker', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { atk: 7, spd: -1 },
    cards: ['dragon_dive'],
    description: 'ATK+7, SPD-1 | 绑定 1 张卡（苍龙破阵×1）',
  },
  shadow_dagger: {
    id: 'shadow_dagger',
    name: '夜影双刃',
    slot: 'weapon',
    allowedJobs: ['ninja', 'scout'],
    bonus: { atk: 4, spd: 2 },
    cards: [],
    description: 'ATK+4, SPD+2 | 轻巧忍者双刃（无卡）',
  },
  iron_knuckles: {
    id: 'iron_knuckles',
    name: '精铁拳套',
    slot: 'weapon',
    allowedJobs: ['monk', 'fighter', 'dragon_sovereign'],
    bonus: { atk: 5, hp: 12 },
    cards: [],
    description: 'ATK+5, HP+12 | 格斗拳套（无卡）',
  },

  // ===== 高塔远征·初始武器（基础木/铁制，不参与掉落与商店高级池） =====
  worn_sword: {
    id: 'worn_sword',
    name: '粗铁短剑',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['paladin', 'fighter', 'spellblade', 'berserker', 'dragoon', 'templar', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { atk: 2 },
    cards: [],
    description: 'ATK+2 | 轻便的初始铁剑，待战后掉落更强武器替换',
  },
  apprentice_wand: {
    id: 'apprentice_wand',
    name: '学徒木杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    starterOnly: true,
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade', 'elementalist', 'archmage'],
    bonus: { mag: 2, rng: 1 },
    cards: ['arcane_missile'],
    description: 'MAG+2, RNG+1 | 绑定 1 张卡（奥术飞弹×1）的初始木杖',
  },
  training_bow: {
    id: 'training_bow',
    name: '猎户短弓',
    slot: 'weapon',
    weaponStyle: 'bow',
    starterOnly: true,
    allowedJobs: ['sniper', 'alchemist', 'scout', 'starlight_archer'],
    bonus: { atk: 2, rng: 1 },
    cards: [],
    description: 'ATK+2, RNG+1 | 远征起步用的简易短弓',
  },
  rusty_dagger: {
    id: 'rusty_dagger',
    name: '旧铁短刃',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['ninja', 'scout'],
    bonus: { atk: 2, spd: 1 },
    cards: [],
    description: 'ATK+2, SPD+1 | 忍者随身的轻型初始短刃',
  },
  novice_spear: {
    id: 'novice_spear',
    name: '木柄铁枪',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['dragoon', 'paladin', 'fighter', 'berserker', 'templar', 'dragon_sovereign'],
    bonus: { atk: 3 },
    cards: [],
    description: 'ATK+3 | 龙骑起步用的简易木柄长枪',
  },
  cloth_wraps: {
    id: 'cloth_wraps',
    name: '粗布缠手',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['monk', 'fighter', 'dragon_sovereign'],
    bonus: { atk: 2, hp: 6 },
    cards: [],
    description: 'ATK+2, HP+6 | 武僧缠绕双拳的初始布带',
  },

  // ===== 副手 / 防具 (offhand) =====
  knight_shield: {
    id: 'knight_shield',
    name: '骑士盾',
    slot: 'offhand',
    allowedJobs: ['paladin', 'white_mage', 'fighter', 'berserker', 'templar', 'royal_commander', 'rune_smith'],
    bonus: { def: 4, hp: 15 },
    cards: ['shield_guard', 'shield_guard'],
    description: 'DEF+4, HP+15 | 绑定 2 张卡（盾卫援护×2）',
  },
  thorn_buckler: {
    id: 'thorn_buckler',
    name: '荆棘圆盾',
    slot: 'offhand',
    allowedJobs: ['paladin', 'fighter', 'berserker', 'spellblade', 'dragoon', 'templar', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { hp: 24, def: 6, atk: 5 },
    cards: [],
    description: 'HP+24, DEF+6, ATK+5 | 攻防一体反伤圆盾（无卡不稀释卡池）',
  },
  steel_plate: {
    id: 'steel_plate',
    name: '精钢重甲',
    slot: 'offhand',
    allowedJobs: ['paladin', 'dragoon', 'fighter', 'monk', 'berserker', 'templar', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { hp: 22, def: 5, spd: -1 },
    cards: [],
    description: 'HP+22, DEF+5, SPD-1 | 纯防御重甲（无卡）',
  },
  arcane_robe: {
    id: 'arcane_robe',
    name: '魔纹法袍',
    slot: 'offhand',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'spellblade', 'necromancer', 'bard', 'alchemist', 'elementalist', 'starlight_archer', 'archmage'],
    bonus: { mag: 3, res: 5, hp: 10 },
    cards: [],
    description: 'MAG+3, RES+5, HP+10 | 法系护袍（无卡）',
  },
  spell_tome: {
    id: 'spell_tome',
    name: '秘法典籍',
    slot: 'offhand',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade', 'alchemist', 'elementalist', 'archmage'],
    bonus: { mag: 7, res: 4 },
    cards: ['mana_focus'],
    description: 'MAG+7, RES+4 | 绑定 1 张卡（魔力聚焦×1）',
  },
  shadow_cloak: {
    id: 'shadow_cloak',
    name: '暗影斗篷',
    slot: 'offhand',
    allowedJobs: ['ninja', 'sniper', 'dragoon', 'spellblade', 'alchemist', 'bard', 'scout', 'starlight_archer'],
    bonus: { spd: 2, mov: 1 },
    cards: [],
    description: 'SPD+2, MOV+1 | 机动斗篷（无卡）',
  },
  holy_chalice: {
    id: 'holy_chalice',
    name: '圣光圣杯',
    slot: 'offhand',
    allowedJobs: ['white_mage', 'paladin', 'time_mage', 'monk', 'bard', 'templar', 'royal_commander', 'starlight_archer', 'rune_smith'],
    bonus: { mag: 4, res: 4 },
    cards: ['sanctuary_ward'],
    description: 'MAG+4, RES+4 | 绑定 1 张卡（圣域加护×1）',
  },

  // ===== 靴子 (boots) =====
  light_boots: {
    id: 'light_boots',
    name: '疾风战靴',
    slot: 'boots',
    allowedJobs: ['all'],
    bonus: { spd: 2 },
    cards: ['quick_pivot', 'quick_pivot'],
    description: 'SPD+2 | 绑定 2 张卡（疾步换向×2，全职业通用）',
  },
  iron_greaves: {
    id: 'iron_greaves',
    name: '铁壁战靴',
    slot: 'boots',
    allowedJobs: ['paladin', 'fighter', 'dragoon', 'berserker', 'monk', 'spellblade', 'templar', 'royal_commander', 'dragon_sovereign', 'rune_smith'],
    bonus: { hp: 20, def: 5 },
    cards: ['iron_fortress'],
    description: 'HP+20, DEF+5 | 绑定 1 张卡（符文壁垒×1）',
  },
  wing_boots: {
    id: 'wing_boots',
    name: '疾风翼靴',
    slot: 'boots',
    allowedJobs: ['all'],
    bonus: { spd: 3, mov: 1, atk: 2 },
    cards: ['quick_pivot'],
    description: 'SPD+3, MOV+1, ATK+2 | 绑定 1 张卡（疾步换向×1，全职业通用）',
  },
  shadow_tabi: {
    id: 'shadow_tabi',
    name: '影步足袋',
    slot: 'boots',
    allowedJobs: ['ninja', 'sniper', 'alchemist', 'fighter', 'berserker', 'monk', 'scout', 'dragon_sovereign', 'starlight_archer'],
    bonus: { spd: 3, atk: 4 },
    cards: ['shadow_ambush'],
    description: 'SPD+3, ATK+4 | 绑定 1 张卡（暗影奇袭×1）',
  },
  rune_slippers: {
    id: 'rune_slippers',
    name: '符文秘履',
    slot: 'boots',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade', 'alchemist', 'elementalist', 'starlight_archer', 'archmage'],
    bonus: { mag: 5, res: 4, spd: 2 },
    cards: ['mana_focus'],
    description: 'MAG+5, RES+4, SPD+2 | 绑定 1 张卡（魔力聚焦×1）',
  },

  // ===== 饰品 (accessory) =====
  pocket_watch: {
    id: 'pocket_watch',
    name: '秘银怀表',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { spd: 1 },
    cards: ['chrono_boost', 'chrono_boost'],
    description: 'SPD+1 | 绑定 2 张卡（时计加速×2，全职业通用）',
  },
  power_ring: {
    id: 'power_ring',
    name: '力量指环',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { atk: 5 },
    cards: [],
    description: 'ATK+5 | 纯属性输出饰品（无卡）',
  },
  mana_earring: {
    id: 'mana_earring',
    name: '魔导耳环',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { mag: 5 },
    cards: [],
    description: 'MAG+5 | 纯属性法强饰品（无卡）',
  },
  vitality_amulet: {
    id: 'vitality_amulet',
    name: '生命护符',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { hp: 25, def: 2 },
    cards: [],
    description: 'HP+25, DEF+2 | 生存向护符（无卡）',
  },
  vampire_fang: {
    id: 'vampire_fang',
    name: '血族獠牙',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { atk: 6, hp: 18 },
    cards: ['blood_rage'],
    description: 'ATK+6, HP+18 | 绑定 1 张卡（鲜血狂怒×1）',
  },
  eagle_monocle: {
    id: 'eagle_monocle',
    name: '鹰眼单片镜',
    slot: 'accessory',
    allowedJobs: ['sniper', 'alchemist', 'black_mage', 'necromancer', 'scout', 'elementalist', 'starlight_archer', 'archmage'],
    bonus: { atk: 5, rng: 1 },
    cards: [],
    description: 'ATK+5, RNG+1 | 远程射程增幅饰品（无卡）',
  },
  phoenix_feather: {
    id: 'phoenix_feather',
    name: '不死鸟尾羽',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { hp: 28, res: 5 },
    cards: ['sanctum_blessing'],
    description: 'HP+28, RES+5 | 绑定 1 张卡（圣域启示×1）',
  },
  chrono_hourglass: {
    id: 'chrono_hourglass',
    name: '时之沙漏',
    slot: 'accessory',
    allowedJobs: ['all'],
    bonus: { spd: 4, mag: 4 },
    cards: ['chrono_boost'],
    description: 'SPD+4, MAG+4 | 绑定 1 张卡（时计加速×1）',
  },
};

export const PLAYER_ROSTER = [
  {
    id: 'p_warrior',
    baseName: '雷欧',
    raceId: 'human',
    name: '雷欧（圣骑）',
    jobId: 'paladin',
    equipmentIds: ['iron_broadsword', 'knight_shield', 'iron_greaves'],
    statOverrides: {},
  },
  {
    id: 'p_mage',
    baseName: '薇拉',
    raceId: 'arcane_kin',
    name: '薇拉（黑魔）',
    jobId: 'black_mage',
    equipmentIds: ['storm_arcane_staff', 'rune_slippers'],
    statOverrides: {},
  },
  {
    id: 'p_assassin',
    baseName: '凯尔',
    raceId: 'human',
    name: '凯尔（忍者）',
    jobId: 'ninja',
    equipmentIds: ['shadow_dagger', 'light_boots'],
    statOverrides: {},
  },
  {
    id: 'p_cleric',
    baseName: '艾琳',
    raceId: 'elf',
    name: '艾琳（白魔）',
    jobId: 'white_mage',
    equipmentIds: ['sacred_rod', 'rune_slippers', 'pocket_watch'],
    statOverrides: {},
  },
  {
    id: 'p_archer',
    baseName: '罗宾',
    raceId: 'elf',
    name: '罗宾（狙击）',
    jobId: 'sniper',
    equipmentIds: ['hunters_bow', 'wing_boots'],
    statOverrides: {},
  },
  {
    id: 'p_dragoon',
    baseName: '巴哈姆',
    raceId: 'dragonkin',
    name: '巴哈姆（龙骑）',
    jobId: 'dragoon',
    equipmentIds: ['dragon_lance', 'iron_greaves'],
    statOverrides: {},
  },
  {
    id: 'p_fighter',
    baseName: '索林',
    raceId: 'dwarf',
    name: '索林（武僧）',
    jobId: 'monk',
    equipmentIds: ['iron_knuckles', 'steel_plate', 'iron_greaves'],
    statOverrides: {},
  },
  {
    id: 'p_timemage',
    baseName: '诺亚',
    raceId: 'arcane_kin',
    name: '诺亚（时魔）',
    jobId: 'time_mage',
    equipmentIds: ['star_staff', 'rune_slippers', 'pocket_watch'],
    statOverrides: {},
  },
  {
    id: 'p_berserker',
    baseName: '格罗姆',
    raceId: 'dragonkin',
    name: '格罗姆（狂战）',
    jobId: 'berserker',
    equipmentIds: ['berserk_greataxe', 'thorn_buckler', 'iron_greaves', 'vampire_fang'],
    statOverrides: {},
  },
  {
    id: 'p_necro',
    baseName: '莫甘娜',
    raceId: 'arcane_kin',
    name: '莫甘娜（死灵）',
    jobId: 'necromancer',
    equipmentIds: ['soul_lantern', 'spell_tome', 'rune_slippers', 'mana_earring'],
    statOverrides: {},
  },
  {
    id: 'p_bard',
    baseName: '莉拉',
    raceId: 'elf',
    name: '莉拉（诗人）',
    jobId: 'bard',
    equipmentIds: ['celestial_harp', 'arcane_robe', 'wing_boots', 'chrono_hourglass'],
    statOverrides: {},
  },
  {
    id: 'p_alchemist',
    baseName: '巴克',
    raceId: 'dwarf',
    name: '巴克（炼金）',
    jobId: 'alchemist',
    equipmentIds: ['gunblade_cannon', 'shadow_cloak', 'shadow_tabi', 'eagle_monocle'],
    statOverrides: {},
  },
];

export function isEquipmentAllowedForJob(eqId, jobId) {
  const eq = EQUIPMENT[eqId];
  if (!eq) return false;
  if (!eq.allowedJobs || eq.allowedJobs.includes('all')) return true;
  return eq.allowedJobs.includes(jobId);
}

export function getJobStatModifiers(jobId) {
  const job = getJob(jobId);
  const mod = {};
  for (const k of Object.keys(LEVEL_BASE_LV1)) {
    mod[k] = (job.baseStats?.[k] ?? LEVEL_BASE_LV1[k]) - LEVEL_BASE_LV1[k];
  }
  return mod;
}

export function computeJobMasteryBonus(jobMastery = {}) {
  const sum = { hp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0 };
  if (!jobMastery || typeof jobMastery !== 'object') return sum;
  for (const [jid, prog] of Object.entries(jobMastery)) {
    const job = JOBS[jid];
    if (!job || !job.masteryBonus) continue;
    if ((prog || 0) < (job.masteryNeed || 1)) continue;
    for (const [k, v] of Object.entries(job.masteryBonus)) {
      if (sum[k] !== undefined) sum[k] += v;
    }
  }
  return sum;
}

export function formatStatBonusText(bonusObj = {}) {
  const order = [
    ['hp', 'HP'],
    ['atk', 'ATK'],
    ['mag', 'MAG'],
    ['def', 'DEF'],
    ['res', 'RES'],
    ['spd', 'SPD'],
  ];
  return order
    .filter(([k]) => (bonusObj?.[k] || 0) > 0)
    .map(([k, label]) => `${label}+${bonusObj[k]}`)
    .join('、');
}

/**
 * 统一计算角色面板属性：
 * 基础等级(Lv.1~10) + 职业修正 + 职业精通永久奖励 + 装备加成 + 种族亲和加成 + 被动支援槽 + 全队种族/职业羁绊加成
 */
export function computeUnitStats(
  jobId,
  equipmentIds = [],
  statOverrides = {},
  options = {}
) {
  const job = getJob(jobId);
  const level = Math.max(1, Math.min(MAX_UNIT_LEVEL, Math.floor(options.level || 1)));
  const levelBase = getLevelBaseStats(level);
  const jobMod = getJobStatModifiers(jobId);
  const masteryBonus = computeJobMasteryBonus(options.jobMastery || {});
  const base = {};
  for (const k of Object.keys(job.baseStats)) {
    base[k] =
      (LEVEL_BASE_LV1[k] !== undefined ? levelBase[k] + jobMod[k] : job.baseStats[k]) +
      (masteryBonus[k] || 0);
  }
  const passiveId = options.passiveSkillId || job.defaultPassive;
  const raceId = options.raceId || null;
  const synBonus = options.synergyBonus || {};

  const bonus = { hp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0, mov: 0, rng: 0, maxSp: 0 };
  const upgMap = options.upgradeMap || {};

  for (const eid of equipmentIds) {
    const eq = EQUIPMENT[eid];
    if (!eq || !eq.bonus) continue;
    const lvl = upgMap[eid] || 0;
    for (const [k, v] of Object.entries(eq.bonus)) {
      const val =
        lvl > 0 && v > 0 && k !== 'rng' && k !== 'mov'
          ? Math.ceil(v * (1 + 0.35 * lvl))
          : v;
      bonus[k] = (bonus[k] || 0) + val;
    }
  }

  // 被动槽固定数值
  const pDef = PASSIVE_SKILLS[passiveId];
  if (pDef && pDef.bonus) {
    for (const [k, v] of Object.entries(pDef.bonus)) {
      bonus[k] = (bonus[k] || 0) + v;
    }
  }

  const total = {};
  for (const k of Object.keys(base)) {
    total[k] = base[k] + (bonus[k] || 0);
  }

  // 被动槽百分比加成
  if (pDef && pDef.bonusPct) {
    for (const [k, pct] of Object.entries(pDef.bonusPct)) {
      total[k] = Math.round(total[k] * (1 + pct));
    }
  }

  // 种族亲和加成（主属性 +5%，SPD +1）
  if (raceId && isRaceAffinityJob(raceId, jobId)) {
    total.spd += 1;
    if (total.atk >= total.mag) {
      total.atk = Math.round(total.atk * 1.05);
    } else {
      total.mag = Math.round(total.mag * 1.05);
    }
  }

  // 团队羁绊加成（针对所有或对应派系）
  if (synBonus.hpPct) total.hp = Math.round(total.hp * (1 + synBonus.hpPct));
  if (synBonus.hpFlat) total.hp += synBonus.hpFlat;
  if (synBonus.atkPct) total.atk = Math.round(total.atk * (1 + synBonus.atkPct));
  if (synBonus.magPct) {
    // 若仅元素魔导加成，或种族全队 MAG 加成，统一按已汇总值计算
    total.mag = Math.round(total.mag * (1 + synBonus.magPct));
  }
  if (synBonus.defFlat) total.def += synBonus.defFlat;
  if (synBonus.resFlat) total.res += synBonus.resFlat;
  if (synBonus.spdFlat) total.spd += synBonus.spdFlat;

  // 若有敌方模板或特殊覆盖（若同时传入 level > 1，则叠加等级增量）
  if (statOverrides && Object.keys(statOverrides).length > 0) {
    for (const [k, v] of Object.entries(statOverrides)) {
      const lvDelta = LEVEL_BASE_LV1[k] !== undefined ? levelBase[k] - LEVEL_BASE_LV1[k] : 0;
      total[k] = v + lvDelta;
    }
  }

  total.hp = Math.max(1, total.hp);
  total.spd = Math.max(1, total.spd);
  total.mov = Math.max(0, total.mov);
  total.traitId = getTraitForJob(jobId);

  return { level, levelBase, jobMod, masteryBonus, base, bonus, total };
}

export function getUnitProvidedCards(jobId, equipmentIds = [], raceId = null, upgradeMap = {}) {
  const out = [];
  const job = getJob(jobId);
  if (job?.isMonster) return out;
  const race = raceId ? RACES[raceId] : null;
  if (race && Array.isArray(race.raceCards)) {
    race.raceCards.forEach((cardId, idx) => {
      out.push({
        sourceKey: `race:${raceId}:${cardId}:${idx}`,
        sourceCategory: 'RACE',
        sourceName: `血脉・${race.name}`,
        cardId,
      });
    });
  }
  if (job && Array.isArray(job.jobCards)) {
    job.jobCards.forEach((cardId, idx) => {
      out.push({
        sourceKey: `job:${jobId}:${cardId}:${idx}`,
        sourceCategory: 'JOB',
        sourceName: `职阶・${job.name}`,
        cardId,
      });
    });
  }
  for (const eid of equipmentIds) {
    const eq = EQUIPMENT[eid];
    if (!eq || !Array.isArray(eq.cards)) continue;
    const lvl = upgradeMap[eid] || 0;
    eq.cards.forEach((cardId, idx) => {
      out.push({
        sourceKey: `eq:${eid}:${cardId}:${idx}`,
        sourceCategory: 'EQUIPMENT',
        sourceName: `器物・${eq.name}${lvl > 0 ? `+${lvl}` : ''}`,
        cardId,
      });
    });
    if (lvl > 0 && eq.cards.length > 0) {
      for (let u = 0; u < lvl; u++) {
        const bonusCid = eq.cards[0];
        out.push({
          sourceKey: `eq:${eid}:upg:${u}`,
          sourceCategory: 'EQUIPMENT',
          sourceName: `锻造・${eq.name}+${lvl}`,
          cardId: bonusCid,
        });
      }
    }
  }
  return out;
}

const JOB_STAT_WEIGHTS = {
  paladin: { hp: 0.45, def: 2.5, res: 1.4, atk: 1.5, mag: 0.8, spd: 1.6, mov: 2.0 },
  dragoon: { atk: 2.8, hp: 0.35, spd: 1.8, def: 1.2, res: 0.6, mov: 4.0 },
  fighter: { atk: 2.9, hp: 0.38, spd: 1.9, def: 1.3, res: 0.6, mov: 3.5 },
  berserker: { atk: 3.1, hp: 0.45, spd: 1.8, def: 1.2, res: 0.6, mov: 3.5 },
  ninja: { atk: 2.5, spd: 3.0, mov: 5.0, hp: 0.2, def: 0.5, res: 0.5 },
  sniper: { atk: 2.6, spd: 2.9, mov: 4.0, rng: 4.5, hp: 0.2, def: 0.5, res: 0.5 },
  alchemist: { atk: 2.2, mag: 2.2, spd: 2.6, rng: 4.0, hp: 0.25, mov: 3.5 },
  monk: { atk: 2.7, hp: 0.4, spd: 2.1, def: 1.2, res: 1.0, mov: 3.0 },
  black_mage: { mag: 3.0, spd: 2.2, rng: 3.0, res: 1.0, hp: 0.2, mov: 2.5 },
  white_mage: { mag: 2.6, res: 1.5, rng: 3.0, def: 1.3, hp: 0.32, spd: 1.9, mov: 2.0 },
  time_mage: { mag: 2.7, spd: 2.6, rng: 3.0, res: 1.1, hp: 0.25, mov: 2.5 },
  spellblade: { atk: 1.95, mag: 2.1, spd: 2.0, hp: 0.28, def: 0.9, res: 0.9, mov: 3.0 },
  necromancer: { mag: 3.0, hp: 0.35, res: 1.4, rng: 3.2, spd: 2.0, mov: 2.5 },
  bard: { mag: 2.5, spd: 3.0, res: 1.4, rng: 2.8, hp: 0.3, mov: 3.0 },
  scout: { atk: 2.4, spd: 3.0, mov: 4.5, rng: 4.0, hp: 0.25 },
  templar: { hp: 0.45, def: 2.0, res: 1.8, atk: 1.8, mag: 1.8, spd: 1.6, mov: 2.2 },
  elementalist: { mag: 3.1, spd: 2.4, rng: 3.8, res: 1.3, hp: 0.22, mov: 2.5 },
  royal_commander: { hp: 0.4, atk: 2.2, mag: 2.0, def: 1.8, res: 1.3, spd: 2.1, mov: 2.5 },
  dragon_sovereign: { hp: 0.45, atk: 3.0, def: 1.6, res: 1.1, spd: 2.0, mov: 3.2 },
  starlight_archer: { atk: 2.3, mag: 2.1, spd: 2.8, rng: 4.5, mov: 3.5, hp: 0.22 },
  archmage: { mag: 3.3, res: 1.5, spd: 2.3, rng: 3.5, hp: 0.22, mov: 2.5 },
  rune_smith: { hp: 0.45, def: 2.4, atk: 2.4, res: 1.4, spd: 1.5, mov: 2.5 },
};

const CARD_AUTO_EQUIP_VALUE = {
  dragon_dive: 12,
  mana_focus: 11,
  frost_nova: 11,
  elemental_surge: 10.5,
  chain_lightning: 10,
  war_anthem: 9.5,
  blood_rage: 9.5,
  soul_harvest: 9,
  arcane_missile: 8.5,
  sanctuary_ward: 8.5,
  chrono_boost: 8,
  shield_guard: 7.5,
  iron_fortress: 7.5,
  shadow_ambush: 7.5,
  sanctum_blessing: 7.5,
  quick_pivot: 6.5,
};

export function getStarterWeaponForJob(jobId) {
  const mapping = {
    paladin: 'worn_sword',
    fighter: 'worn_sword',
    spellblade: 'worn_sword',
    berserker: 'worn_sword',
    dragoon: 'novice_spear',
    ninja: 'rusty_dagger',
    sniper: 'training_bow',
    alchemist: 'training_bow',
    monk: 'cloth_wraps',
    black_mage: 'apprentice_wand',
    white_mage: 'apprentice_wand',
    time_mage: 'apprentice_wand',
    necromancer: 'apprentice_wand',
    bard: 'apprentice_wand',
    scout: 'training_bow',
    templar: 'worn_sword',
    elementalist: 'apprentice_wand',
    royal_commander: 'worn_sword',
    dragon_sovereign: 'novice_spear',
    starlight_archer: 'training_bow',
    archmage: 'apprentice_wand',
    rune_smith: 'worn_sword',
  };
  return mapping[jobId] || 'worn_sword';
}

export function getTowerStarterJobForHero(rosterOrId) {
  const hid = typeof rosterOrId === 'string' ? rosterOrId : rosterOrId?.id;
  const jobId = typeof rosterOrId === 'string' ? PLAYER_ROSTER.find((r) => r.id === hid)?.jobId : rosterOrId?.jobId;
  if (jobId && JOBS[jobId]?.tier === 1) return jobId;
  const fallback = {
    p_assassin: 'fighter',
    p_dragoon: 'paladin',
    p_fighter: 'fighter',
    p_timemage: 'black_mage',
    p_berserker: 'fighter',
    p_necro: 'black_mage',
    p_bard: 'white_mage',
    p_alchemist: 'sniper',
  };
  return fallback[hid] || 'fighter';
}

function scoreEquipmentForJob(jobId, eq) {
  const weights = JOB_STAT_WEIGHTS[jobId] || { atk: 1.5, mag: 1.5, hp: 0.3, spd: 1.5, def: 1, res: 1 };
  let score = 0;
  if (eq.bonus) {
    for (const [stat, val] of Object.entries(eq.bonus)) {
      score += (weights[stat] || 0.2) * val;
    }
  }
  if (Array.isArray(eq.cards) && eq.cards.length > 0) {
    for (const cid of eq.cards) {
      score += CARD_AUTO_EQUIP_VALUE[cid] || 6;
    }
  }
  return score;
}

/**
 * 自由演武：从全装备库（含所有非初始武器）自动挑选各槽位最优可用装备
 */
export function autoEquipForUnit(cfgOrJobId) {
  const jobId = typeof cfgOrJobId === 'string' ? cfgOrJobId : cfgOrJobId?.jobId;
  if (!jobId || !JOBS[jobId]) return [];

  const result = [];
  for (const slot of ['weapon', 'offhand', 'boots', 'accessory']) {
    const candidates = Object.values(EQUIPMENT).filter(
      (eq) => !eq.starterOnly && eq.slot === slot && isEquipmentAllowedForJob(eq.id, jobId)
    );
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => scoreEquipmentForJob(jobId, b) - scoreEquipmentForJob(jobId, a));
    result.push(candidates[0].id);
  }
  return result;
}

/**
 * 高塔远征：仅从公共行囊（availableEqIds）中挑选各槽位最优可用装备
 */
export function autoEquipFromPool(jobId, availableEqIds = []) {
  if (!jobId || !JOBS[jobId]) return [];
  const poolSet = new Set(availableEqIds);
  const result = [];
  for (const slot of ['weapon', 'offhand', 'boots', 'accessory']) {
    const candidates = [...poolSet]
      .map((id) => EQUIPMENT[id])
      .filter((eq) => eq && eq.slot === slot && isEquipmentAllowedForJob(eq.id, jobId));
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => scoreEquipmentForJob(jobId, b) - scoreEquipmentForJob(jobId, a));
    result.push(candidates[0].id);
  }
  return result;
}
