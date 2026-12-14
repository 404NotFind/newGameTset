import {
  FACING,
  FACING_ORDER,
  FACING_VEC,
  HIT_DIRECTION,
  TERRAIN,
  TERRAIN_INFO,
} from '../data/constants.js';

export function keyOf(x, y) {
  return `${x},${y}`;
}

export function inBounds(state, x, y) {
  return x >= 0 && x < state.cols && y >= 0 && y < state.rows;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function getTerrain(state, x, y) {
  return state.terrain[keyOf(x, y)] || TERRAIN.PLAIN;
}

export function getUnitAt(state, x, y, ignoreUnitId = null) {
  return state.units.find(
    (u) => u.alive && !u.airborne && u.id !== ignoreUnitId && u.x === x && u.y === y
  ) || null;
}

export function isZocProvider(unit) {
  return Boolean(
    unit &&
      unit.alive &&
      !unit.airborne &&
      (unit.jobId === 'paladin' ||
        unit.jobId === 'fighter' ||
        unit.jobId === 'templar' ||
        unit.jobId === 'royal_commander' ||
        unit.jobId === 'dragon_sovereign' ||
        unit.jobId === 'bone_behemoth' ||
        unit.jobId === 'obsidian_gargoyle' ||
        unit.jobId === 'clockwork_sentinel' ||
        unit.jobId === 'crimson_wyrm')
  );
}

export function hasPassThroughEnemies(unit) {
  return Boolean(unit && (unit.jobId === 'ninja' || unit.passiveSkillId === 'ethereal_body'));
}

export function isInEnemyZoc(state, x, y, team) {
  for (const dir of FACING_ORDER) {
    const nx = x + FACING_VEC[dir].dx;
    const ny = y + FACING_VEC[dir].dy;
    const u = getUnitAt(state, nx, ny);
    if (u && u.team !== team && isZocProvider(u)) {
      return true;
    }
  }
  return false;
}

export function getUnitZocTiles(state, unit) {
  if (!isZocProvider(unit)) return [];
  const out = [];
  for (const dir of FACING_ORDER) {
    const tx = unit.x + FACING_VEC[dir].dx;
    const ty = unit.y + FACING_VEC[dir].dy;
    if (!inBounds(state, tx, ty)) continue;
    if (!TERRAIN_INFO[getTerrain(state, tx, ty)].passable) continue;
    out.push({ x: tx, y: ty });
  }
  return out;
}

export function isTileWalkable(state, x, y, ignoreUnitId = null) {
  if (!inBounds(state, x, y)) return false;
  const terrain = getTerrain(state, x, y);
  if (!TERRAIN_INFO[terrain].passable) return false;
  if (getUnitAt(state, x, y, ignoreUnitId)) return false;
  return true;
}

/**
 * 4 方向受击面判定：
 * 向量 d = attackerPos - targetPos，f = targetFacing 单位向量。
 * 点积 > |垂直分量| -> FRONT；点积 < -|垂直分量| -> BACK；其余（含 45° 对角）-> SIDE。
 */
export function getHitDirection(attackerPos, targetPos, targetFacing) {
  const dx = attackerPos.x - targetPos.x;
  const dy = attackerPos.y - targetPos.y;
  if (dx === 0 && dy === 0) return HIT_DIRECTION.FRONT;

  const f = FACING_VEC[targetFacing] || FACING_VEC.E;
  const dot = dx * f.dx + dy * f.dy;
  const perp = Math.abs(dx * f.dy - dy * f.dx);

  if (dot > perp) return HIT_DIRECTION.FRONT;
  if (-dot > perp) return HIT_DIRECTION.BACK;
  return HIT_DIRECTION.SIDE;
}

export function getFacingToward(fromPos, toPos, fallback = FACING.E) {
  const dx = toPos.x - fromPos.x;
  const dy = toPos.y - fromPos.y;
  if (dx === 0 && dy === 0) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? FACING.E : FACING.W;
  }
  return dy >= 0 ? FACING.S : FACING.N;
}

export function getBackTile(targetUnit) {
  const f = FACING_VEC[targetUnit.facing] || FACING_VEC.E;
  return { x: targetUnit.x - f.dx, y: targetUnit.y - f.dy };
}

/**
 * Dijkstra 计算带地形移动消耗的所有可停靠格（含自身当前格，cost=0）。
 * - 友军格允许借道穿过，但不能停在同一格上；
 * - 敌军格默认阻挡通过，忍者【影步穿人】可穿过敌军及 ZOC；
 * - 圣骑/斗士在自身正交 4 格生成 ZOC 控制区，非影步单位踏入即停步（不可借道绕过）。
 */
export function getReachableTiles(state, unit) {
  const maxMov = Math.max(0, unit.mov);
  const canPassEnemy = hasPassThroughEnemies(unit);
  const startKey = keyOf(unit.x, unit.y);
  const bestCost = new Map([[startKey, 0]]);
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
    const cur = queue.shift();
    const curKey = keyOf(cur.x, cur.y);
    if (cur.cost > bestCost.get(curKey)) continue;

    // 踏入敌方重装先锋 ZOC 后必须止步（允许从起始格脱身，或忍者影步无视 ZOC）
    if (!canPassEnemy && cur.cost > 0 && isInEnemyZoc(state, cur.x, cur.y, unit.team)) {
      continue;
    }

    for (const dir of FACING_ORDER) {
      const vec = FACING_VEC[dir];
      const nx = cur.x + vec.dx;
      const ny = cur.y + vec.dy;
      if (!inBounds(state, nx, ny)) continue;
      const terrain = getTerrain(state, nx, ny);
      const tInfo = TERRAIN_INFO[terrain];
      if (!tInfo.passable) continue;

      const occ = getUnitAt(state, nx, ny, unit.id);
      if (occ && occ.team !== unit.team && !canPassEnemy) continue;

      const nextCost = cur.cost + tInfo.moveCost;
      if (nextCost > maxMov) continue;
      const nKey = keyOf(nx, ny);
      if (!bestCost.has(nKey) || nextCost < bestCost.get(nKey)) {
        bestCost.set(nKey, nextCost);
        parent.set(nKey, { x: cur.x, y: cur.y });
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  const results = [];
  for (const [k, cost] of bestCost.entries()) {
    const [x, y] = k.split(',').map(Number);
    // 借道穿过的单位格不可作为最终停靠格
    if (k !== startKey && getUnitAt(state, x, y, unit.id)) continue;
    const path = [];
    let trace = { x, y };
    while (trace) {
      path.unshift({ x: trace.x, y: trace.y });
      const p = parent.get(keyOf(trace.x, trace.y));
      trace = p || null;
    }
    results.push({ x, y, cost, path });
  }
  results.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
  return results;
}

/**
 * 无法在当前回合攻击时，向最近目标找最短路径移动（支持友军借道、ZOC 粘滞与忍者影步；
 * 若为远程单位则停在目标 desiredRange 射程内即可，不冲进近战贴脸）。
 */
export function findAdvanceMoveToward(state, unit, targetPos, desiredRange = 1) {
  const canPassEnemy = hasPassThroughEnemies(unit);
  const startKey = keyOf(unit.x, unit.y);
  const bestCost = new Map([[startKey, 0]]);
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost || a.y - b.y || a.x - b.x);
    const cur = queue.shift();
    const curKey = keyOf(cur.x, cur.y);
    if (cur.cost > bestCost.get(curKey)) continue;

    if (!canPassEnemy && cur.cost > 0 && isInEnemyZoc(state, cur.x, cur.y, unit.team)) {
      continue;
    }

    for (const dir of FACING_ORDER) {
      const vec = FACING_VEC[dir];
      const nx = cur.x + vec.dx;
      const ny = cur.y + vec.dy;
      if (!inBounds(state, nx, ny)) continue;
      const terrain = getTerrain(state, nx, ny);
      const tInfo = TERRAIN_INFO[terrain];
      if (!tInfo.passable) continue;
      const occ = getUnitAt(state, nx, ny, unit.id);
      if (occ && occ.team !== unit.team && !canPassEnemy) continue;

      const nextCost = cur.cost + tInfo.moveCost;
      const nKey = keyOf(nx, ny);
      if (!bestCost.has(nKey) || nextCost < bestCost.get(nKey)) {
        bestCost.set(nKey, nextCost);
        parent.set(nKey, { x: cur.x, y: cur.y });
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }

  // 找已到达的离目标最近的可停靠空位
  let bestEndKey = null;
  let bestDist = Infinity;
  let bestMoveCost = Infinity;
  for (const [k, cost] of bestCost.entries()) {
    if (k === startKey) continue;
    const [x, y] = k.split(',').map(Number);
    if (getUnitAt(state, x, y, unit.id)) continue;
    const dist = manhattan({ x, y }, targetPos);
    if (dist < bestDist || (dist === bestDist && cost < bestMoveCost)) {
      bestDist = dist;
      bestMoveCost = cost;
      bestEndKey = k;
    }
  }

  if (!bestEndKey) return null;
  const [ex, ey] = bestEndKey.split(',').map(Number);
  const fullPath = [];
  let trace = { x: ex, y: ey };
  while (trace) {
    fullPath.unshift({ x: trace.x, y: trace.y });
    trace = parent.get(keyOf(trace.x, trace.y)) || null;
  }

  // 按 unit.mov 截取前缀；可穿过占格但只能停靠在无人空位，进入理想射程即停步
  let spent = 0;
  let lastValid = { x: unit.x, y: unit.y, path: [{ x: unit.x, y: unit.y }], cost: 0 };
  for (let i = 1; i < fullPath.length; i++) {
    const step = fullPath[i];
    const stepCost = TERRAIN_INFO[getTerrain(state, step.x, step.y)].moveCost;
    if (spent + stepCost > unit.mov) break;
    spent += stepCost;
    if (!getUnitAt(state, step.x, step.y, unit.id)) {
      lastValid = {
        x: step.x,
        y: step.y,
        cost: spent,
        path: fullPath.slice(0, i + 1),
      };
      if (desiredRange >= 2 && manhattan(step, targetPos) <= desiredRange) {
        break;
      }
    }
  }
  return lastValid.x === unit.x && lastValid.y === unit.y ? null : lastValid;
}

/**
 * 依据形状获取覆盖格坐标列表：
 * - SINGLE: [{x: anchor.x, y: anchor.y}]
 * - RECT_2X2: 以 anchor 为左上角（支持向棋盘内收，只要与目标相交）
 * - LINE_1X3: 从施法者向正交 dir 延伸 1..3 格（若不阻挡或受阻则按规则）
 * - PIERCING_LINE: 从施法者向正交 dir 延伸 1..range 格，遇 OBSTACLE 停止
 */
export function getShapeTiles(state, originPos, anchorPos, shape, range, dir = null) {
  if (shape === 'SINGLE') {
    return inBounds(state, anchorPos.x, anchorPos.y)
      ? [{ x: anchorPos.x, y: anchorPos.y }]
      : [];
  }

  if (shape === 'CROSS_5') {
    const offsets = [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
    const tiles = [];
    for (const o of offsets) {
      const tx = anchorPos.x + o.dx;
      const ty = anchorPos.y + o.dy;
      if (inBounds(state, tx, ty)) tiles.push({ x: tx, y: ty });
    }
    return tiles;
  }

  if (shape === 'RECT_2X2') {
    const tiles = [];
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const tx = anchorPos.x + dx;
        const ty = anchorPos.y + dy;
        if (inBounds(state, tx, ty)) tiles.push({ x: tx, y: ty });
      }
    }
    return tiles;
  }

  if (shape === 'LINE_1X3') {
    const d = dir || getFacingToward(originPos, anchorPos);
    const vec = FACING_VEC[d];
    const tiles = [];
    for (let step = 0; step < 3; step++) {
      const tx = anchorPos.x + vec.dx * step;
      const ty = anchorPos.y + vec.dy * step;
      if (!inBounds(state, tx, ty)) break;
      tiles.push({ x: tx, y: ty });
    }
    return tiles;
  }

  if (shape === 'PIERCING_LINE') {
    const d = dir || getFacingToward(originPos, anchorPos);
    const vec = FACING_VEC[d];
    const tiles = [];
    for (let step = 1; step <= range; step++) {
      const tx = originPos.x + vec.dx * step;
      const ty = originPos.y + vec.dy * step;
      if (!inBounds(state, tx, ty)) break;
      if (TERRAIN_INFO[getTerrain(state, tx, ty)].blocksLine) break;
      tiles.push({ x: tx, y: ty });
    }
    return tiles;
  }

  return [];
}
