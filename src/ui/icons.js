import { getCharacterPortraitSvg } from './portraits.js';

export function getJobIconSvg(jobId, sizeClass = 'unit-icon-svg', team = 'player', raceId = 'human') {
  return getCharacterPortraitSvg(jobId, team, sizeClass, raceId);
}

export function getTerrainIconSvg(terrainType) {
  if (terrainType === 'OBSTACLE') {
    return `<svg class="tile-terrain-svg obstacle-pillar" viewBox="0 0 40 40" fill="none">
      <ellipse cx="20" cy="34" rx="14" ry="4.5" fill="rgba(8,6,14,0.72)"/>
      <polygon points="7,33 10,11 20,5 30,11 33,33" fill="#3a334a" stroke="#0e0916" stroke-width="2.2" stroke-linejoin="round"/>
      <polygon points="10,11 20,5 30,11 20,17" fill="#63577a" stroke="#0e0916" stroke-width="1.6"/>
      <polygon points="20,17 30,11 33,33 20,33" fill="#251f33"/>
      <path d="M13 18 L17 24 L14 30 M26 17 L23 23" stroke="#0e0916" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (terrainType === 'MANA_CIRCLE') {
    return `<svg class="tile-terrain-svg mana-spin" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="16" fill="rgba(168,85,247,0.16)" stroke="#c89b3c" stroke-width="1.5" stroke-dasharray="4 3"/>
      <circle cx="20" cy="20" r="11.5" stroke="#a855f7" stroke-width="1.4" stroke-opacity="0.85"/>
      <polygon points="20,6 31,26 9,26" stroke="#fde047" stroke-width="1.4" fill="rgba(168,85,247,0.16)"/>
      <polygon points="20,34 31,14 9,14" stroke="#c084fc" stroke-width="1.2" fill="none"/>
      <circle cx="20" cy="20" r="3.4" fill="#fef08a" stroke="#0e0916" stroke-width="1.2"/>
    </svg>`;
  }
  if (terrainType === 'HAZARD') {
    return `<svg class="tile-terrain-svg" viewBox="0 0 40 40" fill="none">
      <ellipse cx="20" cy="22" rx="15" ry="11" fill="rgba(22,101,52,0.28)" stroke="#34d399" stroke-width="1.4" stroke-dasharray="3 3"/>
      <path d="M7 27 Q14 16 20 24 T33 17" stroke="#0e0916" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M7 27 Q14 16 20 24 T33 17" stroke="#34d399" stroke-width="2" stroke-linecap="round"/>
      <path d="M11 11 L13 17 M20 9 L21 15 M28 12 L26 18 M15 24 L17 30" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  return '';
}
