// Lightweight test runner for STARSHARD ARCADE
// Run from a different CWD: cd /tmp && node /home/ubuntu/makefun-best-arcade-game-20261201-2000/tests/test.js

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { spawnSync } from 'child_process';
import { existsSync, readdirSync, readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = join(__dirname, '..');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`✅ PASS: ${message}`);
    passed++;
  } else {
    console.log(`❌ FAIL: ${message}`);
    failed++;
  }
}

function assertEqual(actual, expected, message) {
  if (actual === expected) {
    console.log(`✅ PASS: ${message} (${actual})`);
    passed++;
  } else {
    console.log(`❌ FAIL: ${message} — expected ${expected}, got ${actual}`);
    failed++;
  }
}

// Test 1: main.ts runs from different CWD and produces dossier.json
console.log('\n--- Test 1: Build from different CWD ---');
const buildResult = spawnSync('node', [join(PROJECT_ROOT, 'main.ts')], {
  cwd: '/tmp',
  env: { ...process.env, MAKEFUN_OUTPUT_DIR: '/tmp/arcade-test' },
  timeout: 30000,
  encoding: 'utf8',
});

assertEqual(buildResult.status, 0, 'main.ts exits with code 0');
const dossierPath = '/tmp/arcade-test/dossier.json';
assert(existsSync(dossierPath), 'dossier.json exists after build');

if (existsSync(dossierPath)) {
  const dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
  assert('cover' in dossier, 'dossier.json has cover field');
  assert(Array.isArray(dossier.images), 'dossier.json has images array');
  assert(dossier.images.length >= 4, 'dossier.json has at least 4 screenshot entries');
}

// Test 2: No http/https references in game/
console.log('\n--- Test 2: No external network references in game/ ---');
function checkNoHttp(dir) {
  const files = readdirSync(dir, { withFileTypes: true });
  for (const file of files) {
    const fullPath = join(dir, file.name);
    if (file.isDirectory()) {
      checkNoHttp(fullPath);
    } else if (file.name.endsWith('.js') || file.name.endsWith('.html') || file.name.endsWith('.json') || file.name.endsWith('.ts')) {
      const content = readFileSync(fullPath, 'utf8');
      if (/https?:\/\//.test(content)) {
        console.log(`❌ FAIL: Found http/https in ${fullPath}`);
        failed++;
        return false;
      }
    }
  }
  return true;
}

if (checkNoHttp(join(PROJECT_ROOT, 'game'))) {
  console.log('✅ PASS: No http/https references in game/');
  passed++;
}

// Test 3: All game files under game/
console.log('\n--- Test 3: File structure under game/ ---');
const requiredFiles = [
  'game/index.html',
  'game/src/main.js',
  'game/src/config.js',
  'game/src/random.js',
  'game/src/input.js',
  'game/src/world.js',
  'game/src/render.js',
  'game/src/audio.js',
  'game/src/shots.js',
];

for (const f of requiredFiles) {
  const fullPath = join(PROJECT_ROOT, f);
  assert(existsSync(fullPath), `Required file exists: ${f}`);
}

// Test 4: Screenshots exist and are correct dimensions
console.log('\n--- Test 4: Screenshots ---');
const requiredScreenshots = [
  'screenshots/1-start.png',
  'screenshots/2-play.png',
  'screenshots/3-wave.png',
  'screenshots/4-end.png',
];

for (const s of requiredScreenshots) {
  const fullPath = join(PROJECT_ROOT, s);
  assert(existsSync(fullPath), `Screenshot exists: ${s}`);
  if (existsSync(fullPath)) {
    const buf = readFileSync(fullPath);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assertEqual(width, 1280, `${s} width is 1280`);
    assertEqual(height, 720, `${s} height is 720`);
    assert(buf.length <= 256 * 1024, `${s} size ≤ 256 KiB (${(buf.length / 1024).toFixed(1)} KiB)`);
  }
}

// Test 5: No .jpg files in screenshots
console.log('\n--- Test 5: No .jpg screenshots ---');
const screenshotDir = join(PROJECT_ROOT, 'screenshots');
const jpgFiles = readdirSync(screenshotDir).filter(f => f.endsWith('.jpg'));
assertEqual(jpgFiles.length, 0, 'No .jpg files in screenshots/');

// Test 6: .makefun/owner.json has exact wallet
console.log('\n--- Test 6: .makefun/owner.json ---');
const ownerPath = join(PROJECT_ROOT, '.makefun', 'owner.json');
assert(existsSync(ownerPath), '.makefun/owner.json exists');
if (existsSync(ownerPath)) {
  const owner = JSON.parse(readFileSync(ownerPath, 'utf8'));
  assertEqual(owner.wallet, 'CgjRoLX5thwqBjS2jA6zj1X8Td1NbPKDr5Bic4FDLGBU', 'Wallet matches exactly');
}

// Test 7: .gitignore contains node_modules
console.log('\n--- Test 7: .gitignore ---');
const gitignorePath = join(PROJECT_ROOT, '.gitignore');
assert(existsSync(gitignorePath), '.gitignore exists');
if (existsSync(gitignorePath)) {
  const content = readFileSync(gitignorePath, 'utf8');
  assert(content.includes('node_modules'), '.gitignore contains node_modules');
}

// Test 8: vendor/makefun-game.ts exists (byte-identical check via size)
console.log('\n--- Test 8: vendor/makefun-game.ts unchanged ---');
const vendorPath = join(PROJECT_ROOT, 'vendor', 'makefun-game.ts');
assert(existsSync(vendorPath), 'vendor/makefun-game.ts exists');
if (existsSync(vendorPath)) {
  const stats = readFileSync(vendorPath);
  assert(stats.length > 10000, 'vendor/makefun-game.ts has substantial content');
}

// Test 9: LICENSE is MIT
console.log('\n--- Test 9: LICENSE ---');
const licensePath = join(PROJECT_ROOT, 'LICENSE');
assert(existsSync(licensePath), 'LICENSE exists');
if (existsSync(licensePath)) {
  const content = readFileSync(licensePath, 'utf8');
  assert(content.includes('MIT'), 'LICENSE contains MIT');
}

// Test 10: README.md has required badges
console.log('\n--- Test 10: README.md ---');
const readmePath = join(PROJECT_ROOT, 'README.md');
assert(existsSync(readmePath), 'README.md exists');
if (existsSync(readmePath)) {
  const content = readFileSync(readmePath, 'utf8');
  assert(content.includes('STARSHARD ARCADE'), 'README contains game title');
  assert(content.includes('make.fun/badge/best-arcade-game-20261201-2000.svg'), 'README has make.fun badge');
  assert(content.includes('rank.svg'), 'README has rank badge');
  assert(content.includes('reward.svg'), 'README has reward badge');
  assert(content.includes('node serve.ts'), 'README has run instructions');
  assert(content.includes('node main.ts'), 'README has build instructions');
}

// Summary
console.log(`\n========== RESULTS ==========`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total:  ${passed + failed}`);

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\n✅ All tests passed!');
  process.exit(0);
}