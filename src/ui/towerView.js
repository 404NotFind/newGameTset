import { COMMANDER_SKILLS, DEFAULT_COMMANDER_SKILL_ID } from '../data/commanderSkills.js';
import { tipAttrs } from '../data/glossary.js';
import {
  EQUIPMENT,
  getStarterWeaponForJob,
  getTowerStarterJobForHero,
  isEquipmentAllowedForJob,
  JOBS,
  PLAYER_ROSTER,
  SLOT_LABELS,
} from '../data/jobs.js';
import { RACES } from '../data/races.js';
import { PASSIVE_SKILLS, SKILLS } from '../data/skills.js';
import { TOWER_MAX_FLOOR, TOWER_NODE_META, TOWER_RELICS } from '../data/towerData.js';
import {
  applyCampfireChoice,
  buyShopOffer,
  claimLootOption,
  createTowerRun,
  enterNode,
  finishEvent,
  forgeShopItem,
  getEventOptionAvailability,
  getReachableNodes,
  inscribeLegacyHero,
  leaveShop,
  quickEquipDroppedItem,
  resolveEventOption,
  skipLoot,
} from '../engine/towerEngine.js';
import { getCharacterPortraitSvg } from './portraits.js';

const TOWER_RUN_KEY = 'codex_tower_run_v1';
const LEGACY_HALL_KEY = 'codex_legacy_hall_v1';

export class TowerViewController {
  constructor({ rootEl, onLaunchBattle, onExitToSandbox, onOpenPrep }) {
    this.rootEl = rootEl;
    this.onLaunchBattle = onLaunchBattle;
    this.onExitToSandbox = onExitToSandbox;
    this.onOpenPrep = onOpenPrep;

    this.run = this.loadSavedRun();
    this.legacyHall = this.loadLegacyHall();
    this.lobbyConfig = {
      mode: 'standard',
      commanderSkillId: DEFAULT_COMMANDER_SKILL_ID,
      pickedHeroIds: ['p_warrior', 'p_mage'],
      useLegacyIds: [],
    };
    this.inscribedIdsThisEnd = new Set();
    this.lastEventFeedback = null;
    this.pendingResultModal = null;
    this.eventError = null;
    this.shopFeedback = null;
  }

  loadSavedRun() {
    try {
      const raw = localStorage.getItem(TOWER_RUN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  saveRun() {
    try {
      if (this.run) {
        localStorage.setItem(TOWER_RUN_KEY, JSON.stringify(this.run));
      } else {
        localStorage.removeItem(TOWER_RUN_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  loadLegacyHall() {
    try {
      const raw = localStorage.getItem(LEGACY_HALL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  saveLegacyHall() {
    try {
      localStorage.setItem(LEGACY_HALL_KEY, JSON.stringify(this.legacyHall));
    } catch {
      // ignore
    }
  }

  open() {
    this.rootEl.hidden = false;
    this.render();
  }

  close() {
    this.rootEl.hidden = true;
  }

  render() {
    if (!this.run) {
      this.renderLobby();
      return;
    }

    const hudHtml = this.renderHud();
    let bodyHtml = '';
    const scr = this.run.pendingScreen;
    if (this.pendingResultModal) bodyHtml = this.renderResultPanel(this.pendingResultModal);
    else if (scr === 'LOOT') bodyHtml = this.renderLootScreen();
    else if (scr === 'CAMPFIRE') bodyHtml = this.renderCampfireScreen();
    else if (scr === 'SHOP') bodyHtml = this.renderShopScreen();
    else if (scr === 'EVENT') bodyHtml = this.renderEventScreen();
    else if (scr === 'VICTORY' || scr === 'GAME_OVER') bodyHtml = this.renderEndScreen();
    else bodyHtml = this.renderMapScreen();

    this.rootEl.innerHTML = `${hudHtml}${bodyHtml}`;
    this.bindHudEvents();
    this.bindBodyEvents();
    if (scr === 'MAP' && !this.pendingResultModal) {
      requestAnimationFrame(() => {
        const reach = this.rootEl.querySelector('.tower-node-btn.reachable');
        if (reach) {
          reach.scrollIntoView({ block: 'center', behavior: 'auto' });
        }
        this.drawMapEdges();
      });
    }
  }

  renderHud() {
    const r = this.run;
    const sk = COMMANDER_SKILLS[r.commanderSkillId] || COMMANDER_SKILLS[DEFAULT_COMMANDER_SKILL_ID];
    const relicsHtml =
      r.relics.length === 0
        ? '<span style="font-size:11px;color:#64748b;">暂无遗物</span>'
        : r.relics
            .map((rid) => {
              const rel = TOWER_RELICS[rid];
              if (!rel) return '';
              return `<span class="tower-relic-chip" ${tipAttrs(`${rel.icon} ${rel.name}`, rel.desc)}>${rel.icon} ${rel.name}</span>`;
            })
            .join('');

    return `
      <header class="tower-hud">
        <div class="tower-hud-stats">
          <span class="tower-pill ${r.mode === 'ironman' ? 'ironman' : ''}">${
            r.mode === 'ironman' ? '💀 铁人硬核（永久死亡）' : '🛡️ 标准远征'
          }</span>
          <span class="tower-pill">🏰 第 ${r.floor} / ${TOWER_MAX_FLOOR} 层</span>
          <span class="tower-pill gold">💰 ${r.gold} G</span>
          <span class="tower-pill">👥 编制上限 ${r.roster.length}（可出战 ${r.deployCap} 人）</span>
          <span class="tower-pill" ${tipAttrs(`${sk.icon} 统帅技能：${sk.name}`, sk.description)}>${sk.icon} ${sk.name}</span>
          <div class="tower-relics-row">${relicsHtml}</div>
        </div>
        <div style="display:flex;gap:7px;">
          <button id="btn-tower-squad" class="btn btn-primary">🎒 队伍与四槽行囊 (${r.roster.length})</button>
          <button id="btn-tower-abandon" class="btn btn-ghost">↺ 放弃并重开</button>
        </div>
      </header>
    `;
  }

  renderLobby() {
    const cfg = this.lobbyConfig;
    const heroCardsHtml = PLAYER_ROSTER.map((r) => {
      const startJobId = getTowerStarterJobForHero(r);
      const legEntry = this.legacyHall.find((l) => l.templateId === r.id);
      const useLeg = cfg.useLegacyIds.includes(r.id);
      const dispJobId = legEntry && useLeg ? legEntry.jobId : startJobId;
      const dispEq = legEntry && useLeg ? legEntry.equipmentIds : [getStarterWeaponForJob(dispJobId)];
      const j = JOBS[dispJobId];
      const race = RACES[r.raceId];
      const active = cfg.pickedHeroIds.includes(r.id);
      return `
        <div class="tower-select-card ${active ? 'active' : ''}" data-pick-starter="${r.id}" ${tipAttrs(`${r.baseName}（${j.name} · ${race.name}）`, j.desc)}>
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="width:44px;height:54px;flex-shrink:0;">${getCharacterPortraitSvg(dispJobId, 'player', 'standee-svg', r.raceId, dispEq)}</div>
            <div>
              <strong style="color:#fef3c7;font-size:13px;">${r.baseName}</strong>
              <div style="font-size:11px;color:#93c5fd;">${race.icon}${race.name} · ${j.shortTitle}</div>
              ${
                legEntry
                  ? `<label style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:#fde047;margin-top:2px;" onclick="event.stopPropagation()">
                       <input type="checkbox" data-toggle-legacy="${r.id}" ${useLeg ? 'checked' : ''} />
                       🏛️ 继承英灵（${JOBS[legEntry.jobId]?.shortTitle}）
                     </label>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
    }).join('');

    const skCardsHtml = Object.values(COMMANDER_SKILLS)
      .map(
        (sk) => `
      <div class="tower-select-card ${cfg.commanderSkillId === sk.id ? 'active' : ''}" data-pick-cskill="${sk.id}">
        <strong style="color:#fde68a;font-size:13px;">${sk.icon} ${sk.name}</strong>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.4;">${sk.description}</div>
      </div>
    `
      )
      .join('');

    const isLone = cfg.pickedHeroIds.length === 1;

    this.rootEl.innerHTML = `
      <div class="tower-lobby">
        <div class="tower-lobby-section" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <h2 style="color:#fde68a;font-size:18px;margin-bottom:4px;">🏰 高塔远征 · Roguelike 攀塔大厅</h2>
            <div style="font-size:12px;color:#cbd5e1;">从 1~2 名起步，经历 12 层分叉奇遇、混合战利品、装备锻造与遗物构筑，迎战关底赤焰古龙！</div>
          </div>
          <button id="btn-tower-start" class="btn btn-gold" style="font-size:14px;padding:10px 20px;">⚔️ 踏入高塔（${isLone ? '1人孤狼起步' : '2人双核起步'}）</button>
        </div>

        <div class="tower-lobby-section">
          <h3>1. 选择远征难度规则（禁止自动回满血）</h3>
          <div class="tower-choice-grid" style="grid-template-columns:repeat(2,1fr);">
            <div class="tower-select-card ${cfg.mode === 'standard' ? 'active' : ''}" data-pick-mode="standard">
              <strong style="color:#6ee7b7;font-size:13.5px;">🛡️ 标准远征模式（推荐）</strong>
              <div style="font-size:11.5px;color:#cbd5e1;">战后继承当前血量并恢复 40% 已损生命；阵亡英雄下场以 30% HP 重伤参战（营火可治愈）。通关可铭刻 1 名英灵传承。</div>
            </div>
            <div class="tower-select-card ${cfg.mode === 'ironman' ? 'active' : ''}" data-pick-mode="ironman">
              <strong style="color:#fca5a5;font-size:13.5px;">💀 铁人硬核模式（永久死亡开关）</strong>
              <div style="font-size:11.5px;color:#cbd5e1;">战后 0% 自动回血！阵亡英雄从本局永久消失（穿戴装备回收至行囊），通关可铭刻 2 名英灵传承！</div>
            </div>
          </div>
        </div>

        <div class="tower-lobby-section">
          <h3>2. 选择统帅主动技能</h3>
          <div class="tower-choice-grid">${skCardsHtml}</div>
        </div>

        <div class="tower-lobby-section">
          <h3>3. 选择初始英雄（已选 ${cfg.pickedHeroIds.length}/2 名 — ${isLone ? '孤狼开局：额外 +60 金币与 1 件起始遗物！' : '双人均衡开局：60 金币，第 3/5/7/9 层逐步扩编至 6 人'}）</h3>
          <div class="tower-hero-grid">${heroCardsHtml}</div>
        </div>
      </div>
    `;

    this.rootEl.querySelectorAll('[data-pick-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        cfg.mode = el.getAttribute('data-pick-mode');
        this.renderLobby();
      });
    });
    this.rootEl.querySelectorAll('[data-pick-cskill]').forEach((el) => {
      el.addEventListener('click', () => {
        cfg.commanderSkillId = el.getAttribute('data-pick-cskill');
        this.renderLobby();
      });
    });
    this.rootEl.querySelectorAll('[data-toggle-legacy]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const hid = cb.getAttribute('data-toggle-legacy');
        if (e.target.checked) {
          if (!cfg.useLegacyIds.includes(hid)) cfg.useLegacyIds.push(hid);
        } else {
          cfg.useLegacyIds = cfg.useLegacyIds.filter((x) => x !== hid);
        }
      });
    });
    this.rootEl.querySelectorAll('[data-pick-starter]').forEach((el) => {
      el.addEventListener('click', () => {
        const hid = el.getAttribute('data-pick-starter');
        if (cfg.pickedHeroIds.includes(hid)) {
          if (cfg.pickedHeroIds.length > 1) {
            cfg.pickedHeroIds = cfg.pickedHeroIds.filter((x) => x !== hid);
          }
        } else if (cfg.pickedHeroIds.length < 2) {
          cfg.pickedHeroIds.push(hid);
        } else {
          cfg.pickedHeroIds = [cfg.pickedHeroIds[1], hid];
        }
        this.renderLobby();
      });
    });
    this.rootEl.querySelector('#btn-tower-start')?.addEventListener('click', () => {
      const legacyHeroes = this.legacyHall.filter((l) => cfg.useLegacyIds.includes(l.templateId));
      this.inscribedIdsThisEnd = new Set();
      this.run = createTowerRun({
        mode: cfg.mode,
        commanderSkillId: cfg.commanderSkillId,
        starterHeroIds: cfg.pickedHeroIds,
        legacyHeroes,
        seed: Date.now(),
      });
      this.saveRun();
      this.render();
    });
  }

  renderMapScreen() {
    const reachableIds = new Set(getReachableNodes(this.run).map((n) => n.id));
    const floorsHtml = [];

    for (let f = 1; f <= TOWER_MAX_FLOOR; f++) {
      const nodes = this.run.mapNodes.filter((n) => n.floor === f);
      const btns = nodes
        .map((n) => {
          const meta = TOWER_NODE_META[n.type];
          const isReachable = reachableIds.has(n.id);
          const isCur = this.run.currentNodeId === n.id;
          const cls = `${n.cleared ? 'cleared' : ''} ${isCur ? 'current' : ''} ${isReachable ? 'reachable' : ''}`;
          return `
            <button class="tower-node-btn ${cls}" data-node-id="${n.id}" ${isReachable ? '' : 'disabled'} ${tipAttrs(`第 ${n.floor} 层 · ${meta.label}`, isReachable ? '点击进入此节点！' : n.cleared ? '已通过' : '沿路径连线攀登后解锁')}>
              <span>${meta.icon}</span>
              <span>${meta.label}</span>
            </button>
          `;
        })
        .join('');
      floorsHtml.push(`
        <div class="tower-floor-row" data-floor="${f}">
          <span class="tower-floor-label">F${f}</span>
          ${btns}
        </div>
      `);
    }

    return `
      <div class="tower-map-wrap">
        <div style="font-size:12.5px;color:#fde68a;font-weight:700;">👇 点击金框闪烁节点向上攀登高塔（第 5 / 9 层为精英强敌，第 12 层迎战赤焰古龙 Boss）</div>
        <div id="tower-map-inner" class="tower-map-inner">
          <svg id="tower-map-svg" class="tower-map-svg"></svg>
          ${floorsHtml.join('')}
        </div>
      </div>
    `;
  }

  drawMapEdges() {
    const inner = this.rootEl.querySelector('#tower-map-inner');
    const svg = this.rootEl.querySelector('#tower-map-svg');
    if (!inner || !svg) return;
    const ir = inner.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${ir.width} ${ir.height}`);
    const reachableIds = new Set(getReachableNodes(this.run).map((n) => n.id));

    const lines = [];
    for (const n of this.run.mapNodes) {
      const el1 = inner.querySelector(`[data-node-id="${n.id}"]`);
      if (!el1) continue;
      const r1 = el1.getBoundingClientRect();
      const x1 = r1.left - ir.left + r1.width / 2;
      const y1 = r1.top - ir.top + r1.height / 2;

      for (const nid of n.nextIds) {
        const el2 = inner.querySelector(`[data-node-id="${nid}"]`);
        if (!el2) continue;
        const r2 = el2.getBoundingClientRect();
        const x2 = r2.left - ir.left + r2.width / 2;
        const y2 = r2.top - ir.top + r2.height / 2;
        const activeEdge = n.id === this.run.currentNodeId && reachableIds.has(nid);
        lines.push(
          `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${
            activeEdge ? '#fbbf24' : n.cleared ? '#34d399' : '#475569'
          }" stroke-width="${activeEdge ? 3.2 : 1.8}" stroke-dasharray="${activeEdge ? '6 4' : ''}" opacity="${activeEdge ? 0.95 : 0.6}"/>`
        );
      }
    }
    svg.innerHTML = lines.join('');
  }

  renderLootScreen() {
    const loot = this.run.pendingLoot;
    if (!loot) return '';
    const drop = loot.droppedEquipment;
    let dropHtml = '';
    if (drop) {
      const slotName = SLOT_LABELS[drop.slot] || '装备';
      const fitHeroes = this.run.roster.filter((h) => isEquipmentAllowedForJob(drop.eqId, h.jobId));
      const equipBtns =
        fitHeroes.length > 0
          ? fitHeroes
              .map((h) => {
                const equipped = (h.equipmentIds || []).includes(drop.eqId);
                return `<button class="btn ${equipped ? 'btn-emerald' : 'btn-primary'}" style="padding:3px 10px;font-size:11.5px;" data-quick-equip="${h.templateId}:${drop.eqId}" ${equipped ? 'disabled' : ''}>${
                  equipped ? `✓ ${h.baseName} 已装备` : `装备给 ${h.baseName}`
                }</button>`;
              })
              .join('')
          : '<span style="font-size:11.5px;color:#94a3b8;">已收入公共行囊，可在后续转职后穿戴</span>';
      dropHtml = `
        <div class="tower-drop-banner">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="color:#fde047;font-size:14px;">🎁 战场缴获${slotName}：【${drop.name}${drop.upgradeLevel > 0 ? ` +${drop.upgradeLevel}` : ''}】</strong>
            <span style="font-size:12px;color:#e2e8f0;">${drop.description}</span>
          </div>
          <div class="tower-drop-equip-row">
            <span style="font-size:11.5px;color:#cbd5e1;">一键换装：</span>
            ${equipBtns}
          </div>
        </div>
      `;
    }
    const relicHtml = loot.grantedRelic
      ? `<div style="padding:8px 12px;border-radius:8px;background:rgba(168,85,247,0.22);border:1.5px solid #c084fc;color:#f3e8ff;font-size:13px;">
           ✨ 额外获得统帅遗物：<strong>${loot.grantedRelic.icon} ${loot.grantedRelic.name}</strong> — ${loot.grantedRelic.desc}
         </div>`
      : '';
    const deadHtml =
      loot.deadHeroes?.length > 0
        ? `<div style="color:#fca5a5;font-size:12.5px;">💀 铁人模式阵亡记录：${loot.deadHeroes.join('、')} 永久离队（装备已回收至行囊）。</div>`
        : '';

    const cards = loot.options
      .map(
        (opt, idx) => `
      <button class="tower-loot-card" data-claim-loot="${idx}">
        <strong style="font-size:14px;color:#fde68a;">${opt.title}</strong>
        <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">${opt.desc}</div>
        <span style="font-size:11px;color:#34d399;font-weight:800;">领取并返回大地图 →</span>
      </button>
    `
      )
      .join('');

    const progressHtml =
      loot.progressionLogs?.length > 0
        ? `<div class="tower-progress-box">${loot.progressionLogs.map((l) => `<div>${l}</div>`).join('')}</div>`
        : '';

    return `
      <div class="tower-panel">
        <h2>🏆 胜利战利品结算（获得 +${loot.goldGained} 金币）</h2>
        ${dropHtml}
        ${progressHtml}
        ${relicHtml}
        ${deadHtml}
        <div style="font-size:12px;color:#93c5fd;">👇 额外从下方混合奖池选择 1 项带走（选择后立即回到高塔大地图）：</div>
        <div class="tower-loot-grid">${cards}</div>
        <div style="display:flex;justify-content:flex-end;">
          <button id="btn-loot-skip" class="btn btn-ghost">跳过三选一并返回大地图（改为 +15 金币）</button>
        </div>
      </div>
    `;
  }

  renderCampfireScreen() {
    const forgeables = this.run.inventory.filter((i) => (i.upgradeLevel || 0) < 2);
    const forgeOpts = forgeables
      .map((i) => `<option value="${i.eqId}">${EQUIPMENT[i.eqId]?.name} (+${i.upgradeLevel || 0} → +${(i.upgradeLevel || 0) + 1})</option>`)
      .join('');
    const lockedJobs = Object.values(JOBS).filter((j) => !this.run.unlockedJobs.includes(j.id));

    return `
      <div class="tower-panel">
        <h2>🏕️ 营火整备（三选一行动）</h2>
        <div class="tower-loot-grid">
          <div class="tower-loot-card" data-camp="REST">
            <strong style="color:#6ee7b7;font-size:14.5px;">🛏️ 深度休整</strong>
            <div style="font-size:12px;color:#cbd5e1;">全队恢复 50% 最大生命，并彻底治愈标准模式下的「重伤」状态。</div>
            <span style="color:#34d399;font-weight:800;font-size:11.5px;">点击休整 →</span>
          </div>
          <div class="tower-loot-card" style="cursor:default;">
            <strong style="color:#fde68a;font-size:14.5px;">🔨 营火锻造（+1 强化）</strong>
            <div style="font-size:12px;color:#cbd5e1;">强化装备数值 +35%，并使绑定卡牌额外 +1 张！</div>
            ${
              forgeables.length > 0
                ? `<select id="camp-forge-select" class="ffta-select">${forgeOpts}</select>
                   <button id="btn-camp-forge" class="btn btn-gold">🔨 立即锻造</button>`
                : '<span class="empty-tip">所有装备已达 +2 满级</span>'
            }
          </div>
          <div class="tower-loot-card" data-camp="STUDY">
            <strong style="color:#93c5fd;font-size:14.5px;">📖 潜修传艺</strong>
            <div style="font-size:12px;color:#cbd5e1;">全队获得 +60 EXP 与当前职业 +1 精通，加速升级并解锁高阶转职！</div>
            <span style="color:#60a5fa;font-weight:800;font-size:11.5px;">点击潜修 →</span>
          </div>
        </div>
      </div>
    `;
  }

  renderShopScreen() {
    const shop = this.run.pendingShop;
    if (!shop) return '';
    const offersHtml = shop.offers
      .map(
        (o, idx) => `
      <button class="tower-loot-card" data-buy-offer="${idx}" ${o.bought || this.run.gold < o.price ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
        <strong style="color:#fde68a;font-size:13.5px;">${o.name}</strong>
        <div style="font-size:11.5px;color:#cbd5e1;">${o.desc}</div>
        <span style="font-size:12px;color:${this.run.gold >= o.price ? '#fbbf24' : '#f87171'};font-weight:800;">${o.bought ? '✓ 已购买' : `💰 ${o.price} G`}</span>
      </button>
    `
      )
      .join('');

    const forgeables = this.run.inventory.filter((i) => (i.upgradeLevel || 0) < 2);
    const forgeListHtml =
      forgeables.length === 0
        ? '<span class="empty-tip">暂无可继续强化的装备</span>'
        : forgeables
            .slice(0, 6)
            .map(
              (i) =>
                `<button class="btn btn-ghost" data-shop-forge="${i.eqId}" ${this.run.gold < shop.forgePrice ? 'disabled' : ''}>🔨 ${EQUIPMENT[i.eqId]?.name} (+${i.upgradeLevel}→+${i.upgradeLevel + 1}) · ${shop.forgePrice}G</button>`
            )
            .join('');

    const feedbackHtml = this.shopFeedback
      ? `<div class="tower-feedback-banner ${this.shopFeedback.ok ? 'ok' : 'err'}">${this.shopFeedback.text}</div>`
      : '';

    return `
      <div class="tower-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h2>🏪 旅商与铁匠铺（当前金币：${this.run.gold} G）</h2>
          <button id="btn-shop-leave" class="btn btn-gold">🚪 离开商店继续攀登</button>
        </div>
        ${feedbackHtml}
        <div class="tower-loot-grid">${offersHtml}</div>
        <div style="border-top:1px solid #382c4d;padding-top:10px;">
          <div style="font-size:12.5px;color:#fde68a;margin-bottom:6px;">🔨 铁匠锻造台（强化 +1 提升 35% 属性并增加装备卡牌份数）：</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${forgeListHtml}</div>
        </div>
      </div>
    `;
  }

  renderResultPanel(res) {
    const detailsHtml = (res.details || [])
      .map((line) => `<li>${line}</li>`)
      .join('');
    return `
      <div class="tower-panel">
        <h2>${res.title || '✨ 结算结果'}</h2>
        <div class="tower-result-box">
          <div style="font-size:14.5px;font-weight:700;color:#fef3c7;">${res.summary || ''}</div>
          ${detailsHtml ? `<ul class="tower-result-details">${detailsHtml}</ul>` : ''}
        </div>
        <div><button id="btn-result-panel-done" class="btn btn-gold">继续攀登高塔 →</button></div>
      </div>
    `;
  }

  renderEventScreen() {
    const ev = this.run.pendingEvent;
    if (!ev) return '';
    if (ev.resolved && ev.resolution) {
      const r = ev.resolution;
      const detailsHtml = (r.details || [])
        .map((line) => `<li>${line}</li>`)
        .join('');
      return `
        <div class="tower-panel">
          <h2>${ev.title} · 奇遇结算</h2>
          <div style="font-size:12px;color:#94a3b8;">已选择：${r.chosenLabel}</div>
          <div class="tower-result-box">
            <div style="font-size:14.5px;font-weight:700;color:#fef3c7;">${r.summary}</div>
            ${detailsHtml ? `<ul class="tower-result-details">${detailsHtml}</ul>` : ''}
          </div>
          <div><button id="btn-event-done" class="btn btn-gold">继续攀登高塔 →</button></div>
        </div>
      `;
    }
    const errHtml = this.eventError
      ? `<div class="tower-feedback-banner err">${this.eventError}</div>`
      : '';
    const optsHtml = ev.options
      .map((opt, idx) => {
        const avail = getEventOptionAvailability(this.run, opt);
        return `<button class="btn btn-primary" style="text-align:left;padding:10px 14px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:10px;" data-event-opt="${idx}" ${!avail.available ? 'disabled' : ''}><span>${opt.label}</span>${!avail.available ? `<span class="tower-opt-disabled-tag">${avail.reason}</span>` : ''}</button>`;
      })
      .join('');
    return `
      <div class="tower-panel">
        <h2>${ev.title}</h2>
        <div style="font-size:13.5px;color:#cbd5e1;line-height:1.6;">${ev.desc}</div>
        ${errHtml}
        <div style="display:flex;flex-direction:column;gap:8px;">${optsHtml}</div>
      </div>
    `;
  }

  renderEndScreen() {
    const isWin = this.run.status === 'VICTORY';
    const maxInscribe = isWin ? (this.run.mode === 'ironman' ? 2 : 1) : this.run.floor >= 6 ? 1 : 0;
    const canInscribe = maxInscribe > this.inscribedIdsThisEnd.size;

    const legacyCards =
      maxInscribe > 0
        ? this.run.roster
            .map((h) => {
              const done = this.inscribedIdsThisEnd.has(h.templateId);
              return `
                <button class="tower-loot-card" data-inscribe="${h.templateId}" ${!canInscribe || done ? 'disabled style="opacity:0.6;cursor:default;"' : ''}>
                  <strong style="color:#fde68a;">${h.baseName} · ${JOBS[h.jobId]?.name}</strong>
                  <div style="font-size:11px;color:#cbd5e1;">主动：${SKILLS[h.activeSkillId]?.name} / 被动：${PASSIVE_SKILLS[h.passiveSkillId]?.name}</div>
                  <span style="color:#34d399;font-size:11.5px;font-weight:800;">${done ? '✓ 已铭刻进英灵殿' : canInscribe ? '🏛️ 铭刻传承至下局' : '名额已满'}</span>
                </button>
              `;
            })
            .join('')
        : '<div class="empty-tip">需通关第 12 层（或突破第 6 层）方可铭刻英灵殿传承。</div>';

    return `
      <div class="tower-panel">
        <h2>${isWin ? '🏆 恭喜！登顶高塔并击溃赤焰古龙！' : '💔 远征落幕'}</h2>
        <div style="font-size:13px;color:#cbd5e1;">到达第 ${this.run.floor} 层 · 模式：${this.run.mode === 'ironman' ? '铁人硬核' : '标准远征'} · 剩余金币 ${this.run.gold} G</div>
        <div style="border-top:1px solid #382c4d;padding-top:10px;">
          <h3 style="color:#fde68a;font-size:14px;margin-bottom:8px;">🏛️ 英灵殿传承（可铭刻 ${this.inscribedIdsThisEnd.size}/${maxInscribe} 名英雄供下局开局选择）</h3>
          <div class="tower-loot-grid">${legacyCards}</div>
        </div>
        <div style="display:flex;gap:10px;">
          <button id="btn-tower-newrun" class="btn btn-gold">🔄 开启新一轮爬塔</button>
          <button id="btn-tower-back-sandbox" class="btn btn-ghost">⚔️ 返回自由演武</button>
        </div>
      </div>
    `;
  }

  bindHudEvents() {
    this.rootEl.querySelector('#btn-tower-squad')?.addEventListener('click', () => {
      if (this.onOpenPrep) {
        this.onOpenPrep();
      }
    });
    this.rootEl.querySelector('#btn-tower-abandon')?.addEventListener('click', () => {
      this.run = null;
      this.lastEventFeedback = null;
      this.pendingResultModal = null;
      this.eventError = null;
      this.shopFeedback = null;
      this.saveRun();
      this.render();
    });
  }

  bindBodyEvents() {
    this.rootEl.querySelector('#btn-result-panel-done')?.addEventListener('click', () => {
      this.pendingResultModal = null;
      this.render();
    });

    this.rootEl.querySelectorAll('[data-node-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-node-id');
        const prevMeta = { prevNodeId: this.run.currentNodeId, prevFloor: this.run.floor };
        const res = enterNode(this.run, nid);
        if (!res.ok) return;
        this.lastEventFeedback = null;
        this.pendingResultModal = null;
        this.eventError = null;
        this.shopFeedback = null;
        this.saveRun();
        if (this.run.pendingScreen === 'BATTLE_PREP') {
          this.onLaunchBattle(this.run, res.node, res.stage, prevMeta);
        } else {
          this.render();
        }
      });
    });

    this.rootEl.querySelectorAll('[data-quick-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [hid, eqId] = btn.getAttribute('data-quick-equip').split(':');
        const res = quickEquipDroppedItem(this.run, hid, eqId);
        if (res.ok) {
          this.saveRun();
          this.render();
        }
      });
    });

    this.rootEl.querySelectorAll('[data-claim-loot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        claimLootOption(this.run, Number(btn.getAttribute('data-claim-loot')));
        this.saveRun();
        this.render();
      });
    });
    this.rootEl.querySelector('#btn-loot-skip')?.addEventListener('click', () => {
      skipLoot(this.run);
      this.saveRun();
      this.render();
    });

    this.rootEl.querySelectorAll('[data-camp]').forEach((el) => {
      el.addEventListener('click', () => {
        const res = applyCampfireChoice(this.run, el.getAttribute('data-camp'));
        if (res.ok && res.result) {
          this.pendingResultModal = res.result;
        }
        this.saveRun();
        this.render();
      });
    });
    this.rootEl.querySelector('#btn-camp-forge')?.addEventListener('click', () => {
      const sel = this.rootEl.querySelector('#camp-forge-select');
      const res = applyCampfireChoice(this.run, 'FORGE', { eqId: sel?.value });
      if (res.ok && res.result) {
        this.pendingResultModal = res.result;
      }
      this.saveRun();
      this.render();
    });

    this.rootEl.querySelectorAll('[data-buy-offer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = buyShopOffer(this.run, Number(btn.getAttribute('data-buy-offer')));
        this.shopFeedback = { ok: res.ok, text: res.ok ? res.message : res.error };
        this.saveRun();
        this.render();
      });
    });
    this.rootEl.querySelectorAll('[data-shop-forge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = forgeShopItem(this.run, btn.getAttribute('data-shop-forge'));
        this.shopFeedback = { ok: res.ok, text: res.ok ? res.message : res.error };
        this.saveRun();
        this.render();
      });
    });
    this.rootEl.querySelector('#btn-shop-leave')?.addEventListener('click', () => {
      this.shopFeedback = null;
      leaveShop(this.run);
      this.saveRun();
      this.render();
    });

    this.rootEl.querySelectorAll('[data-event-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = resolveEventOption(this.run, Number(btn.getAttribute('data-event-opt')));
        if (res.ok) {
          this.eventError = null;
          this.saveRun();
          this.render();
        } else {
          this.eventError = res.error || '当前无法选择此项';
          this.render();
        }
      });
    });
    this.rootEl.querySelector('#btn-event-done')?.addEventListener('click', () => {
      this.lastEventFeedback = null;
      this.eventError = null;
      finishEvent(this.run);
      this.saveRun();
      this.render();
    });

    this.rootEl.querySelectorAll('[data-inscribe]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hid = btn.getAttribute('data-inscribe');
        const hero = this.run.roster.find((h) => h.templateId === hid);
        if (hero) {
          this.legacyHall = inscribeLegacyHero(this.legacyHall, hero, this.run.mode);
          this.inscribedIdsThisEnd.add(hid);
          this.saveLegacyHall();
          this.render();
        }
      });
    });
    this.rootEl.querySelector('#btn-tower-newrun')?.addEventListener('click', () => {
      this.run = null;
      this.saveRun();
      this.render();
    });
    this.rootEl.querySelector('#btn-tower-back-sandbox')?.addEventListener('click', () => {
      this.onExitToSandbox();
    });
  }
}
