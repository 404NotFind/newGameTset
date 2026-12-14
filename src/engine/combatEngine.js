import {
  CT_COST,
  CT_MAX,
  DEFAULT_MAX_HAND_SIZE,
  FACING,
  FACING_VEC,
  INITIAL_COMMANDER_ENERGY,
  MAX_COMMANDER_ENERGY,
  TEAM_ENEMY,
  TEAM_PLAYER,
  TERRAIN,
} from '../data/constants.js';
import { CARDS } from '../data/cards.js';
import { DEFAULT_COMMANDER_SKILL_ID } from '../data/commanderSkills.js';
import {
  computeUnitStats,
  EQUIPMENT,
  getJob,
  getUnitProvidedCards,
  JOBS,
  PLAYER_ROSTER,
} from '../data/jobs.js';
import { CLASS_TRAITS, evaluateSynergies, getTraitForJob, isRaceAffinityJob, RACES } from '../data/races.js';
import { PASSIVE_SKILLS, REACTION_SKILLS } from '../data/skills.js';
import {
  getFacingToward,
  getShapeTiles,
  getTerrain,
  getUnitAt,
  inBounds,
  manhattan,
} from './grid.js';
import {
  computeDamageEstimate,
  findGuardInterceptor,
  predictFollowupMissile,
  predictUnitAction,
} from './ai.js';
import {
  clearTargetLocksOn,
  consumeAttachedCard,
  decayUnitAttachedCards,
  drawCardForTeam,
  getDeckForTeam,
  grantEnergy,
  purgeDeadUnitCards,
  runEnemyCommanderAI,
  unitOwnsCarrier,
} from './cardsEngine.js';

function createUnitFromConfig(cfg, team, orderIndex, rules, synergyBonus = {}, upgradeMap = {}, relics = []) {
  const job = getJob(cfg.jobId);
  const eqIds = cfg.equipmentIds ? [...cfg.equipmentIds] : [];
  const passiveSkillId = cfg.passiveSkillId || job.defaultPassive;
  const reactionSkillId = cfg.reactionSkillId || job.defaultReaction;
  const isMonster = Boolean(job?.isMonster || cfg.isMonster);

  const level = Math.max(1, Math.min(10, Math.floor(cfg.level || 1)));
  const jobMastery = cfg.jobMastery ? { ...cfg.jobMastery } : {};
  const effectiveSyn = isMonster ? {} : synergyBonus;
  const { total } = computeUnitStats(cfg.jobId, eqIds, cfg.statOverrides, {
    level,
    jobMastery: isMonster ? {} : jobMastery,
    raceId: cfg.raceId,
    passiveSkillId,
    synergyBonus: effectiveSyn,
    upgradeMap: isMonster ? {} : upgradeMap,
  });

  let startSp = PASSIVE_SKILLS[passiveSkillId]?.startSpBonus || 0;
  startSp += effectiveSyn.startSp || 0;
  if (rules.includes('fast_charge')) {
    startSp = total.maxSp;
  }

  let startShield = effectiveSyn.startShield || 0;
  if (!isMonster && team === TEAM_PLAYER && relics.includes('vanguard_banner') && cfg.x >= 2) {
    startShield += 40;
  }
  if (!isMonster && team === TEAM_PLAYER && relics.includes('guardian_crest') && startShield > 0) {
    startShield = Math.round(startShield * 1.3);
  }
  const startCt = (effectiveSyn.startCt || 0) + (!isMonster && team === TEAM_PLAYER && relics.includes('wind_chime') ? 20 : 0);

  return {
    id: cfg.id,
    templateId: cfg.templateId || cfg.id,
    name: cfg.name,
    team,
    raceId: cfg.raceId || 'human',
    jobId: cfg.jobId,
    level,
    jobMastery,
    isMonster,
    isBoss: Boolean(job?.isBoss || cfg.isBoss),
    immuneKnockback: Boolean(job?.immuneKnockback || cfg.immuneKnockback),
    immuneStun: Boolean(job?.immuneStun || cfg.immuneStun),
    orderIndex,
    x: cfg.x,
    y: cfg.y,
    facing: cfg.facing || (team === TEAM_PLAYER ? FACING.E : FACING.W),
    hp: cfg.hpOverride ? Math.min(total.hp, Math.max(1, cfg.hpOverride)) : total.hp,
    maxHp: total.hp,
    shield: startShield,
    atk: total.atk,
    mag: total.mag,
    def: total.def,
    res: total.res,
    spd: total.spd,
    mov: total.mov,
    rng: total.rng,
    sp: Math.min(startSp, total.maxSp),
    maxSp: total.maxSp,
    ct: startCt,
    alive: true,
    stunned: false,
    airborne: null, // null | { targetUnitId, landingMultiplier }
    lockedTargetId: null, // 自走棋索敌锁定目标 ID
    hitCount: 0,
    reactionUses: {},
    activeSkillId: cfg.activeSkillId || job.defaultSkill,
    passiveSkillId,
    reactionSkillId,
    passives: [passiveSkillId],
    equipmentIds: eqIds,
    jobCards: [...(cfg.jobCards || job.jobCards || [])],
    disabledCardSources: [...(cfg.disabledCardSources || [])],
    disabledCardIds: [...(cfg.disabledCardIds || [])],
    attachedCards: [],
  };
}

/**
 * 提取单个单位当前身上实际享有的全部羁绊与亲和增益列表（用于开局展示与右侧详情）
 */
export function getUnitSynergyBreakdown(state, unit) {
  if (!unit || unit.isMonster) return [];
  const items = [];
  if (isRaceAffinityJob(unit.raceId, unit.jobId)) {
    const race = RACES[unit.raceId];
    items.push({
      label: `★ ${race?.name || ''}亲和`,
      shortTag: '★亲和+5%',
      detail: '本种族亲和职业：主属性 +5%、SPD +1',
      color: '#fbbf24',
    });
  }
  const syn = unit.team === TEAM_ENEMY ? state.synergies?.enemy : state.synergies?.player;
  if (!syn || !syn.entries) return items;

  const bonusSummaryMap = {
    atkPct: (v) => `ATK +${Math.round(v * 100)}%`,
    magPct: (v) => `MAG +${Math.round(v * 100)}%`,
    hpPct: (v) => `HP +${Math.round(v * 100)}%`,
    hpFlat: (v) => `HP +${v}`,
    defFlat: (v) => `DEF +${v}`,
    resFlat: (v) => `RES +${v}`,
    spdFlat: (v) => `SPD +${v}`,
    startCt: (v) => `开局+${v}CT`,
    startSp: (v) => `开局+${v}SP`,
    startEnergy: (v) => `能量+${v}`,
    startShield: (v) => `+${v}护盾`,
    armorPen: (v) => `穿甲+${Math.round(v * 100)}%`,
    rangedHealPct: (v) => `远疗+${Math.round(v * 100)}%`,
    highHpSpellBonus: (v) => `高血斩+${Math.round(v * 100)}%`,
    frontBlockBonus: (v) => `正面减伤+${Math.round(v * 100)}%`,
    flankDmgPct: (v) => `侧背+${Math.round(v * 100)}%`,
    hitRegenPct: (v) => `受击回${(v * 100).toFixed(1)}%`,
  };

  for (const entry of syn.entries) {
    if (!entry.activeTier) continue;
    const parts = [];
    for (const [k, v] of Object.entries(entry.activeTier.bonus || {})) {
      if (v && bonusSummaryMap[k]) parts.push(bonusSummaryMap[k](v));
    }
    if (parts.length > 0) {
      items.push({
        label: `${entry.icon} ${entry.name}(${entry.count})`,
        shortTag: parts[0],
        detail: entry.activeTier.label,
        color: entry.category === 'race' ? '#60a5fa' : '#f59e0b',
      });
    }
  }
  return items;
}

function deterministicShuffle(arr, seed = 42) {
  const out = [...arr];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildTeamDeck(
  units,
  team,
  initialIds,
  fixedOrder,
  maxHandSize,
  rules,
  makeCardInst,
  seed,
  synergyBonusCards = [],
  upgradeMap = {},
  extraInitialDraws = 0
) {
  if (rules.includes('no_cards')) {
    return { hand: [], drawPile: [], exhaust: [] };
  }

  const poolEntries = [];
  for (const u of units.filter((x) => x.team === team)) {
    const provided = getUnitProvidedCards(u.jobId, u.equipmentIds, u.raceId, team === TEAM_PLAYER ? upgradeMap : {});
    for (const item of provided) {
      if (
        (u.disabledCardSources || []).includes(item.sourceKey) ||
        (u.disabledCardIds || []).includes(item.cardId)
      ) {
        continue;
      }
      poolEntries.push({
        cardId: item.cardId,
        sourceCategory: item.sourceCategory || 'EQUIPMENT',
        sourceName: item.sourceName || '',
      });
    }
  }
  for (const sCard of synergyBonusCards) {
    poolEntries.push({
      cardId: sCard.cardId,
      sourceCategory: 'SYNERGY',
      sourceName: sCard.sourceName || '羁绊赠卡',
    });
  }

  let drawPile = [];
  if (fixedOrder && fixedOrder.length > 0) {
    const tempPool = [...poolEntries];
    const ordered = [];
    for (const cid of fixedOrder) {
      const idx = tempPool.findIndex((x) => x.cardId === cid);
      if (idx !== -1) {
        ordered.push(tempPool[idx]);
        tempPool.splice(idx, 1);
      }
    }
    const rest = deterministicShuffle(tempPool, seed);
    drawPile = [...ordered, ...rest].map((entry) => makeCardInst(entry.cardId, entry));
  } else {
    drawPile = deterministicShuffle(poolEntries, seed).map((entry) => makeCardInst(entry.cardId, entry));
  }

  const hand = [];
  for (const reqId of initialIds || []) {
    if (hand.length >= maxHandSize) break;
    const idx = drawPile.findIndex((c) => c.cardId === reqId);
    if (idx !== -1) {
      const cardDef = CARDS[reqId];
      const hasCarrier = cardDef && units.some((u) => unitOwnsCarrier(u, cardDef, team));
      if (hasCarrier) {
        hand.push(drawPile.splice(idx, 1)[0]);
      }
    }
  }

  while (hand.length < Math.min((initialIds || []).length + extraInitialDraws, maxHandSize) && drawPile.length > 0) {
    hand.push(drawPile.shift());
  }

  return { hand, drawPile, exhaust: [] };
}

export function createBattleState(stage, customSetup = null, customRules = null, seed = 2026) {
  const rules = customRules ? [...customRules] : [...(stage.defaultRules || [])];
  const maxHandSize = rules.includes('tight_hand') ? 3 : DEFAULT_MAX_HAND_SIZE;
  const relics = [...(customSetup?.relics || [])];
  const upgradeMap = { ...(customSetup?.upgradeMap || {}) };
  const hpOverrides = customSetup?.unitHpOverrides || {};

  const playerConfigs = (customSetup?.playerUnits || stage.playerUnits).map((pSlot) => {
    const roster = PLAYER_ROSTER.find((r) => r.id === pSlot.templateId);
    const effectiveJobId = pSlot.jobId || roster.jobId;
    const effectiveJob = JOBS[effectiveJobId];
    return {
      id: roster.id,
      templateId: roster.id,
      name: `${roster.baseName}（${effectiveJob.shortTitle}）`,
      raceId: roster.raceId,
      jobId: effectiveJobId,
      level: pSlot.level || 1,
      jobMastery: pSlot.jobMastery ? { ...pSlot.jobMastery } : {},
      x: pSlot.x,
      y: pSlot.y,
      facing: pSlot.facing,
      equipmentIds: pSlot.equipmentIds ? [...pSlot.equipmentIds] : [...roster.equipmentIds],
      jobCards: effectiveJob.jobCards || [],
      activeSkillId: pSlot.activeSkillId || effectiveJob.defaultSkill,
      passiveSkillId: pSlot.passiveSkillId || effectiveJob.defaultPassive,
      reactionSkillId: pSlot.reactionSkillId || effectiveJob.defaultReaction,
      disabledCardSources: pSlot.disabledCardSources || [],
      disabledCardIds: pSlot.disabledCardIds || [],
      statOverrides: roster.statOverrides,
      hpOverride: hpOverrides[roster.id] ?? pSlot.hpOverride ?? null,
    };
  });

  const enemyConfigs = stage.enemyUnits.map((eSlot) => {
    const job = getJob(eSlot.jobId);
    return {
      ...eSlot,
      raceId: eSlot.raceId || 'human',
      isMonster: Boolean(job?.isMonster || eSlot.isMonster),
    };
  });

  const thresholdReduction = relics.includes('codex_bookmark') ? 1 : 0;
  const playerSyn = evaluateSynergies(playerConfigs, { thresholdReduction });
  const enemySyn = evaluateSynergies(enemyConfigs);

  const units = [];
  let orderCounter = 0;

  for (const pc of playerConfigs) {
    units.push(createUnitFromConfig(pc, TEAM_PLAYER, orderCounter++, rules, playerSyn.combined, upgradeMap, relics));
  }
  for (const ec of enemyConfigs) {
    units.push(createUnitFromConfig(ec, TEAM_ENEMY, orderCounter++, rules, enemySyn.combined));
  }

  let cardSeq = 1;
  const makeCardInst = (cardId, meta = {}) => ({
    instanceId: `c_${cardSeq++}`,
    cardId,
    sourceCategory: meta.sourceCategory || 'EQUIPMENT',
    sourceName: meta.sourceName || '',
  });
  const playerDeck = buildTeamDeck(
    units,
    TEAM_PLAYER,
    stage.initialHand,
    stage.fixedDeckOrder,
    maxHandSize,
    rules,
    makeCardInst,
    seed,
    playerSyn.bonusCards || [],
    upgradeMap,
    relics.includes('seer_hourglass') ? 1 : 0
  );
  const enemyDeck = buildTeamDeck(
    units,
    TEAM_ENEMY,
    stage.enemyInitialHand || [],
    stage.enemyFixedDeckOrder || [],
    maxHandSize,
    rules,
    makeCardInst,
    seed + 777,
    enemySyn.bonusCards || []
  );

  const pMaxEnergy = MAX_COMMANDER_ENERGY + (relics.includes('mana_crystal_core') ? 1 : 0);
  const pStartEnergy = Math.min(
    pMaxEnergy,
    INITIAL_COMMANDER_ENERGY + (playerSyn.combined.startEnergy || 0) + (relics.includes('mana_crystal_core') ? 1 : 0)
  );
  const eStartEnergy = Math.min(
    MAX_COMMANDER_ENERGY,
    INITIAL_COMMANDER_ENERGY + (enemySyn.combined.startEnergy || 0)
  );

  const state = {
    stageId: stage.id,
    stageName: stage.name,
    cols: stage.cols,
    rows: stage.rows,
    terrain: { ...(stage.terrain || {}) },
    rules,
    relics,
    upgradeMap,
    maxHandSize,
    rngSeed: seed >>> 0,
    units,
    synergies: {
      player: playerSyn,
      enemy: enemySyn,
    },
    playerDeck,
    enemyDeck,
    playerEnergy: { current: pStartEnergy, max: pMaxEnergy },
    enemyEnergy: { current: eStartEnergy, max: MAX_COMMANDER_ENERGY },
    commanderSkillId: customSetup?.commanderSkillId || DEFAULT_COMMANDER_SKILL_ID,
    commanderSkillUsesThisWindow: 0,
    commanderSkillUsesThisBattle: 0,
    extraCardsAllowedThisWindow: 0,
    cardsPlayedThisWindow: 0,
    turnCount: 0,
    phase: 'PAUSE_NODE',
    winner: null,
    activeUnitId: null,
    logs: [
      {
        turn: 0,
        type: 'system',
        text: `⚔️ 战斗开始：「${stage.name}」${rules.includes('no_cards') ? '（纯械无卡令生效中）' : ''}`,
      },
    ],
  };

  advanceCT(state);
  return state;
}

/**
 * 确定性推进 CT 直到产生下一个 >= 100 的行动者
 */
export function advanceCT(state) {
  const aliveUnits = state.units.filter((u) => u.alive);
  if (aliveUnits.length === 0) {
    state.activeUnitId = null;
    return null;
  }

  const pickReady = () => {
    const ready = state.units.filter((u) => u.alive && u.ct >= CT_MAX);
    if (ready.length === 0) return null;
    ready.sort((a, b) => {
      if (a.ct !== b.ct) return b.ct - a.ct;
      if (a.spd !== b.spd) return b.spd - a.spd;
      if (a.team !== b.team) return a.team === TEAM_PLAYER ? -1 : 1;
      return a.orderIndex - b.orderIndex;
    });
    return ready[0];
  };

  let chosen = pickReady();
  let guardTicks = 0;
  while (!chosen && guardTicks < 200) {
    for (const u of state.units) {
      if (u.alive) u.ct += u.spd;
    }
    chosen = pickReady();
    guardTicks++;
  }

  state.activeUnitId = chosen ? chosen.id : null;
  if (chosen && chosen.team === TEAM_PLAYER) {
    state.cardsPlayedThisWindow = 0;
    state.commanderSkillUsesThisWindow = 0;
    state.extraCardsAllowedThisWindow = 0;
  }
  return chosen;
}

/**
 * 纯只读推演未来 N 次行动顺序（含当前即将行动者）
 */
export function simulateUpcomingTurns(state, count = 10) {
  const simUnits = state.units
    .filter((u) => u.alive)
    .map((u) => ({
      id: u.id,
      name: u.name,
      team: u.team,
      jobId: u.jobId,
      spd: u.spd,
      ct: u.ct,
      orderIndex: u.orderIndex,
    }));
  if (simUnits.length === 0) return [];

  const timeline = [];
  for (let step = 0; step < count; step++) {
    let chosen = null;
    let ticks = 0;
    while (!chosen && ticks < 200) {
      const ready = simUnits.filter((u) => u.ct >= CT_MAX);
      if (ready.length > 0) {
        ready.sort((a, b) => {
          if (a.ct !== b.ct) return b.ct - a.ct;
          if (a.spd !== b.spd) return b.spd - a.spd;
          if (a.team !== b.team) return a.team === TEAM_PLAYER ? -1 : 1;
          return a.orderIndex - b.orderIndex;
        });
        chosen = ready[0];
        break;
      }
      for (const u of simUnits) u.ct += u.spd;
      ticks++;
    }
    if (!chosen) break;
    timeline.push({
      unitId: chosen.id,
      name: chosen.name,
      team: chosen.team,
      jobId: chosen.jobId,
      ctSnapshot: chosen.ct,
    });
    chosen.ct = Math.max(0, chosen.ct - CT_COST.MOVE_AND_ACT);
  }
  return timeline;
}

export function checkVictory(state) {
  const playerAlive = state.units.some((u) => u.alive && u.team === TEAM_PLAYER);
  const enemyAlive = state.units.some((u) => u.alive && u.team === TEAM_ENEMY);
  if (!enemyAlive && playerAlive) {
    state.winner = TEAM_PLAYER;
    state.phase = 'ENDED';
    return TEAM_PLAYER;
  }
  if (!playerAlive) {
    state.winner = TEAM_ENEMY;
    state.phase = 'ENDED';
    return TEAM_ENEMY;
  }
  return null;
}

function applyRawDamage(state, target, amount, events, label = '', hitDir = null, options = {}) {
  let remainingDmg = amount;
  let absorbed = 0;

  if (target.shield > 0 && remainingDmg > 0) {
    absorbed = Math.min(target.shield, remainingDmg);
    target.shield -= absorbed;
    remainingDmg -= absorbed;
  }

  target.hp = Math.max(0, target.hp - remainingDmg);

  // 不屈怒火（濒死保底 1 HP，每场 1 次）
  if (
    target.hp <= 0 &&
    target.alive &&
    target.reactionSkillId === 'undying_rage' &&
    !target.reactionUses?.undying_rage
  ) {
    target.reactionUses = target.reactionUses || {};
    target.reactionUses.undying_rage = 1;
    target.hp = 1;
    target.shield = (target.shield || 0) + 45;
    target.ct += 30;
    events.push({
      type: 'DAMAGE',
      unitId: target.id,
      x: target.x,
      y: target.y,
      amount: remainingDmg,
      absorbed,
      hpAfter: target.hp,
      maxHp: target.maxHp,
      hitDir,
      isBackstab: hitDir === 'BACK',
      label: '不屈免死!',
    });
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId: 'undying_rage',
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🔥 不屈怒火 +45盾',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🔥 ${target.name} 触发「不屈怒火」，以 1 HP 挺过致命一击并获得 45 护盾与 +30 CT！`,
    });
    return remainingDmg;
  }

  // 遗物：不死余灰（每场限1次，我方首次濒死免死保留 20% MaxHP）
  if (
    target.hp <= 0 &&
    target.alive &&
    target.team === TEAM_PLAYER &&
    state.relics?.includes('phoenix_ash') &&
    !state._phoenixAshUsed
  ) {
    state._phoenixAshUsed = true;
    target.hp = Math.max(1, Math.round(target.maxHp * 0.2));
    events.push({
      type: 'DAMAGE',
      unitId: target.id,
      x: target.x,
      y: target.y,
      amount: remainingDmg,
      absorbed,
      hpAfter: target.hp,
      maxHp: target.maxHp,
      hitDir,
      isBackstab: hitDir === 'BACK',
      label: '余灰免死!',
    });
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId: 'phoenix_ash',
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🪶 不死余灰保命!',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🪶 遗物【不死余灰】触发！${target.name} 免死并保留 ${target.hp} HP！`,
    });
    return remainingDmg;
  }

  events.push({
    type: 'DAMAGE',
    unitId: target.id,
    x: target.x,
    y: target.y,
    amount: remainingDmg,
    absorbed,
    hpAfter: target.hp,
    maxHp: target.maxHp,
    hitDir,
    isBackstab: hitDir === 'BACK',
    label: absorbed > 0 && remainingDmg === 0 ? '护盾抵消' : label,
  });

  if (!options.noSpGain && remainingDmg > 0 && target.hp > 0 && target.sp < target.maxSp) {
    target.sp += 1;
  }

  // 受击为所在阵营统帅充能 +1 费
  if (!options.noEnergyGain && remainingDmg > 0) {
    const gained = grantEnergy(state, target.team, 1);
    if (gained > 0) {
      events.push({ type: 'ENERGY_GAIN', team: target.team, delta: gained, reason: 'hit' });
    }
  }

  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.airborne = null;
    target.lockedTargetId = null;
    clearTargetLocksOn(state, target.id);
    purgeDeadUnitCards(state, target);
    events.push({ type: 'DEATH', unitId: target.id, x: target.x, y: target.y });
    state.logs.push({
      turn: state.turnCount,
      type: 'kill',
      text: `💀 ${target.name} 阵亡退场！`,
    });

    // 遗物：嗜血圣杯（每回合首次击杀敌人，全队回 8% HP + 1 费）
    if (
      target.team === TEAM_ENEMY &&
      state.relics?.includes('blood_chalice') &&
      !state._bloodChaliceUsedThisTurn
    ) {
      state._bloodChaliceUsedThisTurn = true;
      for (const ally of state.units) {
        if (ally.alive && ally.team === TEAM_PLAYER) {
          const healAmt = Math.max(1, Math.round(ally.maxHp * 0.08));
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        }
      }
      grantEnergy(state, TEAM_PLAYER, 1);
      state.logs.push({
        turn: state.turnCount,
        type: 'heal',
        text: '🍷 遗物【嗜血圣杯】触发：击杀敌军，全队恢复 8% HP 并 +1 能量！',
      });
    }

    // 怪物亡语：自爆火药桶
    if (!options.noBoom && target.passiveSkillId === 'goblin_boom_passive') {
      const blastTargets = state.units.filter(
        (u) =>
          u.alive &&
          u.team !== target.team &&
          Math.abs(u.x - target.x) <= 1 &&
          Math.abs(u.y - target.y) <= 1
      );
      events.push({
        type: 'GOBLIN_BOOM',
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        targets: blastTargets.map((b) => ({ x: b.x, y: b.y, unitId: b.id })),
      });
      state.logs.push({
        turn: state.turnCount,
        type: 'attack',
        text: `💣 ${target.name} 引爆「自爆火药桶」，对周围 1 格内敌军造成 38 点爆炸伤害！`,
      });
      for (const bt of blastTargets) {
        applyRawDamage(state, bt, 38, events, '自爆', null, { noBoom: true });
      }
    }
  }
  return remainingDmg;
}

/**
 * 统一受击结算入口（集成前置减伤/闪避反应 + 伤害扣减 + 后置受击反应技能 + 圣域时秘受击回血）
 */
function applyAttackWithReactions(state, attacker, target, rawAmount, events, label = '', hitDir = null, spec = {}, options = {}) {
  target.hitCount = (target.hitCount || 0) + 1;
  const ignoreReactionDef = Boolean(attacker && attacker.passiveSkillId === 'concentration');
  const reactionId = target.reactionSkillId;
  const dist = attacker ? manhattan(attacker, target) : 99;

  // 1. 替身术 / 虚化躲闪：每第 2 次非背刺受击完全闪避（除非被精神集中穿透），并打断攻击者锁定
  if (
    (reactionId === 'shadow_evade' || reactionId === 'phase_fade') &&
    !ignoreReactionDef &&
    hitDir !== 'BACK' &&
    target.hitCount % 2 === 0
  ) {
    if (attacker && attacker.lockedTargetId === target.id) {
      attacker.lockedTargetId = null;
    }
    const rName = REACTION_SKILLS[reactionId]?.name || '替身闪避';
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: reactionId === 'phase_fade' ? '👻 虚化闪避!' : '🪵 替身脱锁!',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🪵 ${target.name} 触发受击反应「${rName}」，完全闪避了本次攻击并打断 ${attacker?.name || '敌方'} 的锁定！`,
    });
    return { dealt: 0, evaded: true };
  }

  let finalAmt = rawAmount;

  // 2. 前置减伤型受击反应
  if (reactionId === 'mana_shield' && target.sp >= 1) {
    target.sp -= 1;
    finalAmt = Math.max(1, Math.round(finalAmt * 0.6));
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🔮 魔力护盾!',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🔮 ${target.name} 消耗 1 SP 触发「魔力护盾」，伤害减免 40%！`,
    });
  } else if (reactionId === 'arrow_guard' && dist >= 2) {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.65));
    target.ct += 15;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🛡️ 箭矢格挡 +15CT',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🛡️ ${target.name} 触发「箭矢格挡」，远程减伤 35% 并 +15 CT！`,
    });
  } else if (reactionId === 'wind_veil' && dist >= 2) {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.7));
    target.ct += 12;
    if (attacker && attacker.lockedTargetId === target.id) {
      attacker.lockedTargetId = null;
    }
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🍃 清风脱锁 +12CT',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `🍃 ${target.name} 触发「清风帷幕」，远程减伤 30%、+12 CT 并吹散敌方锁定！`,
    });
  } else if (reactionId === 'smoke_flask' || reactionId === 'psychic_cloak') {
    const factor = reactionId === 'psychic_cloak' ? 0.8 : 0.75;
    finalAmt = Math.max(1, Math.round(finalAmt * factor));
    clearTargetLocksOn(state, target.id);
    const rName = REACTION_SKILLS[reactionId]?.name || '脱锁反应';
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: reactionId === 'psychic_cloak' ? '🧠 灵能干扰!' : '💨 烟幕脱锁!',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `💨 ${target.name} 触发「${rName}」，受击减伤并清空敌方索敌锁定！`,
    });
  } else if (reactionId === 'void_phase') {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.8));
    target.ct += 20;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '👁️ 虚空相位 +20CT',
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'guard',
      text: `👁️ ${target.name} 触发「虚空相位」，减伤 20% 并立刻 +20 CT！`,
    });
  } else if (reactionId === 'evasive_roll') {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.8));
    target.ct += 15;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🏃 灵巧翻滚 +15CT',
    });
  } else if (reactionId === 'spell_absorption' && (spec.damageType === 'MAGICAL' || spec.damageType === 'HYBRID')) {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.7));
    if (target.sp < target.maxSp) target.sp += 1;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '✨ 奥术虹吸 +1SP',
    });
  } else if (reactionId === 'petrify_shell') {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.8));
    target.shield = (target.shield || 0) + 15;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🪨 石化护壳 +15盾',
    });
  } else if (reactionId === 'barricade_mode') {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.75));
    target.shield = (target.shield || 0) + 20;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '⚙️ 铁壁模式 +20盾',
    });
  } else if (reactionId === 'rune_bulwark') {
    target.shield = (target.shield || 0) + 28;
    target.ct += 10;
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '🛡️ 符文护壁 +28盾',
    });
  } else if (reactionId === 'parry_riposte') {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.75));
    events.push({
      type: 'REACTION_TRIGGER',
      reactionId,
      unitId: target.id,
      pos: { x: target.x, y: target.y },
      text: '⚔️ 剑圣招架!',
    });
  } else if (reactionId === 'strike_back' && spec.isBasicAttack && dist <= 1) {
    finalAmt = Math.max(1, Math.round(finalAmt * 0.8));
    if (attacker && attacker.alive && !attacker.airborne) {
      const preDmg = Math.max(1, Math.round(target.atk * 0.6 * (100 / (100 + attacker.def * 2))));
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '⚡ 先制反击!',
      });
      state.logs.push({
        turn: state.turnCount,
        type: 'attack',
        text: `⚡ ${target.name} 触发「先制反击」，减伤 20% 并先手回敬 ${attacker.name} ${preDmg} 点伤害！`,
      });
      applyRawDamage(state, attacker, preDmg, events, '先制反击', 'FRONT');
    }
  }

  const dealt = applyRawDamage(state, target, finalAmt, events, label, hitDir, options);

  // 3. 后置存活反应与圣域时秘羁绊回复
  if (target.alive && dealt > 0) {
    const synDef = state.synergies?.[target.team]?.combined || {};
    if (synDef.hitRegenPct) {
      const regen = Math.max(1, Math.round(target.maxHp * synDef.hitRegenPct));
      target.hp = Math.min(target.maxHp, target.hp + regen);
      events.push({
        type: 'HEAL',
        unitId: target.id,
        x: target.x,
        y: target.y,
        amount: regen,
        hpAfter: target.hp,
        maxHp: target.maxHp,
      });
    }

    if (reactionId === 'counter_strike' && attacker && attacker.alive && !attacker.airborne && dist <= 2) {
      const counterDmg = Math.max(1, Math.round(target.atk * 0.65 * (100 / (100 + attacker.def * 2))));
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '⚔️ 反击!',
      });
      state.logs.push({
        turn: state.turnCount,
        type: 'attack',
        text: `⚔️ ${target.name} 触发「近战反击」，回击 ${attacker.name} ${counterDmg} 点伤害！`,
      });
      applyRawDamage(state, attacker, counterDmg, events, '反击', 'FRONT');
    } else if (reactionId === 'spell_counter' && attacker && attacker.alive && !attacker.airborne && dist <= 2) {
      const counterMag = Math.max(1, Math.round(target.mag * 0.55 * (100 / (100 + attacker.res * 2))));
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '✨ 魔力反震!',
      });
      state.logs.push({
        turn: state.turnCount,
        type: 'attack',
        text: `✨ ${target.name} 触发「魔力反震」，对 ${attacker.name} 震出 ${counterMag} 点魔伤！`,
      });
      applyRawDamage(state, attacker, counterMag, events, '反震', 'FRONT');
    } else if (reactionId === 'dragon_heart' && target.hp < target.maxHp * 0.5) {
      const used = target.reactionUses.dragon_heart || 0;
      if (used < 2) {
        target.reactionUses.dragon_heart = used + 1;
        const healAmt = Math.max(1, Math.round(target.maxHp * 0.10));
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        events.push({
          type: 'REACTION_TRIGGER',
          reactionId,
          unitId: target.id,
          pos: { x: target.x, y: target.y },
          text: `🐉 龙血再生 +${healAmt}`,
        });
        events.push({
          type: 'HEAL',
          unitId: target.id,
          x: target.x,
          y: target.y,
          amount: healAmt,
          hpAfter: target.hp,
          maxHp: target.maxHp,
        });
        state.logs.push({
          turn: state.turnCount,
          type: 'heal',
          text: `🐉 ${target.name} 触发「龙血之心」，恢复 ${healAmt} HP！`,
        });
      }
    } else if (reactionId === 'auto_regen') {
      const healAmt = Math.max(1, Math.round(target.maxHp * 0.07));
      target.hp = Math.min(target.maxHp, target.hp + healAmt);
      target.ct += 10;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        text: `🌿 再生 +${healAmt}`,
      });
      events.push({
        type: 'HEAL',
        unitId: target.id,
        x: target.x,
        y: target.y,
        amount: healAmt,
        hpAfter: target.hp,
        maxHp: target.maxHp,
      });
    } else if (reactionId === 'time_warp') {
      target.ct += 25;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        text: '⏳ 时间回溯 +25CT',
      });
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: `⏳ ${target.name} 触发「时间回溯」，立刻拉条 +25 CT！`,
      });
    } else if (reactionId === 'bone_armor') {
      target.shield = (target.shield || 0) + 22;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        text: '🦴 骸骨护甲 +22盾',
      });
    } else if (reactionId === 'encore_step') {
      target.ct += 20;
      target.shield = (target.shield || 0) + 18;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        text: '🎵 返场舞步 +20CT',
      });
    } else if (reactionId === 'holy_barrier') {
      const healAmt = Math.max(1, Math.round(target.maxHp * 0.05));
      target.hp = Math.min(target.maxHp, target.hp + healAmt);
      target.shield = (target.shield || 0) + 24;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        pos: { x: target.x, y: target.y },
        text: '✝️ 圣光庇护 +24盾',
      });
    } else if (reactionId === 'parry_riposte' && attacker && attacker.alive && !attacker.airborne && dist <= 2) {
      const riposte = Math.max(1, Math.round(target.atk * 0.55 * (100 / (100 + attacker.def * 2))));
      applyRawDamage(state, attacker, riposte, events, '招架反击', 'FRONT');
    } else if (reactionId === 'static_field' && attacker && attacker.alive && !attacker.airborne && dist <= 4) {
      const zDmg = Math.max(1, Math.round(target.mag * 0.45 * (100 / (100 + attacker.res * 2))));
      attacker.ct = Math.max(0, attacker.ct - 12);
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '⚡ 静电力场 -12CT',
      });
      applyRawDamage(state, attacker, zDmg, events, '静电', 'FRONT');
    } else if (reactionId === 'molten_counter' && attacker && attacker.alive && !attacker.airborne && dist <= 2) {
      const mDmg = Math.max(1, Math.round(target.atk * 0.45));
      target.shield = (target.shield || 0) + 15;
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '🔥 龙焰反噬',
      });
      applyRawDamage(state, attacker, mDmg, events, '龙焰', 'FRONT');
    } else if ((reactionId === 'corrosive_ooze' || reactionId === 'thorn_ward') && attacker && attacker.alive && !attacker.airborne) {
      if (reactionId === 'thorn_ward') {
        target.hp = Math.min(target.maxHp, target.hp + Math.max(1, Math.round(target.maxHp * 0.05)));
      }
      if (dist <= 2 || reactionId === 'thorn_ward') {
        const mult = reactionId === 'corrosive_ooze' ? 0.4 : 0.35;
        const cDmg = Math.max(1, Math.round(target.mag * mult * (100 / (100 + attacker.res * 2))));
        events.push({
          type: 'REACTION_TRIGGER',
          reactionId,
          unitId: target.id,
          targetId: attacker.id,
          pos: { x: target.x, y: target.y },
          targetPos: { x: attacker.x, y: attacker.y },
          text: reactionId === 'corrosive_ooze' ? '🧪 酸液飞溅' : '🌿 荆棘反伤',
        });
        applyRawDamage(state, attacker, cDmg, events, reactionId === 'corrosive_ooze' ? '酸液' : '荆棘', 'FRONT');
      }
    } else if (reactionId === 'sticky_tongue' && attacker && attacker.alive && !attacker.airborne) {
      const sDmg = Math.max(1, Math.round(target.atk * 0.4 * (100 / (100 + attacker.def * 2))));
      attacker.ct = Math.max(0, attacker.ct - 18);
      events.push({
        type: 'REACTION_TRIGGER',
        reactionId,
        unitId: target.id,
        targetId: attacker.id,
        pos: { x: target.x, y: target.y },
        targetPos: { x: attacker.x, y: attacker.y },
        text: '👅 黏液 -18CT',
      });
      applyRawDamage(state, attacker, sDmg, events, '黏液', 'FRONT');
    }
  }

  return { dealt, evaded: false };
}

/**
 * 执行当前 activeUnitId 的一整个回合，结算后产费+随机抽牌
 */
export function stepOneTurn(state) {
  if (state.phase === 'ENDED') {
    return { ok: false, events: [] };
  }
  if (!state.activeUnitId) {
    advanceCT(state);
  }
  const unit = state.units.find((u) => u.id === state.activeUnitId);
  if (!unit || !unit.alive) {
    advanceCT(state);
    return { ok: true, events: [] };
  }

  state.turnCount += 1;
  state._bloodChaliceUsedThisTurn = false;
  const startPos = { x: unit.x, y: unit.y };
  const events = [{ type: 'TURN_START', unitId: unit.id, from: startPos }];
  const consumedIds = new Set();

  // 眩晕/跳过回合检查（Boss 等免疫眩晕）
  if (unit.stunned && !unit.immuneStun) {
    unit.stunned = false;
    unit.ct = Math.max(0, unit.ct - CT_COST.WAIT);
    state.logs.push({
      turn: state.turnCount,
      type: 'info',
      text: `💫 ${unit.name} 处于控制状态，无法行动并待机（-60 CT）。`,
    });
    decayUnitAttachedCards(state, unit, consumedIds);
    grantEnergy(state, unit.team, 1);
    drawCardForTeam(state, unit.team, events);
    if (!checkVictory(state)) advanceCT(state);
    return { ok: true, events };
  }

  // 敌方回合开始时，敌方统帅先评估自动打牌
  if (unit.team === TEAM_ENEMY && !unit.airborne) {
    runEnemyCommanderAI(state, unit, events);
  }

  // 若锁定的目标已阵亡或进入滞空，则解除锁定以便重新索敌
  if (unit.lockedTargetId) {
    const lt = state.units.find((u) => u.id === unit.lockedTargetId);
    if (!lt || !lt.alive || lt.airborne) {
      unit.lockedTargetId = null;
    }
  }

  const plan = predictUnitAction(state, unit.id);
  const spec = plan.spec;

  // 特殊分支 A：龙骑士跃空（进入 airborne 滞空态）
  if (plan.actionType === 'JUMP_LAUNCH') {
    if (plan.moved) {
      unit.x = plan.moveTo.x;
      unit.y = plan.moveTo.y;
      events.push({ type: 'MOVE', unitId: unit.id, jobId: unit.jobId, path: plan.path, from: startPos, to: plan.moveTo });
    }
    unit.sp = 0;
    unit.lockedTargetId = null;
    clearTargetLocksOn(state, unit.id);
    const jumpTargetId = plan.targets[0]?.unitId || null;
    unit.airborne = {
      targetUnitId: jumpTargetId,
      landingMultiplier: spec.baseMultiplier || 1.75,
    };
    unit.facing = plan.endFacing;
    events.push({
      type: 'JUMP_LAUNCH',
      unitId: unit.id,
      from: { x: unit.x, y: unit.y },
      targetPos: plan.anchor || { x: unit.x, y: unit.y },
    });
    state.logs.push({
      turn: state.turnCount,
      type: 'attack',
      text: `🐉 ${unit.name} 施放「苍穹跳跃」直冲云霄，进入滞空免疫地面攻击！`,
    });

    const cost = plan.moved ? CT_COST.MOVE_AND_ACT : CT_COST.SINGLE;
    unit.ct = Math.max(0, unit.ct - cost);
    decayUnitAttachedCards(state, unit, consumedIds);
    grantEnergy(state, unit.team, 1);
    drawCardForTeam(state, unit.team, events);
    if (!checkVictory(state)) advanceCT(state);
    return { ok: true, events };
  }

  // 特殊分支 B：龙骑士从空中坠击落地
  if (plan.actionType === 'SKY_LANDING') {
    const airFrom = { x: unit.x, y: unit.y };
    unit.airborne = null;
    unit.x = plan.moveTo.x;
    unit.y = plan.moveTo.y;
    events.push({
      type: 'SKY_LANDING',
      unitId: unit.id,
      from: airFrom,
      to: plan.moveTo,
      targetPos: plan.anchor || plan.moveTo,
    });

    if (plan.targets.length > 0) {
      for (const tInfo of plan.targets) {
        const target = state.units.find((u) => u.id === tInfo.unitId);
        if (!target || !target.alive) continue;
        const est = computeDamageEstimate(state, unit, { x: unit.x, y: unit.y }, target, spec, false);
        applyAttackWithReactions(state, unit, target, est.amount, events, '天降重击', est.hitDir, spec);
        state.logs.push({
          turn: state.turnCount,
          type: 'attack',
          text: `☄️ ${unit.name} 从天而降施放「苍穹坠击」，重创 ${target.name} 造成 ${est.amount} 点伤害！`,
        });
      }
    } else {
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: `☄️ ${unit.name} 落地至 (${unit.x},${unit.y})（原锁定目标已不在近旁）。`,
      });
    }

    unit.facing = plan.endFacing;
    unit.ct = Math.max(0, unit.ct - CT_COST.MOVE_AND_ACT);
    decayUnitAttachedCards(state, unit, consumedIds);
    grantEnergy(state, unit.team, 1);
    drawCardForTeam(state, unit.team, events);
    const winnerSky = checkVictory(state);
    if (winnerSky) {
      state.logs.push({
        turn: state.turnCount,
        type: winnerSky === TEAM_PLAYER ? 'victory' : 'defeat',
        text: winnerSky === TEAM_PLAYER ? '🏆 胜利！敌方全灭，战局平定！' : '💔 战败……我方全军覆没。',
      });
    } else {
      advanceCT(state);
    }
    return { ok: true, events };
  }

  // 1. 正常移动阶段
  if (plan.moved) {
    const moveFrom = { x: unit.x, y: unit.y };
    unit.x = plan.moveTo.x;
    unit.y = plan.moveTo.y;
    events.push({
      type: 'MOVE',
      unitId: unit.id,
      jobId: unit.jobId,
      path: plan.path,
      from: moveFrom,
      to: plan.moveTo,
    });
    if (getTerrain(state, unit.x, unit.y) === TERRAIN.HAZARD && unit.alive) {
      const hazardDmg = Math.max(1, Math.round(unit.maxHp * 0.05));
      applyRawDamage(state, unit, hazardDmg, events, '荆棘', null);
      state.logs.push({
        turn: state.turnCount,
        type: 'hazard',
        text: `🌿 ${unit.name} 踏入荆棘泥沼，受到 ${hazardDmg} 点真实伤害！`,
      });
    }
  }

  // 2. 主行动阶段
  if (unit.alive && plan.acted) {
    if (spec.consumesSp) {
      unit.sp = 0;
      if (unit.passiveSkillId === 'quick_cast') {
        unit.ct += 10;
      }
    } else if (unit.sp < unit.maxSp) {
      unit.sp += 1;
    }

    if (spec.sourceCardInstanceId) {
      consumedIds.add(spec.sourceCardInstanceId);
    }
    for (const mod of spec.modifiedBy || []) {
      consumedIds.add(mod.instanceId);
    }

    const modTag =
      spec.modifiedBy && spec.modifiedBy.length > 0
        ? `【${spec.modifiedBy.map((m) => m.name).join('+')}增幅！】`
        : '';

    const castTargets = plan.targets.map((tInfo) => {
      const u = state.units.find((x) => x.id === tInfo.unitId);
      return {
        unitId: tInfo.unitId,
        x: u ? u.x : plan.anchor?.x ?? unit.x,
        y: u ? u.y : plan.anchor?.y ?? unit.y,
        isHeal: Boolean(tInfo.isHeal),
      };
    });

    events.push({
      type: 'ACTION_CAST',
      unitId: unit.id,
      from: { x: unit.x, y: unit.y },
      specId: spec.id,
      specName: spec.name,
      shape: spec.shape,
      damageType: spec.damageType,
      weaponStyle: spec.weaponStyle || 'melee',
      range: spec.range || 1,
      isBasicAttack: Boolean(spec.isBasicAttack),
      isDualWield: Boolean(spec.isBasicAttack && unit.passiveSkillId === 'dual_wield'),
      modifiedBy: spec.modifiedBy || [],
      anchor: plan.anchor,
      coveredTiles: plan.coveredTiles,
      targets: castTargets,
    });

    if (spec.targetType === 'ALLY') {
      for (const tInfo of plan.targets) {
        const ally = state.units.find((u) => u.id === tInfo.unitId);
        if (!ally || !ally.alive) continue;
        const healAmt = computeDamageEstimate(state, unit, { x: unit.x, y: unit.y }, ally, spec, false);
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        if (spec.ctGrant) {
          ally.ct += spec.ctGrant;
          events.push({
            type: 'CT_BOOST',
            unitId: ally.id,
            x: ally.x,
            y: ally.y,
            amount: spec.ctGrant,
          });
        }
        events.push({
          type: 'HEAL',
          unitId: ally.id,
          x: ally.x,
          y: ally.y,
          amount: healAmt,
          hpAfter: ally.hp,
          maxHp: ally.maxHp,
        });
        state.logs.push({
          turn: state.turnCount,
          type: 'heal',
          text: `💚 ${unit.name} 施放「${spec.name}」，为 ${ally.name} 恢复 ${healAmt} HP${spec.ctGrant ? ` 并 +${spec.ctGrant} CT` : ''}。`,
        });
      }
    } else {
      // 专注锁敌对决：建立或保持 lockedTargetId，仅显式标记 resetsTarget 的少数技能才会清锁重选
      if (spec.resetsTarget) {
        unit.lockedTargetId = null;
      } else if (!unit.lockedTargetId) {
        unit.lockedTargetId = plan.targets[0]?.unitId || null;
      }
      let totalDealtToEnemies = 0;
      for (const tInfo of plan.targets) {
        const target = state.units.find((u) => u.id === tInfo.unitId);
        if (!target || !target.alive) continue;

        const guardInfo = spec.isBasicAttack ? findGuardInterceptor(state, target, 'BASIC') : null;
        if (guardInfo) {
          const guardian = guardInfo.guardian;
          unit.lockedTargetId = guardian.id;
          consumeAttachedCard(state, guardian, guardInfo.attachedCard.instanceId);
          const est = computeDamageEstimate(state, unit, { x: unit.x, y: unit.y }, guardian, spec, true);
          events.push({
            type: 'GUARD_INTERCEPT',
            guardianId: guardian.id,
            guardianPos: { x: guardian.x, y: guardian.y },
            protectedId: target.id,
            protectedPos: { x: target.x, y: target.y },
            attackerId: unit.id,
            attackerPos: { x: unit.x, y: unit.y },
          });
          state.logs.push({
            turn: state.turnCount,
            type: 'guard',
            text: `🛡️ ${guardian.name} 触发「盾卫援护」！挡在 ${target.name} 身前承受了来自 ${unit.name} 的 ${est.amount} 点伤害！`,
          });
          const gRes = applyAttackWithReactions(state, unit, guardian, est.amount, events, '援护挡伤', 'FRONT', spec);
          totalDealtToEnemies += gRes.dealt || 0;
        } else {
          const est = computeDamageEstimate(state, unit, { x: unit.x, y: unit.y }, target, spec, false);
          const dirLabel = est.hitDir === 'BACK' ? '背击' : est.hitDir === 'SIDE' ? '侧击' : '正面';
          const isDual = Boolean(spec.isBasicAttack && unit.passiveSkillId === 'dual_wield');

          if (isDual) {
            const firstHalf = Math.max(1, Math.round(est.amount * 0.5));
            const secondHalf = Math.max(1, est.amount - firstHalf);
            const r1 = applyAttackWithReactions(state, unit, target, firstHalf, events, '连斩1', est.hitDir, spec);
            let totalDealt = r1.dealt;
            if (target.alive && unit.alive) {
              const r2 = applyAttackWithReactions(state, unit, target, secondHalf, events, '连斩2', est.hitDir, spec, { noSpGain: true, noEnergyGain: true });
              totalDealt += r2.dealt;
            }
            totalDealtToEnemies += totalDealt;
            state.logs.push({
              turn: state.turnCount,
              type: 'attack',
              text: `⚔️ ${unit.name} 触发「二刀流」连续斩击 ${target.name}（${dirLabel}），共造成 ${totalDealt} 点伤害！`,
            });
          } else {
            const resAtk = applyAttackWithReactions(state, unit, target, est.amount, events, dirLabel, est.hitDir, spec);
            totalDealtToEnemies += resAtk.dealt || 0;
            if (!resAtk.evaded) {
              state.logs.push({
                turn: state.turnCount,
                type: 'attack',
                text: `⚔️ ${unit.name} 施放「${spec.name}」${modTag}命中 ${target.name}（${dirLabel}），造成 ${resAtk.dealt} 点伤害！`,
              });
            }

            // 吸血（圣光剑）
            if (spec.lifestealRatio && resAtk.dealt > 0 && unit.alive) {
              const ls = Math.max(1, Math.round(resAtk.dealt * spec.lifestealRatio));
              unit.hp = Math.min(unit.maxHp, unit.hp + ls);
              events.push({
                type: 'HEAL',
                unitId: unit.id,
                x: unit.x,
                y: unit.y,
                amount: ls,
                hpAfter: unit.hp,
                maxHp: unit.maxHp,
              });
            }

            // 削减 CT（重力迟滞 / 汲魂诅咒 / 寒冰爆环 / 赤焰龙息）
            if (spec.ctDrain && target.alive && !resAtk.evaded) {
              const drainAmt = target.immuneStun ? Math.round(spec.ctDrain * 0.5) : spec.ctDrain;
              target.ct = Math.max(0, target.ct - drainAmt);
              state.logs.push({
                turn: state.turnCount,
                type: 'info',
                text: `⏳ ${target.name} 被削减了 ${drainAmt} CT！`,
              });
            }
          }

          // 击退与碰撞判定（Boss 等 immuneKnockback 免疫）
          if (spec.knockback && target.alive && unit.alive) {
            if (target.immuneKnockback) {
              events.push({
                type: 'STATUS_NOTE',
                unitId: target.id,
                x: target.x,
                y: target.y,
                text: '🛡️ 免疫击退!',
              });
              state.logs.push({
                turn: state.turnCount,
                type: 'info',
                text: `🛡️ ${target.name} 免疫击退，屹立不动！`,
              });
            } else {
              const kDir = getFacingToward({ x: unit.x, y: unit.y }, target, unit.facing);
              const kv = FACING_VEC[kDir];
              const kx = target.x + kv.dx;
              const ky = target.y + kv.dy;
              const blocked =
                !inBounds(state, kx, ky) ||
                getTerrain(state, kx, ky) === TERRAIN.OBSTACLE ||
                Boolean(getUnitAt(state, kx, ky, target.id));
              if (blocked) {
                const colDmg = Math.max(1, Math.round(unit.atk * (spec.collisionMultiplier || 0.65)));
                applyRawDamage(state, target, colDmg, events, '撞墙', null);
                events.push({
                  type: 'WALL_COLLISION',
                  unitId: target.id,
                  x: target.x,
                  y: target.y,
                  wallPos: { x: kx, y: ky },
                  amount: colDmg,
                  hpAfter: target.hp,
                  maxHp: target.maxHp,
                });
                state.logs.push({
                  turn: state.turnCount,
                  type: 'attack',
                  text: `💥 ${target.name} 被击退撞向障碍物，额外受到 ${colDmg} 点碰撞伤害！`,
                });
              } else {
                const kbFrom = { x: target.x, y: target.y };
                target.x = kx;
                target.y = ky;
                target.lockedTargetId = null;
                clearTargetLocksOn(state, target.id);
                events.push({ type: 'KNOCKBACK', unitId: target.id, from: kbFrom, to: { x: kx, y: ky } });
                state.logs.push({
                  turn: state.turnCount,
                  type: 'info',
                  text: `💨 ${target.name} 被击退至 (${kx},${ky})。`,
                });
              }
            }
          }
        }
      }

      // 技能或修饰卡牌转护盾（血怒狂斩 / 汲魂诅咒 / 鲜血狂怒 / 圣枪 / 真龙吐息 / 符文震荡炮）
      const shieldRatio = (spec.shieldGainRatio || 0) + (spec.lifestealShieldRatio || 0);
      if (shieldRatio > 0 && totalDealtToEnemies > 0 && unit.alive) {
        const gainSh = Math.max(1, Math.round(totalDealtToEnemies * shieldRatio));
        unit.shield = (unit.shield || 0) + gainSh;
        events.push({
          type: 'SHIELD_GAIN',
          unitId: unit.id,
          x: unit.x,
          y: unit.y,
          amount: gainSh,
        });
      }
      if (spec.selfShieldFlat && unit.alive) {
        unit.shield = (unit.shield || 0) + spec.selfShieldFlat;
        events.push({
          type: 'SHIELD_GAIN',
          unitId: unit.id,
          x: unit.x,
          y: unit.y,
          amount: spec.selfShieldFlat,
        });
      }
      if (spec.selfCtGain && unit.alive) {
        unit.ct += spec.selfCtGain;
        events.push({ type: 'CT_BOOST', unitId: unit.id, x: unit.x, y: unit.y, amount: spec.selfCtGain });
      }
      if (spec.allyAuraCtGrant && unit.alive) {
        for (const ally of state.units) {
          if (!ally.alive || ally.team !== unit.team || ally.id === unit.id) continue;
          if (manhattan(unit, ally) <= 3) {
            ally.ct += spec.allyAuraCtGrant;
            events.push({ type: 'CT_BOOST', unitId: ally.id, x: ally.x, y: ally.y, amount: spec.allyAuraCtGrant });
          }
        }
      }

      // 3. 追加行动附着卡（奥术飞弹 / 灵魂收割 / 极寒新星）
      const followupCard = unit.attachedCards.find(
        (ac) =>
          (ac.cardId === 'arcane_missile' || ac.cardId === 'soul_harvest' || ac.cardId === 'frost_nova') &&
          ac.remainingActions > 0
      );
      if (followupCard && unit.alive) {
        const followup = predictFollowupMissile(
          state,
          unit,
          { x: unit.x, y: unit.y },
          plan.targets[0]?.unitId,
          followupCard.cardId
        );
        if (followup) {
          consumedIds.add(followupCard.instanceId);
          const fTarget = state.units.find((u) => u.id === followup.targetId);
          if (fTarget && fTarget.alive) {
            const cDef = CARDS[followupCard.cardId];
            if (followupCard.cardId === 'frost_nova') {
              const tiles = getShapeTiles(state, { x: unit.x, y: unit.y }, { x: fTarget.x, y: fTarget.y }, 'CROSS_5', cDef.range || 5);
              const hitEnemies = [];
              for (const cell of tiles) {
                const u = getUnitAt(state, cell.x, cell.y, unit.id);
                if (u && u.alive && u.team !== unit.team) hitEnemies.push(u);
              }
              events.push({
                type: 'FROST_NOVA_FX',
                fromUnitId: unit.id,
                anchor: { x: fTarget.x, y: fTarget.y },
                tiles,
              });
              for (const ht of hitEnemies) {
                const estF = computeDamageEstimate(
                  state,
                  unit,
                  { x: unit.x, y: unit.y },
                  ht,
                  { id: 'frost_nova', damageType: 'MAGICAL', baseMultiplier: cDef.baseMultiplier || 0.95 },
                  false
                );
                applyRawDamage(state, ht, estF.amount, events, '极寒新星', estF.hitDir);
                if (ht.alive) {
                  ht.ct = Math.max(0, ht.ct - (cDef.ctDrain || 40));
                }
              }
              state.logs.push({
                turn: state.turnCount,
                type: 'card',
                text: `❄️ ${unit.name} 触发「极寒新星」冰封十字 5 格，削减敌军 40 CT！`,
              });
            } else {
              const est = computeDamageEstimate(
                state,
                unit,
                { x: unit.x, y: unit.y },
                fTarget,
                { id: followupCard.cardId, damageType: 'MAGICAL', baseMultiplier: cDef.baseMultiplier || 1.3 },
                false
              );
              const tagTitle = followupCard.cardId === 'soul_harvest' ? '灵魂收割' : '奥术飞弹';
              applyRawDamage(state, fTarget, est.amount, events, tagTitle, est.hitDir);
              events.push({
                type: 'ARCANE_MISSILE',
                cardId: followupCard.cardId,
                fromUnitId: unit.id,
                from: { x: unit.x, y: unit.y },
                targetId: fTarget.id,
                to: { x: fTarget.x, y: fTarget.y },
                amount: est.amount,
                hpAfter: fTarget.hp,
                maxHp: fTarget.maxHp,
              });
              if (followupCard.cardId === 'soul_harvest' && !fTarget.alive) {
                const eg = grantEnergy(state, unit.team, cDef.killEnergyGain || 2);
                if (eg > 0) events.push({ type: 'ENERGY_GAIN', team: unit.team, delta: eg, reason: 'soul_harvest' });
              }
              state.logs.push({
                turn: state.turnCount,
                type: 'card',
                text: `✨ ${unit.name} 触发附着卡「${tagTitle}」，精准追击 ${fTarget.name} 造成 ${est.amount} 点伤害！`,
              });
            }
          }
        }
      }
    }

    // 吟游诗人被动：韵律共鸣（行动后为最近友军 +8 CT）
    if (unit.alive && unit.passiveSkillId === 'tempo_melody') {
      const nearestAlly = state.units
        .filter((u) => u.alive && u.team === unit.team && u.id !== unit.id)
        .sort((a, b) => manhattan(unit, a) - manhattan(unit, b))[0];
      if (nearestAlly) {
        nearestAlly.ct += 8;
        events.push({ type: 'CT_BOOST', unitId: nearestAlly.id, x: nearestAlly.x, y: nearestAlly.y, amount: 8 });
      }
    }
  } else if (unit.alive && !plan.acted) {
    if (plan.chaseTargetId && !unit.lockedTargetId) {
      unit.lockedTargetId = plan.chaseTargetId;
    }
    state.logs.push({
      turn: state.turnCount,
      type: 'info',
      text: plan.moved
        ? `🏃 ${unit.name} 向前机动至 (${unit.x},${unit.y})（-80 CT）。`
        : `⏸️ ${unit.name} 无合法目标，原地待机（-60 CT）。`,
    });
  }

  // 4. 朝向更新、魔力法阵回 SP、气功体魄回血、扣除 CT、附着卡衰减
  if (unit.alive) {
    unit.facing = plan.endFacing;
    if (getTerrain(state, unit.x, unit.y) === TERRAIN.MANA_CIRCLE && unit.sp < unit.maxSp) {
      unit.sp += 1;
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: `🔮 ${unit.name} 站在魔力法阵上，回合末额外恢复 1 点 SP。`,
      });
    }
    if ((unit.passiveSkillId === 'chakra_body' || unit.passiveSkillId === 'slime_split_passive') && unit.hp < unit.maxHp) {
      const pct = unit.passiveSkillId === 'slime_split_passive' ? 0.06 : 0.04;
      const reg = Math.max(1, Math.round(unit.maxHp * pct));
      unit.hp = Math.min(unit.maxHp, unit.hp + reg);
      events.push({
        type: 'HEAL',
        unitId: unit.id,
        x: unit.x,
        y: unit.y,
        amount: reg,
        hpAfter: unit.hp,
        maxHp: unit.maxHp,
      });
    }
    if (unit.passiveSkillId === 'stone_skin_passive') {
      unit.shield = (unit.shield || 0) + 18;
      events.push({ type: 'SHIELD_GAIN', unitId: unit.id, x: unit.x, y: unit.y, amount: 18 });
    }
    if (unit.passiveSkillId === 'dark_ritual_passive') {
      unit.mag += 3;
      unit.spd += 1;
      events.push({ type: 'STATUS_NOTE', unitId: unit.id, x: unit.x, y: unit.y, text: '🕯️ 邪能+3MAG' });
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: `🕯️ ${unit.name} 完成「邪能仪式」，永久成长 MAG +3、SPD +1（当前 MAG ${unit.mag}）！`,
      });
    }
    const cost = plan.moved && plan.acted
      ? CT_COST.MOVE_AND_ACT
      : plan.moved || plan.acted
      ? CT_COST.SINGLE
      : CT_COST.WAIT;
    unit.ct = Math.max(0, unit.ct - cost);
    unit.bloodPactBonus = false;
    decayUnitAttachedCards(state, unit, consumedIds);
  }

  // 5. 行动产费（+1）与随机抽牌（不回池）
  const gainedActEnergy = grantEnergy(state, unit.team, 1);
  if (gainedActEnergy > 0) {
    events.push({ type: 'ENERGY_GAIN', team: unit.team, delta: gainedActEnergy, reason: 'action' });
  }
  drawCardForTeam(state, unit.team, events);

  // 6. 胜负判定或推进 CT 停在下一个停顿节点
  const winner = checkVictory(state);
  if (winner) {
    state.logs.push({
      turn: state.turnCount,
      type: winner === TEAM_PLAYER ? 'victory' : 'defeat',
      text: winner === TEAM_PLAYER ? '🏆 胜利！敌方全灭，战局平定！' : '💔 战败……我方全军覆没。',
    });
  } else {
    state.phase = 'PAUSE_NODE';
    advanceCT(state);
  }

  return { ok: true, events };
}

export function getFullSetupSummary(unit) {
  const job = getJob(unit.jobId);
  const race = RACES[unit.raceId];
  const eqNames = unit.equipmentIds.map((eid) => EQUIPMENT[eid]?.name || eid);
  const passiveObj = PASSIVE_SKILLS[unit.passiveSkillId];
  const reactionObj = REACTION_SKILLS[unit.reactionSkillId];
  return {
    jobName: job?.name || unit.jobId,
    raceName: race?.name || unit.raceId,
    eqNames,
    passiveName: passiveObj?.name || '无',
    passiveDesc: passiveObj?.desc || '',
    reactionName: reactionObj?.name || '无',
    reactionDesc: reactionObj?.desc || '',
  };
}
