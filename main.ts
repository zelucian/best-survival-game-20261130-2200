// Emberfall — Survive the Ashen Vale, hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Serve it locally with any static server rooted at game/, then open
// game/index.html in desktop Chrome.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files, in all, or a path under game/ over 1000 bytes: game/
// counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The gate (not buildDossier) also refuses a shot whose long side is over
// 1280 or whose short side is under 480: check that first, before any
// dossier is written, so a bad shot fails here and not at submission.
const dimensionProblems = dimensionRefusals(out);
if (dimensionProblems.length > 0) {
  console.error([
    `main.ts: no dossier.json written: the screenshots break the gate's size rule (${dimensionProblems.length === 1 ? '1 reason' : `${dimensionProblems.length} reasons`}):`,
    ...dimensionProblems.map((line) => `  ${line}`),
  ].join('\n'));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; print every one, each path
    // with the cap it is over, and exit 1. The grader keeps a run's output
    // from you, so a local run (above) is where you read this before you submit.
    console.error(refusalReport(out, caps, err));
    process.exitCode = 1;
  }
}

// ---- dossier refusals: every refusal buildDossier would make, one line each ----

type TreeEntry = { rel: string; bytes: number; dir: boolean; special: boolean };

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Walk `root` depth-first, collecting every entry with its size and kind. */
function walkTree(root: string): { entries: TreeEntry[]; unreadable: string[] } {
  const entries: TreeEntry[] = [];
  const unreadable: string[] = [];
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dirPath = rel === '' ? root : join(root, rel);
    let listing;
    try {
      listing = readdirSync(dirPath, { withFileTypes: true });
    } catch {
      unreadable.push(rel === '' ? 'game/' : `game/${rel}/`);
      continue;
    }
    for (const e of listing) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const st = lstatSync(join(root, path));
      if (st.isDirectory()) {
        entries.push({ rel: path, bytes: 0, dir: true, special: false });
        stack.push(path);
      } else if (st.isFile()) {
        entries.push({ rel: path, bytes: st.size, dir: false, special: false });
      } else {
        entries.push({ rel: path, bytes: 0, dir: false, special: true });
      }
    }
  }
  return { entries, unreadable };
}

function shotIsImage(path: string): boolean {
  const head = readShotHead(path);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.subarray(0, 8).equals(png) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

/** First bytes of a screenshot, for its magic and its dimensions. */
function readShotHead(path: string): Buffer {
  const head = Buffer.alloc(65536);
  const fd = openSync(path, 'r');
  try {
    const read = readSync(fd, head, 0, head.length, 0);
    return head.subarray(0, read);
  } finally {
    closeSync(fd);
  }
}

/**
 * A screenshot's pixel dimensions, or null when they cannot be read.
 * PNG: the IHDR chunk carries width then height. JPEG: the first start-of-frame
 * segment (SOF0/SOF1/SOF2) carries height then width.
 */
function shotDimensions(path: string): { width: number; height: number } | null {
  const head = readShotHead(path);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (head.length >= 24 && head.subarray(0, 8).equals(png)) {
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  }
  if (head.length >= 2 && head[0] === 0xff && head[1] === 0xd8) {
    let i = 2;
    while (i + 9 < head.length) {
      if (head[i] !== 0xff) { i += 1; continue; }
      const marker = head[i + 1]!;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const length = head.readUInt16BE(i + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { width: head.readUInt16BE(i + 7), height: head.readUInt16BE(i + 5) };
      }
      i += 2 + length;
    }
  }
  return null;
}

/**
 * The gate's screenshot-size rule, which buildDossier does not check: every
 * shot's long side at most 1280 and short side at least 480 pixels. One
 * line per offending shot, in name order, as the gate would refuse it.
 */
function dimensionRefusals(dir: string): string[] {
  const found: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) return found;
  let shots: string[];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return found;
  }
  for (const name of shots) {
    const dims = shotDimensions(join(shotsDir, name));
    if (!dims) continue;
    const long = Math.max(dims.width, dims.height);
    const short = Math.min(dims.width, dims.height);
    if (long > 1280 || short < 480) {
      found.push(`dossier cap: screenshots/${name} is ${dims.width}x${dims.height} (long side max 1280, short side min 480)`);
    }
  }
  return found;
}

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line
 * each, where buildDossier itself stops at the first: a cap
 * (`dossier cap:`) with the path over it and what was measured, a count or
 * bytes, or another rule a file breaks (`dossier:`). It reads only
 * directory listings and each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files and directories only, within the caps.
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const { entries, unreadable } = walkTree(gameDir);
    for (const u of unreadable) found.push(`dossier: ${u} cannot be read`);
    const longPaths = entries.filter((e) => Buffer.byteLength(e.rel) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES));
    for (const e of longPaths.slice(0, 5)) {
      found.push(`dossier cap: game/${e.rel} is a path of ${n(Buffer.byteLength(e.rel))} bytes (max ${n(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
    }
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under game/ over ${n(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes`);
    for (const e of entries) {
      if (e.special) found.push(`dossier: game/${e.rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
    if (entries.length > (caps.game_max_files ?? Infinity)) {
      const tops = new Map<string, number>();
      for (const e of entries) tops.set(e.rel.split('/')[0]!, (tops.get(e.rel.split('/')[0]!) ?? 0) + 1);
      const most = [...tops].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${n(count)})`);
      found.push(`dossier cap: game/ has ${n(entries.length)} files and directories (max ${n(caps.game_max_files!)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = entries.reduce((sum, e) => sum + e.bytes, 0);
    if (total > (caps.game_max_bytes ?? Infinity)) {
      const largest = [...entries].filter((e) => !e.dir).sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((e) => `game/${e.rel} (${n(e.bytes)} bytes)`);
      found.push(`dossier cap: game/'s files come to ${n(total)} bytes (max ${n(caps.game_max_bytes!)}); the largest: ${largest.join(', ')}`);
    }
    const index = entries.find((e) => e.rel === 'index.html');
    if (entries.some((e) => e.rel === 'index.html' && e.dir)) found.push('dossier: game/index.html is a directory, not the page');
    else if (index === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let shots: string[];
    try {
      shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      found.push('dossier: screenshots/ cannot be read');
      shots = [];
    }
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      if (!shotIsImage(path)) found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
