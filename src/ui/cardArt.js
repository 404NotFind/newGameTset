import { CARD_TIMING } from '../data/cards.js';

const TYPE_CREST_MAP = {
  [CARD_TIMING.ON_ACTION]: { label: '行动', icon: '⚔️' },
  [CARD_TIMING.MODIFIER]: { label: '能力', icon: '✨' },
  [CARD_TIMING.REACTIVE_GUARD]: { label: '警戒', icon: '🛡️' },
  [CARD_TIMING.INSTANT]: { label: '技艺', icon: '⚡' },
};

const SOURCE_ICON_MAP = {
  RACE: { badge: '🧬 血脉', cls: 'race' },
  JOB: { badge: '⚔️ 职阶', cls: 'job' },
  EQUIPMENT: { badge: '🛡️ 器物', cls: 'equipment' },
  SYNERGY: { badge: '✨ 共鸣', cls: 'synergy' },
};

export function getCardTheme(cardDef) {
  if (!cardDef) return 'skill';
  if (cardDef.timingType === CARD_TIMING.MODIFIER) return 'power';
  if (cardDef.timingType === CARD_TIMING.ON_ACTION) return 'attack';
  if (
    cardDef.timingType === CARD_TIMING.REACTIVE_GUARD ||
    cardDef.tags?.includes('shield') ||
    cardDef.tags?.includes('heal')
  ) {
    return 'guard';
  }
  return 'skill';
}

function conciseCardDesc(cardDef) {
  const raw = cardDef.description || '';
  const idx = raw.indexOf('：');
  return idx !== -1 ? raw.slice(idx + 1) : raw;
}

export function getCardArtSvg(cardId) {
  let sky1 = '#1e1633';
  let sky2 = '#0d0916';
  let motif = '';

  switch (cardId) {
    case 'arcane_missile':
      sky1 = '#2a1647';
      sky2 = '#110820';
      motif = `
        <circle cx="60" cy="36" r="24" fill="#a855f7" opacity="0.22"/>
        <path d="M16 54 Q46 38 96 18" stroke="#c084fc" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.65"/>
        <path d="M22 20 Q56 34 94 46" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.65"/>
        <polygon points="100,15 80,20 88,29" fill="#f3e8ff" stroke="#0d0914" stroke-width="2.2"/>
        <polygon points="98,48 79,41 84,52" fill="#bae6fd" stroke="#0d0914" stroke-width="2.2"/>
        <polygon points="64,34 50,28 53,42" fill="#fde047" stroke="#0d0914" stroke-width="2"/>
      `;
      break;
    case 'chain_lightning':
      sky1 = '#13284a';
      sky2 = '#090f1f';
      motif = `
        <polygon points="0,72 45,30 120,0 120,72" fill="#38bdf8" opacity="0.1"/>
        <polyline points="14,56 40,34 52,44 82,16 90,26 110,12" fill="none" stroke="#38bdf8" stroke-width="9" stroke-linejoin="round" opacity="0.5"/>
        <polyline points="14,56 40,34 52,44 82,16 90,26 110,12" fill="none" stroke="#f0f9ff" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="52" cy="44" r="5" fill="#fde047" stroke="#0d0914" stroke-width="2"/>
        <circle cx="82" cy="16" r="6" fill="#fef08a" stroke="#0d0914" stroke-width="2"/>
      `;
      break;
    case 'mana_focus':
      sky1 = '#2d1452';
      sky2 = '#120724';
      motif = `
        <circle cx="60" cy="36" r="24" fill="none" stroke="#e879f9" stroke-width="2.2" stroke-dasharray="6 4"/>
        <circle cx="60" cy="36" r="15" fill="#a855f7" opacity="0.35" stroke="#f5d0fe" stroke-width="1.6"/>
        <path d="M60 10 L65 31 L86 36 L65 41 L60 62 L55 41 L34 36 L55 31 Z" fill="#fef08a" stroke="#0d0914" stroke-width="2.4" stroke-linejoin="round"/>
      `;
      break;
    case 'dragon_dive':
      sky1 = '#4a1815';
      sky2 = '#160708';
      motif = `
        <polygon points="10,66 60,44 110,66" fill="#7c2d12" stroke="#0d0914" stroke-width="2.2"/>
        <ellipse cx="60" cy="56" rx="34" ry="8" fill="#fb923c" opacity="0.45"/>
        <path d="M66 6 L54 56" stroke="#f97316" stroke-width="8" stroke-linecap="round" opacity="0.5"/>
        <line x1="76" y1="8" x2="54" y2="54" stroke="#d97706" stroke-width="5" stroke-linecap="round"/>
        <polygon points="50,62 63,46 50,43" fill="#f8fafc" stroke="#0d0914" stroke-width="2.4"/>
        <path d="M36 52 L24 44 M84 52 L96 44" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
      `;
      break;
    case 'dragon_breath':
      sky1 = '#4c140e';
      sky2 = '#140606';
      motif = `
        <path d="M18 38 Q48 18 108 16 Q88 38 110 56 Q52 54 18 38 Z" fill="#ea580c" stroke="#0d0914" stroke-width="2.4"/>
        <path d="M24 38 Q56 26 94 26 Q78 38 92 48 Q56 46 24 38 Z" fill="#fbbf24"/>
        <path d="M12 22 L28 32 L14 48 Z" fill="#991b1b" stroke="#0d0914" stroke-width="2.4"/>
        <circle cx="20" cy="30" r="2.2" fill="#fef08a"/>
      `;
      break;
    case 'shield_guard':
      sky1 = '#123142';
      sky2 = '#09141d';
      motif = `
        <circle cx="60" cy="36" r="26" fill="#38bdf8" opacity="0.16"/>
        <path d="M38 14 L82 14 L78 46 L60 62 L42 46 Z" fill="#1d4ed8" stroke="#0d0914" stroke-width="3"/>
        <path d="M43 19 L77 19 L74 44 L60 56 L46 44 Z" fill="#2563eb" stroke="#fbbf24" stroke-width="2.2"/>
        <path d="M60 22 L60 51 M49 34 L71 34" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
      `;
      break;
    case 'sanctuary_ward':
      sky1 = '#0f362d';
      sky2 = '#071412';
      motif = `
        <polygon points="60,8 90,58 30,58" fill="#10b981" opacity="0.22"/>
        <path d="M36 58 Q60 4 84 58 Z" fill="rgba(52,211,153,0.34)" stroke="#6ee7b7" stroke-width="2.6"/>
        <path d="M60 20 L65 32 L78 34 L67 41 L70 53 L60 46 L50 53 L53 41 L42 34 L55 32 Z" fill="#fef08a" stroke="#0d0914" stroke-width="2.2"/>
      `;
      break;
    case 'iron_fortress':
      sky1 = '#1e2c3a';
      sky2 = '#0a1017';
      motif = `
        <path d="M24 62 L24 24 L36 24 L36 32 L46 32 L46 20 L58 20 L58 32 L68 32 L68 20 L80 20 L80 32 L90 32 L90 24 L98 24 L98 62 Z" fill="#475569" stroke="#0d0914" stroke-width="2.6"/>
        <path d="M48 62 L48 44 Q60 35 72 44 L72 62 Z" fill="#1e293b" stroke="#fbbf24" stroke-width="2.2"/>
        <circle cx="60" cy="30" r="5" fill="#38bdf8" stroke="#0d0914" stroke-width="2"/>
      `;
      break;
    case 'quick_pivot':
    case 'wind_stride':
      sky1 = '#12333b';
      sky2 = '#08151a';
      motif = `
        <path d="M16 46 Q48 22 98 24" stroke="#34d399" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M24 56 Q62 34 104 42" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M44 50 L62 22 L76 28 L66 54 Z" fill="#0f766e" stroke="#0d0914" stroke-width="2.4"/>
        <path d="M64 20 Q84 12 96 18 Q84 28 72 28 Z" fill="#fef08a" stroke="#0d0914" stroke-width="2"/>
      `;
      break;
    case 'chrono_boost':
      sky1 = '#2d1c4a';
      sky2 = '#120a21';
      motif = `
        <circle cx="60" cy="38" r="24" fill="#d97706" stroke="#0d0914" stroke-width="2.8"/>
        <circle cx="60" cy="38" r="19" fill="#fef3c7" stroke="#78350f" stroke-width="2"/>
        <rect x="55" y="9" width="10" height="7" rx="2" fill="#fbbf24" stroke="#0d0914" stroke-width="2"/>
        <line x1="60" y1="38" x2="60" y2="23" stroke="#0d0914" stroke-width="3" stroke-linecap="round"/>
        <line x1="60" y1="38" x2="72" y2="42" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M18 28 Q28 14 40 20 M102 28 Q92 14 80 20" stroke="#c084fc" stroke-width="3" fill="none" stroke-linecap="round"/>
      `;
      break;
    case 'elemental_surge':
      sky1 = '#1f2352';
      sky2 = '#0d0d24';
      motif = `
        <polygon points="60,8 78,36 60,64 42,36" fill="#38bdf8" stroke="#0d0914" stroke-width="2.6"/>
        <polygon points="60,16 70,36 60,56 50,36" fill="#e0f2fe"/>
        <path d="M22 36 Q42 16 60 36 Q78 56 98 36" stroke="#f97316" stroke-width="3.5" fill="none"/>
        <path d="M22 36 Q42 56 60 36 Q78 16 98 36" stroke="#c084fc" stroke-width="3.5" fill="none"/>
      `;
      break;
    case 'tactical_order':
      sky1 = '#382515';
      sky2 = '#140c08';
      motif = `
        <line x1="36" y1="64" x2="36" y2="10" stroke="#92400e" stroke-width="4" stroke-linecap="round"/>
        <path d="M38 14 L92 22 L78 36 L92 48 L38 44 Z" fill="#dc2626" stroke="#0d0914" stroke-width="2.4"/>
        <polygon points="60,22 64,31 73,31 66,36 68,44 60,39 52,44 54,36 47,31 56,31" fill="#fde047" stroke="#0d0914" stroke-width="1.6"/>
      `;
      break;
    case 'mana_siphon':
      sky1 = '#25154a';
      sky2 = '#0f0821';
      motif = `
        <circle cx="60" cy="36" r="22" fill="#7c3aed" opacity="0.28"/>
        <polygon points="60,12 74,36 60,60 46,36" fill="#a855f7" stroke="#0d0914" stroke-width="2.6"/>
        <path d="M22 22 Q44 36 52 36 M98 50 Q76 36 68 36 M24 52 Q44 40 52 38" stroke="#38bdf8" stroke-width="3" fill="none" stroke-linecap="round"/>
        <circle cx="60" cy="36" r="5" fill="#fef08a"/>
      `;
      break;
    case 'shadow_ambush':
      sky1 = '#281226';
      sky2 = '#0c060e';
      motif = `
        <circle cx="64" cy="24" r="14" fill="#fb7185" opacity="0.28"/>
        <path d="M24 58 L72 14 L80 22 L34 62 Z" fill="#e2e8f0" stroke="#0d0914" stroke-width="2.5"/>
        <path d="M40 16 L88 58 L80 64 L32 22 Z" fill="#cbd5e1" stroke="#0d0914" stroke-width="2.5"/>
        <path d="M26 24 L54 10" stroke="#f43f5e" stroke-width="3" stroke-linecap="round"/>
      `;
      break;
    case 'war_cry':
      sky1 = '#472112';
      sky2 = '#160906';
      motif = `
        <path d="M26 44 Q48 44 82 14 L92 38 Q56 48 28 54 Z" fill="#d97706" stroke="#0d0914" stroke-width="2.6"/>
        <ellipse cx="87" cy="26" rx="7" ry="13" transform="rotate(-18 87 26)" fill="#78350f" stroke="#fde047" stroke-width="2"/>
        <path d="M96 18 Q106 24 98 34 M102 12 Q115 24 105 40" stroke="#fde047" stroke-width="3" fill="none" stroke-linecap="round"/>
      `;
      break;
    case 'blood_rage':
      sky1 = '#58111a';
      sky2 = '#180507';
      motif = `
        <circle cx="60" cy="36" r="24" fill="#ef4444" opacity="0.24"/>
        <line x1="26" y1="60" x2="88" y2="12" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
        <path d="M62 12 C88 8 98 30 82 44 C76 32 70 24 62 12 Z" fill="#dc2626" stroke="#0d0914" stroke-width="2.5"/>
        <path d="M40 16 Q60 30 84 56" stroke="#fca5a5" stroke-width="3" fill="none" stroke-dasharray="6 4"/>
      `;
      break;
    case 'soul_harvest':
      sky1 = '#163029';
      sky2 = '#06110e';
      motif = `
        <circle cx="66" cy="36" r="22" fill="#10b981" opacity="0.2"/>
        <line x1="34" y1="62" x2="80" y2="14" stroke="#64748b" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M78 12 Q42 10 34 32 Q62 24 84 22 Z" fill="#a7f3d0" stroke="#0d0914" stroke-width="2.4"/>
        <circle cx="88" cy="48" r="7" fill="#34d399" stroke="#0d0914" stroke-width="2"/>
      `;
      break;
    case 'war_anthem':
      sky1 = '#3b1840';
      sky2 = '#120717';
      motif = `
        <path d="M36 58 C34 26 52 10 74 12 L84 54 Z" fill="none" stroke="#fbbf24" stroke-width="3"/>
        <line x1="48" y1="18" x2="48" y2="56" stroke="#fde68a" stroke-width="1.6"/>
        <line x1="58" y1="15" x2="58" y2="56" stroke="#fde68a" stroke-width="1.6"/>
        <line x1="68" y1="14" x2="68" y2="56" stroke="#fde68a" stroke-width="1.6"/>
        <path d="M20 26 Q28 18 22 10 M96 22 Q106 30 98 42" stroke="#f472b6" stroke-width="3" fill="none" stroke-linecap="round"/>
      `;
      break;
    case 'frost_nova':
      sky1 = '#102c4a';
      sky2 = '#051120';
      motif = `
        <circle cx="60" cy="36" r="25" fill="#38bdf8" opacity="0.22"/>
        <path d="M60 8 L60 64 M32 36 L88 36 M40 16 L80 56 M80 16 L40 56" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>
        <polygon points="60,22 72,36 60,50 48,36" fill="#e0f2fe" stroke="#0d0914" stroke-width="2.2"/>
      `;
      break;
    case 'sanctum_blessing':
    default:
      sky1 = '#16382b';
      sky2 = '#071410';
      motif = `
        <circle cx="60" cy="32" r="20" fill="#fde047" opacity="0.22"/>
        <path d="M40 18 L80 18 L70 40 L50 40 Z" fill="#f59e0b" stroke="#0d0914" stroke-width="2.4"/>
        <rect x="57" y="40" width="6" height="14" fill="#d97706" stroke="#0d0914" stroke-width="2"/>
        <ellipse cx="60" cy="56" rx="14" ry="4" fill="#fbbf24" stroke="#0d0914" stroke-width="2"/>
        <path d="M60 6 L63 14 L71 16 L63 18 L60 26 L57 18 L49 16 L57 14 Z" fill="#a7f3d0" stroke="#0d0914" stroke-width="1.6"/>
      `;
      break;
  }

  return `<svg class="sts-art-svg" viewBox="0 0 120 72" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="cbg_${cardId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${sky1}"/>
        <stop offset="100%" stop-color="${sky2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="72" fill="url(#cbg_${cardId})"/>
    ${motif}
    <rect x="1" y="1" width="118" height="70" fill="none" stroke="#0d0914" stroke-width="2.5"/>
  </svg>`;
}

export function renderCardInnerHtml(cardDef, opts = {}) {
  const crest = TYPE_CREST_MAP[cardDef.timingType] || { label: '技艺', icon: '⚡' };
  const srcMeta = opts.sourceCategory ? SOURCE_ICON_MAP[opts.sourceCategory] : null;
  const countSeal = opts.countBadge
    ? `<span class="sts-count-seal">${opts.countBadge}</span>`
    : '';
  const probRibbon =
    typeof opts.probPct === 'number'
      ? `<span class="sts-prob-ribbon">${opts.probPct}%</span>`
      : '';
  const disabledStamp = opts.excludedStamp
    ? `<div class="sts-excluded-stamp">已从卡池剔除</div>`
    : '';
  const lockBar = opts.lockReason
    ? `<div class="sts-lock-bar">🔒 ${opts.lockReason}</div>`
    : '';

  return `
    <div class="sts-cost-orb">${cardDef.cost || 1}</div>
    ${countSeal}
    <div class="sts-card-banner">
      <span class="sts-card-title">${cardDef.name}</span>
    </div>
    <div class="sts-art-frame">
      ${getCardArtSvg(cardDef.id)}
      ${probRibbon}
    </div>
    <div class="sts-type-ribbon">
      <span>${crest.icon} ${crest.label}</span>
      ${srcMeta ? `<span class="sts-src-chip ${srcMeta.cls}">${srcMeta.badge}</span>` : ''}
    </div>
    <div class="sts-desc-plate">
      <div class="sts-desc-bind">载体：${cardDef.bindingLabel}</div>
      <div class="sts-desc-text">${conciseCardDesc(cardDef)}</div>
      ${lockBar}
    </div>
    ${disabledStamp}
  `;
}
