// Merge step for Merge_to_HeaderEditor.bat. Uses the conversion code inside SMH_to_HeaderEditor.html.
//   node merge_to_headereditor.js --find <downloads folder>        prints the suggested files as JSON
//   node merge_to_headereditor.js --list <file> [--previous <file>] [--keep]
'use strict';
const fs = require('fs');
const path = require('path');

const folder = __dirname; // previous and merged files live next to the program
const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? '' : args[i + 1] || ''; };

const page = fs.readFileSync(path.join(folder, 'SMH_to_HeaderEditor.html'), 'utf8');
const code = page.match(/<script id="converter">([\s\S]*?)<\/script>/)[1];
const { build, readRules, isHeaderEditorFile, isZip, zipFiles } =
  new Function(code + '\nreturn { build, readRules, isHeaderEditorFile, isZip, zipFiles };')();
const read = file => readRules(new Uint8Array(fs.readFileSync(file)));

// Other files in the monthly zip, and the subfolder each one is extracted to.
const EXTRAS = [
  { label: 'Imagus sieve', dir: 'Imagus Sieve', test: name => /^Imagus_sieve.*\.json$/i.test(name) },
  { label: 'uBO filters', dir: 'UBO Filters', test: name => /^uBO_FILTERS.*\.txt$/i.test(name) },
];

const isList = name => /^SMH_RULES.*\.conf$/i.test(name) || /^Imagus.*\.zip$/i.test(name);
const isMerged = name => /^(HeaderEditor_|HE_).*\.json$/i.test(name);
const isOwnConfig = name => /^SimpleModifyHeader.*\.conf$/i.test(name);
const dateIn = file => (path.basename(file).match(/\d{4}\.\d{2}\.\d{2}/) || [''])[0];
const modified = file => fs.statSync(file).mtimeMs;
const filesIn = dir => { try { return fs.readdirSync(dir).map(f => path.join(dir, f)); } catch { return []; } };
const pick = (files, test) => files.filter(f => test(path.basename(f)));

function newestPrevious() {
  const byTime = (a, b) => modified(b) - modified(a);
  const here = filesIn(folder);
  return pick(here, isMerged).sort(byTime)[0] || pick(here, isOwnConfig).sort(byTime)[0] || '';
}

// Newest list that was not merged yet. Merged files carry the date of their list in the name.
async function newestList(downloads) {
  const merged = pick(filesIn(folder), isMerged).map(dateIn).sort().pop() || '';
  const all = pick([...filesIn(downloads), ...(path.resolve(downloads) === folder ? [] : filesIn(folder))], isList)
    .sort((a, b) => dateIn(b).localeCompare(dateIn(a)) || modified(b) - modified(a));
  const lists = all.filter(f => !dateIn(f) || dateIn(f) > merged);
  for (const file of lists) {
    try { await read(file); return { list: file, already: '' }; } catch { /* unreadable or not a rule list, try the next one */ }
  }
  return { list: '', already: all.find(f => dateIn(f) && dateIn(f) <= merged) || '' };
}

// Sends files to the Windows Recycle Bin and returns the ones that are still there.
function recycle(files) {
  const script = "Add-Type -AssemblyName Microsoft.VisualBasic; foreach ($f in ($env:SMH_RECYCLE | ConvertFrom-Json)) { " +
    "[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($f, 'OnlyErrorDialogs', 'SendToRecycleBin') }";
  require('child_process').spawnSync('powershell.exe', ['-NoProfile', '-Command', script], {
    env: { ...process.env, SMH_RECYCLE: JSON.stringify(files) }, stdio: 'ignore', windowsHide: true,
  });
  return files.filter(f => fs.existsSync(f));
}

// Unpacks the extras in memory, so a damaged zip stops the merge before anything is written.
async function readExtras(listFile) {
  const bytes = new Uint8Array(fs.readFileSync(listFile));
  if (!isZip(bytes)) return [];
  const files = zipFiles(bytes);
  const found = [];
  for (const extra of EXTRAS) {
    const file = files.find(f => extra.test(path.posix.basename(f.name)));
    if (file) found.push({ ...extra, file: path.join(folder, extra.dir, path.posix.basename(file.name)), data: await file.read() });
    else console.log('NOTE: no ' + extra.label + ' in this zip.');
  }
  return found;
}

async function merge(listFile, previousFile, keep) {
  if (!listFile) throw new Error('Choose the new Imagus zip or SMH_RULES file.');
  listFile = path.resolve(listFile);
  const list = await read(listFile);
  const previous = previousFile ? await read(path.resolve(previousFile)) : null;
  if (previousFile && /\.json$/i.test(previousFile) && !isHeaderEditorFile(previous)) {
    throw new Error(path.basename(previousFile) + ' is not a Header Editor file.');
  }

  const extras = await readExtras(listFile);
  const { output, notes, source } = build(list, previous, 'Imagus SMH');
  const before = filesIn(folder);
  const d = new Date();
  const two = n => String(n).padStart(2, '0');
  const outFile = path.join(folder, `HeaderEditor_MERGED_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}${dateIn(listFile) && '_list-' + dateIn(listFile)}.json`);
  fs.writeFileSync(outFile, JSON.stringify(output, null, '\t'), { flag: 'wx' });
  if (JSON.stringify(await read(outFile)) !== JSON.stringify(output)) {
    throw new Error('The merged file was not written correctly. Nothing was cleaned up.');
  }

  for (const extra of extras) {
    fs.mkdirSync(path.dirname(extra.file), { recursive: true });
    fs.writeFileSync(extra.file, extra.data);
  }

  if (dateIn(previousFile) && dateIn(listFile) && dateIn(listFile) < dateIn(previousFile)) {
    console.log('NOTE: this list is older than the one already in the previous file.\n');
  }
  notes.forEach(n => console.log('- ' + n));
  for (const kind of previous ? ['new', 'changed', 'kept'] : []) {
    const names = [...source].filter(([, k]) => k === kind).map(([r]) => r.name);
    if (names.length) console.log('\n' + kind.toUpperCase() + ': ' + names.join(', '));
  }

  // Clean up: the used list, plus used-up files next to the program. Elsewhere only the used list is touched.
  // Lists in this folder that look newer or have no date stay.
  if (!keep && process.platform === 'win32') {
    const usedUp = before.filter(f => {
      const name = path.basename(f);
      return isMerged(name) || isOwnConfig(name) || (isList(name) && dateIn(f) && dateIn(f) <= dateIn(listFile));
    });
    // In the subfolders, the version just extracted replaces the older ones.
    const oldExtras = extras.flatMap(e => pick(filesIn(path.dirname(e.file)), e.test).filter(f => f.toLowerCase() !== e.file.toLowerCase()));
    const files = [...new Set([listFile, ...usedUp, ...oldExtras])];
    const left = recycle(files);
    const names = list => list.map(f => path.basename(f)).join(', ');
    const gone = files.filter(f => !left.includes(f));
    if (gone.length) console.log('\nMoved to the Recycle Bin: ' + names(gone));
    if (left.length) console.log('\nCould not remove: ' + names(left));
  }
  for (const extra of extras) console.log('\nExtracted ' + extra.label + ':\n' + extra.file);
  console.log('\nImport this file in Header Editor:\n' + outFile);
}

(async () => {
  if (args.includes('--find')) {
    console.log(JSON.stringify({ ...await newestList(option('--find') || folder), previous: newestPrevious() }));
  } else {
    await merge(option('--list'), option('--previous'), args.includes('--keep'));
  }
})().catch(e => { console.log('ERROR: ' + e.message); process.exitCode = 1; });
