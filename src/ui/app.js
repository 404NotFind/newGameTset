import {
  FACING,
  FACING_LABEL,
  FACING_ORDER,
  MAX_CARDS_PER_WINDOW,
  TEAM_ENEMY,
  TEAM_PLAYER,
  TERRAIN,
  TERRAIN_INFO,
} from '../data/constants.js';
import { CARDS, CARD_TIMING, TIMING_LABEL } from '../data/cards.js';
import { COMMANDER_SKILLS, DEFAULT_COMMANDER_SKILL_ID } from '../data/commanderSkills.js';
import {
  autoEquipForUnit,
  autoEquipFromPool,
  computeJobMasteryBonus,
  EQUIPMENT,
  formatStatBonusText,
  getJob,
  getJobTargetingStrategy,
  JOBS,
  PLAYER_ROSTER,
  SLOT_LABELS,
} from '../data/jobs.js';
import { GLOSSARY_TERMS, GUIDE_SECTIONS, tipAttrs } from '../data/glossary.js';
import { SKILLS } from '../data/skills.js';
import { MATCH_RULES, STAGES } from '../data/stages.js';
import { predictUnitAction, selectDefaultTarget } from '../engine/ai.js';
import { getUnitZocTiles, hasPassThroughEnemies, isZocProvider } from '../engine/grid.js';
import {
  discardHandCard,
  getCardPlayability,
  getCommanderSkillStatus,
  getDeckProbabilitySummary,
  getGuardTargetsForCarrier,
  getPivotDestinationsForCarrier,
  getSanctuaryTargetsForCarrier,
  playHandCard,
  useTargetCommanderSkill,
} from '../engine/cardsEngine.js';
import {
  createBattleState,
  getFullSetupSummary,
  getUnitSynergyBreakdown,
  simulateUpcomingTurns,
  stepOneTurn,
} from '../engine/combatEngine.js';
import { CombatAnimator } from './animator.js';
import { getTerrainIconSvg } from './icons.js';
import { getCharacterPortraitSvg } from './portraits.js';
import { getCardTheme, renderCardInnerHtml } from './cardArt.js';
import { PrepModalController } from './prepModal.js';
import { getStageBackdropSvg } from './stageArt.js';
import { TowerViewController } from './towerView.js';
import {
  autoEquipTowerHero,
  getDeployedHeroes,
  getUpgradeMapForRun,
  resolveTowerBattleDefeat,
  resolveTowerBattleVictory,
  syncHeroMaxHp,
} from '../engine/towerEngine.js';

const appState = {
  stageIndex: 0,
  mode: 'DEPLOY', // DEPLOY | BATTLE
  activeTab: 'rules', // combat | rules | hint
  selectedRules: [],
  commanderSkillId: DEFAULT_COMMANDER_SKILL_ID,
  customPlayerUnits: [],
  towerContext: null, // { run, node, stage }
  battle: null,
  selectedUnitId: null,
  selectedHandIndex: null,
  targetingStep: null,
  pendingPivotData: null,
  isAnimating: false,
  autoPlaying: false,
  speedScale: 1.0,
  speedLabel: '1× 演出',
  activeGuideSection: GUIDE_SECTIONS[0].id,
  activeDeckTab: 'draw',
  drag: null,
  cardDrag: null,
};

const dom = {
  stageSelect: document.getElementById('stage-select'),
  btnModeSandbox: document.getElementById('btn-mode-sandbox'),
  btnModeTower: document.getElementById('btn-mode-tower'),
  towerView: document.getElementById('tower-view'),
  ctBar: document.querySelector('.ct-bar'),
  workspace: document.querySelector('.workspace'),
  phaseBadge: document.getElementById('phase-badge'),
  activeRulesPills: document.getElementById('active-rules-pills'),
  ctTimeline: document.getElementById('ct-timeline'),
  btnStart: document.getElementById('btn-start-battle'),
  btnOpenGuide: document.getElementById('btn-open-guide'),
  btnOpenPrep: document.getElementById('btn-open-prep'),
  btnRestoreDefault: document.getElementById('btn-restore-default'),
  btnStep: document.getElementById('btn-step'),
  btnAuto: document.getElementById('btn-auto'),
  btnPause: document.getElementById('btn-pause'),
  btnSpeed: document.getElementById('btn-speed'),
  btnReset: document.getElementById('btn-reset'),
  prepModal: document.getElementById('prep-modal'),
  deckModal: document.getElementById('deck-modal'),
  guideModal: document.getElementById('guide-modal'),
  globalTooltip: document.getElementById('global-tooltip'),
  stsArrowLayer: document.getElementById('sts-arrow-layer'),
  stageArtBg: document.getElementById('stage-art-bg'),
  btnOpenDeck: document.getElementById('btn-open-deck'),
  energyOrb: document.getElementById('energy-orb'),
  energyValue: document.getElementById('energy-value'),
  windowLimitBadge: document.getElementById('window-limit-badge'),
  synergyBar: document.getElementById('synergy-bar'),
  rulesList: document.getElementById('rules-list'),
  unitInspector: document.getElementById('unit-inspector'),
  actionBanner: document.getElementById('action-banner'),
  boardFrame: document.getElementById('board-frame'),
  boardTiles: document.getElementById('board-tiles'),
  intentOverlay: document.getElementById('intent-overlay'),
  unitLayer: document.getElementById('unit-layer'),
  vfxSvg: document.getElementById('vfx-svg'),
  fxLayer: document.getElementById('fx-layer'),
  stageViewport: document.querySelector('.stage-viewport'),
  stageFloatLayer: document.getElementById('stage-float-layer'),
  synergySplash: document.getElementById('synergy-splash'),
  dragGhost: document.getElementById('drag-ghost'),
  handCounter: document.getElementById('hand-counter'),
  deckCounter: document.getElementById('deck-counter'),
  commanderSkillBox: document.getElementById('commander-skill-box'),
  cardPrompt: document.getElementById('card-prompt'),
  handCards: document.getElementById('hand-cards'),
  discardBin: document.getElementById('discard-bin'),
  discardBinHint: document.getElementById('discard-bin-hint'),
  intentSummary: document.getElementById('intent-summary'),
  stageHint: document.getElementById('stage-hint'),
  battleLog: document.getElementById('battle-log'),
  facingModal: document.getElementById('facing-modal'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  resultModal: document.getElementById('result-modal'),
  resultTitle: document.getElementById('result-title'),
  resultDesc: document.getElementById('result-desc'),
  btnResultReset: document.getElementById('btn-result-reset'),
  btnResultClose: document.getElementById('btn-result-close'),
  tabButtons: document.querySelectorAll('.tab-btn'),
  tabPanes: document.querySelectorAll('.tab-pane'),
};

function getCellSize() {
  const firstTile = dom.boardTiles.firstElementChild;
  if (firstTile && firstTile.offsetWidth > 10) {
    return firstTile.offsetWidth;
  }
  return 68;
}

const animator = new CombatAnimator({
  boardFrame: dom.boardFrame,
  boardTiles: dom.boardTiles,
  unitLayer: dom.unitLayer,
  vfxSvg: dom.vfxSvg,
  fxLayer: dom.fxLayer,
  stageViewport: dom.stageViewport,
  stageFloatLayer: dom.stageFloatLayer,
  synergySplash: dom.synergySplash,
  intentOverlay: dom.intentOverlay,
  energyOrb: dom.energyOrb,
  getCellSize,
  getSpeedScale: () => appState.speedScale,
});

function syncCustomUnitsFromTowerRun() {
  if (!appState.towerContext) return;
  const { run, stage } = appState.towerContext;
  const deployed = getDeployedHeroes(run);
  const oldMap = new Map(appState.customPlayerUnits.map((c) => [c.templateId, c]));
  appState.customPlayerUnits = deployed.map((h) => {
    const old = oldMap.get(h.templateId);
    return {
      templateId: h.templateId,
      level: h.level || 1,
      jobMastery: { ...(h.jobMastery || {}) },
      x: old?.x ?? h.x,
      y: old?.y ?? h.y,
      facing: old?.facing ?? h.facing,
      raceId: h.raceId,
      jobId: h.jobId,
      equipmentIds: [...h.equipmentIds],
      activeSkillId: h.activeSkillId,
      passiveSkillId: h.passiveSkillId,
      reactionSkillId: h.reactionSkillId,
      disabledCardSources: [...(h.disabledCardSources || [])],
    };
  });
  stage.playerUnits = appState.customPlayerUnits.map((u) => ({ ...u }));
}

const prepController = new PrepModalController({
  modalEl: dom.prepModal,
  getCustomUnits: () => appState.customPlayerUnits,
  getRules: () => appState.selectedRules,
  getStage: currentStage,
  getTowerRun: () => (appState.towerContext?.run || (!dom.towerView?.hidden ? towerController.run : null)),
  onChange: () => {
    if (appState.towerContext) {
      syncCustomUnitsFromTowerRun();
      towerController.saveRun();
      rebuildPreviewBattle();
      renderAll();
    } else if (dom.towerView && !dom.towerView.hidden && towerController.run) {
      towerController.saveRun();
      towerController.render();
    } else {
      rebuildPreviewBattle();
      renderAll();
    }
  },
});

const towerController = new TowerViewController({
  rootEl: dom.towerView,
  onLaunchBattle: (run, node, stage, prevMeta) => enterTowerBattlePrep(run, node, stage, prevMeta),
  onExitToSandbox: () => switchAppMode('SANDBOX'),
  onOpenPrep: () => prepController.open(),
});

function setCombatChromeVisible(visible) {
  if (dom.phaseBadge) dom.phaseBadge.hidden = !visible;
  if (dom.activeRulesPills) dom.activeRulesPills.hidden = !visible;
  if (dom.ctBar) dom.ctBar.hidden = !visible;
  if (dom.workspace) dom.workspace.hidden = !visible;
  if (!visible) {
    dom.btnStart.hidden = true;
    dom.btnOpenPrep.hidden = true;
    dom.btnRestoreDefault.hidden = true;
    dom.btnStep.hidden = true;
    dom.btnAuto.hidden = true;
    dom.btnPause.hidden = true;
    dom.btnSpeed.hidden = true;
    dom.btnReset.hidden = true;
  }
}

function exitTowerDeployToMap() {
  const ctx = appState.towerContext;
  if (!ctx || appState.mode !== 'DEPLOY') return;
  ctx.run.currentNodeId = ctx.prevNodeId ?? null;
  ctx.run.floor = ctx.prevFloor ?? 0;
  ctx.run.pendingScreen = 'MAP';
  appState.towerContext = null;
  towerController.run = ctx.run;
  towerController.saveRun();
  switchAppMode('TOWER');
}

function switchAppMode(mode) {
  stopAutoPlay();
  if (mode === 'TOWER') {
    if (appState.towerContext) {
      if (appState.battle?.phase === 'ENDED') {
        finishTowerBattleAndReturn();
        return;
      }
      if (appState.mode === 'DEPLOY') {
        exitTowerDeployToMap();
        return;
      }
      // 战斗进行中不允许跳过当前战斗直接退回大地图
      return;
    }
    dom.btnModeTower?.classList.add('active');
    dom.btnModeSandbox?.classList.remove('active');
    if (dom.stageSelect) dom.stageSelect.hidden = true;
    if (dom.resultModal) dom.resultModal.hidden = true;
    setCombatChromeVisible(false);
    towerController.open();
  } else {
    appState.towerContext = null;
    dom.btnModeSandbox?.classList.add('active');
    dom.btnModeTower?.classList.remove('active');
    if (dom.stageSelect) dom.stageSelect.hidden = false;
    setCombatChromeVisible(true);
    towerController.close();
    initStage(appState.stageIndex, false);
  }
}

function syncTowerPositionsFromCustom() {
  if (!appState.towerContext) return;
  const { run } = appState.towerContext;
  for (const cfg of appState.customPlayerUnits) {
    const hero = run.roster.find((h) => h.templateId === cfg.templateId);
    if (hero) {
      hero.x = cfg.x;
      hero.y = cfg.y;
      hero.facing = cfg.facing;
    }
  }
  towerController.saveRun();
}

function enterTowerBattlePrep(run, node, stage, prevMeta = {}) {
  stopAutoPlay();
  towerController.close();
  dom.btnModeTower?.classList.add('active');
  dom.btnModeSandbox?.classList.remove('active');
  setCombatChromeVisible(true);
  if (dom.stageSelect) dom.stageSelect.hidden = true;

  appState.towerContext = {
    run,
    node,
    stage,
    prevNodeId: prevMeta?.prevNodeId ?? null,
    prevFloor: prevMeta?.prevFloor ?? 0,
  };
  appState.mode = 'DEPLOY';
  appState.commanderSkillId = run.commanderSkillId;
  appState.selectedRules = [...(stage.defaultRules || [])];
  appState.customPlayerUnits = stage.playerUnits.map((slot) => {
    const roster = PLAYER_ROSTER.find((r) => r.id === slot.templateId);
    return {
      ...slot,
      raceId: roster?.raceId || 'human',
    };
  });
  appState.selectedHandIndex = null;
  appState.targetingStep = null;
  appState.pendingPivotData = null;
  appState.isAnimating = false;
  switchTab('combat');
  rebuildPreviewBattle();
  appState.selectedUnitId = appState.battle.units[0]?.id || null;
  dom.resultModal.hidden = true;
  dom.deckModal.hidden = true;
  dom.guideModal.hidden = true;
  renderStageBackdrop();
  renderAll();
}

function finishTowerBattleAndReturn() {
  const ctx = appState.towerContext;
  if (!ctx) return;
  const { run, node } = ctx;
  if (appState.battle.winner === TEAM_PLAYER) {
    resolveTowerBattleVictory(run, node, appState.battle);
  } else {
    resolveTowerBattleDefeat(run, node);
  }
  appState.towerContext = null;
  towerController.run = run;
  towerController.saveRun();
  dom.resultModal.hidden = true;
  switchAppMode('TOWER');
}

function currentStage() {
  return appState.towerContext ? appState.towerContext.stage : STAGES[appState.stageIndex];
}

function switchTab(tabId) {
  appState.activeTab = tabId;
  dom.tabButtons.forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  dom.tabPanes.forEach((p) => {
    p.classList.toggle('active', p.id === `tab-${tabId}`);
  });
}

function stopAutoPlay() {
  appState.autoPlaying = false;
  clearStsArrow();
}

function initStage(index, keepCustomSetup = false) {
  stopAutoPlay();
  appState.stageIndex = index;
  const stage = currentStage();
  appState.mode = 'DEPLOY';

  if (!keepCustomSetup) {
    appState.selectedRules = [...stage.defaultRules];
    appState.customPlayerUnits = stage.playerUnits.map((slot) => {
      const roster = PLAYER_ROSTER.find((r) => r.id === slot.templateId);
      const job = JOBS[roster.jobId];
      return {
        ...slot,
        raceId: roster.raceId,
        jobId: roster.jobId,
        equipmentIds: slot.equipmentIds ? [...slot.equipmentIds] : [...roster.equipmentIds],
        activeSkillId: job.defaultSkill,
        passiveSkillId: job.defaultPassive,
        reactionSkillId: job.defaultReaction,
        disabledCardSources: [],
      };
    });
    switchTab('rules');
  }

  appState.selectedHandIndex = null;
  appState.targetingStep = null;
  appState.pendingPivotData = null;
  appState.isAnimating = false;
  rebuildPreviewBattle();
  if (!appState.selectedUnitId || !appState.battle.units.some((u) => u.id === appState.selectedUnitId)) {
    appState.selectedUnitId = appState.battle.units[0]?.id || null;
  }
  dom.resultModal.hidden = true;
  dom.deckModal.hidden = true;
  dom.guideModal.hidden = true;
  renderStageBackdrop();
  renderAll();
}

function renderStageBackdrop() {
  if (!dom.stageArtBg) return;
  dom.stageArtBg.innerHTML = getStageBackdropSvg(currentStage().id);
}

function rebuildPreviewBattle() {
  const stage = currentStage();
  if (appState.towerContext) {
    syncTowerPositionsFromCustom();
    const { run, node } = appState.towerContext;
    const unitHpOverrides = {};
    for (const h of run.roster) {
      unitHpOverrides[h.templateId] = h.hp;
    }
    appState.battle = createBattleState(
      stage,
      {
        playerUnits: appState.customPlayerUnits,
        commanderSkillId: run.commanderSkillId,
        relics: run.relics,
        upgradeMap: getUpgradeMapForRun(run),
        unitHpOverrides,
      },
      appState.selectedRules,
      node.seed
    );
  } else {
    appState.battle = createBattleState(
      stage,
      { playerUnits: appState.customPlayerUnits, commanderSkillId: appState.commanderSkillId },
      appState.selectedRules
    );
  }
}

async function startBattle() {
  stopAutoPlay();
  appState.mode = 'BATTLE';
  appState.selectedHandIndex = null;
  appState.targetingStep = null;
  rebuildPreviewBattle();
  switchTab('combat');
  renderAll();
  await animator.playOpeningSynergyShowcase(appState.battle, getUnitSynergyBreakdown);
  await runEnemyTurnsUntilPlayerTurn();
}

function showBattleResultIfEnded() {
  if (appState.battle.phase !== 'ENDED') return false;
  stopAutoPlay();
  const isWin = appState.battle.winner === TEAM_PLAYER;
  dom.resultTitle.textContent = isWin ? '🏆 战斗胜利！' : '💔 战斗失败';
  if (appState.towerContext) {
    dom.resultDesc.textContent = isWin
      ? `第 ${appState.towerContext.node.floor} 层激战告捷（${appState.battle.turnCount} 次行动）！点击下方按钮保存剩余血量并抽取战利品。`
      : '远征小队全灭……点击下方按钮结算本次高塔远征，可将表现优异的英雄铭刻至回响殿堂。';
    dom.btnResultReset.textContent = '🏰 结算并返回高塔';
    dom.btnResultClose.hidden = true;
  } else {
    dom.resultDesc.textContent = isWin
      ? `共历经 ${appState.battle.turnCount} 次行动，成功击溃敌方全员！`
      : '我方全员阵亡。点击「回到布阵微调」将保留刚才的站位、转职与三槽技能供你继续优化！';
    dom.btnResultReset.textContent = '回到布阵微调';
    dom.btnResultClose.hidden = false;
  }
  dom.resultModal.hidden = false;
  return true;
}

async function playSingleTurnRaw() {
  appState.selectedHandIndex = null;
  appState.targetingStep = null;
  clearStsArrow();
  appState.isAnimating = true;
  renderControls();

  const res = stepOneTurn(appState.battle);
  if (res && res.events) {
    await animator.playTurnEvents(res.events);
  }

  appState.isAnimating = false;
  renderAll();
  showBattleResultIfEnded();
}

async function runEnemyTurnsUntilPlayerTurn() {
  while (
    appState.mode === 'BATTLE' &&
    !appState.autoPlaying &&
    appState.battle.phase !== 'ENDED'
  ) {
    const nextUnit = appState.battle.units.find((u) => u.id === appState.battle.activeUnitId);
    if (!nextUnit || nextUnit.team !== TEAM_ENEMY) break;
    await new Promise((r) => setTimeout(r, Math.round(300 * appState.speedScale)));
    await playSingleTurnRaw();
  }
}

async function runSingleTurnWithAnimation() {
  if (appState.mode !== 'BATTLE' || appState.isAnimating || appState.battle.phase === 'ENDED') {
    return;
  }
  await playSingleTurnRaw();
  if (appState.battle.phase !== 'ENDED') {
    await runEnemyTurnsUntilPlayerTurn();
  }
}

async function runAutoLoop() {
  if (appState.mode !== 'BATTLE' || appState.autoPlaying || appState.battle.phase === 'ENDED') return;
  appState.autoPlaying = true;
  renderControls();

  while (appState.autoPlaying && appState.mode === 'BATTLE' && appState.battle.phase !== 'ENDED') {
    if (!appState.isAnimating) {
      await playSingleTurnRaw();
    }
    if (!appState.autoPlaying || appState.battle.phase === 'ENDED') break;
    await new Promise((r) => setTimeout(r, Math.round(340 * appState.speedScale)));
  }

  appState.autoPlaying = false;
  renderControls();
}

function isDeployTileValid(x, y) {
  const stage = currentStage();
  if (x < 0 || x >= stage.cols || y < 0 || y >= stage.rows) return false;
  if (!stage.deployCols.includes(x)) return false;
  const terrain = stage.terrain[`${x},${y}`] || TERRAIN.PLAIN;
  return terrain !== TERRAIN.OBSTACLE;
}

/**
 * 2.5D 透视下使用 elementsFromPoint 精准识别鼠标下的地板格坐标
 */
function getTileCoordsFromPointer(clientX, clientY) {
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    if (el.classList && el.classList.contains('tile')) {
      return {
        x: Number(el.dataset.x),
        y: Number(el.dataset.y),
      };
    }
  }
  return null;
}

function getUnitTargetFromPointer(clientX, clientY, validUnitIds = null) {
  const battle = appState.battle;
  if (!battle) return null;
  const els = document.elementsFromPoint(clientX, clientY);
  const okUnit = (u) => u && u.alive && (!validUnitIds || validUnitIds.includes(u.id));
  for (const el of els) {
    const slotEl = el.closest ? el.closest('.unit-slot[data-unit-id]') : null;
    if (slotEl) {
      const u = battle.units.find((x) => x.id === slotEl.dataset.unitId);
      if (okUnit(u)) return u;
    }
  }
  for (const el of els) {
    if (el.classList && el.classList.contains('tile')) {
      const x = Number(el.dataset.x);
      const y = Number(el.dataset.y);
      const u = battle.units.find((q) => q.alive && q.x === x && q.y === y);
      if (okUnit(u)) return u;
    }
  }
  return null;
}

function getValidUnitIdsForStep(step) {
  if (!step) return null;
  if (step.type === 'CARRIER') return step.validCarrierIds;
  if (step.type === 'ALLY_TARGET' || step.type === 'COMMANDER_TARGET') return step.validTargetIds;
  return null;
}

function startUnitPointerDown(e, unit) {
  if (e.button === 2 && appState.mode === 'DEPLOY' && unit.team === TEAM_PLAYER) {
    e.preventDefault();
    const cfg = appState.customPlayerUnits.find((c) => c.templateId === unit.templateId);
    if (cfg) {
      const idx = FACING_ORDER.indexOf(cfg.facing);
      cfg.facing = FACING_ORDER[(idx + 1) % FACING_ORDER.length];
      appState.selectedUnitId = unit.id;
      rebuildPreviewBattle();
      renderAll();
    }
    return;
  }

  if (e.button !== 0) return;

  if (appState.mode === 'BATTLE' && appState.targetingStep) {
    e.preventDefault();
    e.stopPropagation();
    appState._suppressTileClickUntil = performance.now() + 300;
    const validIds = getValidUnitIdsForStep(appState.targetingStep);
    const hit = validIds ? getUnitTargetFromPointer(e.clientX, e.clientY, validIds) : null;
    const tgt = hit || unit;
    handleTileClick(tgt.x, tgt.y);
    return;
  }

  if (appState.mode !== 'DEPLOY' || unit.team !== TEAM_PLAYER) {
    appState.selectedUnitId = unit.id;
    renderBoard();
    renderInspector();
    return;
  }

  e.preventDefault();
  appState.drag = {
    unitId: unit.id,
    templateId: unit.templateId,
    startX: e.clientX,
    startY: e.clientY,
    active: false,
    hoverPos: null,
    unitSnapshot: unit,
  };
}

function clearStsArrow() {
  if (dom.stsArrowLayer) dom.stsArrowLayer.innerHTML = '';
}

function renderStsArrow(x1, y1, x2, y2, isValid = false) {
  if (!dom.stsArrowLayer) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const ctrlX = x1 + dx * 0.32;
  const ctrlY = Math.min(y1, y2) - Math.max(95, Math.abs(dx) * 0.25);
  const ang = (Math.atan2(y2 - ctrlY, x2 - ctrlX) * 180) / Math.PI;
  const col = isValid ? '#34d399' : '#fbbf24';
  const glowCol = isValid ? 'rgba(52,211,153,0.4)' : 'rgba(251,191,36,0.35)';

  dom.stsArrowLayer.innerHTML = `
    <path d="M ${x1} ${y1} Q ${ctrlX} ${ctrlY} ${x2} ${y2}" fill="none" stroke="${glowCol}" stroke-width="10" stroke-linecap="round"/>
    <path class="sts-arrow-path" d="M ${x1} ${y1} Q ${ctrlX} ${ctrlY} ${x2} ${y2}" stroke="${col}" stroke-width="4.5"/>
    <g transform="translate(${x2}, ${y2}) rotate(${ang})">
      <polygon points="8,0 -10,-8 -6,0 -10,8" fill="${col}" stroke="#0f172a" stroke-width="1.5"/>
    </g>
  `;
}

function isTileValidForCardDrag(dragInfo, pos) {
  if (!pos || !appState.battle) return false;
  const u = appState.battle.units.find((x) => x.alive && x.x === pos.x && x.y === pos.y);
  return Boolean(u && dragInfo.validCarrierIds.includes(u.id));
}

function isPointerOverDiscardBin(clientX, clientY) {
  if (!dom.discardBin || appState.mode !== 'BATTLE' || appState.battle?.phase === 'ENDED') return false;
  const r = dom.discardBin.getBoundingClientRect();
  const pad = 10;
  return clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad;
}

function updateDiscardBinDragUi(over, cardDef = null) {
  if (!dom.discardBin) return;
  dom.discardBin.classList.toggle('drag-over', Boolean(over));
  if (dom.discardBinHint) {
    if (over && cardDef) {
      const status = getCommanderSkillStatus(appState.battle);
      const sk = status.skill;
      const cost = cardDef.cost || 1;
      if (status.available && sk.id === 'arcane_smelt') {
        dom.discardBinHint.textContent = `🔥 +${Math.ceil(cost / 2)} 能量`;
      } else if (status.available && sk.id === 'tactical_cycle') {
        dom.discardBinHint.textContent = `🃏 重抽1张${cost >= 3 ? '+1费' : ''}`;
      } else {
        dom.discardBinHint.textContent = '松手弃置';
      }
    } else if (appState.battle?.playerDeck) {
      dom.discardBinHint.textContent = `已消耗 ${appState.battle.playerDeck.exhaust.length}`;
    }
  }
}

function handleGlobalPointerMove(e) {
  if (appState.cardDrag) {
    const cd = appState.cardDrag;
    const dist = Math.hypot(e.clientX - cd.startX, e.clientY - cd.startY);
    if (!cd.active && dist >= 8) {
      cd.active = true;
      cd.cardEl?.classList.add('dragging-card');
      appState.selectedHandIndex = cd.handIndex;
      if (cd.playable) {
        appState.targetingStep = {
          type: 'CARRIER',
          handIndex: cd.handIndex,
          cardId: cd.cardId,
          validCarrierIds: cd.validCarrierIds,
        };
      }
      renderBoard();
    }
    if (cd.active) {
      const overBin = isPointerOverDiscardBin(e.clientX, e.clientY);
      updateDiscardBinDragUi(overBin, CARDS[cd.cardId]);
      const pos = overBin ? null : getTileCoordsFromPointer(e.clientX, e.clientY);
      const hitUnit = overBin ? null : getUnitTargetFromPointer(e.clientX, e.clientY, cd.validCarrierIds);
      const valid = overBin || (cd.playable && Boolean(hitUnit));
      void pos;
      renderStsArrow(cd.originX, cd.originY, e.clientX, e.clientY, valid);
    }
    return;
  }

  if (appState.targetingStep && appState.selectedHandIndex !== null) {
    const cardEls = dom.handCards?.querySelectorAll('.hand-card');
    const cardEl = cardEls?.[appState.selectedHandIndex];
    if (cardEl) {
      const rect = cardEl.getBoundingClientRect();
      const pos = getTileCoordsFromPointer(e.clientX, e.clientY);
      const step = appState.targetingStep;
      let isValid = false;
      const validIds = getValidUnitIdsForStep(step);
      if (validIds) {
        isValid = Boolean(getUnitTargetFromPointer(e.clientX, e.clientY, validIds));
      } else if (pos && step.type === 'PIVOT_TILE' && step.validDests.some((d) => d.x === pos.x && d.y === pos.y)) {
        isValid = true;
      }
      renderStsArrow(rect.left + rect.width / 2, rect.top + 8, e.clientX, e.clientY, isValid);
    }
  } else if (appState.targetingStep?.type === 'COMMANDER_TARGET' && dom.commanderSkillBox) {
    const rect = dom.commanderSkillBox.getBoundingClientRect();
    const isValid = Boolean(getUnitTargetFromPointer(e.clientX, e.clientY, appState.targetingStep.validTargetIds));
    renderStsArrow(rect.left + rect.width / 2, rect.top + 8, e.clientX, e.clientY, isValid);
  }

  if (!appState.drag) return;
  const d = appState.drag;
  const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);

  if (!d.active && dist >= 6) {
    d.active = true;
    const originSlot = dom.unitLayer.querySelector(`.unit-slot[data-unit-id="${d.unitId}"]`);
    if (originSlot) originSlot.classList.add('dragging-origin');

    dom.dragGhost.innerHTML = `
      <div class="unit-token player" style="width:100%;height:100%;transform:none;">
        ${getCharacterPortraitSvg(d.unitSnapshot.jobId, 'player', 'unit-standee-art', d.unitSnapshot.raceId, d.unitSnapshot.equipmentIds)}
      </div>
    `;
    dom.dragGhost.hidden = false;
  }

  if (d.active) {
    dom.dragGhost.style.left = `${e.clientX}px`;
    dom.dragGhost.style.top = `${e.clientY}px`;
    const pos = getTileCoordsFromPointer(e.clientX, e.clientY);
    const changed = pos?.x !== d.hoverPos?.x || pos?.y !== d.hoverPos?.y;
    if (changed) {
      d.hoverPos = pos;
      updateDragHighlights();
    }
  }
}

function handleGlobalPointerUp(e) {
  if (appState.cardDrag) {
    const cd = appState.cardDrag;
    appState.cardDrag = null;
    cd.cardEl?.classList.remove('dragging-card');
    clearStsArrow();
    const overBin = cd.active && isPointerOverDiscardBin(e.clientX, e.clientY);
    updateDiscardBinDragUi(false);

    if (!cd.active) {
      if (cd.playable) {
        handleHandCardClick(cd.handIndex);
      }
      return;
    }

    if (overBin) {
      appState.selectedHandIndex = null;
      appState.targetingStep = null;
      const res = discardHandCard(appState.battle, cd.handIndex);
      if (res.ok) {
        renderAll();
        if (res.skillTriggered && (res.energyGained > 0 || res.drewCard)) {
          animator.playCommanderSkillFx(res.event);
        }
      }
      return;
    }

    const hitCarrier = cd.playable ? getUnitTargetFromPointer(e.clientX, e.clientY, cd.validCarrierIds) : null;
    if (hitCarrier) {
      handleTileClick(hitCarrier.x, hitCarrier.y);
    } else {
      appState.selectedHandIndex = null;
      appState.targetingStep = null;
      renderAll();
    }
    return;
  }

  if (!appState.drag) return;
  const d = appState.drag;
  appState.drag = null;
  dom.dragGhost.hidden = true;
  clearDragHighlights();

  const originSlot = dom.unitLayer.querySelector(`.unit-slot[data-unit-id="${d.unitId}"]`);
  if (originSlot) originSlot.classList.remove('dragging-origin');

  if (!d.active) {
    appState.selectedUnitId = d.unitId;
    renderBoard();
    renderInspector();
    return;
  }

  if (d.hoverPos && isDeployTileValid(d.hoverPos.x, d.hoverPos.y)) {
    const movingCfg = appState.customPlayerUnits.find((u) => u.templateId === d.templateId);
    const occupantCfg = appState.customPlayerUnits.find(
      (u) => u.x === d.hoverPos.x && u.y === d.hoverPos.y
    );
    if (movingCfg) {
      if (occupantCfg && occupantCfg.templateId !== movingCfg.templateId) {
        occupantCfg.x = movingCfg.x;
        occupantCfg.y = movingCfg.y;
      }
      movingCfg.x = d.hoverPos.x;
      movingCfg.y = d.hoverPos.y;
      appState.selectedUnitId = d.unitId;
      rebuildPreviewBattle();
      renderAll();
    }
  }
}

function clearDragHighlights() {
  dom.boardTiles.querySelectorAll('.tile').forEach((el) => {
    el.classList.remove('drag-valid', 'drag-swap', 'drag-invalid');
  });
}

function updateDragHighlights() {
  clearDragHighlights();
  if (!appState.drag || !appState.drag.hoverPos) return;
  const { x, y } = appState.drag.hoverPos;
  const tileEl = dom.boardTiles.querySelector(`.tile[data-x="${x}"][data-y="${y}"]`);
  if (!tileEl) return;

  if (!isDeployTileValid(x, y)) {
    tileEl.classList.add('drag-invalid');
    return;
  }
  const occupant = appState.customPlayerUnits.find(
    (u) => u.x === x && u.y === y && u.templateId !== appState.drag.templateId
  );
  tileEl.classList.add(occupant ? 'drag-swap' : 'drag-valid');
}

function handleTileClick(x, y) {
  if (appState.isAnimating) return;
  const battle = appState.battle;
  const clickedUnit = battle.units.find((u) => u.alive && u.x === x && u.y === y);

  if (appState.mode === 'BATTLE' && appState.targetingStep) {
    const step = appState.targetingStep;
    const cardDef = CARDS[step.cardId];

    if (step.type === 'COMMANDER_TARGET') {
      if (clickedUnit && step.validTargetIds.includes(clickedUnit.id)) {
        const res = useTargetCommanderSkill(battle, clickedUnit.id);
        if (res.ok) {
          appState.targetingStep = null;
          appState.selectedHandIndex = null;
          appState.selectedUnitId = clickedUnit.id;
          renderAll();
          if (res.event) animator.playCommanderSkillFx(res.event);
          return;
        }
      }
      cancelCardTargeting();
      return;
    }

    if (step.type === 'CARRIER') {
      if (clickedUnit && step.validCarrierIds.includes(clickedUnit.id)) {
        if (cardDef.id === 'shield_guard' || cardDef.id === 'sanctuary_ward') {
          const allies =
            cardDef.id === 'shield_guard'
              ? getGuardTargetsForCarrier(battle, clickedUnit)
              : getSanctuaryTargetsForCarrier(battle, clickedUnit);
          appState.targetingStep = {
            type: 'ALLY_TARGET',
            handIndex: step.handIndex,
            cardId: step.cardId,
            carrierId: clickedUnit.id,
            validTargetIds: allies.map((a) => a.id),
          };
          renderAll();
          return;
        }
        if (cardDef.id === 'quick_pivot') {
          const dests = getPivotDestinationsForCarrier(battle, clickedUnit);
          appState.targetingStep = {
            type: 'PIVOT_TILE',
            handIndex: step.handIndex,
            cardId: step.cardId,
            carrierId: clickedUnit.id,
            validDests: dests,
          };
          renderAll();
          return;
        }
        const res = playHandCard(battle, step.handIndex, clickedUnit.id);
        if (res.ok) {
          animator.playCardAttachPulse({ x: clickedUnit.x, y: clickedUnit.y });
          appState.selectedHandIndex = null;
          appState.targetingStep = null;
          clearStsArrow();
          appState.selectedUnitId = clickedUnit.id;
          renderAll();
        }
      } else if (step.type === 'CARRIER' && !clickedUnit) {
        cancelCardTargeting();
      } else if (step.type === 'CARRIER') {
        cancelCardTargeting();
      }
      return;
    }

    if (step.type === 'ALLY_TARGET') {
      if (clickedUnit && step.validTargetIds.includes(clickedUnit.id)) {
        const res = playHandCard(battle, step.handIndex, step.carrierId, {
          designatedTargetId: clickedUnit.id,
        });
        if (res.ok) {
          animator.playCardAttachPulse({ x: clickedUnit.x, y: clickedUnit.y }, '#38bdf8');
          appState.selectedHandIndex = null;
          appState.targetingStep = null;
          clearStsArrow();
          appState.selectedUnitId = step.carrierId;
          renderAll();
          return;
        }
      }
      cancelCardTargeting();
      return;
    }

    if (step.type === 'PIVOT_TILE') {
      const okDest = step.validDests.find((d) => d.x === x && d.y === y);
      if (okDest) {
        clearStsArrow();
        appState.pendingPivotData = {
          handIndex: step.handIndex,
          carrierId: step.carrierId,
          targetPos: { x, y },
        };
        dom.facingModal.hidden = false;
        return;
      }
      cancelCardTargeting();
      return;
    }

    // 点击非目标格子或空地时，自动取消本次选牌瞄准
    cancelCardTargeting();
    return;
  }

  if (clickedUnit) {
    appState.selectedUnitId = clickedUnit.id;
    renderBoard();
    renderInspector();
  }
}

function cancelCardTargeting() {
  appState.selectedHandIndex = null;
  appState.targetingStep = null;
  appState.cardDrag = null;
  appState.pendingPivotData = null;
  clearStsArrow();
  renderAll();
}

function handleHandCardClick(handIndex) {
  if (appState.mode !== 'BATTLE' || appState.isAnimating || appState.battle.phase === 'ENDED') return;
  if (appState.autoPlaying) stopAutoPlay();

  const battle = appState.battle;
  const handCard = battle.playerDeck.hand[handIndex];
  if (!handCard) return;

  const playability = getCardPlayability(battle, handCard);
  if (!playability.playable) return;

  if (appState.selectedHandIndex === handIndex) {
    cancelCardTargeting();
    return;
  }

  appState.selectedHandIndex = handIndex;
  const cardDef = CARDS[handCard.cardId];
  const carriers = playability.validCarrierIds;

  if (carriers.length === 1) {
    const carrierId = carriers[0];
    const carrier = battle.units.find((u) => u.id === carrierId);
    if (cardDef.id === 'shield_guard' || cardDef.id === 'sanctuary_ward') {
      const allies =
        cardDef.id === 'shield_guard'
          ? getGuardTargetsForCarrier(battle, carrier)
          : getSanctuaryTargetsForCarrier(battle, carrier);
      appState.targetingStep = {
        type: 'ALLY_TARGET',
        handIndex,
        cardId: cardDef.id,
        carrierId,
        validTargetIds: allies.map((a) => a.id),
      };
      renderAll();
      return;
    }
    if (cardDef.id === 'quick_pivot') {
      const dests = getPivotDestinationsForCarrier(battle, carrier);
      appState.targetingStep = {
        type: 'PIVOT_TILE',
        handIndex,
        cardId: cardDef.id,
        carrierId,
        validDests: dests,
      };
      renderAll();
      return;
    }
  }

  appState.targetingStep = {
    type: 'CARRIER',
    handIndex,
    cardId: cardDef.id,
    validCarrierIds: carriers,
  };
  renderAll();
}

function renderDeckModal() {
  const battle = appState.battle;
  const sum = getDeckProbabilitySummary(battle, TEAM_PLAYER);
  const tab = appState.activeDeckTab || 'draw';

  const tabsHtml = [
    { id: 'draw', label: `🎴 抽牌堆 (${sum.totalRemaining})` },
    { id: 'hand', label: `🖐️ 当前手牌 (${sum.hand.length})` },
    { id: 'exhaust', label: `🔥 已消耗 (${sum.exhaust.length})` },
    { id: 'codex', label: `📖 全卡牌图鉴 (${Object.keys(CARDS).length})` },
  ]
    .map(
      (t) =>
        `<button class="guide-tab-btn ${tab === t.id ? 'active' : ''}" data-deck-tab="${t.id}">${t.label}</button>`
    )
    .join('');

  let contentHtml = '';
  if (tab === 'draw') {
    contentHtml =
      sum.groups.length === 0
        ? '<div class="empty-tip" style="padding:18px;">抽牌堆已抽空（或当前开启了纯械无卡令）。</div>'
        : `<div class="deck-card-grid">${sum.groups
            .map((g) => {
              const def = g.cardDef || CARDS[g.cardId];
              if (!def) return '';
              const theme = getCardTheme(def);
              return `
                <div class="sts-card theme-${theme}" ${tipAttrs(`${def.name}（剩余 ${g.count} 张 · ${g.probabilityPct}%）`, `${def.description}\n绑定载体：${def.bindingLabel}`)}>
                  ${renderCardInnerHtml(def, {
                    countBadge: `×${g.count}`,
                    probPct: g.probabilityPct,
                  })}
                </div>
              `;
            })
            .join('')}</div>`;
  } else if (tab === 'hand') {
    contentHtml =
      sum.hand.length === 0
        ? '<div class="empty-tip" style="padding:18px;">当前手中暂无卡牌。</div>'
        : `<div class="deck-card-grid">${sum.hand
            .map((c) => {
              const def = CARDS[c.cardId];
              if (!def) return '';
              const theme = getCardTheme(def);
              return `
                <div class="sts-card theme-${theme}" ${tipAttrs(def.name, `${def.description}\n来源：${c.sourceName || '装备'}`)}>
                  ${renderCardInnerHtml(def, { sourceCategory: c.sourceCategory })}
                </div>
              `;
            })
            .join('')}</div>`;
  } else if (tab === 'exhaust') {
    contentHtml =
      sum.exhaust.length === 0
        ? '<div class="empty-tip" style="padding:18px;">尚未消耗任何卡牌（打出的卡牌或阵亡载体绑定牌会永久移入此处）。</div>'
        : `<div class="deck-card-grid">${sum.exhaust
            .map((c) => {
              const def = CARDS[c.cardId];
              if (!def) return '';
              const theme = getCardTheme(def);
              return `
                <div class="sts-card theme-${theme} exhausted" ${tipAttrs(`${def.name}（已消耗）`, `${def.description}\n一次性消耗后本局不再洗回抽牌堆。`)}>
                  ${renderCardInnerHtml(def, { sourceCategory: c.sourceCategory })}
                </div>
              `;
            })
            .join('')}</div>`;
  } else {
    contentHtml = `<div class="deck-card-grid">${Object.values(CARDS)
      .map((def) => {
        const theme = getCardTheme(def);
        return `
          <div class="sts-card theme-${theme}" ${tipAttrs(`${def.name}（${def.cost || 1} 费）`, `${def.description}\n绑定载体：${def.bindingLabel}`)}>
            ${renderCardInnerHtml(def)}
          </div>
        `;
      })
      .join('')}</div>`;
  }

  dom.deckModal.innerHTML = `
    <div class="deck-dialog">
      <header class="prep-header">
        <div class="prep-title-group">
          <h2>📚 统帅卡牌库与抽牌概率（一次性消耗不回池）</h2>
          <span class="badge-pill">抽牌堆 ${sum.totalRemaining} · 手牌 ${sum.hand.length} · 已消耗 ${sum.exhaust.length}</span>
        </div>
        <button id="btn-close-deck" class="btn btn-gold">关闭</button>
      </header>
      <div class="guide-tabs">${tabsHtml}</div>
      <div class="deck-body">${contentHtml}</div>
    </div>
  `;

  dom.deckModal.querySelector('#btn-close-deck')?.addEventListener('click', () => {
    dom.deckModal.hidden = true;
  });
  dom.deckModal.querySelectorAll('[data-deck-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeDeckTab = btn.getAttribute('data-deck-tab');
      renderDeckModal();
    });
  });
}

function renderSynergies() {
  const syn = appState.battle.synergies?.player;
  if (!syn || syn.entries.length === 0) {
    dom.synergyBar.innerHTML = '';
    return;
  }

  dom.synergyBar.innerHTML = syn.entries
    .map((e) => {
      const tipBody = e.tiers.map((t) => `${e.count >= t.count ? '✓ ' : ''}${t.label}`).join('\n');
      return `
        <div class="synergy-chip ${e.activeTier ? 'active' : ''}" ${tipAttrs(`${e.icon} ${e.name}（${e.count}/${e.nextTarget}）`, tipBody)}>
          <span>${e.icon}</span>
          <span>${e.name}</span>
          <span class="synergy-count">${e.count}/${e.nextTarget}</span>
        </div>
      `;
    })
    .join('');
}

function renderGuideModal() {
  const curSection =
    GUIDE_SECTIONS.find((s) => s.id === appState.activeGuideSection) || GUIDE_SECTIONS[0];
  const tabsHtml = GUIDE_SECTIONS.map(
    (s) =>
      `<button class="guide-tab-btn ${s.id === curSection.id ? 'active' : ''}" data-guide-tab="${s.id}">${s.icon} ${s.title}</button>`
  ).join('');
  const cardsHtml = curSection.items
    .map(
      (item) => `
      <div class="guide-card">
        <div class="guide-card-head">
          <span class="guide-card-title">${item.title}</span>
          <span class="guide-card-badge">${item.badge || '词条'}</span>
        </div>
        <div class="guide-card-body">${item.body}</div>
      </div>
    `
    )
    .join('');

  dom.guideModal.innerHTML = `
    <div class="guide-dialog">
      <header class="prep-header">
        <div class="prep-title-group">
          <h2>📖 战斗词条与系统百科说明</h2>
          <span class="badge-pill">鼠标悬浮战场任意词条/卡牌/地形均可弹出即时提示</span>
        </div>
        <button id="btn-close-guide" class="btn btn-gold">关闭</button>
      </header>
      <div class="guide-tabs">${tabsHtml}</div>
      <div class="guide-grid">${cardsHtml}</div>
    </div>
  `;

  dom.guideModal.querySelector('#btn-close-guide')?.addEventListener('click', () => {
    dom.guideModal.hidden = true;
  });
  dom.guideModal.querySelectorAll('[data-guide-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.activeGuideSection = btn.getAttribute('data-guide-tab');
      renderGuideModal();
    });
  });
}

function setupGlobalTooltip() {
  const tipEl = dom.globalTooltip;
  if (!tipEl) return;

  const positionTip = (x, y) => {
    const pad = 12;
    const rect = tipEl.getBoundingClientRect();
    let left = x + 15;
    let top = y + 15;
    if (left + rect.width > window.innerWidth - pad) {
      left = Math.max(pad, x - rect.width - 14);
    }
    if (top + rect.height > window.innerHeight - pad) {
      top = Math.max(pad, y - rect.height - 14);
    }
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  };

  document.addEventListener('pointerover', (e) => {
    if (appState.drag) {
      tipEl.hidden = true;
      return;
    }
    const target = e.target?.closest?.('[data-tip-title]');
    if (!target) return;
    const title = target.dataset.tipTitle;
    const body = target.dataset.tipBody || '';
    if (!title) return;
    tipEl.innerHTML = `
      <div class="global-tooltip-title"></div>
      <div class="global-tooltip-body"></div>
    `;
    tipEl.querySelector('.global-tooltip-title').textContent = title;
    tipEl.querySelector('.global-tooltip-body').textContent = body;
    tipEl.hidden = false;
    positionTip(e.clientX, e.clientY);
  });

  document.addEventListener('pointermove', (e) => {
    if (tipEl.hidden) return;
    if (appState.drag) {
      tipEl.hidden = true;
      return;
    }
    const target = e.target?.closest?.('[data-tip-title]');
    if (!target) {
      tipEl.hidden = true;
      return;
    }
    positionTip(e.clientX, e.clientY);
  });

  document.addEventListener('pointerout', (e) => {
    const fromTarget = e.target?.closest?.('[data-tip-title]');
    if (!fromTarget) return;
    const toTarget = e.relatedTarget?.closest?.('[data-tip-title]');
    if (fromTarget !== toTarget) {
      tipEl.hidden = true;
    }
  });
}

function renderControls() {
  const isDeploy = appState.mode === 'DEPLOY';
  const isEnded = appState.battle?.phase === 'ENDED';
  const isAuto = appState.autoPlaying;
  const busy = appState.isAnimating;
  const isTower = Boolean(appState.towerContext);

  dom.btnStart.hidden = !isDeploy;
  dom.btnOpenPrep.hidden = !isDeploy;
  dom.btnRestoreDefault.hidden = !isDeploy || isTower;
  dom.btnStep.hidden = isDeploy;
  dom.btnAuto.hidden = isDeploy;
  dom.btnPause.hidden = isDeploy || !isAuto;
  dom.btnSpeed.hidden = isDeploy;
  dom.btnReset.hidden = isDeploy || isTower;

  dom.btnStep.disabled = isEnded || isAuto || busy;
  dom.btnAuto.disabled = isEnded || isAuto;
  dom.btnReset.disabled = busy && !isAuto;
  dom.btnSpeed.textContent = appState.speedLabel;

  dom.phaseBadge.className = 'phase-badge';
  if (isDeploy) {
    dom.phaseBadge.textContent = '战前布阵';
  } else if (isEnded) {
    dom.phaseBadge.textContent = appState.battle.winner === TEAM_PLAYER ? '胜利终局' : '战败终局';
  } else if (busy) {
    dom.phaseBadge.textContent = '演武动作中';
    dom.phaseBadge.classList.add('animating');
  } else if (isAuto) {
    dom.phaseBadge.textContent = '自动演武';
    dom.phaseBadge.classList.add('auto');
  } else {
    dom.phaseBadge.textContent = `我方决策 · 回合 ${appState.battle.turnCount}`;
    dom.phaseBadge.classList.add('paused');
  }

  dom.activeRulesPills.innerHTML = appState.selectedRules
    .map((rid) => `<span class="rule-pill">${MATCH_RULES[rid]?.name || rid}</span>`)
    .join('');
}

function renderBanner() {
  dom.actionBanner.className = 'action-banner';
  if (appState.mode === 'DEPLOY') {
    if (appState.towerContext) {
      dom.actionBanner.innerHTML = `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;">🏰 高塔第 ${appState.towerContext.node.floor} 层布阵：左键拖动己方调整站位、右键旋转朝向；注意各英雄已继承当前剩余 HP！</span><button id="btn-banner-tower-map" class="btn btn-ghost" style="padding:1px 9px;font-size:11px;margin-left:8px;flex-shrink:0;">🗺️ 返回高塔大地图</button>`;
      dom.actionBanner.querySelector('#btn-banner-tower-map')?.addEventListener('click', exitTowerDeployToMap);
    } else {
      dom.actionBanner.textContent =
        `📋 布阵：按住拖动己方立绘调站位；点「🛡️ 部队整备」可增减出战人数(1~6人)、转职${Object.keys(JOBS).length}职业、配四槽装备与查看羁绊！`;
    }
    return;
  }
  if (appState.targetingStep) {
    dom.actionBanner.classList.add('targeting');
    const cardDef = appState.targetingStep.cardId ? CARDS[appState.targetingStep.cardId] : null;
    let msg = '';
    if (appState.targetingStep.type === 'COMMANDER_TARGET') {
      const sk = COMMANDER_SKILLS[appState.targetingStep.skillId];
      msg = `${sk?.icon || '⚡'} 请点击高亮的己方角色发动【${sk?.name || '统帅技能'}】（右键 / ESC / 点击空地取消）`;
    } else if (appState.targetingStep.type === 'CARRIER') {
      msg = `🎯 请点击高亮载体角色以打出「${cardDef.name}」（右键 / ESC / 点击空地可取消）`;
    } else if (appState.targetingStep.type === 'ALLY_TARGET') {
      msg = `🛡️ 请点击高亮的友军目标作为「${cardDef.name}」对象（右键 / ESC 可取消）`;
    } else if (appState.targetingStep.type === 'PIVOT_TILE') {
      msg = '💨 请点击黄色高亮相邻空位完成「疾步换向」（右键 / ESC 可取消）';
    }
    dom.actionBanner.innerHTML = `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;">${msg}</span><button id="btn-cancel-card" class="btn btn-ghost" style="padding:1px 8px;font-size:11px;margin-left:8px;flex-shrink:0;">✕ 取消</button>`;
    dom.actionBanner.querySelector('#btn-cancel-card')?.addEventListener('click', cancelCardTargeting);
    return;
  }
  const active = appState.battle.units.find((u) => u.id === appState.battle.activeUnitId);
  if (appState.battle.phase === 'ENDED') {
    if (appState.towerContext) {
      const msg =
        appState.battle.winner === TEAM_PLAYER
          ? `🏆 第 ${appState.towerContext.node.floor} 层战斗胜利！请点击右侧按钮结算战利品并回到高塔。`
          : '💔 远征小队战败，请点击右侧按钮结算本次攀塔记录。';
      dom.actionBanner.innerHTML = `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;">${msg}</span><button id="btn-banner-tower-return" class="btn btn-gold" style="padding:2px 10px;font-size:11.5px;margin-left:8px;flex-shrink:0;">🏰 结算并返回高塔</button>`;
      dom.actionBanner.querySelector('#btn-banner-tower-return')?.addEventListener('click', finishTowerBattleAndReturn);
    } else {
      dom.actionBanner.textContent =
        appState.battle.winner === TEAM_PLAYER
          ? '🏆 战斗胜利！可点击「重回布阵」尝试无卡纯配置通关或其他关卡。'
          : '💔 战斗失败，点击「重回布阵」将保留刚才的站位与配装供你继续微调。';
    }
    return;
  }
  dom.actionBanner.textContent = active
    ? `⏸️ 我方决策窗：轮到【${active.name}】行动（敌方回合会自动推进！），本轮限用 1 张卡，点击「执行回合」开始演武。`
    : '时间轴推进中...';
}

function renderRules() {
  dom.rulesList.innerHTML = '';
  for (const rule of Object.values(MATCH_RULES)) {
    const label = document.createElement('label');
    label.className = 'rule-item';
    const checked = appState.selectedRules.includes(rule.id);
    label.innerHTML = `
      <input type="checkbox" ${checked ? 'checked' : ''} ${appState.mode === 'BATTLE' || appState.towerContext ? 'disabled' : ''} />
      <div>
        <div class="rule-name">${rule.name}</div>
        <div class="rule-desc">${rule.desc}</div>
      </div>
    `;
    const cb = label.querySelector('input');
    cb.addEventListener('change', () => {
      if (cb.checked) {
        if (!appState.selectedRules.includes(rule.id)) appState.selectedRules.push(rule.id);
      } else {
        appState.selectedRules = appState.selectedRules.filter((r) => r !== rule.id);
      }
      rebuildPreviewBattle();
      renderAll();
    });
    dom.rulesList.appendChild(label);
  }
}

function renderTimeline() {
  const timeline = simulateUpcomingTurns(appState.battle, 10);
  dom.ctTimeline.innerHTML = '';
  timeline.forEach((node, idx) => {
    const el = document.createElement('div');
    el.className = `ct-node ${node.team} ${idx === 0 ? 'first' : ''}`;
    el.innerHTML = `
      ${idx === 0 ? '<span class="ct-next-tag">NEXT</span>' : `<span>${idx + 1}.</span>`}
      <span>${node.name.split('（')[0]}</span>
    `;
    el.addEventListener('click', () => {
      appState.selectedUnitId = node.unitId;
      renderBoard();
      renderInspector();
    });
    dom.ctTimeline.appendChild(el);
  });
}

function renderBoard() {
  const battle = appState.battle;
  const stage = currentStage();
  document.documentElement.style.setProperty('--cols', String(battle.cols));
  document.documentElement.style.setProperty('--rows', String(battle.rows));

  const activeUnit = battle.units.find((u) => u.id === battle.activeUnitId);
  const prediction =
    battle.phase !== 'ENDED' && activeUnit ? predictUnitAction(battle, activeUnit.id) : null;

  const coverSet = new Set((prediction?.coveredTiles || []).map((t) => `${t.x},${t.y}`));
  const isHealCover = prediction?.spec?.targetType === 'ALLY';

  const highlightCoords = new Set();
  if (appState.targetingStep) {
    if (appState.targetingStep.type === 'CARRIER') {
      for (const uid of appState.targetingStep.validCarrierIds) {
        const u = battle.units.find((x) => x.id === uid);
        if (u) highlightCoords.add(`${u.x},${u.y}`);
      }
    } else if (appState.targetingStep.type === 'ALLY_TARGET' || appState.targetingStep.type === 'COMMANDER_TARGET') {
      for (const uid of appState.targetingStep.validTargetIds) {
        const u = battle.units.find((x) => x.id === uid);
        if (u) highlightCoords.add(`${u.x},${u.y}`);
      }
    } else if (appState.targetingStep.type === 'PIVOT_TILE') {
      for (const d of appState.targetingStep.validDests) {
        highlightCoords.add(`${d.x},${d.y}`);
      }
    }
  }

  const focusUnitForZoc =
    battle.units.find((u) => u.id === appState.selectedUnitId && u.alive) || activeUnit;
  const zocSet = new Set(
    focusUnitForZoc && isZocProvider(focusUnitForZoc)
      ? getUnitZocTiles(battle, focusUnitForZoc).map((t) => `${t.x},${t.y}`)
      : []
  );

  dom.boardTiles.innerHTML = '';
  for (let y = 0; y < battle.rows; y++) {
    for (let x = 0; x < battle.cols; x++) {
      const tile = document.createElement('div');
      const terrain = battle.terrain[`${x},${y}`] || TERRAIN.PLAIN;
      tile.dataset.x = String(x);
      tile.dataset.y = String(y);
      tile.className = `tile ${(x + y) % 2 === 1 ? 'checker' : ''} terrain-${terrain}`;
      if (appState.mode === 'DEPLOY' && stage.deployCols.includes(x) && terrain !== TERRAIN.OBSTACLE) {
        tile.classList.add('deploy-zone');
      }
      if (zocSet.has(`${x},${y}`)) {
        tile.classList.add('zoc-zone');
      }
      if (coverSet.has(`${x},${y}`)) {
        tile.classList.add('predicted-cover');
        if (isHealCover) tile.classList.add('heal');
      }
      if (highlightCoords.has(`${x},${y}`)) {
        tile.classList.add('highlight-target');
      }

      tile.dataset.tipTitle = `${TERRAIN_INFO[terrain].name} (${x},${y})`;
      tile.dataset.tipBody = TERRAIN_INFO[terrain].description;

      const coord = document.createElement('span');
      coord.className = 'tile-coord';
      coord.textContent = `${x},${y}`;
      tile.appendChild(coord);

      const terrainSvg = getTerrainIconSvg(terrain);
      if (terrainSvg) {
        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;height:100%;pointer-events:none;';
        wrap.innerHTML = terrainSvg;
        tile.appendChild(wrap);
      }

      if (terrain !== TERRAIN.PLAIN) {
        const tag = document.createElement('span');
        tag.className = 'tile-tag';
        tag.textContent =
          terrain === TERRAIN.OBSTACLE ? '石柱' : terrain === TERRAIN.MANA_CIRCLE ? '法阵' : '荆棘';
        tile.appendChild(tag);
      }

      tile.addEventListener('click', () => {
        if (performance.now() < (appState._suppressTileClickUntil || 0)) return;
        handleTileClick(x, y);
      });
      dom.boardTiles.appendChild(tile);
    }
  }

  const cs = getCellSize();
  const stepValidIds = getValidUnitIdsForStep(appState.targetingStep);
  dom.unitLayer.innerHTML = '';
  for (const unit of battle.units) {
    if (!unit.alive) continue;
    const isActiveUnit = unit.id === battle.activeUnitId && battle.phase !== 'ENDED';
    const slot = document.createElement('div');
    slot.className = `unit-slot ${unit.airborne ? 'airborne' : ''} ${isActiveUnit ? `is-active-slot ${unit.team === TEAM_ENEMY ? 'enemy-turn' : ''}` : ''}`;
    slot.dataset.unitId = unit.id;
    slot.style.zIndex = String(10 + unit.y);
    if (stepValidIds && stepValidIds.includes(unit.id)) slot.style.zIndex = String(40 + unit.y);
    slot.style.transform = `translate3d(${unit.x * cs}px, ${unit.y * cs}px, 2px)`;

    if (isActiveUnit && !unit.airborne) {
      const beam = document.createElement('div');
      beam.className = 'active-spotlight-beam';
      slot.appendChild(beam);
      const ring = document.createElement('div');
      ring.className = 'active-spotlight-ring';
      slot.appendChild(ring);
    }

    const shadow = document.createElement('div');
    shadow.className = 'ground-shadow';
    slot.appendChild(shadow);

    const token = document.createElement('div');
    token.className = `unit-token ${unit.team} ${unit.isBoss ? 'boss' : ''} ${unit.facing === FACING.W ? 'facing-left' : ''}`;
    if (appState.mode === 'DEPLOY' && unit.team === TEAM_PLAYER) {
      token.classList.add('draggable');
    }
    if (isActiveUnit) {
      token.classList.add('active-turn');
    }
    if (unit.id === appState.selectedUnitId) {
      token.classList.add('selected');
    }
    if (appState.targetingStep) {
      if (stepValidIds && stepValidIds.includes(unit.id)) token.classList.add('valid-card-target');
      else token.classList.add('non-target-pass');
    }

    const spDotsHtml = Array.from({ length: unit.maxSp })
      .map((_, idx) => `<span class="sp-dot ${idx < unit.sp ? 'filled' : ''}"></span>`)
      .join('');

    const attachedHtml = (unit.attachedCards || [])
      .map((ac) => {
        const cDef = CARDS[ac.cardId];
        const allyName = ac.designatedTargetId
          ? battle.units.find((u) => u.id === ac.designatedTargetId)?.name
          : null;
        const cls =
          cDef?.timingType === CARD_TIMING.REACTIVE_GUARD
            ? 'guard'
            : cDef?.timingType === CARD_TIMING.MODIFIER
            ? 'modifier'
            : '';
        const timingLabel = TIMING_LABEL[cDef?.timingType] || '附着效果';
        const tipBody = `${cDef?.description || ''}${allyName ? `\n🛡️ 守护目标：${allyName}` : ''}`;
        return `<span class="attached-pip ${cls}" ${tipAttrs(`${cDef?.name || ac.cardId}（${timingLabel} · 剩 ${ac.remainingActions} 次行动）`, tipBody)}>${cDef?.name?.slice(0, 1) || '卡'}${ac.remainingActions}</span>`;
      })
      .join('');

    const shieldPct = unit.shield > 0 ? Math.min(100, Math.round((unit.shield / unit.maxHp) * 100)) : 0;
    const strat = getJobTargetingStrategy(unit.jobId);
    const lockedObj = unit.lockedTargetId
      ? battle.units.find((x) => x.id === unit.lockedTargetId && x.alive)
      : null;
    const defaultTargetInfo =
      !lockedObj && unit.alive ? selectDefaultTarget(battle, unit) : null;
    const targetTipLine = lockedObj
      ? `\n🔒 当前锁定目标：${lockedObj.name}`
      : defaultTargetInfo?.target
      ? `\n🎯 ${appState.mode === 'DEPLOY' ? '开战默认目标' : '当前默认目标'}：${defaultTargetInfo.target.name}（${strat.icon}${strat.name}）`
      : '';
    const attachedTipLines = (unit.attachedCards || [])
      .map((ac) => {
        const cDef = CARDS[ac.cardId];
        const allyName = ac.designatedTargetId
          ? battle.units.find((u) => u.id === ac.designatedTargetId)?.name
          : null;
        return `\n🃏 附着「${cDef?.name || ac.cardId}」(剩${ac.remainingActions}次)${allyName ? `[护:${allyName}]` : ''}：${cDef?.description || ''}`;
      })
      .join('');
    token.dataset.tipTitle = `${unit.name}（${FACING_LABEL[unit.facing]}）`;
    token.dataset.tipBody = `HP ${unit.hp}/${unit.maxHp}${unit.shield > 0 ? ` (+${unit.shield}护盾)` : ''} | SP ${unit.sp}/${unit.maxSp} | CT ${unit.ct}/100\n🧭 索敌策略：${strat.icon} ${strat.name}${targetTipLine}${unit.airborne ? '\n🐉 滞空状态（免疫地面攻击）' : ''}${attachedTipLines}`;

    token.innerHTML = `
      <div class="unit-hud-top">
        ${unit.isBoss ? '<div class="boss-tag">👑 BOSS</div>' : ''}
        <div style="display:flex;align-items:center;gap:3px;">
          ${unit.team === TEAM_PLAYER ? `<span class="unit-color-dot" style="background:${getUnitLineColor(battle, unit).hex};"></span>` : ''}
          <div class="sp-dots">${spDotsHtml}</div>
          <div class="attached-badges">${attachedHtml}</div>
        </div>
        <div class="unit-bars">
          <div class="bar-track"><div class="bar-hp" style="width:${Math.round((unit.hp / unit.maxHp) * 100)}%"></div></div>
          ${shieldPct > 0 ? `<div class="bar-track"><div class="bar-shield" style="width:${shieldPct}%"></div></div>` : ''}
          <div class="bar-track"><div class="bar-ct" style="width:${Math.min(100, unit.ct)}%"></div></div>
        </div>
      </div>
      <div class="facing-arrow ${unit.facing}"></div>
      <div class="unit-standee">
        ${getCharacterPortraitSvg(unit.jobId, unit.team, 'unit-standee-art', unit.raceId, unit.equipmentIds)}
      </div>
    `;

    token.addEventListener('pointerdown', (e) => startUnitPointerDown(e, unit));
    token.addEventListener('contextmenu', (e) => e.preventDefault());
    slot.appendChild(token);
    dom.unitLayer.appendChild(slot);
  }

  renderIntentOverlay(prediction, activeUnit, cs);
}

const UNIT_LINE_COLORS = [
  '#38bdf8',
  '#fbbf24',
  '#34d399',
  '#c084fc',
  '#fb7185',
  '#f97316',
  '#a3e635',
  '#2dd4bf',
];

function getUnitLineColor(battle, unit) {
  if (!unit || unit.team !== TEAM_PLAYER) {
    return { hex: '#f87171', markerId: 'arrow-u-enemy' };
  }
  const players = (battle?.units || []).filter((u) => u.team === TEAM_PLAYER);
  const idx = Math.max(0, players.findIndex((u) => u.id === unit.id));
  const cIdx = idx % UNIT_LINE_COLORS.length;
  return { hex: UNIT_LINE_COLORS[cIdx], markerId: `arrow-u-${cIdx}` };
}

function cellCenter(pos, cs) {
  return {
    cx: pos.x * cs + cs / 2,
    cy: pos.y * cs + cs / 2,
  };
}

function drawHighlightedTargetArc(parts, fromUnit, targetUnit, colorHex, markerId, labelText, cs) {
  const p1 = cellCenter(fromUnit, cs);
  const p2 = cellCenter(targetUnit, cs);
  const r = cs * 0.34;
  const mx = (p1.cx + p2.cx) / 2;
  const my = (p1.cy + p2.cy) / 2;
  const pillW = Math.max(54, labelText.length * 10 + 14);
  parts.push(
    `<line x1="${p1.cx}" y1="${p1.cy}" x2="${p2.cx}" y2="${p2.cy}" stroke="${colorHex}" stroke-width="6.5" opacity="0.22" stroke-linecap="round"/>`,
    `<line x1="${p1.cx}" y1="${p1.cy}" x2="${p2.cx}" y2="${p2.cy}" stroke="${colorHex}" stroke-width="2.9" stroke-dasharray="6 3" opacity="0.96" marker-end="url(#${markerId})"/>`,
    `<g class="lock-reticle-ring">
       <circle cx="${p2.cx}" cy="${p2.cy}" r="${r}" fill="none" stroke="${colorHex}" stroke-width="2.4" stroke-dasharray="6 4"/>
       <line x1="${p2.cx - r - 4}" y1="${p2.cy}" x2="${p2.cx - r + 4}" y2="${p2.cy}" stroke="#fef08a" stroke-width="2"/>
       <line x1="${p2.cx + r - 4}" y1="${p2.cy}" x2="${p2.cx + r + 4}" y2="${p2.cy}" stroke="#fef08a" stroke-width="2"/>
       <line x1="${p2.cx}" y1="${p2.cy - r - 4}" x2="${p2.cx}" y2="${p2.cy - r + 4}" stroke="#fef08a" stroke-width="2"/>
       <line x1="${p2.cx}" y1="${p2.cy + r - 4}" x2="${p2.cx}" y2="${p2.cy + r + 4}" stroke="#fef08a" stroke-width="2"/>
     </g>`,
    `<rect x="${mx - pillW / 2}" y="${my - 10}" width="${pillW}" height="18" rx="9" fill="rgba(15,23,42,0.92)" stroke="${colorHex}" stroke-width="1.3"/>`,
    `<text x="${mx}" y="${my + 3}" text-anchor="middle" font-size="10.2" font-weight="700" fill="#fef3c7">${labelText}</text>`
  );
}

function renderIntentOverlay(prediction, activeUnit, cs) {
  const svg = dom.intentOverlay;
  const w = cs * currentStage().cols;
  const h = cs * currentStage().rows;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  dom.vfxSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const unitMarkers = UNIT_LINE_COLORS.map(
    (hex, idx) =>
      `<marker id="arrow-u-${idx}" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="${hex}"/></marker>`
  ).join('');

  const parts = [`
    <defs>
      <marker id="arrow-red" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#f87171"/>
      </marker>
      <marker id="arrow-green" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#34d399"/>
      </marker>
      <marker id="arrow-blue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8"/>
      </marker>
      <marker id="arrow-purple" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#c084fc"/>
      </marker>
      <marker id="arrow-amber" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
        <path d="M0,0 L0,6 L6,3 z" fill="#f59e0b"/>
      </marker>
      <marker id="arrow-u-enemy" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#f87171"/>
      </marker>
      ${unitMarkers}
    </defs>
  `];

  for (const guardian of appState.battle.units) {
    if (!guardian.alive) continue;
    for (const ac of guardian.attachedCards || []) {
      if (ac.cardId === 'shield_guard' && ac.designatedTargetId) {
        const ally = appState.battle.units.find((u) => u.id === ac.designatedTargetId && u.alive);
        if (ally) {
          const p1 = cellCenter(guardian, cs);
          const p2 = cellCenter(ally, cs);
          parts.push(
            `<line x1="${p1.cx}" y1="${p1.cy}" x2="${p2.cx}" y2="${p2.cy}" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="5 3" marker-end="url(#arrow-blue)"/>`
          );
        }
      }
    }
  }

  const selected = appState.battle.units.find((u) => u.id === appState.selectedUnitId && u.alive);

  if (appState.mode === 'DEPLOY') {
    for (const pu of appState.battle.units) {
      if (!pu.alive || pu.team !== TEAM_PLAYER) continue;
      if (selected && pu.id === selected.id) continue;
      const defInfo = selectDefaultTarget(appState.battle, pu);
      if (!defInfo?.target) continue;
      const p1 = cellCenter(pu, cs);
      const p2 = cellCenter(defInfo.target, cs);
      const { hex, markerId } = getUnitLineColor(appState.battle, pu);
      parts.push(
        `<line x1="${p1.cx}" y1="${p1.cy}" x2="${p2.cx}" y2="${p2.cy}" stroke="${hex}" stroke-width="2" stroke-dasharray="5 4" opacity="${selected ? '0.28' : '0.68'}" marker-end="url(#${markerId})"/>`
      );
    }
    if (selected) {
      const defInfo = selectDefaultTarget(appState.battle, selected);
      if (defInfo?.target) {
        const { hex, markerId } = getUnitLineColor(appState.battle, selected);
        drawHighlightedTargetArc(
          parts,
          selected,
          defInfo.target,
          hex,
          markerId,
          `${defInfo.strategy.icon}${defInfo.strategy.shortLabel}`,
          cs
        );
      }
    }
    svg.innerHTML = parts.join('');
    return;
  }

  if (prediction && activeUnit) {
    if (prediction.moved && prediction.path.length >= 2) {
      const pts = prediction.path
        .map((p) => {
          const c = cellCenter(p, cs);
          return `${c.cx},${c.cy}`;
        })
        .join(' ');
      parts.push(
        `<polyline points="${pts}" fill="none" stroke="#fde047" stroke-width="3" stroke-dasharray="6 4" opacity="0.9"/>`
      );
      const endC = cellCenter(prediction.moveTo, cs);
      parts.push(
        `<circle cx="${endC.cx}" cy="${endC.cy}" r="9" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="3 2"/>`
      );
    }

    const origin = cellCenter(prediction.moveTo, cs);
    for (const t of prediction.targets || []) {
      const targetUnit = appState.battle.units.find((u) => u.id === t.unitId);
      if (!targetUnit) continue;
      const dest = cellCenter(targetUnit, cs);
      const isHeal = t.isHeal;
      parts.push(
        `<line x1="${origin.cx}" y1="${origin.cy}" x2="${dest.cx}" y2="${dest.cy}" stroke="${
          isHeal ? '#34d399' : '#f87171'
        }" stroke-width="3" marker-end="url(#${isHeal ? 'arrow-green' : 'arrow-red'})"/>`
      );
    }

    if (prediction.followupMissile) {
      const fTarget = appState.battle.units.find((u) => u.id === prediction.followupMissile.targetId);
      if (fTarget) {
        const dest = cellCenter(fTarget, cs);
        parts.push(
          `<line x1="${origin.cx}" y1="${origin.cy}" x2="${dest.cx}" y2="${dest.cy}" stroke="#c084fc" stroke-width="2.5" stroke-dasharray="4 3" marker-end="url(#arrow-purple)"/>`
        );
      }
    }
  }

  // 战斗阶段：为已锁定目标的存活我方单位绘制各自专属颜色的细线；选中任意角色后高亮展示其锁定目标或当前默认攻击目标
  for (const pu of appState.battle.units) {
    if (!pu.alive || pu.team !== TEAM_PLAYER || !pu.lockedTargetId) continue;
    if (selected && pu.id === selected.id) continue;
    const lt = appState.battle.units.find((x) => x.id === pu.lockedTargetId && x.alive);
    if (!lt) continue;
    const p1 = cellCenter(pu, cs);
    const p2 = cellCenter(lt, cs);
    const { hex, markerId } = getUnitLineColor(appState.battle, pu);
    parts.push(
      `<line x1="${p1.cx}" y1="${p1.cy}" x2="${p2.cx}" y2="${p2.cy}" stroke="${hex}" stroke-width="1.8" stroke-dasharray="4 4" opacity="${selected ? '0.24' : '0.52'}" marker-end="url(#${markerId})"/>`
    );
  }

  const focusUnit = selected || (activeUnit && activeUnit.alive ? activeUnit : null);
  if (focusUnit && focusUnit.alive && !focusUnit.airborne) {
    const { hex, markerId } = getUnitLineColor(appState.battle, focusUnit);
    const locked = focusUnit.lockedTargetId
      ? appState.battle.units.find((u) => u.id === focusUnit.lockedTargetId && u.alive)
      : null;
    if (locked) {
      drawHighlightedTargetArc(parts, focusUnit, locked, hex, markerId, '🔒锁定', cs);
    } else {
      const defInfo = selectDefaultTarget(appState.battle, focusUnit);
      if (defInfo?.target) {
        drawHighlightedTargetArc(
          parts,
          focusUnit,
          defInfo.target,
          hex,
          markerId,
          `${defInfo.strategy.icon}默认·${defInfo.strategy.shortLabel}`,
          cs
        );
      }
    }
  }

  svg.innerHTML = parts.join('');
}

function renderInspector() {
  const unit = appState.battle.units.find((u) => u.id === appState.selectedUnitId);
  if (!unit) {
    dom.unitInspector.innerHTML = '<div class="empty-tip">点击舞台上的角色查看全身立绘、属性与三槽技能。</div>';
    return;
  }

  const summary = getFullSetupSummary(unit);
  const customCfg = appState.customPlayerUnits.find((c) => c.templateId === unit.templateId);

  let facingControlHtml = '';
  if (appState.mode === 'DEPLOY' && unit.team === TEAM_PLAYER && customCfg) {
    facingControlHtml = `
      <div class="facing-controls">
        <span style="font-size:11px;color:#fde68a;">布阵朝向：</span>
        <div class="facing-btns">
          ${[
            { f: 'N', txt: '↑北' },
            { f: 'W', txt: '←西' },
            { f: 'E', txt: '→东' },
            { f: 'S', txt: '↓南' },
          ]
            .map(
              (item) =>
                `<button class="facing-btn ${customCfg.facing === item.f ? 'active' : ''}" data-set-facing="${item.f}">${item.txt}</button>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  let equipSlotSummaryHtml = '';
  const slotTypes = ['weapon', 'offhand', 'boots', 'accessory'];
  if (unit.team === TEAM_PLAYER) {
    equipSlotSummaryHtml = `
      <div class="inspector-eq-slots">
        ${slotTypes
          .map((sl) => {
            const eid = (unit.equipmentIds || []).find((id) => EQUIPMENT[id]?.slot === sl);
            const eqObj = eid ? EQUIPMENT[eid] : null;
            const eqTip = eqObj
              ? tipAttrs(`${SLOT_LABELS[sl]}：${eqObj.name}`, eqObj.description)
              : tipAttrs(`${SLOT_LABELS[sl]}（空）`, '尚未穿戴该槽位装备，可在部队整备室配置。');
            return `<div class="inspector-eq-row" ${eqTip}><span style="color:#94a3b8;">${SLOT_LABELS[sl]}</span><strong>${
              eqObj ? eqObj.name : '— 空 —'
            }</strong></div>`;
          })
          .join('')}
      </div>
      ${
        appState.mode === 'DEPLOY'
          ? `<div style="display:flex;gap:6px;margin-top:5px;">
               <button id="btn-inspector-auto-equip" class="btn btn-auto-equip" style="flex:1;">⚡ 自动装备</button>
               <button id="btn-inspector-open-prep" class="btn btn-primary" style="flex:1.4;">⚙️ 部队整备</button>
             </div>`
          : ''
      }
    `;
  } else {
    const jobInfo = getJob(unit.jobId);
    equipSlotSummaryHtml = `<div style="font-size:11px;color:#cbd5e1;">${unit.isMonster ? (jobInfo?.desc || '怪物单位') : `装备：${summary.eqNames.join('、') || '无'}`}</div>`;
  }

  const attachedHtml =
    unit.attachedCards.length === 0
      ? '<span style="color:#64748b;">暂无附着卡牌</span>'
      : unit.attachedCards
          .map((ac) => {
            const c = CARDS[ac.cardId];
            const timingLabel = TIMING_LABEL[c?.timingType] || '附着';
            const ally = ac.designatedTargetId
              ? appState.battle.units.find((u) => u.id === ac.designatedTargetId)?.name
              : null;
            return `<div class="attached-card-item" ${tipAttrs(`${c?.name || ac.cardId}（${timingLabel}）`, `${c?.description || ''}\n剩余有效行动：${ac.remainingActions} 次${ally ? `\n守护目标：${ally}` : ''}`)}>
              <div class="attached-card-head">
                <strong>🃏 ${c?.name || ac.cardId}</strong>
                <span class="attached-card-meta">${timingLabel} · 剩 ${ac.remainingActions} 次</span>
              </div>
              ${ally ? `<div class="attached-card-ally">🛡️ 守护目标：${ally}</div>` : ''}
              <div class="attached-card-desc">${c?.description || ''}</div>
            </div>`;
          })
          .join('');

  const synBreakdown = getUnitSynergyBreakdown(appState.battle, unit);
  const synBreakdownHtml =
    synBreakdown.length === 0
      ? ''
      : `<div>
          <div style="color:#fbbf24;font-weight:700;">✨ 生效羁绊加成</div>
          <div class="inspector-syn-list">
            ${synBreakdown
              .map((b) => `<span class="inspector-syn-pill" ${tipAttrs(b.label, b.detail)}>${b.label} · ${b.shortTag}</span>`)
              .join('')}
          </div>
        </div>`;

  const strat = getJobTargetingStrategy(unit.jobId);
  const currentDefaultTarget = unit.alive ? selectDefaultTarget(appState.battle, unit) : null;
  const lockedTargetObj = unit.lockedTargetId
    ? appState.battle.units.find((u) => u.id === unit.lockedTargetId && u.alive)
    : null;
  const targetStatusHtml = lockedTargetObj
    ? `<span class="lock-pill" ${tipAttrs(GLOSSARY_TERMS.lockedTarget.title, GLOSSARY_TERMS.lockedTarget.body)}>🔒 锁定目标：${lockedTargetObj.name}</span>`
    : currentDefaultTarget?.target
    ? `<span class="lock-pill" ${tipAttrs(`${appState.mode === 'DEPLOY' ? '开战默认目标' : '当前默认目标'}（${strat.icon} ${strat.name}）`, `${strat.desc}\n当前判定：${currentDefaultTarget.inRangeNow ? '射程内可直接接战' : currentDefaultTarget.inEngageRange ? '移动+攻击范围内可接敌' : '超出本回合接敌距离，将优先推进追击'}${appState.mode === 'BATTLE' ? '\n（若目标发生位移，重新索敌前默认对象会随站位实时变化）' : ''}`)}>🎯 ${appState.mode === 'DEPLOY' ? '开战目标' : '当前默认'}：${currentDefaultTarget.target.name}</span>`
    : '';

  const masteredJobsList = Object.entries(unit.jobMastery || {})
    .filter(([jid, prog]) => JOBS[jid] && (prog || 0) >= (JOBS[jid].masteryNeed || 1))
    .map(([jid]) => `${JOBS[jid].name}（${formatStatBonusText(JOBS[jid].masteryBonus || {})}）`);
  const masteryBonusText = formatStatBonusText(computeJobMasteryBonus(unit.jobMastery || {}));
  const masteryInspectorHtml = masteryBonusText
    ? `<div style="font-size:10.5px;color:#fbbf24;margin-top:2px;font-weight:700;" ${tipAttrs('已精通职业永久加成', masteredJobsList.join('\n'))}>🏅 精通加成：${masteryBonusText}</div>`
    : '';

  dom.unitInspector.innerHTML = `
    <div class="inspector-portrait-card">
      <div class="inspector-portrait-box ${unit.team}">
        ${getCharacterPortraitSvg(unit.jobId, unit.team, 'standee-svg', unit.raceId, unit.equipmentIds)}
      </div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:13.5px;display:inline-flex;align-items:center;gap:5px;color:${unit.team === TEAM_PLAYER ? '#93c5fd' : '#fca5a5'}">${unit.team === TEAM_PLAYER ? `<span class="unit-color-dot" style="background:${getUnitLineColor(appState.battle, unit).hex};"></span>` : ''}${unit.name}</strong>
          <span style="font-size:11px;color:#fde68a;" ${tipAttrs(GLOSSARY_TERMS.facing.title, GLOSSARY_TERMS.facing.body)}>${FACING_LABEL[unit.facing]}</span>
        </div>
        <div style="font-size:11px;color:#94a3b8;margin-top:2px;">Lv.${unit.level || 1} · ${summary.raceName} · ${summary.jobName}</div>
        ${masteryInspectorHtml}
        <div style="font-size:11px;color:#cbd5e1;margin-top:2px;" ${tipAttrs('SP 与 CT 资源', `${GLOSSARY_TERMS.sp.body}\n\n${GLOSSARY_TERMS.ct.body}`)}>(${unit.x},${unit.y}) · SP ${unit.sp}/${unit.maxSp} · CT ${unit.ct}${unit.shield > 0 ? ` · 护盾 ${unit.shield}` : ''}</div>
        <span class="strategy-pill" ${tipAttrs(`职业索敌特性：${strat.icon} ${strat.name}`, strat.desc)}>${strat.icon} ${strat.name}</span>
        ${targetStatusHtml}
        ${isZocProvider(unit) ? `<span class="trait-pill zoc" ${tipAttrs('重装 ZOC 控制区', '周围 4 格会阻滞敌方近战单位借道绕过（可穿过友军，敌方踏入即停步）。')}>🛡️ ZOC 控制</span>` : ''}
        ${hasPassThroughEnemies(unit) ? `<span class="trait-pill shadow-step" ${tipAttrs('影步穿人（忍者特性）', '无视敌方单位碰撞与前排 ZOC 控制区，可自由绕行切入敌阵后排。')}>💨 影步穿人</span>` : ''}
      </div>
    </div>
    ${facingControlHtml}
    <div class="stat-grid">
      <div class="stat-box"><strong>${unit.hp}/${unit.maxHp}</strong>HP</div>
      <div class="stat-box"><strong>${unit.atk}</strong>ATK</div>
      <div class="stat-box"><strong>${unit.mag}</strong>MAG</div>
      <div class="stat-box"><strong>${unit.def} / ${unit.res}</strong>DEF/RES</div>
      <div class="stat-box"><strong>${unit.spd}</strong>SPD</div>
      <div class="stat-box"><strong>${unit.mov} / ${unit.rng}</strong>MOV/RNG</div>
    </div>
    <div style="background:rgba(11,17,32,0.5);border:1px solid #263652;border-radius:6px;padding:5px 7px;font-size:11px;line-height:1.45;">
      <div ${tipAttrs(`主动奥义：${SKILLS[unit.activeSkillId]?.name || '无'}`, SKILLS[unit.activeSkillId]?.description || '')}><strong style="color:#fde68a;">⚡ 主动技：</strong>${SKILLS[unit.activeSkillId] ? `${SKILLS[unit.activeSkillId].name} — <span style="color:#94a3b8;">${SKILLS[unit.activeSkillId].description}</span>` : '无'}</div>
      <div style="color:#cbd5e1;" ${tipAttrs(`被动槽：${summary.passiveName}`, summary.passiveDesc)}><strong>📘 被动槽：</strong>${summary.passiveName}（${summary.passiveDesc}）</div>
      <div style="color:#7dd3fc;" ${tipAttrs(`受击反应槽：${summary.reactionName}`, summary.reactionDesc)}><strong>🛡️ 反应槽：</strong>${summary.reactionName}（${summary.reactionDesc}）</div>
    </div>
    <div>
      <div style="color:#93c5fd;font-weight:700;">${unit.team === TEAM_PLAYER ? '四槽装备' : '特性与装备'}</div>
      ${equipSlotSummaryHtml}
    </div>
    ${synBreakdownHtml}
    <div>
      <div style="color:#d8b4fe;font-weight:700;">身上附着卡牌（上限3）</div>
      ${attachedHtml}
    </div>
  `;

  dom.unitInspector.querySelectorAll('[data-set-facing]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!customCfg) return;
      customCfg.facing = btn.getAttribute('data-set-facing');
      rebuildPreviewBattle();
      renderAll();
    });
  });

  const prepBtn = document.getElementById('btn-inspector-open-prep');
  if (prepBtn) {
    prepBtn.addEventListener('click', () => {
      prepController.open(unit.templateId);
    });
  }
  const autoEqBtn = document.getElementById('btn-inspector-auto-equip');
  if (autoEqBtn && customCfg) {
    autoEqBtn.addEventListener('click', () => {
      if (appState.towerContext) {
        const { run } = appState.towerContext;
        const hero = run.roster.find((h) => h.templateId === customCfg.templateId);
        if (hero) {
          autoEquipTowerHero(run, hero.templateId);
          syncCustomUnitsFromTowerRun();
          towerController.saveRun();
        }
      } else {
        customCfg.equipmentIds = autoEquipForUnit(customCfg);
      }
      rebuildPreviewBattle();
      renderAll();
    });
  }
}

function renderHand() {
  const battle = appState.battle;
  const deck = battle.playerDeck;
  const energy = battle.playerEnergy;

  dom.energyValue.textContent = `${energy.current}/${energy.max}`;
  const maxAllowed = MAX_CARDS_PER_WINDOW + (battle.extraCardsAllowedThisWindow || 0);
  const remainInWindow = Math.max(0, maxAllowed - (battle.cardsPlayedThisWindow || 0));
  dom.windowLimitBadge.textContent =
    remainInWindow > 0 ? `本轮可打 ${remainInWindow} 张` : `本轮已用 ${battle.cardsPlayedThisWindow || 1}/${maxAllowed} 张`;
  dom.windowLimitBadge.className = `window-limit-badge ${remainInWindow > 0 ? '' : 'used'}`;
  dom.windowLimitBadge.dataset.tipTitle = GLOSSARY_TERMS.windowLimit.title;
  dom.windowLimitBadge.dataset.tipBody = GLOSSARY_TERMS.windowLimit.body;
  dom.btnOpenDeck.textContent = `📚 卡池 (${deck.drawPile.length})`;
  dom.btnOpenDeck.dataset.tipTitle = GLOSSARY_TERMS.exhaustDeck.title;
  dom.btnOpenDeck.dataset.tipBody = GLOSSARY_TERMS.exhaustDeck.body;

  // 渲染统帅技能选择（布阵） / 施放状态（战斗）
  if (dom.commanderSkillBox) {
    if (appState.mode === 'DEPLOY') {
      const curSk = COMMANDER_SKILLS[appState.commanderSkillId] || COMMANDER_SKILLS[DEFAULT_COMMANDER_SKILL_ID];
      const opts = Object.values(COMMANDER_SKILLS)
        .map((sk) => `<option value="${sk.id}" ${sk.id === curSk.id ? 'selected' : ''}>${sk.icon} 统帅技：${sk.name}（${sk.shortLabel}）</option>`)
        .join('');
      dom.commanderSkillBox.innerHTML = `
        <select id="commander-skill-select" class="commander-skill-select" ${tipAttrs(`统帅技能：${curSk.name}`, curSk.description)}>${opts}</select>
      `;
      dom.commanderSkillBox.querySelector('#commander-skill-select')?.addEventListener('change', (e) => {
        appState.commanderSkillId = e.target.value;
        rebuildPreviewBattle();
        renderAll();
      });
    } else {
      const status = getCommanderSkillStatus(battle);
      const sk = status.skill;
      if (sk.triggerType === 'DISCARD') {
        dom.commanderSkillBox.innerHTML = `
          <span class="commander-skill-status ${status.available ? '' : 'used'}" ${tipAttrs(`${sk.icon} ${sk.name}（${status.remainingLabel}）`, sk.description)}>
            ${sk.icon} ${sk.name} · ${status.remainingLabel}
          </span>
        `;
      } else {
        const isTargetingThis = appState.targetingStep?.type === 'COMMANDER_TARGET';
        dom.commanderSkillBox.innerHTML = `
          <button id="btn-commander-skill" class="commander-skill-btn ${isTargetingThis ? 'active-cast' : ''}" ${status.available ? '' : 'disabled'} ${tipAttrs(`${sk.icon} ${sk.name}（${status.remainingLabel}）`, `${sk.description}\n${status.available ? '点击后选择场上己方单位释放！' : `当前不可用：${status.reason}`}`)}>
            <span>${sk.icon} ${sk.name}</span>
            <span style="opacity:0.85;font-size:10px;">${status.remainingLabel}</span>
          </button>
        `;
        dom.commanderSkillBox.querySelector('#btn-commander-skill')?.addEventListener('click', () => {
          if (!status.available || appState.isAnimating) return;
          if (appState.autoPlaying) stopAutoPlay();
          if (appState.targetingStep?.type === 'COMMANDER_TARGET') {
            cancelCardTargeting();
            return;
          }
          const validTargets = battle.units
            .filter((u) => u.alive && u.team === TEAM_PLAYER && (sk.id !== 'blood_pact' || u.hp > 1))
            .map((u) => u.id);
          appState.selectedHandIndex = null;
          appState.targetingStep = {
            type: 'COMMANDER_TARGET',
            skillId: sk.id,
            validTargetIds: validTargets,
          };
          renderAll();
        });
      }
    }
  }

  dom.handCounter.textContent = `${deck.hand.length} / ${battle.maxHandSize}`;
  dom.deckCounter.textContent = `卡池余 ${deck.drawPile.length} · 已消耗 ${deck.exhaust.length}`;
  if (dom.discardBin) {
    const canDiscard = appState.mode === 'BATTLE' && battle.phase !== 'ENDED' && !battle.rules.includes('no_cards');
    dom.discardBin.classList.toggle('ready', canDiscard);
    dom.discardBin.classList.toggle('disabled', !canDiscard);
    if (dom.discardBinHint) {
      dom.discardBinHint.textContent = `已消耗 ${deck.exhaust.length}`;
    }
  }

  if (battle.rules.includes('no_cards')) {
    dom.cardPrompt.textContent = '局规则【纯械无卡令】生效，本局禁用卡牌';
  } else if (appState.mode === 'DEPLOY') {
    dom.cardPrompt.textContent = '开战初始 1 费；行动/受击各 +1 费，用完即永久消耗';
  } else {
    dom.cardPrompt.textContent = '行动/受击 +1 费；每轮限用 1 张，用完不可放回卡池';
  }

  dom.handCards.innerHTML = '';
  if (deck.hand.length === 0) {
    dom.handCards.innerHTML = '<div class="empty-tip" style="padding:18px 8px;">当前暂无可用手牌</div>';
    return;
  }

  const catLabelMap = {
    RACE: { text: '🧬血脉', cls: 'race' },
    JOB: { text: '⚔️职阶', cls: 'job' },
    EQUIPMENT: { text: '🛡️器物', cls: 'equipment' },
    SYNERGY: { text: '✨共鸣', cls: 'synergy' },
  };
  const mid = (deck.hand.length - 1) / 2;

  deck.hand.forEach((inst, idx) => {
    const def = CARDS[inst.cardId];
    const playability = getCardPlayability(battle, inst);
    const theme = getCardTheme(def);
    const el = document.createElement('div');
    el.className = `hand-card sts-card theme-${theme}`;
    if (!playability.playable || appState.mode === 'DEPLOY') el.classList.add('disabled');
    if (appState.selectedHandIndex === idx) el.classList.add('selected');

    const rotDeg = deck.hand.length > 1 ? ((idx - mid) * 3.8).toFixed(2) : '0';
    const archY = Math.round(Math.abs(idx - mid) * 4.5);
    el.style.setProperty('--fan-rot', `${rotDeg}deg`);
    el.style.setProperty('--fan-y', `${archY}px`);

    const srcMeta = catLabelMap[inst.sourceCategory] || catLabelMap.EQUIPMENT;
    el.dataset.tipTitle = `${def.name}（${def.cost || 1} 费 · ${TIMING_LABEL[def.timingType]}）`;
    el.dataset.tipBody = `卡牌来源：${inst.sourceName || srcMeta.text}\n绑定载体：${def.bindingLabel}\n${def.description}\n按住拖拽至棋盘目标即可打出，右键 / ESC 可随时取消。`;

    el.innerHTML = renderCardInnerHtml(def, {
      sourceCategory: inst.sourceCategory,
      lockReason: !playability.playable ? playability.reason : '',
    });

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || appState.mode !== 'BATTLE' || appState.isAnimating || appState.battle.phase === 'ENDED') {
        return;
      }
      e.preventDefault();
      if (appState.autoPlaying) stopAutoPlay();
      const rect = el.getBoundingClientRect();
      appState.cardDrag = {
        handIndex: idx,
        cardId: def.id,
        cardEl: el,
        playable: playability.playable,
        validCarrierIds: playability.validCarrierIds || [],
        startX: e.clientX,
        startY: e.clientY,
        originX: rect.left + rect.width / 2,
        originY: rect.top + 8,
        active: false,
      };
    });
    dom.handCards.appendChild(el);
  });
}

function renderIntentSummary() {
  const active = appState.battle.units.find((u) => u.id === appState.battle.activeUnitId);
  if (!active || appState.battle.phase === 'ENDED') {
    dom.intentSummary.innerHTML = '<div class="empty-tip">战斗已结束。</div>';
    return;
  }
  const plan = predictUnitAction(appState.battle, active.id);
  if (!plan) {
    dom.intentSummary.innerHTML = '';
    return;
  }

  const modText =
    plan.spec.modifiedBy && plan.spec.modifiedBy.length > 0
      ? `<span style="color:#e879f9;font-weight:700;">（${plan.spec.modifiedBy.map((m) => m.name).join('+')}增幅！）</span>`
      : '';

  const targetsHtml =
    plan.targets.length === 0
      ? `<div>动作：${plan.moved ? `移动至 (${plan.moveTo.x},${plan.moveTo.y})（-80 CT）` : '原地待机（-60 CT）'}</div>`
      : plan.targets
          .map((t) => {
            const u = appState.battle.units.find((x) => x.id === t.unitId);
            const guardU = t.interceptedByUnitId
              ? appState.battle.units.find((x) => x.id === t.interceptedByUnitId)
              : null;
            if (t.isHeal) {
              return `<div>💚 治疗 <strong>${u?.name}</strong> 约 <strong>+${t.amount}</strong> HP</div>`;
            }
            const dirText = t.hitDir === 'BACK' ? '背击' : t.hitDir === 'SIDE' ? '侧击' : '正面';
            return `<div>🎯 攻击 <strong>${u?.name}</strong>（${dirText}，约 <strong>${t.amount}</strong> 伤害${
              t.wouldKill ? ' <span style="color:#fca5a5;">[预计击杀]</span>' : ''
            }${guardU ? ` <span style="color:#7dd3fc;">[将被 ${guardU.name} 援护挡下]</span>` : ''}）</div>`;
          })
          .join('');

  const followupHtml = plan.followupMissile
    ? `<div style="color:#d8b4fe;">✨ 追加「${CARDS[plan.followupMissile.cardId]?.name || '奥术飞弹'}」锁定 <strong>${
        appState.battle.units.find((u) => u.id === plan.followupMissile.targetId)?.name
      }</strong>（约 ${plan.followupMissile.amount} 伤害）</div>`
    : '';

  const enemyDeckInfo = appState.battle.rules.includes('no_cards')
    ? ''
    : `<div style="font-size:11px;color:#fca5a5;margin-top:3px;">敌方统帅：能量 ${appState.battle.enemyEnergy.current}/${appState.battle.enemyEnergy.max} · 手牌 ${appState.battle.enemyDeck.hand.length} · 卡池 ${appState.battle.enemyDeck.drawPile.length}</div>`;

  dom.intentSummary.innerHTML = `
    <div><strong>即将行动：</strong>${active.name} · <strong>${plan.spec.name}</strong>${modText}</div>
    <div><strong>预计落位：</strong>(${plan.moveTo.x},${plan.moveTo.y}) · 耗 ${plan.ctCost} CT</div>
    ${targetsHtml}
    ${followupHtml}
    ${enemyDeckInfo}
  `;
}

function renderLogs() {
  dom.stageHint.textContent = currentStage().hint;
  dom.battleLog.innerHTML = [...appState.battle.logs]
    .reverse()
    .slice(0, 45)
    .map(
      (entry) =>
        `<div class="log-entry ${entry.type}">[${entry.turn}] ${entry.text}</div>`
    )
    .join('');
}

function renderAll() {
  renderControls();
  renderBanner();
  renderSynergies();
  renderRules();
  renderTimeline();
  renderBoard();
  renderInspector();
  renderHand();
  renderIntentSummary();
  renderLogs();
}

function setupStaticBindings() {
  STAGES.forEach((st, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = st.name;
    dom.stageSelect.appendChild(opt);
  });

  dom.stageSelect.addEventListener('change', () => {
    initStage(Number(dom.stageSelect.value), false);
  });

  dom.btnModeSandbox?.addEventListener('click', () => {
    if ((dom.towerView && !dom.towerView.hidden) || appState.towerContext) {
      switchAppMode('SANDBOX');
    }
  });
  dom.btnModeTower?.addEventListener('click', () => {
    switchAppMode('TOWER');
  });

  dom.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  dom.btnStart.addEventListener('click', startBattle);
  dom.btnOpenGuide?.addEventListener('click', () => {
    renderGuideModal();
    dom.guideModal.hidden = false;
  });
  dom.guideModal?.addEventListener('click', (e) => {
    if (e.target === dom.guideModal) dom.guideModal.hidden = true;
  });
  dom.btnOpenPrep.addEventListener('click', () => prepController.open(appState.selectedUnitId));
  dom.btnRestoreDefault.addEventListener('click', () => initStage(appState.stageIndex, false));
  dom.btnStep.addEventListener('click', runSingleTurnWithAnimation);
  dom.btnAuto.addEventListener('click', runAutoLoop);
  dom.btnPause.addEventListener('click', () => {
    stopAutoPlay();
    renderControls();
  });
  dom.btnReset.addEventListener('click', () => initStage(appState.stageIndex, true));

  dom.btnOpenDeck.addEventListener('click', () => {
    renderDeckModal();
    dom.deckModal.hidden = false;
  });

  dom.btnSpeed.addEventListener('click', () => {
    if (appState.speedScale === 1.0) {
      appState.speedScale = 0.5;
      appState.speedLabel = '2× 速战';
    } else if (appState.speedScale === 0.5) {
      appState.speedScale = 1.4;
      appState.speedLabel = '0.7× 慢赏';
    } else {
      appState.speedScale = 1.0;
      appState.speedLabel = '1× 演出';
    }
    renderControls();
  });

  dom.facingModal.querySelectorAll('[data-facing]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!appState.pendingPivotData) return;
      const { handIndex, carrierId, targetPos } = appState.pendingPivotData;
      const facing = btn.getAttribute('data-facing');
      const res = playHandCard(appState.battle, handIndex, carrierId, { targetPos, facing });
      appState.pendingPivotData = null;
      appState.selectedHandIndex = null;
      appState.targetingStep = null;
      dom.facingModal.hidden = true;
      renderAll();
      if (res.ok) {
        animator.playCardAttachPulse(targetPos, '#38bdf8');
      }
    });
  });

  dom.btnCancelModal.addEventListener('click', () => {
    dom.facingModal.hidden = true;
    cancelCardTargeting();
  });

  window.addEventListener('contextmenu', (e) => {
    if (appState.targetingStep || appState.cardDrag) {
      e.preventDefault();
      cancelCardTargeting();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (appState.targetingStep || appState.cardDrag)) {
      cancelCardTargeting();
    }
  });

  dom.btnResultReset.addEventListener('click', () => {
    if (appState.towerContext) {
      finishTowerBattleAndReturn();
      return;
    }
    dom.resultModal.hidden = true;
    initStage(appState.stageIndex, true);
  });

  dom.btnResultClose.addEventListener('click', () => {
    dom.resultModal.hidden = true;
  });

  setupGlobalTooltip();
  window.addEventListener('pointermove', handleGlobalPointerMove);
  window.addEventListener('pointerup', handleGlobalPointerUp);
  window.addEventListener('resize', () => {
    renderBoard();
    if (dom.towerView && !dom.towerView.hidden) {
      towerController.drawMapEdges();
    }
  });
}

setupStaticBindings();
initStage(0, false);
