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

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(rootDir, 'screenshots'))) cpSync(join(rootDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes
// the bytes; the others refuse an entry the scorer would refuse (more than
// 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files, in all, or a path under game/ over 1000 bytes: game/
// counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// The gate (not buildDossier) also refuses a shot whose long side is over
// 1280 or whose short side is under 480: check that first, before any
// dossier is written, so a bad shot fails here and not at submission.
const sizeProblems = sizeRefusals(outDir);
if (sizeProblems.length > 0) {
  console.error([
    `main.ts: no dossier.json written: the screenshots break the gate's size rule (${sizeProblems.length === 1 ? '1 reason' : `${sizeProblems.length} reasons`}):`,
    ...sizeProblems.map((line) => `  ${line}`),
  ].join('\n'));
  process.exitCode = 1;
} else {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, dossierCaps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; print every one, each path
    // with the cap it is over, and exit 1. The grader keeps a run's output
    // from you, so a local run (above) is where you read this before you submit.
    console.error(refusalText(outDir, dossierCaps, err));
    process.exitCode = 1;
  }
}

// ---- dossier refusals: every refusal buildDossier would make, one line each ----

type DirEntry = { rel: string; bytes: number; dir: boolean; special: boolean };

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Walk `root` depth-first, collecting every entry with its size and kind. */
function walkDir(root: string): { found: DirEntry[]; unread: string[] } {
  const found: DirEntry[] = [];
  const unread: string[] = [];
  const pending = [''];
  while (pending.length > 0) {
    const relPath = pending.pop()!;
    const fullPath = relPath === '' ? root : join(root, relPath);
    let items;
    try {
      items = readdirSync(fullPath, { withFileTypes: true });
    } catch {
      unread.push(relPath === '' ? 'game/' : `game/${relPath}/`);
      continue;
    }
    for (const e of items) {
      const itemPath = relPath === '' ? e.name : `${relPath}/${e.name}`;
      const info = lstatSync(join(root, itemPath));
      if (info.isDirectory()) {
        found.push({ rel: itemPath, bytes: 0, dir: true, special: false });
        pending.push(itemPath);
      } else if (info.isFile()) {
        found.push({ rel: itemPath, bytes: info.size, dir: false, special: false });
      } else {
        found.push({ rel: itemPath, bytes: 0, dir: false, special: true });
      }
    }
  }
  return { found, unread };
}

function looksLikeImage(path: string): boolean {
  const prefix = readHead(path);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return prefix.subarray(0, 8).equals(pngMagic) || (prefix[0] === 0xff && prefix[1] === 0xd8 && prefix[2] === 0xff);
}

/** First bytes of a screenshot, for its magic and its dimensions. */
function readHead(path: string): Buffer {
  const prefix = Buffer.alloc(65536);
  const fd = openSync(path, 'r');
  try {
    const bytesRead = readSync(fd, prefix, 0, prefix.length, 0);
    return prefix.subarray(0, bytesRead);
  } finally {
    closeSync(fd);
  }
}

/**
 * A screenshot's pixel dimensions, or null when they cannot be read.
 * PNG: the IHDR chunk carries width then height. JPEG: the first start-of-frame
 * segment (SOF0/SOF1/SOF2) carries height then width.
 */
function imageSize(path: string): { width: number; height: number } | null {
  const prefix = readHead(path);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (prefix.length >= 24 && prefix.subarray(0, 8).equals(pngMagic)) {
    return { width: prefix.readUInt32BE(16), height: prefix.readUInt32BE(20) };
  }
  if (prefix.length >= 2 && prefix[0] === 0xff && prefix[1] === 0xd8) {
    let i = 2;
    while (i + 9 < prefix.length) {
      if (prefix[i] !== 0xff) { i += 1; continue; }
      const marker = prefix[i + 1]!;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const length = prefix.readUInt16BE(i + 2);
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { width: prefix.readUInt16BE(i + 7), height: prefix.readUInt16BE(i + 5) };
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
function sizeRefusals(dir: string): string[] {
  const issues: string[] = [];
  const shotsFolder = join(dir, 'screenshots');
  if (!isDirectory(shotsFolder)) return issues;
  let files: string[];
  try {
    files = readdirSync(shotsFolder, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return issues;
  }
  for (const file of files) {
    const size = imageSize(join(shotsFolder, file));
    if (!size) continue;
    const longSide = Math.max(size.width, size.height);
    const shortSide = Math.min(size.width, size.height);
    if (longSide > 1280 || shortSide < 480) {
      issues.push(`dossier cap: screenshots/${file} is ${size.width}x${size.height} (long side max 1280, short side min 480)`);
    }
  }
  return issues;
}

/**
 * Every refusal buildDossier would make of `dir` under `dossierCaps`, one line
 * each, where buildDossier itself stops at the first: a cap
 * (`dossier cap:`) with the path over it and what was measured, a count or
 * bytes, or another rule a file breaks (`dossier:`). It reads only
 * directory listings and each screenshot's first 8 bytes.
 */
function allRefusals(dir: string, dossierCaps: DossierCaps): string[] {
  const issues: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files and directories only, within the caps.
  const gameDir = join(dir, 'game');
  if (!isDirectory(gameDir)) {
    issues.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const { found, unread } = walkDir(gameDir);
    for (const u of unread) issues.push(`dossier: ${u} cannot be read`);
    const overlong = found.filter((e) => Buffer.byteLength(e.rel) > (dossierCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES));
    for (const e of overlong.slice(0, 5)) {
      issues.push(`dossier cap: game/${e.rel} is a path of ${fmt(Buffer.byteLength(e.rel))} bytes (max ${fmt(dossierCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`);
    }
    if (overlong.length > 5) issues.push(`dossier cap: ... and ${fmt(overlong.length - 5)} more paths under game/ over ${fmt(dossierCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes`);
    for (const e of found) {
      if (e.special) issues.push(`dossier: game/${e.rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
    if (found.length > (dossierCaps.game_max_files ?? Infinity)) {
      const perFolder = new Map<string, number>();
      for (const e of found) perFolder.set(e.rel.split('/')[0]!, (perFolder.get(e.rel.split('/')[0]!) ?? 0) + 1);
      const topFolders = [...perFolder].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([folder, count]) => `game/${folder}/ (${fmt(count)})`);
      issues.push(`dossier cap: game/ has ${fmt(found.length)} files and directories (max ${fmt(dossierCaps.game_max_files!)})${topFolders.length > 0 ? `; the most in ${topFolders.join(', ')}` : ''}`);
    }
    const byteTotal = found.reduce((sum, e) => sum + e.bytes, 0);
    if (byteTotal > (dossierCaps.game_max_bytes ?? Infinity)) {
      const biggest = [...found].filter((e) => !e.dir).sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((e) => `game/${e.rel} (${fmt(e.bytes)} bytes)`);
      issues.push(`dossier cap: game/'s files come to ${fmt(byteTotal)} bytes (max ${fmt(dossierCaps.game_max_bytes!)}); the largest: ${biggest.join(', ')}`);
    }
    const indexEntry = found.find((e) => e.rel === 'index.html');
    if (found.some((e) => e.rel === 'index.html' && e.dir)) issues.push('dossier: game/index.html is a directory, not the page');
    else if (indexEntry === undefined) issues.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (indexEntry.bytes > INDEX_HTML_MAX_BYTES) issues.push(`dossier cap: game/index.html is ${fmt(indexEntry.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsFolder = join(dir, 'screenshots');
  const shotLimit = Math.min(dossierCaps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotByteLimit = Math.min(dossierCaps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsFolder)) {
    issues.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let files: string[];
    try {
      files = readdirSync(shotsFolder, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      issues.push('dossier: screenshots/ cannot be read');
      files = [];
    }
    if (files.length === 0) issues.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (files.length > shotLimit) issues.push(`dossier cap: screenshots/ has ${fmt(files.length)} files (max ${fmt(shotLimit)}): ${files.join(', ')}`);
    for (const file of files) {
      const shotPath = join(shotsFolder, file);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(file)) issues.push(`dossier: screenshots/${file}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(shotPath).size;
      if (bytes > shotByteLimit) issues.push(`dossier cap: screenshots/${file} is ${fmt(bytes)} bytes (max ${fmt(shotByteLimit)})`);
      if (!looksLikeImage(shotPath)) issues.push(`dossier: screenshots/${file} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return issues;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal allRefusals finds, then buildDossier's own words. */
function refusalText(dir: string, dossierCaps: DossierCaps, err: Error): string {
  let issues: string[] = [];
  try {
    issues = allRefusals(dir, dossierCaps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (issues.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${issues.length === 1 ? '1 reason' : `${issues.length} reasons`}):`,
    ...issues.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
