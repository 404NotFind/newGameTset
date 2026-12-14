import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeJobMasteryBonus,
  computeUnitStats,
  EQUIPMENT,
  getUnitProvidedCards,
  isEquipmentAllowedForJob,
  JOBS,
  MAX_UNIT_LEVEL,
} from '../src/data/jobs.js';
import { STAGES } from '../src/data/stages.js';
import { getDeployCapForFloor, TOWER_MAX_FLOOR, TOWER_NODE_TYPES } from '../src/data/towerData.js';
import { discardHandCard, getCardPlayability } from '../src/engine/cardsEngine.js';
import { createBattleState, getUnitSynergyBreakdown, stepOneTurn } from '../src/engine/combatEngine.js';
import {
  applyCampfireChoice,
  autoEquipTowerTeam,
  buildTowerBattleState,
  changeTowerHeroJob,
  claimLootOption,
  createTowerRun,
  enterNode,
  equipTowerItemForHero,
  finishEvent,
  forgeShopItem,
  generateTowerMap,
  getHeroJobUnlockStatus,
  getHeroUnlockedSkillsForTower,
  getInventorySummaryForSlot,
  getReachableNodes,
  getUpgradeMapForRun,
  grantHeroExpAndMastery,
  inscribeLegacyHero,
  leaveShop,
  quickEquipDroppedItem,
  resolveEventOption,
  resolveTowerBattleVictory,
  sanitizeHeroSkillsForTower,
} from '../src/engine/towerEngine.js';

test('1. 12层爬塔DAG地图连通性与固定节点检查', () => {
  const nodes = generateTowerMap(2026);
  assert.ok(nodes.length >= 25, '12层节点数量应充足');
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const floor1 = nodes.filter((n) => n.floor === 1);
  assert.equal(floor1.length, 1);
  assert.ok(floor1.every((n) => n.type === TOWER_NODE_TYPES.ENCOUNTER));
  assert.ok(nodes.filter((n) => n.floor === 2).length >= 2);

  // 第5层与第9层强制精英，第12层唯一Boss
  const f5 = nodes.filter((n) => n.floor === 5);
  const f9 = nodes.filter((n) => n.floor === 9);
  const f12 = nodes.filter((n) => n.floor === TOWER_MAX_FLOOR);
  assert.ok(f5.length > 0 && f5.every((n) => n.type === TOWER_NODE_TYPES.ELITE));
  assert.ok(f9.length > 0 && f9.every((n) => n.type === TOWER_NODE_TYPES.ELITE));
  assert.equal(f12.length, 1);
  assert.equal(f12[0].type, TOWER_NODE_TYPES.BOSS);

  // BFS 从第1层出发，所有节点均可连通到达且均能抵达第12层 Boss
  const visited = new Set(floor1.map((n) => n.id));
  const queue = [...floor1];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.floor < TOWER_MAX_FLOOR) {
      assert.ok(cur.nextIds.length >= 1, `${cur.id} 必须有后继连线`);
    }
    for (const nid of cur.nextIds) {
      const nxt = byId.get(nid);
      assert.ok(nxt, `后继节点 ${nid} 必须存在`);
      assert.equal(nxt.floor, cur.floor + 1);
      if (!visited.has(nid)) {
        visited.add(nid);
        queue.push(nxt);
      }
    }
  }
  assert.equal(visited.size, nodes.length, '所有地图节点均应可从第1层抵达');
  assert.ok(visited.has(f12[0].id), '第12层 Boss 必须可抵达');
});

test('2. 孤狼1人开局与双人开局区分及出战上限梯次扩编', () => {
  const lone = createTowerRun({
    mode: 'standard',
    starterHeroIds: ['p_warrior'],
    seed: 101,
  });
  assert.equal(lone.roster.length, 1);
  assert.equal(lone.gold, 120, '孤狼开局应获得 120 金币');
  assert.equal(lone.relics.length, 1, '孤狼开局应赠送 1 件起始遗物');
  assert.equal(lone.deployCap, 2);

  const duo = createTowerRun({
    mode: 'ironman',
    starterHeroIds: ['p_warrior', 'p_mage'],
    seed: 102,
  });
  assert.equal(duo.roster.length, 2);
  assert.equal(duo.gold, 60);
  assert.equal(duo.relics.length, 0);
  for (const h of duo.roster) {
    assert.equal(h.equipmentIds.length, 1, '爬塔初始仅配备 1 件基础初始武器，无副手/靴子/饰品');
    assert.equal(EQUIPMENT[h.equipmentIds[0]]?.starterOnly, true, '初始装备应为 starterOnly 武器');
  }

  assert.equal(getDeployCapForFloor(1), 2);
  assert.equal(getDeployCapForFloor(2), 2);
  assert.equal(getDeployCapForFloor(3), 3);
  assert.equal(getDeployCapForFloor(5), 4);
  assert.equal(getDeployCapForFloor(7), 5);
  assert.equal(getDeployCapForFloor(9), 6);
  assert.equal(getDeployCapForFloor(12), 6);
});

test('3. 标准模式战后40%缺血回复与重伤机制 + 营火休整治愈', () => {
  const run = createTowerRun({
    mode: 'standard',
    starterHeroIds: ['p_warrior', 'p_mage'],
    seed: 202,
  });
  const f1Node = getReachableNodes(run)[0];
  enterNode(run, f1Node.id);
  const bState = buildTowerBattleState(run, f1Node);
  const p0 = bState.units.find((u) => u.templateId === 'p_warrior' && u.team === 'player');
  const p1 = bState.units.find((u) => u.templateId === 'p_mage' && u.team === 'player');
  p0.hp = Math.max(1, p0.maxHp - 50);
  p1.hp = 0;
  p1.alive = false;

  resolveTowerBattleVictory(run, f1Node, bState);
  const h0 = run.roster.find((h) => h.templateId === 'p_warrior');
  const h1 = run.roster.find((h) => h.templateId === 'p_mage');
  assert.ok(h0 && h1, '标准模式下阵亡角色不应从队列删除');
  assert.equal(h0.hp, p0.hp + Math.round(50 * 0.4) + 3, '标准模式应回复 40% 已损失生命（并含精通圣骑永久 HP+3）');
  assert.equal(h1.injured, true);
  assert.equal(h1.hp, Math.max(1, Math.round(h1.maxHp * 0.3)), '重伤存活应为 30% HP');

  // 营火休整应治愈重伤并恢复 50% MaxHP
  run.pendingScreen = 'CAMPFIRE';
  applyCampfireChoice(run, 'REST');
  assert.equal(h1.injured, false);
  assert.ok(h1.hp > Math.round(h1.maxHp * 0.3));
});

test('4. 铁人硬核模式 0% 自动回血与永久死亡装备保留', () => {
  const run = createTowerRun({
    mode: 'ironman',
    starterHeroIds: ['p_warrior', 'p_mage'],
    seed: 303,
  });
  const mageGear = [...run.roster.find((h) => h.templateId === 'p_mage').equipmentIds];
  const f1Node = getReachableNodes(run)[0];
  enterNode(run, f1Node.id);
  const bState = buildTowerBattleState(run, f1Node);

  const p0 = bState.units.find((u) => u.templateId === 'p_warrior' && u.team === 'player');
  const p1 = bState.units.find((u) => u.templateId === 'p_mage' && u.team === 'player');
  p0.hp = p0.maxHp - 40;
  p1.hp = 0;
  p1.alive = false;

  const res = resolveTowerBattleVictory(run, f1Node, bState);
  assert.equal(res.deadHeroes.length, 1);
  assert.equal(res.deadHeroes[0].templateId, 'p_mage');
  assert.equal(run.roster.length, 1, '铁人模式阵亡英雄永久离队');
  assert.equal(run.roster[0].hp, p0.maxHp - 40 + 3, '铁人模式存活英雄 0% 自动回血（仅含精通圣骑永久 HP+3 增量）');
  for (const eqId of mageGear) {
    assert.ok(
      run.inventory.some((item) => item.eqId === eqId),
      `阵亡英雄装备 ${eqId} 应保留在公共行囊`
    );
  }
});

test('5. 混合战利品池(3选1 / 命运双骰4选1)、战后装备必掉与一键穿戴', () => {
  const runNormal = createTowerRun({ starterHeroIds: ['p_warrior', 'p_mage'], seed: 404 });
  const n1 = getReachableNodes(runNormal)[0];
  enterNode(runNormal, n1.id);
  const b1 = buildTowerBattleState(runNormal, n1);
  const vRes = resolveTowerBattleVictory(runNormal, n1, b1);
  assert.equal(runNormal.pendingScreen, 'LOOT');
  assert.equal(runNormal.pendingLoot.options.length, 3);
  assert.ok(vRes.droppedEquipment, '战斗胜利应必掉 1 件非初始装备');
  assert.notEqual(EQUIPMENT[vRes.droppedEquipment.eqId]?.starterOnly, true);
  assert.ok(runNormal.inventory.some((i) => i.eqId === vRes.droppedEquipment.eqId));

  const fitHero = runNormal.roster.find((h) => isEquipmentAllowedForJob(vRes.droppedEquipment.eqId, h.jobId));
  if (fitHero) {
    const eqRes = quickEquipDroppedItem(runNormal, fitHero.templateId, vRes.droppedEquipment.eqId);
    assert.equal(eqRes.ok, true);
    assert.ok(fitHero.equipmentIds.includes(vRes.droppedEquipment.eqId));
  }

  claimLootOption(runNormal, 0);
  assert.equal(runNormal.pendingScreen, 'MAP');
  assert.equal(runNormal.pendingLoot, null);

  const runDice = createTowerRun({ starterHeroIds: ['p_warrior', 'p_mage'], seed: 405 });
  runDice.relics = ['tactical_dice'];
  const n2 = getReachableNodes(runDice)[0];
  enterNode(runDice, n2.id);
  const b2 = buildTowerBattleState(runDice, n2);
  resolveTowerBattleVictory(runDice, n2, b2);
  assert.equal(runDice.pendingLoot.options.length, 4, '持有命运双骰应展示 4 选 1');
});

test('6. 装备 +1/+2 铁匠锻造：全正属性 +35%/级 与绑定卡牌数量 +1', () => {
  const eqId = 'storm_arcane_staff';
  const baseStat = computeUnitStats('black_mage', [eqId], {}, { upgradeMap: {} });
  const upg1Stat = computeUnitStats('black_mage', [eqId], {}, { upgradeMap: { [eqId]: 1 } });
  assert.equal(
    upg1Stat.total.mag,
    baseStat.total.mag - EQUIPMENT[eqId].bonus.mag + Math.ceil(EQUIPMENT[eqId].bonus.mag * 1.35)
  );
  assert.equal(upg1Stat.total.rng, baseStat.total.rng);

  const baseCards = getUnitProvidedCards('black_mage', [eqId], 'human', {});
  const upg1Cards = getUnitProvidedCards('black_mage', [eqId], 'human', { [eqId]: 1 });
  assert.equal(upg1Cards.length, baseCards.length + 1, '锻造 +1 应额外提供 1 张武器卡');

  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 505 });
  run.gold = 200;
  run.pendingScreen = 'SHOP';
  run.pendingShop = { offers: [], forgePrice: 65, prunePrice: 55, forgedCount: 0, prunedCount: 0 };
  const targetEq = run.inventory[0].eqId;
  const fRes = forgeShopItem(run, targetEq);
  assert.equal(fRes.ok, true);
  assert.equal(getUpgradeMapForRun(run)[targetEq], 1);
});

test('7. 爬塔遗物战斗耦合（编年书签降门槛 / 余烬炉渣首弃+1费 / 先锋战旗+20CT / 不死鸟余烬复活）', () => {
  const stage = structuredClone(STAGES[0]);
  stage.initialHand = ['shield_guard', 'mana_focus', 'quick_pivot'];

  const state = createBattleState(
    stage,
    {
      relics: ['codex_bookmark', 'ember_furnace', 'vanguard_banner', 'phoenix_ash'],
    },
    []
  );

  // codex_bookmark: 1 名人类即可触发本来需要 2 人的种族羁绊
  const hBreak = getUnitSynergyBreakdown(state, state.units.find((u) => u.team === 'player' && u.raceId === 'human'));
  assert.ok(Array.isArray(hBreak) && hBreak.some((x) => x.label.includes('人类')), '编年书签应将种族羁绊门槛降至最少 1 名');

  // vanguard_banner: 玩家首回合初始 +20 CT
  const pUnits = state.units.filter((u) => u.team === 'player');
  assert.ok(pUnits.every((u) => u.ct >= 20), '先锋战旗应使我方初始 CT >= 20');

  // ember_furnace: 战斗首次弃牌额外 +1 能量
  const energyBefore = state.playerEnergy.current;
  const dRes = discardHandCard(state, 0, { triggerCommanderSkill: false });
  assert.equal(dRes.ok, true);
  assert.equal(state.playerEnergy.current, energyBefore + 1, '余烬炉渣首次弃牌应 +1 能量');
  assert.equal(state._usedEmberFurnace, true);

  // phoenix_ash: 首次濒死免死保留 20% MaxHP
  const tank = pUnits[0];
  const ally = pUnits[1];
  const attacker = state.units.find((u) => u.team === 'enemy');
  state.units.forEach((u) => {
    if (u !== tank && u !== ally && u !== attacker) {
      u.alive = false;
      u.hp = 0;
    }
  });
  tank.passiveSkillId = 'weapon_atk_up';
  tank.reactionSkillId = 'counter_strike';
  tank.shield = 0;
  tank.hp = 1;
  tank.x = 5;
  tank.y = 2;
  if (ally) {
    ally.x = 0;
    ally.y = 0;
  }
  attacker.x = 6;
  attacker.y = 2;
  attacker.atk = 80;
  attacker.rng = 1;
  attacker.lockedTargetId = tank.id;
  attacker.ct = 100;
  pUnits.forEach((u) => {
    u.ct = 0;
  });
  state.activeUnitId = attacker.id;
  stepOneTurn(state);
  assert.equal(state._phoenixAshUsed, true, '不死鸟余烬应在首次濒死时触发');
  assert.equal(tank.alive, true);
  assert.ok(tank.hp >= Math.round(tank.maxHp * 0.2));
});

test('8. 奇遇事件与传承殿堂（inscribeLegacyHero 下次远征继承职业与三槽技能）', () => {
  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 707 });
  const eventNode = run.mapNodes.find((n) => n.type === TOWER_NODE_TYPES.EVENT);
  assert.ok(eventNode, '地图中应包含奇遇事件节点');

  // 直接模拟处于某事件中（如金币事件）
  run.currentNodeId = eventNode.id;
  run.pendingScreen = 'EVENT';
  run.pendingEvent = {
    id: 'ancient_altar',
    title: '古龙石碑',
    desc: 'test',
    options: [{ id: 'accept_trial', label: '试炼', hint: 'test' }],
  };
  const goldBefore = run.gold;
  const relicsBefore = run.relics.length;
  const eRes = resolveEventOption(run, 0);
  assert.equal(eRes.ok, true);
  assert.equal(run.gold, goldBefore + 50);
  assert.ok(run.pendingBlessings.some((b) => b.ruleId === 'no_cards'));
  assert.equal(run.relics.length, relicsBefore + 1);
  assert.equal(run.pendingScreen, 'EVENT', '奇遇结算后应停留事件界面展示结果');
  assert.equal(run.pendingEvent.resolved, true);
  assert.ok(eRes.resolution?.details?.length >= 2, '奇遇结果应包含明确变化明细');
  finishEvent(run);
  assert.equal(run.pendingScreen, 'MAP', '点击继续攀登后返回大地图');
  assert.equal(run.pendingEvent, null);

  // 营火行动结果对象校验
  run.pendingScreen = 'CAMPFIRE';
  const campRes = applyCampfireChoice(run, 'STUDY');
  assert.equal(campRes.ok, true);
  assert.ok(campRes.result?.details?.length >= 1, '营火行动应返回可读结算明细');

  // 商店离开流程
  run.pendingScreen = 'SHOP';
  run.pendingShop = { offers: [], forgePrice: 65, prunePrice: 55, forgedCount: 0, prunedCount: 0 };
  leaveShop(run);
  assert.equal(run.pendingScreen, 'MAP');

  // 传承殿堂铭刻与继承
  const hero = run.roster[0];
  hero.jobId = 'paladin';
  hero.activeSkillId = 'holy_blade';
  const hall = inscribeLegacyHero([], hero, 'ironman');
  assert.equal(hall.length, 1);
  assert.equal(hall[0].clearedMode, 'ironman');

  const nextRun = createTowerRun({
    starterHeroIds: ['p_warrior'],
    legacyHeroes: hall,
    seed: 808,
  });
  const inherited = nextRun.roster[0];
  assert.equal(inherited.jobId, 'paladin');
  assert.equal(inherited.activeSkillId, 'holy_blade');
  assert.equal(inherited.isLegacy, true);
});

test('9. 温和等级体系(Lv.1~10)：基础等级+职业修正计算与爬塔敌我等级同步', () => {
  const lv1 = computeUnitStats('fighter', [], {}, { level: 1 });
  const lv10 = computeUnitStats('fighter', [], {}, { level: 10 });
  const lvCap = computeUnitStats('fighter', [], {}, { level: 15 });

  assert.equal(lv1.base.hp, JOBS.fighter.baseStats.hp, 'Lv.1 基础面板应完全对齐原本职业基础面板');
  assert.equal(lv1.base.atk, JOBS.fighter.baseStats.atk);
  assert.equal(lv10.level, MAX_UNIT_LEVEL);
  assert.equal(lv10.base.hp, lv1.base.hp + 72, 'Lv.10 基础生命应温和成长 +72');
  assert.equal(lv10.base.atk, lv1.base.atk + 18, 'Lv.10 基础攻击应温和成长 +18');
  assert.equal(lv10.base.spd, lv1.base.spd + 3, 'Lv.10 基础速度应温和成长 +3');
  assert.equal(lvCap.total.hp, lv10.total.hp, '等级上限应锁定在 10 级');

  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 909 });
  run.roster[0].level = 4;
  const f1 = getReachableNodes(run)[0];
  enterNode(run, f1.id);
  const bState = buildTowerBattleState(run, f1);
  const pUnit = bState.units.find((u) => u.team === 'player');
  const eUnit = bState.units.find((u) => u.team === 'enemy');
  assert.equal(pUnit.level, 4);
  assert.equal(eUnit.level, 1);

  // 精英第 5 层敌人应具备 Lv.5 等级
  const f5 = run.mapNodes.find((n) => n.floor === 5);
  const b5 = buildTowerBattleState(run, f5);
  const e5 = b5.units.find((u) => u.team === 'enemy');
  assert.equal(e5.level, 5);
});

test('10. 多前置职业精通树：1~2场精通解锁高阶职业与技能池，营火潜修加速精通与升级', () => {
  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 1010 });
  const hero = run.roster[0]; // 圣骑(T1)
  assert.equal(hero.jobId, 'paladin');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'fighter').unlocked, true, 'T1 斗士初始开放');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'berserker').unlocked, false, 'T2 狂战士初始应锁定');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'spellblade').unlocked, false, 'T2 魔剑士初始应锁定');

  // 精通圣骑 (1场)
  const p1 = grantHeroExpAndMastery(run, hero, 85, 1);
  assert.equal(p1.masteredJobName, '圣骑士');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'paladin').mastered, true);
  assert.equal(getHeroJobUnlockStatus(run, hero, 'berserker').unlocked, false, '仍缺斗士精通');

  // 转职斗士并通过营火潜修精通 (1场) -> 解锁狂战士！
  hero.jobId = 'fighter';
  run.pendingScreen = 'CAMPFIRE';
  applyCampfireChoice(run, 'STUDY');
  assert.equal(hero.level, 2, '85 + 60 EXP 应升至 Lv.2');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'fighter').mastered, true);
  assert.equal(getHeroJobUnlockStatus(run, hero, 'berserker').unlocked, true, '精通斗士+圣骑应解锁狂战士');

  const unlockedSkills = getHeroUnlockedSkillsForTower(run, hero);
  assert.ok(unlockedSkills.active.includes(JOBS.paladin.defaultSkill), '精通圣骑后其主动技应保留在可选技能池');
  assert.ok(unlockedSkills.passive.includes(JOBS.fighter.defaultPassive), '精通斗士后其被动技应保留在可选技能池');
});

test('11. 技能严格绑定各自角色职业 + 行囊数量去重/转移/全队自动配装不重复', () => {
  const run = createTowerRun({ starterHeroIds: ['p_warrior', 'p_mage'], seed: 1111 });
  const a = run.roster.find((h) => h.templateId === 'p_warrior'); // 圣骑
  const b = run.roster.find((h) => h.templateId === 'p_mage'); // 黑魔
  grantHeroExpAndMastery(run, a, 0, 1); // 仅 A 精通圣骑

  const skA = getHeroUnlockedSkillsForTower(run, a);
  const skB = getHeroUnlockedSkillsForTower(run, b);
  assert.ok(skA.active.includes(JOBS.paladin.defaultSkill));
  assert.ok(!skA.active.includes(JOBS.black_mage.defaultSkill), '圣骑不应拥有黑魔技能');
  assert.ok(skB.active.includes(JOBS.black_mage.defaultSkill));
  assert.ok(!skB.active.includes(JOBS.paladin.defaultSkill), '黑魔不应拥有圣骑技能');
  assert.ok(!skB.passive.includes(JOBS.paladin.defaultPassive));

  // 行囊去重、数量显示、穿戴与转移（1 件唯一装备不复制）
  run.inventory.push({ uid: 'inv_x1', eqId: 'knight_shield', upgradeLevel: 0 });
  const r1 = equipTowerItemForHero(run, a.templateId, 'offhand', 'knight_shield');
  assert.equal(r1.ok, true);
  const sumA = getInventorySummaryForSlot(run, 'offhand', a.templateId);
  const shieldA = sumA.find((g) => g.eqId === 'knight_shield');
  assert.equal(shieldA.totalCount, 1);
  assert.equal(shieldA.equippedByCurrent, true);
  assert.equal(shieldA.freeCount, 0);

  // 添加第 2 件测试去重数量为 ×2，并验证第 1 件若仅 1 件时切人穿戴会转移而非复制
  run.inventory.push({ uid: 'inv_x2', eqId: 'steel_plate', upgradeLevel: 0 });
  run.inventory.push({ uid: 'inv_x3', eqId: 'steel_plate', upgradeLevel: 0 });
  const sumPlate = getInventorySummaryForSlot(run, 'offhand', a.templateId);
  assert.equal(sumPlate.find((g) => g.eqId === 'steel_plate').totalCount, 2);

  // 让 A 转职斗士后再给第三名同伴转职圣骑，测试唯一 knight_shield 转移
  b.jobId = 'paladin';
  const r2 = equipTowerItemForHero(run, b.templateId, 'offhand', 'knight_shield');
  assert.equal(r2.ok, true);
  assert.ok(b.equipmentIds.includes('knight_shield'));
  assert.ok(!a.equipmentIds.includes('knight_shield'), '仅 1 件的骑士盾转移后，原穿戴者应自动卸下');

  // 全队自动配装不会让同一件唯一装备被多人同时穿戴
  autoEquipTowerTeam(run);
  const wearers = run.roster.filter((h) => h.equipmentIds.includes('knight_shield'));
  assert.ok(wearers.length <= 1, '全队自动配装后唯一装备最多被 1 人穿戴');
  for (const h of run.roster) {
    assert.ok(h.equipmentIds.some((id) => EQUIPMENT[id]?.slot === 'weapon'), '每人至少保留一件武器');
  }

  // 初始装备学徒木杖的黑魔应能作为奥术飞弹的合法载体
  const freshRun = createTowerRun({ starterHeroIds: ['p_mage'], seed: 1112 });
  const node = getReachableNodes(freshRun)[0];
  enterNode(freshRun, node.id);
  const bState = buildTowerBattleState(freshRun, node);
  bState.playerEnergy.current = 2;
  bState.playerDeck.hand = [{ uid: 'test_am', cardId: 'arcane_missile', sourceCategory: 'EQUIPMENT', sourceName: '器物・学徒木杖' }];
  const playRes = getCardPlayability(bState, bState.playerDeck.hand[0]);
  assert.equal(playRes.playable, true, '携带学徒木杖时奥术飞弹应可附着给该角色');
  assert.ok(playRes.validCarrierIds.includes('p_mage'));
});

test('12. 职业精通永久基础属性成长：按 T1 -> T2 -> T3 逐步加多/加广并带入战斗', () => {
  // 未精通(1/2)时不发放 T2/T3 属性奖励
  const partialBonus = computeJobMasteryBonus({ paladin: 0, berserker: 1, dragoon: 1 });
  assert.deepEqual(partialBonus, { hp: 0, atk: 0, mag: 0, def: 0, res: 0, spd: 0 });

  // 精通 T1 圣骑士 (+3 HP)，切到斗士后仍永久生效
  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 1212 });
  const hero = run.roster[0];
  const baseFighter = computeUnitStats('fighter', [], {}, { level: 1 });
  const pRes = grantHeroExpAndMastery(run, hero, 0, 1);
  assert.equal(pRes.masteredJobName, '圣骑士');
  assert.equal(pRes.masteredBonusText, 'HP+3');

  hero.jobId = 'fighter';
  const afterPaladin = computeUnitStats('fighter', [], {}, { level: 1, jobMastery: hero.jobMastery });
  assert.equal(afterPaladin.base.hp, baseFighter.base.hp + 3);
  assert.equal(afterPaladin.base.def, baseFighter.base.def);

  // 叠加 T2 狂战士 (+4 HP, +1 ATK) 与 T3 龙骑士 (+5 HP, +2 ATK, +1 SPD)
  hero.jobMastery.berserker = JOBS.berserker.masteryNeed;
  hero.jobMastery.dragoon = JOBS.dragoon.masteryNeed;
  const sumBonus = computeJobMasteryBonus(hero.jobMastery);
  assert.deepEqual(sumBonus, { hp: 12, atk: 3, mag: 0, def: 0, res: 0, spd: 1 });

  // 验证高阶职业奖励确实比低阶更广且略高
  assert.ok(Object.keys(JOBS.dragoon.masteryBonus).length > Object.keys(JOBS.paladin.masteryBonus).length);
  assert.ok(Object.keys(JOBS.necromancer.masteryBonus).length > Object.keys(JOBS.black_mage.masteryBonus).length);

  // 带入爬塔战斗实体生效
  const node = getReachableNodes(run)[0];
  enterNode(run, node.id);
  const bState = buildTowerBattleState(run, node);
  const bHero = bState.units.find((u) => u.templateId === hero.templateId && u.team === 'player');
  const expected = computeUnitStats(hero.jobId, hero.equipmentIds, {}, {
    level: hero.level,
    jobMastery: hero.jobMastery,
    raceId: hero.raceId,
    passiveSkillId: hero.passiveSkillId,
    synergyBonus: bState.synergies.player.combined,
  });
  assert.equal(bHero.maxHp, expected.total.hp);
  assert.equal(bHero.atk, expected.total.atk);
  assert.equal(bHero.def, expected.total.def);
  assert.equal(bHero.spd, expected.total.spd);
});

test('13. 未精通职业切换后严格禁用未精通职业技能，仅已精通职业才可跨职保留', () => {
  const run = createTowerRun({ starterHeroIds: ['p_warrior'], seed: 1313 });
  const hero = run.roster[0]; // 圣骑士 (0/1 未精通)
  assert.equal(hero.jobId, 'paladin');
  assert.equal(getHeroJobUnlockStatus(run, hero, 'paladin').mastered, false);

  // 未精通圣骑时直接转职斗士：不可再使用圣骑技能（holy_blade / front_guard / counter_strike）
  const sw1 = changeTowerHeroJob(run, hero.templateId, 'fighter');
  assert.equal(sw1.ok, true);
  assert.equal(hero.jobId, 'fighter');
  assert.equal(hero.activeSkillId, JOBS.fighter.defaultSkill);
  const unmasteredPool = getHeroUnlockedSkillsForTower(run, hero);
  assert.equal(unmasteredPool.active.includes(JOBS.paladin.defaultSkill), false, '未精通圣骑切斗士后主动技池不应含圣光剑');
  assert.equal(unmasteredPool.passive.includes(JOBS.paladin.defaultPassive), false, '未精通圣骑切斗士后被动技池不应含正面格挡');
  assert.equal(unmasteredPool.reaction.includes(JOBS.paladin.defaultReaction), false, '未精通圣骑切斗士后反应技池不应含近战反击');

  // 即使强制篡改写入未精通技能，sanitize 与构建战斗时也必须自动重置回当前职业默认技
  hero.activeSkillId = JOBS.paladin.defaultSkill;
  hero.passiveSkillId = JOBS.paladin.defaultPassive;
  sanitizeHeroSkillsForTower(run, hero);
  assert.equal(hero.activeSkillId, JOBS.fighter.defaultSkill);
  assert.equal(hero.passiveSkillId, JOBS.fighter.defaultPassive);

  hero.activeSkillId = JOBS.paladin.defaultSkill;
  const f1 = getReachableNodes(run)[0];
  enterNode(run, f1.id);
  const bState = buildTowerBattleState(run, f1);
  const bUnit = bState.units.find((u) => u.templateId === hero.templateId && u.team === 'player');
  assert.equal(bUnit.activeSkillId, JOBS.fighter.defaultSkill, '进入战斗也不得携带未精通职业的技能');

  // 回到圣骑并精通 1/1 后再切回斗士：此时才可合法选用圣骑技能
  changeTowerHeroJob(run, hero.templateId, 'paladin');
  grantHeroExpAndMastery(run, hero, 0, 1);
  assert.equal(getHeroJobUnlockStatus(run, hero, 'paladin').mastered, true);
  changeTowerHeroJob(run, hero.templateId, 'fighter');
  const masteredPool = getHeroUnlockedSkillsForTower(run, hero);
  assert.equal(masteredPool.active.includes(JOBS.paladin.defaultSkill), true, '精通圣骑后切斗士应保留圣光剑可选');
  hero.activeSkillId = JOBS.paladin.defaultSkill;
  sanitizeHeroSkillsForTower(run, hero);
  assert.equal(hero.activeSkillId, JOBS.paladin.defaultSkill);
});

test('14. 五大种族专属 T3 职业权限限制：同族达标可转，异族即使前置/解锁池存在也严格禁止', () => {
  const run = createTowerRun({ starterHeroIds: ['p_warrior', 'p_archer'], seed: 1414 });
  const humanHero = run.roster.find((h) => h.templateId === 'p_warrior'); // 人类
  const elfHero = run.roster.find((h) => h.templateId === 'p_archer'); // 精灵

  // 给两位英雄都塞满全部 T1/T2 精通，并人为把全部种族专属写入 run.unlockedJobs
  for (const jid of Object.keys(JOBS)) {
    humanHero.jobMastery[jid] = JOBS[jid].masteryNeed;
    elfHero.jobMastery[jid] = JOBS[jid].masteryNeed;
    if (!run.unlockedJobs.includes(jid)) run.unlockedJobs.push(jid);
  }

  // 人类可解锁转职「圣冠剑圣」，但不能转职精灵专属「星辉魔弓」与龙裔专属「古龙圣武」
  assert.equal(getHeroJobUnlockStatus(run, humanHero, 'royal_commander').unlocked, true);
  assert.equal(getHeroJobUnlockStatus(run, humanHero, 'starlight_archer').unlocked, false);
  assert.equal(getHeroJobUnlockStatus(run, humanHero, 'starlight_archer').raceLocked, true);
  assert.equal(getHeroJobUnlockStatus(run, humanHero, 'dragon_sovereign').unlocked, false);

  const okHuman = changeTowerHeroJob(run, humanHero.templateId, 'royal_commander');
  assert.equal(okHuman.ok, true);
  assert.equal(humanHero.jobId, 'royal_commander');

  const badHuman = changeTowerHeroJob(run, humanHero.templateId, 'starlight_archer');
  assert.equal(badHuman.ok, false);
  assert.equal(humanHero.jobId, 'royal_commander');

  // 精灵可解锁转职「星辉魔弓」，但不能转职人类专属「圣冠剑圣」
  assert.equal(getHeroJobUnlockStatus(run, elfHero, 'starlight_archer').unlocked, true);
  assert.equal(getHeroJobUnlockStatus(run, elfHero, 'royal_commander').unlocked, false);
  const okElf = changeTowerHeroJob(run, elfHero.templateId, 'starlight_archer');
  assert.equal(okElf.ok, true);
  assert.equal(elfHero.jobId, 'starlight_archer');
});
