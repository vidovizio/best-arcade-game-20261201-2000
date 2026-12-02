import { cpSync, existsSync, mkdirSync, writeFileSync, lstatSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

/** Directory this script lives in (derived from import.meta.url, not process.cwd()). */
const scriptDir = fileURLToPath(new URL('.', import.meta.url));

/** Output root: MAKEFUN_OUTPUT_DIR if set, otherwise /output. */
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Ensure output directory exists. */
mkdirSync(outputRoot, { recursive: true });

/** Copy game/ and screenshots/ from beside this file into the output root. */
cpSync(join(scriptDir, 'game'), join(outputRoot, 'game'), { recursive: true });

if (existsSync(join(scriptDir, 'screenshots'))) {
  mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
  cpSync(join(scriptDir, 'screenshots'), join(outputRoot, 'screenshots'), { recursive: true });
}

/** Caps matching the scorer's gate.json (only text_max_bytes shapes bytes; others only refuse). */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Build and write dossier.json. On refusal, print all findings and exit non-zero. */
try {
  writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;

  // Collect every refusal buildDossier would make (it stops at the first).
  const findings = collectRefusals(outputRoot, 'game', caps);
  const lines = [
    `main.ts: dossier.json not written — buildDossier refuses this entry (${findings.length} reason${findings.length === 1 ? '' : 's'}):`,
    ...findings.map((f) => `  ${f}`),
    `(buildDossier stopped at the first: ${err.message})`,
  ];
  console.error(lines.join('\n'));
  process.exitCode = 1;
}

/**
 * Walk the entry directory exactly as buildDossier does and list every cap violation.
 * This mirrors the scorer's checks so local runs show the same failures the grader would.
 */
function collectRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const out: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');

  const capValue = (key: 'game_max_files' | 'game_max_bytes' | 'game_path_max_bytes'): number => {
    const v = (caps as Record<string, unknown>)[key];
    return typeof v === 'number' ? v : (key === 'game_path_max_bytes' ? 1000 : Infinity);
  };

  const maxEntries = capValue('game_max_files');
  const maxTreeBytes = capValue('game_max_bytes');
  const maxPathBytes = capValue('game_path_max_bytes');

  const isDir = (p: string) => {
    try { return lstatSync(p).isDirectory(); } catch { return false; }
  };

  const listDir = (p: string, shown: string) => {
    try { return readdirSync(p, { withFileTypes: true }); }
    catch { out.push(`dossier: ${shown} cannot be read`); return []; }
  };

  // --- game/ tree walk ---
  const treeRoot = join(dir, root);
  const files: { path: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const longPaths: string[] = [];
  const underRoot = new Map<string, number>();
  let totalEntries = 0;

  if (!isDir(treeRoot)) {
    out.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const entries = listDir(rel === '' ? treeRoot : join(treeRoot, rel), rel === '' ? `${root}/` : `${root}/${rel}/`);
      for (const e of entries) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
        totalEntries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeRoot, path));
        if (st.isDirectory()) { dirs.push(path); stack.push(path); }
        else if (st.isFile()) files.push({ path, bytes: st.size });
        else out.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') underRoot.set(top, (underRoot.get(top) ?? 0) + 1);
      }
    }
    out.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) out.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under ${root}/ over ${fmt(maxPathBytes)} bytes`);

    if (totalEntries > maxEntries) {
      const topDirs = [...underRoot].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, cnt]) => `${root}/${top}/ (${fmt(cnt)})`);
      out.push(`dossier cap: ${root}/ has ${fmt(totalEntries)} files and directories (max ${fmt(maxEntries)})${topDirs.length ? `; the most in ${topDirs.join(', ')}` : ''}`);
    }

    const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
    if (totalBytes > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map(f => `${root}/${f.path} (${fmt(f.bytes)} bytes)`);
      out.push(`dossier cap: ${root}/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }

    const indexFile = files.find(f => f.path === 'index.html');
    if (dirs.includes('index.html')) out.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (!indexFile) out.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (indexFile.bytes > 1048576) out.push(`dossier cap: ${root}/index.html is ${fmt(indexFile.bytes)} bytes (max 1,048,576)`);
  }

  // --- screenshots/ checks ---
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? 8, 8);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? 4194304, 4194304);

  if (!isDir(shotsDir)) out.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listDir(shotsDir, 'screenshots/')
      .filter(e => e.isFile() && !e.name.startsWith('.'))
      .map(e => e.name)
      .sort();
    if (shots.length === 0) out.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) out.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);

    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) out.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) out.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(pngSig) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        out.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }

  return out;
}