import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CT_COST,
  FACING,
  HIT_DIRECTION,
  INITIAL_COMMANDER_ENERGY,
  TEAM_ENEMY,
  TEAM_PLAYER,
  TERRAIN,
} from '../src/data/constants.js';
import {
  autoEquipForUnit,
  computeUnitStats,
  EQUIPMENT,
  isEquipmentAllowedForJob,
  JOBS,
} from '../src/data/jobs.js';
import { evaluateSynergies } from '../src/data/races.js';
import { STAGES } from '../src/data/stages.js';
import {
  getHitDirection,
  getReachableTiles,
  getShapeTiles,
  hasPassThroughEnemies,
  isZocProvider,
} from '../src/engine/grid.js';
import { predictUnitAction, selectDefaultTarget } from '../src/engine/ai.js';
import {
  discardHandCard,
  getCardPlayability,
  getCommanderSkillStatus,
  getDeckProbabilitySummary,
  playHandCard,
  useTargetCommanderSkill,
} from '../src/engine/cardsEngine.js';
import { advanceCT, createBattleState, getUnitSynergyBreakdown, stepOneTurn } from '../src/engine/combatEngine.js';

function createCustomTestState() {
  const stage = structuredClone(STAGES[1]); // 4v4 on 9x5
  stage.initialHand = ['chain_lightning', 'mana_focus', 'shield_guard', 'quick_pivot', 'chrono_boost'];
  // 把法师默认武器改为奥术雷杖以兼容闪电链与奥术飞弹
  const st = createBattleState(stage);
  return st;
}

test('1. 朝向判定与障碍物阻挡穿透箭', () => {
  const target = { x: 4, y: 2, facing: FACING.E };
  assert.equal(getHitDirection({ x: 6, y: 2 }, target, target.facing), HIT_DIRECTION.FRONT);
  assert.equal(getHitDirection({ x: 2, y: 2 }, target, target.facing), HIT_DIRECTION.BACK);
  assert.equal(getHitDirection({ x: 4, y: 0 }, target, target.facing), HIT_DIRECTION.SIDE);
  assert.equal(getHitDirection({ x: 5, y: 3 }, target, target.facing), HIT_DIRECTION.SIDE);

  const mockState = {
    cols: 9,
    rows: 5,
    terrain: { '3,2': TERRAIN.OBSTACLE },
  };
  const tiles = getShapeTiles(mockState, { x: 1, y: 2 }, { x: 2, y: 2 }, 'PIERCING_LINE', 4, FACING.E);
  assert.deepEqual(tiles, [{ x: 2, y: 2 }]);
});

test('2. FFTA 标准 CT 扣除（100 / 80 / 60）与控制跳过', () => {
  const state = createBattleState(STAGES[0]);
  const active = state.units.find((u) => u.id === state.activeUnitId);
  assert.ok(active);
  const watcher = state.units.find((u) => u.id !== active.id && u.alive);
  watcher.ct = 100;

  const ctBefore = active.ct;
  const plan = predictUnitAction(state, active.id);
  stepOneTurn(state);
  const expectedCost = plan.moved && plan.acted
    ? CT_COST.MOVE_AND_ACT
    : plan.moved || plan.acted
    ? CT_COST.SINGLE
    : CT_COST.WAIT;
  assert.equal(active.ct, Math.max(0, ctBefore - expectedCost));

  const nextActive = state.units.find((u) => u.id === state.activeUnitId);
  const anotherWatcher = state.units.find((u) => u.id !== nextActive.id && u.alive);
  anotherWatcher.ct = 105;
  nextActive.stunned = true;
  const beforeStunCt = nextActive.ct;
  stepOneTurn(state);
  assert.equal(nextActive.ct, Math.max(0, beforeStunCt - CT_COST.WAIT));
});

test('3. 跨回合叠卡：第1窗口贴闪电链(1x3) + 第2窗口贴魔力聚焦 -> 1x1 范围且伤害翻倍', () => {
  const state = createCustomTestState();
  const mage = state.units.find((u) => u.id === 'p_mage');
  const enemy = state.units.find((u) => u.id === 'e_wall');
  enemy.x = 5;
  enemy.y = 3;
  enemy.hp = 450;
  enemy.maxHp = 450;
  enemy.shield = 0;
  mage.x = 2;
  mage.y = 3;
  mage.mov = 0;
  state.playerEnergy.current = 8;

  // 窗口 1：贴闪电链（3费）
  const idxChain = state.playerDeck.hand.findIndex((c) => c.cardId === 'chain_lightning');
  assert.ok(idxChain >= 0);
  assert.equal(playHandCard(state, idxChain, mage.id).ok, true);

  let plan1 = predictUnitAction(state, mage.id);
  assert.equal(plan1.spec.id, 'chain_lightning');
  assert.equal(plan1.spec.shape, 'LINE_1X3');
  const dmgBeforeFocus = plan1.targets[0].amount;

  // 模拟进入下一个我方决策窗口
  state.cardsPlayedThisWindow = 0;

  // 窗口 2：贴魔力聚焦（3费）
  const idxFocus = state.playerDeck.hand.findIndex((c) => c.cardId === 'mana_focus');
  assert.ok(idxFocus >= 0);
  assert.equal(playHandCard(state, idxFocus, mage.id).ok, true);

  let plan2 = predictUnitAction(state, mage.id);
  assert.equal(plan2.spec.id, 'chain_lightning');
  assert.equal(plan2.spec.shape, 'SINGLE');
  assert.equal(plan2.coveredTiles.length, 1);
  assert.ok(plan2.targets[0].amount >= dmgBeforeFocus * 2.0);

  mage.ct = 999;
  advanceCT(state);
  const predictedDmg = plan2.targets[0].amount;
  const targetUnit = state.units.find((u) => u.id === plan2.targets[0].unitId);
  const hpBefore = targetUnit.hp;
  stepOneTurn(state);
  assert.equal(hpBefore - targetUnit.hp, predictedDmg);
  assert.equal(mage.attachedCards.length, 0);
});

test('4. 盾卫援护附着即进入警戒，并成功拦截敌方普通攻击', () => {
  const state = createCustomTestState();
  const warrior = state.units.find((u) => u.id === 'p_warrior');
  const mage = state.units.find((u) => u.id === 'p_mage');
  const dragoon = state.units.find((u) => u.id === 'p_dragoon');
  const timemage = state.units.find((u) => u.id === 'p_timemage');
  const enemySniper = state.units.find((u) => u.id === 'e_sniper');

  dragoon.alive = false;
  timemage.alive = false;
  warrior.x = 2;
  warrior.y = 3;
  mage.x = 1;
  mage.y = 3;
  mage.hp = 15;
  mage.reactionSkillId = 'counter_strike';
  enemySniper.x = 6;
  enemySniper.y = 3;
  enemySniper.mov = 0;
  enemySniper.sp = 0;

  const idxGuard = state.playerDeck.hand.findIndex((c) => c.cardId === 'shield_guard');
  assert.equal(
    playHandCard(state, idxGuard, warrior.id, { designatedTargetId: mage.id }).ok,
    true
  );

  enemySniper.ct = 999;
  advanceCT(state);
  const sniperPlan = predictUnitAction(state, enemySniper.id);
  const hitMage = sniperPlan.targets.find((t) => t.unitId === mage.id);
  assert.ok(hitMage);
  assert.equal(hitMage.interceptedByUnitId, warrior.id);

  const mageHpBefore = mage.hp;
  const warriorTotalBefore = warrior.hp + warrior.shield;
  stepOneTurn(state);

  assert.equal(mage.hp, mageHpBefore, '被保护的法师不应掉血');
  assert.ok(warrior.hp + warrior.shield < warriorTotalBefore, '战士应代为承受普攻伤害');
  assert.equal(warrior.attachedCards.length, 0, '援护卡触发后应消耗进 exhaust');
});

test('5. 瞬发指令（疾步换向 & 时计加速）即时生效并改变 CT 顺序', () => {
  const state = createBattleState(STAGES[0]);
  state.playerDeck.hand = [
    { instanceId: 'c_t1', cardId: 'chrono_boost' },
    { instanceId: 'c_t2', cardId: 'quick_pivot' },
  ];
  state.playerEnergy.current = 4;

  const cleric = state.units.find((u) => u.id === 'p_cleric');
  const assassin = state.units.find((u) => u.id === 'p_assassin');

  const ctBefore = cleric.ct;
  assert.equal(playHandCard(state, 0, cleric.id).ok, true);
  assert.equal(cleric.ct, ctBefore + 50);

  state.cardsPlayedThisWindow = 0;
  const ctAssBefore = assassin.ct;
  const shAssBefore = assassin.shield || 0;
  assert.equal(
    playHandCard(state, 0, assassin.id, { targetPos: { x: 2, y: 0 }, facing: FACING.S }).ok,
    true
  );
  assert.equal(assassin.x, 2);
  assert.equal(assassin.y, 0);
  assert.equal(assassin.facing, FACING.S);
  assert.equal(assassin.ct, ctAssBefore + 15);
  assert.equal(assassin.shield, shAssBefore + 15);
});

test('6. 附着卡 validActions 有效期衰减与载体阵亡手牌锁定', () => {
  const state = createCustomTestState();
  state.playerEnergy.current = 4;
  const mage = state.units.find((u) => u.id === 'p_mage');
  const idxFocus = state.playerDeck.hand.findIndex((c) => c.cardId === 'mana_focus');
  playHandCard(state, idxFocus, mage.id);
  assert.equal(mage.attachedCards[0].remainingActions, 2);

  mage.stunned = true;
  mage.ct = 999;
  advanceCT(state);
  stepOneTurn(state);
  assert.equal(mage.attachedCards[0].remainingActions, 1);

  mage.stunned = true;
  mage.ct = 999;
  advanceCT(state);
  stepOneTurn(state);
  assert.equal(mage.attachedCards.length, 0);
  assert.ok(state.playerDeck.exhaust.some((c) => c.cardId === 'mana_focus'));

  mage.alive = false;
  mage.hp = 0;
  const chainCard = state.playerDeck.hand.find((c) => c.cardId === 'chain_lightning');
  if (chainCard) {
    assert.equal(getCardPlayability(state, chainCard).playable, false);
  }
});

test('7. 关卡 3 纯械无卡解谜（11×5）：默认站位败北，解谜站位 0 卡全胜', () => {
  const puzzleStage = STAGES[2];

  const badState = createBattleState(puzzleStage);
  let guard = 0;
  while (badState.phase !== 'ENDED' && guard < 120) {
    stepOneTurn(badState);
    guard++;
  }
  assert.equal(badState.phase, 'ENDED');
  assert.equal(badState.winner, TEAM_ENEMY, '默认站位直接挂机应败北');

  const solvedPlayerUnits = puzzleStage.playerUnits.map((slot) => {
    const sol = puzzleStage.puzzleSolution[slot.templateId];
    return {
      ...slot,
      x: sol.x,
      y: sol.y,
      facing: sol.facing,
      equipmentIds: sol.weaponId ? [sol.weaponId] : undefined,
    };
  });
  const goodState = createBattleState(puzzleStage, { playerUnits: solvedPlayerUnits });
  guard = 0;
  while (goodState.phase !== 'ENDED' && guard < 120) {
    stepOneTurn(goodState);
    guard++;
  }
  assert.equal(goodState.phase, 'ENDED');
  assert.equal(goodState.winner, TEAM_PLAYER, '解谜阵型应实现 0 卡全自动胜利');
});

test('8. 战斗事件载荷完整性：ACTION_CAST、DAMAGE.hpAfter 与 ARCANE_MISSILE', () => {
  const state = createCustomTestState();
  state.playerEnergy.current = 3;
  const mage = state.units.find((u) => u.id === 'p_mage');
  state.playerDeck.hand.push({ instanceId: 'c_test_m', cardId: 'arcane_missile' });
  playHandCard(state, state.playerDeck.hand.length - 1, mage.id);

  mage.ct = 999;
  advanceCT(state);
  const res = stepOneTurn(state);
  assert.equal(res.ok, true);

  const castEv = res.events.find((e) => e.type === 'ACTION_CAST');
  assert.ok(castEv && castEv.from && castEv.targets.length > 0);
  const dmgEv = res.events.find((e) => e.type === 'DAMAGE');
  assert.ok(dmgEv && typeof dmgEv.hpAfter === 'number');
  const missileEv = res.events.find((e) => e.type === 'ARCANE_MISSILE');
  assert.ok(missileEv && missileEv.from && missileEv.to);
});

test('9. 部队整备转职（10职业）与三槽配装 + 种族亲和', () => {
  const stage = structuredClone(STAGES[1]);
  const customPlayers = stage.playerUnits.map((slot) => {
    if (slot.templateId === 'p_warrior') {
      return {
        ...slot,
        jobId: 'spellblade', // 人类亲和魔剑士
        equipmentIds: ['rune_saber', 'arcane_robe', 'light_boots'],
        activeSkillId: 'thunder_slash',
        passiveSkillId: 'arcane_blade',
        reactionSkillId: 'spell_counter',
      };
    }
    return slot;
  });

  const state = createBattleState(stage, { playerUnits: customPlayers });
  const converted = state.units.find((u) => u.id === 'p_warrior');
  assert.equal(converted.jobId, 'spellblade');
  assert.equal(converted.name, '雷欧（魔剑）');
  assert.equal(converted.passiveSkillId, 'arcane_blade');
  assert.equal(converted.reactionSkillId, 'spell_counter');

  const expected = computeUnitStats(
    'spellblade',
    ['rune_saber', 'arcane_robe', 'light_boots'],
    {},
    { raceId: 'human', passiveSkillId: 'arcane_blade', synergyBonus: state.synergies.player.combined }
  ).total;
  assert.equal(converted.maxHp, expected.hp);
  assert.equal(converted.mag, expected.mag);
  assert.equal(converted.spd, expected.spd);

  const allCards = [...state.playerDeck.hand, ...state.playerDeck.drawPile].map((c) => c.cardId);
  assert.ok(allCards.includes('mana_focus'));
  assert.ok(allCards.includes('elemental_surge'));
});

test('10. 牌库精简勾选：关闭指定来源卡牌后不再进入手牌或牌库', () => {
  const stage = structuredClone(STAGES[0]);
  const customPlayers = stage.playerUnits.map((slot) => {
    if (slot.templateId === 'p_warrior') {
      return {
        ...slot,
        disabledCardSources: ['eq:knight_shield:shield_guard:0', 'eq:knight_shield:shield_guard:1'],
      };
    }
    return slot;
  });

  const state = createBattleState(stage, { playerUnits: customPlayers });
  const allDeckCards = [
    ...state.playerDeck.hand,
    ...state.playerDeck.drawPile,
  ].map((c) => c.cardId);

  assert.equal(allDeckCards.includes('shield_guard'), false, '关闭骑士盾两张盾卫援护后不应进入卡池');
});

test('11. 敌方牌库与敌方统帅 AI 自动出牌及回合末抽牌', () => {
  const state = createBattleState(STAGES[0]);
  assert.ok(state.enemyDeck.hand.length > 0);
  assert.ok(state.enemyDeck.drawPile.length > 0);

  const enemyAssassin = state.units.find((u) => u.id === 'e_assassin');
  enemyAssassin.ct = 999;
  advanceCT(state);

  const res = stepOneTurn(state);
  assert.equal(res.ok, true);
  assert.ok(res.events.some((e) => e.type === 'CARD_PLAY' && e.team === TEAM_ENEMY));
  assert.ok(res.events.some((e) => e.type === 'DRAW_CARD' && e.team === TEAM_ENEMY));
});

test('12. 统帅能量积累（行动+1/受击+1）、每轮限用1张与一次性消耗不回池', () => {
  const state = createBattleState(STAGES[0]);
  assert.equal(state.playerEnergy.current, INITIAL_COMMANDER_ENERGY);

  // 打出第 1 张 1 费牌后，同窗口不能再打第 2 张
  const hand0Cost = state.playerDeck.hand[0].cardId === 'shield_guard' ? 0 : 1;
  const shieldCardIdx = state.playerDeck.hand.findIndex((c) => c.cardId === 'shield_guard');
  assert.equal(
    playHandCard(state, shieldCardIdx >= 0 ? shieldCardIdx : hand0Cost, 'p_warrior', { designatedTargetId: 'p_mage' }).ok,
    true
  );
  assert.equal(state.cardsPlayedThisWindow, 1);

  const secondCheck = getCardPlayability(state, state.playerDeck.hand[0]);
  assert.equal(secondCheck.playable, false, '每轮限用 1 张应禁止同窗口连续出第 2 张');

  // 执行我方行动 -> 能量 +1；抽 1 张牌，drawPile 减少 1
  const drawLenBefore = state.playerDeck.drawPile.length;
  const pUnit = state.units.find((u) => u.team === TEAM_PLAYER && u.alive);
  pUnit.ct = 999;
  advanceCT(state);
  const energyBeforeAction = state.playerEnergy.current;
  stepOneTurn(state);
  assert.ok(state.playerEnergy.current >= energyBeforeAction + 1, '我方单位行动完应至少 +1 费');
  assert.equal(state.playerDeck.drawPile.length, drawLenBefore - 1);

  // 确认瞬发卡进 exhaust 不回 drawPile
  state.playerDeck.hand.push({ instanceId: 'c_ex_test', cardId: 'chrono_boost' });
  state.cardsPlayedThisWindow = 0;
  state.playerEnergy.current = 3;
  const exhaustBefore = state.playerDeck.exhaust.length;
  assert.equal(playHandCard(state, state.playerDeck.hand.length - 1, 'p_cleric').ok, true);
  assert.equal(state.playerDeck.exhaust.length, exhaustBefore + 1);
});

test('13. 被动槽（二刀流双段伤害）与受击反应槽（近战反击 & 魔力护盾 & 时间回溯）', () => {
  const state = createBattleState(STAGES[0]);
  const ninja = state.units.find((u) => u.id === 'p_assassin');
  const eVanguard = state.units.find((u) => u.id === 'e_vanguard');
  // 清理周围使忍者直接普攻敌方圣骑，并关闭圣骑正面被动以外影响观察反击
  state.units.forEach((u) => {
    if (u.id !== ninja.id && u.id !== eVanguard.id) u.alive = false;
  });
  ninja.x = 4;
  ninja.y = 2;
  ninja.sp = 0;
  eVanguard.x = 5;
  eVanguard.y = 2;
  eVanguard.facing = FACING.W;
  eVanguard.shield = 0;
  eVanguard.reactionSkillId = 'counter_strike';

  ninja.ct = 999;
  advanceCT(state);
  const res = stepOneTurn(state);
  const dmgToEnemy = res.events.filter((e) => e.type === 'DAMAGE' && e.unitId === eVanguard.id);
  assert.equal(dmgToEnemy.length, 2, '忍者被动【二刀流】普攻应打出 2 段伤害');

  const reactionEv = res.events.find((e) => e.type === 'REACTION_TRIGGER' && e.unitId === eVanguard.id);
  assert.ok(reactionEv, '受击方【近战反击】应在存活时触发');
  assert.ok(ninja.hp < ninja.maxHp, '忍者应受到近战反击伤害');
});

test('14. 龙骑苍穹跳跃（滞空免疫 + 下回合天降坠击）与时魔重力迟滞（-35 CT）', () => {
  const state = createBattleState(STAGES[1]);
  const dragoon = state.units.find((u) => u.id === 'p_dragoon');
  const wall = state.units.find((u) => u.id === 'e_wall');
  const timemage = state.units.find((u) => u.id === 'p_timemage');

  dragoon.sp = dragoon.maxSp;
  dragoon.x = 2;
  dragoon.y = 2;
  wall.x = 3;
  wall.y = 2;
  wall.shield = 0;

  dragoon.ct = 999;
  advanceCT(state);
  const launchRes = stepOneTurn(state);
  assert.ok(launchRes.events.some((e) => e.type === 'JUMP_LAUNCH'));
  assert.ok(dragoon.airborne, '龙骑应进入滞空状态');
  const lockedTarget = state.units.find((u) => u.id === dragoon.airborne.targetUnitId);
  assert.ok(lockedTarget, '龙骑应锁定一个地面敌军');
  lockedTarget.shield = 0;

  // 确认敌方不会选中滞空状态的龙骑为目标
  state.units.forEach((u) => {
    if (u.team === TEAM_PLAYER && u.id !== dragoon.id) u.alive = false;
  });
  const wallPlanWhileAirborne = predictUnitAction(state, wall.id);
  assert.equal(wallPlanWhileAirborne.targets.length, 0, '滞空单位应免疫地面锁定');

  // 龙骑下回合行动触发坠击落地
  dragoon.ct = 999;
  advanceCT(state);
  const targetHpBefore = lockedTarget.hp;
  const landRes = stepOneTurn(state);
  assert.ok(landRes.events.some((e) => e.type === 'SKY_LANDING'));
  assert.equal(dragoon.airborne, null, '坠击后应返回地面');
  assert.ok(lockedTarget.hp < targetHpBefore, '坠击应对锁定目标造成重击伤害');

  // 时魔导重力迟滞削减 CT（隔离只留 wall 在场以确保命中它）
  state.units.forEach((u) => {
    if (u.team === TEAM_ENEMY && u.id !== wall.id) u.alive = false;
  });
  wall.alive = true;
  wall.hp = wall.maxHp;
  timemage.alive = true;
  timemage.sp = timemage.maxSp;
  timemage.x = 1;
  timemage.y = 2;
  wall.ct = 80;
  timemage.ct = 999;
  advanceCT(state);
  stepOneTurn(state);
  assert.ok(wall.ct <= 45, '时魔导重力迟滞应削减目标 35 CT');
});

test('15. 5种族 × 4派系自走棋羁绊生效与卡池概率统计', () => {
  const syn = evaluateSynergies([
    { raceId: 'dragonkin', jobId: 'dragoon' },
    { raceId: 'dragonkin', jobId: 'paladin' },
    { raceId: 'arcane_kin', jobId: 'black_mage' },
    { raceId: 'arcane_kin', jobId: 'spellblade' },
  ]);
  assert.ok(syn.combined.hpPct >= 0.12, '2龙裔应提供 +12% HP');
  assert.ok(syn.combined.startShield >= 25, '2重装先锋应提供开局 +25 护盾');
  assert.ok(syn.combined.magPct >= 0.2, '2秘法裔+2元素魔导应叠加 MAG 加成');

  const state = createBattleState(STAGES[0]);
  const summary = getDeckProbabilitySummary(state, TEAM_PLAYER);
  assert.equal(summary.totalRemaining, state.playerDeck.drawPile.length);
  const sumPct = summary.groups.reduce((s, g) => s + g.probabilityPct, 0);
  assert.ok(Math.abs(sumPct - 100) < 0.5, '卡池剩余概率之和应约等于 100%');
});

test('16. 自走棋索敌锁定（lockedTargetId）：站桩对决不位移，常规技能/增益卡不转火，仅少数专属脱锁重选', () => {
  const state = createBattleState(STAGES[0]);
  const warrior = state.units.find((u) => u.id === 'p_warrior');
  const e1 = state.units.find((u) => u.team === TEAM_ENEMY);
  const e2 = state.units.filter((u) => u.team === TEAM_ENEMY)[1];
  assert.ok(warrior && e1 && e2);

  state.units.forEach((u) => {
    if (u.id !== warrior.id && u.id !== e1.id && u.id !== e2.id) u.alive = false;
  });

  warrior.x = 3;
  warrior.y = 2;
  warrior.sp = 0;
  warrior.maxSp = 5;
  e1.x = 4;
  e1.y = 2;
  e1.facing = FACING.E; // 即使背面被另外空位包围，锁敌后原地能打就绝不多余绕后位移
  e1.hp = 260;
  e1.maxHp = 260;
  e1.shield = 0;
  // 第 1 回合先将 e2 放远至攻击范围之外，确保战士第 1 次普攻确定性锁定 e1
  e2.x = 8;
  e2.y = 4;
  e2.hp = 260;
  e2.maxHp = 260;
  e2.shield = 0;

  // 第 1 次普攻命中 e1，建立锁定且原地站桩不位移
  warrior.ct = 999;
  advanceCT(state);
  const firstPlan = predictUnitAction(state, warrior.id);
  assert.equal(firstPlan.moved, false, '原地即可攻击到锁定目标时不应多余位移');
  stepOneTurn(state);
  assert.equal(warrior.lockedTargetId, e1.id, '普攻后应锁定 e1');

  // 将残血 5 HP 的 e2 贴近战士身旁，战士无论普攻还是施放常规主动技(圣光剑)均应持续集火 e1 且不位移
  e2.x = 3;
  e2.y = 3;
  e2.hp = 5;
  e1.hp = 200;
  warrior.sp = 0;
  const lockedPlan = predictUnitAction(state, warrior.id);
  assert.equal(lockedPlan.moved, false, '锁敌状态下原地能攻击目标时绝不走位');
  assert.ok(
    lockedPlan.targets.some((t) => t.unitId === e1.id),
    '锁定态下应持续攻击 e1，而不是转火旁边 5 血的 e2'
  );

  // 对战士打出常规加速卡 chrono_boost 不应清除锁定
  warrior.equipmentIds.push('pocket_watch');
  state.playerDeck.hand = [
    { instanceId: 'c_boost', cardId: 'chrono_boost' },
    { instanceId: 'c_order', cardId: 'tactical_order' },
  ];
  state.playerEnergy.current = 4;
  state.cardsPlayedThisWindow = 0;
  assert.equal(playHandCard(state, 0, warrior.id).ok, true);
  assert.equal(warrior.lockedTargetId, e1.id, '常规增益卡牌 chrono_boost 不应打断现有锁定');

  // 施放常规主动技能 holy_blade 同样不清除锁定，直到分出胜负或使用脱锁技能
  warrior.sp = warrior.maxSp;
  warrior.ct = 999;
  advanceCT(state);
  stepOneTurn(state);
  assert.equal(warrior.lockedTargetId, e1.id, '常规主动技能施放后仍应专注同一锁定目标');

  // 使用显式带 resetsTarget 的「战术号令」才重置锁敌并转火旁边残血 e2
  state.cardsPlayedThisWindow = 0;
  assert.equal(playHandCard(state, 0, warrior.id).ok, true);
  assert.equal(warrior.lockedTargetId, null, '战术号令应重置索敌锁定');

  warrior.sp = 0;
  const unlockedPlan = predictUnitAction(state, warrior.id);
  assert.equal(unlockedPlan.targets[0]?.unitId, e2.id, '重置锁定后就近接敌应优先斩杀同距残血 e2');
});

test('17. 一键自动配装（autoEquipForUnit）：全职业合法性、槽位唯一性与主武器保障', () => {
  for (const jobId of Object.keys(JOBS)) {
    const eqIds = autoEquipForUnit({ jobId });
    assert.ok(eqIds.length >= 2, `${jobId} 自动配装应至少装备主武器与饰品/副手`);
    const slots = new Set();
    for (const eid of eqIds) {
      const eq = EQUIPMENT[eid];
      assert.ok(eq, `${eid} 必须是合法装备`);
      assert.equal(isEquipmentAllowedForJob(eid, jobId), true, `${eid} 必须允许 ${jobId} 穿戴`);
      assert.equal(slots.has(eq.slot), false, `${jobId} 自动配装槽位 ${eq.slot} 不得重复`);
      slots.add(eq.slot);
    }
    assert.equal(slots.has('weapon'), true, `${jobId} 自动配装必须包含武器`);
  }
});

test('18. 11×5 棋盘与射程梯队（弓 > 法杖 > 枪 > 近战）及远程风筝站位', () => {
  const st = createBattleState(STAGES[0]);
  assert.equal(st.cols, 11);
  assert.equal(st.rows, 5);

  const bowRng = computeUnitStats('sniper', ['hunters_bow']).total.rng;
  const windBowRng = computeUnitStats('sniper', ['wind_longbow']).total.rng;
  const staffRng = computeUnitStats('black_mage', ['star_staff']).total.rng;
  const lanceRng = computeUnitStats('dragoon', ['dragon_lance']).total.rng;
  const swordRng = computeUnitStats('paladin', ['iron_broadsword']).total.rng;
  assert.ok(bowRng > windBowRng && windBowRng > staffRng && staffRng > lanceRng && lanceRng > swordRng,
    `射程应严格满足 猎鹰弓(${bowRng}) > 疾风弓(${windBowRng}) > 法杖(${staffRng}) > 龙骑长枪(${lanceRng}) > 近战剑(${swordRng})`);

  const archer = st.units.find((u) => u.id === 'p_archer');
  const mage = st.units.find((u) => u.id === 'p_mage');
  const enemy = st.units.find((u) => u.id === 'e_vanguard');

  // 隔离测试：远程站在安全距离外不会主动冲到敌人贴脸格
  st.units.forEach((u) => {
    if (u.id !== archer.id && u.id !== mage.id && u.id !== enemy.id) u.alive = false;
  });
  enemy.x = 6;
  enemy.y = 2;
  enemy.facing = FACING.E; // 即使背面朝向可移动侧，远程也应优先守在安全距离输出
  archer.x = 1;
  archer.y = 2;
  archer.sp = 0;
  mage.x = 2;
  mage.y = 1;
  mage.sp = 0;

  const archerPlan = predictUnitAction(st, archer.id);
  assert.equal(archerPlan.spec.weaponStyle, 'bow');
  assert.equal(archerPlan.spec.damageType, 'PHYSICAL');
  assert.ok(
    Math.abs(archerPlan.moveTo.x - enemy.x) + Math.abs(archerPlan.moveTo.y - enemy.y) >= 4,
    '狙击手应保持远距离狙击，绝不贴脸近战'
  );

  const magePlan = predictUnitAction(st, mage.id);
  assert.equal(magePlan.spec.weaponStyle, 'staff');
  assert.equal(magePlan.spec.damageType, 'MAGICAL');
  assert.ok(
    Math.abs(magePlan.moveTo.x - enemy.x) + Math.abs(magePlan.moveTo.y - enemy.y) >= 3,
    '黑魔导士法杖普攻应发射魔力弹并保持安全距离，绝不贴脸肉搏'
  );
});

test('19. 战棋阻挡体系：友军借道通过、圣骑/斗士 ZOC 拦截绕后、忍者影步穿人', () => {
  const state = createBattleState(STAGES[0]);
  const warrior = state.units.find((u) => u.id === 'p_warrior');
  const fighter = state.units.find((u) => u.id === 'p_mage');
  const enemyTank = state.units.find((u) => u.id === 'e_vanguard');
  const enemyMonk = state.units.find((u) => u.id === 'e_assassin');
  const ninja = state.units.find((u) => u.id === 'p_assassin');

  state.units.forEach((u) => {
    if (![warrior.id, fighter.id, enemyTank.id, enemyMonk.id, ninja.id].includes(u.id)) {
      u.alive = false;
    }
  });

  // (a) 友军可借道通过但不能停在同一格
  warrior.x = 2;
  warrior.y = 2;
  warrior.mov = 3;
  fighter.x = 3;
  fighter.y = 2;
  enemyTank.x = 9;
  enemyTank.y = 4;
  enemyMonk.x = 9;
  enemyMonk.y = 0;
  ninja.x = 0;
  ninja.y = 0;

  const wTiles = getReachableTiles(state, warrior);
  assert.equal(wTiles.some((t) => t.x === 3 && t.y === 2), false, '不可停在友军同一格');
  assert.equal(wTiles.some((t) => t.x === 4 && t.y === 2), true, '应可借道穿过 (3,2) 友军格到达 (4,2)');

  // (b) 敌方斗士（普通近战）受到我方圣骑 ZOC 阻止借道绕过
  assert.equal(isZocProvider(warrior), true);
  enemyMonk.jobId = 'fighter';
  enemyMonk.mov = 4;
  enemyMonk.x = 3;
  enemyMonk.y = 1; // 与 (2,2) 圣骑相邻仅 2 步，(2,1) 在圣骑正上方属于 ZOC 区域
  warrior.x = 2;
  warrior.y = 2;
  fighter.x = 0;
  fighter.y = 4;
  const zocTiles = getReachableTiles(state, enemyMonk);
  // 踏入 (2,1) 进入 ZOC 后不能继续向左绕道到 (1,1)
  assert.equal(zocTiles.some((t) => t.x === 2 && t.y === 1), true, '可以踏入 ZOC 格准备接战');
  // 从 (3,1) 绕道走 y=0 顶路 (3,0)->(2,0)->(1,0) 不经过 ZOC 仍可达；但经由 (2,1)->(1,1) 的 ZOC 路径应被拦截
  const directThruZoc = zocTiles.find((t) => t.x === 1 && t.y === 1);
  assert.ok(!directThruZoc || !directThruZoc.path.some((p) => p.x === 2 && p.y === 1), '踏入 ZOC 格后不得继续通过该格绕向身后');

  // (c) 忍者【影步穿人】无视敌方单位占格及 ZOC 直接切后
  assert.equal(hasPassThroughEnemies(ninja), true);
  ninja.x = 4;
  ninja.y = 2;
  ninja.mov = 4;
  enemyTank.x = 5;
  enemyTank.y = 2;
  const ninjaTiles = getReachableTiles(state, ninja);
  assert.equal(ninjaTiles.some((t) => t.x === 6 && t.y === 2), true, '忍者应无视 (5,2) 敌方坦克与 ZOC 穿行到其身后 (6,2)');
});

test('20. 法典牌源（血脉/职阶/器物/共鸣）多来源牌库与新卡牌机制', () => {
  const state = createBattleState(STAGES[0]);
  const allDeckCards = [...state.playerDeck.hand, ...state.playerDeck.drawPile];
  const cardIds = allDeckCards.map((c) => c.cardId);

  // 种族卡（人类 tactical_order / 精灵 wind_stride / 秘法裔 mana_siphon）、职业卡（shadow_ambush/iron_fortress）、羁绊卡（SYNERGY）
  assert.ok(cardIds.includes('tactical_order'), '人类单位应为卡池贡献战术号令');
  assert.ok(cardIds.includes('mana_siphon'), '秘法裔单位应为卡池贡献魔力虹吸');
  assert.ok(cardIds.includes('shadow_ambush'), '忍者/狙击手应为卡池贡献暗影奇袭');
  assert.ok(
    allDeckCards.some((c) => c.sourceCategory === 'SYNERGY'),
    '2人类 + 2精灵 + 2暗影游侠等激活羁绊应注入 SYNERGY 赠卡'
  );

  // 测试魔力虹吸 +2 SP、战吼破阵全队 CT+护盾、暗影奇袭强制背击
  state.playerEnergy.current = 6;
  const mage = state.units.find((u) => u.id === 'p_mage');
  const warrior = state.units.find((u) => u.id === 'p_warrior');
  const archer = state.units.find((u) => u.id === 'p_archer');
  mage.sp = 0;

  state.playerDeck.hand = [
    { instanceId: 'c_siphon', cardId: 'mana_siphon' },
    { instanceId: 'c_warcry', cardId: 'war_cry' },
    { instanceId: 'c_ambush', cardId: 'shadow_ambush' },
  ];
  state.cardsPlayedThisWindow = 0;
  assert.equal(playHandCard(state, 0, mage.id).ok, true);
  assert.equal(mage.sp, 2, '魔力虹吸应立刻 +2 SP');

  const ctBefore = archer.ct;
  const shBefore = archer.shield || 0;
  state.cardsPlayedThisWindow = 0;
  assert.equal(playHandCard(state, 0, warrior.id).ok, true);
  assert.equal(archer.ct, ctBefore + 15, '战吼破阵应全队 +15 CT');
  assert.equal(archer.shield, shBefore + 20, '战吼破阵应全队 +20 护盾');

  state.cardsPlayedThisWindow = 0;
  assert.equal(playHandCard(state, 0, archer.id).ok, true);
  const eVanguard = state.units.find((u) => u.id === 'e_vanguard');
  eVanguard.x = archer.x + 3;
  eVanguard.y = archer.y;
  eVanguard.facing = FACING.W; // 正面朝向狙击手
  const planAmbush = predictUnitAction(state, archer.id);
  assert.equal(planAmbush.targets[0]?.hitDir, HIT_DIRECTION.BACK, '暗影奇袭即使正面射击也应强制视作背击');
});

test('21. 四槽靴子装备、22职业自动配装、不屈怒火免死与单角色羁绊明细', () => {
  // 1. 22个玩家职业均可合法四槽自动配装（主手 + 靴子必备）
  assert.equal(Object.keys(JOBS).length, 22, '应共有 22 个玩家可转职职业');
  for (const jobId of Object.keys(JOBS)) {
    const eqs = autoEquipForUnit(jobId);
    assert.ok(eqs.length >= 3, `${jobId} 至少配出 3~4 槽装备`);
    const slots = eqs.map((eid) => EQUIPMENT[eid]?.slot);
    assert.ok(slots.includes('weapon'), `${jobId} 必须配备主手武器`);
    assert.ok(slots.includes('boots'), `${jobId} 必须配备靴子槽装备`);
    assert.equal(new Set(slots).size, slots.length, `${jobId} 四槽唯一不重复`);
    for (const eid of eqs) {
      assert.equal(isEquipmentAllowedForJob(eid, jobId), true);
    }
  }

  // 2. 第 4 关可开局验证新职业（狂战/死灵/诗人/炼金）与不屈怒火致命免死
  const bossStage = STAGES.find((s) => s.id === 'stage_4_boss_wyrm');
  assert.ok(bossStage, '第 4 关 Boss 关卡应存在');
  const st = createBattleState(bossStage);
  const zerk = st.units.find((u) => u.id === 'p_berserker');
  const wyrm = st.units.find((u) => u.id === 'e_boss_wyrm');
  assert.ok(zerk && wyrm);
  assert.ok(getUnitSynergyBreakdown(st, zerk).length > 0, '狂战士应能查出开局生效羁绊明细');

  // 让狂战士低血量面对高伤攻击，触发一次不屈怒火保底 1 HP + 45 护盾
  zerk.hp = 5;
  zerk.shield = 0;
  zerk.x = 8;
  zerk.y = 2;
  wyrm.x = 9;
  wyrm.y = 2;
  wyrm.ct = 999;
  st.units.forEach((u) => {
    if (u.id !== zerk.id && u.id !== wyrm.id) u.alive = false;
  });
  advanceCT(st);
  const res = stepOneTurn(st);
  assert.equal(res.ok, true);
  assert.equal(zerk.alive, true, '狂战士首次致命伤应由不屈怒火保命');
  assert.equal(zerk.hp >= 1, true);
  assert.ok(res.events.some((e) => e.type === 'REACTION_TRIGGER' && e.reactionId === 'undying_rage'));
});

test('22. Boss 与怪物机制：赤焰古龙免疫击退与ZOC、哥布林自爆亡语与第4关完整推演', () => {
  const bossStage = STAGES.find((s) => s.id === 'stage_4_boss_wyrm');
  const st = createBattleState(bossStage);
  const wyrm = st.units.find((u) => u.id === 'e_boss_wyrm');
  const warrior = st.units.find((u) => u.id === 'p_warrior');
  assert.equal(wyrm.isBoss, true);
  assert.equal(wyrm.immuneKnockback, true);
  assert.equal(isZocProvider(wyrm), true, 'Boss 古龙应提供 ZOC 控制区');

  // 测试 Boss 免疫击退（用斗士斗气冲击攻击）
  warrior.jobId = 'fighter';
  warrior.activeSkillId = 'aura_blast';
  warrior.sp = warrior.maxSp;
  warrior.x = wyrm.x - 1;
  warrior.y = wyrm.y;
  warrior.ct = 999;
  const origX = wyrm.x;
  st.units.forEach((u) => {
    if (u.id !== warrior.id && u.id !== wyrm.id) u.alive = false;
  });
  advanceCT(st);
  const kbRes = stepOneTurn(st);
  assert.equal(wyrm.x, origX, '赤焰古龙 Boss 受到击退技不应改变位置');
  assert.ok(kbRes.events.some((e) => e.type === 'STATUS_NOTE'), '应抛出免疫击退提示事件');

  // 测试哥布林爆破手阵亡触发自爆火药桶
  const st2 = createBattleState(STAGES[0]);
  const sapper = st2.units.find((u) => u.id === 'e_sapper');
  const pFront = st2.units.find((u) => u.id === 'p_warrior');
  assert.ok(sapper && pFront);
  sapper.x = 4;
  sapper.y = 2;
  sapper.hp = 1;
  sapper.shield = 0;
  pFront.x = 3;
  pFront.y = 2;
  pFront.shield = 0;
  const hpBefore = pFront.hp;
  pFront.ct = 999;
  advanceCT(st2);
  const boomRes = stepOneTurn(st2);
  if (!sapper.alive) {
    assert.ok(boomRes.events.some((e) => e.type === 'GOBLIN_BOOM'), '哥布林阵亡应触发自爆事件');
    assert.ok(pFront.hp < hpBefore, '自爆应对邻近我方单位造成伤害');
  }

  // 验证第 4 关 Boss 战完整自动推进至结束不抛异常
  const fullBoss = createBattleState(bossStage);
  let safety = 0;
  while (fullBoss.phase !== 'ENDED' && safety < 140) {
    stepOneTurn(fullBoss);
    safety++;
  }
  assert.ok(safety > 0);
});

test('23. 弃牌机制与弃牌型统帅技能：魔能熔解返费 & 战术重抽滤牌', () => {
  // (a) 魔能熔解：弃 3 费牌返 2 费，不占出牌次数，且每轮仅触发 1 次
  const st1 = createBattleState(STAGES[0], { commanderSkillId: 'arcane_smelt' });
  st1.playerEnergy.current = 1;
  st1.playerDeck.hand = [
    { instanceId: 'd1', cardId: 'chain_lightning' }, // 3费 -> ceil(3/2)=2
    { instanceId: 'd2', cardId: 'shield_guard' },    // 1费
  ];
  const exhaustBefore = st1.playerDeck.exhaust.length;
  const r1 = discardHandCard(st1, 0);
  assert.equal(r1.ok, true);
  assert.equal(r1.skillTriggered, true);
  assert.equal(r1.energyGained, 2, '弃 3 费牌应触发魔能熔解返还 2 费');
  assert.equal(st1.playerEnergy.current, 3);
  assert.equal(st1.cardsPlayedThisWindow, 0, '弃牌绝不占用本轮出牌次数');
  assert.equal(st1.playerDeck.exhaust.length, exhaustBefore + 1);

  // 同窗口再次弃牌：仍能弃入消耗区，但不再二次触发魔能熔解
  const r2 = discardHandCard(st1, 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.skillTriggered, false);
  assert.equal(r2.energyGained, 0);

  // (b) 战术重抽：弃 3 费牌立刻补抽 1 张并额外 +1 能量
  const st2 = createBattleState(STAGES[0], { commanderSkillId: 'tactical_cycle' });
  st2.playerEnergy.current = 1;
  st2.playerDeck.hand = [{ instanceId: 'tc1', cardId: 'chain_lightning' }]; // 3费
  const pileBefore = st2.playerDeck.drawPile.length;
  const rc = discardHandCard(st2, 0);
  assert.equal(rc.ok, true);
  assert.equal(rc.skillTriggered, true);
  assert.ok(rc.drewCard, '应从卡池补抽 1 张牌');
  assert.equal(st2.playerDeck.hand.length, 1);
  assert.equal(st2.playerDeck.drawPile.length, pileBefore - 1);
  assert.equal(rc.energyGained, 1, '弃 3 费牌触发战术重抽应额外 +1 费');
});

test('24. 指向型统帅技能：铁血号令（+35 CT 清锁敌）& 燃血铸能（卖血+2费+同轮连打2卡+20%伤）', () => {
  // (a) 铁血号令
  const st1 = createBattleState(STAGES[0], { commanderSkillId: 'iron_command' });
  st1.playerEnergy.current = 2;
  const archer = st1.units.find((u) => u.id === 'p_archer');
  archer.lockedTargetId = 'e_vanguard';
  const ctBefore = archer.ct;
  const icRes = useTargetCommanderSkill(st1, archer.id);
  assert.equal(icRes.ok, true);
  assert.equal(st1.playerEnergy.current, 0);
  assert.equal(archer.ct, ctBefore + 35);
  assert.equal(archer.lockedTargetId, null, '铁血号令应重置旧锁敌');

  // (b) 燃血铸能：扣 12% MaxHP（不致死）、+2 费、+20% 伤、同轮可连打 2 张牌
  const st2 = createBattleState(STAGES[0], { commanderSkillId: 'blood_pact' });
  st2.playerEnergy.current = 2;
  const warrior = st2.units.find((u) => u.id === 'p_warrior');
  const mage = st2.units.find((u) => u.id === 'p_mage');
  const hpBefore = warrior.hp;
  const bpStatus = getCommanderSkillStatus(st2);
  assert.equal(bpStatus.available, true);

  const bpRes = useTargetCommanderSkill(st2, warrior.id);
  assert.equal(bpRes.ok, true);
  assert.ok(warrior.hp < hpBefore && warrior.hp >= 1, '燃血铸能应扣除血量但不致死');
  assert.equal(st2.playerEnergy.current, 4, '应 +2 能量');
  assert.equal(st2.extraCardsAllowedThisWindow, 1);
  assert.equal(warrior.bloodPactBonus, true);

  // 同轮连打 2 张牌验证
  st2.playerDeck.hand = [
    { instanceId: 'bp_c1', cardId: 'tactical_order' }, // 1费
    { instanceId: 'bp_c2', cardId: 'mana_siphon' },    // 1费
  ];
  assert.equal(playHandCard(st2, 0, warrior.id).ok, true, '第 1 张牌可打出');
  assert.equal(getCardPlayability(st2, st2.playerDeck.hand[0]).playable, true, '燃血铸能后同窗口第 2 张牌仍可打出');
  assert.equal(playHandCard(st2, 0, mage.id).ok, true, '第 2 张牌连打成功');
});

test('25. 职业差异化索敌策略与布阵期默认目标判定（最近 / 最远 / 残血 / 强敌）', () => {
  const st = createBattleState(STAGES[0]);
  const paladin = st.units.find((u) => u.id === 'p_warrior');
  const sniper = st.units.find((u) => u.id === 'p_archer');
  const ninja = st.units.find((u) => u.id === 'p_assassin');
  const enemies = st.units.filter((u) => u.team === TEAM_ENEMY && u.alive);
  assert.ok(paladin && sniper && ninja && enemies.length >= 3);

  // 清除其余敌我干扰，构造 3 名可观察敌军：近高血坦克、中残血、远高攻法师
  for (const u of st.units) {
    if (![paladin.id, sniper.id, ninja.id, enemies[0].id, enemies[1].id, enemies[2].id].includes(u.id)) {
      u.alive = false;
    }
  }
  const [eNear, eLow, eFarMage] = enemies;

  paladin.x = 2; paladin.y = 2; paladin.mov = 3; paladin.rng = 1;
  sniper.x = 1; sniper.y = 2; sniper.mov = 3; sniper.rng = 6;
  ninja.x = 2; ninja.y = 1; ninja.mov = 4; ninja.rng = 1;

  eNear.x = 4; eNear.y = 2; eNear.hp = 220; eNear.atk = 22; eNear.mag = 5;
  eLow.x = 4; eLow.y = 0; eLow.hp = 35; eLow.atk = 20; eLow.mag = 5;
  eFarMage.x = 7; eFarMage.y = 2; eFarMage.hp = 140; eFarMage.atk = 10; eFarMage.mag = 55;

  const pTarget = selectDefaultTarget(st, paladin);
  const sTarget = selectDefaultTarget(st, sniper);
  const nTarget = selectDefaultTarget(st, ninja);

  assert.equal(pTarget.strategy.id, 'nearest');
  assert.equal(pTarget.target.id, eNear.id, '圣骑(就近接敌)应默认锁定最近敌军');

  assert.equal(sTarget.strategy.id, 'farthest');
  assert.equal(sTarget.target.id, eFarMage.id, '狙击手(远距狙杀)应默认锁定射程内最远敌军');

  assert.equal(nTarget.strategy.id, 'lowest_hp');
  assert.equal(nTarget.target.id, eLow.id, '忍者(残血收割)应默认锁定接敌范围内最低血敌军');

  // 验证龙骑(highest_threat)锁定移动+攻击范围内主攻最高单位
  paladin.jobId = 'dragoon';
  paladin.x = 5; paladin.y = 0; paladin.mov = 4; paladin.rng = 2;
  const dTarget = selectDefaultTarget(st, paladin);
  assert.equal(dTarget.strategy.id, 'highest_threat');
  assert.equal(dTarget.target.id, eFarMage.id, '龙骑士(强敌锁定)应锁定范围内 ATK/MAG 最高的高威胁单位');
});

test('26. 种族专属 T3 职业技能与 7 种全新怪物特性完整实装（第 5 关异兽战）', () => {
  const bestiaryStage = STAGES.find((s) => s.id === 'stage_5_abyssal_bestiary');
  assert.ok(bestiaryStage, '第 5 关深渊异兽殿堂应存在');
  const st = createBattleState(bestiaryStage);

  const royal = st.units.find((u) => u.jobId === 'royal_commander');
  const dragonSov = st.units.find((u) => u.jobId === 'dragon_sovereign');
  const starArcher = st.units.find((u) => u.jobId === 'starlight_archer');
  const sentinel = st.units.find((u) => u.jobId === 'clockwork_sentinel');
  const wraith = st.units.find((u) => u.jobId === 'shadow_wraith');
  const cultist = st.units.find((u) => u.jobId === 'thorn_cultist');
  assert.ok(royal && dragonSov && starArcher && sentinel && wraith && cultist);

  // 1. 验证幽影恶灵具备穿人特性且石像鬼/发条巨像提供 ZOC
  assert.equal(hasPassThroughEnemies(wraith), true, '噬影恶灵应具备穿人无视 ZOC 特性');
  assert.equal(isZocProvider(sentinel), true, '发条构装巨像应展开 ZOC');
  assert.equal(isZocProvider(royal), true, '圣冠剑圣应展开 ZOC');

  // 2. 验证荆棘邪教徒每回合结束通过「邪能仪式」成长 MAG +3 / SPD +1
  const magBefore = cultist.mag;
  const spdBefore = cultist.spd;
  cultist.ct = 999;
  advanceCT(st);
  stepOneTurn(st);
  assert.equal(cultist.mag, magBefore + 3, '荆棘邪教徒回合末应永久 MAG +3');
  assert.equal(cultist.spd, spdBefore + 1, '荆棘邪教徒回合末应永久 SPD +1');

  // 3. 验证人类专属圣冠剑圣施放「王权圣裁」为周围 3 格友军拉条 +15 CT
  royal.sp = royal.maxSp;
  const nearAlly = st.units.find((u) => u.team === TEAM_PLAYER && u.id !== royal.id && Math.abs(u.x - royal.x) + Math.abs(u.y - royal.y) <= 3);
  assert.ok(nearAlly);
  sentinel.x = royal.x + 1;
  sentinel.y = royal.y;
  royal.lockedTargetId = sentinel.id;
  const allyCtBefore = nearAlly.ct;
  royal.ct = 999;
  advanceCT(st);
  const royalRes = stepOneTurn(st);
  assert.ok(royalRes.events.some((e) => e.type === 'CT_BOOST' && e.unitId === nearAlly.id && e.amount === 15), '王权圣裁应令周围友军推进 +15 CT');
  assert.ok(nearAlly.ct >= allyCtBefore + 15);
});
