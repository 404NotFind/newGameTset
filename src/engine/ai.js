import {
  FACING_ORDER,
  FACING_VEC,
  HIT_DIRECTION,
  HIT_MULTIPLIER,
  TERRAIN,
} from '../data/constants.js';
import { PASSIVE_SKILLS, SKILLS } from '../data/skills.js';
import { CARD_TIMING, CARDS } from '../data/cards.js';
import { EQUIPMENT, getJob, getJobTargetingStrategy } from '../data/jobs.js';
import {
  findAdvanceMoveToward,
  getFacingToward,
  getHitDirection,
  getReachableTiles,
  getShapeTiles,
  getTerrain,
  getUnitAt,
  inBounds,
  isTileWalkable,
  manhattan,
} from './grid.js';

export function getBackMultiplier(state) {
  return state.rules.includes('backstab_frenzy') ? 1.8 : HIT_MULTIPLIER.BACK;
}

export function getManaCircleBonus(state, casterPos) {
  if (getTerrain(state, casterPos.x, casterPos.y) !== TERRAIN.MANA_CIRCLE) return 1.0;
  return state.rules.includes('mana_surge') ? 1.4 : 1.2;
}

/**
 * 寻找生效中的敌方盾卫援护拦截者（对普通攻击有效）
 */
export function findGuardInterceptor(state, targetUnit, attackKind) {
  if (attackKind !== 'BASIC') return null;
  for (const ally of state.units) {
    if (!ally.alive || ally.airborne || ally.team !== targetUnit.team || ally.id === targetUnit.id) continue;
    const guardCard = (ally.attachedCards || []).find(
      (ac) =>
        ac.cardId === 'shield_guard' &&
        ac.designatedTargetId === targetUnit.id &&
        ac.remainingActions > 0
    );
    if (guardCard) {
      return { guardian: ally, attachedCard: guardCard };
    }
  }
  return null;
}

function getTeamSynergy(state, team) {
  return (state.synergies && state.synergies[team]?.combined) || {};
}

export function computeDamageEstimate(state, attacker, attackerPos, target, spec, isIntercepted = false) {
  const synAtk = getTeamSynergy(state, attacker.team);
  const synDef = getTeamSynergy(state, target.team);

  if (spec.damageType === 'HEAL') {
    const manaMult = getManaCircleBonus(state, attackerPos);
    const passiveHealMult = attacker.passiveSkillId === 'swift_prayer' ? 1.15 : 1.0;
    const synHealMult = 1 + (synAtk.rangedHealPct || 0);
    return Math.max(1, Math.round(attacker.mag * spec.baseMultiplier * manaMult * passiveHealMult * synHealMult));
  }

  const effectiveTarget = target;
  const hitDir = isIntercepted
    ? HIT_DIRECTION.FRONT
    : spec.forceBackstab
    ? HIT_DIRECTION.BACK
    : getHitDirection(attackerPos, { x: effectiveTarget.x, y: effectiveTarget.y }, effectiveTarget.facing);

  let dirMult = HIT_MULTIPLIER[hitDir] || 1.0;
  if (hitDir === HIT_DIRECTION.BACK) {
    dirMult = getBackMultiplier(state);
  }
  if (hitDir === HIT_DIRECTION.BACK || hitDir === HIT_DIRECTION.SIDE) {
    dirMult += synAtk.flankDmgPct || 0;
    if (attacker.team === 'player' && state.relics?.includes('shadow_cloak_pin')) {
      dirMult += 0.15;
    }
  }

  let skillMult = spec.baseMultiplier;
  if (spec.id === 'shadow_backstab' && hitDir === HIT_DIRECTION.BACK) {
    skillMult = spec.backstabMultiplier || 1.85;
  }
  if (spec.isBasicAttack && attacker.passiveSkillId === 'dual_wield') {
    // 二刀流两次连击各 0.65 -> 总期望 1.30
    skillMult *= 1.3;
  }
  if (!spec.isBasicAttack && spec.tags?.includes('ranged') && attacker.passiveSkillId === 'concentration') {
    skillMult *= 1.1;
  }
  if (attacker.passiveSkillId === 'blood_frenzy' && attacker.maxHp > 0) {
    const lostStacks = Math.floor(((attacker.maxHp - attacker.hp) / attacker.maxHp) * 10);
    if (lostStacks > 0) {
      skillMult *= 1 + lostStacks * 0.06;
    }
  }
  if (attacker.bloodPactBonus) {
    skillMult *= 1.2;
  }

  let armorIgnore = Math.min(0.75, (spec.armorIgnore || 0) + (synAtk.armorPen || 0));
  if (spec.damageType === 'MAGICAL' && (attacker.passiveSkillId === 'curse_aura' || attacker.passiveSkillId === 'psionic_drain')) {
    armorIgnore = Math.min(0.75, armorIgnore + 0.2);
  }
  if ((spec.damageType === 'PHYSICAL' || spec.damageType === 'HYBRID') && attacker.passiveSkillId === 'volatile_mix') {
    armorIgnore = Math.min(0.75, armorIgnore + 0.15);
  }
  if (attacker.passiveSkillId === 'starlight_sight' && (spec.range || 1) >= 3) {
    armorIgnore = Math.min(0.75, armorIgnore + 0.15);
  }

  if (spec.damageType === 'MAGICAL') {
    const manaMult = getManaCircleBonus(state, attackerPos);
    const highHpBonus =
      synAtk.highHpSpellBonus && effectiveTarget.hp >= effectiveTarget.maxHp * 0.5
        ? 1 + synAtk.highHpSpellBonus
        : 1.0;
    const raw = attacker.mag * skillMult * manaMult * dirMult * highHpBonus;
    const effRes = effectiveTarget.res * (1 - armorIgnore);
    const guardMult = isIntercepted ? (1 - (CARDS.shield_guard?.guardDamageReduction || 0.25)) : 1.0;
    const mitigated = raw * (100 / (100 + effRes * 2)) * guardMult;
    return {
      amount: Math.max(1, Math.round(mitigated)),
      hitDir,
    };
  }

  if (spec.damageType === 'HYBRID') {
    const manaMult = getManaCircleBonus(state, attackerPos);
    const raw = (attacker.atk + attacker.mag) * skillMult * manaMult * dirMult;
    const avgArmor = ((effectiveTarget.def + effectiveTarget.res) / 2) * (1 - armorIgnore);
    const guardMult = isIntercepted ? (1 - (CARDS.shield_guard?.guardDamageReduction || 0.25)) : 1.0;
    const mitigated = raw * (100 / (100 + avgArmor * 2)) * guardMult;
    return {
      amount: Math.max(1, Math.round(mitigated)),
      hitDir,
    };
  }

  // PHYSICAL
  let raw = attacker.atk * skillMult * dirMult;
  if (spec.isBasicAttack && attacker.passiveSkillId === 'concentration') {
    raw *= 1.1;
  }
  const ignoreFront = Boolean(
    spec.ignoreFrontBlock ||
      attacker.passiveSkillId === 'concentration' ||
      attacker.passiveSkillId === 'greedy_ambush'
  );
  const targetFrontBlock = PASSIVE_SKILLS[effectiveTarget.passiveSkillId]?.frontBlockPct || 0;
  if (hitDir === HIT_DIRECTION.FRONT && !ignoreFront && (targetFrontBlock > 0 || synDef.frontBlockBonus)) {
    const blockAmt = Math.min(0.5, targetFrontBlock + (synDef.frontBlockBonus || 0));
    raw *= 1 - blockAmt;
  }
  if (effectiveTarget.passiveSkillId === 'slime_split_passive') {
    raw *= 0.85;
  }

  const effDef = effectiveTarget.def * (1 - armorIgnore);
  const guardMult = isIntercepted ? (1 - (CARDS.shield_guard?.guardDamageReduction || 0.25)) : 1.0;
  let mitigated = raw * (100 / (100 + effDef * 2)) * guardMult;

  // 魔剑士被动：普攻附加 0.35× MAG 魔法伤害
  if (spec.isBasicAttack && attacker.passiveSkillId === 'arcane_blade') {
    const extraMag = attacker.mag * 0.35 * dirMult * (100 / (100 + effectiveTarget.res * 2)) * guardMult;
    mitigated += extraMag;
  }

  return {
    amount: Math.max(1, Math.round(mitigated)),
    hitDir,
  };
}

export function getBasicAttackStyle(unit) {
  const eqs = unit.equipmentIds || [];
  for (const eid of eqs) {
    const style = EQUIPMENT[eid]?.weaponStyle;
    if (style) return style;
  }
  const jobStyle = getJob(unit.jobId)?.weaponStyle;
  if (jobStyle) return jobStyle;
  if (unit.jobId === 'sniper' || unit.jobId === 'alchemist' || unit.jobId === 'scout' || unit.jobId === 'starlight_archer') return 'bow';
  if (
    unit.jobId === 'black_mage' ||
    unit.jobId === 'white_mage' ||
    unit.jobId === 'time_mage' ||
    unit.jobId === 'necromancer' ||
    unit.jobId === 'bard' ||
    unit.jobId === 'elementalist' ||
    unit.jobId === 'archmage' ||
    unit.jobId === 'void_eye' ||
    unit.jobId === 'frost_lich' ||
    unit.jobId === 'crimson_wyrm' ||
    unit.jobId === 'mind_flayer' ||
    unit.jobId === 'thorn_cultist'
  ) {
    return 'staff';
  }
  return 'melee';
}

/**
 * Step 1 + Step 2：根据 SP 状态与身上的 On-Action / Modifier 附着卡构造本次可执行动作定义
 */
export function resolveActionSpec(unit) {
  const attached = unit.attachedCards || [];
  const activeModifiers = attached
    .map((ac) => ({ ac, card: CARDS[ac.cardId] }))
    .filter((x) => x.card && x.card.timingType === CARD_TIMING.MODIFIER && x.ac.remainingActions > 0);

  const chainCard = attached.find(
    (ac) => ac.cardId === 'chain_lightning' && ac.remainingActions > 0
  );
  const dragonDiveCard = attached.find(
    (ac) => ac.cardId === 'dragon_dive' && ac.remainingActions > 0
  );
  const dragonBreathCard = attached.find(
    (ac) => ac.cardId === 'dragon_breath' && ac.remainingActions > 0
  );
  const missileCard = attached.find(
    (ac) =>
      (ac.cardId === 'arcane_missile' || ac.cardId === 'soul_harvest' || ac.cardId === 'frost_nova') &&
      ac.remainingActions > 0
  );

  let primarySpec = null;

  if (dragonDiveCard) {
    const cDef = CARDS.dragon_dive;
    primarySpec = {
      sourceType: 'CARD',
      sourceCardInstanceId: dragonDiveCard.instanceId,
      id: cDef.id,
      name: cDef.name,
      tags: [...cDef.tags],
      targetType: 'ENEMY',
      shape: cDef.shape,
      range: cDef.range,
      damageType: 'PHYSICAL',
      baseMultiplier: cDef.baseMultiplier,
      consumesSp: false,
      isBasicAttack: false,
      armorIgnore: 0,
      modifiedBy: [],
    };
  } else if (dragonBreathCard) {
    const cDef = CARDS.dragon_breath;
    primarySpec = {
      sourceType: 'CARD',
      sourceCardInstanceId: dragonBreathCard.instanceId,
      id: cDef.id,
      name: cDef.name,
      tags: [...cDef.tags],
      weaponStyle: 'breath',
      targetType: 'ENEMY',
      shape: cDef.shape,
      range: cDef.range,
      damageType: 'PHYSICAL',
      baseMultiplier: cDef.baseMultiplier,
      consumesSp: false,
      isBasicAttack: false,
      armorIgnore: cDef.armorIgnore || 0.3,
      modifiedBy: [],
    };
  } else if (chainCard) {
    const cDef = CARDS.chain_lightning;
    primarySpec = {
      sourceType: 'CARD',
      sourceCardInstanceId: chainCard.instanceId,
      id: cDef.id,
      name: cDef.name,
      tags: [...cDef.tags],
      targetType: 'ENEMY',
      shape: cDef.shape,
      range: cDef.range,
      damageType: 'MAGICAL',
      baseMultiplier: cDef.baseMultiplier,
      consumesSp: false,
      isBasicAttack: false,
      armorIgnore: 0,
      modifiedBy: [],
    };
  } else if (unit.sp >= unit.maxSp && unit.activeSkillId && SKILLS[unit.activeSkillId]) {
    const sDef = SKILLS[unit.activeSkillId];
    primarySpec = {
      sourceType: 'SKILL',
      id: sDef.id,
      name: sDef.name,
      tags: [...sDef.tags],
      targetType: sDef.targetType,
      shape: sDef.shape,
      range: sDef.range,
      damageType: sDef.damageType,
      baseMultiplier: sDef.baseMultiplier,
      backstabMultiplier: sDef.backstabMultiplier,
      ignoreFrontBlock: sDef.ignoreFrontBlock,
      knockback: sDef.knockback || 0,
      collisionMultiplier: sDef.collisionMultiplier || 0,
      lifestealRatio: sDef.lifestealRatio || 0,
      shieldGainRatio: sDef.shieldGainRatio || 0,
      ctDrain: sDef.ctDrain || 0,
      ctGrant: sDef.ctGrant || 0,
      selfCtGain: sDef.selfCtGain || 0,
      selfShieldFlat: sDef.selfShieldFlat || 0,
      allyAuraCtGrant: sDef.allyAuraCtGrant || 0,
      isJumpSkill: Boolean(sDef.isJumpSkill),
      resetsTarget: Boolean(sDef.resetsTarget),
      consumesSp: true,
      isBasicAttack: false,
      armorIgnore: sDef.armorIgnore || 0,
      modifiedBy: [],
    };
  } else {
    const weaponStyle = getBasicAttackStyle(unit);
    if (weaponStyle === 'staff') {
      primarySpec = {
        sourceType: 'BASIC',
        id: 'basic_attack',
        name: '魔力弹',
        tags: ['basic', 'ranged', 'magic'],
        weaponStyle: 'staff',
        targetType: 'ENEMY',
        shape: 'SINGLE',
        range: unit.rng,
        damageType: 'MAGICAL',
        baseMultiplier: 0.72,
        consumesSp: false,
        isBasicAttack: true,
        armorIgnore: 0,
        modifiedBy: [],
      };
    } else if (weaponStyle === 'bow') {
      primarySpec = {
        sourceType: 'BASIC',
        id: 'basic_attack',
        name: '远距狙射',
        tags: ['basic', 'ranged', 'physical'],
        weaponStyle: 'bow',
        targetType: 'ENEMY',
        shape: 'SINGLE',
        range: unit.rng,
        damageType: 'PHYSICAL',
        baseMultiplier: 1.0,
        consumesSp: false,
        isBasicAttack: true,
        armorIgnore: 0,
        modifiedBy: [],
      };
    } else {
      primarySpec = {
        sourceType: 'BASIC',
        id: 'basic_attack',
        name: '普通攻击',
        tags: ['basic', 'physical'],
        weaponStyle: 'melee',
        targetType: 'ENEMY',
        shape: 'SINGLE',
        range: unit.rng,
        damageType: 'PHYSICAL',
        baseMultiplier: 1.0,
        consumesSp: false,
        isBasicAttack: true,
        armorIgnore: 0,
        modifiedBy: [],
      };
    }
  }

  // Step 2: 应用 Modifier
  for (const { ac, card } of activeModifiers) {
    const applies = card.appliesToAllActions || primarySpec.tags.includes('spell');
    if (!applies) continue;
    if (card.modifyShape && primarySpec.shape !== 'SINGLE' && !primarySpec.isJumpSkill) {
      primarySpec.shape = card.modifyShape;
    } else if (card.modifyShape && primarySpec.tags.includes('spell')) {
      primarySpec.shape = card.modifyShape;
    }
    if (card.powerMultiplier) {
      primarySpec.baseMultiplier *= card.powerMultiplier;
    }
    if (card.armorIgnore) {
      primarySpec.armorIgnore = Math.max(primarySpec.armorIgnore || 0, card.armorIgnore);
    }
    if (card.forceBackstab) {
      primarySpec.forceBackstab = true;
      primarySpec.ignoreFrontBlock = true;
    }
    if (card.lifestealShieldRatio) {
      primarySpec.lifestealShieldRatio = (primarySpec.lifestealShieldRatio || 0) + card.lifestealShieldRatio;
    }
    primarySpec.modifiedBy.push({ instanceId: ac.instanceId, cardId: card.id, name: card.name });
  }

  return {
    primarySpec,
    followupMissileCard: missileCard || null,
  };
}

function enumerateCandidatesForTile(state, unit, tile, spec) {
  const candidates = [];

  if (spec.targetType === 'ALLY') {
    if (spec.shape === 'CROSS_5') {
      const allies = state.units.filter((u) => u.alive && !u.airborne && u.team === unit.team);
      for (const anchorAlly of allies) {
        if (manhattan(tile, anchorAlly) > spec.range) continue;
        const tiles = getShapeTiles(state, tile, { x: anchorAlly.x, y: anchorAlly.y }, 'CROSS_5', spec.range);
        const hitAllies = [];
        for (const cell of tiles) {
          const u = getUnitAt(state, cell.x, cell.y, null);
          if (u && u.team === unit.team && !u.airborne) hitAllies.push(u);
        }
        if (hitAllies.length === 0) continue;
        let totalImpact = 0;
        const targets = hitAllies.map((a) => {
          const healAmount = computeDamageEstimate(state, unit, tile, a, spec, false);
          const missing = Math.max(0, a.maxHp - a.hp);
          totalImpact += Math.min(missing, healAmount) + (spec.ctGrant || 0) * 1.5;
          return {
            unitId: a.id,
            amount: healAmount,
            isHeal: true,
            wouldKill: false,
            hitDir: HIT_DIRECTION.FRONT,
            interceptedByUnitId: null,
          };
        });
        if (totalImpact <= 0) continue;
        candidates.push({
          anchor: { x: anchorAlly.x, y: anchorAlly.y },
          dir: getFacingToward(tile, anchorAlly, unit.facing),
          tiles,
          targets,
          primaryTargetId: anchorAlly.id,
          killCount: 0,
          totalImpact: Math.round(totalImpact),
          bestHitRank: 1,
          minDist: manhattan(tile, anchorAlly),
          minEnemyDist: 3,
          isRanged: spec.range >= 3,
          lowestTargetHpPct: anchorAlly.hp / anchorAlly.maxHp,
          targetOrderIndex: anchorAlly.orderIndex,
        });
      }
      return candidates;
    }
    for (const ally of state.units) {
      if (!ally.alive || ally.airborne || ally.team !== unit.team) continue;
      if (manhattan(tile, ally) > spec.range) continue;
      if (ally.hp >= ally.maxHp) continue;
      const healAmount = computeDamageEstimate(state, unit, tile, ally, spec, false);
      const missingRatio = (ally.maxHp - ally.hp) / ally.maxHp;
      candidates.push({
        anchor: { x: ally.x, y: ally.y },
        dir: getFacingToward(tile, ally, unit.facing),
        tiles: [{ x: ally.x, y: ally.y }],
        targets: [
          {
            unitId: ally.id,
            amount: healAmount,
            isHeal: true,
            wouldKill: false,
            hitDir: HIT_DIRECTION.FRONT,
            interceptedByUnitId: null,
          },
        ],
        primaryTargetId: ally.id,
        killCount: 0,
        totalImpact: Math.round(missingRatio * 1000) + healAmount,
        bestHitRank: 1,
        minDist: manhattan(tile, ally),
        lowestTargetHpPct: ally.hp / ally.maxHp,
        targetOrderIndex: ally.orderIndex,
      });
    }
    return candidates;
  }

  // ENEMY 目标动作枚举（跳过滞空单位）
  const validEnemies = state.units.filter((u) => u.alive && !u.airborne && u.team !== unit.team);

  if (spec.shape === 'PIERCING_LINE') {
    for (const dir of FACING_ORDER) {
      const tiles = getShapeTiles(state, tile, tile, 'PIERCING_LINE', spec.range, dir);
      const hitTargets = [];
      for (const cell of tiles) {
        const u = getUnitAt(state, cell.x, cell.y, unit.id);
        if (u && u.team !== unit.team) hitTargets.push(u);
      }
      if (hitTargets.length === 0) continue;
      candidates.push(buildEnemyCandidate(state, unit, tile, tiles[0], dir, tiles, hitTargets, spec));
    }
    return candidates;
  }

  if (spec.shape === 'LINE_1X3') {
    for (const enemy of validEnemies) {
      if (manhattan(tile, enemy) > spec.range) continue;
      for (const dir of FACING_ORDER) {
        const tiles = getShapeTiles(state, tile, { x: enemy.x, y: enemy.y }, 'LINE_1X3', spec.range, dir);
        const hitTargets = [];
        for (const cell of tiles) {
          const u = getUnitAt(state, cell.x, cell.y, unit.id);
          if (u && u.team !== unit.team) hitTargets.push(u);
        }
        if (hitTargets.length > 0) {
          candidates.push(buildEnemyCandidate(state, unit, tile, { x: enemy.x, y: enemy.y }, dir, tiles, hitTargets, spec));
        }
      }
    }
    return candidates;
  }

  if (spec.shape === 'CROSS_5') {
    for (const enemy of validEnemies) {
      if (manhattan(tile, enemy) > spec.range) continue;
      const tiles = getShapeTiles(state, tile, { x: enemy.x, y: enemy.y }, 'CROSS_5', spec.range);
      const hitTargets = [];
      for (const cell of tiles) {
        const u = getUnitAt(state, cell.x, cell.y, unit.id);
        if (u && u.team !== unit.team) hitTargets.push(u);
      }
      if (hitTargets.length > 0) {
        candidates.push(
          buildEnemyCandidate(
            state,
            unit,
            tile,
            { x: enemy.x, y: enemy.y },
            getFacingToward(tile, enemy, unit.facing),
            tiles,
            hitTargets,
            spec
          )
        );
      }
    }
    return candidates;
  }

  if (spec.shape === 'RECT_2X2') {
    const seen = new Set();
    for (let ay = 0; ay < state.rows; ay++) {
      for (let ax = 0; ax < state.cols; ax++) {
        if (manhattan(tile, { x: ax, y: ay }) > spec.range) continue;
        const tiles = getShapeTiles(state, tile, { x: ax, y: ay }, 'RECT_2X2', spec.range);
        const key = tiles.map((t) => `${t.x},${t.y}`).join(';');
        if (seen.has(key)) continue;
        seen.add(key);
        const hitTargets = [];
        for (const cell of tiles) {
          const u = getUnitAt(state, cell.x, cell.y, unit.id);
          if (u && u.team !== unit.team) hitTargets.push(u);
        }
        if (hitTargets.length > 0) {
          candidates.push(
            buildEnemyCandidate(state, unit, tile, { x: ax, y: ay }, getFacingToward(tile, { x: ax, y: ay }, unit.facing), tiles, hitTargets, spec)
          );
        }
      }
    }
    return candidates;
  }

  // SINGLE
  for (const enemy of validEnemies) {
    if (manhattan(tile, enemy) > spec.range) continue;
    const tiles = [{ x: enemy.x, y: enemy.y }];
    candidates.push(
      buildEnemyCandidate(
        state,
        unit,
        tile,
        { x: enemy.x, y: enemy.y },
        getFacingToward(tile, enemy, unit.facing),
        tiles,
        [enemy],
        spec
      )
    );
  }
  return candidates;
}

function buildEnemyCandidate(state, unit, attackerPos, anchor, dir, tiles, hitTargets, spec) {
  let killCount = 0;
  let totalImpact = 0;
  let bestHitRank = 0;
  let minDist = Infinity;
  let lowestTargetHpPct = Infinity;
  let targetOrderIndex = Infinity;
  const targetDetails = [];

  for (const target of hitTargets) {
    const guardInfo = spec.isBasicAttack ? findGuardInterceptor(state, target, 'BASIC') : null;
    const effectiveRecipient = guardInfo ? guardInfo.guardian : target;
    const est = computeDamageEstimate(state, unit, attackerPos, effectiveRecipient, spec, Boolean(guardInfo));

    let extraCollision = 0;
    if (spec.knockback && !guardInfo && !target.immuneKnockback) {
      const kVec = FACING_VEC[getFacingToward(attackerPos, target, dir)];
      const destX = target.x + kVec.dx;
      const destY = target.y + kVec.dy;
      const blocked =
        !inBounds(state, destX, destY) ||
        getTerrain(state, destX, destY) === TERRAIN.OBSTACLE ||
        Boolean(getUnitAt(state, destX, destY, target.id));
      if (blocked) {
        extraCollision = Math.round(unit.atk * (spec.collisionMultiplier || 0.65));
      }
    }

    const totalDmg = est.amount + extraCollision;
    const wouldKill = totalDmg >= effectiveRecipient.hp + (effectiveRecipient.shield || 0);
    if (wouldKill) killCount += 1;
    totalImpact += totalDmg;

    const rank = est.hitDir === HIT_DIRECTION.BACK ? 3 : est.hitDir === HIT_DIRECTION.SIDE ? 2 : 1;
    if (rank > bestHitRank) bestHitRank = rank;

    const d = manhattan(attackerPos, target);
    if (d < minDist) minDist = d;
    const pct = target.hp / target.maxHp;
    if (pct < lowestTargetHpPct) lowestTargetHpPct = pct;
    if (target.orderIndex < targetOrderIndex) targetOrderIndex = target.orderIndex;

    targetDetails.push({
      unitId: target.id,
      effectiveRecipientId: effectiveRecipient.id,
      amount: totalDmg,
      collisionDamage: extraCollision,
      isHeal: false,
      wouldKill,
      hitDir: est.hitDir,
      interceptedByUnitId: guardInfo ? guardInfo.guardian.id : null,
    });
  }

  let minEnemyDist = Infinity;
  for (const e of state.units) {
    if (!e.alive || e.airborne || e.team === unit.team) continue;
    const ed = manhattan(attackerPos, e);
    if (ed < minEnemyDist) minEnemyDist = ed;
  }

  return {
    anchor,
    dir,
    tiles,
    targets: targetDetails,
    primaryTargetId: hitTargets[0].id,
    killCount,
    totalImpact,
    bestHitRank,
    minDist,
    minEnemyDist,
    isRanged: spec.range >= 3 && !spec.isJumpSkill && spec.targetType === 'ENEMY',
    isAoe: spec.shape !== 'SINGLE',
    isMagic: spec.damageType === 'MAGICAL' || spec.damageType === 'HYBRID',
    lowestTargetHpPct,
    targetOrderIndex,
  };
}

function compareAttackOption(a, b) {
  if (a.cand.killCount !== b.cand.killCount) return b.cand.killCount - a.cand.killCount;

  // 远程职业（弓箭/法杖）走风筝安全站位逻辑：先保证与最近敌人保持安全距离，绝不为了侧击/背击加伤冲进贴脸近战
  if (a.cand.isRanged || b.cand.isRanged) {
    const safeTier = (opt) => {
      const d = opt.cand.minEnemyDist ?? opt.cand.minDist;
      if (d >= 3) return 2;
      if (d === 2) return 1;
      return 0;
    };
    const sa = safeTier(a);
    const sb = safeTier(b);
    if (sa !== sb) return sb - sa;

    if (a.cand.isAoe && a.cand.totalImpact !== b.cand.totalImpact) {
      return b.cand.totalImpact - a.cand.totalImpact;
    }

    const rTerrainScore = (opt) => {
      const ter = getTerrain(a.stateRef, opt.tile.x, opt.tile.y);
      if (ter === TERRAIN.HAZARD) return 0;
      if (opt.cand.isMagic && ter === TERRAIN.MANA_CIRCLE) return 2;
      return 1;
    };
    const rta = rTerrainScore(a);
    const rtb = rTerrainScore(b);
    if (rta !== rtb) return rtb - rta;

    // 站原地就处于安全输出位（sa >= 2）时优先原地输出省 20 CT，不必无意义来回挪动
    if (sa >= 2 && a.tile.cost !== b.tile.cost) {
      if (a.tile.cost === 0) return -1;
      if (b.tile.cost === 0) return 1;
    }

    const distA = a.cand.minEnemyDist ?? a.cand.minDist;
    const distB = b.cand.minEnemyDist ?? b.cand.minDist;
    if (distA !== distB) return distB - distA;
    if (a.cand.minDist !== b.cand.minDist) return b.cand.minDist - a.cand.minDist;
    if (a.cand.totalImpact !== b.cand.totalImpact) return b.cand.totalImpact - a.cand.totalImpact;
    if (a.cand.lowestTargetHpPct !== b.cand.lowestTargetHpPct) {
      return a.cand.lowestTargetHpPct - b.cand.lowestTargetHpPct;
    }
    if (a.tile.cost !== b.tile.cost) return a.tile.cost - b.tile.cost;
    if (a.cand.targetOrderIndex !== b.cand.targetOrderIndex) {
      return a.cand.targetOrderIndex - b.cand.targetOrderIndex;
    }
    return a.tile.y - b.tile.y || a.tile.x - b.tile.x;
  }

  if (a.cand.totalImpact !== b.cand.totalImpact) return b.cand.totalImpact - a.cand.totalImpact;
  const scorePos = (opt) => {
    const stayBonus = opt.tile.cost === 0 ? 2 : 0;
    const backBonus = opt.cand.bestHitRank === 3 ? 3 : opt.cand.bestHitRank === 2 ? 1 : 0;
    return Math.max(backBonus, stayBonus) * 10 + backBonus;
  };
  const pa = scorePos(a);
  const pb = scorePos(b);
  if (pa !== pb) return pb - pa;

  const terrainScore = (t) => {
    const ter = getTerrain(a.stateRef, t.x, t.y);
    return ter === TERRAIN.MANA_CIRCLE ? 2 : ter === TERRAIN.HAZARD ? 0 : 1;
  };
  const ta = terrainScore(a.tile);
  const tb = terrainScore(b.tile);
  if (ta !== tb) return tb - ta;

  if (a.cand.minDist !== b.cand.minDist) return a.cand.minDist - b.cand.minDist;
  if (a.cand.lowestTargetHpPct !== b.cand.lowestTargetHpPct) {
    return a.cand.lowestTargetHpPct - b.cand.lowestTargetHpPct;
  }
  if (a.tile.cost !== b.tile.cost) return a.tile.cost - b.tile.cost;
  if (a.cand.targetOrderIndex !== b.cand.targetOrderIndex) {
    return a.cand.targetOrderIndex - b.cand.targetOrderIndex;
  }
  return a.tile.y - b.tile.y || a.tile.x - b.tile.x;
}

/**
 * 预测追加奥术飞弹的副目标（射程内除主目标外 HP 最低的敌军；若无其他目标则打主目标）
 */
export function predictFollowupMissile(state, unit, moveTile, primaryTargetId, cardId = 'arcane_missile') {
  const cDef = CARDS[cardId] || CARDS.arcane_missile;
  const missileRange = cDef.range || 5;
  const enemies = state.units.filter(
    (u) => u.alive && !u.airborne && u.team !== unit.team && manhattan(moveTile, u) <= missileRange
  );
  if (enemies.length === 0) return null;
  const others = enemies.filter((u) => u.id !== primaryTargetId);
  const pool = cardId === 'arcane_missile' && others.length > 0 ? others : enemies;
  pool.sort((a, b) => a.hp - b.hp || manhattan(moveTile, a) - manhattan(moveTile, b) || a.orderIndex - b.orderIndex);
  const chosen = pool[0];
  const est = computeDamageEstimate(
    state,
    unit,
    moveTile,
    chosen,
    { id: cardId, damageType: 'MAGICAL', baseMultiplier: cDef.baseMultiplier || 1.3 },
    false
  );
  return {
    cardId,
    targetId: chosen.id,
    amount: est.amount,
    hitDir: est.hitDir,
    wouldKill: est.amount >= chosen.hp + (chosen.shield || 0),
  };
}

function resolveSkyLandingSpot(state, unit) {
  const locked = state.units.find((u) => u.id === unit.airborne.targetUnitId && u.alive && !u.airborne);
  if (locked) {
    // 找目标相邻空位站立并砸落目标
    for (const dir of FACING_ORDER) {
      const lx = locked.x + FACING_VEC[dir].dx;
      const ly = locked.y + FACING_VEC[dir].dy;
      if (isTileWalkable(state, lx, ly, unit.id)) {
        return { landPos: { x: lx, y: ly }, hitTarget: locked };
      }
    }
  }
  // 退回到原本起跳点或附近空位
  const fallbackPos = isTileWalkable(state, unit.x, unit.y, unit.id) ? { x: unit.x, y: unit.y } : { x: 0, y: 0 };
  const enemies = state.units
    .filter((u) => u.alive && !u.airborne && u.team !== unit.team)
    .sort((a, b) => manhattan(fallbackPos, a) - manhattan(fallbackPos, b));
  return {
    landPos: fallbackPos,
    hitTarget: enemies[0] && manhattan(fallbackPos, enemies[0]) <= 2 ? enemies[0] : null,
  };
}

/**
 * 依据职业索敌特性选定默认攻击目标（优先在“移动+攻击范围”内筛选，无则面向全场敌人）
 */
export function selectDefaultTarget(state, unit, options = {}) {
  const enemies = state.units.filter((u) => u.alive && !u.airborne && u.team !== unit.team);
  if (enemies.length === 0) return null;

  const atkRange = options.rangeOverride ?? unit.rng ?? 1;
  const reachable = options.reachable || getReachableTiles(state, unit);
  const inEngageRange = enemies.filter((e) =>
    reachable.some((tile) => manhattan(tile, e) <= atkRange)
  );
  const pool = inEngageRange.length > 0 ? [...inEngageRange] : [...enemies];
  const strategy = getJobTargetingStrategy(unit.jobId);

  pool.sort((a, b) => {
    if (strategy.id === 'farthest') {
      return (
        manhattan(unit, b) - manhattan(unit, a) ||
        a.hp - b.hp ||
        a.orderIndex - b.orderIndex
      );
    }
    if (strategy.id === 'lowest_hp') {
      return (
        a.hp - b.hp ||
        manhattan(unit, a) - manhattan(unit, b) ||
        a.orderIndex - b.orderIndex
      );
    }
    if (strategy.id === 'highest_threat') {
      const threatA = Math.max(a.atk || 0, a.mag || 0);
      const threatB = Math.max(b.atk || 0, b.mag || 0);
      return (
        threatB - threatA ||
        manhattan(unit, a) - manhattan(unit, b) ||
        a.orderIndex - b.orderIndex
      );
    }
    return (
      manhattan(unit, a) - manhattan(unit, b) ||
      a.hp - b.hp ||
      a.orderIndex - b.orderIndex
    );
  });

  const chosen = pool[0];
  return {
    target: chosen,
    strategy,
    inRangeNow: manhattan(unit, chosen) <= atkRange,
    inEngageRange: inEngageRange.length > 0,
  };
}

function getSafeTier(opt) {
  const d = opt.cand.minEnemyDist ?? opt.cand.minDist;
  if (d >= 3) return 2;
  if (d === 2) return 1;
  return 0;
}

/**
 * 核心确定性推演函数：供 Intent Preview 与 Turn Execution 共同调用！
 */
export function predictUnitAction(state, unitId) {
  const unit = state.units.find((u) => u.id === unitId);
  if (!unit || !unit.alive) return null;

  // 若处于龙骑滞空态：强制预测下回合的天降坠击
  if (unit.airborne) {
    const { landPos, hitTarget } = resolveSkyLandingSpot(state, unit);
    const spec = {
      sourceType: 'SKILL',
      id: 'dragon_jump_land',
      name: '苍穹坠击',
      tags: ['jump', 'physical'],
      targetType: 'ENEMY',
      shape: 'SINGLE',
      range: 1,
      damageType: 'PHYSICAL',
      baseMultiplier: unit.airborne.landingMultiplier || 1.75,
      ignoreFrontBlock: true,
      consumesSp: false,
      isBasicAttack: false,
      modifiedBy: [],
    };
    const targets = [];
    if (hitTarget) {
      const est = computeDamageEstimate(state, unit, landPos, hitTarget, spec, false);
      targets.push({
        unitId: hitTarget.id,
        effectiveRecipientId: hitTarget.id,
        amount: est.amount,
        collisionDamage: 0,
        isHeal: false,
        wouldKill: est.amount >= hitTarget.hp + (hitTarget.shield || 0),
        hitDir: est.hitDir,
        interceptedByUnitId: null,
      });
    }
    return {
      unitId: unit.id,
      actionType: 'SKY_LANDING',
      moved: landPos.x !== unit.x || landPos.y !== unit.y,
      acted: Boolean(hitTarget),
      moveTo: landPos,
      path: [{ x: unit.x, y: unit.y }, landPos],
      endFacing: hitTarget ? getFacingToward(landPos, hitTarget, unit.facing) : unit.facing,
      spec,
      coveredTiles: hitTarget ? [{ x: hitTarget.x, y: hitTarget.y }] : [],
      targets,
      anchor: hitTarget ? { x: hitTarget.x, y: hitTarget.y } : landPos,
      followupMissile: null,
      ctCost: 100,
    };
  }

  const { primarySpec, followupMissileCard } = resolveActionSpec(unit);
  const reachable = getReachableTiles(state, unit);
  const allOptions = [];

  for (const tile of reachable) {
    const cands = enumerateCandidatesForTile(state, unit, tile, primarySpec);
    for (const cand of cands) {
      allOptions.push({ tile, cand, stateRef: state });
    }
  }

  let candidatePool = [];
  let focusTarget = null;

  if (primarySpec.targetType === 'ALLY') {
    const stayAllies = allOptions.filter((opt) => opt.tile.cost === 0);
    candidatePool = stayAllies.length > 0 ? stayAllies : allOptions;
    candidatePool.sort(compareAttackOption);
  } else {
    // 自走棋核心锁定：无论普攻还是技能/常规卡牌，只要 lockedTargetId 存活在地面即持续专注同一目标
    const lockedTarget = unit.lockedTargetId
      ? state.units.find(
          (u) => u.id === unit.lockedTargetId && u.alive && !u.airborne && u.team !== unit.team
        )
      : null;
    focusTarget =
      lockedTarget ||
      selectDefaultTarget(state, unit, {
        rangeOverride: primarySpec.range,
        reachable,
      })?.target ||
      null;

    const focusOptions = focusTarget
      ? allOptions.filter((opt) => opt.cand.targets.some((t) => t.unitId === focusTarget.id))
      : [];

    if (focusOptions.length > 0) {
      const stayOptions = focusOptions.filter((opt) => opt.tile.cost === 0);
      if (stayOptions.length > 0) {
        // 原地即可攻击到锁定目标 -> 站桩对决绝不额外位移
        candidatePool = stayOptions;
        candidatePool.sort(compareAttackOption);
      } else {
        // 原地够不到时才移动至最短可达攻击位（远程兼顾安全距离）
        const isRangedSpec = primarySpec.range >= 3 && !primarySpec.isJumpSkill;
        candidatePool = focusOptions;
        candidatePool.sort((a, b) => {
          if (isRangedSpec) {
            const sa = getSafeTier(a);
            const sb = getSafeTier(b);
            if (sa !== sb) return sb - sa;
          }
          if (a.tile.cost !== b.tile.cost) return a.tile.cost - b.tile.cost;
          return compareAttackOption(a, b);
        });
      }
    } else if (allOptions.length > 0 && primarySpec.shape === 'PIERCING_LINE') {
      // 特殊几何兜底：直线贯通箭被石柱遮挡无法穿过锁定目标时，优先原地顺带打击可命中路线
      const stayFallback = allOptions.filter((opt) => opt.tile.cost === 0);
      candidatePool = stayFallback.length > 0 ? stayFallback : allOptions;
      candidatePool.sort(compareAttackOption);
    }
  }

  if (candidatePool.length > 0) {
    const best = candidatePool[0];
    const moved = best.tile.x !== unit.x || best.tile.y !== unit.y;
    const endFacing = best.cand.targets.length > 0
      ? getFacingToward(best.tile, best.cand.anchor, best.cand.dir || unit.facing)
      : best.cand.dir || unit.facing;

    // 苍穹跳跃起跳不产生即时伤害也不触发飞弹，而是进入滞空
    const isJumpLaunch = Boolean(primarySpec.isJumpSkill);
    const followup = !isJumpLaunch && followupMissileCard
      ? predictFollowupMissile(state, unit, best.tile, best.cand.primaryTargetId, followupMissileCard.cardId)
      : null;

    return {
      unitId: unit.id,
      actionType: isJumpLaunch ? 'JUMP_LAUNCH' : 'ACT',
      moved,
      acted: true,
      moveTo: { x: best.tile.x, y: best.tile.y },
      path: best.tile.path,
      endFacing,
      spec: primarySpec,
      coveredTiles: best.cand.tiles,
      targets: best.cand.targets,
      anchor: best.cand.anchor,
      followupMissile: followup,
      ctCost: moved ? 100 : 80,
    };
  }

  // 无合法攻击/治疗目标时：专注追击当前锁定/默认目标，不临时更换附近其他单位
  const enemies = state.units
    .filter((u) => u.alive && !u.airborne && u.team !== unit.team)
    .sort((a, b) => manhattan(unit, a) - manhattan(unit, b) || a.orderIndex - b.orderIndex);

  const chaseTarget = focusTarget || enemies[0];
  const desiredRange = primarySpec.range >= 3 ? primarySpec.range : 1;
  if (chaseTarget) {
    const advance = findAdvanceMoveToward(state, unit, chaseTarget, desiredRange);
    if (advance) {
      return {
        unitId: unit.id,
        actionType: 'MOVE_ONLY',
        moved: true,
        acted: false,
        moveTo: { x: advance.x, y: advance.y },
        path: advance.path,
        endFacing: getFacingToward(advance, chaseTarget, unit.facing),
        spec: primarySpec,
        coveredTiles: [],
        targets: [],
        anchor: null,
        followupMissile: null,
        chaseTargetId: chaseTarget.id,
        ctCost: 80,
      };
    }
    return {
      unitId: unit.id,
      actionType: 'WAIT',
      moved: false,
      acted: false,
      moveTo: { x: unit.x, y: unit.y },
      path: [{ x: unit.x, y: unit.y }],
      endFacing: getFacingToward(unit, chaseTarget, unit.facing),
      spec: primarySpec,
      coveredTiles: [],
      targets: [],
      anchor: null,
      followupMissile: null,
      chaseTargetId: chaseTarget.id,
      ctCost: 60,
    };
  }

  return {
    unitId: unit.id,
    actionType: 'WAIT',
    moved: false,
    acted: false,
    moveTo: { x: unit.x, y: unit.y },
    path: [{ x: unit.x, y: unit.y }],
    endFacing: unit.facing,
    spec: primarySpec,
    coveredTiles: [],
    targets: [],
    anchor: null,
    followupMissile: null,
    ctCost: 60,
  };
}
