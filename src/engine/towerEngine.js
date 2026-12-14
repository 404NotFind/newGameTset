import { DEFAULT_COMMANDER_SKILL_ID } from '../data/commanderSkills.js';
import { FACING } from '../data/constants.js';
import {
  autoEquipFromPool,
  computeUnitStats,
  EQUIPMENT,
  EXP_PER_LEVEL,
  formatStatBonusText,
  getStarterWeaponForJob,
  getTowerStarterJobForHero,
  getUnitProvidedCards,
  isEquipmentAllowedForJob,
  JOBS,
  MAX_UNIT_LEVEL,
  PLAYER_ROSTER,
} from '../data/jobs.js';
import { RACES } from '../data/races.js';
import { PASSIVE_SKILLS, REACTION_SKILLS, SKILLS } from '../data/skills.js';
import {
  getDeployCapForFloor,
  TOWER_ENCOUNTERS,
  TOWER_EVENTS,
  TOWER_MAX_FLOOR,
  TOWER_NODE_TYPES,
  TOWER_RELICS,
} from '../data/towerData.js';
import { createBattleState } from './combatEngine.js';

function createRng(seed) {
  let s = (seed >>> 0) || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function pickRandom(arr, rng) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * 生成 12 层分叉有向无环图 DAG（保证每层连通且第 1 层 -> 第 12 层古龙 Boss 完整可达）
 */
export function generateTowerMap(seed = Date.now()) {
  const rng = createRng(seed);
  const nodes = [];
  const floorNodes = {};

  for (let floor = 1; floor <= TOWER_MAX_FLOOR; floor++) {
    let types = [];
    if (floor === 1) {
      types = [TOWER_NODE_TYPES.ENCOUNTER];
    } else if (floor === 4) {
      types = [TOWER_NODE_TYPES.CAMPFIRE, TOWER_NODE_TYPES.SHOP];
    } else if (floor === 5 || floor === 9) {
      types = [TOWER_NODE_TYPES.ELITE, TOWER_NODE_TYPES.ELITE];
    } else if (floor === 11) {
      types = [TOWER_NODE_TYPES.CAMPFIRE, TOWER_NODE_TYPES.SHOP];
    } else if (floor === TOWER_MAX_FLOOR) {
      types = [TOWER_NODE_TYPES.BOSS];
    } else {
      const count = floor === 2 || floor === 7 || floor === 10 ? 3 : 2;
      const pool = [
        TOWER_NODE_TYPES.ENCOUNTER,
        TOWER_NODE_TYPES.ENCOUNTER,
        TOWER_NODE_TYPES.EVENT,
        TOWER_NODE_TYPES.SHOP,
        TOWER_NODE_TYPES.CAMPFIRE,
      ];
      for (let i = 0; i < count; i++) {
        // 确保每层至少 1 条路有战斗或事件，不至于全商店
        if (i === 0) types.push(rng() < 0.7 ? TOWER_NODE_TYPES.ENCOUNTER : TOWER_NODE_TYPES.EVENT);
        else types.push(pickRandom(pool, rng));
      }
    }

    floorNodes[floor] = types.map((type, col) => {
      const node = {
        id: `n_${floor}_${col}`,
        floor,
        col,
        colCount: types.length,
        type,
        cleared: false,
        nextIds: [],
        seed: Math.floor(rng() * 1000000) + floor * 37 + col,
      };
      nodes.push(node);
      return node;
    });
  }

  // 建立向前有向连接，确保无断路也无不可达孤点
  for (let floor = 1; floor < TOWER_MAX_FLOOR; floor++) {
    const cur = floorNodes[floor];
    const nxt = floorNodes[floor + 1];
    const reached = new Set();

    cur.forEach((n, idx) => {
      const targetIdx = Math.min(
        nxt.length - 1,
        Math.round((idx / Math.max(1, cur.length - 1)) * Math.max(0, nxt.length - 1))
      );
      n.nextIds.push(nxt[targetIdx].id);
      reached.add(targetIdx);

      // 50% 概率连接相邻分支节点增加路线选择
      if (nxt.length > 1) {
        const alt = targetIdx + 1 < nxt.length ? targetIdx + 1 : targetIdx - 1;
        if (rng() < 0.55 && !n.nextIds.includes(nxt[alt].id)) {
          n.nextIds.push(nxt[alt].id);
          reached.add(alt);
        }
      }
    });

    // 兜底：若下一层有节点未被连入，挂到最近的上一层节点
    nxt.forEach((tn, tidx) => {
      if (!reached.has(tidx)) {
        const srcIdx = Math.min(cur.length - 1, tidx);
        if (!cur[srcIdx].nextIds.includes(tn.id)) {
          cur[srcIdx].nextIds.push(tn.id);
        }
      }
    });
  }

  return nodes;
}

function getDroppableEquipmentPool() {
  return Object.values(EQUIPMENT).filter((e) => !e.starterOnly);
}

export function getHeroJobUnlockStatus(run, hero, jobId) {
  const job = JOBS[jobId];
  if (!job) return { unlocked: false, raceLocked: false, mastered: false, progress: 0, need: 1, missingText: '未知职业', tier: 1 };
  const masteryMap = hero?.jobMastery || {};
  const progress = masteryMap[jobId] || 0;
  const need = job.masteryNeed || 1;
  const mastered = progress >= need;
  const tier = job.tier || 1;
  const prereqs = job.prereqs || [];

  if (job.raceOnly && hero?.raceId !== job.raceOnly) {
    const raceName = RACES[job.raceOnly]?.name || job.raceOnly;
    return {
      unlocked: false,
      raceLocked: true,
      mastered,
      progress,
      need,
      missingText: `仅限【${raceName}】专属职业`,
      tier,
    };
  }

  if (tier <= 1 || hero?.jobId === jobId || run?.unlockedJobs?.includes(jobId)) {
    return { unlocked: true, raceLocked: false, mastered, progress, need, missingText: '', tier };
  }

  const missing = [];
  for (const req of prereqs) {
    const have = masteryMap[req.jobId] || 0;
    if (have < req.need) {
      missing.push(`${JOBS[req.jobId]?.shortTitle || req.jobId}(${have}/${req.need})`);
    }
  }
  return {
    unlocked: missing.length === 0,
    raceLocked: false,
    mastered,
    progress,
    need,
    missingText: missing.length > 0 ? `需精通前置：${missing.join(' + ')}` : '',
    tier,
  };
}

export function getHeroUnlockedSkillsForTower(run, hero) {
  // 严格绑定到该角色：仅允许当前职业默认技能 + 本人已精通职业默认技能 + 本人习得秘籍；未精通的职业切换后不可保留其技能
  const active = new Set();
  const passive = new Set();
  const reaction = new Set();
  for (const sid of hero?.learnedSkills?.active || []) active.add(sid);
  for (const sid of hero?.learnedSkills?.passive || []) passive.add(sid);
  for (const sid of hero?.learnedSkills?.reaction || []) reaction.add(sid);
  if (hero) {
    const jCur = JOBS[hero.jobId];
    if (jCur) {
      active.add(jCur.defaultSkill);
      passive.add(jCur.defaultPassive);
      reaction.add(jCur.defaultReaction);
    }
    for (const [jid, prog] of Object.entries(hero.jobMastery || {})) {
      const j = JOBS[jid];
      if (j && prog >= (j.masteryNeed || 1)) {
        active.add(j.defaultSkill);
        passive.add(j.defaultPassive);
        reaction.add(j.defaultReaction);
      }
    }
  }
  return {
    active: [...active],
    passive: [...passive],
    reaction: [...reaction],
  };
}

export function sanitizeHeroSkillsForTower(run, hero) {
  if (!hero || !JOBS[hero.jobId]) return hero;
  const job = JOBS[hero.jobId];
  const unlocked = getHeroUnlockedSkillsForTower(run, hero);
  const prevPassive = hero.passiveSkillId;
  if (!unlocked.active.includes(hero.activeSkillId)) {
    hero.activeSkillId = job.defaultSkill;
  }
  if (!unlocked.passive.includes(hero.passiveSkillId)) {
    hero.passiveSkillId = job.defaultPassive;
  }
  if (!unlocked.reaction.includes(hero.reactionSkillId)) {
    hero.reactionSkillId = job.defaultReaction;
  }
  if (hero.passiveSkillId !== prevPassive && run) {
    syncHeroMaxHp(run, hero);
  }
  return hero;
}

export function changeTowerHeroJob(run, heroTemplateId, newJobId) {
  if (!run) return { ok: false, error: '无有效爬塔存档' };
  const hero = run.roster.find((h) => h.templateId === heroTemplateId);
  const job = JOBS[newJobId];
  if (!hero || !job) return { ok: false, error: '无效的角色或职业' };
  if (hero.jobId === newJobId) return { ok: true, hero };

  const unlockSt = getHeroJobUnlockStatus(run, hero, newJobId);
  if (!unlockSt.unlocked) {
    return { ok: false, error: unlockSt.missingText || '尚未解锁该职业' };
  }

  hero.jobId = newJobId;
  hero.activeSkillId = job.defaultSkill;
  hero.passiveSkillId = job.defaultPassive;
  hero.reactionSkillId = job.defaultReaction;

  const compatibleEqs = (hero.equipmentIds || []).filter((eid) =>
    isEquipmentAllowedForJob(eid, newJobId)
  );
  const hasWeapon = compatibleEqs.some((eid) => EQUIPMENT[eid]?.slot === 'weapon');
  if (!hasWeapon) {
    const invCand = (run.inventory || []).find(
      (i) => EQUIPMENT[i.eqId]?.slot === 'weapon' && isEquipmentAllowedForJob(i.eqId, newJobId)
    );
    if (invCand) {
      compatibleEqs.push(invCand.eqId);
    } else {
      const starterId = getStarterWeaponForJob(newJobId);
      run.inventory.push({ uid: `inv_${++run.invSeq}`, eqId: starterId, upgradeLevel: 0 });
      compatibleEqs.push(starterId);
    }
  }
  hero.equipmentIds = compatibleEqs;
  sanitizeHeroSkillsForTower(run, hero);
  syncHeroMaxHp(run, hero);
  return { ok: true, hero };
}

export function grantHeroExpAndMastery(run, hero, expGain = 0, jpGain = 0) {
  hero.level = Math.max(1, Math.min(MAX_UNIT_LEVEL, hero.level || 1));
  hero.exp = hero.exp || 0;
  hero.jobMastery = hero.jobMastery || {};
  const result = { leveledUpTo: null, masteredJobName: null, masteredBonusText: '', newlyUnlockedJobNames: [] };

  if (expGain > 0 && hero.level < MAX_UNIT_LEVEL) {
    hero.exp += expGain;
    while (hero.exp >= EXP_PER_LEVEL && hero.level < MAX_UNIT_LEVEL) {
      hero.exp -= EXP_PER_LEVEL;
      hero.level += 1;
      const oldMax = hero.maxHp || 120;
      const upgMap = getUpgradeMapForRun(run);
      const { total } = computeUnitStats(hero.jobId, hero.equipmentIds, {}, {
        level: hero.level,
        jobMastery: hero.jobMastery,
        raceId: hero.raceId,
        passiveSkillId: hero.passiveSkillId,
        upgradeMap: upgMap,
      });
      hero.maxHp = total.hp;
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, total.hp - oldMax));
      result.leveledUpTo = hero.level;
    }
    if (hero.level >= MAX_UNIT_LEVEL) {
      hero.exp = 0;
    }
  }

  if (jpGain > 0 && hero.jobId && JOBS[hero.jobId]) {
    const job = JOBS[hero.jobId];
    const wasUnlocked = new Set(
      Object.keys(JOBS).filter((jid) => getHeroJobUnlockStatus(run, hero, jid).unlocked)
    );
    const prev = hero.jobMastery[hero.jobId] || 0;
    const need = job.masteryNeed || 1;
    hero.jobMastery[hero.jobId] = Math.min(need, prev + jpGain);
    if (prev < need && hero.jobMastery[hero.jobId] >= need) {
      result.masteredJobName = job.name;
      result.masteredBonusText = formatStatBonusText(job.masteryBonus || {});
      const oldMax = hero.maxHp || 120;
      const upgMap = getUpgradeMapForRun(run);
      const { total } = computeUnitStats(hero.jobId, hero.equipmentIds, {}, {
        level: hero.level,
        jobMastery: hero.jobMastery,
        raceId: hero.raceId,
        passiveSkillId: hero.passiveSkillId,
        upgradeMap: upgMap,
      });
      hero.maxHp = total.hp;
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, total.hp - oldMax));
      if (run?.unlockedSkills) {
        if (!run.unlockedSkills.active.includes(job.defaultSkill)) run.unlockedSkills.active.push(job.defaultSkill);
        if (!run.unlockedSkills.passive.includes(job.defaultPassive)) run.unlockedSkills.passive.push(job.defaultPassive);
        if (!run.unlockedSkills.reaction.includes(job.defaultReaction)) run.unlockedSkills.reaction.push(job.defaultReaction);
      }
      for (const jid of Object.keys(JOBS)) {
        if (!wasUnlocked.has(jid) && getHeroJobUnlockStatus(run, hero, jid).unlocked) {
          result.newlyUnlockedJobNames.push(JOBS[jid].name);
        }
      }
    }
  }

  return result;
}

function buildHeroInstance(rosterTemplate, slotIdx, legacyOverride = null, initialLevel = 1) {
  const jobId = legacyOverride?.jobId || getTowerStarterJobForHero(rosterTemplate);
  const job = JOBS[jobId];
  const level = Math.max(1, Math.min(MAX_UNIT_LEVEL, Math.floor(initialLevel || 1)));
  const eqIds = legacyOverride?.equipmentIds?.length
    ? [legacyOverride.equipmentIds[0]]
    : [getStarterWeaponForJob(jobId)];
  const activeSkillId = legacyOverride?.activeSkillId || job.defaultSkill;
  const passiveSkillId = legacyOverride?.passiveSkillId || job.defaultPassive;
  const reactionSkillId = legacyOverride?.reactionSkillId || job.defaultReaction;
  const jobMastery = legacyOverride ? { [jobId]: job.masteryNeed || 1 } : {};
  const { total } = computeUnitStats(jobId, eqIds, {}, {
    level,
    jobMastery,
    raceId: rosterTemplate.raceId,
    passiveSkillId,
  });

  const defaultCoords = [
    { x: 3, y: 2 },
    { x: 2, y: 1 },
    { x: 2, y: 3 },
    { x: 1, y: 2 },
    { x: 1, y: 0 },
    { x: 0, y: 4 },
  ];
  const pos = defaultCoords[slotIdx % defaultCoords.length];

  return {
    templateId: rosterTemplate.id,
    baseName: rosterTemplate.baseName,
    raceId: rosterTemplate.raceId,
    jobId,
    level,
    exp: 0,
    jobMastery,
    learnedSkills: { active: [], passive: [], reaction: [] },
    hp: total.hp,
    maxHp: total.hp,
    injured: false,
    deployed: true,
    x: pos.x,
    y: pos.y,
    facing: FACING.E,
    equipmentIds: eqIds,
    activeSkillId,
    passiveSkillId,
    reactionSkillId,
    disabledCardSources: [],
    isLegacy: Boolean(legacyOverride),
  };
}

export function createTowerRun({
  mode = 'standard',
  commanderSkillId = DEFAULT_COMMANDER_SKILL_ID,
  starterHeroIds = ['p_warrior', 'p_mage'],
  legacyHeroes = [],
  seed = Date.now(),
} = {}) {
  const rng = createRng(seed);
  const pickedIds = Array.from(new Set((starterHeroIds || []).slice(0, 2)));
  if (pickedIds.length === 0) pickedIds.push('p_warrior');

  const isLoneWolf = pickedIds.length === 1;
  const roster = [];
  const inventory = [];
  const unlockedJobs = new Set(['paladin', 'fighter', 'black_mage', 'white_mage', 'sniper', 'scout']);
  const unlockedActive = new Set();
  const unlockedPassive = new Set();
  const unlockedReaction = new Set();
  let invSeq = 1;

  pickedIds.forEach((hid, idx) => {
    const tmpl = PLAYER_ROSTER.find((r) => r.id === hid) || PLAYER_ROSTER[0];
    const leg = legacyHeroes.find((l) => l.templateId === tmpl.id) || null;
    const hero = buildHeroInstance(tmpl, idx, leg);
    roster.push(hero);
    unlockedJobs.add(hero.jobId);
    unlockedActive.add(hero.activeSkillId);
    unlockedPassive.add(hero.passiveSkillId);
    unlockedReaction.add(hero.reactionSkillId);
    for (const eid of hero.equipmentIds) {
      inventory.push({ uid: `inv_${invSeq++}`, eqId: eid, upgradeLevel: 0 });
    }
  });

  const relics = [];
  if (isLoneWolf) {
    const startRelic = pickRandom(Object.keys(TOWER_RELICS), rng);
    if (startRelic) relics.push(startRelic);
  }

  return {
    runId: `run_${seed}`,
    version: 1,
    mode: mode === 'ironman' ? 'ironman' : 'standard',
    commanderSkillId,
    seed: seed >>> 0,
    floor: 0,
    currentNodeId: null,
    gold: isLoneWolf ? 120 : 60,
    deployCap: 2,
    status: 'ACTIVE', // ACTIVE | VICTORY | DEFEAT
    pendingScreen: 'MAP', // MAP | BATTLE_PREP | LOOT | CAMPFIRE | SHOP | EVENT | VICTORY | GAME_OVER
    pendingBlessings: [], // e.g. { ruleId, label }
    pendingTrialBonus: false,
    pendingLoot: null,
    pendingShop: null,
    pendingEvent: null,
    invSeq,
    roster,
    inventory,
    relics,
    unlockedJobs: [...unlockedJobs],
    unlockedSkills: {
      active: [...unlockedActive],
      passive: [...unlockedPassive],
      reaction: [...unlockedReaction],
    },
    mapNodes: generateTowerMap(seed),
    history: ['🏰 踏入高塔远征！'],
  };
}

export function getReachableNodes(run) {
  if (!run || run.status !== 'ACTIVE') return [];
  if (!run.currentNodeId) {
    return run.mapNodes.filter((n) => n.floor === 1);
  }
  const cur = run.mapNodes.find((n) => n.id === run.currentNodeId);
  if (!cur) return [];
  return run.mapNodes.filter((n) => cur.nextIds.includes(n.id));
}

export function getUpgradeMapForRun(run) {
  const map = {};
  for (const item of run.inventory || []) {
    if ((item.upgradeLevel || 0) > (map[item.eqId] || 0)) {
      map[item.eqId] = item.upgradeLevel;
    }
  }
  return map;
}

export function getDeployedHeroes(run) {
  const candidates = run.roster.filter((h) => h.deployed !== false);
  const picked = candidates.slice(0, run.deployCap);
  if (picked.length < run.deployCap) {
    for (const h of run.roster) {
      if (picked.length >= run.deployCap) break;
      if (!picked.includes(h)) picked.push(h);
    }
  }
  return picked;
}

export function syncHeroMaxHp(run, hero) {
  const upgMap = getUpgradeMapForRun(run);
  const { total } = computeUnitStats(hero.jobId, hero.equipmentIds, {}, {
    level: hero.level || 1,
    jobMastery: hero.jobMastery || {},
    raceId: hero.raceId,
    passiveSkillId: hero.passiveSkillId,
    upgradeMap: upgMap,
  });
  const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
  hero.maxHp = total.hp;
  hero.hp = Math.min(hero.maxHp, Math.max(1, Math.round(hero.maxHp * ratio)));
}

function buildStageFromNode(run, node) {
  const rng = createRng(node.seed);
  let tmpl = null;
  if (node.type === TOWER_NODE_TYPES.BOSS) {
    tmpl = TOWER_ENCOUNTERS.boss12;
  } else if (node.type === TOWER_NODE_TYPES.ELITE) {
    tmpl = node.floor <= 5 ? TOWER_ENCOUNTERS.elite5 : TOWER_ENCOUNTERS.elite9;
  } else if (node.floor <= 2) {
    tmpl = pickRandom(TOWER_ENCOUNTERS.tier1, rng);
  } else if (node.floor <= 4) {
    tmpl = pickRandom(TOWER_ENCOUNTERS.tier2, rng);
  } else if (node.floor <= 8) {
    tmpl = pickRandom(TOWER_ENCOUNTERS.tier3, rng);
  } else {
    tmpl = pickRandom(TOWER_ENCOUNTERS.tier4, rng);
  }

  const defaultRules = [...(tmpl.rules || [])];
  for (const b of run.pendingBlessings || []) {
    if (b.ruleId && !defaultRules.includes(b.ruleId)) defaultRules.push(b.ruleId);
  }

  return {
    id: `tower_f${node.floor}_${node.id}`,
    name: `第 ${node.floor} 层 · ${tmpl.name}`,
    subtitle: `远征战斗（我方出战上限 ${run.deployCap} 人）`,
    hint: node.type === TOWER_NODE_TYPES.BOSS ? '关底古龙 Boss 战！免疫击退与眩晕，善用统帅技能与弃牌融费破局！' : '注意继承剩余生命与阵亡代价，善用掩护、风筝与统帅技能！',
    cols: 11,
    rows: 5,
    maxDeploy: run.deployCap,
    deployCols: [0, 1, 2, 3],
    defaultRules,
    initialHand: [],
    fixedDeckOrder: [],
    enemyInitialHand: node.type === TOWER_NODE_TYPES.BOSS ? ['dragon_breath'] : ['shield_guard'],
    terrain: { ...(tmpl.terrain || {}) },
    playerUnits: getDeployedHeroes(run).map((h) => {
      sanitizeHeroSkillsForTower(run, h);
      return {
        templateId: h.templateId,
        level: h.level || 1,
        jobMastery: { ...(h.jobMastery || {}) },
        x: h.x,
        y: h.y,
        facing: h.facing,
        jobId: h.jobId,
        equipmentIds: [...h.equipmentIds],
        activeSkillId: h.activeSkillId,
        passiveSkillId: h.passiveSkillId,
        reactionSkillId: h.reactionSkillId,
        disabledCardSources: [...(h.disabledCardSources || [])],
      };
    }),
    enemyUnits: tmpl.enemyUnits.map((e) => ({
      ...e,
      level: e.level || Math.min(MAX_UNIT_LEVEL, node.floor),
    })),
  };
}

export function buildTowerBattleState(run, node) {
  const stage = buildStageFromNode(run, node);
  const upgMap = getUpgradeMapForRun(run);
  const unitHpOverrides = {};
  for (const h of run.roster) {
    unitHpOverrides[h.templateId] = h.hp;
  }
  return createBattleState(
    stage,
    {
      playerUnits: stage.playerUnits,
      commanderSkillId: run.commanderSkillId,
      relics: run.relics,
      upgradeMap: upgMap,
      unitHpOverrides,
    },
    stage.defaultRules,
    node.seed
  );
}

function getMerchantDiscount(run) {
  return run.relics.includes('merchant_seal') ? 0.75 : 1.0;
}

function generateShopOffers(run, seed) {
  const rng = createRng(seed + run.floor * 97);
  const disc = getMerchantDiscount(run);
  const priceOf = (base) => Math.max(15, Math.round(base * disc));

  const ownedEqIds = new Set(run.inventory.map((i) => i.eqId));
  const droppable = getDroppableEquipmentPool();
  const eqPool = droppable.filter((e) => !ownedEqIds.has(e.id));
  const fallbackPool = eqPool.length >= 3 ? eqPool : droppable;

  const items = [];
  const usedEq = new Set();
  for (let i = 0; i < 3; i++) {
    const cand = pickRandom(fallbackPool.filter((e) => !usedEq.has(e.id)), rng);
    if (!cand) break;
    usedEq.add(cand.id);
    const baseCost = cand.slot === 'weapon' ? 75 : cand.slot === 'boots' ? 60 : 65;
    items.push({
      kind: 'EQUIPMENT',
      id: `shop_eq_${i}`,
      eqId: cand.id,
      name: cand.name,
      desc: cand.description,
      price: priceOf(baseCost),
      bought: false,
    });
  }

  const benchHeroes = PLAYER_ROSTER.filter((r) => !run.roster.some((h) => h.templateId === r.id));
  if (benchHeroes.length > 0) {
    const rh = pickRandom(benchHeroes, rng);
    items.push({
      kind: 'HERO',
      id: 'shop_hero',
      heroId: rh.id,
      name: `招募：${rh.baseName}（${JOBS[rh.jobId]?.shortTitle}）`,
      desc: `${JOBS[rh.jobId]?.desc || ''}`,
      price: priceOf(95),
      bought: false,
    });
  }

  const unownedRelics = Object.values(TOWER_RELICS).filter((r) => !run.relics.includes(r.id));
  if (unownedRelics.length > 0) {
    const rel = pickRandom(unownedRelics, rng);
    items.push({
      kind: 'RELIC',
      id: 'shop_relic',
      relicId: rel.id,
      name: `${rel.icon} 遗物：${rel.name}`,
      desc: rel.desc,
      price: priceOf(130),
      bought: false,
    });
  }

  return {
    offers: items,
    forgePrice: priceOf(55),
    prunePrice: priceOf(45),
    forgedCount: 0,
    prunedCount: 0,
  };
}

export function enterNode(run, nodeId) {
  const reachable = getReachableNodes(run);
  const node = reachable.find((n) => n.id === nodeId);
  if (!node) {
    return { ok: false, error: '该节点当前不可到达' };
  }

  run.currentNodeId = node.id;
  run.floor = node.floor;

  if (
    node.type === TOWER_NODE_TYPES.ENCOUNTER ||
    node.type === TOWER_NODE_TYPES.ELITE ||
    node.type === TOWER_NODE_TYPES.BOSS
  ) {
    run.pendingScreen = 'BATTLE_PREP';
    return { ok: true, node, stage: buildStageFromNode(run, node) };
  }

  if (node.type === TOWER_NODE_TYPES.CAMPFIRE) {
    run.pendingScreen = 'CAMPFIRE';
    return { ok: true, node };
  }

  if (node.type === TOWER_NODE_TYPES.SHOP) {
    run.pendingShop = generateShopOffers(run, node.seed);
    run.pendingScreen = 'SHOP';
    return { ok: true, node };
  }

  if (node.type === TOWER_NODE_TYPES.EVENT) {
    const rng = createRng(node.seed);
    const ev = pickRandom(TOWER_EVENTS, rng);
    run.pendingEvent = { ...ev, resolved: false, resolution: null };
    run.pendingScreen = 'EVENT';
    return { ok: true, node };
  }

  return { ok: false, error: '未知节点类型' };
}

function generateMixedLootOptions(run, node, count = 3) {
  const rng = createRng(node.seed + run.gold + 31);
  const options = [];

  // 1. 装备候选
  const droppable = getDroppableEquipmentPool();
  const unownedEq = droppable.filter((e) => !run.inventory.some((i) => i.eqId === e.id));
  const eqPick = pickRandom(unownedEq.length > 0 ? unownedEq : droppable, rng);
  if (eqPick) {
    const alreadyHas = run.inventory.some((i) => i.eqId === eqPick.id);
    options.push({
      kind: 'EQUIPMENT',
      eqId: eqPick.id,
      title: alreadyHas ? `🔨 强化获得：${eqPick.name} +1` : `🗡️ 器物：${eqPick.name}`,
      desc: eqPick.description,
    });
  }

  // 2. 技能书 / 转职卷轴候选
  const unlearnedActives = Object.values(SKILLS).filter((s) => !s.monsterOnly && !run.unlockedSkills.active.includes(s.id));
  const unlearnedPassives = Object.values(PASSIVE_SKILLS).filter((s) => !s.monsterOnly && !run.unlockedSkills.passive.includes(s.id));
  const unlearnedReactions = Object.values(REACTION_SKILLS).filter((s) => !s.monsterOnly && !run.unlockedSkills.reaction.includes(s.id));
  const lockedJobs = Object.values(JOBS).filter(
    (j) => !run.unlockedJobs.includes(j.id) && (!j.raceOnly || run.roster.some((h) => h.raceId === j.raceOnly))
  );

  const skillChoices = [];
  if (unlearnedActives.length > 0) skillChoices.push({ slot: 'active', obj: pickRandom(unlearnedActives, rng) });
  if (unlearnedPassives.length > 0) skillChoices.push({ slot: 'passive', obj: pickRandom(unlearnedPassives, rng) });
  if (unlearnedReactions.length > 0) skillChoices.push({ slot: 'reaction', obj: pickRandom(unlearnedReactions, rng) });

  if (lockedJobs.length > 0 && rng() < 0.4) {
    const j = pickRandom(lockedJobs, rng);
    options.push({
      kind: 'JOB_UNLOCK',
      jobId: j.id,
      title: `📖 职阶秘典：解锁【${j.name}】`,
      desc: `${j.desc}（含默认三槽技能）`,
    });
  } else if (skillChoices.length > 0) {
    const skPick = pickRandom(skillChoices, rng);
    const slotLabel = skPick.slot === 'active' ? '主动技' : skPick.slot === 'passive' ? '被动技' : '受击反应';
    options.push({
      kind: 'SKILL_TOME',
      skillSlot: skPick.slot,
      skillId: skPick.obj.id,
      title: `📜 ${slotLabel}秘籍：${skPick.obj.name}`,
      desc: skPick.obj.description || skPick.obj.desc || '',
    });
  }

  // 3. 英雄招募候选
  const bench = PLAYER_ROSTER.filter((r) => !run.roster.some((h) => h.templateId === r.id));
  if (bench.length > 0) {
    const recruit = pickRandom(bench, rng);
    const rJob = JOBS[recruit.jobId];
    options.push({
      kind: 'HERO_RECRUIT',
      heroId: recruit.id,
      title: `🛡️ 招募英灵：${recruit.baseName}（${rJob?.shortTitle}）`,
      desc: `${rJob?.desc || ''}，自带初始武器入队。`,
    });
  }

  // 补齐数量（命运双骰 4 选 1 等情况）
  while (options.length < count) {
    const extraEq = pickRandom(droppable, rng);
    if (extraEq && !options.some((o) => o.kind === 'EQUIPMENT' && o.eqId === extraEq.id)) {
      options.push({
        kind: 'EQUIPMENT',
        eqId: extraEq.id,
        title: `🗡️ 器物：${extraEq.name}`,
        desc: extraEq.description,
      });
    } else {
      options.push({
        kind: 'GOLD_BONUS',
        amount: 45,
        title: '🪙 军费补给箱（+45 金币）',
        desc: '直接获得 45 枚金币用于行商与锻造。',
      });
    }
  }

  return options.slice(0, count);
}

export function resolveTowerBattleVictory(run, node, battleState) {
  const rng = createRng(node.seed + battleState.turnCount);
  const deadHeroes = [];
  const nextRoster = [];

  const expBase =
    node.type === TOWER_NODE_TYPES.BOSS
      ? 150
      : node.type === TOWER_NODE_TYPES.ELITE
      ? 135
      : 85;
  const jpBase = node.type === TOWER_NODE_TYPES.ELITE || node.type === TOWER_NODE_TYPES.BOSS ? 2 : 1;
  const progressionLogs = [];

  for (const hero of run.roster) {
    const bUnit = battleState.units.find((u) => u.templateId === hero.templateId && u.team === 'player');
    if (!bUnit) {
      const benchRes = grantHeroExpAndMastery(run, hero, Math.round(expBase * 0.5), 0);
      if (benchRes.leveledUpTo) {
        progressionLogs.push(`⬆️ ${hero.baseName} 升至 Lv.${benchRes.leveledUpTo}！`);
      }
      nextRoster.push(hero);
      continue;
    }
    if (bUnit.alive) {
      if (run.mode === 'standard') {
        const lost = Math.max(0, hero.maxHp - bUnit.hp);
        hero.hp = Math.min(hero.maxHp, bUnit.hp + Math.round(lost * 0.4));
        hero.injured = false;
      } else {
        // 铁人硬核：0% 自动回血
        hero.hp = Math.max(1, Math.min(hero.maxHp, bUnit.hp));
        hero.injured = false;
      }
      const progRes = grantHeroExpAndMastery(run, hero, expBase, jpBase);
      if (progRes.leveledUpTo) {
        progressionLogs.push(`⬆️ ${hero.baseName} 升至 Lv.${progRes.leveledUpTo}（全基础属性小幅提升）`);
      }
      if (progRes.masteredJobName) {
        progressionLogs.push(`⭐ ${hero.baseName} 精通了【${progRes.masteredJobName}】${progRes.masteredBonusText ? `（永久基础属性：${progRes.masteredBonusText}）` : ''}！`);
      }
      if (progRes.newlyUnlockedJobNames.length > 0) {
        progressionLogs.push(`🔓 ${hero.baseName} 解锁转职：${progRes.newlyUnlockedJobNames.join('、')}！`);
      }
      nextRoster.push(hero);
    } else {
      if (run.mode === 'standard') {
        hero.hp = Math.max(1, Math.round(hero.maxHp * 0.3));
        hero.injured = true;
        const progRes = grantHeroExpAndMastery(run, hero, Math.round(expBase * 0.5), 1);
        if (progRes.leveledUpTo) {
          progressionLogs.push(`⬆️ ${hero.baseName} 升至 Lv.${progRes.leveledUpTo}`);
        }
        if (progRes.masteredJobName) {
          progressionLogs.push(`⭐ ${hero.baseName} 精通了【${progRes.masteredJobName}】${progRes.masteredBonusText ? `（永久基础属性：${progRes.masteredBonusText}）` : ''}`);
        }
        if (progRes.newlyUnlockedJobNames.length > 0) {
          progressionLogs.push(`🔓 ${hero.baseName} 解锁转职：${progRes.newlyUnlockedJobNames.join('、')}`);
        }
        nextRoster.push(hero);
      } else {
        // 铁人硬核：永久死亡，装备自动保留在 run.inventory
        deadHeroes.push(hero);
      }
    }
  }

  for (const logMsg of progressionLogs) {
    run.history.push(logMsg);
  }

  run.roster = nextRoster;
  node.cleared = true;
  run.pendingBlessings = [];

  if (run.roster.length === 0) {
    run.status = 'DEFEAT';
    run.pendingScreen = 'GAME_OVER';
    run.history.push(`💀 第 ${node.floor} 层全军阵亡，铁人远征终止。`);
    return { deadHeroes, goldGained: 0, grantedRelic: null };
  }

  // 金币与人口扩编
  let goldGained =
    node.type === TOWER_NODE_TYPES.BOSS
      ? 150
      : node.type === TOWER_NODE_TYPES.ELITE
      ? 80 + Math.floor(rng() * 16)
      : 38 + Math.floor(rng() * 13);
  if (run.relics.includes('tactical_dice')) goldGained += 15;
  if (run.pendingTrialBonus) goldGained += 50;
  run.gold += goldGained;

  const nextCap = getDeployCapForFloor(node.floor + 1);
  if (nextCap > run.deployCap) {
    run.deployCap = nextCap;
    run.history.push(`🚩 编制扩编：出战人口上限提升至 ${run.deployCap} 人！`);
  }

  let grantedRelic = null;
  if (node.type === TOWER_NODE_TYPES.ELITE || run.pendingTrialBonus) {
    run.pendingTrialBonus = false;
    const unowned = Object.keys(TOWER_RELICS).filter((rid) => !run.relics.includes(rid));
    const rPick = pickRandom(unowned, rng);
    if (rPick) {
      run.relics.push(rPick);
      grantedRelic = TOWER_RELICS[rPick];
      run.history.push(`${grantedRelic.icon} 获得统帅遗物【${grantedRelic.name}】！`);
    }
  }

  if (node.type === TOWER_NODE_TYPES.BOSS) {
    run.status = 'VICTORY';
    run.pendingScreen = 'VICTORY';
    run.history.push(`🏆 击败第 12 层赤焰古龙 Boss，高塔远征胜利通关！`);
    return { deadHeroes, goldGained, grantedRelic };
  }

  // 战后必掉 1 件非初始器物（优先未持有且当前队伍可穿戴的武器/防具/靴子/饰品）
  const droppable = getDroppableEquipmentPool();
  const unownedFit = droppable.filter(
    (e) =>
      !run.inventory.some((i) => i.eqId === e.id) &&
      run.roster.some((h) => isEquipmentAllowedForJob(e.id, h.jobId))
  );
  const fitPool = droppable.filter((e) => run.roster.some((h) => isEquipmentAllowedForJob(e.id, h.jobId)));
  const droppedEq = pickRandom(
    unownedFit.length > 0 ? unownedFit : fitPool.length > 0 ? fitPool : droppable,
    rng
  );
  let droppedEquipment = null;
  if (droppedEq) {
    const invItem = addEquipmentToRun(run, droppedEq.id);
    droppedEquipment = {
      eqId: droppedEq.id,
      name: droppedEq.name,
      slot: droppedEq.slot,
      description: droppedEq.description,
      upgradeLevel: invItem.upgradeLevel || 0,
    };
    run.history.push(
      `🎁 战场缴获：${droppedEq.name}${droppedEquipment.upgradeLevel > 0 ? `（锻造自动升至 +${droppedEquipment.upgradeLevel}）` : ''}！`
    );
  }

  const lootCount = run.relics.includes('tactical_dice') ? 4 : 3;
  run.pendingLoot = {
    goldGained,
    grantedRelic,
    droppedEquipment,
    progressionLogs,
    deadHeroes: deadHeroes.map((d) => d.baseName),
    options: generateMixedLootOptions(run, node, lootCount),
  };
  run.pendingScreen = 'LOOT';
  return { deadHeroes, goldGained, grantedRelic, droppedEquipment };
}

export function resolveTowerBattleDefeat(run, node) {
  run.status = 'DEFEAT';
  run.pendingScreen = 'GAME_OVER';
  run.history.push(`💔 在第 ${node?.floor || run.floor} 层战败……`);
}

function addEquipmentToRun(run, eqId) {
  const existing = run.inventory.find((i) => i.eqId === eqId);
  if (existing && (existing.upgradeLevel || 0) < 2) {
    existing.upgradeLevel = (existing.upgradeLevel || 0) + 1;
    for (const h of run.roster) syncHeroMaxHp(run, h);
    return existing;
  }
  const inst = { uid: `inv_${++run.invSeq}`, eqId, upgradeLevel: 0 };
  run.inventory.push(inst);
  return inst;
}

function recruitHeroToRun(run, heroId) {
  if (run.roster.some((h) => h.templateId === heroId)) return null;
  const tmpl = PLAYER_ROSTER.find((r) => r.id === heroId);
  if (!tmpl) return null;
  const initLv = Math.max(1, Math.min(MAX_UNIT_LEVEL, Math.ceil((run.floor || 1) / 2)));
  const hero = buildHeroInstance(tmpl, run.roster.length, null, initLv);
  hero.deployed = run.roster.length < run.deployCap;
  run.roster.push(hero);
  run.unlockedJobs = Array.from(new Set([...run.unlockedJobs, hero.jobId]));
  run.unlockedSkills.active = Array.from(new Set([...run.unlockedSkills.active, hero.activeSkillId]));
  run.unlockedSkills.passive = Array.from(new Set([...run.unlockedSkills.passive, hero.passiveSkillId]));
  run.unlockedSkills.reaction = Array.from(new Set([...run.unlockedSkills.reaction, hero.reactionSkillId]));
  for (const eid of hero.equipmentIds) {
    run.inventory.push({ uid: `inv_${++run.invSeq}`, eqId: eid, upgradeLevel: 0 });
  }
  return hero;
}

export function claimLootOption(run, optionIndex) {
  const loot = run.pendingLoot;
  if (!loot || !loot.options[optionIndex]) return { ok: false, error: '无效战利品' };
  const opt = loot.options[optionIndex];

  if (opt.kind === 'EQUIPMENT') {
    addEquipmentToRun(run, opt.eqId);
  } else if (opt.kind === 'SKILL_TOME') {
    const arr = run.unlockedSkills[opt.skillSlot];
    if (arr && !arr.includes(opt.skillId)) arr.push(opt.skillId);
    const learner = grantSkillToBestHero(run, opt.skillSlot, opt.skillId);
    if (learner) run.history.push(`📜 ${learner.baseName} 习得技能【${opt.title}】`);
  } else if (opt.kind === 'JOB_UNLOCK') {
    if (!run.unlockedJobs.includes(opt.jobId)) run.unlockedJobs.push(opt.jobId);
    const j = JOBS[opt.jobId];
    if (j) {
      if (!run.unlockedSkills.active.includes(j.defaultSkill)) run.unlockedSkills.active.push(j.defaultSkill);
      if (!run.unlockedSkills.passive.includes(j.defaultPassive)) run.unlockedSkills.passive.push(j.defaultPassive);
      if (!run.unlockedSkills.reaction.includes(j.defaultReaction)) run.unlockedSkills.reaction.push(j.defaultReaction);
    }
  } else if (opt.kind === 'HERO_RECRUIT') {
    recruitHeroToRun(run, opt.heroId);
  } else if (opt.kind === 'GOLD_BONUS') {
    run.gold += opt.amount || 45;
  }

  run.history.push(`🎁 领取战利品：${opt.title}`);
  run.pendingLoot = null;
  run.pendingScreen = 'MAP';
  return { ok: true, claimed: opt };
}

export function skipLoot(run) {
  run.gold += 15;
  run.pendingLoot = null;
  run.pendingScreen = 'MAP';
  return { ok: true, goldBonus: 15 };
}

function grantSkillToBestHero(run, slot, skillId) {
  const heroes = [...run.roster].sort((a, b) => (b.deployed !== false ? 1 : 0) - (a.deployed !== false ? 1 : 0));
  if (heroes.length === 0) return null;
  let target = null;
  if (slot === 'active') {
    const jid = SKILLS[skillId]?.jobId;
    target = heroes.find((h) => h.jobId === jid) || heroes.find((h) => (h.jobMastery?.[jid] || 0) > 0);
  } else {
    const owner = Object.values(JOBS).find((j) => (slot === 'passive' ? j.defaultPassive : j.defaultReaction) === skillId);
    if (owner) target = heroes.find((h) => h.jobId === owner.id);
  }
  target = target || heroes[0];
  target.learnedSkills = target.learnedSkills || { active: [], passive: [], reaction: [] };
  target.learnedSkills[slot] = target.learnedSkills[slot] || [];
  if (!target.learnedSkills[slot].includes(skillId)) target.learnedSkills[slot].push(skillId);
  return target;
}

function countInventoryByEq(run) {
  const map = {};
  for (const inv of run.inventory || []) map[inv.eqId] = (map[inv.eqId] || 0) + 1;
  return map;
}

export function getInventorySummaryForSlot(run, slot, currentHeroTemplateId) {
  const groups = new Map();
  for (const inv of run.inventory || []) {
    const eq = EQUIPMENT[inv.eqId];
    if (!eq || eq.slot !== slot) continue;
    const g = groups.get(inv.eqId) || { eqId: inv.eqId, eq, totalCount: 0, maxUpgrade: 0 };
    g.totalCount += 1;
    g.maxUpgrade = Math.max(g.maxUpgrade, inv.upgradeLevel || 0);
    groups.set(inv.eqId, g);
  }
  return [...groups.values()].map((g) => {
    const wearers = run.roster.filter((h) => (h.equipmentIds || []).includes(g.eqId));
    return {
      ...g,
      equippedByIds: wearers.map((h) => h.templateId),
      equippedByNames: wearers.map((h) => h.baseName),
      equippedByCurrent: wearers.some((h) => h.templateId === currentHeroTemplateId),
      equippedByOthers: wearers.filter((h) => h.templateId !== currentHeroTemplateId).map((h) => h.baseName),
      freeCount: Math.max(0, g.totalCount - wearers.length),
    };
  });
}

export function equipTowerItemForHero(run, heroTemplateId, slot, eqId) {
  const hero = run.roster.find((h) => h.templateId === heroTemplateId);
  if (!hero) return { ok: false, error: '无效角色' };
  if (!eqId) {
    hero.equipmentIds = (hero.equipmentIds || []).filter((id) => EQUIPMENT[id]?.slot !== slot);
    syncHeroMaxHp(run, hero);
    return { ok: true };
  }
  const eq = EQUIPMENT[eqId];
  if (!eq || !run.inventory.some((i) => i.eqId === eqId)) return { ok: false, error: '行囊中未持有该装备' };
  if (!isEquipmentAllowedForJob(eqId, hero.jobId)) return { ok: false, error: '当前职业无法穿戴' };

  const totalCount = countInventoryByEq(run)[eqId] || 0;
  const others = run.roster.filter((h) => h.templateId !== hero.templateId && (h.equipmentIds || []).includes(eqId));
  if (others.length >= totalCount && others.length > 0) {
    const victim = others[others.length - 1];
    victim.equipmentIds = victim.equipmentIds.filter((id) => id !== eqId);
    if (eq.slot === 'weapon' && !victim.equipmentIds.some((id) => EQUIPMENT[id]?.slot === 'weapon')) {
      const starter = getStarterWeaponForJob(victim.jobId);
      if (!run.inventory.some((i) => i.eqId === starter)) {
        run.inventory.push({ uid: `inv_${++run.invSeq}`, eqId: starter, upgradeLevel: 0 });
      }
      victim.equipmentIds.push(starter);
    }
    syncHeroMaxHp(run, victim);
  }
  hero.equipmentIds = (hero.equipmentIds || []).filter((id) => EQUIPMENT[id]?.slot !== slot);
  hero.equipmentIds.push(eqId);
  syncHeroMaxHp(run, hero);
  return { ok: true };
}

function pickGearForHero(hero, remaining) {
  const avail = Object.keys(remaining).filter((id) => remaining[id] > 0);
  return autoEquipFromPool(hero.jobId, avail);
}

function ensureWeapon(run, hero, picked) {
  if (picked.some((id) => EQUIPMENT[id]?.slot === 'weapon')) return picked;
  const starter = getStarterWeaponForJob(hero.jobId);
  if (!run.inventory.some((i) => i.eqId === starter)) {
    run.inventory.push({ uid: `inv_${++run.invSeq}`, eqId: starter, upgradeLevel: 0 });
  }
  return [...picked, starter];
}

export function autoEquipTowerHero(run, heroTemplateId) {
  const hero = run.roster.find((h) => h.templateId === heroTemplateId);
  if (!hero) return { ok: false };
  const remaining = countInventoryByEq(run);
  for (const other of run.roster) {
    if (other === hero) continue;
    for (const id of other.equipmentIds || []) if (remaining[id]) remaining[id] -= 1;
  }
  hero.equipmentIds = ensureWeapon(run, hero, pickGearForHero(hero, remaining));
  syncHeroMaxHp(run, hero);
  return { ok: true };
}

export function autoEquipTowerTeam(run) {
  const remaining = countInventoryByEq(run);
  const ordered = [...run.roster].sort((a, b) => (b.deployed !== false ? 1 : 0) - (a.deployed !== false ? 1 : 0));
  for (const hero of ordered) {
    const picked = ensureWeapon(run, hero, pickGearForHero(hero, remaining));
    for (const id of picked) if (remaining[id]) remaining[id] -= 1;
    hero.equipmentIds = picked;
    syncHeroMaxHp(run, hero);
  }
  return { ok: true };
}

export function quickEquipDroppedItem(run, heroTemplateId, eqId) {
  const hero = run.roster.find((h) => h.templateId === heroTemplateId);
  const eq = EQUIPMENT[eqId];
  if (!hero || !eq) return { ok: false, error: '无效的角色或装备' };
  if (!run.inventory.some((i) => i.eqId === eqId)) return { ok: false, error: '行囊中未持有该装备' };
  if (!isEquipmentAllowedForJob(eqId, hero.jobId)) return { ok: false, error: '当前职业无法穿戴此装备' };

  hero.equipmentIds = (hero.equipmentIds || []).filter((id) => EQUIPMENT[id]?.slot !== eq.slot);
  hero.equipmentIds.push(eqId);
  syncHeroMaxHp(run, hero);
  run.history.push(`🛡️ ${hero.baseName} 立即换上了【${eq.name}】！`);
  return { ok: true, hero, eq };
}

export function applyCampfireChoice(run, choice, payload = {}) {
  const curNode = run.mapNodes.find((n) => n.id === run.currentNodeId);
  if (curNode) curNode.cleared = true;

  const details = [];
  let title = '🏕️ 营火行动完成';
  let summary = '';

  if (choice === 'REST') {
    title = '🛏️ 深度休整结果';
    for (const h of run.roster) {
      const prevHp = h.hp;
      const wasInjured = h.injured;
      h.injured = false;
      h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.5));
      details.push(`💚 ${h.baseName}：HP ${prevHp} → ${h.hp}/${h.maxHp}（+${h.hp - prevHp}）${wasInjured ? '，并治愈「重伤」状态' : ''}`);
    }
    summary = '全队恢复了 50% 最大生命，并彻底治愈了重伤状态。';
    run.history.push('🏕️ 营火休整：全队恢复 50% MaxHP 并治愈重伤。');
  } else if (choice === 'FORGE') {
    title = '🔨 营火锻造结果';
    const targetEq = run.inventory.find((i) => i.eqId === payload.eqId && (i.upgradeLevel || 0) < 2) ||
      run.inventory.find((i) => (i.upgradeLevel || 0) < 2);
    if (targetEq) {
      const prevLv = targetEq.upgradeLevel || 0;
      targetEq.upgradeLevel = prevLv + 1;
      for (const h of run.roster) syncHeroMaxHp(run, h);
      const eqName = EQUIPMENT[targetEq.eqId]?.name || targetEq.eqId;
      summary = `【${eqName}】强化等级提升至 +${targetEq.upgradeLevel}！`;
      details.push(`⚔️ 强化装备：${eqName}（+${prevLv} → +${targetEq.upgradeLevel}）`);
      details.push('📈 锻造收益：所有正属性加成 +35%，武器绑定卡牌在卡池中的份数 +1 张！');
      run.history.push(`🔨 营火锻造：${eqName} 强化至 +${targetEq.upgradeLevel}！`);
    } else {
      summary = '行囊内暂无可继续强化的装备。';
      details.push('ℹ️ 所有装备均已达到 +2 满级上限。');
    }
  } else if (choice === 'STUDY') {
    title = '📖 潜修传艺结果';
    for (const h of run.roster) {
      const pRes = grantHeroExpAndMastery(run, h, 60, 1);
      const jObj = JOBS[h.jobId];
      const mProg = h.jobMastery?.[h.jobId] || 0;
      const mNeed = jObj?.masteryNeed || 1;
      details.push(`📘 ${h.baseName}：+60 EXP（当前 Lv.${h.level}），【${jObj?.shortTitle || h.jobId}】精通度 ${mProg}/${mNeed}`);
      if (pRes.leveledUpTo) {
        details.push(`⬆️ ${h.baseName} 升至 Lv.${pRes.leveledUpTo}（全基础属性提升）`);
        run.history.push(`⬆️ 营火研习：${h.baseName} 升至 Lv.${pRes.leveledUpTo}！`);
      }
      if (pRes.masteredJobName) {
        details.push(`⭐ ${h.baseName} 精通了【${pRes.masteredJobName}】${pRes.masteredBonusText ? `（永久基础属性：${pRes.masteredBonusText}）` : ''}！`);
        run.history.push(`⭐ 营火研习：${h.baseName} 精通【${pRes.masteredJobName}】${pRes.masteredBonusText ? `（永久基础属性：${pRes.masteredBonusText}）` : ''}！`);
      }
      if (pRes.newlyUnlockedJobNames.length > 0) {
        details.push(`🔓 ${h.baseName} 解锁高阶转职：【${pRes.newlyUnlockedJobNames.join('、')}】！`);
        run.history.push(`🔓 营火研习：${h.baseName} 解锁转职【${pRes.newlyUnlockedJobNames.join('、')}】！`);
      }
    }
    const lockedJobs = Object.values(JOBS).filter(
    (j) => !run.unlockedJobs.includes(j.id) && (!j.raceOnly || run.roster.some((h) => h.raceId === j.raceOnly))
  );
    if (lockedJobs.length > 0 && payload.jobId && JOBS[payload.jobId]) {
      const pick = JOBS[payload.jobId];
      if (!run.unlockedJobs.includes(pick.id)) run.unlockedJobs.push(pick.id);
      if (!run.unlockedSkills.active.includes(pick.defaultSkill)) run.unlockedSkills.active.push(pick.defaultSkill);
      if (!run.unlockedSkills.passive.includes(pick.defaultPassive)) run.unlockedSkills.passive.push(pick.defaultPassive);
      if (!run.unlockedSkills.reaction.includes(pick.defaultReaction)) run.unlockedSkills.reaction.push(pick.defaultReaction);
    }
    summary = '全队获得了 +60 EXP，并将各自当前激活职业的精通进度推进 +1！';
    run.history.push('📖 营火研习：全队获得 +60 EXP 与当前职业 +1 精通！');
  }

  run.pendingScreen = 'MAP';
  return { ok: true, result: { choice, title, summary, details } };
}

export function buyShopOffer(run, offerIndex) {
  const shop = run.pendingShop;
  const offer = shop?.offers?.[offerIndex];
  if (!offer || offer.bought) return { ok: false, error: '商品不可购买' };
  if (run.gold < offer.price) return { ok: false, error: `金币不足（需要 ${offer.price} G）` };

  run.gold -= offer.price;
  offer.bought = true;
  if (offer.kind === 'EQUIPMENT') {
    addEquipmentToRun(run, offer.eqId);
  } else if (offer.kind === 'HERO') {
    recruitHeroToRun(run, offer.heroId);
  } else if (offer.kind === 'RELIC') {
    if (!run.relics.includes(offer.relicId)) run.relics.push(offer.relicId);
  }
  const msg = `🪙 已花费 ${offer.price} G 购入【${offer.name}】！`;
  run.history.push(`🪙 购入：${offer.name}`);
  return { ok: true, offer, message: msg };
}

export function forgeShopItem(run, eqId) {
  const shop = run.pendingShop;
  if (!shop) return { ok: false, error: '不在商店中' };
  if (run.gold < shop.forgePrice) return { ok: false, error: '金币不足' };
  const item = run.inventory.find((i) => i.eqId === eqId && (i.upgradeLevel || 0) < 2);
  if (!item) return { ok: false, error: '该装备已达最高强化 +2 或未持有' };
  run.gold -= shop.forgePrice;
  item.upgradeLevel = (item.upgradeLevel || 0) + 1;
  shop.forgedCount += 1;
  for (const h of run.roster) syncHeroMaxHp(run, h);
  const eqName = EQUIPMENT[eqId]?.name || eqId;
  const msg = `🔨 花费 ${shop.forgePrice} G 将【${eqName}】强化至 +${item.upgradeLevel}（正属性 +35%，绑定卡 +1）！`;
  run.history.push(`🔨 铁匠锻造：${eqName} -> +${item.upgradeLevel}`);
  return { ok: true, item, message: msg };
}

export function pruneCardAtShop(run, templateId, sourceKey) {
  const shop = run.pendingShop;
  if (!shop) return { ok: false, error: '不在商店中' };
  if (run.gold < shop.prunePrice) return { ok: false, error: '金币不足' };
  const hero = run.roster.find((h) => h.templateId === templateId);
  if (!hero) return { ok: false, error: '未找到角色' };
  hero.disabledCardSources = hero.disabledCardSources || [];
  if (hero.disabledCardSources.includes(sourceKey)) return { ok: false, error: '该卡源已被精简' };
  run.gold -= shop.prunePrice;
  hero.disabledCardSources.push(sourceKey);
  shop.prunedCount += 1;
  run.history.push(`✂️ 精简法典牌源（-${shop.prunePrice}G）`);
  return { ok: true };
}

export function leaveShop(run) {
  const curNode = run.mapNodes.find((n) => n.id === run.currentNodeId);
  if (curNode) curNode.cleared = true;
  run.pendingShop = null;
  run.pendingScreen = 'MAP';
  return { ok: true };
}

export function getEventOptionAvailability(run, opt) {
  if (!run || !opt) return { available: false, reason: '无效选项' };
  switch (opt.id) {
    case 'buy_boots':
      return run.gold >= 40 ? { available: true, reason: '' } : { available: false, reason: '金币不足 40 G' };
    case 'recruit_discount': {
      if (run.gold < 60) return { available: false, reason: '金币不足 60 G' };
      const hasBench = PLAYER_ROSTER.some((r) => !run.roster.some((h) => h.templateId === r.id));
      return hasBench ? { available: true, reason: '' } : { available: false, reason: '全员已在队中' };
    }
    case 'unlock_job_heal':
      return run.gold >= 35 ? { available: true, reason: '' } : { available: false, reason: '金币不足 35 G' };
    case 'gold_blessing':
      return run.gold >= 75 ? { available: true, reason: '' } : { available: false, reason: '金币不足 75 G' };
    default:
      return { available: true, reason: '' };
  }
}

export function resolveEventOption(run, optionIdx) {
  const ev = run.pendingEvent;
  if (!ev || !ev.options[optionIdx]) return { ok: false, error: '无效选项' };
  if (ev.resolved) return { ok: false, error: '该奇遇已结算' };
  const opt = ev.options[optionIdx];
  const avail = getEventOptionAvailability(run, opt);
  if (!avail.available) return { ok: false, error: avail.reason };

  const rng = createRng(run.seed + run.floor * 53 + optionIdx);
  const goldBefore = run.gold;
  const hpSnap = run.roster.map((h) => ({ id: h.templateId, name: h.baseName, hp: h.hp, maxHp: h.maxHp }));
  const details = [];
  let msg = '';

  switch (opt.id) {
    case 'forge_blood': {
      for (const h of run.roster) {
        const loss = Math.max(1, Math.round(h.hp * 0.15));
        h.hp = Math.max(1, h.hp - loss);
      }
      const target = run.inventory.find((i) => (i.upgradeLevel || 0) < 2);
      if (target) {
        const prevLv = target.upgradeLevel || 0;
        target.upgradeLevel = prevLv + 1;
        for (const h of run.roster) syncHeroMaxHp(run, h);
        const eqObj = EQUIPMENT[target.eqId];
        msg = `全队献祭 15% 生命，【${eqObj?.name || target.eqId}】强化至 +${target.upgradeLevel}！`;
        details.push(`🔨 强化装备：${eqObj?.name || target.eqId}（+${prevLv} → +${target.upgradeLevel}，正属性 +35% 且绑定卡 +1）`);
      } else {
        msg = '全队献祭了鲜血，但所有装备已达上限。';
        details.push('ℹ️ 当前所有装备已达 +2 最高强化等级。');
      }
      break;
    }
    case 'buy_boots': {
      run.gold -= 40;
      const boots = getDroppableEquipmentPool().filter((e) => e.slot === 'boots');
      const pick = pickRandom(boots, rng);
      if (pick) addEquipmentToRun(run, pick.id);
      msg = `花费 40 金币获得了靴子【${pick?.name}】！`;
      if (pick) details.push(`🥾 获得装备：${pick.name} — ${pick.description}`);
      break;
    }
    case 'rest_leave':
    case 'drink_heal': {
      const pct = opt.id === 'drink_heal' ? 0.25 : 0.2;
      for (const h of run.roster) {
        if (opt.id === 'drink_heal') h.injured = false;
        h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * pct));
      }
      msg = `全队恢复了 ${Math.round(pct * 100)}% 最大生命${opt.id === 'drink_heal' ? '（并解除重伤状态）' : ''}！`;
      break;
    }
    case 'recruit_discount': {
      const bench = PLAYER_ROSTER.filter((r) => !run.roster.some((h) => h.templateId === r.id));
      run.gold -= 60;
      const recruited = recruitHeroToRun(run, pickRandom(bench, rng).id);
      msg = `花费 60 金币招募了【${recruited?.baseName}】入队！`;
      if (recruited) {
        details.push(`🛡️ 新队员入队：${recruited.baseName}（Lv.${recruited.level} · ${JOBS[recruited.jobId]?.name || recruited.jobId}，HP ${recruited.hp}/${recruited.maxHp}）`);
      }
      break;
    }
    case 'learn_reaction': {
      const locked = Object.values(REACTION_SKILLS).filter((r) => !r.monsterOnly && !run.unlockedSkills.reaction.includes(r.id));
      const pick = pickRandom(locked.length ? locked : Object.values(REACTION_SKILLS).filter((r) => !r.monsterOnly), rng);
      if (pick && !run.unlockedSkills.reaction.includes(pick.id)) {
        run.unlockedSkills.reaction.push(pick.id);
      }
      const learner = pick ? grantSkillToBestHero(run, 'reaction', pick.id) : null;
      msg = `${learner ? learner.baseName : '队伍'}习得受击反应技能【${pick?.name}】！`;
      if (pick) {
        details.push(`🛡️ 习得反应技：${learner ? `${learner.baseName} 解锁` : ''}【${pick.name}】 — ${pick.desc}`);
      }
      break;
    }
    case 'accept_trial': {
      run.pendingBlessings.push({ ruleId: 'no_cards', label: '纯械试炼契约' });
      run.pendingTrialBonus = true;
      run.gold += 50;
      const unowned = Object.keys(TOWER_RELICS).filter((rid) => !run.relics.includes(rid));
      const rel = unowned.length ? TOWER_RELICS[pickRandom(unowned, rng)] : null;
      if (rel) run.relics.push(rel.id);
      msg = `立下纯械试炼契约！立刻获得 +50 金币${rel ? `与遗物【${rel.name}】` : ''}！`;
      if (rel) details.push(`${rel.icon} 获得统帅遗物：【${rel.name}】 — ${rel.desc}`);
      details.push('📜 下场契约生效：下场战斗强制开启【纯械无卡令】，胜后额外 +50 金币与 1 件遗物。');
      break;
    }
    case 'rub_gold':
    case 'take_gold':
    case 'safe_loot': {
      const g = opt.id === 'rub_gold' ? 55 : opt.id === 'safe_loot' ? 45 : 40;
      run.gold += g;
      msg = `安全获得 +${g} 金币！`;
      break;
    }
    case 'unlock_job_heal': {
      run.gold -= 35;
      const locked = Object.values(JOBS).filter(
        (j) => !run.unlockedJobs.includes(j.id) && (!j.raceOnly || run.roster.some((h) => h.raceId === j.raceOnly))
      );
      const pick = pickRandom(locked, rng);
      if (pick) run.unlockedJobs.push(pick.id);
      for (const h of run.roster) h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * 0.2));
      msg = `${pick ? `解锁新职业【${pick.name}】，` : ''}全队恢复 20% 生命！`;
      if (pick) details.push(`📖 解锁职业：【${pick.name}】 — ${pick.desc}`);
      break;
    }
    case 'prune_source': {
      const h = run.roster[0];
      const cards = h ? getUnitProvidedCards(h.jobId, h.equipmentIds, h.raceId) : [];
      const target = cards.find((c) => !(h.disabledCardSources || []).includes(c.sourceKey));
      if (h && target) {
        h.disabledCardSources = [...(h.disabledCardSources || []), target.sourceKey];
        msg = `导师为 ${h.baseName} 剔除了 1 张冗余牌源【${target.sourceName}】！`;
        details.push(`✂️ 牌源精简：${h.baseName} 已禁用【${target.sourceName}】，卡组抽核心牌概率提升！`);
      } else {
        run.gold += 30;
        msg = '卡源已足够精炼，导师赠予 +30 金币。';
      }
      break;
    }
    case 'gain_skill': {
      const locked = Object.values(SKILLS).filter((s) => !s.monsterOnly && !run.unlockedSkills.active.includes(s.id));
      const pick = pickRandom(locked.length ? locked : Object.values(SKILLS).filter((s) => !s.monsterOnly), rng);
      if (pick && !run.unlockedSkills.active.includes(pick.id)) run.unlockedSkills.active.push(pick.id);
      const learner = pick ? grantSkillToBestHero(run, 'active', pick.id) : null;
      msg = `领悟奥义残卷：${learner ? learner.baseName : '队伍'}解锁主动技【${pick?.name}】！`;
      if (pick) {
        details.push(`⚡ 习得主动技：${learner ? `${learner.baseName} 解锁` : ''}【${pick.name}】 — ${pick.description}`);
      }
      break;
    }
    case 'pry_chest': {
      if (rng() < 0.7) {
        run.gold += 90;
        const accs = getDroppableEquipmentPool().filter((e) => e.slot === 'accessory');
        const pick = pickRandom(accs, rng);
        if (pick) addEquipmentToRun(run, pick.id);
        msg = `幸运开启！获得 90 金币与饰品【${pick?.name}】！`;
        if (pick) details.push(`💍 获得饰品：${pick.name} — ${pick.description}`);
      } else {
        for (const h of run.roster) {
          h.hp = Math.max(1, h.hp - Math.round(h.maxHp * 0.2));
        }
        msg = '触发哥布林毒气陷阱！全队损失 20% MaxHP。';
      }
      break;
    }
    case 'gold_blessing': {
      run.gold -= 75;
      run.pendingBlessings.push({ ruleId: 'fast_charge', label: '古龙祭坛·快速蓄能' });
      for (const h of run.roster) {
        h.injured = false;
        h.hp = h.maxHp;
      }
      msg = '献祭 75 金币！全队回满生命且下场战斗获得【快速蓄能】！';
      details.push('🔥 祭坛庇佑：下场战斗开局全员满 SP，首回合直接施放奥义！');
      break;
    }
    default:
      msg = '平静地离开了此处。';
      details.push('🕊️ 未发生变化，整备状态保持不变。');
  }

  if (run.gold !== goldBefore) {
    const diff = run.gold - goldBefore;
    details.unshift(`💰 金币变化：${goldBefore} → ${run.gold} G（${diff >= 0 ? `+${diff}` : diff} G）`);
  }

  for (const prev of hpSnap) {
    const cur = run.roster.find((h) => h.templateId === prev.id);
    if (!cur) continue;
    const diff = cur.hp - prev.hp;
    if (diff !== 0) {
      details.push(`${diff > 0 ? '💚' : '🩸'} ${cur.baseName}：HP ${prev.hp} → ${cur.hp}/${cur.maxHp}（${diff > 0 ? `+${diff}` : diff}）`);
    }
  }

  const curNode = run.mapNodes.find((n) => n.id === run.currentNodeId);
  if (curNode) curNode.cleared = true;
  run.history.push(`❓ ${ev.title}：${msg}`);
  ev.resolved = true;
  ev.resolution = {
    optionId: opt.id,
    chosenLabel: opt.label,
    summary: msg,
    details,
  };
  return { ok: true, message: msg, resolution: ev.resolution };
}

export function finishEvent(run) {
  if (!run) return { ok: false };
  run.pendingEvent = null;
  run.pendingScreen = 'MAP';
  return { ok: true };
}

export function inscribeLegacyHero(hallList = [], hero, mode = 'standard') {
  const next = Array.isArray(hallList) ? [...hallList] : [];
  const mainEq =
    (hero.equipmentIds || []).find((id) => EQUIPMENT[id]?.slot === 'weapon') ||
    getStarterWeaponForJob(hero.jobId);
  const entry = {
    templateId: hero.templateId,
    baseName: hero.baseName,
    raceId: hero.raceId,
    jobId: hero.jobId,
    activeSkillId: hero.activeSkillId,
    passiveSkillId: hero.passiveSkillId,
    reactionSkillId: hero.reactionSkillId,
    equipmentIds: [mainEq],
    clearedMode: mode,
    inscribedAt: Date.now(),
  };
  const filtered = next.filter((x) => x.templateId !== entry.templateId);
  filtered.unshift(entry);
  return filtered.slice(0, 6);
}
