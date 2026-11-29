// Lantern Clash — make.fun entry hand-in script (Node 22, standard library only).
// Copies game/ and screenshots/ into /output (or $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json using the unmodified make.fun dossier builder under vendor/makefun-game.ts.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  writeFileSync,
} from 'node:fs';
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

const REPO_DIR = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryAssets(repoRoot: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(targetDir, 'game'), { recursive: true });

  const destShots = join(targetDir, 'screenshots');
  mkdirSync(destShots, { recursive: true });
  const srcShots = join(repoRoot, 'screenshots');
  if (existsSync(srcShots)) {
    cpSync(srcShots, destShots, { recursive: true });
  }
}

function isPngOrJpegHeader(filePath: string): boolean {
  const header = Buffer.alloc(8);
  const fd = openSync(filePath, 'r');
  try {
    readSync(fd, header, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng = header.equals(pngSig);
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  return isPng || isJpeg;
}

function collectGateDiagnostics(outputDir: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  const fmt = (num: number): string => num.toLocaleString('en-US');

  const gameRoot = join(outputDir, 'game');
  let hasGameDir = false;
  try {
    hasGameDir = lstatSync(gameRoot).isDirectory();
  } catch {
    hasGameDir = false;
  }

  if (!hasGameDir) {
    issues.push('game/ is missing or is not a directory.');
  } else {
    const maxEntries = caps.game_max_files ?? Infinity;
    const maxBytes = caps.game_max_bytes ?? Infinity;
    const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
    const stack = [''];
    let entryCount = 0;
    let totalBytes = 0;
    let indexSize: number | null = null;
    let indexIsDir = false;

    while (stack.length > 0) {
      const relDir = stack.pop()!;
      const absDir = relDir === '' ? gameRoot : join(gameRoot, relDir);
      for (const entry of readdirSync(absDir, { withFileTypes: true })) {
        const relPath = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
        const pathLen = Buffer.byteLength(relPath, 'utf8');
        if (pathLen > maxPathBytes) {
          issues.push(`game/${relPath} path length is ${fmt(pathLen)} bytes (max ${fmt(maxPathBytes)}).`);
        }
        entryCount += 1;
        const stat = lstatSync(join(gameRoot, relPath));
        if (stat.isDirectory()) {
          if (relPath === 'index.html') indexIsDir = true;
          stack.push(relPath);
        } else if (stat.isFile()) {
          totalBytes += stat.size;
          if (relPath === 'index.html') indexSize = stat.size;
        } else {
          issues.push(`game/${relPath} is a symlink or special file; only plain files and directories are allowed.`);
        }
      }
    }

    if (entryCount > maxEntries) {
      issues.push(`game/ contains ${fmt(entryCount)} files and directories (max ${fmt(maxEntries)}).`);
    }
    if (totalBytes > maxBytes) {
      issues.push(`game/ totals ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)}).`);
    }
    if (indexIsDir) {
      issues.push('game/index.html is a directory instead of a file.');
    } else if (indexSize === null) {
      issues.push('game/index.html is missing.');
    } else if (indexSize > INDEX_HTML_MAX_BYTES) {
      issues.push(`game/index.html is ${fmt(indexSize)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)}).`);
    }
  }

  const shotsRoot = join(outputDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  let hasShotsDir = false;
  try {
    hasShotsDir = lstatSync(shotsRoot).isDirectory();
  } catch {
    hasShotsDir = false;
  }

  if (!hasShotsDir) {
    issues.push('screenshots/ is missing or is not a directory.');
  } else {
    const names = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();

    if (names.length === 0) {
      issues.push('screenshots/ contains no image files (3 to 4 PNG or JPEG screenshots are required).');
    }
    if (names.length > maxShots) {
      issues.push(`screenshots/ contains ${fmt(names.length)} files (max ${fmt(maxShots)}).`);
    }
    for (const name of names) {
      const fullPath = join(shotsRoot, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`screenshots/${name} has an invalid filename.`);
      }
      const size = lstatSync(fullPath).size;
      if (size > maxShotBytes) {
        issues.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)}).`);
      }
      if (!isPngOrJpegHeader(fullPath)) {
        issues.push(`screenshots/${name} is not a valid PNG or JPEG image.`);
      }
    }
  }

  return issues;
}

function run(): void {
  copyEntryAssets(REPO_DIR, OUTPUT_DIR);
  try {
    const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const diagnostics = collectGateDiagnostics(OUTPUT_DIR, GATE_CAPS);
    console.error('Lantern Clash buildDossier failed:');
    for (const line of diagnostics) {
      console.error(`  - ${line}`);
    }
    console.error(`  (${err.message})`);
    process.exitCode = 1;
  }
}

run();
