import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(a, b) {
  const [bright, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (bright + 0.05) / (dark + 0.05);
}

for (const name of ['mate-claro', 'mate-oscuro', 'albiceleste-claro', 'albiceleste-oscuro']) {
  const theme = JSON.parse(await readFile(new URL(`../themes/${name}.json`, import.meta.url), 'utf8'));
  assert.equal(theme.ansi.length, 16);
  const c = theme.colors;
  for (const surface of [theme.background, c.surface, c.chrome, c.selected]) {
    assert.ok(contrast(theme.foreground, surface) >= 4.5, `${name}: texto sobre ${surface}`);
  }
  for (const foreground of [c.muted, c.dim, c.accent]) {
    assert.ok(contrast(foreground, c.surface) >= 4.5, `${name}: ${foreground} sobre panel`);
  }
  assert.ok(contrast(c.accent_foreground, c.accent) >= 4.5, `${name}: botón principal`);
  for (const surface of [c.diff_added_bg, c.diff_removed_bg]) {
    for (const foreground of [theme.foreground, c.dim]) assert.ok(contrast(foreground, surface) >= 4.5, `${name}: diff ${foreground} sobre ${surface}`);
  }
  for (const index of [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14]) {
    assert.ok(contrast(theme.ansi[index], theme.background) >= 4.5, `${name}: ANSI ${index}`);
  }
}
console.log('Cuatro temas con contraste de texto de al menos 4,5:1.');
