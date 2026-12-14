export const RACES = {
  human: {
    id: 'human',
    name: '人类',
    icon: '🧑',
    affinityJobs: ['paladin', 'fighter', 'spellblade', 'scout', 'templar', 'royal_commander'],
    raceCards: ['tactical_order'],
    tiers: [
      { count: 2, label: '(2) 全队 ATK/MAG +6%，卡池+1「战术号令」', bonus: { atkPct: 0.06, magPct: 0.06 }, bonusCards: ['tactical_order'] },
      { count: 4, label: '(4) 全队 ATK/MAG +14%，开局 +10 CT', bonus: { atkPct: 0.14, magPct: 0.14, startCt: 10 } },
    ],
  },
  dragonkin: {
    id: 'dragonkin',
    name: '龙裔',
    icon: '🐉',
    affinityJobs: ['dragoon', 'fighter', 'monk', 'berserker', 'templar', 'dragon_sovereign'],
    raceCards: ['dragon_breath'],
    tiers: [
      { count: 2, label: '(2) 全队 HP +12%，ATK +8%，卡池+1「龙威吐息」', bonus: { hpPct: 0.12, atkPct: 0.08 }, bonusCards: ['dragon_breath'] },
      { count: 4, label: '(4) 全队 HP +25%，ATK +18%，物理穿甲 15%', bonus: { hpPct: 0.25, atkPct: 0.18, armorPen: 0.15 } },
    ],
  },
  elf: {
    id: 'elf',
    name: '精灵',
    icon: '🧝',
    affinityJobs: ['sniper', 'white_mage', 'ninja', 'bard', 'scout', 'elementalist', 'starlight_archer'],
    raceCards: ['wind_stride'],
    tiers: [
      { count: 2, label: '(2) 全队 SPD +2，治疗/远程 +10%，卡池+1「林风迅步」', bonus: { spdFlat: 2, rangedHealPct: 0.1 }, bonusCards: ['wind_stride'] },
      { count: 4, label: '(4) 全队 SPD +5，开局全员 +1 SP', bonus: { spdFlat: 5, rangedHealPct: 0.18, startSp: 1 } },
    ],
  },
  arcane_kin: {
    id: 'arcane_kin',
    name: '秘法裔',
    icon: '🔮',
    affinityJobs: ['black_mage', 'time_mage', 'spellblade', 'necromancer', 'elementalist', 'archmage'],
    raceCards: ['mana_siphon'],
    tiers: [
      { count: 2, label: '(2) 全队 MAG +10%，RES +4，卡池+1「魔力虹吸」', bonus: { magPct: 0.1, resFlat: 4 }, bonusCards: ['mana_siphon'] },
      { count: 4, label: '(4) 全队 MAG +22%，RES +8，法术斩高血 +15%', bonus: { magPct: 0.22, resFlat: 8, highHpSpellBonus: 0.15 } },
    ],
  },
  dwarf: {
    id: 'dwarf',
    name: '矮人',
    icon: '🛡️',
    affinityJobs: ['paladin', 'monk', 'sniper', 'alchemist', 'templar', 'rune_smith'],
    raceCards: ['iron_fortress'],
    tiers: [
      { count: 2, label: '(2) 全队 DEF +5，HP +15，卡池+1「符文壁垒」', bonus: { defFlat: 5, hpFlat: 15 }, bonusCards: ['iron_fortress'] },
      { count: 4, label: '(4) 全队 DEF +12，RES +8，正面减伤 +12%', bonus: { defFlat: 12, resFlat: 8, frontBlockBonus: 0.12 } },
    ],
  },
};

export const CLASS_TRAITS = {
  vanguard: {
    id: 'vanguard',
    name: '重装先锋',
    icon: '⚔️',
    jobs: ['paladin', 'dragoon', 'fighter', 'berserker', 'templar', 'royal_commander', 'dragon_sovereign'],
    tiers: [
      { count: 2, label: '(2) 全队开局 25 护盾，卡池+1「战吼破阵」', bonus: { startShield: 25 }, bonusCards: ['war_cry'] },
      { count: 3, label: '(3) 全队 DEF +6，开局护盾升至 55', bonus: { defFlat: 6, startShield: 55 } },
    ],
  },
  shadow: {
    id: 'shadow',
    name: '暗影游侠',
    icon: '🗡️',
    jobs: ['ninja', 'sniper', 'alchemist', 'scout', 'starlight_archer'],
    tiers: [
      { count: 2, label: '(2) 全队 SPD +2，侧/背击 +12%，卡池+1「暗影奇袭」', bonus: { spdFlat: 2, flankDmgPct: 0.12 }, bonusCards: ['shadow_ambush'] },
      { count: 3, label: '(3) 全队背击额外 +20% 伤害', bonus: { spdFlat: 3, flankDmgPct: 0.22 } },
    ],
  },
  elemental: {
    id: 'elemental',
    name: '元素魔导',
    icon: '✨',
    jobs: ['black_mage', 'spellblade', 'necromancer', 'elementalist', 'archmage'],
    tiers: [
      { count: 2, label: '(2) 全队 MAG +10%，卡池+1「魔力聚焦」', bonus: { magPct: 0.1 }, bonusCards: ['mana_focus'] },
      { count: 3, label: '(3) 开局能量 +1，全队魔伤 +15%', bonus: { magPct: 0.15, startEnergy: 1 } },
    ],
  },
  sanctum: {
    id: 'sanctum',
    name: '圣域时秘',
    icon: '⏳',
    jobs: ['white_mage', 'time_mage', 'monk', 'bard', 'rune_smith'],
    tiers: [
      { count: 2, label: '(2) 受击回 2.5% MaxHP，卡池+1「圣域启示」', bonus: { hitRegenPct: 0.025 }, bonusCards: ['sanctum_blessing'] },
      { count: 3, label: '(3) 全队 RES +6，受击回复升至 4.5%', bonus: { resFlat: 6, hitRegenPct: 0.045 } },
    ],
  },
};

const JOB_TO_TRAIT = {
  paladin: 'vanguard',
  dragoon: 'vanguard',
  fighter: 'vanguard',
  berserker: 'vanguard',
  templar: 'vanguard',
  royal_commander: 'vanguard',
  dragon_sovereign: 'vanguard',
  ninja: 'shadow',
  sniper: 'shadow',
  alchemist: 'shadow',
  scout: 'shadow',
  starlight_archer: 'shadow',
  black_mage: 'elemental',
  spellblade: 'elemental',
  necromancer: 'elemental',
  elementalist: 'elemental',
  archmage: 'elemental',
  white_mage: 'sanctum',
  time_mage: 'sanctum',
  monk: 'sanctum',
  bard: 'sanctum',
  rune_smith: 'sanctum',
};

export function getTraitForJob(jobId) {
  return JOB_TO_TRAIT[jobId] || null;
}

export function isRaceAffinityJob(raceId, jobId) {
  const race = RACES[raceId];
  return Boolean(race && race.affinityJobs.includes(jobId));
}

/**
 * 计算整支队伍当前激活的种族羁绊与职业派系羁绊及累计属性/战斗加成
 */
export function evaluateSynergies(unitConfigs = [], options = {}) {
  const raceCounts = {};
  const traitCounts = {};
  const thresholdReduction = options.thresholdReduction || 0;

  for (const u of unitConfigs) {
    if (u.isMonster || !JOB_TO_TRAIT[u.jobId]) {
      continue;
    }
    if (u.raceId) {
      raceCounts[u.raceId] = (raceCounts[u.raceId] || 0) + 1;
    }
    const tid = getTraitForJob(u.jobId);
    if (tid) {
      traitCounts[tid] = (traitCounts[tid] || 0) + 1;
    }
  }

  const combined = {
    atkPct: 0,
    magPct: 0,
    hpPct: 0,
    hpFlat: 0,
    defFlat: 0,
    resFlat: 0,
    spdFlat: 0,
    startCt: 0,
    startSp: 0,
    startEnergy: 0,
    startShield: 0,
    armorPen: 0,
    rangedHealPct: 0,
    highHpSpellBonus: 0,
    frontBlockBonus: 0,
    flankDmgPct: 0,
    hitRegenPct: 0,
  };

  const entries = [];
  const bonusCards = [];

  for (const race of Object.values(RACES)) {
    const count = raceCounts[race.id] || 0;
    if (count === 0) continue;
    let activeTier = null;
    for (const tier of race.tiers) {
      if (count + thresholdReduction >= tier.count) {
        activeTier = tier;
        if (Array.isArray(tier.bonusCards)) {
          tier.bonusCards.forEach((cardId, idx) => {
            bonusCards.push({
              sourceKey: `synergy:race:${race.id}:${tier.count}:${cardId}:${idx}`,
              sourceName: `羁绊・${race.name}(${tier.count})`,
              sourceCategory: 'SYNERGY',
              cardId,
            });
          });
        }
      }
    }
    if (activeTier) {
      for (const [k, v] of Object.entries(activeTier.bonus)) {
        combined[k] = (combined[k] || 0) + v;
      }
    }
    entries.push({
      category: 'race',
      id: race.id,
      name: race.name,
      icon: race.icon,
      count,
      nextTarget: race.tiers.find((t) => count < t.count)?.count || race.tiers[race.tiers.length - 1].count,
      activeTier,
      tiers: race.tiers,
    });
  }

  for (const trait of Object.values(CLASS_TRAITS)) {
    const count = traitCounts[trait.id] || 0;
    if (count === 0) continue;
    let activeTier = null;
    for (const tier of trait.tiers) {
      if (count + thresholdReduction >= tier.count) {
        activeTier = tier;
        if (Array.isArray(tier.bonusCards)) {
          tier.bonusCards.forEach((cardId, idx) => {
            bonusCards.push({
              sourceKey: `synergy:trait:${trait.id}:${tier.count}:${cardId}:${idx}`,
              sourceName: `羁绊・${trait.name}(${tier.count})`,
              sourceCategory: 'SYNERGY',
              cardId,
            });
          });
        }
      }
    }
    if (activeTier) {
      for (const [k, v] of Object.entries(activeTier.bonus)) {
        combined[k] = (combined[k] || 0) + v;
      }
    }
    entries.push({
      category: 'trait',
      id: trait.id,
      name: trait.name,
      icon: trait.icon,
      count,
      nextTarget: trait.tiers.find((t) => count < t.count)?.count || trait.tiers[trait.tiers.length - 1].count,
      activeTier,
      tiers: trait.tiers,
    });
  }

  entries.sort((a, b) => {
    const aa = a.activeTier ? 0 : 1;
    const ab = b.activeTier ? 0 : 1;
    if (aa !== ab) return aa - ab;
    return b.count - a.count;
  });

  return { raceCounts, traitCounts, combined, entries, bonusCards };
}
