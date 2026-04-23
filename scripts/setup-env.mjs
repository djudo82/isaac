/**
 * Creates or updates .env for backend + SvelteKit with a secure ISAAC_UPDATE_TOKEN.
 * Safe to run multiple times: only replaces weak/missing tokens.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FRONTEND_ROOT = path.join(BACKEND_ROOT, 'sveltekit-app');
const ENV_BACKEND = path.join(BACKEND_ROOT, '.env');
const ENV_FRONTEND = path.join(FRONTEND_ROOT, '.env');
const EXAMPLE = path.join(BACKEND_ROOT, '.env.example');

const WEAK_TOKENS = new Set(['', 'change-me-local-token', 'YOUR_TOKEN_HERE']);

function generateToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function readLines(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
}

function writeEnv(filePath, lines) {
  const body = lines.join('\n').replace(/\s+$/, '') + '\n';
  fs.writeFileSync(filePath, body, 'utf8');
}

function getKeyValue(lines, key) {
  const re = new RegExp(`^${key}=`);
  for (const line of lines) {
    const t = line.trim();
    if (re.test(t)) return t.slice(key.length + 1);
  }
  return null;
}

function upsertEnvFile(filePath, pairs) {
  const keys = new Set(Object.keys(pairs));
  let lines = readLines(filePath);
  lines = lines.filter((l) => {
    const t = l.trim();
    if (!t || t.startsWith('#')) return true;
    const i = t.indexOf('=');
    if (i <= 0) return true;
    const k = t.slice(0, i);
    return !keys.has(k);
  });
  for (const [k, v] of Object.entries(pairs)) {
    lines.push(`${k}=${v}`);
  }
  writeEnv(filePath, lines);
}

function seedFromExample() {
  if (fs.existsSync(ENV_BACKEND) || !fs.existsSync(EXAMPLE)) return;
  fs.copyFileSync(EXAMPLE, ENV_BACKEND);
  console.log('[setup-env] Created .env from .env.example');
}

function main() {
  seedFromExample();

  let beLines = readLines(ENV_BACKEND);
  if (!beLines.some((l) => l.trim() && !l.trim().startsWith('#'))) {
    beLines = [
      '# ISAAC backend — run npm run setup-env anytime to refresh tokens',
      '# Optional: NOAA_API_KEY=your_key'
    ];
  }

  let token = getKeyValue(beLines, 'ISAAC_UPDATE_TOKEN');
  if (!token || WEAK_TOKENS.has(token.trim())) {
    token = generateToken();
    console.log('[setup-env] Generated new ISAAC_UPDATE_TOKEN');
  } else {
    console.log('[setup-env] Keeping existing ISAAC_UPDATE_TOKEN');
  }

  upsertEnvFile(ENV_BACKEND, { ISAAC_UPDATE_TOKEN: token });

  upsertEnvFile(ENV_FRONTEND, {
    ISAAC_UPDATE_TOKEN: token,
    ISAAC_API_BASE: 'http://127.0.0.1:3000'
  });
  console.log('[setup-env] Wrote issac-backend/.env and sveltekit-app/.env');
  console.log('[setup-env] Restart backend + frontend dev servers to load new env.');
}

main();
