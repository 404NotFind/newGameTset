import { FACING, TERRAIN } from '../data/constants.js';
import { CARDS } from '../data/cards.js';
import { tipAttrs } from '../data/glossary.js';
import {
  autoEquipForUnit,
  autoEquipFromPool,
  computeJobMasteryBonus,
  computeUnitStats,
  EQUIPMENT,
  EXP_PER_LEVEL,
  formatStatBonusText,
  getJobTargetingStrategy,
  getStarterWeaponForJob,
  getUnitProvidedCards,
  isEquipmentAllowedForJob,
  JOBS,
  MAX_UNIT_LEVEL,
  PLAYER_ROSTER,
  SLOT_LABELS,
} from '../data/jobs.js';
import { evaluateSynergies, isRaceAffinityJob, RACES } from '../data/races.js';
import { PASSIVE_SKILLS, REACTION_SKILLS, SKILLS } from '../data/skills.js';
import {
  autoEquipTowerHero,
  autoEquipTowerTeam,
  changeTowerHeroJob,
  equipTowerItemForHero,
  getDeployedHeroes,
  getHeroJobUnlockStatus,
  getHeroUnlockedSkillsForTower,
  getInventorySummaryForSlot,
  getUpgradeMapForRun,
  sanitizeHeroSkillsForTower,
  syncHeroMaxHp,
} from '../engine/towerEngine.js';
import { getCharacterPortraitSvg } from './portraits.js';
import { getCardTheme, renderCardInnerHtml } from './cardArt.js';

const STAT_ROWS = [
  { key: 'hp', label: '生命 HP' },
  { key: 'atk', label: '物攻 ATK' },
  { key: 'mag', label: '魔攻 MAG' },
  { key: 'def', label: '物防 DEF' },
  { key: 'res', label: '魔抗 RES' },
  { key: 'spd', label: '速度 SPD' },
  { key: 'mov', label: '移动 MOV' },
  { key: 'rng', label: '射程 RNG' },
  { key: 'maxSp', label: 'SP 槽' },
];

const SLOTS = ['weapon', 'offhand', 'boots', 'accessory'];

export class PrepModalController {
  constructor({ modalEl, getCustomUnits, getRules, getStage, getTowerRun, onChange }) {
    this.modalEl = modalEl;
    this.getCustomUnits = getCustomUnits;
    this.getRules = getRules;
    this.getStage = getStage || (() => ({ cols: 11, rows: 5, deployCols: [0, 1, 2, 3], maxDeploy: 6, terrain: {} }));
    this.getTowerRun = getTowerRun || (() => null);
    this.onChange = onChange;

    this.selectedTemplateId = null;
    this.activeSlot = 'weapon';
    this.hoverPreview = null;
  }

  activeTowerRun() {
    return this.getTowerRun ? this.getTowerRun() : null;
  }

  open(preferredUnitId = null) {
    const run = this.activeTowerRun();
    const units = run ? run.roster : this.getCustomUnits();
    if (!units || units.length === 0) return;
    if (preferredUnitId && units.some((u) => u.templateId === preferredUnitId)) {
      this.selectedTemplateId = preferredUnitId;
    } else if (!this.selectedTemplateId || !units.some((u) => u.templateId === this.selectedTemplateId)) {
      const deployed = run ? getDeployedHeroes(run) : units;
      this.selectedTemplateId = deployed[0]?.templateId || units[0].templateId;
    }
    this.hoverPreview = null;
    this.modalEl.hidden = false;
    this.render();
  }

  close() {
    this.hoverPreview = null;
    this.modalEl.hidden = true;
  }

  currentUnitCfg() {
    const run = this.activeTowerRun();
    const units = run ? run.roster : this.getCustomUnits();
    return units.find((u) => u.templateId === this.selectedTemplateId) || units[0];
  }

  getSlotEquipmentId(cfg, slot) {
    for (const eid of cfg.equipmentIds || []) {
      if (EQUIPMENT[eid]?.slot === slot) return eid;
    }
    return null;
  }

  buildUpdatedEquipmentIds(cfg, targetSlot, newEqId, jobId) {
    const kept = (cfg.equipmentIds || []).filter((eid) => {
      const eq = EQUIPMENT[eid];
      if (!eq) return false;
      if (eq.slot === targetSlot) return false;
      return isEquipmentAllowedForJob(eid, jobId);
    });
    if (newEqId && isEquipmentAllowedForJob(newEqId, jobId)) {
      kept.push(newEqId);
    }
    return kept;
  }

  swapHeroIntoSlot(newHeroId) {
    const units = this.getCustomUnits();
    if (units.some((u) => u.templateId === newHeroId)) {
      this.selectedTemplateId = newHeroId;
      this.render();
      return;
    }
    const cfg = this.currentUnitCfg();
    const hero = PLAYER_ROSTER.find((r) => r.id === newHeroId);
    if (!cfg || !hero) return;
    const job = JOBS[hero.jobId];
    cfg.templateId = hero.id;
    cfg.raceId = hero.raceId;
    cfg.jobId = hero.jobId;
    cfg.equipmentIds = [...hero.equipmentIds];
    cfg.activeSkillId = job.defaultSkill;
    cfg.passiveSkillId = job.defaultPassive;
    cfg.reactionSkillId = job.defaultReaction;
    cfg.disabledCardSources = [];
    this.selectedTemplateId = hero.id;
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  addHeroToSquad(newHeroId) {
    const units = this.getCustomUnits();
    const stage = this.getStage();
    const maxDeploy = stage?.maxDeploy || 6;
    if (units.length >= maxDeploy || units.some((u) => u.templateId === newHeroId)) return;
    const hero = PLAYER_ROSTER.find((r) => r.id === newHeroId);
    if (!hero) return;
    const job = JOBS[hero.jobId];

    const deployCols = stage?.deployCols || [0, 1, 2, 3];
    let freePos = null;
    for (let x = deployCols[deployCols.length - 1]; x >= deployCols[0]; x--) {
      for (let y = 0; y < (stage?.rows || 5); y++) {
        const t = stage?.terrain?.[`${x},${y}`] || TERRAIN.PLAIN;
        if (t === TERRAIN.OBSTACLE) continue;
        if (!units.some((u) => u.x === x && u.y === y)) {
          freePos = { x, y };
          break;
        }
      }
      if (freePos) break;
    }
    if (!freePos) return;

    units.push({
      templateId: hero.id,
      x: freePos.x,
      y: freePos.y,
      facing: FACING.E,
      raceId: hero.raceId,
      jobId: hero.jobId,
      equipmentIds: [...hero.equipmentIds],
      activeSkillId: job.defaultSkill,
      passiveSkillId: job.defaultPassive,
      reactionSkillId: job.defaultReaction,
      disabledCardSources: [],
    });
    this.selectedTemplateId = hero.id;
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  removeHeroFromSquad(templateId) {
    const units = this.getCustomUnits();
    if (units.length <= 1) return;
    const idx = units.findIndex((u) => u.templateId === templateId);
    if (idx === -1) return;
    units.splice(idx, 1);
    if (this.selectedTemplateId === templateId) {
      this.selectedTemplateId = units[0]?.templateId || null;
    }
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  toggleTowerDeploy(templateId, makeDeployed) {
    const run = this.activeTowerRun();
    if (!run) return;
    const hero = run.roster.find((h) => h.templateId === templateId);
    if (!hero) return;
    const deployedCount = run.roster.filter((h) => h.deployed !== false).length;
    if (!makeDeployed) {
      if (deployedCount <= 1) return;
      hero.deployed = false;
    } else {
      if (deployedCount >= run.deployCap) return;
      hero.deployed = true;
    }
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  applyJobChange(cfg, newJobId) {
    if (cfg.jobId === newJobId) return;
    const run = this.activeTowerRun();
    if (run) {
      const res = changeTowerHeroJob(run, cfg.templateId, newJobId);
      if (!res.ok) return;
      this.hoverPreview = null;
      this.onChange();
      this.render();
      return;
    }

    const jobObj = JOBS[newJobId];
    const cfgRaceId = cfg.raceId || PLAYER_ROSTER.find((r) => r.id === cfg.templateId)?.raceId;
    if (jobObj?.raceOnly && cfgRaceId !== jobObj.raceOnly) return;

    const job = JOBS[newJobId];
    cfg.jobId = newJobId;
    cfg.activeSkillId = job.defaultSkill;
    cfg.passiveSkillId = job.defaultPassive;
    cfg.reactionSkillId = job.defaultReaction;

    const compatibleEqs = (cfg.equipmentIds || []).filter((eid) =>
      isEquipmentAllowedForJob(eid, newJobId)
    );
    const hasWeapon = compatibleEqs.some((eid) => EQUIPMENT[eid]?.slot === 'weapon');
    if (!hasWeapon && job.defaultWeapon) {
      compatibleEqs.push(job.defaultWeapon);
    }
    cfg.equipmentIds = compatibleEqs;
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  applyEquipmentChange(cfg, slot, eqId) {
    const run = this.activeTowerRun();
    if (run) {
      equipTowerItemForHero(run, cfg.templateId, slot, eqId);
    } else {
      cfg.equipmentIds = this.buildUpdatedEquipmentIds(cfg, slot, eqId, cfg.jobId);
    }
    this.hoverPreview = null;
    this.onChange();
    this.render();
  }

  getTeamSynergyResult() {
    const run = this.activeTowerRun();
    const list = run ? getDeployedHeroes(run) : this.getCustomUnits();
    const configs = list.map((u) => {
      const r = PLAYER_ROSTER.find((x) => x.id === u.templateId);
      return { ...u, raceId: u.raceId || r?.raceId || 'human' };
    });
    const thresholdReduction = run?.relics?.includes('codex_bookmark') ? 1 : 0;
    return evaluateSynergies(configs, { thresholdReduction });
  }

  getTeamDeckSummary() {
    const run = this.activeTowerRun();
    const rules = this.getRules ? this.getRules() : [];
    if (rules.includes('no_cards')) {
      return { disabledByRule: true, cards: [], counts: {} };
    }
    const list = run ? getDeployedHeroes(run) : this.getCustomUnits();
    const upgMap = run ? getUpgradeMapForRun(run) : {};
    const cards = [];
    const counts = {};
    for (const cfg of list) {
      const roster = PLAYER_ROSTER.find((r) => r.id === cfg.templateId);
      const raceId = cfg.raceId || roster?.raceId || 'human';
      const jobId = cfg.jobId || roster.jobId;
      const provided = getUnitProvidedCards(jobId, cfg.equipmentIds || [], raceId, upgMap);
      for (const item of provided) {
        if ((cfg.disabledCardSources || []).includes(item.sourceKey)) continue;
        const cname = CARDS[item.cardId]?.name || item.cardId;
        cards.push({ owner: roster.baseName, cardName: cname, cardId: item.cardId, sourceCategory: item.sourceCategory });
        counts[cname] = (counts[cname] || 0) + 1;
      }
    }
    const synRes = this.getTeamSynergyResult();
    for (const sCard of synRes.bonusCards || []) {
      const cname = CARDS[sCard.cardId]?.name || sCard.cardId;
      cards.push({ owner: sCard.sourceName, cardName: cname, cardId: sCard.cardId, sourceCategory: 'SYNERGY' });
      counts[cname] = (counts[cname] || 0) + 1;
    }
    return { disabledByRule: false, cards, counts };
  }

  renderStatsTable(cfg, synBonus) {
    const run = this.activeTowerRun();
    const roster = PLAYER_ROSTER.find((r) => r.id === cfg.templateId);
    const raceId = cfg.raceId || roster?.raceId || 'human';
    const level = run ? cfg.level || 1 : 1;
    const jobMastery = run ? cfg.jobMastery || {} : {};
    const upgMap = run ? getUpgradeMapForRun(run) : {};

    const curRes = computeUnitStats(cfg.jobId, cfg.equipmentIds || [], {}, {
      level,
      jobMastery,
      raceId,
      passiveSkillId: cfg.passiveSkillId,
      synergyBonus: synBonus,
      upgradeMap: upgMap,
    });
    const curStats = curRes.total;

    const previewStats = this.hoverPreview
      ? computeUnitStats(this.hoverPreview.jobId, this.hoverPreview.equipmentIds, {}, {
          level,
          jobMastery,
          raceId,
          passiveSkillId: this.hoverPreview.passiveSkillId || cfg.passiveSkillId,
          synergyBonus: synBonus,
          upgradeMap: upgMap,
        }).total
      : curStats;

    return STAT_ROWS.map((row) => {
      const curVal = curStats[row.key];
      const preVal = previewStats[row.key];
      const diff = preVal - curVal;
      let diffHtml = '';
      if (diff > 0) diffHtml = `<span class="stat-delta pos">→${preVal}(+${diff})</span>`;
      else if (diff < 0) diffHtml = `<span class="stat-delta neg">→${preVal}(${diff})</span>`;
      const lvBase = curRes.levelBase?.[row.key];
      const jMod = curRes.jobMod?.[row.key];
      const mVal = curRes.masteryBonus?.[row.key] || 0;
      const tip =
        lvBase !== undefined
          ? tipAttrs(
              `${row.label} 构成明细`,
              `Lv.${level} 基础值：${lvBase}\n当前职业修正：${jMod >= 0 ? `+${jMod}` : jMod}${mVal > 0 ? `\n职业精通永久加成：+${mVal}` : ''}\n装备/被动/羁绊合计：${curVal - (lvBase + jMod + mVal) >= 0 ? '+' : ''}${curVal - (lvBase + jMod + mVal)}`
            )
          : '';
      return `
        <div class="prep-stat-row" ${tip}>
          <span class="prep-stat-label">${row.label}</span>
          <span class="prep-stat-val">${curVal} ${diffHtml}</span>
        </div>
      `;
    }).join('');
  }

  updateStatsDomOnly(cfg, synBonus) {
    const box = this.modalEl.querySelector('#prep-stats-table');
    if (box) box.innerHTML = this.renderStatsTable(cfg, synBonus);
    const portraitBox = this.modalEl.querySelector('#prep-banner-portrait');
    if (portraitBox) {
      const roster = PLAYER_ROSTER.find((r) => r.id === cfg.templateId);
      const raceId = cfg.raceId || roster?.raceId || 'human';
      const pJob = this.hoverPreview?.jobId || cfg.jobId;
      const pEq = this.hoverPreview?.equipmentIds || cfg.equipmentIds || [];
      portraitBox.innerHTML = getCharacterPortraitSvg(pJob, 'player', 'standee-svg', raceId, pEq);
    }
  }

  render() {
    const run = this.activeTowerRun();
    const isTower = Boolean(run);
    const cfg = this.currentUnitCfg();
    if (!cfg) return;
    if (isTower) sanitizeHeroSkillsForTower(run, cfg);

    const roster = PLAYER_ROSTER.find((r) => r.id === cfg.templateId);
    const raceId = cfg.raceId || roster.raceId;
    const raceObj = RACES[raceId];
    const curJob = JOBS[cfg.jobId];
    const synRes = this.getTeamSynergyResult();
    const teamDeck = this.getTeamDeckSummary();
    const upgMap = isTower ? getUpgradeMapForRun(run) : {};

    const units = isTower ? run.roster.filter((h) => h.deployed !== false) : this.getCustomUnits();
    const stage = this.getStage();
    const maxDeploy = isTower ? run.deployCap : stage?.maxDeploy || 6;

    const activeRosterHtml = units
      .map((u) => {
        const r = PLAYER_ROSTER.find((x) => x.id === u.templateId);
        const rRace = RACES[u.raceId || r.raceId];
        const j = JOBS[u.jobId];
        const lv = isTower ? u.level || 1 : 1;
        const stats = computeUnitStats(u.jobId, u.equipmentIds || [], {}, {
          level: lv,
          jobMastery: isTower ? u.jobMastery || {} : {},
          raceId: rRace.id,
          passiveSkillId: u.passiveSkillId,
          synergyBonus: synRes.combined,
          upgradeMap: upgMap,
        }).total;
        const hpLine = isTower ? `Lv.${lv} · HP ${u.hp}/${u.maxHp}${u.injured ? '[伤]' : ''}` : `${rRace.icon}${rRace.name} · HP ${stats.hp}`;
        return `
          <div class="prep-roster-item ${u.templateId === cfg.templateId ? 'active' : ''}" data-select-unit="${u.templateId}" ${tipAttrs(`${r.baseName} · ${j.name} (Lv.${lv})`, `${rRace.name} | HP ${stats.hp} · ATK ${stats.atk} · MAG ${stats.mag} · SPD ${stats.spd}`)}>
            <div class="prep-roster-icon">${getCharacterPortraitSvg(u.jobId, 'player', 'standee-svg', rRace.id, u.equipmentIds)}</div>
            <div class="prep-roster-meta">
              <div class="prep-roster-name">${r.baseName} · <span>${j.shortTitle}</span></div>
              <div class="prep-roster-sub">${hpLine}</div>
            </div>
            ${
              units.length > 1
                ? `<div class="prep-roster-actions"><button class="btn-mini-squad remove" data-remove-unit="${u.templateId}" ${tipAttrs('撤下出战', '将此角色移回替补席（至少保留 1 人出战）')}>➖</button></div>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    const canAddMore = units.length < maxDeploy;
    const benchList = isTower
      ? run.roster.filter((h) => h.deployed === false)
      : PLAYER_ROSTER.filter((r) => !units.some((u) => u.templateId === r.id));

    const benchHtml = benchList
      .map((item) => {
        const r = isTower ? PLAYER_ROSTER.find((x) => x.id === item.templateId) : item;
        const rRace = RACES[item.raceId || r.raceId];
        const j = JOBS[item.jobId];
        const lvText = isTower ? `Lv.${item.level || 1} · HP ${item.hp}/${item.maxHp}` : `${rRace.icon}${rRace.name}`;
        return `
          <div class="prep-roster-item reserve ${item.templateId === cfg.templateId ? 'active' : ''}" ${isTower ? `data-select-unit="${item.templateId}"` : ''} ${tipAttrs(`${r.baseName}（${j.name} · ${rRace.name}）`, j.desc)}>
            <div class="prep-roster-icon">${getCharacterPortraitSvg(item.jobId, 'player', 'standee-svg', rRace.id, item.equipmentIds)}</div>
            <div class="prep-roster-meta">
              <div class="prep-roster-name">${r.baseName} · <span>${j.shortTitle}</span></div>
              <div class="prep-roster-sub">${lvText}</div>
            </div>
            <div class="prep-roster-actions">
              ${
                canAddMore
                  ? `<button class="btn-mini-squad add" data-add-hero="${r.id}" ${tipAttrs('编入出战', `编入出战阵容（当前 ${units.length}/${maxDeploy} 人）`)}>➕编入</button>`
                  : ''
              }
              ${
                !isTower
                  ? `<button class="btn-mini-squad" data-swap-hero="${r.id}" ${tipAttrs('替换上场', '替换当前选中的出战角色')}>⇄替换</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    const renderJobCard = (j) => {
      const aff = isRaceAffinityJob(raceId, j.id);
      const st = j.baseStats;
      const raceLockedNonTower = !isTower && Boolean(j.raceOnly && raceId !== j.raceOnly);
      const jStatus = isTower
        ? getHeroJobUnlockStatus(run, cfg, j.id)
        : {
            unlocked: !raceLockedNonTower,
            raceLocked: raceLockedNonTower,
            mastered: false,
            progress: 0,
            need: j.masteryNeed || 1,
            missingText: raceLockedNonTower ? `仅限【${RACES[j.raceOnly]?.name || j.raceOnly}】专属职业` : '',
            tier: j.tier || 1,
          };
      const prereqDesc =
        (j.prereqs || []).length > 0
          ? `\n转职条件：${j.prereqs.map((p) => `${JOBS[p.jobId]?.shortTitle}精通(${(cfg.jobMastery?.[p.jobId] || 0)}/${p.need})`).join(' + ')}`
          : '\n基础职业：初始即可转职';
      const raceReqDesc = j.raceOnly ? `\n种族限制：仅限【${RACES[j.raceOnly]?.name || j.raceOnly}】转职` : '';
      const masteryRewardText = formatStatBonusText(j.masteryBonus || {});
      const masteryLine = isTower
        ? `\n职业精通：${jStatus.progress}/${jStatus.need}${jStatus.mastered ? '（★已精通，已习得全部技能）' : `（出战 ${jStatus.need} 场即可精通）`}${masteryRewardText ? `\n精通永久奖励：${masteryRewardText}` : ''}`
        : '';
      const strat = getJobTargetingStrategy(j.id);
      const jobTip = `${j.desc}${raceReqDesc}${prereqDesc}${masteryLine}\n索敌策略：${strat.icon} ${strat.name}（${strat.desc}）\n基础修正面板：HP ${st.hp} | ATK ${st.atk} | MAG ${st.mag} | SPD ${st.spd} | RNG ${st.rng}\n默认奥义：${SKILLS[j.defaultSkill]?.name || ''}${aff ? '\n★ 种族亲和：主属性 +5%、SPD +1' : ''}`;
      const raceTag = j.raceOnly ? `<span class="prep-job-race-tag">${RACES[j.raceOnly]?.icon || '★'}专</span>` : '';
      const masteryBadge = isTower
        ? !jStatus.unlocked
          ? `<span class="prep-job-mastery lock">${jStatus.raceLocked ? '异族' : '🔒'}</span>`
          : jStatus.mastered
          ? '<span class="prep-job-mastery done">★精通</span>'
          : `<span class="prep-job-mastery">${jStatus.progress}/${jStatus.need}</span>`
        : !jStatus.unlocked
        ? '<span class="prep-job-mastery lock">异族</span>'
        : '';
      return `
        <button class="prep-job-btn ${cfg.jobId === j.id ? 'active' : ''} ${!jStatus.unlocked ? 'locked' : ''}" data-pick-job="${j.id}" data-job-unlocked="${jStatus.unlocked}" ${tipAttrs(`${j.name}（T${j.tier || 1} · ${j.shortTitle}）`, jobTip)}>
          <span class="prep-job-tier">T${j.tier || 1}</span>
          ${raceTag || (aff ? '<span class="prep-job-affinity">★</span>' : '')}
          <div class="prep-job-icon">${getCharacterPortraitSvg(j.id, 'player', 'standee-svg', raceId)}</div>
          <div class="prep-job-name">${j.shortTitle}</div>
          ${masteryBadge}
        </button>
      `;
    };
    const allJobs = Object.values(JOBS);
    const tierGroups = [
      { label: '一级基础职业 (T1)', list: allJobs.filter((j) => (j.tier || 1) === 1) },
      { label: '二级进阶职业 (T2)', list: allJobs.filter((j) => j.tier === 2) },
      { label: '三级巅峰 & 种族专属 (T3)', list: allJobs.filter((j) => j.tier === 3) },
    ];
    const jobCardsHtml = tierGroups
      .map(
        (grp) => `
        <div class="prep-job-tier-group">
          <div class="prep-job-tier-head">${grp.label}</div>
          <div class="prep-job-grid">${grp.list.map(renderJobCard).join('')}</div>
        </div>
      `
      )
      .join('');

    const towerUnlocked = isTower ? getHeroUnlockedSkillsForTower(run, cfg) : null;
    // 技能严格绑定当前激活职业（爬塔模式额外包含本人已精通职业与习得秘籍；未精通职业切换后禁止使用）
    const boundSkills = isTower
      ? towerUnlocked
      : {
          active: [curJob.defaultSkill],
          passive: [curJob.defaultPassive],
          reaction: [curJob.defaultReaction],
        };
    const activeSkillList = Object.values(SKILLS).filter(
      (sk) => !sk.monsterOnly && boundSkills.active.includes(sk.id)
    );
    const passiveSkillList = Object.values(PASSIVE_SKILLS).filter(
      (pk) => !pk.monsterOnly && boundSkills.passive.includes(pk.id)
    );
    const reactionSkillList = Object.values(REACTION_SKILLS).filter(
      (rk) => !rk.monsterOnly && boundSkills.reaction.includes(rk.id)
    );

    const activeOpts = activeSkillList
      .map((sk) => {
        const tag = sk.jobId === cfg.jobId ? '★ ' : isTower ? '⭐精通·' : '';
        return `<option value="${sk.id}" title="${sk.description}" ${cfg.activeSkillId === sk.id ? 'selected' : ''}>${tag}${sk.name}（${JOBS[sk.jobId]?.shortTitle || ''}）</option>`;
      })
      .join('');

    const passiveOpts = passiveSkillList
      .map((pk) => {
        const tag = pk.id === curJob.defaultPassive ? '★ ' : isTower ? '⭐精通·' : '';
        return `<option value="${pk.id}" title="${pk.desc}" ${cfg.passiveSkillId === pk.id ? 'selected' : ''}>${tag}${pk.name}</option>`;
      })
      .join('');

    const reactionOpts = reactionSkillList
      .map((rk) => {
        const tag = rk.id === curJob.defaultReaction ? '★ ' : isTower ? '⭐精通·' : '';
        return `<option value="${rk.id}" title="${rk.desc}" ${cfg.reactionSkillId === rk.id ? 'selected' : ''}>${tag}${rk.name}</option>`;
      })
      .join('');

    const slotCardsHtml = SLOTS.map((slot) => {
      const eid = this.getSlotEquipmentId(cfg, slot);
      const eq = eid ? EQUIPMENT[eid] : null;
      const upg = eid && upgMap[eid] ? ` +${upgMap[eid]}` : '';
      const eqTipBody = eq
        ? `${eq.description}${upg ? `\n已强化等级：+${upgMap[eid]}（正属性 +${upgMap[eid] * 35}%，额外 +${upgMap[eid]} 张绑定卡）` : ''}${eq.cards?.length ? `\n附带卡牌：${eq.cards.map((cid) => CARDS[cid]?.name || cid).join('、')}` : ''}`
        : `点击浏览并装配【${SLOT_LABELS[slot]}】槽装备`;
      return `
        <div class="prep-slot-card ${this.activeSlot === slot ? 'active' : ''}" data-pick-slot="${slot}" ${tipAttrs(`${SLOT_LABELS[slot]}：${eq ? eq.name + upg : '空'}`, eqTipBody)}>
          <div class="prep-slot-title">${SLOT_LABELS[slot]}</div>
          <div class="prep-slot-name">${eq ? eq.name + upg : '— 空槽位 —'}</div>
          <div class="prep-slot-cards">${
            eq && eq.cards?.length
              ? eq.cards.map((cid) => `<span class="mini-card-tag">${CARDS[cid]?.name || cid}</span>`).join('')
              : '<span class="mini-card-empty">无绑定卡</span>'
          }</div>
        </div>
      `;
    }).join('');

    const slotEquipments = isTower
      ? getInventorySummaryForSlot(run, this.activeSlot, cfg.templateId).map((g) => ({ eq: g.eq, upg: g.maxUpgrade, g }))
      : Object.values(EQUIPMENT)
          .filter((e) => e.slot === this.activeSlot && !e.starterOnly)
          .map((eq) => ({ eq, upg: 0, g: null }));

    slotEquipments.sort(
      (a, b) =>
        (isEquipmentAllowedForJob(a.eq.id, cfg.jobId) ? 0 : 1) -
        (isEquipmentAllowedForJob(b.eq.id, cfg.jobId) ? 0 : 1)
    );
    const curEquippedInSlot = this.getSlotEquipmentId(cfg, this.activeSlot);

    const equipListHtml = [
      `<div class="prep-eq-item ${!curEquippedInSlot ? 'equipped' : ''}" data-equip-id="" ${tipAttrs('卸下当前槽位装备', '移除此槽位带来的属性加成与附带卡牌。')}>
        <div class="prep-eq-main"><strong>✕ 卸下装备（留空）</strong></div>
        <div class="prep-eq-sub">移除当前槽位装备的属性与卡牌贡献</div>
      </div>`,
      ...(slotEquipments.length === 0
        ? [`<div class="empty-tip" style="padding:8px 4px;">公共行囊中暂无【${SLOT_LABELS[this.activeSlot]}】，通关战斗掉落或前往商店即可获得！</div>`]
        : slotEquipments.map(({ eq, upg, g }) => {
            const allowed = isEquipmentAllowedForJob(eq.id, cfg.jobId);
            const equipped = g ? g.equippedByCurrent : curEquippedInSlot === eq.id;
            const limitText = !allowed && eq.allowedJobs ? `限：${eq.allowedJobs.map((jid) => JOBS[jid]?.shortTitle || jid).join('/')}` : '';
            const cardDescLines = (eq.cards || [])
              .map((cid) => (CARDS[cid] ? `• ${CARDS[cid].name}：${CARDS[cid].description}` : ''))
              .filter(Boolean)
              .join('\n');
            const upgTag = upg > 0 ? `<span class="eq-tag" style="background:#d97706;">+${upg} 锻造</span>` : '';
            const countTag = g ? `<span class="eq-count-tag">×${g.totalCount}${g.equippedByIds.length > 0 && !g.equippedByCurrent ? ` · 余${g.freeCount}` : ''}</span>` : '';
            const otherTag = g && g.equippedByOthers.length > 0 ? `<span class="eq-other-tag">${g.equippedByOthers.join('、')}已装备</span>` : '';
            return `
              <div class="prep-eq-item ${equipped ? 'equipped' : ''} ${!allowed ? 'locked' : ''}" data-equip-id="${eq.id}" data-allowed="${allowed}" ${tipAttrs(`${eq.name}${upg > 0 ? ` +${upg}` : ''}（${SLOT_LABELS[eq.slot]}）`, `${eq.description}${limitText ? `\n限制职业：${limitText}` : ''}${g && g.equippedByOthers.length > 0 && g.freeCount === 0 ? '\n点击将从队友身上转移该装备' : ''}${cardDescLines ? `\n${cardDescLines}` : ''}`)}>
                <div class="prep-eq-main">
                  <strong>${eq.name}${upg > 0 ? ` +${upg}` : ''} ${countTag}</strong>
                  <span style="display:flex;gap:4px;">${upgTag}${equipped ? '<span class="eq-tag">已装备</span>' : ''}${otherTag}${limitText ? `<span class="eq-lock-tag">${limitText}</span>` : ''}</span>
                </div>
                <div class="prep-eq-sub">${eq.description}</div>
              </div>
            `;
          })),
    ].join('');

    const providedCards = getUnitProvidedCards(cfg.jobId, cfg.equipmentIds || [], raceId, upgMap);
    const unitCardsHtml =
      providedCards.length === 0
        ? '<div class="empty-tip">当前种族、职业与装备未携带统帅卡牌。</div>'
        : providedCards
            .map((item) => {
              const enabled = !(cfg.disabledCardSources || []).includes(item.sourceKey);
              const cardDef = CARDS[item.cardId];
              if (!cardDef) return '';
              const theme = getCardTheme(cardDef);
              return `
                <div class="prep-mini-card sts-card theme-${theme}" data-toggle-card-source="${item.sourceKey}" ${tipAttrs(`${cardDef.name}（${item.sourceName}）`, `${cardDef.description}\n点击切换是否编入总卡池`)}>
                  ${renderCardInnerHtml(cardDef, {
                    sourceCategory: item.sourceCategory,
                    excludedStamp: !enabled,
                  })}
                </div>
              `;
            })
            .join('');

    const synPillsHtml = synRes.entries
      .map(
        (e) =>
          `<span class="deck-summary-pill" style="${e.activeTier ? 'border-color:#f59e0b;color:#fde68a;' : ''}" ${tipAttrs(`${e.icon} ${e.name}（${e.count}/${e.nextTarget}）`, e.tiers.map((t) => `${e.count >= t.count ? '✓ ' : ''}${t.label}`).join('\n'))}>${e.icon}${e.name} ${e.count}/${e.nextTarget}${e.activeTier ? '✓' : ''}</span>`
      )
      .join('');

    const curActiveSk = SKILLS[cfg.activeSkillId];
    const curPassiveSk = PASSIVE_SKILLS[cfg.passiveSkillId];
    const curReactionSk = REACTION_SKILLS[cfg.reactionSkillId];

    const deckBadgeText = teamDeck.disabledByRule
      ? '纯械无卡令生效（禁用牌库）'
      : `总卡池 ${teamDeck.cards.length} 张（一次性消耗）`;

    const teamDeckPills = teamDeck.disabledByRule
      ? '<span class="empty-tip">已开启【纯械无卡令】</span>'
      : Object.entries(teamDeck.counts)
          .map(([name, cnt]) => {
            const pct = Math.round((cnt / teamDeck.cards.length) * 100);
            return `<span class="deck-summary-pill">${name} ×${cnt} (${pct}%)</span>`;
          })
          .join('') || '<span class="empty-tip">0 卡配置</span>';

    const curLv = isTower ? cfg.level || 1 : 1;
    const curExp = isTower ? cfg.exp || 0 : 0;
    const curMasteryProg = isTower ? cfg.jobMastery?.[cfg.jobId] || 0 : 0;
    const curMasteryNeed = curJob.masteryNeed || 1;
    const masteryBonusText = isTower ? formatStatBonusText(computeJobMasteryBonus(cfg.jobMastery || {})) : '';
    const levelHeaderBadge = isTower
      ? `<span class="prep-level-pill">Lv.${curLv}/${MAX_UNIT_LEVEL}</span>`
      : '';
    const expSubLine = isTower
      ? `<div class="prep-exp-bar-row"><span>EXP ${curLv >= MAX_UNIT_LEVEL ? 'MAX' : `${curExp}/${EXP_PER_LEVEL}`}</span><span>· 当前职业精通 ${curMasteryProg}/${curMasteryNeed}${curMasteryProg >= curMasteryNeed ? ' ★' : ''}</span></div>${
          masteryBonusText ? `<div style="font-size:10.5px;color:#fbbf24;font-weight:700;">🏅 精通永久加成：${masteryBonusText}</div>` : ''
        }`
      : '';

    const totalJobCount = Object.keys(JOBS).length;
    this.modalEl.innerHTML = `
      <div class="prep-dialog">
        <header class="prep-header">
          <div class="prep-title-group">
            <h2>🛡️ ${isTower ? '高塔远征整备室 · 三阶职业精通树 / 行囊四槽 / 三槽技能' : `部队整备室 · 种族羁绊 / ${totalJobCount}职业转职 / 三槽技能 / 四槽配装`}</h2>
            <span class="badge-pill">${deckBadgeText}</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button id="btn-prep-auto-team" class="btn btn-auto-equip">⚡ 全队自动配装</button>
            <button id="btn-prep-close" class="btn btn-gold">✓ 完成整备并返回</button>
          </div>
        </header>

        <div class="prep-body">
          <!-- 左栏：出战与替补英雄名册 -->
          <aside class="prep-col">
            <div class="prep-col-title">出战阵容 (${units.length} / ${maxDeploy} 人，可增减)</div>
            <div class="prep-roster-list">${activeRosterHtml}</div>
            ${
              benchList.length > 0
                ? `<div class="prep-col-title" style="margin-top:6px;">${isTower ? '远征替补 / 伤员（点击可调整装备）' : '替补名册（编入出战 / 替换上场）'}</div>
                   <div class="prep-roster-list">${benchHtml}</div>`
                : ''
            }
          </aside>

          <!-- 中栏：转职精通树、等级属性面板、三槽技能 -->
          <section class="prep-col">
            <div class="prep-unit-banner">
              <div id="prep-banner-portrait" style="width:54px;height:70px;flex-shrink:0;">${getCharacterPortraitSvg(cfg.jobId, 'player', 'standee-svg', raceId, cfg.equipmentIds)}</div>
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="color:#93c5fd;font-size:13.5px;">${roster.baseName} · ${curJob.name}</strong>
                  ${levelHeaderBadge}
                </div>
                <div style="font-size:11px;color:#fde68a;">种族：${raceObj.icon}${raceObj.name}${isRaceAffinityJob(raceId, cfg.jobId) ? '（★亲和职业 +5%主属/+1速）' : ''} · 索敌：${getJobTargetingStrategy(cfg.jobId).icon}${getJobTargetingStrategy(cfg.jobId).name}</div>
                ${expSubLine}
                <div style="font-size:10.5px;color:#94a3b8;">${curJob.desc}</div>
              </div>
            </div>

            <div class="prep-col-title">${isTower ? `${totalJobCount} 职业精通树（一/二/三级，含种族专属 T3）` : `${totalJobCount} 职业转职（一/二/三级，含种族专属与★亲和）`}</div>
            <div class="prep-job-tree">${jobCardsHtml}</div>

            <div class="prep-col-title">面板属性（${isTower ? `Lv.${curLv} 基础 + 职业修正 + 装备/羁绊` : '含羁绊与被动加成'}）</div>
            <div id="prep-stats-table" class="prep-stats-table">${this.renderStatsTable(cfg, synRes.combined)}</div>

            <div class="prep-col-title">${isTower ? '三槽技能配置（未精通职业的技能仅在当前职业生效）' : '三槽技能配置（随当前激活职业自动绑定）'}</div>
            <div class="prep-skill-slot" ${tipAttrs(`主动技：${curActiveSk?.name || '无'}`, curActiveSk?.description || '')}>
              <label>⚡ 主动技能槽（满 SP 自动释放）</label>
              <select id="prep-active-skill" class="ffta-select" ${tipAttrs(`主动技：${curActiveSk?.name || '无'}`, curActiveSk?.description || '')}>${activeOpts}</select>
              <div class="prep-skill-desc">${curActiveSk?.description || ''}</div>
            </div>
            <div class="prep-skill-slot" ${tipAttrs(`被动槽：${curPassiveSk?.name || '无'}`, curPassiveSk?.desc || '')}>
              <label>📘 被动支援槽（常驻/改写普攻）</label>
              <select id="prep-passive-skill" class="ffta-select" ${tipAttrs(`被动槽：${curPassiveSk?.name || '无'}`, curPassiveSk?.desc || '')}>${passiveOpts}</select>
              <div class="prep-skill-desc">${curPassiveSk?.desc || ''}</div>
            </div>
            <div class="prep-skill-slot" ${tipAttrs(`受击反应槽：${curReactionSk?.name || '无'}`, curReactionSk?.desc || '')}>
              <label>🛡️ 受击反应槽（受击自动反制）</label>
              <select id="prep-reaction-skill" class="ffta-select" ${tipAttrs(`受击反应槽：${curReactionSk?.name || '无'}`, curReactionSk?.desc || '')}>${reactionOpts}</select>
              <div class="prep-skill-desc">${curReactionSk?.desc || ''}</div>
            </div>
          </section>

          <!-- 右栏：四槽装备库、羁绊与法典牌源 -->
          <section class="prep-col">
            <div class="prep-col-title" style="display:flex;justify-content:space-between;align-items:center;">
              <span>${isTower ? '四槽行囊装备（仅显示已获取装备）' : '四槽装备配置（主手/副手/靴子/饰品）'}</span>
              <button id="btn-prep-auto-unit" class="btn btn-auto-equip" style="padding:2px 8px;font-size:11px;">⚡ 自动装备本角色</button>
            </div>
            <div class="prep-slots-row">${slotCardsHtml}</div>

            <div class="prep-col-title" style="display:flex;justify-content:space-between;align-items:center;">
              <span>可选【${SLOT_LABELS[this.activeSlot]}】（悬浮对比属性）</span>
              <button id="btn-prep-auto-list" class="btn btn-auto-equip" style="padding:2px 8px;font-size:11px;">⚡ 自动装备</button>
            </div>
            <div class="prep-equip-list">${equipListHtml}</div>

            <div class="prep-col-title">本角色法典牌源（血脉 / 职阶 / 器物 / 共鸣）</div>
            <div class="prep-card-toggles">${unitCardsHtml}</div>

            <div class="prep-deck-footer">
              <div class="prep-deck-footer-title">全队激活羁绊：</div>
              <div class="prep-deck-pills">${synPillsHtml}</div>
              <div class="prep-deck-footer-title" style="margin-top:5px;">总卡池分布与抽中占比：</div>
              <div class="prep-deck-pills">${teamDeckPills}</div>
            </div>
          </section>
        </div>
      </div>
    `;

    this.bindEvents(cfg, synRes.combined);
  }

  bindEvents(cfg, synBonus) {
    const run = this.activeTowerRun();
    const isTower = Boolean(run);

    const doAutoUnit = () => {
      if (isTower) {
        autoEquipTowerHero(run, cfg.templateId);
      } else {
        cfg.equipmentIds = autoEquipForUnit(cfg);
      }
      this.hoverPreview = null;
      this.onChange();
      this.render();
    };
    this.modalEl.querySelector('#btn-prep-close')?.addEventListener('click', () => this.close());
    this.modalEl.querySelector('#btn-prep-auto-unit')?.addEventListener('click', doAutoUnit);
    this.modalEl.querySelector('#btn-prep-auto-list')?.addEventListener('click', doAutoUnit);
    this.modalEl.querySelector('#btn-prep-auto-team')?.addEventListener('click', () => {
      if (isTower) {
        autoEquipTowerTeam(run);
      } else {
        for (const u of this.getCustomUnits()) {
          u.equipmentIds = autoEquipForUnit(u);
        }
      }
      this.hoverPreview = null;
      this.onChange();
      this.render();
    });

    this.modalEl.querySelectorAll('[data-select-unit]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-remove-unit]') || e.target.closest('[data-add-hero]')) return;
        this.selectedTemplateId = el.getAttribute('data-select-unit');
        this.hoverPreview = null;
        this.render();
      });
    });

    this.modalEl.querySelectorAll('[data-remove-unit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = btn.getAttribute('data-remove-unit');
        if (isTower) this.toggleTowerDeploy(tid, false);
        else this.removeHeroFromSquad(tid);
      });
    });

    this.modalEl.querySelectorAll('[data-add-hero]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const hid = btn.getAttribute('data-add-hero');
        if (isTower) this.toggleTowerDeploy(hid, true);
        else this.addHeroToSquad(hid);
      });
    });

    this.modalEl.querySelectorAll('[data-swap-hero]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.swapHeroIntoSlot(el.getAttribute('data-swap-hero'));
      });
    });

    this.modalEl.querySelectorAll('[data-pick-job]').forEach((btn) => {
      const jid = btn.getAttribute('data-pick-job');
      const unlocked = btn.getAttribute('data-job-unlocked') !== 'false';
      btn.addEventListener('mouseenter', () => {
        if (jid === cfg.jobId) return;
        const previewEq = this.buildUpdatedEquipmentIds(cfg, '__none__', null, jid);
        const hasWeapon = previewEq.some((eid) => EQUIPMENT[eid]?.slot === 'weapon');
        if (!hasWeapon) {
          if (isTower) {
            const invCand = (run.inventory || []).find(
              (i) => EQUIPMENT[i.eqId]?.slot === 'weapon' && isEquipmentAllowedForJob(i.eqId, jid)
            );
            previewEq.push(invCand ? invCand.eqId : getStarterWeaponForJob(jid));
          } else if (JOBS[jid].defaultWeapon) {
            previewEq.push(JOBS[jid].defaultWeapon);
          }
        }
        this.hoverPreview = {
          jobId: jid,
          equipmentIds: previewEq,
          passiveSkillId: JOBS[jid].defaultPassive,
        };
        this.updateStatsDomOnly(cfg, synBonus);
      });
      btn.addEventListener('mouseleave', () => {
        this.hoverPreview = null;
        this.updateStatsDomOnly(cfg, synBonus);
      });
      if (unlocked) {
        btn.addEventListener('click', () => this.applyJobChange(cfg, jid));
      }
    });

    this.modalEl.querySelector('#prep-active-skill')?.addEventListener('change', (e) => {
      cfg.activeSkillId = e.target.value;
      this.onChange();
      this.render();
    });
    this.modalEl.querySelector('#prep-passive-skill')?.addEventListener('change', (e) => {
      cfg.passiveSkillId = e.target.value;
      if (isTower) syncHeroMaxHp(run, cfg);
      this.onChange();
      this.render();
    });
    this.modalEl.querySelector('#prep-reaction-skill')?.addEventListener('change', (e) => {
      cfg.reactionSkillId = e.target.value;
      this.onChange();
      this.render();
    });

    this.modalEl.querySelectorAll('[data-pick-slot]').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeSlot = el.getAttribute('data-pick-slot');
        this.hoverPreview = null;
        this.render();
      });
    });

    this.modalEl.querySelectorAll('[data-equip-id]').forEach((el) => {
      const eid = el.getAttribute('data-equip-id') || null;
      const allowed = el.getAttribute('data-allowed') !== 'false';
      if (!allowed) return;
      el.addEventListener('mouseenter', () => {
        const previewEq = this.buildUpdatedEquipmentIds(cfg, this.activeSlot, eid, cfg.jobId);
        this.hoverPreview = { jobId: cfg.jobId, equipmentIds: previewEq };
        this.updateStatsDomOnly(cfg, synBonus);
      });
      el.addEventListener('mouseleave', () => {
        this.hoverPreview = null;
        this.updateStatsDomOnly(cfg, synBonus);
      });
      el.addEventListener('click', () => this.applyEquipmentChange(cfg, this.activeSlot, eid));
    });

    this.modalEl.querySelectorAll('[data-toggle-card-source]').forEach((cardEl) => {
      cardEl.addEventListener('click', () => {
        const key = cardEl.getAttribute('data-toggle-card-source');
        cfg.disabledCardSources = cfg.disabledCardSources || [];
        if (cfg.disabledCardSources.includes(key)) {
          cfg.disabledCardSources = cfg.disabledCardSources.filter((k) => k !== key);
        } else {
          cfg.disabledCardSources.push(key);
        }
        this.onChange();
        this.render();
      });
    });
  }
}
