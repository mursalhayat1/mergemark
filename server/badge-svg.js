// Server-rendered README badges. Only system fonts are used because GitHub
// serves README images through a proxy that blocks external resources.

const SERIF = "Georgia, 'Times New Roman', Times, serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const THEMES = {
  light: {
    paper: '#fffdf8',
    border: '#d8d0bf',
    inner: '#a98b4d',
    ink: '#17262b',
    muted: '#586469',
    seal: '#b3301d',
    sealDeep: '#8f2415',
    onSeal: '#fffdf8',
    smallLeft: '#17262b',
    smallLeftText: '#f5f1e8',
  },
  dark: {
    paper: '#111a1c',
    border: '#2c3a3d',
    inner: '#8f7743',
    ink: '#f1ecdf',
    muted: '#a4afb1',
    seal: '#c8412c',
    sealDeep: '#9b2c1b',
    onSeal: '#fffdf8',
    smallLeft: '#e9e3d4',
    smallLeftText: '#17262b',
  },
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function rosette(cx, cy, rOuter, rInner, points) {
  let d = '';
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? rInner : rOuter;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

export function cardSvg(cert, themeName) {
  const t = THEMES[themeName] || THEMES.light;
  const W = 460;
  const H = 140;
  const login = `@${cert.login}`;
  const loginSize = login.length > 27 ? 14 : login.length > 17 ? 18 : 24;
  const scoreSize = String(cert.score).length > 3 ? 21 : 26;
  const label = `Mergemark ${cert.specimen ? 'specimen ' : ''}certificate for ${login}: score ${cert.score} of 1000, ${cert.tier} tier`;
  const issued = String(cert.issued_at).slice(0, 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${t.paper}" stroke="${t.border}"/>
<rect x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" rx="6" fill="none" stroke="${t.inner}" stroke-opacity="0.55"/>
<path d="${rosette(72, 70, 46, 41, 26)}" fill="${t.seal}"/>
<circle cx="72" cy="70" r="35.5" fill="none" stroke="${t.onSeal}" stroke-opacity="0.55"/>
<circle cx="72" cy="70" r="32" fill="${t.sealDeep}" fill-opacity="0.35"/>
<text x="72" y="${scoreSize === 26 ? 76 : 75}" text-anchor="middle" font-family="${SERIF}" font-size="${scoreSize}" font-weight="700" fill="${t.onSeal}">${cert.score}</text>
<text x="72" y="90" text-anchor="middle" font-family="${MONO}" font-size="8" letter-spacing="1" fill="${t.onSeal}" fill-opacity="0.9">OF 1000</text>
<text x="136" y="33" font-family="${MONO}" font-size="9" letter-spacing="1.2" fill="${t.muted}">MERGEMARK \u00b7 CERTIFICATE OF CONTRIBUTION</text>
<text x="136" y="${loginSize === 24 ? 62 : 60}" font-family="${SERIF}" font-size="${loginSize}" font-weight="700" fill="${t.ink}">${esc(login)}</text>
<text x="136" y="83" font-family="${SERIF}" font-size="14" font-style="italic" fill="${t.ink}">${esc(cert.tier)} contributor</text>
<text x="136" y="104" font-family="${MONO}" font-size="10.5" fill="${t.muted}">${esc(plural(cert.counted, 'merged PR', 'merged PRs'))} \u00b7 ${esc(plural(cert.repos, 'repository', 'repositories'))} not their own</text>
<text x="136" y="122" font-family="${MONO}" font-size="9.5" fill="${t.muted}">${esc(cert.id)} \u00b7 signed ${esc(issued)}</text>
${cert.specimen ? `<text x="${W - 22}" y="62" text-anchor="end" font-family="${MONO}" font-size="13" font-weight="700" letter-spacing="3" fill="${t.seal}" transform="rotate(-8 ${W - 60} 58)">SPECIMEN</text>` : ''}
</svg>`;
}

function smallSvg(leftText, rightText, t, rightFill, label) {
  const CH = 6.6;
  const H = 24;
  const leftTextW = Math.round(leftText.length * CH);
  const rightTextW = Math.round(rightText.length * CH);
  const leftW = 8 + 13 + 5 + leftTextW + 8;
  const rightW = 9 + rightTextW + 9;
  const W = leftW + rightW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<clipPath id="r"><rect width="${W}" height="${H}" rx="5"/></clipPath>
<g clip-path="url(#r)">
<rect width="${leftW}" height="${H}" fill="${t.smallLeft}"/>
<rect x="${leftW}" width="${rightW}" height="${H}" fill="${rightFill}"/>
</g>
<path d="${rosette(14.5, 12, 6.5, 5.3, 12)}" fill="${t.seal}"/>
<path d="M11.7 12.2l2 2 3.6-4" fill="none" stroke="#fffdf8" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
<text x="26" y="16" font-family="${MONO}" font-size="11" textLength="${leftTextW}" lengthAdjust="spacingAndGlyphs" fill="${t.smallLeftText}">${esc(leftText)}</text>
<text x="${leftW + 9}" y="16" font-family="${MONO}" font-size="11" font-weight="700" textLength="${rightTextW}" lengthAdjust="spacingAndGlyphs" fill="#fffdf8">${esc(rightText)}</text>
</svg>`;
}

export function smallBadgeSvg(cert, themeName) {
  const t = THEMES[themeName] || THEMES.light;
  const right = cert.specimen ? `specimen ${cert.score}` : `${cert.score} ${cert.tier.toLowerCase()}`;
  const label = `Mergemark ${cert.specimen ? 'specimen ' : ''}certificate: @${cert.login}, ${cert.score} of 1000, ${cert.tier}`;
  return smallSvg('mergemark', right, t, t.seal, label);
}

export function unknownBadgeSvg(themeName) {
  const t = THEMES[themeName] || THEMES.light;
  return smallSvg('mergemark', 'certificate not found', t, '#6b7377', 'Mergemark: certificate not found');
}
