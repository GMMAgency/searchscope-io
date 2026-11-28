/**
 * House style for graphics (foundation/brand.css, the site's own language).
 * An asset's style.css may only use the shared tokens: no raw colours, no
 * blurred drop shadows, no named fonts. Spread rings and inset bars are fine.
 */
export function lintStyle(css: string, where: string): string[] {
  const out: string[] = [];
  const lines = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n');
  lines.forEach((line, i) => {
    const at = `${where}:${i + 1}`;
    if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(line)) out.push(`${at}: raw colour. Use a token from foundation/brand.css.`);
    if (blurredShadow(line)) out.push(`${at}: blurred drop shadow. The house style uses hairlines.`);
    if (/font(-family)?:[^;]*['"]/.test(line)) out.push(`${at}: named font. Use var(--display), var(--body) or var(--mono).`);
  });
  return out;
}

/** True when any shadow in a box-shadow declaration has a blur radius above zero. */
function blurredShadow(line: string): boolean {
  const m = line.match(/box-shadow:\s*([^;]+)/);
  if (!m) return false;
  return m[1].split(/,(?![^(]*\))/).some((shadow) => {
    const lengths = shadow.trim().split(/\s+/).filter((t) => /^-?[\d.]+(px|rem|em)?$/.test(t));
    return lengths.length >= 3 && parseFloat(lengths[2]) > 0;
  });
}
