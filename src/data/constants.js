export const BOARD_COLS = 11;
export const BOARD_ROWS = 5;

export const FACING = {
  N: 'N',
  S: 'S',
  E: 'E',
  W: 'W',
};

export const FACING_ORDER = [FACING.N, FACING.E, FACING.S, FACING.W];

export const FACING_VEC = {
  N: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  E: { dx: 1, dy: 0 },
  W: { dx: -1, dy: 0 },
};

export const FACING_LABEL = {
  N: '北 ↑',
  S: '南 ↓',
  E: '东 →',
  W: '西 ←',
};

export const HIT_DIRECTION = {
  FRONT: 'FRONT',
  SIDE: 'SIDE',
  BACK: 'BACK',
};

export const HIT_MULTIPLIER = {
  FRONT: 1.0,
  SIDE: 1.15,
  BACK: 1.35,
};

export const CT_MAX = 100;
export const CT_COST = {
  MOVE_AND_ACT: 100,
  SINGLE: 80,
  WAIT: 60,
};

export const TERRAIN = {
  PLAIN: 'PLAIN',
  OBSTACLE: 'OBSTACLE',
  MANA_CIRCLE: 'MANA_CIRCLE',
  HAZARD: 'HAZARD',
};

export const TERRAIN_INFO = {
  PLAIN: {
    name: '平地',
    passable: true,
    moveCost: 1,
    blocksLine: false,
    description: '标准可行走地面（消耗 1 MOV）。',
  },
  OBSTACLE: {
    name: '石柱障碍',
    passable: false,
    moveCost: 999,
    blocksLine: true,
    description: '不可通行；阻挡直线弹道与击退（撞墙受额外碰撞伤害），不阻挡定点法术与龙骑跳跃。',
  },
  MANA_CIRCLE: {
    name: '魔力法阵',
    passable: true,
    moveCost: 1,
    blocksLine: false,
    description: '站立时魔法威力 +20%（法阵共鸣规则下 +40%），回合结束额外 +1 SP。',
  },
  HAZARD: {
    name: '荆棘泥沼',
    passable: true,
    moveCost: 2,
    blocksLine: false,
    description: '移动消耗加倍（2 MOV）；踏入或在此结束回合受到 5% MaxHP 真实伤害。',
  },
};

export const MAX_ATTACHED_CARDS = 3;
export const DEFAULT_MAX_HAND_SIZE = 5;
export const INITIAL_COMMANDER_ENERGY = 1;
export const MAX_COMMANDER_ENERGY = 6;
export const MAX_CARDS_PER_WINDOW = 1;

export const TEAM_PLAYER = 'player';
export const TEAM_ENEMY = 'enemy';
