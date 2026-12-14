import { PASSIVE_SKILLS } from './skills.js';
import { getTraitForJob, isRaceAffinityJob, RACES } from './races.js';

export const MAX_UNIT_LEVEL = 10;
export const EXP_PER_LEVEL = 100;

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
    masteryBonus: { hp: 6, def: 1 },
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
    masteryBonus: { hp: 10, atk: 3, def: 1, spd: 1 },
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
    masteryBonus: { atk: 2 },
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
    masteryBonus: { atk: 2, spd: 1 },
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
    masteryBonus: { atk: 1, spd: 1 },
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
    masteryBonus: { hp: 8, atk: 1, def: 1 },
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
    masteryBonus: { mag: 2 },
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
    masteryBonus: { mag: 1, res: 1 },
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
    masteryBonus: { mag: 2, spd: 1 },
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
    masteryBonus: { atk: 2, mag: 2 },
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
    masteryBonus: { hp: 8, atk: 2 },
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
    masteryBonus: { hp: 8, mag: 3, res: 2, spd: 1 },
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
    masteryBonus: { hp: 6, mag: 1, res: 1, spd: 1 },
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
    masteryBonus: { atk: 2, mag: 2, res: 1 },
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
};

export function getJob(jobId) {
  return JOBS[jobId] || MONSTER_JOBS[jobId] || null;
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
    allowedJobs: ['black_mage', 'time_mage', 'spellblade', 'necromancer'],
    bonus: { mag: 6, rng: 1 },
    cards: ['chain_lightning', 'chain_lightning', 'arcane_missile'],
    description: 'MAG+6, RNG+1 | 绑定 3 张卡（闪电链×2 + 奥术飞弹×1）提升抽率',
  },
  star_staff: {
    id: 'star_staff',
    name: '星木法杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard'],
    bonus: { mag: 8, rng: 1 },
    cards: ['arcane_missile', 'arcane_missile'],
    description: 'MAG+8, RNG+1 | 绑定 2 张卡（奥术飞弹×2）',
  },
  thunder_staff: {
    id: 'thunder_staff',
    name: '雷鸣法杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'time_mage', 'necromancer'],
    bonus: { mag: 5, spd: 2, rng: 1 },
    cards: ['chain_lightning', 'chain_lightning'],
    description: 'MAG+5, SPD+2, RNG+1 | 绑定 2 张卡（闪电链×2）',
  },
  sacred_rod: {
    id: 'sacred_rod',
    name: '圣辉权杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['white_mage', 'paladin', 'time_mage', 'bard'],
    bonus: { mag: 5, res: 3, rng: 1 },
    cards: ['sanctuary_ward', 'sanctuary_ward'],
    description: 'MAG+5, RES+3, RNG+1 | 绑定 2 张卡（圣域加护×2）',
  },
  frost_scepter: {
    id: 'frost_scepter',
    name: '霜寒权杖',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['black_mage', 'time_mage', 'necromancer', 'white_mage'],
    bonus: { mag: 10, res: 4, rng: 1 },
    cards: ['frost_nova', 'frost_nova'],
    description: 'MAG+10, RES+4, RNG+1 | 绑定 2 张卡（极寒新星×2）',
  },
  soul_lantern: {
    id: 'soul_lantern',
    name: '幽魂提灯',
    slot: 'weapon',
    weaponStyle: 'staff',
    allowedJobs: ['necromancer', 'black_mage', 'time_mage'],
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
    allowedJobs: ['spellblade', 'paladin', 'ninja'],
    bonus: { atk: 4, mag: 5 },
    cards: ['elemental_surge', 'elemental_surge'],
    description: 'ATK+4, MAG+5 | 绑定 2 张卡（元素超载×2）',
  },
  dragon_lance: {
    id: 'dragon_lance',
    name: '苍龙长枪',
    slot: 'weapon',
    allowedJobs: ['dragoon', 'paladin', 'fighter', 'berserker'],
    bonus: { atk: 6, hp: 10 },
    cards: ['dragon_dive', 'dragon_dive'],
    description: 'ATK+6, HP+10 | 绑定 2 张卡（苍龙破阵×2）',
  },
  berserk_greataxe: {
    id: 'berserk_greataxe',
    name: '嗜血巨斧',
    slot: 'weapon',
    allowedJobs: ['berserker', 'fighter', 'dragoon'],
    bonus: { atk: 12, hp: 15, spd: -1 },
    cards: ['blood_rage', 'blood_rage'],
    description: 'ATK+12, HP+15, SPD-1 | 绑定 2 张卡（鲜血狂怒×2）',
  },
  hunters_bow: {
    id: 'hunters_bow',
    name: '猎鹰长弓',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['sniper', 'alchemist'],
    bonus: { atk: 4, rng: 2 },
    cards: [],
    description: 'ATK+4, RNG+2 | 超远狙击长弓（总射程6，无卡不稀释卡池）',
  },
  wind_longbow: {
    id: 'wind_longbow',
    name: '疾风长弓',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['sniper', 'alchemist'],
    bonus: { atk: 2, spd: 3, rng: 1 },
    cards: [],
    description: 'ATK+2, SPD+3, RNG+1 | 高速先手长弓（总射程5，无卡）',
  },
  gunblade_cannon: {
    id: 'gunblade_cannon',
    name: '炼金火铳',
    slot: 'weapon',
    weaponStyle: 'bow',
    allowedJobs: ['alchemist', 'sniper'],
    bonus: { atk: 7, mag: 6, rng: 1 },
    cards: ['shadow_ambush'],
    description: 'ATK+7, MAG+6, RNG+1 | 绑定 1 张卡（暗影奇袭×1）',
  },
  iron_broadsword: {
    id: 'iron_broadsword',
    name: '铁制阔剑',
    slot: 'weapon',
    allowedJobs: ['paladin', 'fighter', 'spellblade', 'berserker'],
    bonus: { atk: 5 },
    cards: [],
    description: 'ATK+5 | 纯属性单手剑（无卡）',
  },
  heavy_warhammer: {
    id: 'heavy_warhammer',
    name: '破甲战锤',
    slot: 'weapon',
    allowedJobs: ['fighter', 'paladin', 'dragoon', 'berserker'],
    bonus: { atk: 7, spd: -1 },
    cards: ['dragon_dive'],
    description: 'ATK+7, SPD-1 | 绑定 1 张卡（苍龙破阵×1）',
  },
  shadow_dagger: {
    id: 'shadow_dagger',
    name: '夜影双刃',
    slot: 'weapon',
    allowedJobs: ['ninja'],
    bonus: { atk: 4, spd: 2 },
    cards: [],
    description: 'ATK+4, SPD+2 | 轻巧忍者双刃（无卡）',
  },
  iron_knuckles: {
    id: 'iron_knuckles',
    name: '精铁拳套',
    slot: 'weapon',
    allowedJobs: ['monk', 'fighter'],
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
    allowedJobs: ['paladin', 'fighter', 'spellblade', 'berserker', 'dragoon'],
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
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade'],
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
    allowedJobs: ['sniper', 'alchemist'],
    bonus: { atk: 2, rng: 1 },
    cards: [],
    description: 'ATK+2, RNG+1 | 远征起步用的简易短弓',
  },
  rusty_dagger: {
    id: 'rusty_dagger',
    name: '旧铁短刃',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['ninja'],
    bonus: { atk: 2, spd: 1 },
    cards: [],
    description: 'ATK+2, SPD+1 | 忍者随身的轻型初始短刃',
  },
  novice_spear: {
    id: 'novice_spear',
    name: '木柄铁枪',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['dragoon', 'paladin', 'fighter', 'berserker'],
    bonus: { atk: 3 },
    cards: [],
    description: 'ATK+3 | 龙骑起步用的简易木柄长枪',
  },
  cloth_wraps: {
    id: 'cloth_wraps',
    name: '粗布缠手',
    slot: 'weapon',
    starterOnly: true,
    allowedJobs: ['monk', 'fighter'],
    bonus: { atk: 2, hp: 6 },
    cards: [],
    description: 'ATK+2, HP+6 | 武僧缠绕双拳的初始布带',
  },

  // ===== 副手 / 防具 (offhand) =====
  knight_shield: {
    id: 'knight_shield',
    name: '骑士盾',
    slot: 'offhand',
    allowedJobs: ['paladin', 'white_mage', 'fighter', 'berserker'],
    bonus: { def: 4, hp: 15 },
    cards: ['shield_guard', 'shield_guard'],
    description: 'DEF+4, HP+15 | 绑定 2 张卡（盾卫援护×2）',
  },
  thorn_buckler: {
    id: 'thorn_buckler',
    name: '荆棘圆盾',
    slot: 'offhand',
    allowedJobs: ['paladin', 'fighter', 'berserker', 'spellblade', 'dragoon'],
    bonus: { hp: 24, def: 6, atk: 5 },
    cards: [],
    description: 'HP+24, DEF+6, ATK+5 | 攻防一体反伤圆盾（无卡不稀释卡池）',
  },
  steel_plate: {
    id: 'steel_plate',
    name: '精钢重甲',
    slot: 'offhand',
    allowedJobs: ['paladin', 'dragoon', 'fighter', 'monk', 'berserker'],
    bonus: { hp: 22, def: 5, spd: -1 },
    cards: [],
    description: 'HP+22, DEF+5, SPD-1 | 纯防御重甲（无卡）',
  },
  arcane_robe: {
    id: 'arcane_robe',
    name: '魔纹法袍',
    slot: 'offhand',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'spellblade', 'necromancer', 'bard', 'alchemist'],
    bonus: { mag: 3, res: 5, hp: 10 },
    cards: [],
    description: 'MAG+3, RES+5, HP+10 | 法系护袍（无卡）',
  },
  spell_tome: {
    id: 'spell_tome',
    name: '秘法典籍',
    slot: 'offhand',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade', 'alchemist'],
    bonus: { mag: 7, res: 4 },
    cards: ['mana_focus'],
    description: 'MAG+7, RES+4 | 绑定 1 张卡（魔力聚焦×1）',
  },
  shadow_cloak: {
    id: 'shadow_cloak',
    name: '暗影斗篷',
    slot: 'offhand',
    allowedJobs: ['ninja', 'sniper', 'dragoon', 'spellblade', 'alchemist', 'bard'],
    bonus: { spd: 2, mov: 1 },
    cards: [],
    description: 'SPD+2, MOV+1 | 机动斗篷（无卡）',
  },
  holy_chalice: {
    id: 'holy_chalice',
    name: '圣光圣杯',
    slot: 'offhand',
    allowedJobs: ['white_mage', 'paladin', 'time_mage', 'monk', 'bard'],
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
    allowedJobs: ['paladin', 'fighter', 'dragoon', 'berserker', 'monk', 'spellblade'],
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
    allowedJobs: ['ninja', 'sniper', 'alchemist', 'fighter', 'berserker', 'monk'],
    bonus: { spd: 3, atk: 4 },
    cards: ['shadow_ambush'],
    description: 'SPD+3, ATK+4 | 绑定 1 张卡（暗影奇袭×1）',
  },
  rune_slippers: {
    id: 'rune_slippers',
    name: '符文秘履',
    slot: 'boots',
    allowedJobs: ['black_mage', 'white_mage', 'time_mage', 'necromancer', 'bard', 'spellblade', 'alchemist'],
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
    allowedJobs: ['sniper', 'alchemist', 'black_mage', 'necromancer'],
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
