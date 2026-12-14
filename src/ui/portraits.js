import { EQUIPMENT, getJob } from '../data/jobs.js';

/**
 * 经典 3/4 视角掌机战棋风格立绘（3-Tone Cel-Shaded Tactical RPG Sprites）
 * - 14 大玩家职业（2.2 头身英雄比例、3/4 前倾踏步站姿、鲜明职业大轮廓、深色粗轮廓描边）
 * - 5 大种族特征（龙角龙尾 / 精灵尖耳 / 矮人金扣编须 / 秘法星环 / 人类徽章）
 * - 独立纸娃娃图层：<g class="char-cape">、<g class="char-body">、<g class="char-offhand">、<g class="char-weapon">
 * - 17 把主手武器 + 4 种手持副手实时换装 + 5 种怪物与赤焰古龙 Boss
 */

const INK = '#160e1f';

function getPalette(team, raceId) {
  const isEnemy = team === 'enemy';
  const skin =
    raceId === 'dragonkin'
      ? isEnemy ? '#c2410c' : '#e07a32'
      : raceId === 'arcane_kin'
      ? '#e2dcf8'
      : '#f7cfb2';
  const skinSh =
    raceId === 'dragonkin'
      ? isEnemy ? '#7c2d12' : '#9a3412'
      : raceId === 'arcane_kin'
      ? '#b3a7db'
      : '#d49a76';
  const hair =
    raceId === 'elf'
      ? isEnemy ? '#cbd5e1' : '#fde68a'
      : raceId === 'dwarf'
      ? '#b45309'
      : raceId === 'arcane_kin'
      ? '#c4b5fd'
      : isEnemy ? '#291c2b' : '#523124';

  return {
    ink: INK,
    cape: isEnemy ? '#9f1239' : '#1d4ed8',
    capeDk: isEnemy ? '#52071b' : '#102766',
    capeHi: isEnemy ? '#fb7185' : '#60a5fa',
    armorHi: isEnemy ? '#cbd5e1' : '#f1f5f9',
    armor: isEnemy ? '#64748b' : '#94a3b8',
    armorDk: isEnemy ? '#334155' : '#475569',
    gold: isEnemy ? '#f43f5e' : '#f59e0b',
    goldHi: isEnemy ? '#fda4af' : '#fde047',
    goldDk: isEnemy ? '#9f1239' : '#92400e',
    eye: isEnemy ? '#fb7185' : '#38bdf8',
    skin,
    skinSh,
    hair,
    pants: '#272036',
    boot: '#1e1628',
    bootHi: '#453659',
    wood: '#78350f',
    woodHi: '#b45309',
    isEnemy,
  };
}

function renderPaperDollWeapon(weaponId, pal) {
  if (!weaponId) return '';
  switch (weaponId) {
    case 'iron_broadsword':
      return `
        <path d="M68 62 L85 20 L90 15 L89 24 L74 64 Z" fill="#e2e8f0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <line x1="72" y1="60" x2="87" y2="21" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="61" y="61" width="17" height="5" rx="2" transform="rotate(24 70 63)" fill="${pal.gold}" stroke="${INK}" stroke-width="2"/>
        <path d="M66 66 L62 75" stroke="${pal.wood}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="61" cy="76" r="3" fill="${pal.gold}" stroke="${INK}" stroke-width="1.8"/>
      `;
    case 'rune_saber':
      return `
        <path d="M68 62 Q80 38 91 14 Q92 28 74 64 Z" fill="#38bdf8" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M72 58 Q81 40 89 20" stroke="#e0f2fe" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M62 60 L78 67" stroke="#c084fc" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M62 60 L78 67" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="67" y1="65" x2="62" y2="75" stroke="${pal.wood}" stroke-width="4" stroke-linecap="round"/>
      `;
    case 'heavy_warhammer':
      return `
        <line x1="63" y1="77" x2="80" y2="24" stroke="${pal.wood}" stroke-width="5" stroke-linecap="round"/>
        <line x1="63" y1="77" x2="80" y2="24" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity="0.4"/>
        <rect x="66" y="14" width="24" height="17" rx="3" transform="rotate(18 78 22)" fill="#64748b" stroke="${INK}" stroke-width="2.6"/>
        <rect x="70" y="17" width="16" height="4" transform="rotate(18 78 19)" fill="${pal.armorHi}"/>
        <circle cx="78" cy="24" r="3.5" fill="${pal.gold}" stroke="${INK}" stroke-width="1.8"/>
      `;
    case 'berserk_greataxe':
      return `
        <line x1="60" y1="82" x2="80" y2="20" stroke="${pal.wood}" stroke-width="5" stroke-linecap="round"/>
        <path d="M75 14 C94 10 98 34 80 42 L73 30 Z" fill="#cbd5e1" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M84 15 C93 18 93 32 82 39" fill="none" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M73 18 C64 20 62 32 70 36 Z" fill="#94a3b8" stroke="${INK}" stroke-width="2"/>
      `;
    case 'dragon_lance':
      return `
        <line x1="56" y1="98" x2="84" y2="14" stroke="${pal.woodHi}" stroke-width="4.4" stroke-linecap="round"/>
        <polygon points="87,3 91,20 77,17" fill="#f8fafc" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <polygon points="84,15 92,22 76,20" fill="#ea580c" stroke="${INK}" stroke-width="1.8"/>
      `;
    case 'shadow_dagger':
      return `
        <path d="M68 62 L88 46 L82 62 Z" fill="#e2e8f0" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="65" y1="64" x2="72" y2="57" stroke="${pal.gold}" stroke-width="3.5" stroke-linecap="round"/>
      `;
    case 'iron_knuckles':
      return `
        <rect x="64" y="59" width="12" height="10" rx="3" fill="#94a3b8" stroke="${INK}" stroke-width="2.2"/>
        <polygon points="75,59 80,61 75,63" fill="#f8fafc" stroke="${INK}" stroke-width="1.3"/>
        <polygon points="75,65 80,67 75,69" fill="#f8fafc" stroke="${INK}" stroke-width="1.3"/>
      `;
    case 'hunters_bow':
    case 'wind_longbow': {
      const bowCol = weaponId === 'wind_longbow' ? '#10b981' : '#b45309';
      return `
        <path d="M68 18 C88 34 88 74 68 90" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M68 18 C88 34 88 74 68 90" fill="none" stroke="${bowCol}" stroke-width="3.6" stroke-linecap="round"/>
        <line x1="68" y1="20" x2="68" y2="88" stroke="#e2e8f0" stroke-width="1.4"/>
        <line x1="60" y1="54" x2="91" y2="54" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>
        <polygon points="94,54 87,50 87,58" fill="#f8fafc" stroke="${INK}" stroke-width="1.5"/>
      `;
    }
    case 'gunblade_cannon':
      return `
        <path d="M62 62 L66 72 L58 74 L57 60 Z" fill="${pal.wood}" stroke="${INK}" stroke-width="2"/>
        <rect x="62" y="51" width="28" height="11" rx="2.5" fill="#475569" stroke="${INK}" stroke-width="2.4"/>
        <rect x="82" y="49" width="10" height="14" rx="2" fill="#d97706" stroke="${INK}" stroke-width="2"/>
        <circle cx="91" cy="56" r="2.5" fill="#fb923c"/>
      `;
    case 'storm_arcane_staff':
    case 'star_staff':
    case 'thunder_staff':
    case 'sacred_rod':
    case 'frost_scepter':
    case 'soul_lantern': {
      const orbCol =
        weaponId === 'frost_scepter'
          ? '#38bdf8'
          : weaponId === 'soul_lantern'
          ? '#34d399'
          : weaponId === 'sacred_rod'
          ? '#fde047'
          : weaponId === 'thunder_staff'
          ? '#7dd3fc'
          : '#c084fc';
      const headSvg =
        weaponId === 'soul_lantern'
          ? `<rect x="74" y="21" width="14" height="17" rx="3" fill="#1e293b" stroke="${INK}" stroke-width="2.2"/>
             <circle cx="81" cy="30" r="4.5" fill="${orbCol}"/>
             <circle cx="81" cy="30" r="2" fill="#ffffff"/>`
          : weaponId === 'frost_scepter'
          ? `<polygon points="81,10 89,24 81,36 73,24" fill="${orbCol}" stroke="${INK}" stroke-width="2.2"/>
             <polygon points="81,15 85,24 81,31 77,24" fill="#e0f2fe"/>`
          : weaponId === 'sacred_rod'
          ? `<circle cx="81" cy="23" r="9" fill="${orbCol}" stroke="${INK}" stroke-width="2.2"/>
             <path d="M81 15 L81 31 M73 23 L89 23" stroke="${INK}" stroke-width="2.2"/>`
          : `<circle cx="81" cy="22" r="10" fill="${orbCol}" opacity="0.32"/>
             <circle cx="81" cy="22" r="7" fill="${orbCol}" stroke="${INK}" stroke-width="2.2"/>
             <circle cx="79" cy="20" r="2.2" fill="#ffffff"/>`;
      return `
        <line x1="70" y1="103" x2="81" y2="30" stroke="${pal.woodHi}" stroke-width="4.4" stroke-linecap="round"/>
        <line x1="70" y1="103" x2="81" y2="30" stroke="${INK}" stroke-width="1.3" stroke-linecap="round" opacity="0.45"/>
        ${headSvg}
      `;
    }
    case 'celestial_harp':
      return `
        <path d="M66 64 C65 36 82 28 90 36 L86 68 Z" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" stroke-width="3.6" stroke-linejoin="round"/>
        <line x1="71" y1="36" x2="71" y2="65" stroke="#fef08a" stroke-width="1.3"/>
        <line x1="76" y1="34" x2="76" y2="66" stroke="#fef08a" stroke-width="1.3"/>
        <line x1="81" y1="35" x2="81" y2="67" stroke="#fef08a" stroke-width="1.3"/>
      `;
    case 'worn_sword':
      return `
        <path d="M67 63 L81 30 L85 27 L84 34 L71 64 Z" fill="#94a3b8" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="62" y1="62" x2="75" y2="66" stroke="#78350f" stroke-width="4" stroke-linecap="round"/>
        <line x1="67" y1="65" x2="63" y2="74" stroke="${pal.wood}" stroke-width="3.6" stroke-linecap="round"/>
      `;
    case 'apprentice_wand':
      return `
        <line x1="70" y1="98" x2="80" y2="38" stroke="#78350f" stroke-width="3.8" stroke-linecap="round"/>
        <circle cx="80" cy="35" r="5" fill="#93c5fd" stroke="${INK}" stroke-width="2"/>
      `;
    case 'training_bow':
      return `
        <path d="M69 24 C84 38 84 70 69 84" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <path d="M69 24 C84 38 84 70 69 84" fill="none" stroke="#92400e" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="69" y1="26" x2="69" y2="82" stroke="#cbd5e1" stroke-width="1.2"/>
        <line x1="63" y1="54" x2="86" y2="54" stroke="#e2e8f0" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'rusty_dagger':
      return `
        <path d="M68 62 L83 50 L78 62 Z" fill="#94a3b8" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="65" y1="64" x2="70" y2="59" stroke="#78350f" stroke-width="3" stroke-linecap="round"/>
      `;
    case 'novice_spear':
      return `
        <line x1="59" y1="96" x2="82" y2="22" stroke="#78350f" stroke-width="3.8" stroke-linecap="round"/>
        <polygon points="84,13 87,25 77,23" fill="#94a3b8" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      `;
    case 'cloth_wraps':
      return `
        <rect x="65" y="60" width="10" height="8" rx="2.5" fill="#d6d3d1" stroke="${INK}" stroke-width="2"/>
        <line x1="66" y1="64" x2="74" y2="64" stroke="#a8a29e" stroke-width="1.5"/>
      `;
    default:
      return '';
  }
}

function renderPaperDollOffhand(offhandId, pal) {
  if (!offhandId) return '';
  if (offhandId === 'knight_shield') {
    return `
      <path d="M12 48 L36 48 L34 73 L24 85 L14 73 Z" fill="${pal.cape}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M16 52 L32 52 L31 71 L24 80 L17 71 Z" fill="none" stroke="${pal.goldHi}" stroke-width="2"/>
      <path d="M24 54 L24 76 M17 63 L31 63" stroke="${pal.goldHi}" stroke-width="3" stroke-linecap="round"/>
    `;
  }
  if (offhandId === 'thorn_buckler') {
    return `
      <circle cx="24" cy="64" r="13" fill="#475569" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="24" cy="64" r="8" fill="#b91c1c" stroke="${pal.armorHi}" stroke-width="1.8"/>
      <circle cx="24" cy="64" r="3" fill="${pal.goldHi}"/>
    `;
  }
  if (offhandId === 'spell_tome') {
    return `
      <rect x="13" y="54" width="18" height="22" rx="2" transform="rotate(-10 22 65)" fill="#581c87" stroke="${INK}" stroke-width="2.2"/>
      <rect x="16" y="57" width="12" height="16" rx="1" transform="rotate(-10 22 65)" fill="#fef3c7"/>
      <circle cx="22" cy="65" r="3" fill="#a855f7"/>
    `;
  }
  if (offhandId === 'holy_chalice') {
    return `
      <path d="M16 54 L30 54 L27 65 L19 65 Z" fill="#fbbf24" stroke="${INK}" stroke-width="2"/>
      <line x1="23" y1="65" x2="23" y2="73" stroke="#d97706" stroke-width="3"/>
      <rect x="18" y="72" width="10" height="3" rx="1" fill="#fbbf24" stroke="${INK}" stroke-width="1.6"/>
    `;
  }
  return '';
}

function renderRaceAddons(raceId, pal) {
  if (raceId === 'dragonkin') {
    return {
      back: `<path d="M36 86 Q10 92 6 70 Q18 79 38 78 Z" fill="${pal.isEnemy ? '#7f1d1d' : '#9a3412'}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`,
      head: `
        <path d="M36 22 Q24 9 20 3 Q31 11 41 18 Z" fill="#fbbf24" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M58 21 Q69 8 72 2 Q62 11 54 18 Z" fill="#fbbf24" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      `,
    };
  }
  if (raceId === 'elf') {
    return {
      back: '',
      head: `
        <path d="M33 34 L17 26 L34 40 Z" fill="${pal.skin}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M62 34 L77 25 L61 40 Z" fill="${pal.skin}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      `,
    };
  }
  if (raceId === 'dwarf') {
    return {
      back: '',
      head: `
        <path d="M34 41 Q48 68 62 41 L57 59 Q48 67 39 59 Z" fill="${pal.hair}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="48" cy="56" r="2.4" fill="${pal.goldHi}" stroke="${INK}" stroke-width="1.3"/>
      `,
    };
  }
  if (raceId === 'arcane_kin') {
    return {
      back: `<circle cx="48" cy="34" r="24" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="5 4" opacity="0.78"/>`,
      head: '',
    };
  }
  return { back: '', head: '' };
}

function renderHeroBody(jobId, pal) {
  // 3/4 站姿双腿 + 踏地战靴（左脚在前 x=31..43, 右脚稍后 x=51..64，鞋底贴 y=108）
  const legs = `
    <path d="M35 80 L45 80 L43 102 L32 102 Z" fill="${pal.pants}" stroke="${INK}" stroke-width="2.3"/>
    <path d="M50 80 L60 80 L62 102 L51 102 Z" fill="${pal.pants}" stroke="${INK}" stroke-width="2.3"/>
    <path d="M27 100 L44 100 L44 109 L26 109 Q25 103 27 100 Z" fill="${pal.boot}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M50 100 L67 100 L68 109 L50 109 Z" fill="${pal.boot}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <line x1="29" y1="103" x2="42" y2="103" stroke="${pal.gold}" stroke-width="2"/>
    <line x1="52" y1="103" x2="65" y2="103" stroke="${pal.gold}" stroke-width="2"/>
  `;

  const armoredBootsLegs = `
    <path d="M35 80 L45 80 L43 100 L33 100 Z" fill="${pal.armorDk}" stroke="${INK}" stroke-width="2.3"/>
    <path d="M50 80 L60 80 L61 100 L51 100 Z" fill="${pal.armorDk}" stroke="${INK}" stroke-width="2.3"/>
    <path d="M27 98 L44 98 L44 109 L26 109 Z" fill="${pal.armor}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M50 98 L67 98 L67 109 L50 109 Z" fill="${pal.armor}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <line x1="29" y1="102" x2="42" y2="102" stroke="${pal.goldHi}" stroke-width="2"/>
    <line x1="52" y1="102" x2="65" y2="102" stroke="${pal.goldHi}" stroke-width="2"/>
  `;

  let cape = `<path d="M21 88 L30 48 L66 48 L74 88 Q48 96 21 88 Z" fill="${pal.capeDk}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  let body = '';

  if (jobId === 'black_mage') {
    // 标志性 3/4 宽檐尖帽 + 深阴影黄眼 + 蓝金法师袍
    const robe = pal.isEnemy ? '#581c87' : '#1e3a8a';
    const robeTrim = pal.isEnemy ? '#fb7185' : '#eab308';
    cape = `<path d="M22 96 L32 50 L66 50 L74 96 Q48 104 22 96 Z" fill="${pal.capeDk}" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${legs}
      <path d="M26 98 L35 50 L62 50 L70 98 Q48 103 26 98 Z" fill="${robe}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M28 93 L68 93" stroke="${robeTrim}" stroke-width="3"/>
      <path d="M32 52 Q48 63 64 52" fill="${robeTrim}" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="36" r="13" fill="#0d0815" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="44" cy="37" rx="2.7" ry="3.3" fill="#fde047"/>
      <ellipse cx="55" cy="37" rx="2.7" ry="3.3" fill="#fde047"/>
      <path d="M16 33 Q48 20 79 34 Q63 29 48 29 Q32 29 16 33 Z" fill="${robe}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M31 28 L49 4 L69 11 L65 28 Z" fill="${robe}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 27 L64 27" stroke="${robeTrim}" stroke-width="3"/>
    `;
    return { cape, body };
  }

  if (jobId === 'white_mage') {
    // 标志性白底红三角镶边尖顶兜帽与圣洁长袍
    const robe = pal.isEnemy ? '#3b0764' : '#f8fafc';
    const trim = pal.isEnemy ? '#f43f5e' : '#dc2626';
    cape = `<path d="M23 96 L33 50 L65 50 L73 96 Q48 102 23 96 Z" fill="${trim}" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${legs}
      <path d="M27 99 L35 50 L62 50 L69 99 Q48 104 27 99 Z" fill="${robe}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M31 94 L36 86 L41 94 L46 86 L51 94 L56 86 L61 94 L66 86" fill="none" stroke="${trim}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M31 35 Q31 18 48 16 Q65 18 65 35 L63 52 L33 52 Z" fill="${robe}" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="49" cy="36" r="11" fill="${pal.skin}" stroke="${INK}" stroke-width="2"/>
      <path d="M34 25 L48 10 L62 25" fill="${robe}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M32 42 L64 42" stroke="${trim}" stroke-width="3"/>
      <circle cx="45" cy="36" r="2.2" fill="${pal.eye}"/>
      <circle cx="55" cy="36" r="2.2" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'paladin' || jobId === 'fighter') {
    const isFighter = jobId === 'fighter';
    body = `
      ${armoredBootsLegs}
      <path d="M32 50 L64 50 L61 86 L35 86 Z" fill="${pal.armor}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M35 52 L61 52 L59 74 L37 74 Z" fill="${pal.armorHi}" opacity="0.45"/>
      <rect x="34" y="76" width="28" height="6" rx="2" fill="${pal.gold}" stroke="${INK}" stroke-width="2"/>
      <ellipse cx="32" cy="54" rx="9" ry="7" fill="${pal.armor}" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="64" cy="54" rx="9" ry="7" fill="${pal.armor}" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      ${
        isFighter
          ? `<path d="M33 28 Q48 16 63 28 L60 22 Q48 14 36 22 Z" fill="${pal.gold}" stroke="${INK}" stroke-width="2.2"/>`
          : `<path d="M34 32 Q34 15 48 14 Q62 15 62 32 Z" fill="${pal.armorHi}" stroke="${INK}" stroke-width="2.4"/>
             <path d="M46 14 L52 4 L57 16" fill="${pal.goldHi}" stroke="${INK}" stroke-width="2"/>
             <rect x="38" y="29" width="20" height="5" rx="2" fill="#0d0815"/>`
      }
      <circle cx="45" cy="33" r="2.1" fill="${pal.eye}"/>
      <circle cx="54" cy="33" r="2.1" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'dragoon' || jobId === 'berserker') {
    const isZerk = jobId === 'berserker';
    const chestCol = isZerk ? '#991b1b' : pal.cape;
    body = `
      ${armoredBootsLegs}
      <path d="M32 50 L64 50 L61 86 L35 86 Z" fill="${chestCol}" stroke="${INK}" stroke-width="2.6"/>
      <path d="M38 56 L58 56 L55 77 L41 77 Z" fill="${pal.gold}" stroke="${INK}" stroke-width="2"/>
      <polygon points="24,56 35,47 37,59" fill="${pal.armorHi}" stroke="${INK}" stroke-width="2.2"/>
      <polygon points="72,56 61,47 59,59" fill="${pal.armorHi}" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      ${
        isZerk
          ? `<path d="M34 25 L24 9 L39 20 Z" fill="#f8fafc" stroke="${INK}" stroke-width="2"/>
             <path d="M62 25 L72 9 L57 20 Z" fill="#f8fafc" stroke="${INK}" stroke-width="2"/>
             <path d="M35 28 Q48 19 61 28" fill="${pal.hair}" stroke="${INK}" stroke-width="2.2"/>`
          : `<path d="M33 32 L30 10 L48 18 L66 10 L63 32 Z" fill="${pal.cape}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
             <path d="M40 28 L56 28" stroke="${pal.goldHi}" stroke-width="2.5"/>`
      }
      <circle cx="45" cy="34" r="2.2" fill="#fde047"/>
      <circle cx="54" cy="34" r="2.2" fill="#fde047"/>
    `;
    return { cape, body };
  }

  if (jobId === 'ninja') {
    cape = `<path d="M24 56 Q10 66 15 86 Q29 74 37 56 Z" fill="#dc2626" stroke="${INK}" stroke-width="2.4"/>`;
    body = `
      ${legs}
      <path d="M34 50 L62 50 L60 85 L36 85 Z" fill="#1e1b2e" stroke="${INK}" stroke-width="2.5"/>
      <path d="M34 50 L62 68 M62 50 L34 68" stroke="#dc2626" stroke-width="3"/>
      <rect x="36" y="75" width="24" height="5" fill="${pal.gold}" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="34" r="13" fill="#1e1b2e" stroke="${INK}" stroke-width="2.5"/>
      <rect x="37" y="30" width="22" height="9" rx="3" fill="${pal.skin}" stroke="${INK}" stroke-width="1.8"/>
      <path d="M33 44 Q48 52 63 44 L61 52 Q48 58 35 52 Z" fill="#dc2626" stroke="${INK}" stroke-width="2"/>
      <circle cx="45" cy="34" r="2.2" fill="${pal.eye}"/>
      <circle cx="54" cy="34" r="2.2" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'sniper' || jobId === 'alchemist') {
    const isAlch = jobId === 'alchemist';
    const coat = isAlch ? '#b45309' : '#065f46';
    cape = `<path d="M23 90 L33 50 L63 50 L72 90 Q48 96 23 90 Z" fill="${isAlch ? '#78350f' : '#047857'}" stroke="${INK}" stroke-width="2.4"/>`;
    body = `
      ${legs}
      <path d="M32 50 L64 50 L65 92 L31 92 Z" fill="${coat}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="34" y="72" width="28" height="6" fill="#451a03" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="34" r="13" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      ${
        isAlch
          ? `<rect x="36" y="21" width="24" height="9" rx="3" fill="#451a03" stroke="${INK}" stroke-width="2"/>
             <circle cx="43" cy="25" r="4.5" fill="#38bdf8" stroke="${pal.goldHi}" stroke-width="2"/>
             <circle cx="55" cy="25" r="4.5" fill="#38bdf8" stroke="${pal.goldHi}" stroke-width="2"/>`
          : `<path d="M26 28 Q48 16 70 28 L61 15 Q48 10 35 15 Z" fill="#065f46" stroke="${INK}" stroke-width="2.4"/>
             <path d="M62 20 L74 8 L66 25 Z" fill="#fde047" stroke="${INK}" stroke-width="1.8"/>`
      }
      <circle cx="45" cy="35" r="2.1" fill="${pal.eye}"/>
      <circle cx="54" cy="35" r="2.1" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'monk') {
    cape = '';
    body = `
      ${legs}
      <path d="M33 50 L63 50 L60 85 L36 85 Z" fill="#ea580c" stroke="${INK}" stroke-width="2.5"/>
      <path d="M41 50 L55 50 L52 72 L44 72 Z" fill="${pal.skin}"/>
      <rect x="36" y="75" width="24" height="6" fill="#fde047" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="34" r="13" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M35 28 Q48 18 61 28" fill="${pal.hair}" stroke="${INK}" stroke-width="2"/>
      <rect x="34" y="25" width="28" height="5" rx="2" fill="#dc2626" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="45" cy="34" r="2.1" fill="${INK}"/>
      <circle cx="54" cy="34" r="2.1" fill="${INK}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'time_mage' || jobId === 'necromancer' || jobId === 'bard') {
    const robe = jobId === 'necromancer' ? '#064e3b' : jobId === 'bard' ? '#9d174d' : '#581c87';
    const trim = jobId === 'necromancer' ? '#34d399' : jobId === 'bard' ? '#fde047' : '#c084fc';
    body = `
      ${legs}
      <path d="M27 97 L35 50 L61 50 L69 97 Q48 103 27 97 Z" fill="${robe}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M39 50 L48 69 L57 50" fill="${trim}" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="35" r="12.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      ${
        jobId === 'bard'
          ? `<path d="M33 27 Q48 15 63 27 L58 17 L38 17 Z" fill="#be185d" stroke="${INK}" stroke-width="2.2"/>
             <path d="M58 18 L70 7 L62 23 Z" fill="#fef08a" stroke="${INK}" stroke-width="1.6"/>`
          : jobId === 'necromancer'
          ? `<path d="M32 36 Q34 15 48 14 Q62 15 64 36 L58 24 L38 24 Z" fill="#1e293b" stroke="${INK}" stroke-width="2.4"/>
             <circle cx="45" cy="34" r="2.3" fill="#34d399"/>
             <circle cx="54" cy="34" r="2.3" fill="#34d399"/>`
          : `<path d="M25 28 Q48 19 71 28 L55 7 L41 7 Z" fill="#581c87" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
             <circle cx="48" cy="18" r="3.5" fill="#fde047"/>`
      }
      ${
        jobId !== 'necromancer'
          ? `<circle cx="45" cy="35" r="2.1" fill="${pal.eye}"/><circle cx="54" cy="35" r="2.1" fill="${pal.eye}"/>`
          : ''
      }
    `;
    return { cape, body };
  }

  // spellblade / 8 个新增一/二/三级职业立绘
  if (jobId === 'scout') {
    cape = `<path d="M23 56 Q11 72 19 89 Q30 78 36 58 Z" fill="#0f766e" stroke="${INK}" stroke-width="2.4"/>`;
    body = `
      ${legs}
      <path d="M33 50 L63 50 L61 86 L35 86 Z" fill="#0d9488" stroke="${INK}" stroke-width="2.5"/>
      <path d="M36 52 L60 72" stroke="#fde047" stroke-width="2.5"/>
      <circle cx="48" cy="34" r="13" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M31 31 Q35 14 48 13 Q61 14 65 31 L56 23 L40 23 Z" fill="#115e59" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="45" cy="34" r="2.1" fill="${pal.eye}"/>
      <circle cx="54" cy="34" r="2.1" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'templar') {
    cape = `<path d="M20 92 L30 48 L66 48 L76 92 Q48 98 20 92 Z" fill="#b45309" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${armoredBootsLegs}
      <path d="M31 50 L65 50 L62 88 L34 88 Z" fill="#f8fafc" stroke="${INK}" stroke-width="2.6"/>
      <path d="M48 53 L48 82 M38 64 L58 64" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="30" cy="54" rx="9" ry="7" fill="${pal.goldHi}" stroke="${INK}" stroke-width="2.3"/>
      <ellipse cx="66" cy="54" rx="9" ry="7" fill="${pal.goldHi}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M34 30 Q36 14 48 13 Q60 14 62 30 Z" fill="${pal.goldHi}" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="45" cy="34" r="2.1" fill="${pal.eye}"/>
      <circle cx="54" cy="34" r="2.1" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  if (jobId === 'elementalist') {
    cape = `<path d="M21 94 L32 48 L64 48 L75 94 Q48 101 21 94 Z" fill="#0284c7" stroke="${INK}" stroke-width="2.4"/>`;
    body = `
      ${legs}
      <path d="M28 96 L35 50 L61 50 L68 96 Q48 101 28 96 Z" fill="#0369a1" stroke="${INK}" stroke-width="2.5"/>
      <polygon points="48,54 57,68 48,80 39,68" fill="#38bdf8" stroke="${INK}" stroke-width="2"/>
      <circle cx="48" cy="34" r="12.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M33 27 Q48 14 63 27 L58 17 L48 22 L38 17 Z" fill="#38bdf8" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="45" cy="34" r="2.2" fill="#e0f2fe"/>
      <circle cx="54" cy="34" r="2.2" fill="#e0f2fe"/>
    `;
    return { cape, body };
  }

  if (jobId === 'royal_commander') {
    cape = `<path d="M18 95 L29 48 L67 48 L78 95 Q48 103 18 95 Z" fill="#991b1b" stroke="${INK}" stroke-width="2.6"/>`;
    body = `
      ${armoredBootsLegs}
      <path d="M31 49 L65 49 L62 88 L34 88 Z" fill="#1e3a8a" stroke="${INK}" stroke-width="2.6"/>
      <path d="M36 53 L60 53 L57 76 L39 76 Z" fill="#facc15" stroke="${INK}" stroke-width="2"/>
      <polygon points="23,54 35,45 36,59" fill="#fde047" stroke="${INK}" stroke-width="2.2"/>
      <polygon points="73,54 61,45 60,59" fill="#fde047" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      <polygon points="34,26 39,11 48,19 57,11 62,26" fill="#fde047" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
      <circle cx="45" cy="34" r="2.2" fill="#38bdf8"/>
      <circle cx="54" cy="34" r="2.2" fill="#38bdf8"/>
    `;
    return { cape, body };
  }

  if (jobId === 'dragon_sovereign') {
    cape = `<path d="M18 62 L6 32 L34 52 Z M78 62 L90 32 L62 52 Z" fill="#991b1b" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${armoredBootsLegs}
      <path d="M30 49 L66 49 L63 87 L33 87 Z" fill="#7f1d1d" stroke="${INK}" stroke-width="2.6"/>
      <path d="M38 54 L58 54 L54 78 L42 78 Z" fill="#f59e0b" stroke="${INK}" stroke-width="2"/>
      <polygon points="22,55 34,44 37,60" fill="#dc2626" stroke="${INK}" stroke-width="2.2"/>
      <polygon points="74,55 62,44 59,60" fill="#dc2626" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M36 24 L25 6 L43 18 Z M60 24 L71 6 L53 18 Z" fill="#fde047" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="45" cy="34" r="2.3" fill="#fef08a"/>
      <circle cx="54" cy="34" r="2.3" fill="#fef08a"/>
    `;
    return { cape, body };
  }

  if (jobId === 'starlight_archer') {
    cape = `<path d="M21 94 L32 49 L64 49 L75 94 Q48 100 21 94 Z" fill="#065f46" stroke="${INK}" stroke-width="2.4"/>`;
    body = `
      ${legs}
      <path d="M30 93 L35 50 L61 50 L66 93 Q48 99 30 93 Z" fill="#047857" stroke="${INK}" stroke-width="2.5"/>
      <path d="M38 56 L58 56 L48 75 Z" fill="#fef08a" stroke="${INK}" stroke-width="1.8"/>
      <circle cx="48" cy="34" r="12.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="48" cy="18" r="5" fill="#fef08a" stroke="${INK}" stroke-width="2"/>
      <path d="M34 25 Q48 16 62 25" stroke="#34d399" stroke-width="3.2" fill="none"/>
      <circle cx="45" cy="34" r="2.2" fill="#34d399"/>
      <circle cx="54" cy="34" r="2.2" fill="#34d399"/>
    `;
    return { cape, body };
  }

  if (jobId === 'archmage') {
    cape = `<path d="M18 98 L30 48 L66 48 L78 98 Q48 106 18 98 Z" fill="#312e81" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${legs}
      <path d="M25 99 L34 50 L62 50 L71 99 Q48 105 25 99 Z" fill="#4338ca" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="48" cy="68" r="8" fill="#c084fc" stroke="#fde047" stroke-width="2"/>
      <circle cx="48" cy="34" r="12.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="48" cy="14" r="14" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="4 3"/>
      <path d="M33 27 L48 6 L63 27 Z" fill="#312e81" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="45" cy="34" r="2.2" fill="#e879f9"/>
      <circle cx="54" cy="34" r="2.2" fill="#e879f9"/>
    `;
    return { cape, body };
  }

  if (jobId === 'rune_smith') {
    cape = `<path d="M22 90 L31 50 L65 50 L74 90 Q48 96 22 90 Z" fill="#78350f" stroke="${INK}" stroke-width="2.5"/>`;
    body = `
      ${armoredBootsLegs}
      <path d="M30 50 L66 50 L64 87 L32 87 Z" fill="#92400e" stroke="${INK}" stroke-width="2.6"/>
      <rect x="35" y="57" width="26" height="18" rx="3" fill="#475569" stroke="${INK}" stroke-width="2"/>
      <circle cx="48" cy="66" r="4.5" fill="#38bdf8"/>
      <circle cx="48" cy="34" r="13.5" fill="${pal.skin}" stroke="${INK}" stroke-width="2.4"/>
      <rect x="34" y="19" width="28" height="10" rx="3" fill="#64748b" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="42" cy="24" r="3.5" fill="#fbbf24"/>
      <circle cx="54" cy="24" r="3.5" fill="#fbbf24"/>
      <circle cx="45" cy="34" r="2.1" fill="${pal.eye}"/>
      <circle cx="54" cy="34" r="2.1" fill="${pal.eye}"/>
    `;
    return { cape, body };
  }

  // spellblade / default
  body = `
    ${armoredBootsLegs}
    <path d="M32 50 L64 50 L62 88 L34 88 Z" fill="#4338ca" stroke="${INK}" stroke-width="2.5"/>
    <path d="M38 52 L58 52 L55 73 L41 73 Z" fill="${pal.armorHi}" stroke="${INK}" stroke-width="2"/>
    <circle cx="48" cy="34" r="13" fill="${pal.skin}" stroke="${INK}" stroke-width="2.3"/>
    <path d="M34 29 Q48 16 62 29 L59 19 Q48 13 37 19 Z" fill="#4338ca" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="45" cy="34" r="2.2" fill="#38bdf8"/>
    <circle cx="54" cy="34" r="2.2" fill="#38bdf8"/>
  `;
  return { cape, body };
}

function renderMonsterSvg(jobId, className, pal) {
  if (jobId === 'goblin_sapper') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <rect x="14" y="48" width="24" height="32" rx="4" fill="#7f1d1d" stroke="${INK}" stroke-width="2.5"/>
        <line x1="14" y1="58" x2="38" y2="58" stroke="#f59e0b" stroke-width="3"/>
        <path d="M26 48 Q26 35 19 31" stroke="#cbd5e1" stroke-width="2.5" fill="none"/>
        <circle cx="18" cy="30" r="4" fill="#fde047"/>
      </g>
      <g class="char-body">
        <path d="M35 84 L44 84 L42 108 L31 108 Z" fill="#4d7c0f" stroke="${INK}" stroke-width="2.4"/>
        <path d="M52 84 L61 84 L63 108 L52 108 Z" fill="#4d7c0f" stroke="${INK}" stroke-width="2.4"/>
        <path d="M33 54 L63 54 L61 88 L35 88 Z" fill="#78350f" stroke="${INK}" stroke-width="2.5"/>
        <path d="M32 39 L15 32 L34 46 Z" fill="#65a30d" stroke="${INK}" stroke-width="2.2"/>
        <path d="M64 39 L81 32 L62 46 Z" fill="#65a30d" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="48" cy="42" r="14" fill="#65a30d" stroke="${INK}" stroke-width="2.5"/>
        <circle cx="43" cy="40" r="4.5" fill="#38bdf8" stroke="${INK}" stroke-width="2"/>
        <circle cx="54" cy="40" r="4.5" fill="#38bdf8" stroke="${INK}" stroke-width="2"/>
        <path d="M41 49 Q48 53 55 49" stroke="${INK}" stroke-width="2" fill="none"/>
      </g>
      <g class="char-weapon">
        <circle cx="75" cy="64" r="9" fill="#1e293b" stroke="${INK}" stroke-width="2.4"/>
        <circle cx="79" cy="54" r="3" fill="#fb923c"/>
      </g>
    </svg>`;
  }

  if (jobId === 'void_eye') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <path d="M26 70 Q16 92 24 108 M42 74 Q39 95 45 109 M56 74 Q59 95 54 109 M70 70 Q80 92 72 108" stroke="#7e22ce" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <path d="M26 70 Q16 92 24 108 M42 74 Q39 95 45 109 M56 74 Q59 95 54 109 M70 70 Q80 92 72 108" stroke="${INK}" stroke-width="2" stroke-linecap="round" fill="none"/>
      </g>
      <g class="char-body">
        <circle cx="48" cy="52" r="26" fill="#581c87" stroke="${INK}" stroke-width="3"/>
        <circle cx="48" cy="52" r="19" fill="#f8fafc" stroke="${INK}" stroke-width="2.4"/>
        <circle cx="48" cy="52" r="10" fill="#dc2626"/>
        <ellipse cx="48" cy="52" rx="3.2" ry="7.5" fill="#fde047"/>
      </g>
    </svg>`;
  }

  if (jobId === 'bone_behemoth') {
    return `<svg class="${className}" viewBox="0 0 108 118" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-body">
        <rect x="28" y="88" width="16" height="27" rx="3" fill="#cbd5e1" stroke="${INK}" stroke-width="2.8"/>
        <rect x="64" y="88" width="16" height="27" rx="3" fill="#cbd5e1" stroke="${INK}" stroke-width="2.8"/>
        <path d="M22 46 L86 46 L78 92 L30 92 Z" fill="#e2e8f0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
        <circle cx="54" cy="66" r="10" fill="#10b981" stroke="${INK}" stroke-width="2.4"/>
        <circle cx="54" cy="66" r="4.5" fill="#a7f3d0"/>
        <rect x="38" y="20" width="32" height="26" rx="6" fill="#f1f5f9" stroke="${INK}" stroke-width="2.8"/>
        <circle cx="48" cy="32" r="3.5" fill="#34d399"/>
        <circle cx="60" cy="32" r="3.5" fill="#34d399"/>
      </g>
      <g class="char-weapon">
        <line x1="78" y1="88" x2="94" y2="24" stroke="#78350f" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="94" cy="24" rx="10" ry="15" transform="rotate(14 94 24)" fill="#e2e8f0" stroke="${INK}" stroke-width="2.8"/>
      </g>
    </svg>`;
  }

  if (jobId === 'frost_lich') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <path d="M22 104 L32 48 L64 48 L74 104 Q48 109 22 104 Z" fill="#0369a1" stroke="${INK}" stroke-width="2.5"/>
      </g>
      <g class="char-body">
        <path d="M27 107 L35 50 L61 50 L69 107 Z" fill="#0284c7" stroke="${INK}" stroke-width="2.6"/>
        <circle cx="48" cy="34" r="12.5" fill="#e2e8f0" stroke="${INK}" stroke-width="2.5"/>
        <polygon points="35,24 41,8 48,19 55,8 61,24" fill="#7dd3fc" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="44" cy="34" r="2.6" fill="#38bdf8"/>
        <circle cx="53" cy="34" r="2.6" fill="#38bdf8"/>
      </g>
      <g class="char-weapon">${renderPaperDollWeapon('frost_scepter', pal)}</g>
    </svg>`;
  }

  if (jobId === 'crystal_slime') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-body">
        <path d="M18 92 Q14 50 48 38 Q82 50 78 92 Q66 104 48 104 Q30 104 18 92 Z" fill="#22c55e" stroke="${INK}" stroke-width="2.8" opacity="0.92"/>
        <path d="M27 78 Q28 52 48 45 Q66 52 67 78" fill="#86efac" opacity="0.45"/>
        <polygon points="48,54 57,68 48,80 39,68" fill="#38bdf8" stroke="${INK}" stroke-width="2.2"/>
        <circle cx="38" cy="72" r="3.5" fill="#0f172a"/>
        <circle cx="58" cy="72" r="3.5" fill="#0f172a"/>
        <circle cx="36" cy="54" r="4" fill="#bbf7d0"/>
      </g>
    </svg>`;
  }

  if (jobId === 'obsidian_gargoyle') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <path d="M36 56 L10 22 L18 62 L34 68 Z" fill="#334155" stroke="${INK}" stroke-width="2.6"/>
        <path d="M60 56 L86 22 L78 62 L62 68 Z" fill="#334155" stroke="${INK}" stroke-width="2.6"/>
      </g>
      <g class="char-body">
        <path d="M34 86 L44 86 L41 108 L31 108 Z" fill="#475569" stroke="${INK}" stroke-width="2.4"/>
        <path d="M52 86 L62 86 L65 108 L55 108 Z" fill="#475569" stroke="${INK}" stroke-width="2.4"/>
        <path d="M31 50 L65 50 L61 88 L35 88 Z" fill="#64748b" stroke="${INK}" stroke-width="2.6"/>
        <circle cx="48" cy="34" r="13" fill="#475569" stroke="${INK}" stroke-width="2.5"/>
        <path d="M37 24 L29 10 L43 20 Z M59 24 L67 10 L53 20 Z" fill="#334155" stroke="${INK}" stroke-width="2"/>
        <circle cx="44" cy="34" r="2.6" fill="#f43f5e"/>
        <circle cx="54" cy="34" r="2.6" fill="#f43f5e"/>
      </g>
    </svg>`;
  }

  if (jobId === 'mimic_chest') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-body">
        <rect x="20" y="62" width="56" height="36" rx="4" fill="#92400e" stroke="${INK}" stroke-width="2.8"/>
        <path d="M18 52 Q48 28 78 52 L74 62 L22 62 Z" fill="#b45309" stroke="${INK}" stroke-width="2.8"/>
        <rect x="20" y="60" width="56" height="8" fill="#1e1b2e"/>
        <polygon points="26,62 31,70 36,62 42,70 48,62 54,70 60,62 66,70 71,62" fill="#f8fafc" stroke="${INK}" stroke-width="1.6"/>
        <path d="M44 66 Q52 86 64 90" stroke="#f43f5e" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <circle cx="38" cy="48" r="3.4" fill="#fde047"/>
        <circle cx="58" cy="48" r="3.4" fill="#fde047"/>
      </g>
    </svg>`;
  }

  if (jobId === 'mind_flayer') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <path d="M23 102 L32 48 L64 48 L73 102 Q48 108 23 102 Z" fill="#4c1d95" stroke="${INK}" stroke-width="2.5"/>
      </g>
      <g class="char-body">
        <path d="M29 102 L36 50 L60 50 L67 102 Z" fill="#5b21b6" stroke="${INK}" stroke-width="2.5"/>
        <ellipse cx="48" cy="31" rx="15" ry="13" fill="#c084fc" stroke="${INK}" stroke-width="2.5"/>
        <path d="M39 40 Q36 56 32 62 M45 42 Q44 58 43 65 M51 42 Q52 58 53 65 M57 40 Q60 56 64 62" stroke="#a855f7" stroke-width="3.6" stroke-linecap="round" fill="none"/>
        <circle cx="43" cy="31" r="2.8" fill="#fef08a"/>
        <circle cx="53" cy="31" r="2.8" fill="#fef08a"/>
      </g>
    </svg>`;
  }

  if (jobId === 'thorn_cultist') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-cape">
        <path d="M23 99 L32 48 L64 48 L73 99 Z" fill="#450a0a" stroke="${INK}" stroke-width="2.4"/>
      </g>
      <g class="char-body">
        <path d="M28 102 L35 50 L61 50 L68 102 Z" fill="#881337" stroke="${INK}" stroke-width="2.5"/>
        <path d="M32 36 Q33 14 48 12 Q63 14 64 36 L60 52 L36 52 Z" fill="#9f1239" stroke="${INK}" stroke-width="2.5"/>
        <circle cx="48" cy="34" r="10" fill="#180a16"/>
        <circle cx="44" cy="34" r="2.5" fill="#fb7185"/>
        <circle cx="52" cy="34" r="2.5" fill="#fb7185"/>
      </g>
      <g class="char-weapon">${renderPaperDollWeapon('soul_lantern', pal)}</g>
    </svg>`;
  }

  if (jobId === 'clockwork_sentinel') {
    return `<svg class="${className}" viewBox="0 0 108 118" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-body">
        <rect x="28" y="88" width="16" height="27" rx="3" fill="#92400e" stroke="${INK}" stroke-width="2.6"/>
        <rect x="64" y="88" width="16" height="27" rx="3" fill="#92400e" stroke="${INK}" stroke-width="2.6"/>
        <rect x="24" y="46" width="60" height="44" rx="8" fill="#d97706" stroke="${INK}" stroke-width="2.8"/>
        <circle cx="54" cy="68" r="11" fill="#1e293b" stroke="#fbbf24" stroke-width="2.4"/>
        <circle cx="54" cy="68" r="5" fill="#38bdf8"/>
        <rect x="38" y="20" width="32" height="24" rx="5" fill="#b45309" stroke="${INK}" stroke-width="2.6"/>
        <rect x="42" y="29" width="24" height="6" rx="2" fill="#38bdf8"/>
      </g>
      <g class="char-weapon">${renderPaperDollWeapon('gunblade_cannon', pal)}</g>
    </svg>`;
  }

  if (jobId === 'shadow_wraith') {
    return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
      <g class="char-body">
        <path d="M27 98 Q36 86 42 98 Q48 86 54 98 Q62 86 69 98 L63 48 L33 48 Z" fill="#1e1b4b" stroke="${INK}" stroke-width="2.5"/>
        <path d="M32 38 Q34 15 48 14 Q62 15 64 38 L58 50 L38 50 Z" fill="#312e81" stroke="${INK}" stroke-width="2.5"/>
        <circle cx="44" cy="34" r="2.8" fill="#818cf8"/>
        <circle cx="53" cy="34" r="2.8" fill="#818cf8"/>
      </g>
      <g class="char-weapon">
        <line x1="68" y1="88" x2="82" y2="20" stroke="#475569" stroke-width="4" stroke-linecap="round"/>
        <path d="M82 20 C62 12 46 22 44 35 C58 26 70 26 82 20 Z" fill="#a5b4fc" stroke="${INK}" stroke-width="2.2"/>
      </g>
    </svg>`;
  }

  // crimson_wyrm Boss (132x128 展翼古龙 Boss)
  return `<svg class="${className}" viewBox="0 0 132 128" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
    <g class="char-cape">
      <path d="M46 62 L6 16 L18 58 L36 68 Z" fill="#991b1b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M86 62 L126 16 L114 58 L96 68 Z" fill="#991b1b" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M12 24 L42 60 M120 24 L90 60" stroke="#f59e0b" stroke-width="2.5"/>
    </g>
    <g class="char-body">
      <path d="M42 96 L52 96 L48 125 L36 125 Z" fill="#b91c1c" stroke="${INK}" stroke-width="3"/>
      <path d="M80 96 L90 96 L96 125 L84 125 Z" fill="#b91c1c" stroke="${INK}" stroke-width="3"/>
      <path d="M40 52 L92 52 L88 104 L44 104 Z" fill="#dc2626" stroke="${INK}" stroke-width="3"/>
      <path d="M52 56 L80 56 L77 100 L55 100 Z" fill="#fbbf24" stroke="${INK}" stroke-width="2.2"/>
      <path d="M42 28 L58 24 L74 24 L90 28 L84 52 L48 52 Z" fill="#dc2626" stroke="${INK}" stroke-width="3"/>
      <path d="M48 26 L36 6 L56 20 Z" fill="#f59e0b" stroke="${INK}" stroke-width="2.5"/>
      <path d="M84 26 L96 6 L76 20 Z" fill="#f59e0b" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="57" cy="36" r="3.8" fill="#fef08a"/>
      <circle cx="75" cy="36" r="3.8" fill="#fef08a"/>
    </g>
    <g class="char-weapon">
      <path d="M88 44 Q112 36 126 44 Q112 56 88 48 Z" fill="#fb923c" stroke="#fde047" stroke-width="2"/>
    </g>
  </svg>`;
}

function resolvePaperDollIds(jobId, equipmentIds) {
  if (Array.isArray(equipmentIds)) {
    let weaponId = null;
    let offhandId = null;
    for (const eid of equipmentIds) {
      const eq = EQUIPMENT[eid];
      if (!eq) continue;
      if (eq.slot === 'weapon' && !weaponId) weaponId = eid;
      if (eq.slot === 'offhand' && !offhandId) offhandId = eid;
    }
    return { weaponId, offhandId };
  }
  const job = getJob(jobId);
  return { weaponId: job?.defaultWeapon || null, offhandId: null };
}

export function getCharacterPortraitSvg(
  jobId,
  team = 'player',
  className = 'standee-svg',
  raceId = 'human',
  equipmentIds = null
) {
  const pal = getPalette(team, raceId);

  if (getJob(jobId)?.isMonster) {
    return renderMonsterSvg(jobId, className, pal);
  }

  const { cape, body } = renderHeroBody(jobId, pal);
  const race = renderRaceAddons(raceId, pal);
  const { weaponId, offhandId } = resolvePaperDollIds(jobId, equipmentIds);
  const weaponSvg = renderPaperDollWeapon(weaponId, pal);
  const offhandSvg = renderPaperDollOffhand(offhandId, pal);

  return `<svg class="${className}" viewBox="0 0 96 112" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">
    ${race.back}
    <g class="char-cape">${cape}</g>
    <g class="char-body">
      ${body}
      ${race.head}
    </g>
    <g class="char-offhand">${offhandSvg}</g>
    <g class="char-weapon">${weaponSvg}</g>
  </svg>`;
}
