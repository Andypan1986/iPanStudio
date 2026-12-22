import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../../..');
export const PROJECTS_DIR = path.join(REPO_ROOT, 'projects');
export const VAULT_DIR = path.join(REPO_ROOT, 'vault');
export const PYTHON_EXE = (() => {
  const envPy = process.env.IPAN_PYTHON_PATH;
  if (envPy && fs.existsSync(envPy)) return envPy;
  const winVenv = path.join(REPO_ROOT, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const unixVenv = path.join(REPO_ROOT, '.venv', 'bin', 'python');
  if (fs.existsSync(unixVenv)) return unixVenv;
  return 'python';
})();

export function runCommand(cmd: string, args: string[], cwd = REPO_ROOT): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d.toString('utf-8')));
    child.stderr.on('data', (d) => (stderr += d.toString('utf-8')));
    child.on('error', reject);
    child.on('close', (code) => resolve({ stdout, stderr, code: code ?? 0 }));
  });
}

export async function runPythonJson(scriptRelPath: string, args: string[]): Promise<any> {
  const scriptPath = path.join(REPO_ROOT, scriptRelPath);
  const res = await runCommand(PYTHON_EXE, [scriptPath, ...args]);
  if (res.code !== 0) {
    throw new Error(`Python ${scriptRelPath} failed (${res.code}): ${res.stderr || res.stdout}`);
  }
  const trimmed = res.stdout.trim();
  const idx = Math.max(trimmed.indexOf('{'), trimmed.indexOf('['));
  const firstIdx = [trimmed.indexOf('{'), trimmed.indexOf('[')].filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (firstIdx === undefined) return { raw: trimmed };
  return JSON.parse(trimmed.slice(firstIdx));
}

export function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

export function writeJson(filePath: string, data: unknown) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
