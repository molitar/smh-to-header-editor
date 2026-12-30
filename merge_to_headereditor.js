// One-click merge. Uses the conversion code inside SMH_to_HeaderEditor.html.
'use strict';
const fs = require('fs');
const path = require('path');

const folder = path.resolve(process.argv[2] || __dirname);
const page = fs.readFileSync(path.join(__dirname, 'SMH_to_HeaderEditor.html'), 'utf8');
const code = page.match(/<script id="converter">([\s\S]*?)<\/script>/)[1];
const { build, readRules, isHeaderEditorFile } = new Function(code + '\nreturn { build, readRules, isHeaderEditorFile };')();
const files = fs.readdirSync(folder);
const dateIn = name => (name.match(/\d{4}\.\d{2}\.\d{2}/) || [''])[0];
const read = name => readRules(new Uint8Array(fs.readFileSync(path.join(folder, name))));

(async () => {
  // Newest list: compare each loose .conf by its own date and each zip by its date.
  const lists = files.filter(f => /^SMH_RULES.*\.conf$/i.test(f) || /^Imagus.*\.zip$/i.test(f))
    .sort((a, b) => dateIn(b).localeCompare(dateIn(a)));
  let list, listName;
  for (const name of lists) {
    try { list = await read(name); listName = name; break; }
    catch (e) { console.log('Skipped ' + name + ': ' + e.message); }
  }
  if (!list) throw new Error('No SMH_RULES_*.conf or Imagus_*.zip in ' + folder);

  // Previous file: newest result of this tool or export (HE_*.json) from Header Editor.
  // First run: your own SMH config (SimpleModifyHeader*.conf) if there is one, otherwise only convert.
  const newest = pattern => files.filter(f => pattern.test(f))
    .sort((a, b) => fs.statSync(path.join(folder, b)).mtimeMs - fs.statSync(path.join(folder, a)).mtimeMs)[0];
  const oldName = newest(/^(HeaderEditor_|HE_).*\.json$/i) || newest(/^SimpleModifyHeader.*\.conf$/i);
  const old = oldName ? await read(oldName) : null;
  if (oldName && /\.json$/i.test(oldName) && !isHeaderEditorFile(old)) throw new Error(oldName + ' is not a Header Editor file.');

  const { output, notes, source } = build(list, old, 'Imagus SMH');
  const d = new Date();
  const two = n => String(n).padStart(2, '0');
  const outName = `HeaderEditor_MERGED_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.json`;
  fs.writeFileSync(path.join(folder, outName), JSON.stringify(output, null, '\t'), { flag: 'wx' });

  console.log('New list:      ' + listName);
  console.log('Previous file: ' + (oldName || 'none, converting only') + '\n');
  notes.forEach(n => console.log('- ' + n));
  for (const kind of ['new', 'changed', 'kept']) {
    const names = [...source].filter(([, k]) => k === kind).map(([r]) => r.name);
    if (names.length) console.log('\n' + kind.toUpperCase() + ': ' + names.join(', '));
  }
  console.log('\nImport this file in Header Editor:\n' + path.join(folder, outName));
  // Show the file in Explorer when started from the .bat (no folder given).
  if (!process.argv[2]) require('child_process').spawn('explorer.exe', ['/select,"' + path.join(folder, outName) + '"'], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref();
})().catch(e => { console.error('ERROR: ' + e.message); process.exitCode = 1; });
