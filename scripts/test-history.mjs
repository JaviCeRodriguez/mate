import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { logArgs, parseLog, commitUrl } from '../mods/mate-history/data.js';
import { layoutLanes } from '../mods/mate-history/lanes.js';

const root = mkdtempSync(join(tmpdir(), 'mate-history-'));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
try {
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Mate Test');
  git('config', 'user.email', 'mate@example.invalid');
  git('commit', '-q', '--allow-empty', '-m', 'Inicial');
  git('branch', 'feature');
  git('commit', '-q', '--allow-empty', '-m', 'Principal');
  git('checkout', '-q', 'feature');
  git('commit', '-q', '--allow-empty', '-m', 'Detalle', '-m', 'Descripción completa');
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', 'feature', '-m', 'Integrar feature');

  const rows = parseLog(git(...logArgs(100)));
  assert.equal(rows.length, 4);
  assert.equal(rows[0].parents.length, 2);
  assert.equal(rows[0].subject, 'Integrar feature');
  assert.equal(rows.find((r) => r.subject === 'Detalle').author, 'Mate Test');
  const graph = layoutLanes(rows);
  assert.equal(graph.rows.length, rows.length);
  assert.ok(graph.width >= 2);
  assert.ok(graph.rows[0].segments.some((s) => s[0] !== s[2]));
  assert.equal(commitUrl('https://github.com/equipo/proyecto.git', rows[0].hash), `https://github.com/equipo/proyecto/commit/${rows[0].hash}`);
  assert.equal(commitUrl('git@gitlab.com:equipo/proyecto.git', rows[0].hash), `https://gitlab.com/equipo/proyecto/-/commit/${rows[0].hash}`);
  assert.equal(commitUrl('https://user:secret@github.com/equipo/proyecto.git', rows[0].hash), null);
  assert.equal(commitUrl('https://example.com/equipo/proyecto.git', rows[0].hash), null);
  console.log('Historial: merge, carriles, metadatos y enlaces validados.');
} finally {
  const resolved = realpathSync(root);
  assert.equal(dirname(resolved).toLowerCase(), realpathSync(tmpdir()).toLowerCase());
  assert.ok(basename(resolved).startsWith('mate-history-'));
  rmSync(resolved, { recursive: true, force: true });
}
