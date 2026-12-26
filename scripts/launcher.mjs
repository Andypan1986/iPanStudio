#!/usr/bin/env node
/**
 * iPanStudio Native Detached Launcher (Windows / macOS / Linux)
 * - Zero PowerShell encoding / ExecutionPolicy issues
 * - Uses native detached process + direct file descriptor logs (never killed when launcher exits)
 * - Direct local TCP health check (completely bypasses system HTTP proxy)
 * - Opens browser ONLY after HTTP 200 is confirmed on 127.0.0.1:3818
 */
import { execFile, spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.IPAN_PORT || 3818);
const URL = `http://127.0.0.1:${PORT}`;
const HEALTH_URL = `${URL}/api/health`;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(HEALTH_URL, { timeout: 1500 }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve(res.statusCode === 200 && body.includes('"ok":true')));
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function findWindowsChrome() {
  const candidates = [
    process.env.IPAN_CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : null,
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function openBrowser(targetUrl, appMode = false) {
  if (process.platform === 'win32') {
    const chromePath = findWindowsChrome();
    if (chromePath) {
      const chromeArgs = appMode ? [`--app=${targetUrl}`] : [targetUrl];
      console.log(`[Open] Launching Google Chrome${appMode ? ' (App Mode)' : ''} -> ${targetUrl}`);
      const chrome = spawn(chromePath, chromeArgs, {
        detached: true,
        stdio: 'ignore',
      });
      chrome.unref();
      return;
    }
    execFile('cmd.exe', ['/c', 'start', '', targetUrl], { windowsHide: true });
  } else if (process.platform === 'darwin') {
    const chromeArgs = appMode
      ? ['-na', 'Google Chrome', '--args', `--app=${targetUrl}`]
      : ['-a', 'Google Chrome', targetUrl];
    execFile('open', chromeArgs, (err) => {
      if (err) execFile('open', [targetUrl]);
    });
  } else {
    const chromeArgs = appMode ? [`--app=${targetUrl}`] : [targetUrl];
    execFile('google-chrome', chromeArgs, (err) => {
      if (err) execFile('xdg-open', [targetUrl]);
    });
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getLatestMtimeMs(dir) {
  if (!fs.existsSync(dir)) return 0;
  let latest = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = getLatestMtimeMs(full);
      if (sub > latest) latest = sub;
    } else {
      const m = fs.statSync(full).mtimeMs;
      if (m > latest) latest = m;
    }
  }
  return latest;
}

async function main() {
  const noOpen = process.argv.includes('--no-open');
  const forceRebuild = process.argv.includes('--rebuild');
  const appMode = process.argv.includes('--app') || process.env.IPAN_CHROME_APP === '1';
  console.log('==========================================');
  console.log('  iPanStudio Workbench Launcher');
  console.log('==========================================');

  const distIndex = path.join(ROOT, 'apps', 'web', 'dist', 'index.html');
  const distMtime = fs.existsSync(distIndex) ? fs.statSync(distIndex).mtimeMs : 0;
  const newestSrcMtime = Math.max(
    getLatestMtimeMs(path.join(ROOT, 'apps', 'web', 'src')),
    getLatestMtimeMs(path.join(ROOT, 'packages', 'remotion-engine', 'src'))
  );
  const needsBuild = forceRebuild || !distMtime || newestSrcMtime > distMtime;

  if (!needsBuild && (await checkHealth())) {
    console.log(`[OK] Server already running at ${URL}`);
    if (!noOpen) openBrowser(URL, appMode);
    return;
  }

  if (needsBuild) {
    console.log('[Build] Building updated web UI (detected newer source files)...');
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    await new Promise((resolve, reject) => {
      const b = spawn(npmBin, ['run', 'build', '-w', 'apps/web'], { cwd: ROOT, stdio: 'inherit', shell: true });
      b.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Web build failed (${code})`))));
    });
    if (await checkHealth()) {
      console.log(`[OK] Server already running at ${URL} (serving freshly built web UI)`);
      if (!noOpen) openBrowser(URL, appMode);
      return;
    }
  }

  const cacheDir = path.join(ROOT, '.cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const outLog = path.join(cacheDir, 'server_stdout.log');
  const errLog = path.join(cacheDir, 'server_stderr.log');
  const outFd = fs.openSync(outLog, 'a');
  const errFd = fs.openSync(errLog, 'a');

  const tsxCli = path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const serverEntry = path.join(ROOT, 'apps', 'server', 'src', 'index.ts');

  console.log(`[Start] Launching detached iPanStudio server on port ${PORT}...`);
  const child = spawn(process.execPath, [tsxCli, serverEntry], {
    cwd: ROOT,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', outFd, errFd],
    env: { ...process.env, IPAN_PORT: String(PORT) },
  });
  child.unref();

  let ready = false;
  for (let i = 0; i < 40; i++) {
    await sleep(350);
    if (await checkHealth()) {
      ready = true;
      break;
    }
  }

  fs.closeSync(outFd);
  fs.closeSync(errFd);

  if (!ready) {
    console.error(`[ERROR] Server did not become ready. Check ${errLog}`);
    if (fs.existsSync(errLog)) {
      console.error(fs.readFileSync(errLog, 'utf-8').slice(-800));
    }
    process.exit(1);
  }

  console.log(`[OK] iPanStudio is live at ${URL} (PID ${child.pid})`);
  if (!noOpen) {
    openBrowser(URL, appMode);
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
