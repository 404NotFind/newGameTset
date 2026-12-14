import {
  FACING_ORDER,
  FACING_VEC,
  MAX_ATTACHED_CARDS,
  MAX_CARDS_PER_WINDOW,
  TEAM_ENEMY,
  TEAM_PLAYER,
} from '../data/constants.js';
import { CARD_TIMING, CARDS } from '../data/cards.js';
import { COMMANDER_SKILLS, DEFAULT_COMMANDER_SKILL_ID } from '../data/commanderSkills.js';
import { EQUIPMENT } from '../data/jobs.js';
import { getTraitForJob } from '../data/races.js';
import { getFacingToward, isTileWalkable, manhattan } from './grid.js';

export function nextRandomInt(state, maxExclusive) {
  state.rngSeed = (state.rngSeed * 1664525 + 1013904223) >>> 0;
  return state.rngSeed % maxExclusive;
}

/**
 * 从总卡池随机抽取 1 张卡牌（不可回池；抽空即止）
 */
export function drawCardForTeam(state, team, events = [], ignoreHandLimit = false) {
  if (state.rules.includes('no_cards')) return null;
  const deck = getDeckForTeam(state, team);
  if (!deck) return null;
  const sideLabel = team === TEAM_ENEMY ? '敌方统帅' : '统帅';

  if (!ignoreHandLimit && deck.hand.length >= state.maxHandSize) {
    if (team === TEAM_PLAYER) {
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: `🃏 统帅手牌已达上限（${state.maxHandSize}张），暂停抽牌。`,
      });
    }
    return null;
  }

  if (deck.drawPile.length === 0) {
    if (team === TEAM_PLAYER && !state._loggedEmptyDeck) {
      state._loggedEmptyDeck = true;
      state.logs.push({
        turn: state.turnCount,
        type: 'info',
        text: '📭 卡池已全部抽空，本局不再有新卡牌可供抽取。',
      });
    }
    return null;
  }

  const pickIdx = nextRandomInt(state, deck.drawPile.length);
  const [drawn] = deck.drawPile.splice(pickIdx, 1);
  if (drawn) {
    deck.hand.push(drawn);
    const cDef = CARDS[drawn.cardId];
    state.logs.push({
      turn: state.turnCount,
      type: 'draw',
      text: `📥 ${sideLabel}从卡池抽到「${cDef?.name || drawn.cardId}」（余 ${deck.drawPile.length} 张）。`,
    });
    if (events) events.push({ type: 'DRAW_CARD', team, cardId: drawn.cardId });
    return drawn;
  }
  return null;
}

export function getDeckForTeam(state, team) {
  return team === TEAM_ENEMY ? state.enemyDeck : state.playerDeck;
}

export function getEnergyForTeam(state, team) {
  return team === TEAM_ENEMY ? state.enemyEnergy : state.playerEnergy;
}

export function clearTargetLocksOn(state, targetUnitId) {
  for (const u of state.units) {
    if (u.lockedTargetId === targetUnitId) {
      u.lockedTargetId = null;
    }
  }
}

export function grantEnergy(state, team, delta = 1) {
  const energy = getEnergyForTeam(state, team);
  if (!energy || state.rules.includes('no_cards')) return 0;
  const before = energy.current;
  energy.current = Math.min(energy.max, energy.current + delta);
  return energy.current - before;
}

export function unitOwnsCarrier(unit, cardDef, expectedTeam = TEAM_PLAYER) {
  if (!unit || !unit.alive || unit.team !== expectedTeam) return false;
  // 凡携带赋予该卡牌的装备，该角色即可作为此卡的合法载体
  if ((unit.equipmentIds || []).some((eid) => (EQUIPMENT[eid]?.cards || []).includes(cardDef.id))) {
    return true;
  }
  if (cardDef.bindingType === 'JOB') {
    return cardDef.bindingTargetIds.includes(unit.jobId);
  }
  if (cardDef.bindingType === 'RACE') {
    return cardDef.bindingTargetIds.includes(unit.raceId);
  }
  if (cardDef.bindingType === 'TRAIT') {
    return cardDef.bindingTargetIds.includes(getTraitForJob(unit.jobId));
  }
  if (cardDef.bindingType === 'RACE_OR_JOB') {
    return (
      cardDef.bindingTargetIds.includes(unit.raceId) ||
      cardDef.bindingTargetIds.includes(unit.jobId)
    );
  }
  if (cardDef.bindingType === 'EQUIPMENT') {
    return (unit.equipmentIds || []).some((eid) => cardDef.bindingTargetIds.includes(eid));
  }
  if (cardDef.bindingType === 'SKILL') {
    return cardDef.bindingTargetIds.includes(unit.activeSkillId);
  }
  return false;
}

export function getEligibleCarriers(state, cardId, team = TEAM_PLAYER) {
  const cardDef = CARDS[cardId];
  if (!cardDef) return [];
  return state.units.filter((u) => unitOwnsCarrier(u, cardDef, team));
}

export function getGuardTargetsForCarrier(state, carrier) {
  const guardRange = CARDS.shield_guard.guardRange || 2;
  return state.units.filter(
    (u) =>
      u.alive &&
      u.team === carrier.team &&
      u.id !== carrier.id &&
      manhattan(carrier, u) <= guardRange
  );
}

export function getSanctuaryTargetsForCarrier(state, carrier) {
  const range = CARDS.sanctuary_ward.guardRange || 3;
  return state.units.filter(
    (u) => u.alive && u.team === carrier.team && manhattan(carrier, u) <= range
  );
}

export function getPivotDestinationsForCarrier(state, carrier) {
  const dests = [{ x: carrier.x, y: carrier.y, stay: true }];
  for (const dir of FACING_ORDER) {
    const nx = carrier.x + FACING_VEC[dir].dx;
    const ny = carrier.y + FACING_VEC[dir].dy;
    if (isTileWalkable(state, nx, ny, carrier.id)) {
      dests.push({ x: nx, y: ny, stay: false });
    }
  }
  return dests;
}

/**
 * 检查手牌当前是否可附着/打出（含禁卡规则、每轮限用1张、能量费用、载体绑定、附着上限）
 */
export function getCardPlayability(state, cardInstance, team = TEAM_PLAYER) {
  if (state.rules.includes('no_cards')) {
    return { playable: false, reason: '局规则【纯械无卡令】禁用卡牌' };
  }
  const cardDef = CARDS[cardInstance.cardId];
  if (!cardDef) return { playable: false, reason: '未知卡牌' };

  const maxAllowed =
    team === TEAM_PLAYER
      ? MAX_CARDS_PER_WINDOW + (state.extraCardsAllowedThisWindow || 0)
      : MAX_CARDS_PER_WINDOW;
  if (team === TEAM_PLAYER && (state.cardsPlayedThisWindow || 0) >= maxAllowed) {
    return { playable: false, reason: `本轮已使用 ${state.cardsPlayedThisWindow}/${maxAllowed} 张卡` };
  }

  const energy = getEnergyForTeam(state, team);
  const cost = cardDef.cost || 1;
  if (energy && energy.current < cost) {
    return { playable: false, reason: `能量不足（需要 ${cost} 费，当前 ${energy.current} 费）` };
  }

  const carriers = getEligibleCarriers(state, cardDef.id, team);
  if (carriers.length === 0) {
    return {
      playable: false,
      reason: `绑定载体 [${cardDef.bindingLabel}] 无人存活或未上场`,
    };
  }

  const validCarriers = carriers.filter((carrier) => {
    if (carrier.airborne && cardDef.timingType === CARD_TIMING.INSTANT && cardDef.id === 'quick_pivot') {
      return false;
    }
    if (cardDef.timingType !== CARD_TIMING.INSTANT) {
      if ((carrier.attachedCards || []).length >= MAX_ATTACHED_CARDS) return false;
    }
    if (cardDef.id === 'shield_guard') {
      return getGuardTargetsForCarrier(state, carrier).length > 0;
    }
    if (cardDef.id === 'sanctuary_ward') {
      return getSanctuaryTargetsForCarrier(state, carrier).length > 0;
    }
    return true;
  });

  if (validCarriers.length === 0) {
    if (cardDef.id === 'shield_guard') {
      return { playable: false, reason: '盾卫周围 2 格内没有可援护的友军' };
    }
    return { playable: false, reason: `载体已达最大叠卡上限（${MAX_ATTACHED_CARDS}张）` };
  }

  return { playable: true, reason: '', validCarrierIds: validCarriers.map((c) => c.id) };
}

/**
 * 通用打牌/附着执行（扣费、限流、用完即入消耗区不回池）
 */
export function playCardForTeam(state, team, handIndex, carrierId, options = {}) {
  if (state.phase === 'ENDED') {
    return { ok: false, error: '战斗已结束' };
  }
  if (state.rules.includes('no_cards')) {
    return { ok: false, error: '当前局规则禁止使用统帅卡牌' };
  }
  const maxAllowed =
    team === TEAM_PLAYER
      ? MAX_CARDS_PER_WINDOW + (state.extraCardsAllowedThisWindow || 0)
      : MAX_CARDS_PER_WINDOW;
  if (team === TEAM_PLAYER && !options.ignoreWindowLimit && (state.cardsPlayedThisWindow || 0) >= maxAllowed) {
    return { ok: false, error: `每轮决策窗口限用 ${maxAllowed} 张卡牌` };
  }

  const deck = getDeckForTeam(state, team);
  const energy = getEnergyForTeam(state, team);
  if (!deck || !energy) return { ok: false, error: '牌库或能量池不存在' };

  const handCard = deck.hand[handIndex];
  if (!handCard) return { ok: false, error: '手牌不存在' };

  const cardDef = CARDS[handCard.cardId];
  const cost = cardDef.cost || 1;
  if (energy.current < cost) {
    return { ok: false, error: `能量不足（需要 ${cost} 费）` };
  }

  const carrier = state.units.find((u) => u.id === carrierId);
  if (!carrier || !unitOwnsCarrier(carrier, cardDef, team)) {
    return { ok: false, error: '该角色无法承载此卡牌（载体不匹配或已无法战斗）' };
  }

  const sideLabel = team === TEAM_ENEMY ? '敌方统帅' : '统帅';

  // INSTANT 立即结算并直接进入消耗区 exhaust
  if (cardDef.timingType === CARD_TIMING.INSTANT) {
    if (cardDef.id === 'chrono_boost') {
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      carrier.ct += cardDef.ctBonus || 50;
      carrier.lockedTargetId = null;
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `⏱️ ${sideLabel}消耗 ${cost} 费对 ${carrier.name} 瞬发「${cardDef.name}」，CT +${cardDef.ctBonus || 50}（当前 CT ${carrier.ct}）并重置索敌！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
        },
      };
    }

    if (cardDef.id === 'quick_pivot') {
      const targetPos = options.targetPos || { x: carrier.x, y: carrier.y };
      const validPos =
        (targetPos.x === carrier.x && targetPos.y === carrier.y) ||
        (manhattan(carrier, targetPos) === 1 && isTileWalkable(state, targetPos.x, targetPos.y, carrier.id));
      if (!validPos) {
        return { ok: false, error: '疾步换向目标格不合法' };
      }
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      const newFacing = options.facing || carrier.facing;
      carrier.x = targetPos.x;
      carrier.y = targetPos.y;
      carrier.facing = newFacing;
      carrier.ct += cardDef.ctBonus || 15;
      carrier.shield = (carrier.shield || 0) + (cardDef.shieldAmount || 15);
      carrier.lockedTargetId = null;
      clearTargetLocksOn(state, carrier.id);
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `💨 ${sideLabel}消耗 ${cost} 费对 ${carrier.name} 瞬发「${cardDef.name}」，移至 (${carrier.x},${carrier.y})、+15 CT/护盾并打断敌方锁定！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
        },
      };
    }

    if (cardDef.id === 'sanctuary_ward') {
      const ally = state.units.find((u) => u.id === (options.designatedTargetId || carrier.id));
      if (!ally || !ally.alive || ally.team !== carrier.team) {
        return { ok: false, error: '请选择一名合法友军赋予圣域护盾' };
      }
      if (manhattan(carrier, ally) > (cardDef.guardRange || 3)) {
        return { ok: false, error: '目标超出 3 格范围' };
      }
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      ally.shield = (ally.shield || 0) + (cardDef.shieldAmount || 65);
      carrier.lockedTargetId = null;
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `✨ ${sideLabel}消耗 ${cost} 费发动「${cardDef.name}」，为 ${ally.name} 赋予 ${cardDef.shieldAmount} 点圣光护盾！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: ally.id,
          pos: { x: ally.x, y: ally.y },
        },
      };
    }

    if (cardDef.id === 'tactical_order' || cardDef.id === 'wind_stride' || cardDef.id === 'iron_fortress') {
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      const ctBonus = cardDef.ctBonus || 0;
      const shAmt = cardDef.shieldAmount || 0;
      carrier.ct += ctBonus;
      carrier.shield = (carrier.shield || 0) + shAmt;
      carrier.lockedTargetId = null;
      if (cardDef.id === 'wind_stride') clearTargetLocksOn(state, carrier.id);
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `⚡ ${sideLabel}消耗 ${cost} 费对 ${carrier.name} 发动「${cardDef.name}」（+${ctBonus} CT、+${shAmt} 护盾）！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
        },
      };
    }

    if (cardDef.id === 'mana_siphon') {
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      carrier.sp = Math.min(carrier.maxSp, carrier.sp + (cardDef.spGain || 2));
      carrier.lockedTargetId = null;
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `🔮 ${sideLabel}消耗 ${cost} 费对 ${carrier.name} 发动「${cardDef.name}」，SP 充能至 ${carrier.sp}/${carrier.maxSp}！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
        },
      };
    }

    if (cardDef.id === 'war_cry' || cardDef.id === 'war_anthem') {
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      const allies = state.units.filter((u) => u.alive && u.team === team);
      for (const a of allies) {
        a.ct += cardDef.teamCtBonus || 15;
        a.shield = (a.shield || 0) + (cardDef.teamShieldAmount || 20);
      }
      carrier.lockedTargetId = null;
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `📯 ${sideLabel}消耗 ${cost} 费发动「${cardDef.name}」，全队 +${cardDef.teamCtBonus || 15} CT 与 +${cardDef.teamShieldAmount || 20} 护盾！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
          teamPositions: allies.map((a) => ({ x: a.x, y: a.y })),
        },
      };
    }

    if (cardDef.id === 'sanctum_blessing') {
      energy.current -= cost;
      if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;
      const injured = state.units
        .filter((u) => u.alive && u.team === team)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      const targets = [carrier];
      if (injured && injured.id !== carrier.id) targets.push(injured);
      const healAmt = cardDef.healAmount || 30;
      for (const t of targets) {
        t.hp = Math.min(t.maxHp, t.hp + healAmt);
        t.sp = Math.min(t.maxSp, t.sp + (cardDef.spGain || 1));
      }
      carrier.lockedTargetId = null;
      deck.hand.splice(handIndex, 1);
      deck.exhaust.push(handCard);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `🌟 ${sideLabel}消耗 ${cost} 费降下「${cardDef.name}」，${targets.map((t) => t.name).join('、')} 恢复 ${healAmt} HP 并 +1 SP！`,
      });
      return {
        ok: true,
        event: {
          type: 'CARD_PLAY',
          team,
          cardId: cardDef.id,
          cardName: cardDef.name,
          carrierId: carrier.id,
          pos: { x: carrier.x, y: carrier.y },
          teamPositions: targets.map((t) => ({ x: t.x, y: t.y })),
        },
      };
    }
  }

  // 非瞬发：检查附着上限
  if (carrier.attachedCards.length >= MAX_ATTACHED_CARDS) {
    return { ok: false, error: `${carrier.name} 已挂载 ${MAX_ATTACHED_CARDS} 张卡牌，无法继续叠加` };
  }

  let designatedTargetId = null;
  if (cardDef.id === 'shield_guard') {
    const ally = state.units.find((u) => u.id === options.designatedTargetId);
    if (!ally || !ally.alive || ally.team !== carrier.team || ally.id === carrier.id) {
      return { ok: false, error: '请选择一名合法友军作为援护对象' };
    }
    if (manhattan(carrier, ally) > (cardDef.guardRange || 2)) {
      return { ok: false, error: '援护目标超出 2 格范围' };
    }
    designatedTargetId = ally.id;
  }

  energy.current -= cost;
  if (team === TEAM_PLAYER) state.cardsPlayedThisWindow = (state.cardsPlayedThisWindow || 0) + 1;

  // 打断载体旧的普攻索敌锁定，使其允许按卡牌新机制重新索敌
  carrier.lockedTargetId = null;

  deck.hand.splice(handIndex, 1);
  carrier.attachedCards.push({
    instanceId: handCard.instanceId,
    cardId: handCard.cardId,
    carrierId: carrier.id,
    designatedTargetId,
    attachedTurn: state.turnCount,
    remainingActions: cardDef.validActions,
  });

  if (designatedTargetId) {
    const allyName = state.units.find((u) => u.id === designatedTargetId)?.name || designatedTargetId;
    state.logs.push({
      turn: state.turnCount,
      type: 'card',
      text: `🛡️ ${sideLabel}消耗 ${cost} 费为 ${carrier.name} 附着「${cardDef.name}」，立刻保护 ${allyName}（${cardDef.validActions}次行动有效）！`,
    });
  } else {
    state.logs.push({
      turn: state.turnCount,
      type: 'card',
      text: `🃏 ${sideLabel}消耗 ${cost} 费为 ${carrier.name} 附着「${cardDef.name}」（${cardDef.validActions}次行动有效）！`,
    });
  }

  return {
    ok: true,
    event: {
      type: 'CARD_PLAY',
      team,
      cardId: cardDef.id,
      cardName: cardDef.name,
      carrierId: carrier.id,
      pos: { x: carrier.x, y: carrier.y },
      designatedTargetId,
    },
  };
}

export function playHandCard(state, handIndex, carrierId, options = {}) {
  return playCardForTeam(state, TEAM_PLAYER, handIndex, carrierId, options);
}

/**
 * 主动弃牌：将指定手牌移入消耗区，不占用本轮出牌次数；若当前统帅技能为弃牌联动型且本轮尚未使用，则触发技能收益
 */
export function discardHandCard(state, handIndex, options = {}) {
  if (state.phase === 'ENDED') {
    return { ok: false, error: '战斗已结束' };
  }
  if (state.rules.includes('no_cards')) {
    return { ok: false, error: '当前局规则禁用卡牌' };
  }
  const deck = getDeckForTeam(state, TEAM_PLAYER);
  if (!deck || !deck.hand[handIndex]) {
    return { ok: false, error: '目标手牌不存在' };
  }
  const [discarded] = deck.hand.splice(handIndex, 1);
  deck.exhaust.push(discarded);
  const cardDef = CARDS[discarded.cardId];
  const cardCost = cardDef?.cost || 1;

  const skillId = state.commanderSkillId || DEFAULT_COMMANDER_SKILL_ID;
  const skillDef = COMMANDER_SKILLS[skillId];
  let skillTriggered = false;
  let energyGained = 0;
  let drewCard = null;

  if (
    options.triggerCommanderSkill !== false &&
    skillDef?.triggerType === 'DISCARD' &&
    (state.commanderSkillUsesThisWindow || 0) < (skillDef.limitCount || 1)
  ) {
    state.commanderSkillUsesThisWindow = (state.commanderSkillUsesThisWindow || 0) + 1;
    state.commanderSkillUsesThisBattle = (state.commanderSkillUsesThisBattle || 0) + 1;
    skillTriggered = true;

    if (skillId === 'arcane_smelt') {
      const gain = Math.ceil(cardCost / 2);
      energyGained = grantEnergy(state, TEAM_PLAYER, gain);
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `🔥 统帅弃掉「${cardDef?.name || discarded.cardId}」(${cardCost}费) 触发【魔能熔解】，转化 +${energyGained} 点统帅能量！`,
      });
    } else if (skillId === 'tactical_cycle') {
      drewCard = drawCardForTeam(state, TEAM_PLAYER, [], true);
      if (cardCost >= 3) {
        energyGained = grantEnergy(state, TEAM_PLAYER, 1);
      }
      if (state.relics?.includes('seer_hourglass')) {
        const activeU = state.units.find((u) => u.id === state.activeUnitId && u.alive);
        if (activeU) activeU.ct += 10;
      }
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: `🃏 统帅弃掉「${cardDef?.name || discarded.cardId}」触发【战术重抽】${drewCard ? `，重抽得到「${CARDS[drewCard.cardId]?.name || drewCard.cardId}」` : '（牌池已空）'}${energyGained > 0 ? `并额外 +${energyGained} 能量` : ''}！`,
      });
    }
  } else {
    state.logs.push({
      turn: state.turnCount,
      type: 'info',
      text: `🗑 统帅弃掉手牌「${cardDef?.name || discarded.cardId}」进入消耗区（不占本轮出牌限额）。`,
    });
  }

  // 遗物：熔炉余烬（每场首次弃牌额外 +1 能量）
  if (state.relics?.includes('ember_furnace') && !state._usedEmberFurnace) {
    state._usedEmberFurnace = true;
    const bonusE = grantEnergy(state, TEAM_PLAYER, 1);
    energyGained += bonusE;
    if (bonusE > 0) {
      skillTriggered = true;
      state.logs.push({
        turn: state.turnCount,
        type: 'card',
        text: '🔥 遗物【熔炉余烬】触发：首次弃牌额外 +1 统帅能量！',
      });
    }
  }

  return {
    ok: true,
    discarded,
    skillTriggered,
    skillId: skillTriggered ? skillId : null,
    energyGained,
    drewCard,
    event: {
      type: 'CARD_DISCARD',
      cardId: discarded.cardId,
      cardName: cardDef?.name || discarded.cardId,
      skillId: skillTriggered ? skillId : null,
      energyGained,
    },
  };
}

export function getCommanderSkillStatus(state) {
  const skillId = state.commanderSkillId || DEFAULT_COMMANDER_SKILL_ID;
  const skill = COMMANDER_SKILLS[skillId] || COMMANDER_SKILLS[DEFAULT_COMMANDER_SKILL_ID];
  if (!state || state.phase === 'ENDED') {
    return { skill, available: false, reason: '战斗已结束', remainingLabel: '' };
  }
  if (state.rules.includes('no_cards') && skill.triggerType === 'DISCARD') {
    return { skill, available: false, reason: '无卡规则下无法弃牌触发', remainingLabel: '禁用' };
  }

  if (skill.limitScope === 'WINDOW') {
    const used = state.commanderSkillUsesThisWindow || 0;
    const rem = Math.max(0, (skill.limitCount || 1) - used);
    return {
      skill,
      available: rem > 0,
      reason: rem > 0 ? '弃置任意手牌自动触发' : '本轮已触发过该技能',
      remainingLabel: rem > 0 ? `本轮可用 ${rem}/${skill.limitCount}` : '本轮已用',
    };
  }

  const used = state.commanderSkillUsesThisBattle || 0;
  const rem = Math.max(0, (skill.limitCount || 1) - used);
  const energy = getEnergyForTeam(state, TEAM_PLAYER);
  if (rem <= 0) {
    return { skill, available: false, reason: '本场次数已用尽', remainingLabel: `0/${skill.limitCount}` };
  }
  if ((skill.cost || 0) > (energy?.current || 0)) {
    return { skill, available: false, reason: `能量不足（需要 ${skill.cost} 费）`, remainingLabel: `余 ${rem}/${skill.limitCount}` };
  }
  const hasValidAlly = state.units.some(
    (u) => u.alive && u.team === TEAM_PLAYER && (skill.id !== 'blood_pact' || u.hp > 1)
  );
  if (!hasValidAlly) {
    return { skill, available: false, reason: '暂无符合条件的目标友军', remainingLabel: `余 ${rem}/${skill.limitCount}` };
  }
  return { skill, available: true, reason: skill.description, remainingLabel: `余 ${rem}/${skill.limitCount}` };
}

/**
 * 施放指向型统帅技能（铁血号令 / 燃血铸能）
 */
export function useTargetCommanderSkill(state, targetUnitId) {
  const status = getCommanderSkillStatus(state);
  const skill = status.skill;
  if (skill.triggerType !== 'TARGET_ALLY') {
    return { ok: false, error: '当前统帅技能为弃牌触发型，请直接在手牌点击弃牌' };
  }
  if (!status.available) {
    return { ok: false, error: status.reason };
  }
  const target = state.units.find((u) => u.id === targetUnitId && u.alive && u.team === TEAM_PLAYER);
  if (!target) {
    return { ok: false, error: '请选择一名存活的己方单位' };
  }
  if (skill.id === 'blood_pact' && target.hp <= 1) {
    return { ok: false, error: `${target.name} 生命仅剩 1 点，无法献祭` };
  }

  const energy = getEnergyForTeam(state, TEAM_PLAYER);
  state.commanderSkillUsesThisWindow = (state.commanderSkillUsesThisWindow || 0) + 1;
  state.commanderSkillUsesThisBattle = (state.commanderSkillUsesThisBattle || 0) + 1;

  if (skill.id === 'iron_command') {
    energy.current -= skill.cost || 2;
    target.ct += skill.ctBoost || 35;
    target.lockedTargetId = null;
    state.logs.push({
      turn: state.turnCount,
      type: 'card',
      text: `📯 统帅消耗 ${skill.cost} 费对 ${target.name} 发动【铁血号令】：立刻 +${skill.ctBoost || 35} CT（当前 ${target.ct}）并重置索敌！`,
    });
    return {
      ok: true,
      event: {
        type: 'COMMANDER_SKILL',
        skillId: skill.id,
        skillName: skill.name,
        targetId: target.id,
        pos: { x: target.x, y: target.y },
        floatText: `📯 +${skill.ctBoost || 35} CT`,
      },
    };
  }

  if (skill.id === 'blood_pact') {
    const loss = Math.min(
      target.hp - 1,
      Math.max(1, Math.round(target.maxHp * (skill.hpSacrificePct || 0.12)))
    );
    target.hp = Math.max(1, target.hp - loss);
    target.bloodPactBonus = true;
    const gained = grantEnergy(state, TEAM_PLAYER, skill.energyGain || 2);
    state.extraCardsAllowedThisWindow = (state.extraCardsAllowedThisWindow || 0) + 1;
    state.logs.push({
      turn: state.turnCount,
      type: 'card',
      text: `🩸 统帅对 ${target.name} 发动【燃血铸能】（-${loss} HP）：立刻 +${gained} 能量、${target.name} 下次伤害 +20%，且本轮可额外再打 1 张牌！`,
    });
    return {
      ok: true,
      event: {
        type: 'COMMANDER_SKILL',
        skillId: skill.id,
        skillName: skill.name,
        targetId: target.id,
        pos: { x: target.x, y: target.y },
        hpAfter: target.hp,
        maxHp: target.maxHp,
        floatText: `🩸 -${loss}HP · +${gained}费 · 连打+1`,
      },
    };
  }

  return { ok: false, error: '未知统帅技能' };
}

/**
 * 敌方统帅 AI：在敌方单位行动前评估自身能量与手牌，自动打出至多 1 张最优卡牌
 */
export function runEnemyCommanderAI(state, actingUnit, events) {
  if (state.rules.includes('no_cards')) return false;
  const deck = state.enemyDeck;
  if (!deck || deck.hand.length === 0) return false;

  const candidates = [];

  for (let idx = 0; idx < deck.hand.length; idx++) {
    const inst = deck.hand[idx];
    const playability = getCardPlayability(state, inst, TEAM_ENEMY);
    if (!playability.playable) continue;

    const cardId = inst.cardId;
    for (const cid of playability.validCarrierIds) {
      const carrier = state.units.find((u) => u.id === cid);
      if (!carrier) continue;

      if (cardId === 'mana_focus' || cardId === 'elemental_surge' || cardId === 'shadow_ambush' || cardId === 'blood_rage') {
        if (carrier.attachedCards.some((ac) => ac.cardId === cardId)) continue;
        const readySpell = carrier.id === actingUnit.id && (carrier.sp >= carrier.maxSp || carrier.attachedCards.some((ac) => ac.cardId === 'chain_lightning'));
        candidates.push({ score: readySpell || cardId === 'shadow_ambush' || cardId === 'blood_rage' ? 96 : 75, idx, carrierId: cid, options: {} });
      } else if (cardId === 'chain_lightning' || cardId === 'arcane_missile' || cardId === 'dragon_dive' || cardId === 'dragon_breath' || cardId === 'soul_harvest' || cardId === 'frost_nova') {
        if (carrier.attachedCards.some((ac) => ac.cardId === cardId)) continue;
        candidates.push({
          score: carrier.id === actingUnit.id ? 92 : 70,
          idx,
          carrierId: cid,
          options: {},
        });
      } else if (cardId === 'war_cry' || cardId === 'war_anthem') {
        candidates.push({ score: 88, idx, carrierId: cid, options: {} });
      } else if (cardId === 'mana_siphon' && carrier.sp < carrier.maxSp) {
        candidates.push({ score: carrier.id === actingUnit.id ? 94 : 78, idx, carrierId: cid, options: {} });
      } else if (cardId === 'sanctum_blessing') {
        candidates.push({ score: 84, idx, carrierId: cid, options: {} });
      } else if (cardId === 'iron_fortress' || cardId === 'tactical_order' || cardId === 'wind_stride') {
        candidates.push({ score: carrier.id === actingUnit.id ? 80 : 68, idx, carrierId: cid, options: {} });
      } else if (cardId === 'shield_guard') {
        if (carrier.attachedCards.some((ac) => ac.cardId === 'shield_guard')) continue;
        const allies = getGuardTargetsForCarrier(state, carrier).sort(
          (a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.maxHp - b.maxHp
        );
        if (allies.length > 0) {
          candidates.push({
            score: 82,
            idx,
            carrierId: cid,
            options: { designatedTargetId: allies[0].id },
          });
        }
      } else if (cardId === 'sanctuary_ward') {
        const allies = getSanctuaryTargetsForCarrier(state, carrier).sort(
          (a, b) => a.hp / a.maxHp - b.hp / b.maxHp
        );
        if (allies.length > 0) {
          candidates.push({
            score: 78,
            idx,
            carrierId: cid,
            options: { designatedTargetId: allies[0].id },
          });
        }
      } else if (cardId === 'chrono_boost') {
        if (carrier.ct < 95) {
          candidates.push({
            score: 65 + Math.round(carrier.ct / 4),
            idx,
            carrierId: cid,
            options: {},
          });
        }
      } else if (cardId === 'quick_pivot') {
        const players = state.units
          .filter((u) => u.alive && u.team === TEAM_PLAYER)
          .sort((a, b) => manhattan(carrier, a) - manhattan(carrier, b));
        if (players.length > 0) {
          const desiredFacing = getFacingToward(carrier, players[0], carrier.facing);
          if (desiredFacing !== carrier.facing) {
            candidates.push({
              score: 60,
              idx,
              carrierId: cid,
              options: { targetPos: { x: carrier.x, y: carrier.y }, facing: desiredFacing },
            });
          }
        }
      }
    }
  }

  if (candidates.length === 0) return false;
  candidates.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const pick = candidates[0];
  const res = playCardForTeam(state, TEAM_ENEMY, pick.idx, pick.carrierId, pick.options);
  if (res.ok && res.event && events) {
    events.push(res.event);
  }
  return res.ok;
}

export function consumeAttachedCard(state, carrier, instanceId) {
  const idx = carrier.attachedCards.findIndex((ac) => ac.instanceId === instanceId);
  if (idx === -1) return null;
  const [removed] = carrier.attachedCards.splice(idx, 1);
  const deck = getDeckForTeam(state, carrier.team);
  if (deck) {
    deck.exhaust.push({ instanceId: removed.instanceId, cardId: removed.cardId });
  }
  return removed;
}

/**
 * 单位每次行动结束后，未消耗的附着卡扣减 1 次有效行动次数，归零则永久移入消耗区（不回池）
 */
export function decayUnitAttachedCards(state, unit, consumedIdsThisTurn) {
  const expired = [];
  const nextList = [];
  const deck = getDeckForTeam(state, unit.team);
  for (const ac of unit.attachedCards) {
    if (consumedIdsThisTurn.has(ac.instanceId)) {
      if (deck) {
        deck.exhaust.push({ instanceId: ac.instanceId, cardId: ac.cardId });
      }
      continue;
    }
    ac.remainingActions -= 1;
    if (ac.remainingActions <= 0) {
      expired.push(ac);
      if (deck) {
        deck.exhaust.push({ instanceId: ac.instanceId, cardId: ac.cardId });
      }
    } else {
      nextList.push(ac);
    }
  }
  unit.attachedCards = nextList;
  for (const ex of expired) {
    const cDef = CARDS[ex.cardId];
    state.logs.push({
      turn: state.turnCount,
      type: 'info',
      text: `⌛ ${unit.name} 身上的「${cDef?.name || ex.cardId}」有效行动次数耗尽，移入消耗区。`,
    });
  }
}

export function purgeDeadUnitCards(state, deadUnit) {
  if (!deadUnit.attachedCards || deadUnit.attachedCards.length === 0) return;
  const deck = getDeckForTeam(state, deadUnit.team);
  for (const ac of deadUnit.attachedCards) {
    if (deck) {
      deck.exhaust.push({ instanceId: ac.instanceId, cardId: ac.cardId });
    }
  }
  deadUnit.attachedCards = [];
}

/**
 * 统计剩余卡池内每种卡牌的张数与下一抽命中概率，供卡池界面展示
 */
export function getDeckProbabilitySummary(state, team = TEAM_PLAYER) {
  const deck = getDeckForTeam(state, team);
  if (!deck) return { totalRemaining: 0, groups: [], hand: [], exhaust: [] };

  const counts = {};
  for (const inst of deck.drawPile) {
    counts[inst.cardId] = (counts[inst.cardId] || 0) + 1;
  }
  const totalRemaining = deck.drawPile.length;
  const groups = Object.entries(counts)
    .map(([cardId, count]) => ({
      cardId,
      cardDef: CARDS[cardId],
      count,
      probabilityPct: totalRemaining > 0 ? Math.round((count / totalRemaining) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.cardId.localeCompare(b.cardId));

  return {
    totalRemaining,
    groups,
    hand: deck.hand,
    exhaust: deck.exhaust,
  };
}
