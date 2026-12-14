/**
 * 暗黑奇幻哥特风手绘舞台背景（Gothic Crypt / Astral Observatory / Magma Bridge）
 * 统一粗黑线条、暖火把明暗对比与飘浮尘埃余烬动效
 */
export function getStageBackdropSvg(stageId) {
  if (stageId === 'stage_2_stacking') {
    return `
      <svg class="stage-bg-svg" viewBox="0 0 1400 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="spireSky2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b0817"/>
            <stop offset="52%" stop-color="#1b1233"/>
            <stop offset="100%" stop-color="#0d0a16"/>
          </linearGradient>
          <radialGradient id="spireOrb2" cx="50%" cy="28%" r="38%">
            <stop offset="0%" stop-color="#a855f7" stop-opacity="0.34"/>
            <stop offset="55%" stop-color="#38bdf8" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#0d0a16" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1400" height="720" fill="url(#spireSky2)"/>
        <rect width="1400" height="720" fill="url(#spireOrb2)"/>
        <!-- 旋转星象黄铜环 -->
        <g class="spire-astrolabe" stroke="#c89b3c" fill="none" opacity="0.34">
          <circle cx="700" cy="210" r="175" stroke-width="3" stroke-dasharray="18 8"/>
          <ellipse cx="700" cy="210" rx="260" ry="78" stroke-width="2.2"/>
          <ellipse cx="700" cy="210" rx="125" ry="230" stroke-width="1.8" stroke-dasharray="10 6"/>
        </g>
        <!-- 手绘拱券尖塔剪影 -->
        <g fill="#120d1f" stroke="#08060f" stroke-width="4">
          <polygon points="40,610 105,160 155,85 205,160 265,610"/>
          <polygon points="1135,610 1195,150 1245,75 1295,150 1360,610"/>
          <rect x="270" y="250" width="95" height="360"/>
          <rect x="1035" y="245" width="95" height="365"/>
        </g>
        <!-- 黄铜吊灯与秘法窗光 -->
        <g fill="#fbbf24" opacity="0.65" stroke="#08060f" stroke-width="2">
          <path d="M143 220 L167 220 L167 268 L143 268 Z" fill="#38bdf8"/>
          <path d="M1233 210 L1257 210 L1257 258 L1233 258 Z" fill="#38bdf8"/>
          <circle cx="318" cy="240" r="10"/>
          <circle cx="1082" cy="240" r="10"/>
        </g>
        <g fill="#38bdf8" opacity="0.12">
          <circle cx="318" cy="240" r="52"/>
          <circle cx="1082" cy="240" r="52"/>
        </g>
        <!-- 悬浮微尘星光 -->
        <g class="ambient-motes" fill="#e9d5ff">
          <circle cx="240" cy="180" r="2.2"/><circle cx="460" cy="130" r="2.8"/><circle cx="680" cy="95" r="2.4"/>
          <circle cx="890" cy="155" r="2.6"/><circle cx="1110" cy="115" r="2.2"/><circle cx="520" cy="285" r="2"/>
          <circle cx="850" cy="260" r="2.3"/><circle cx="380" cy="360" r="1.9"/><circle cx="1010" cy="340" r="2.1"/>
        </g>
        <rect x="0" y="520" width="1400" height="200" fill="#090710" opacity="0.9"/>
      </svg>
    `;
  }

  if (stageId === 'stage_3_puzzle_nocard') {
    return `
      <svg class="stage-bg-svg" viewBox="0 0 1400 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="spireSky3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#17080d"/>
            <stop offset="56%" stop-color="#361118"/>
            <stop offset="100%" stop-color="#0f070b"/>
          </linearGradient>
          <radialGradient id="magmaGlow3" cx="50%" cy="62%" r="48%">
            <stop offset="0%" stop-color="#f97316" stop-opacity="0.38"/>
            <stop offset="55%" stop-color="#dc2626" stop-opacity="0.14"/>
            <stop offset="100%" stop-color="#0f070b" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1400" height="720" fill="url(#spireSky3)"/>
        <rect width="1400" height="720" fill="url(#magmaGlow3)"/>
        <!-- 锯齿暗影山峦与龙骨尖碑 -->
        <polygon points="0,560 0,300 140,200 290,330 440,175 610,330 740,240 910,340 1060,165 1230,305 1400,240 1400,560" fill="#1e0a0f" stroke="#0b0406" stroke-width="4"/>
        <g fill="#120608" stroke="#080305" stroke-width="4">
          <polygon points="75,620 115,215 170,170 215,620"/>
          <polygon points="1190,620 1235,195 1285,235 1320,620"/>
        </g>
        <!-- 火把铜盆 -->
        <g fill="#fb923c" opacity="0.72">
          <circle cx="170" cy="360" r="24" opacity="0.22"/><circle cx="1235" cy="360" r="24" opacity="0.22"/>
          <polygon points="158,360 170,335 182,360" stroke="#0d0914" stroke-width="2"/>
          <polygon points="1223,360 1235,335 1247,360" stroke="#0d0914" stroke-width="2"/>
        </g>
        <!-- 上升火星余烬 -->
        <g class="ambient-motes" fill="#fb923c">
          <circle cx="230" cy="400" r="2.5"/><circle cx="410" cy="310" r="2"/><circle cx="560" cy="350" r="2.8"/>
          <circle cx="710" cy="260" r="2.3"/><circle cx="890" cy="330" r="2.7"/><circle cx="1060" cy="230" r="2"/>
          <circle cx="1180" cy="380" r="2.4"/>
        </g>
        <path d="M0 540 L340 554 L690 534 L1030 556 L1400 540 L1400 720 L0 720 Z" fill="#0d0609"/>
        <path d="M160 552 Q360 568 530 548 M870 554 Q1050 568 1240 546" stroke="#f97316" stroke-width="2.8" stroke-opacity="0.52" fill="none"/>
      </svg>
    `;
  }

  return `
    <svg class="stage-bg-svg" viewBox="0 0 1400 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="spireSky1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0d0914"/>
          <stop offset="55%" stop-color="#1c152b"/>
          <stop offset="100%" stop-color="#0e0a15"/>
        </linearGradient>
        <radialGradient id="torchGlow1" cx="50%" cy="32%" r="45%">
          <stop offset="0%" stop-color="#d97706" stop-opacity="0.22"/>
          <stop offset="60%" stop-color="#6366f1" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="#0e0a15" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1400" height="720" fill="url(#spireSky1)"/>
      <rect width="1400" height="720" fill="url(#torchGlow1)"/>
      <!-- 哥特玫瑰花窗与尖拱立柱 -->
      <circle cx="700" cy="180" r="88" fill="#171e38" stroke="#08060c" stroke-width="5"/>
      <circle cx="700" cy="180" r="72" fill="none" stroke="#c89b3c" stroke-width="2.5" opacity="0.45"/>
      <g stroke="#38bdf8" stroke-opacity="0.25" stroke-width="2">
        <line x1="700" y1="108" x2="700" y2="252"/>
        <line x1="628" y1="180" x2="772" y2="180"/>
        <circle cx="700" cy="180" r="36" fill="rgba(56,189,248,0.1)"/>
      </g>
      <!-- 粗墨线立柱走廊 -->
      <g fill="#151120" stroke="#08060c" stroke-width="4.5">
        <rect x="65" y="130" width="60" height="450"/>
        <rect x="235" y="160" width="54" height="420"/>
        <path d="M125 220 Q180 145 235 220 L235 265 L125 265 Z"/>
        <rect x="1110" y="160" width="54" height="420"/>
        <rect x="1275" y="130" width="60" height="450"/>
        <path d="M1164 220 Q1220 145 1275 220 L1275 265 L1164 265 Z"/>
      </g>
      <!-- 暖光火把 -->
      <g>
        <circle cx="262" cy="310" r="46" fill="#f59e0b" opacity="0.16"/>
        <circle cx="1138" cy="310" r="46" fill="#f59e0b" opacity="0.16"/>
        <polygon points="252,316 262,288 272,316" fill="#fbbf24" stroke="#08060c" stroke-width="2"/>
        <polygon points="1128,316 1138,288 1148,316" fill="#fbbf24" stroke="#08060c" stroke-width="2"/>
      </g>
      <!-- 漂浮微尘 -->
      <g class="ambient-motes" fill="#fde68a">
        <circle cx="310" cy="240" r="2"/><circle cx="480" cy="190" r="2.4"/><circle cx="620" cy="290" r="1.8"/>
        <circle cx="810" cy="220" r="2.2"/><circle cx="980" cy="175" r="2.5"/><circle cx="1090" cy="260" r="2"/>
      </g>
      <rect x="0" y="515" width="1400" height="205" fill="#09070e" opacity="0.92"/>
    </svg>
  `;
}
