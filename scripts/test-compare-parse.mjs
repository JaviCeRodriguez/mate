import assert from 'node:assert/strict';
import { parseDiff, diffSummary, parseNameStatus, applyNumstat } from '../mods/mate-compare/parse.js';
import { listArgs, fileDiffArgs } from '../mods/mate-compare/model.js';

const files = parseDiff(`diff --git a/src/hello.js b/src/hello.js
index 123..456 100644
--- a/src/hello.js
+++ b/src/hello.js
@@ -2,2 +2,3 @@
 keep
-old
+new
+next
diff --git a/README.md b/README.md
new file mode 100644
--- /dev/null
+++ b/README.md
@@ -0,0 +1,1 @@
+Welcome`);
assert.deepEqual(diffSummary(files), { files: 2, added: 3, removed: 1 });
assert.equal(files[0].path, 'src/hello.js');
assert.equal(files[0].hunks[0].lines[1].old, 3);
assert.equal(files[0].hunks[0].lines[2].current, 3);
assert.equal(files[1].status, 'added');
assert.equal(files[1].hunks[0].lines[0].current, 1);
assert.deepEqual(parseDiff(''), []);
assert.deepEqual(listArgs('main', ['main'], 'name-status'), ['diff', '--no-ext-diff', '--no-textconv', '--name-status', '-z', 'main', '--']);
assert.deepEqual(fileDiffArgs('main', 'src/hello.js', ['main'], ['src/hello.js']),
  ['diff', '--no-ext-diff', '--no-textconv', '--unified=3', 'main', '--', 'src/hello.js']);
assert.throws(() => fileDiffArgs('main', '../secret', ['main'], ['src/hello.js']));
assert.throws(() => listArgs('main', ['main'], 'raw'));
const listed = parseNameStatus('M\0src/hello.js\0A\0README.md\0R100\0old.txt\0new.txt\0');
assert.deepEqual(listed.map((file) => file.path), ['src/hello.js', 'README.md', 'new.txt']);
applyNumstat(listed, ['2\t1\tsrc/hello.js', '1\t0\tREADME.md', '0\t0\t', 'old.txt', 'new.txt', ''].join('\0'));
assert.deepEqual(diffSummary(listed), { files: 3, added: 3, removed: 1 });
console.log('Diff estructurado: archivos, líneas y resumen validados.');
