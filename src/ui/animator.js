const SVG_NS = 'http://www.w3.org/2000/svg';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export class CombatAnimator {
  constructor({
    boardFrame,
    boardTiles,
    unitLayer,
    vfxSvg,
    fxLayer,
    stageViewport,
    stageFloatLayer,
    synergySplash,
    intentOverlay,
    energyOrb,
    getCellSize,
    getSpeedScale,
  }) {
    this.boardFrame = boardFrame;
    this.boardTiles = boardTiles;
    this.unitLayer = unitLayer;
    this.vfxSvg = vfxSvg;
    this.fxLayer = fxLayer;
    this.stageViewport = stageViewport;
    this.stageFloatLayer = stageFloatLayer;
    this.synergySplash = synergySplash;
    this.intentOverlay = intentOverlay;
    this.energyOrb = energyOrb;
    this.getCellSize = getCellSize;
    this.getSpeedScale = getSpeedScale;
    this._floatStacks = new Map();
  }

  t(baseMs) {
    return Math.max(36, Math.round(baseMs * this.getSpeedScale()));
  }

  center(pos) {
    const cs = this.getCellSize();
    return {
      x: pos.x * cs + cs / 2,
      y: pos.y * cs + cs / 2,
    };
  }

  getSlot(unitId) {
    return this.unitLayer.querySelector(`.unit-slot[data-unit-id="${unitId}"]`);
  }

  setSlotPos(slot, pos) {
    if (!slot) return;
    const cs = this.getCellSize();
    slot.style.zIndex = String(10 + pos.y);
    slot.style.transform = `translate3d(${pos.x * cs}px, ${pos.y * cs}px, 2px)`;
  }

  triggerPoseAnim(unitId, animClass, durationMs = 360) {
    const slot = this.getSlot(unitId);
    const token = slot?.querySelector('.unit-token');
    if (!token) return;
    token.classList.remove('anim-slash', 'anim-cast', 'anim-shoot', 'anim-guard');
    void token.offsetWidth;
    token.classList.add(animClass);
    setTimeout(() => token.classList.remove(animClass), this.t(durationMs));
  }

  spawnFloatText(pos, text, cls = 'dmg') {
    const key = `${pos.x},${pos.y}`;
    const now = performance.now();
    const prev = this._floatStacks.get(key);
    let stackIdx = 0;
    if (prev && now - prev.time < 340) {
      stackIdx = (prev.count % 4);
      this._floatStacks.set(key, { count: prev.count + 1, time: now });
    } else {
      this._floatStacks.set(key, { count: 1, time: now });
    }

    const el = document.createElement('div');
    el.className = `float-text ${cls}`;
    el.textContent = text;

    const tileEl = this.boardTiles?.querySelector(`.tile[data-x="${pos.x}"][data-y="${pos.y}"]`);
    if (this.stageFloatLayer && this.stageViewport && tileEl) {
      const vpRect = this.stageViewport.getBoundingClientRect();
      const tRect = tileEl.getBoundingClientRect();
      const left = tRect.left - vpRect.left + tRect.width / 2;
      const top = tRect.top - vpRect.top - 18 - stackIdx * 22;
      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.max(18, Math.round(top))}px`;
      this.stageFloatLayer.appendChild(el);
    } else {
      const cs = this.getCellSize();
      el.style.left = `${pos.x * cs + cs / 2}px`;
      el.style.top = `${pos.y * cs + cs * 0.1 - stackIdx * 20}px`;
      this.fxLayer.appendChild(el);
    }
    const duration = cls === 'synergy' ? 1760 : 1060;
    setTimeout(() => el.remove(), duration);
  }

  async playOpeningSynergyShowcase(state, getBreakdownFn) {
    if (!state || !this.synergySplash) return;
    const activeEntries = (state.synergies?.player?.entries || []).filter((e) => e.activeTier);
    const players = state.units.filter((u) => u.alive && u.team === 'player');
    const unitBreakdowns = players.map((u) => ({ unit: u, list: getBreakdownFn(state, u) })).filter((x) => x.list.length > 0);
    if (activeEntries.length === 0 && unitBreakdowns.length === 0) return;

    const pillsHtml = activeEntries.length > 0
      ? activeEntries
          .map((e) => `<span class="synergy-splash-pill">${e.icon} ${e.name}(${e.count}) · ${e.activeTier.label}</span>`)
          .join('')
      : `<span class="synergy-splash-pill">★ 种族亲和职业强化已激活</span>`;

    this.synergySplash.innerHTML = `
      <div class="synergy-splash-title">✨ 开局羁绊共鸣激活</div>
      <div class="synergy-splash-chips">${pillsHtml}</div>
    `;
    this.synergySplash.hidden = false;

    for (const { unit, list } of unitBreakdowns) {
      this.playCardAttachPulse({ x: unit.x, y: unit.y }, '#fbbf24');
      const summaryText = list.slice(0, 2).map((b) => b.shortTag).join(' · ');
      this.spawnFloatText({ x: unit.x, y: unit.y }, `✨ ${summaryText}`, 'synergy');
      await sleep(this.t(110));
    }

    await sleep(this.t(1150));
    this.synergySplash.hidden = true;
  }

  playHitSpark(pos, color = '#fde047', particleColor = '#fb923c', count = 6) {
    const c = this.center(pos);
    const r = this.getCellSize() * 0.3;
    const star = createSvgEl('path', {
      d: `M ${c.x} ${c.y - r} L ${c.x + r * 0.28} ${c.y - r * 0.28} L ${c.x + r} ${c.y} L ${c.x + r * 0.28} ${c.y + r * 0.28} L ${c.x} ${c.y + r} L ${c.x - r * 0.28} ${c.y + r * 0.28} L ${c.x - r} ${c.y} L ${c.x - r * 0.28} ${c.y - r * 0.28} Z`,
      fill: color,
      stroke: '#ffffff',
      'stroke-width': 1.2,
      class: 'vfx-spark',
    });
    this.vfxSvg.appendChild(star);
    setTimeout(() => star.remove(), 360);

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + 0.3;
      const dist = this.getCellSize() * (0.4 + (i % 2) * 0.2);
      const p = createSvgEl('circle', {
        cx: c.x,
        cy: c.y,
        r: 2.8,
        fill: particleColor,
        opacity: 0.95,
      });
      this.vfxSvg.appendChild(p);
      p.animate(
        [
          { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
          {
            transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px) scale(0.2)`,
            opacity: 0,
          },
        ],
        { duration: this.t(320), easing: 'ease-out', fill: 'forwards' }
      );
      setTimeout(() => p.remove(), this.t(340));
    }
  }

  triggerHitFeedback(ev) {
    const slot = this.getSlot(ev.unitId);
    if (!slot) return;
    const token = slot.querySelector('.unit-token');
    if (token) {
      token.classList.remove('hit-flash');
      void token.offsetWidth;
      token.classList.add('hit-flash');
      setTimeout(() => token.classList.remove('hit-flash'), 280);
    }
    if (typeof ev.hpAfter === 'number' && ev.maxHp) {
      const hpBar = slot.querySelector('.bar-hp');
      if (hpBar) {
        hpBar.style.width = `${Math.max(0, Math.round((ev.hpAfter / ev.maxHp) * 100))}%`;
      }
    }
  }

  async playMove(ev) {
    const slot = this.getSlot(ev.unitId);
    if (!slot || !ev.path || ev.path.length < 2) return;
    const token = slot.querySelector('.unit-token');
    const isNinja = ev.jobId === 'ninja';
    for (let i = 1; i < ev.path.length; i++) {
      const stepPos = ev.path[i];
      if (token) {
        token.classList.add('stepping');
        const dx = stepPos.x - ev.path[i - 1].x;
        if (dx < 0) token.classList.add('facing-left');
        else if (dx > 0) token.classList.remove('facing-left');
      }
      if (isNinja) {
        this.playAfterimage(ev.path[i - 1], token?.classList.contains('enemy') ? 'enemy' : 'player');
      } else {
        this.playShockwaveRing(ev.path[i - 1], 'rgba(148,163,184,0.45)', 0.28);
      }
      this.setSlotPos(slot, stepPos);
      await sleep(this.t(175));
      if (token) token.classList.remove('stepping');
    }
  }

  playAfterimage(pos, team = 'player') {
    const c = this.center(pos);
    const r = this.getCellSize() * 0.28;
    const ghost = createSvgEl('circle', {
      cx: c.x,
      cy: c.y,
      r,
      fill: team === 'enemy' ? 'rgba(244,63,94,0.34)' : 'rgba(56,189,248,0.34)',
      stroke: team === 'enemy' ? '#fb7185' : '#7dd3fc',
      'stroke-width': 1.5,
      class: 'vfx-fade',
    });
    this.vfxSvg.appendChild(ghost);
    setTimeout(() => ghost.remove(), this.t(380));
  }

  async playLunge(unitId, from, to) {
    const slot = this.getSlot(unitId);
    if (!slot || !to) return;
    const cs = this.getCellSize();
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    slot.style.transform = `translate3d(${from.x * cs + dx * cs * 0.42}px, ${from.y * cs + dy * cs * 0.42}px, 2px)`;
    await sleep(this.t(145));
    slot.style.transform = `translate3d(${from.x * cs}px, ${from.y * cs}px, 2px)`;
  }

  playSlashArc(pos, outerColor = '#fef08a', coreColor = '#ffffff', isCross = false) {
    const c = this.center(pos);
    const r = this.getCellSize() * 0.44;
    const drawBlade = (d, col, width) => {
      const p = createSvgEl('path', {
        d,
        fill: 'none',
        stroke: col,
        'stroke-width': width,
        'stroke-linecap': 'round',
        class: 'vfx-slash',
      });
      this.vfxSvg.appendChild(p);
      setTimeout(() => p.remove(), 340);
    };

    const d1 = `M ${c.x - r} ${c.y - r * 0.55} Q ${c.x + r * 0.35} ${c.y - r * 0.95} ${c.x + r} ${c.y + r * 0.8}`;
    drawBlade(d1, outerColor, isCross ? 9 : 8);
    drawBlade(d1, coreColor, 3);

    if (isCross) {
      const d2 = `M ${c.x + r} ${c.y - r * 0.7} Q ${c.x - r * 0.25} ${c.y + r * 0.25} ${c.x - r} ${c.y + r * 0.8}`;
      drawBlade(d2, outerColor, 9);
      drawBlade(d2, coreColor, 3);
    }
    this.playShockwaveRing(pos, outerColor, 0.52);
    this.playHitSpark(pos, outerColor, outerColor, isCross ? 10 : 6);
  }

  playShockwaveRing(pos, color = '#fbbf24', radiusFactor = 0.55) {
    const c = this.center(pos);
    const ring = createSvgEl('circle', {
      cx: c.x,
      cy: c.y,
      r: this.getCellSize() * radiusFactor,
      fill: 'none',
      stroke: color,
      'stroke-width': 3.5,
      class: 'vfx-ring',
    });
    this.vfxSvg.appendChild(ring);
    setTimeout(() => ring.remove(), 450);
  }

  async playCastCircle(pos, color = '#818cf8') {
    const c = this.center(pos);
    const r = this.getCellSize() * 0.5;
    const g = createSvgEl('g', { class: 'vfx-fade' });
    g.appendChild(
      createSvgEl('circle', {
        cx: c.x,
        cy: c.y,
        r,
        fill: 'none',
        stroke: color,
        'stroke-width': 2.4,
        'stroke-dasharray': '5 3',
      })
    );
    g.appendChild(
      createSvgEl('circle', {
        cx: c.x,
        cy: c.y,
        r: r * 0.65,
        fill: color,
        opacity: 0.18,
      })
    );
    this.vfxSvg.appendChild(g);
    await sleep(this.t(210));
    setTimeout(() => g.remove(), this.t(320));
  }

  async playProjectile(from, to, color = '#f97316', radius = 8) {
    const p1 = this.center(from);
    const p2 = this.center(to);
    const glow = createSvgEl('circle', { cx: p1.x, cy: p1.y, r: radius * 1.9, fill: color, opacity: 0.35 });
    const ball = createSvgEl('circle', { cx: p1.x, cy: p1.y, r: radius, fill: '#fff7ed', stroke: color, 'stroke-width': 3 });
    const trail = createSvgEl('line', { x1: p1.x, y1: p1.y, x2: p1.x, y2: p1.y, stroke: color, 'stroke-width': 4, 'stroke-dasharray': '6 3', opacity: 0.85 });
    this.vfxSvg.appendChild(trail);
    this.vfxSvg.appendChild(glow);
    this.vfxSvg.appendChild(ball);

    const steps = 12;
    const stepMs = this.t(22);
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const cx = p1.x + (p2.x - p1.x) * k;
      const cy = p1.y + (p2.y - p1.y) * k - Math.sin(k * Math.PI) * 22;
      ball.setAttribute('cx', String(cx));
      ball.setAttribute('cy', String(cy));
      glow.setAttribute('cx', String(cx));
      glow.setAttribute('cy', String(cy));
      trail.setAttribute('x2', String(cx));
      trail.setAttribute('y2', String(cy));
      await sleep(stepMs);
    }
    ball.remove();
    glow.remove();
    trail.remove();
  }

  async playArrowShot(from, to, color = '#bae6fd') {
    const p1 = this.center(from);
    const p2 = this.center(to);
    const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    const arrowGroup = createSvgEl('g', { transform: `translate(${p1.x}, ${p1.y}) rotate(${ang})` });
    arrowGroup.appendChild(
      createSvgEl('path', {
        d: 'M -14 0 L 12 0 M 5 -5 L 13 0 L 5 5',
        stroke: color,
        'stroke-width': 3.2,
        fill: 'none',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );
    const trail = createSvgEl('line', {
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      stroke: 'rgba(186,230,253,0.45)',
      'stroke-width': 3,
      'stroke-dasharray': '6 4',
    });
    this.vfxSvg.appendChild(trail);
    this.vfxSvg.appendChild(arrowGroup);
    arrowGroup.animate(
      [
        { transform: `translate(${p1.x}px, ${p1.y}px) rotate(${ang}deg)` },
        { transform: `translate(${p2.x}px, ${p2.y}px) rotate(${ang}deg)` },
      ],
      { duration: this.t(230), easing: 'ease-out', fill: 'forwards' }
    );
    await sleep(this.t(240));
    this.playShockwaveRing(to, '#7dd3fc', 0.45);
    this.playHitSpark(to, '#e0f2fe', '#38bdf8', 7);
    arrowGroup.remove();
    trail.remove();
  }

  async playBreathCone(from, coveredTiles = []) {
    await this.playCastCircle(from, '#f97316');
    for (const cell of coveredTiles) {
      const c = this.center(cell);
      const flame = createSvgEl('circle', {
        cx: c.x,
        cy: c.y,
        r: this.getCellSize() * 0.48,
        fill: 'rgba(249,115,22,0.42)',
        stroke: '#fde047',
        'stroke-width': 3,
        class: 'vfx-ring',
      });
      this.vfxSvg.appendChild(flame);
      this.playHitSpark(cell, '#fef08a', '#ea580c', 8);
      setTimeout(() => flame.remove(), this.t(650));
      await sleep(this.t(95));
    }
    this.boardFrame.classList.remove('board-shake');
    void this.boardFrame.offsetWidth;
    this.boardFrame.classList.add('board-shake');
    await sleep(this.t(180));
  }

  async playCastVfx(castEv) {
    const from = castEv.from;
    const targets = castEv.targets || [];
    const primary = targets[0] || castEv.anchor || from;
    const isModified = (castEv.modifiedBy || []).length > 0;

    if (
      castEv.specId === 'fireball' ||
      castEv.specId === 'chrono_slow' ||
      castEv.specId === 'chain_lightning' ||
      castEv.specId === 'holy_heal' ||
      castEv.specId === 'dragon_breath' ||
      castEv.specId === 'soul_drain' ||
      castEv.specId === 'inspiring_ballad' ||
      castEv.specId === 'inferno_breath' ||
      castEv.specId === 'void_gaze' ||
      castEv.specId === 'frost_nova_skill' ||
      castEv.weaponStyle === 'staff'
    ) {
      this.triggerPoseAnim(castEv.unitId, 'anim-cast', 560);
    } else if (castEv.specId === 'piercing_arrow' || castEv.specId === 'alchemical_bomb' || castEv.weaponStyle === 'bow') {
      this.triggerPoseAnim(castEv.unitId, 'anim-shoot', 460);
    } else {
      this.triggerPoseAnim(castEv.unitId, 'anim-slash', 480);
    }

    this.spawnFloatText(from, `${castEv.specName}${isModified ? ' ★超魔' : ''}`, 'skill');

    if (castEv.specId === 'dragon_breath' || castEv.specId === 'inferno_breath') {
      await this.playBreathCone(from, castEv.coveredTiles || [primary]);
      return;
    }

    if (castEv.specId === 'soul_drain' || castEv.specId === 'void_gaze') {
      const col = castEv.specId === 'soul_drain' ? '#10b981' : '#c084fc';
      await this.playCastCircle(from, col);
      await this.playProjectile(from, primary, col, 8);
      this.playShockwaveRing(primary, col, 0.54);
      this.playHitSpark(primary, '#e2e8f0', col, 8);
      await sleep(this.t(150));
      return;
    }

    if (castEv.specId === 'frost_nova_skill') {
      await this.playCastCircle(from, '#38bdf8');
      for (const cell of castEv.coveredTiles || [primary]) {
        this.playShockwaveRing(cell, '#7dd3fc', 0.56);
        this.playHitSpark(cell, '#e0f2fe', '#0284c7', 7);
      }
      await sleep(this.t(190));
      return;
    }

    if (castEv.specId === 'alchemical_bomb') {
      await this.playProjectile(from, primary, '#22c55e', 8);
      for (const cell of castEv.coveredTiles || [primary]) {
        this.playShockwaveRing(cell, '#4ade80', 0.54);
        this.playHitSpark(cell, '#fef08a', '#f97316', 7);
      }
      this.boardFrame.classList.remove('board-shake');
      void this.boardFrame.offsetWidth;
      this.boardFrame.classList.add('board-shake');
      await sleep(this.t(190));
      return;
    }

    if (castEv.specId === 'basic_attack' && castEv.weaponStyle === 'bow') {
      await this.playArrowShot(from, primary, '#bae6fd');
      await sleep(this.t(145));
      return;
    }

    if (castEv.specId === 'basic_attack' && castEv.weaponStyle === 'staff') {
      await this.playProjectile(from, primary, '#38bdf8', 7);
      this.playShockwaveRing(primary, '#38bdf8', 0.44);
      this.playHitSpark(primary, '#e0f2fe', '#38bdf8', 6);
      await sleep(this.t(145));
      return;
    }

    if (castEv.specId === 'fireball' || castEv.specId === 'chrono_slow') {
      const isChrono = castEv.specId === 'chrono_slow';
      const baseCol = isModified ? '#e879f9' : isChrono ? '#a855f7' : '#f97316';
      await this.playCastCircle(from, baseCol);
      const blastCenter = castEv.coveredTiles?.length
        ? {
            x: castEv.coveredTiles.reduce((s, t) => s + t.x, 0) / castEv.coveredTiles.length,
            y: castEv.coveredTiles.reduce((s, t) => s + t.y, 0) / castEv.coveredTiles.length,
          }
        : primary;
      await this.playProjectile(from, blastCenter, baseCol, isModified ? 10 : 8);

      for (const cell of castEv.coveredTiles || [primary]) {
        const c = this.center(cell);
        const ember = createSvgEl('circle', {
          cx: c.x,
          cy: c.y,
          r: this.getCellSize() * 0.42,
          fill: isChrono ? 'rgba(168,85,247,0.34)' : 'rgba(234,88,12,0.34)',
          class: 'vfx-ember',
        });
        const burst = createSvgEl('circle', {
          cx: c.x,
          cy: c.y,
          r: this.getCellSize() * (isModified ? 0.56 : 0.45),
          fill: isChrono ? 'rgba(192,132,252,0.45)' : 'rgba(251,146,60,0.48)',
          stroke: isChrono ? '#e9d5ff' : '#fde047',
          'stroke-width': 3,
          class: 'vfx-ring',
        });
        this.vfxSvg.appendChild(ember);
        this.vfxSvg.appendChild(burst);
        this.playHitSpark(cell, '#fef08a', baseCol, 6);
        setTimeout(() => {
          burst.remove();
          ember.remove();
        }, 760);
      }
      await sleep(this.t(150));
      return;
    }

    if (castEv.specId === 'chain_lightning') {
      await this.playCastCircle(from, isModified ? '#f0abfc' : '#38bdf8');
      const pts = [this.center(from), ...(castEv.coveredTiles || [primary]).map((t) => this.center(t))];
      const zigPts = [];
      for (let i = 0; i < pts.length; i++) {
        zigPts.push(`${pts[i].x},${pts[i].y}`);
        if (i < pts.length - 1) {
          const mx = (pts[i].x + pts[i + 1].x) / 2 + (i % 2 === 0 ? 8 : -8);
          const my = (pts[i].y + pts[i + 1].y) / 2 + (i % 2 === 0 ? -7 : 7);
          zigPts.push(`${mx},${my}`);
        }
      }
      const outerBolt = createSvgEl('polyline', {
        points: zigPts.join(' '),
        fill: 'none',
        stroke: isModified ? '#e879f9' : '#38bdf8',
        'stroke-width': isModified ? 9 : 7,
        'stroke-linejoin': 'round',
        opacity: 0.6,
        class: 'vfx-fade',
      });
      const coreBolt = createSvgEl('polyline', {
        points: zigPts.join(' '),
        fill: 'none',
        stroke: '#ffffff',
        'stroke-width': isModified ? 3.5 : 2.5,
        'stroke-linejoin': 'round',
        class: 'vfx-fade',
      });
      this.vfxSvg.appendChild(outerBolt);
      this.vfxSvg.appendChild(coreBolt);
      for (const cell of castEv.coveredTiles || [primary]) {
        this.playShockwaveRing(cell, isModified ? '#f0abfc' : '#7dd3fc', 0.5);
        this.playHitSpark(cell, '#e0f2fe', isModified ? '#e879f9' : '#38bdf8', 5);
      }
      await sleep(this.t(230));
      outerBolt.remove();
      coreBolt.remove();
      return;
    }

    if (castEv.specId === 'earth_render' || castEv.specId === 'dragon_dive') {
      const col = castEv.specId === 'dragon_dive' ? '#fb923c' : '#fbbf24';
      await this.playLunge(castEv.unitId, from, primary);
      for (const cell of castEv.coveredTiles || [primary]) {
        this.playShockwaveRing(cell, col, 0.56);
        this.playHitSpark(cell, '#fde68a', col, 6);
      }
      this.boardFrame.classList.remove('board-shake');
      void this.boardFrame.offsetWidth;
      this.boardFrame.classList.add('board-shake');
      await sleep(this.t(190));
      return;
    }

    if (castEv.specId === 'piercing_arrow') {
      await this.playCastCircle(from, '#38bdf8');
      const cells = castEv.coveredTiles || [];
      const endPos = cells[cells.length - 1] || primary;
      const p1 = this.center(from);
      const p2 = this.center(endPos);
      const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

      const beam = createSvgEl('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke: 'rgba(186,230,253,0.6)',
        'stroke-width': 5,
        'stroke-linecap': 'round',
        class: 'vfx-fade',
      });
      const arrowGroup = createSvgEl('g', { transform: `translate(${p1.x}, ${p1.y}) rotate(${ang})` });
      arrowGroup.appendChild(
        createSvgEl('path', {
          d: 'M -14 0 L 12 0 M 6 -5 L 14 0 L 6 5',
          stroke: '#f8fafc',
          'stroke-width': 3,
          fill: 'none',
          'stroke-linecap': 'round',
        })
      );
      this.vfxSvg.appendChild(beam);
      this.vfxSvg.appendChild(arrowGroup);
      arrowGroup.animate(
        [
          { transform: `translate(${p1.x}px, ${p1.y}px) rotate(${ang}deg)` },
          { transform: `translate(${p2.x}px, ${p2.y}px) rotate(${ang}deg)` },
        ],
        { duration: this.t(170), easing: 'ease-out', fill: 'forwards' }
      );
      await sleep(this.t(175));
      for (const t of targets) {
        this.playHitSpark(t, '#bae6fd', '#38bdf8', 5);
      }
      beam.remove();
      arrowGroup.remove();
      return;
    }

    if (castEv.specId === 'holy_heal' || castEv.specId === 'inspiring_ballad') {
      const col = castEv.specId === 'inspiring_ballad' ? '#fbbf24' : '#34d399';
      await this.playCastCircle(from, col);
      for (const t of targets) {
        const c = this.center(t);
        const cs = this.getCellSize();
        const pillar = createSvgEl('rect', {
          x: c.x - cs * 0.25,
          y: c.y - cs * 0.65,
          width: cs * 0.5,
          height: cs * 1.05,
          rx: 10,
          fill: castEv.specId === 'inspiring_ballad' ? 'rgba(251, 191, 36, 0.32)' : 'rgba(52, 211, 153, 0.35)',
          stroke: castEv.specId === 'inspiring_ballad' ? '#fde68a' : '#a7f3d0',
          'stroke-width': 2.2,
          class: 'vfx-fade',
        });
        this.vfxSvg.appendChild(pillar);
        this.playShockwaveRing(t, col, 0.52);
        this.playHitSpark(t, '#fef3c7', col, 6);
        setTimeout(() => pillar.remove(), 450);
      }
      await sleep(this.t(200));
      return;
    }

    if (castEv.specId === 'blood_cleave' || castEv.specId === 'bone_slam') {
      const col = castEv.specId === 'blood_cleave' ? '#ef4444' : '#cbd5e1';
      await this.playLunge(castEv.unitId, from, primary);
      this.playSlashArc(primary, col, '#ffffff', true);
      for (const cell of castEv.coveredTiles || [primary]) {
        this.playShockwaveRing(cell, col, 0.54);
        this.playHitSpark(cell, '#fef08a', col, 6);
      }
      await sleep(this.t(210));
      return;
    }

    // 近战类（普攻、二刀流、影步双斩、斗气冲击、圣光剑、雷光魔剑）
    if (castEv.specId === 'shadow_backstab') {
      const slot = this.getSlot(castEv.unitId);
      if (slot) slot.classList.add('stealth-blink');
      await sleep(this.t(85));
      if (slot) slot.classList.remove('stealth-blink');
      await this.playLunge(castEv.unitId, from, primary);
      this.playSlashArc(primary, '#fb7185', '#fff1f2', true);
    } else if (castEv.isDualWield) {
      await this.playLunge(castEv.unitId, from, primary);
      this.playSlashArc(primary, '#38bdf8', '#ffffff', false);
      await sleep(this.t(90));
      this.playSlashArc(primary, '#fb7185', '#ffffff', false);
    } else if (castEv.specId === 'holy_blade' || castEv.specId === 'thunder_slash') {
      await this.playLunge(castEv.unitId, from, primary);
      const col = castEv.specId === 'holy_blade' ? '#fde047' : '#38bdf8';
      this.playSlashArc(primary, col, '#ffffff', true);
    } else if (castEv.specId === 'aura_blast') {
      await this.playLunge(castEv.unitId, from, primary);
      this.playSlashArc(primary, '#fbbf24', '#fef3c7', false);
      this.playShockwaveRing(primary, '#f59e0b', 0.56);
    } else {
      await this.playLunge(castEv.unitId, from, primary);
      this.playSlashArc(primary, '#93c5fd', '#ffffff', false);
    }
    await sleep(this.t(210));
  }

  async playGuardIntercept(ev) {
    this.triggerPoseAnim(ev.guardianId, 'anim-guard', 480);
    const p1 = this.center(ev.guardianPos);
    const p2 = this.center(ev.protectedPos);
    const link = createSvgEl('line', {
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      stroke: '#38bdf8',
      'stroke-width': 4.5,
      class: 'vfx-fade',
    });
    this.vfxSvg.appendChild(link);
    this.playShockwaveRing(ev.guardianPos, '#38bdf8', 0.65);
    this.playHitSpark(ev.guardianPos, '#7dd3fc', '#38bdf8', 6);
    this.spawnFloatText(ev.guardianPos, '🛡️ 援护挡伤!', 'guard');
    await sleep(this.t(320));
    link.remove();
  }

  playCardAttachPulse(pos, color = '#c084fc') {
    this.playShockwaveRing(pos, color, 0.62);
    this.playHitSpark(pos, color, color, 7);
  }

  playCommanderSkillFx(ev) {
    if (!ev) return;
    if (ev.type === 'COMMANDER_SKILL' && ev.pos) {
      const col = ev.skillId === 'blood_pact' ? '#ef4444' : '#fbbf24';
      this.playShockwaveRing(ev.pos, col, 0.72);
      this.playHitSpark(ev.pos, '#fef08a', col, 9);
      this.spawnFloatText(ev.pos, ev.floatText || ev.skillName, ev.skillId === 'blood_pact' ? 'boss' : 'synergy');
    }
    if (this.energyOrb) {
      this.energyOrb.classList.remove('pulse');
      void this.energyOrb.offsetWidth;
      this.energyOrb.classList.add('pulse');
      setTimeout(() => this.energyOrb.classList.remove('pulse'), 280);
    }
  }

  async playTurnEvents(events) {
    if (!events || events.length === 0) return;
    this.intentOverlay.classList.add('hidden-during-anim');

    try {
      for (const ev of events) {
        if (ev.type === 'CARD_PLAY') {
          const isEnemy = ev.team === 'enemy';
          let col = isEnemy ? '#fb7185' : '#c084fc';
          if (ev.cardId === 'war_cry' || ev.cardId === 'tactical_order' || ev.cardId === 'war_anthem') col = '#fbbf24';
          else if (ev.cardId === 'iron_fortress' || ev.cardId === 'sanctuary_ward') col = '#38bdf8';
          else if (ev.cardId === 'sanctum_blessing' || ev.cardId === 'wind_stride' || ev.cardId === 'soul_harvest') col = '#34d399';
          else if (ev.cardId === 'blood_rage') col = '#ef4444';
          else if (ev.cardId === 'frost_nova') col = '#7dd3fc';
          else if (ev.cardId === 'mana_siphon') col = '#a855f7';

          if (Array.isArray(ev.teamPositions) && ev.teamPositions.length > 0) {
            for (const tPos of ev.teamPositions) {
              this.playCardAttachPulse(tPos, col);
            }
          } else {
            this.playCardAttachPulse(ev.pos, col);
          }
          this.spawnFloatText(
            ev.pos,
            `${isEnemy ? '敌方出牌' : '卡牌'}「${ev.cardName}」`,
            isEnemy ? 'enemy-card' : 'skill'
          );
          await sleep(this.t(310));
        } else if (ev.type === 'MOVE') {
          await this.playMove(ev);
        } else if (ev.type === 'JUMP_LAUNCH') {
          const slot = this.getSlot(ev.unitId);
          if (slot) slot.classList.add('airborne');
          this.playShockwaveRing(ev.from, '#fb923c', 0.65);
          this.spawnFloatText(ev.from, '🐉 苍穹跃起!', 'skill');
          await sleep(this.t(360));
        } else if (ev.type === 'SKY_LANDING') {
          const slot = this.getSlot(ev.unitId);
          if (slot) {
            slot.classList.remove('airborne');
            this.setSlotPos(slot, ev.to);
          }
          this.playShockwaveRing(ev.targetPos || ev.to, '#f97316', 0.78);
          this.playHitSpark(ev.targetPos || ev.to, '#fde047', '#f97316', 12);
          this.boardFrame.classList.remove('board-shake');
          void this.boardFrame.offsetWidth;
          this.boardFrame.classList.add('board-shake');
          this.spawnFloatText(ev.to, '☄️ 苍穹坠击!', 'backstab');
          await sleep(this.t(340));
        } else if (ev.type === 'ACTION_CAST') {
          await this.playCastVfx(ev);
        } else if (ev.type === 'GUARD_INTERCEPT') {
          await this.playGuardIntercept(ev);
        } else if (ev.type === 'REACTION_TRIGGER') {
          if (ev.reactionId === 'arrow_guard' || ev.reactionId === 'mana_shield') {
            this.triggerPoseAnim(ev.unitId, 'anim-guard', 440);
          } else if (ev.reactionId === 'counter_strike' || ev.reactionId === 'strike_back') {
            this.triggerPoseAnim(ev.unitId, 'anim-slash', 420);
          } else if (ev.reactionId === 'spell_counter') {
            this.triggerPoseAnim(ev.unitId, 'anim-cast', 440);
          }
          this.playShockwaveRing(ev.pos, '#38bdf8', 0.58);
          this.playHitSpark(ev.pos, '#e0f2fe', '#38bdf8', 6);
          if (ev.targetPos) {
            this.playSlashArc(ev.targetPos, '#fbbf24', '#ffffff', false);
          }
          this.spawnFloatText(ev.pos, ev.text, 'guard');
          await sleep(this.t(240));
        } else if (ev.type === 'DAMAGE') {
          this.triggerHitFeedback(ev);
          const lbl = ev.label ? ` ${ev.label}` : '';
          this.spawnFloatText(
            { x: ev.x, y: ev.y },
            `-${ev.amount}${lbl}`,
            ev.isBackstab ? 'backstab' : 'dmg'
          );
          await sleep(this.t(155));
        } else if (ev.type === 'HEAL') {
          this.triggerHitFeedback(ev);
          this.spawnFloatText({ x: ev.x, y: ev.y }, `+${ev.amount}`, 'heal');
          await sleep(this.t(155));
        } else if (ev.type === 'KNOCKBACK') {
          const slot = this.getSlot(ev.unitId);
          this.setSlotPos(slot, ev.to);
          await sleep(this.t(210));
        } else if (ev.type === 'WALL_COLLISION') {
          this.triggerHitFeedback(ev);
          this.playShockwaveRing({ x: ev.x, y: ev.y }, '#ef4444', 0.65);
          this.playHitSpark({ x: ev.x, y: ev.y }, '#fbbf24', '#94a3b8', 9);
          this.boardFrame.classList.remove('board-shake');
          void this.boardFrame.offsetWidth;
          this.boardFrame.classList.add('board-shake');
          this.spawnFloatText({ x: ev.x, y: ev.y }, `-${ev.amount} 💥撞墙!`, 'backstab');
          await sleep(this.t(280));
        } else if (ev.type === 'ARCANE_MISSILE') {
          const mCol = ev.cardId === 'soul_harvest' ? '#34d399' : '#c084fc';
          const mLbl = ev.cardId === 'soul_harvest' ? '💀收割' : '✨飞弹';
          await this.playProjectile(ev.from, ev.to, mCol, 7);
          this.playShockwaveRing(ev.to, mCol, 0.52);
          this.playHitSpark(ev.to, '#f0abfc', mCol, 7);
          this.triggerHitFeedback({ unitId: ev.targetId, hpAfter: ev.hpAfter, maxHp: ev.maxHp });
          this.spawnFloatText(ev.to, `-${ev.amount} ${mLbl}`, 'dmg');
          await sleep(this.t(190));
        } else if (ev.type === 'FROST_NOVA_FX') {
          for (const cell of ev.tiles || [ev.anchor]) {
            this.playShockwaveRing(cell, '#38bdf8', 0.58);
            this.playHitSpark(cell, '#e0f2fe', '#0284c7', 7);
          }
          this.spawnFloatText(ev.anchor, '❄️ 极寒新星 -40CT', 'guard');
          await sleep(this.t(220));
        } else if (ev.type === 'GOBLIN_BOOM') {
          this.playShockwaveRing(ev.pos, '#f97316', 0.92);
          this.playHitSpark(ev.pos, '#fef08a', '#ef4444', 12);
          this.boardFrame.classList.remove('board-shake');
          void this.boardFrame.offsetWidth;
          this.boardFrame.classList.add('board-shake');
          this.spawnFloatText(ev.pos, '💣 自爆轰炸!', 'boss');
          await sleep(this.t(240));
        } else if (ev.type === 'SHIELD_GAIN') {
          this.playShockwaveRing({ x: ev.x, y: ev.y }, '#38bdf8', 0.45);
          this.spawnFloatText({ x: ev.x, y: ev.y }, `+${ev.amount} 护盾`, 'guard');
          await sleep(this.t(120));
        } else if (ev.type === 'CT_BOOST') {
          this.spawnFloatText({ x: ev.x, y: ev.y }, `+${ev.amount} CT`, 'skill');
        } else if (ev.type === 'STATUS_NOTE') {
          this.spawnFloatText({ x: ev.x, y: ev.y }, ev.text, 'guard');
        } else if (ev.type === 'ENERGY_GAIN' && ev.team === 'player' && this.energyOrb) {
          this.energyOrb.classList.remove('pulse');
          void this.energyOrb.offsetWidth;
          this.energyOrb.classList.add('pulse');
          setTimeout(() => this.energyOrb.classList.remove('pulse'), 280);
        } else if (ev.type === 'DEATH') {
          const slot = this.getSlot(ev.unitId);
          if (slot) slot.classList.add('dying');
          await sleep(this.t(300));
        }
      }
    } finally {
      this.intentOverlay.classList.remove('hidden-during-anim');
    }
  }
}
