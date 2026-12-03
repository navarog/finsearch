// Every font file the site ships must be credited with an open licence and its checksum, every
// @font-face must point at a file that exists, every font family the code names must be defined,
// and no stylesheet or font may come from another host. Run with `npm run test:data`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CREDITS = path.join(root, 'src/assets/fonts/README.md');
const FONT_EXT = /\.(ttf|otf|woff2?|eot)$/i;
// Licences that allow the files to sit in a public repository and be served to every visitor.
const ALLOWED = new Set(['OFL-1.1', 'Apache-2.0', 'CC-BY-4.0', 'CC0-1.0']);
// These two require their full text to travel with the font.
const NEEDS_TEXT = new Set(['OFL-1.1', 'Apache-2.0']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'build', 'dist', '.git', '.angular'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = ['src', 'public'].filter(d => fs.existsSync(path.join(root, d))).flatMap(d => walk(path.join(root, d)));
const rel = p => path.relative(root, p).split(path.sep).join('/');
// Build tools and test scripts set text too (link-preview pictures, reports), so the family check reads them as well.
const codeFiles = [...files, ...['tools', 'scripts', 'e2e'].filter(d => fs.existsSync(path.join(root, d))).flatMap(d => walk(path.join(root, d)))];

// Rows of the credits table: | `file` | font | designer | licence | `licence file` | source | package | `sha-256` |
function credits() {
  const rows = [];
  for (const line of fs.readFileSync(CREDITS, 'utf8').split('\n')) {
    const cells = line.split('|').slice(1, -1).map(c => c.trim());
    if (cells.length < 6 || !cells[0].startsWith('`')) continue;
    const [file, font, designer, licence, licenceFile, source, pkg = '', sha256 = ''] = cells.map(c => c.replace(/`/g, ''));
    rows.push({ file, font, designer, licence, licenceFile, source, pkg, sha256 });
  }
  return rows;
}

test('every font file in the repository is credited with an allowed licence', () => {
  const byFile = new Map(credits().map(r => [r.file, r]));
  const fonts = files.filter(f => FONT_EXT.test(f));
  assert.ok(fonts.length > 0, 'no font files found');
  for (const f of fonts) {
    const row = byFile.get(path.basename(f));
    assert.ok(row, `${rel(f)} is not listed in src/assets/fonts/README.md`);
    assert.ok(ALLOWED.has(row.licence), `${rel(f)}: licence "${row.licence}" is not one of ${[...ALLOWED].join(', ')}`);
    assert.ok(row.designer && row.source.startsWith('http'), `${rel(f)}: designer and source URL are required`);
    if (NEEDS_TEXT.has(row.licence)) {
      assert.ok(row.licenceFile && fs.existsSync(path.join(path.dirname(CREDITS), row.licenceFile)),
        `${rel(f)}: ${row.licence} needs its licence text next to the font (${row.licenceFile || 'none given'})`);
    }
  }
});

test('every credited font file exists', () => {
  for (const r of credits()) {
    assert.ok(fs.existsSync(path.join(path.dirname(CREDITS), r.file)), `credited ${r.file} is not in src/assets/fonts`);
  }
});

test('every credited font file has the SHA-256 the table gives', () => {
  for (const r of credits()) {
    assert.match(r.sha256, /^[0-9a-f]{64}$/, `${r.file}: the SHA-256 column must hold the file's checksum`);
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(path.dirname(CREDITS), r.file))).digest('hex');
    assert.equal(actual, r.sha256, `${r.file} is not the file the table describes; update the row with its source`);
  }
});

// The site serves its own fonts, so a visit asks no other host for a stylesheet or a font. Any
// address with a scheme or starting with // is another host; %PUBLIC_URL% and relative paths are ours.
const EXTERNAL = /^\s*(['"]?)\s*(https?:)?\/\//i;
const FONT_HOSTS = /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.bunny\.net|fast\.fonts\.net/i;
// <link rel> values that make the browser fetch from, or connect to, the address in href.
const FETCHING_RELS = /\b(stylesheet|preload|prefetch|preconnect|dns-prefetch|modulepreload)\b/i;

test('no stylesheet, @import, @font-face or font host comes from another site', () => {
  const sources = files.filter(f => /\.(s?css|[cm]?jsx?|tsx?|html?)$/.test(f));
  const found = [];
  for (const f of sources) {
    const raw = fs.readFileSync(f, 'utf8');
    const t = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const tag of t.match(/<link\b[^>]*>/gi) || []) {
      const linkRel = tag.match(/\brel\s*=\s*(['"]?)([^'">]*)\1/i)?.[2] || '';
      const href = tag.match(/\bhref\s*=\s*(['"]?)([^'"\s>]*)\1/i)?.[2] || '';
      if (FETCHING_RELS.test(linkRel) && EXTERNAL.test(href)) found.push(`${rel(f)}: <link rel="${linkRel}" href="${href}">`);
    }
    for (const m of t.matchAll(/@import\s+(?:url\()?\s*(['"]?)([^'")\s;]+)/g)) {
      if (EXTERNAL.test(m[2])) found.push(`${rel(f)}: @import ${m[2]}`);
    }
    for (const block of t.match(/@font-face\s*\{[^}]*\}/g) || []) {
      for (const m of block.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
        if (EXTERNAL.test(m[2])) found.push(`${rel(f)}: @font-face url(${m[2]})`);
      }
    }
    for (const m of raw.matchAll(new RegExp(FONT_HOSTS.source, 'gi'))) found.push(`${rel(f)}: names the font host ${m[0]}`);
  }
  assert.deepEqual(found, [], 'stylesheets and fonts must be files of this site (see src/assets/fonts/README.md)');
});

test('every @font-face source exists and woff2 files are real WOFF2', () => {
  const sheets = files.filter(f => /\.(s?css)$/.test(f));
  let faces = 0;
  for (const sheet of sheets) {
    const css = fs.readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const block of css.match(/@font-face\s*\{[^}]*\}/g) || []) {
      faces++;
      const urls = [...block.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map(m => m[2].replace(/\\(.)/g, '$1'));
      assert.ok(urls.length, `${rel(sheet)}: @font-face without a url()`);
      for (const u of urls) {
        assert.ok(!/^(https?:)?\/\//.test(u), `${rel(sheet)}: ${u} is an external font request`);
        const target = path.resolve(path.dirname(sheet), u);
        assert.ok(fs.existsSync(target), `${rel(sheet)}: ${u} does not exist`);
        if (/\.woff2$/i.test(u)) assert.equal(fs.readFileSync(target).subarray(0, 4).toString('latin1'), 'wOF2', `${u} is not a WOFF2 file`);
      }
    }
  }
  assert.ok(faces > 0, 'no @font-face rules found');
});

// Families that are not defined here but are fine to name: generic families, CSS keywords, and
// common system fonts used as fallbacks.
const SYSTEM = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'inherit', 'initial',
  'unset', 'revert', 'helvetica', 'helvetica neue', 'arial', 'roboto', 'menlo', 'monaco', 'consolas', 'courier new',
  'source-code-pro', 'apple-system', '-apple-system', 'blinkmacsystemfont', 'segoe ui']);

test('every font family the code names is defined in an @font-face or is a system font', () => {
  const defined = new Set();
  const sources = codeFiles.filter(f => /\.(s?css|[cm]?jsx?|tsx?|html)$/.test(f) && !/\.test\./.test(f));
  const text = new Map(sources.map(f => [f, fs.readFileSync(f, 'utf8')]));
  for (const [, t] of text) {
    for (const block of t.match(/@font-face\s*\{[^}]*\}/g) || []) {
      const m = block.match(/font-family\s*:\s*([^;]+);/);
      if (m) defined.add(m[1].trim().replace(/^['"]|['"]$/g, '').toLowerCase());
    }
  }
  const unknown = [];
  for (const [f, t] of text) {
    const values = [
      ...[...t.matchAll(/(?<![\w$-])font-family\s*:\s*([^;{}]+)/g)].map(m => m[1]),
      ...[...t.matchAll(/fontFamily\s*:\s*(['"`])(.*?)\1/g)].map(m => m[2]),
    ];
    for (const v of values) {
      if (/[$#{]|var\(/.test(v)) continue; // Sass variables and custom properties are resolved elsewhere
      for (const name of v.split(',').map(x => x.trim().replace(/^['"]|['"]$/g, '').toLowerCase()).filter(Boolean)) {
        if (!defined.has(name) && !SYSTEM.has(name)) unknown.push(`${rel(f)}: ${name}`);
      }
    }
  }
  assert.deepEqual([...new Set(unknown)], [], 'font families with no @font-face and no system font');
});
