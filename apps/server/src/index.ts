import 'dotenv/config';
import { spawn } from 'child_process';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  ensureDir,
  PROJECTS_DIR,
  PYTHON_EXE,
  readJsonSafe,
  REPO_ROOT,
  runCommand,
  runPythonJson,
  VAULT_DIR,
  writeJson,
} from './services/runner.js';

const app = express();
const PORT = Number(process.env.IPAN_PORT || 3818);

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// 静态资源暴露给前端 Remotion Player、素材选择器、Frame Atlas 画风人物库与封面预览
app.use('/static/brand', express.static(path.join(VAULT_DIR, 'brand')));
app.use('/brand', express.static(path.join(VAULT_DIR, 'brand')));
app.use('/static/frame-atlas', express.static(path.join(VAULT_DIR, 'frame-atlas')));
app.use('/static/vault', express.static(VAULT_DIR));
app.use('/static/frame-atlas', express.static(path.join(VAULT_DIR, 'frame-atlas')));
app.use('/frame-atlas', express.static(path.join(VAULT_DIR, 'frame-atlas')));
app.use('/static/projects', express.static(PROJECTS_DIR));
const LOCAL_BGM_DIR = process.env.IPAN_BGM_DIR || 'F:\\iMusic';
if (fs.existsSync(LOCAL_BGM_DIR)) {
  app.use('/static/local-bgm', express.static(LOCAL_BGM_DIR));
}
const LOCAL_MEDIA_DIR = process.env.IPAN_LOCAL_MEDIA_DIR || 'E:\\素材';
if (fs.existsSync(LOCAL_MEDIA_DIR)) {
  app.use('/static/local-media', express.static(LOCAL_MEDIA_DIR));
}

const upload = multer({
  dest: path.join(REPO_ROOT, '.cache', 'uploads'),
  limits: { fileSize: 300 * 1024 * 1024 },
});

// ======================== 健康检查 & 硬件探测（毫秒级响应 + 后台缓存） ========================
let cachedVoiceEnv: any = null;
const refreshVoiceEnv = () => {
  runPythonJson('packages/audio-pipeline/voice_clone.py', ['detect'])
    .then((d) => {
      cachedVoiceEnv = d;
    })
    .catch(() => {});
};
refreshVoiceEnv();

app.get('/api/health', (_req, res) => {
  const onnxDir = path.join(REPO_ROOT, '.tools', 'openvoice_onnx');
  const localCloneReady =
    fs.existsSync(path.join(onnxDir, 'tone_clone_model.onnx')) &&
    fs.existsSync(path.join(onnxDir, 'tone_color_extract_model.onnx'));
  const rhubarbReady = fs.existsSync(path.join(REPO_ROOT, '.tools', 'rhubarb'));
  const voicesDir = path.join(VAULT_DIR, 'brand', 'voices');
  const hasUserVoice =
    fs.existsSync(voicesDir) && fs.readdirSync(voicesDir).some((f) => f.toLowerCase().endsWith('.wav'));
  const frameAtlasInstalled = fs.existsSync(path.join(VAULT_DIR, 'frame-atlas', 'atlas.js'));

  res.json({
    ok: true,
    service: 'iPanStudio API',
    freeLocalOnly: true,
    repoRoot: REPO_ROOT,
    voiceEnv: cachedVoiceEnv,
    localCloneReady,
    hasUserVoice,
    voicestudioOnline: Boolean(cachedVoiceEnv?.engines?.voicestudio?.available),
    voicestudioInstalled: Boolean(cachedVoiceEnv?.engines?.voicestudio?.installed),
    rhubarbReady,
    frameAtlasInstalled,
    hasAvatar: fs.existsSync(path.join(VAULT_DIR, 'brand', 'ip_bust.png')),
  });
});

// ======================== 爆款雷达 & 拆解蒸馏 ========================
app.get('/api/viral/feed', (_req, res) => {
  const feed = readJsonSafe(path.join(VAULT_DIR, 'formulas', 'viral_feed.json'), {
    updated_at: null,
    counts: { douyin: 0, bilibili: 0, total: 0 },
    items: [],
  });
  const formulas = readJsonSafe(path.join(VAULT_DIR, 'formulas', 'distilled_formulas.json'), []);
  res.json({ feed, formulas });
});

app.post('/api/viral/collect', async (req, res) => {
  try {
    const limit = String(req.body?.limit || 10);
    const data = await runPythonJson('packages/viral-radar/radar.py', ['collect', '--limit', limit]);
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/viral/inspect-url', async (req, res) => {
  try {
    const url = req.body?.url;
    if (!url) return res.status(400).json({ ok: false, error: '请提供视频链接' });
    const data = await runPythonJson('packages/viral-radar/radar.py', ['inspect-url', '--url', url]);
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/viral/distill', async (req, res) => {
  try {
    const { title, transcript = '', url = '', platform = 'douyin', videoPath } = req.body || {};
    if (!title) return res.status(400).json({ ok: false, error: '请提供爆款标题或主题' });
    const args = ['--title', title, '--transcript', transcript, '--url', url, '--platform', platform];
    if (videoPath && fs.existsSync(videoPath)) {
      args.push('--video', videoPath);
    }
    const data = await runPythonJson('packages/viral-radar/distiller.py', args);
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== 声纹克隆 & 发音清洗实验室 ========================
app.get('/api/voice/detect', async (_req, res) => {
  try {
    const data = await runPythonJson('packages/audio-pipeline/voice_clone.py', ['detect']);
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voice/normalize-preview', async (req, res) => {
  try {
    const text = req.body?.text || '';
    const r = await runCommand(
      PYTHON_EXE,
      [path.join(REPO_ROOT, 'packages', 'audio-pipeline', 'text_normalizer.py'), text]
    );
    res.json({ ok: true, raw: text, normalized: r.stdout.trim() });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voice/enroll', upload.single('audio'), async (req, res) => {
  try {
    const name = req.body?.name || '我的专属克隆声纹';
    const targetAudio = req.file?.path;
    if (!targetAudio) return res.status(400).json({ ok: false, error: '请拖入或选择 8~15 秒干净的本地参考原声' });
    const data = await runPythonJson('packages/audio-pipeline/voice_clone.py', [
      'enroll',
      '--engine',
      'local',
      '--audio',
      targetAudio,
      '--name',
      name,
    ]);
    refreshVoiceEnv();
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voice/preview-speak', async (req, res) => {
  try {
    const { text, engine = 'auto', voiceId, rate = '+4%' } = req.body || {};
    if (!text) return res.status(400).json({ ok: false, error: '请输入试听文本' });
    const outName = `preview_${Date.now()}.mp3`;
    const outPath = path.join(VAULT_DIR, 'assets', 'audio_previews', outName);
    ensureDir(path.dirname(outPath));
    const args = ['speak', '--text', text, '--output', outPath, '--engine', engine, '--rate', rate];
    if (voiceId) args.push('--voice-id', voiceId);
    const data = await runPythonJson('packages/audio-pipeline/voice_clone.py', args);
    res.json({ ok: true, data, audioUrl: `/static/vault/assets/audio_previews/${outName}` });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== VoiceStudio (debpalash/VoiceStudio v0.6.3) 本地侧车集成 ========================
app.get('/api/voicestudio/status', async (_req, res) => {
  try {
    const status = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', ['status']);
    res.json({ ok: true, status });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/voicestudio/voices', async (_req, res) => {
  try {
    const data = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', ['voices']);
    res.json({ ok: true, voices: data.voices || [] });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voicestudio/describe', async (req, res) => {
  try {
    const description = String(req.body?.description || '').trim();
    if (!description) return res.status(400).json({ ok: false, error: '请输入声音描述词' });
    const data = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', [
      'describe',
      '--description',
      description,
    ]);
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voicestudio/design', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim() || 'VoiceStudio 设计音色';
    const description = String(req.body?.description || '').trim();
    const language = String(req.body?.language || 'zh');
    const seed = Number(req.body?.seed ?? 42);
    if (!description) return res.status(400).json({ ok: false, error: '请输入音色特征描述（如：young male, deep warm voice, calm narrator）' });
    const data = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', [
      'design',
      '--name',
      name,
      '--description',
      description,
      '--language',
      language,
      '--seed',
      String(seed),
    ]);
    refreshVoiceEnv();
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voicestudio/enroll', upload.single('audio'), async (req, res) => {
  try {
    const name = String(req.body?.name || 'iPan VoiceStudio 克隆').trim();
    const language = String(req.body?.language || 'zh');
    if (!req.file?.path) return res.status(400).json({ ok: false, error: '请上传 5~15 秒干净参考音频' });
    const data = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', [
      'enroll',
      '--audio',
      req.file.path,
      '--name',
      name,
      '--language',
      language,
    ]);
    refreshVoiceEnv();
    res.json({ ok: true, data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voicestudio/launch', async (_req, res) => {
  try {
    const status = await runPythonJson('packages/audio-pipeline/voicestudio_client.py', ['status']);
    if (status?.online) {
      return res.json({ ok: true, alreadyOnline: true, status });
    }
    const exe = status?.executable_path;
    if (!exe) {
      return res.status(404).json({
        ok: false,
        error: '未在本机检测到 VoiceStudio，请先点击「一键安装 VoiceStudio」或运行 scripts/install_voicestudio.bat',
      });
    }
    const child = spawn(exe, [], { detached: true, stdio: 'ignore' });
    child.unref();
    setTimeout(refreshVoiceEnv, 2500);
    res.json({ ok: true, launched: exe, message: '已启动 VoiceStudio 桌面工作台，稍等数秒自动连接 :3900' });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/voicestudio/install', async (_req, res) => {
  try {
    const isWin = process.platform === 'win32';
    const scriptPath = isWin
      ? path.join(REPO_ROOT, 'scripts', 'install_voicestudio.ps1')
      : path.join(REPO_ROOT, 'scripts', 'install_voicestudio.sh');
    if (!fs.existsSync(scriptPath)) {
      return res.status(404).json({ ok: false, error: `安装脚本不存在: ${scriptPath}` });
    }
    if (isWin) {
      const child = spawn(
        'cmd.exe',
        ['/c', 'start', 'VoiceStudio v0.6.3 Installer', 'powershell.exe', '-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
        { detached: true, stdio: 'ignore' }
      );
      child.unref();
      return res.json({
        ok: true,
        script: scriptPath,
        message: '已弹出 Windows 安装窗口（VoiceStudio v0.6.3，带下载进度与 SHA256 校验），装完启动软件即自动接入 :3900！',
      });
    } else {
      const logDir = path.join(REPO_ROOT, '.tools', 'voicestudio');
      ensureDir(logDir);
      const logFd = fs.openSync(path.join(logDir, 'install.log'), 'a');
      const child = spawn('bash', [scriptPath], { detached: true, stdio: ['ignore', logFd, logFd] });
      child.unref();
      fs.closeSync(logFd);
      return res.json({
        ok: true,
        script: scriptPath,
        logPath: path.join(logDir, 'install.log'),
        message: '已在后台启动 VoiceStudio v0.6.3 官方安装包下载与 SHA256 校验（日志见 .tools/voicestudio/install.log）',
      });
    }
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== 项目工程管理 & 一键出片 ========================
app.get('/api/projects', (_req, res) => {
  ensureDir(PROJECTS_DIR);
  const dirs = fs
    .readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(PROJECTS_DIR, d.name, 'storyboard.json')))
    .map((d) => {
      const sbPath = path.join(PROJECTS_DIR, d.name, 'storyboard.json');
      const qaPath = path.join(PROJECTS_DIR, d.name, 'qa-report.json');
      const sb = readJsonSafe<any>(sbPath, null);
      const qa = readJsonSafe<any>(qaPath, null);
      const rendersDir = path.join(PROJECTS_DIR, d.name, 'renders');
      const renders = fs.existsSync(rendersDir)
        ? fs.readdirSync(rendersDir).filter((f) => f.endsWith('.mp4')).map((f) => `/static/projects/${d.name}/renders/${f}`)
        : [];
      const coverDir = path.join(PROJECTS_DIR, d.name, 'cover');
      const covers = fs.existsSync(coverDir)
        ? fs.readdirSync(coverDir).filter((f) => f.endsWith('.png')).map((f) => `/static/projects/${d.name}/cover/${f}`)
        : [];
      return {
        id: d.name,
        title: sb?.title || d.name,
        aspect: sb?.aspect || '9:16',
        theme: sb?.theme || 'obsidian-cyber',
        fps: sb?.fps || 30,
        sceneCount: sb?.scenes?.length || 0,
        totalDurationSec: sb?.totalDurationSec || 0,
        renders,
        covers,
        qaScore: qa?.score ?? null,
        updatedAt: fs.statSync(sbPath).mtimeMs,
      };
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  res.json({ ok: true, projects: dirs });
});

/** 删除废稿工程（内置安全校验与默认示例保护） */
app.delete('/api/projects/:id', (req, res) => {
  try {
    const projId = String(req.params.id || '').trim();
    if (!projId || !/^[a-zA-Z0-9_-]+$/.test(projId)) {
      return res.status(400).json({ ok: false, error: '非法的工程 ID' });
    }
    if (projId === 'demo-welcome') {
      return res.status(400).json({ ok: false, error: '内置演示工程 demo-welcome 不可删除' });
    }
    const dir = path.join(PROJECTS_DIR, projId);
    if (!fs.existsSync(dir)) return res.status(404).json({ ok: false, error: '工程不存在' });
    fs.rmSync(dir, { recursive: true, force: true });
    res.json({ ok: true, deletedId: projId });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 一键在系统资源管理器中打开成片/封面输出目录 */
app.post('/api/projects/:id/open-folder', (req, res) => {
  try {
    const projId = String(req.params.id || '').trim();
    if (!projId || !/^[a-zA-Z0-9_-]+$/.test(projId)) {
      return res.status(400).json({ ok: false, error: '非法的工程 ID' });
    }
    const projDir = path.join(PROJECTS_DIR, projId);
    if (!fs.existsSync(projDir)) return res.status(404).json({ ok: false, error: '工程不存在' });
    const sub = String(req.body?.sub || 'renders');
    const cand = path.join(projDir, sub);
    const targetDir = fs.existsSync(cand) ? cand : projDir;
    if (process.platform === 'win32') {
      spawn('explorer.exe', [targetDir], { detached: true, stdio: 'ignore' }).unref();
    }
    res.json({ ok: true, folderPath: targetDir });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/projects/:id', (req, res) => {
  const dir = path.join(PROJECTS_DIR, String(req.params.id));
  const sbPath = path.join(dir, 'storyboard.json');
  if (!fs.existsSync(sbPath)) return res.status(404).json({ ok: false, error: '工程不存在' });
  const storyboard = readJsonSafe<any>(sbPath, null);
  const qa = readJsonSafe<any>(path.join(dir, 'qa-report.json'), null);
  // 附带 Web 可访问 URL（追加文件 mtime 版本戳，彻底消除重录/重配音后浏览器 Range 缓存冲突与 416 错误）
  const masterMp3 = path.join(dir, 'audio', 'master.mp3');
  if (fs.existsSync(masterMp3)) {
    const v = Math.floor(fs.statSync(masterMp3).mtimeMs);
    storyboard.audio = storyboard.audio || {};
    storyboard.audio.masterUrl = `/static/projects/${String(req.params.id)}/audio/master.mp3?v=${v}`;
  } else if (storyboard?.audio?.masterPath && fs.existsSync(storyboard.audio.masterPath)) {
    const v = Math.floor(fs.statSync(storyboard.audio.masterPath).mtimeMs);
    const rel = path.relative(PROJECTS_DIR, storyboard.audio.masterPath).replace(/\\/g, '/');
    storyboard.audio.masterUrl = `/static/projects/${rel}?v=${v}`;
  }
  const defaultRmsPath = path.join(dir, 'audio', 'rms_envelope.json');
  const candidateRmsPath = storyboard?.audio?.rmsPath
    ? path.isAbsolute(storyboard.audio.rmsPath)
      ? storyboard.audio.rmsPath
      : path.resolve(REPO_ROOT, storyboard.audio.rmsPath)
    : defaultRmsPath;
  const finalRmsPath = fs.existsSync(candidateRmsPath)
    ? candidateRmsPath
    : fs.existsSync(defaultRmsPath)
      ? defaultRmsPath
      : null;
  if (finalRmsPath) {
    const rmsJson = readJsonSafe<any>(finalRmsPath, {});
    storyboard.audio = storyboard.audio || {};
    storyboard.audio.rmsData = rmsJson.rms || [];
    storyboard.audio.mouthData = rmsJson.mouth || [];
    storyboard.audio.mouthOpenData = rmsJson.mouth_open || [];
    storyboard.audio.prosodyData = rmsJson.prosody || [];
    storyboard.audio.visemeData = rmsJson.visemes || [];
    storyboard.audio.blinkData = rmsJson.blink || [];
  }
  // 自动挂载 8 音素 Viseme + 眨眼图集、4 档兜底口型图、9 宫格表情图及 AI 电影活体视频供 Web Player 实时预览
  if (storyboard?.avatar) {
    const visemeDir = path.join(VAULT_DIR, 'brand', 'visemes');
    if (fs.existsSync(visemeDir)) {
      const vMap: Record<string, string> = {};
      for (const f of fs.readdirSync(visemeDir)) {
        if (f.startsWith('viseme_') && f.endsWith('.png')) {
          vMap[f.replace('viseme_', '').replace('.png', '')] = `/static/brand/visemes/${f}`;
        }
      }
      if (Object.keys(vMap).length >= 6) storyboard.avatar.visemeFrames = vMap;
    }
    // 纯本地零费用 8 音素精准口型模式（移除云端付费 AI 活体视频挂载）
    storyboard.avatar.lipSyncMode = 'phoneme-viseme';
    delete storyboard.avatar.talkingVideoUrl;
    delete storyboard.avatar.talkingAlphaUrl;
    const mouthFiles = ['mouth_0_closed.png', 'mouth_1_slight.png', 'mouth_2_open.png', 'mouth_3_wide.png'];
    if (mouthFiles.every((f) => fs.existsSync(path.join(VAULT_DIR, 'brand', 'mouth', f)))) {
      storyboard.avatar.mouthFrames = mouthFiles.map((f) => `/static/brand/mouth/${f}`);
    }
    const exprDir = path.join(VAULT_DIR, 'brand', 'expressions');
    if (fs.existsSync(exprDir)) {
      const exprs: Record<string, string> = {};
      for (const f of fs.readdirSync(exprDir)) {
        if (f.startsWith('ip_expr_') && f.endsWith('.png')) {
          exprs[f.replace('ip_expr_', '').replace('.png', '')] = `/static/brand/expressions/${f}`;
        }
      }
      if (Object.keys(exprs).length) storyboard.avatar.expressions = exprs;
    }
  }
  const rendersDir = path.join(dir, 'renders');
  const renders = fs.existsSync(rendersDir)
    ? fs
        .readdirSync(rendersDir)
        .filter((f) => f.endsWith('.mp4'))
        .sort((a, b) => fs.statSync(path.join(rendersDir, b)).mtimeMs - fs.statSync(path.join(rendersDir, a)).mtimeMs)
        .map((f) => `/static/projects/${String(req.params.id)}/renders/${f}`)
    : [];
  const coverDir = path.join(dir, 'cover');
  const covers = fs.existsSync(coverDir)
    ? fs
        .readdirSync(coverDir)
        .filter((f) => f.endsWith('.png'))
        .map((f) => ({
          aspect: f.includes('16x9') ? '16:9' : f.includes('3x4') ? '3:4' : '1:1',
          url: `/static/projects/${String(req.params.id)}/cover/${f}`,
        }))
    : [];
  const publishKit = readJsonSafe<any>(path.join(dir, 'publish_kit.json'), null);
  res.json({ ok: true, storyboard, qa, renders, covers, publishKit, projectDir: dir });
});

/** 从选题/爆款公式一键创建新视频工程 */
app.post('/api/projects/create-from-topic', async (req, res) => {
  try {
    const {
      topic,
      transcript = '',
      aspect = '9:16',
      theme = 'obsidian-cyber',
      fps = 60,
      episodeTag = 'EP.01',
      brandName = 'iPanStudio',
      captionStyle = 'pill',
      defaultTransition = 'smooth-slide',
      autoSfx = true,
      featuredBlocks = [],
    } = req.body || {};
    if (!topic) return res.status(400).json({ ok: false, error: '请填写视频主题或爆款选题' });

    const distilledRec = await runPythonJson('packages/viral-radar/distiller.py', [
      '--title',
      topic,
      '--transcript',
      transcript,
      '--platform',
      aspect === '16:9' ? 'bilibili' : 'douyin',
    ]);

    const d = distilledRec.distilled || {};
    const projectId = `proj_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
    const projDir = path.join(PROJECTS_DIR, projectId);
    ensureDir(projDir);

    let cursor = 0;
    const scenes = (d.remake_scenes || []).map((s: any, idx: number) => {
      const dur = Math.max(3.2, Math.min(6.5, Number(((s.narration || '').length / 4.8).toFixed(1)) || 4.2));
      const tplBlock = Array.isArray(featuredBlocks) && featuredBlocks[idx] ? featuredBlocks[idx] : undefined;
      const item = {
        id: `s${idx + 1}`,
        block: tplBlock || s.block || 'IP01_HeroTitle',
        kicker: s.kicker || `0${idx + 1} / 核心章节`,
        title: s.title || topic,
        subtitle: s.subtitle || '',
        narration: s.narration || '',
        startSec: Number(cursor.toFixed(2)),
        durationSec: dur,
        themeOverride: idx % 2 === 1 && theme === 'obsidian-cyber' ? 'mist-editorial' : undefined,
        emotion: s.emotion || 'explain',
        transition: defaultTransition,
        sfx: autoSfx ? 'auto' : 'none',
        bullets: s.bullets || [],
      };
      cursor += dur;
      return item;
    });

    const coverRecipe = d.cover_recipe || {};
    const storyboard = {
      projectId,
      title: topic,
      brandName,
      episodeTag,
      theme: theme || d.recommended_theme || 'obsidian-cyber',
      aspect,
      fps,
      totalDurationSec: Number(cursor.toFixed(2)),
      captionStyle,
      defaultTransition,
      autoSfx,
      avatar: {
        enabled: true,
        bustUrl: '/static/brand/ip_bust.png',
        avatarUrl: '/static/brand/ip_avatar.png',
        fullUrl: '/static/brand/ip_full.png',
        name: brandName,
      },
      scenes,
      subtitles: scenes.map((s: any) => ({
        text: (s.narration || s.title).slice(0, 18),
        start: s.startSec,
        end: Number((s.startSec + s.durationSec - 0.1).toFixed(2)),
        keywords: [],
      })),
      cover: {
        template: coverRecipe.template || 'C01_ImpactBold',
        theme: d.recommended_theme || theme,
        aspect: aspect === '9:16' ? '3:4' : '16:9',
        episodeTag,
        badge: coverRecipe.badge || 'AI 爆款实战 · 60FPS',
        headlineTop: coverRecipe.headline_top || topic.slice(0, 8),
        headlineFocus: coverRecipe.headline_focus || '一键全自动出片',
        headlineBottom: coverRecipe.headline_bottom || '声音克隆 · 高级动效 · 自动字幕',
        subTags: ['60FPS 电影感', '全平台适配', '开源免费'],
        showAvatar: true,
        avatarUrl: '/static/brand/ip_bust.png',
        avatarScale: 1.0,
        brandName,
      },
    };

    writeJson(path.join(projDir, 'storyboard.json'), storyboard);
    fs.writeFileSync(
      path.join(projDir, 'script.md'),
      `# ${topic}\n\n` + scenes.map((s: any) => `## ${s.kicker} - ${s.title}\n${s.narration}\n`).join('\n'),
      'utf-8'
    );
    res.json({ ok: true, projectId, storyboard, distilled: distilledRec });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.put('/api/projects/:id/storyboard', (req, res) => {
  const sbPath = path.join(PROJECTS_DIR, String(req.params.id), 'storyboard.json');
  writeJson(sbPath, req.body);
  res.json({ ok: true });
});

/** VibeMotion 版本快照：列出历史版本用于左右对比与一键回退 */
app.get('/api/projects/:id/snapshots', (req, res) => {
  try {
    const projectId = path.basename(String(req.params.id));
    const snapDir = path.join(PROJECTS_DIR, projectId, 'snapshots');
    if (!fs.existsSync(snapDir)) return res.json({ ok: true, snapshots: [] });
    const files = fs
      .readdirSync(snapDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse();
    const snapshots = files
      .map((f) => readJsonSafe<any>(path.join(snapDir, f), null))
      .filter(Boolean);
    res.json({ ok: true, snapshots });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** VibeMotion 版本快照：保存当前工程版本（保留最近 20 个） */
app.post('/api/projects/:id/snapshots', (req, res) => {
  try {
    const projectId = path.basename(String(req.params.id));
    const projDir = path.join(PROJECTS_DIR, projectId);
    if (!fs.existsSync(projDir)) return res.status(404).json({ ok: false, error: '工程不存在' });
    const snapDir = path.join(projDir, 'snapshots');
    ensureDir(snapDir);

    const storyboard = req.body?.storyboard || readJsonSafe<any>(path.join(projDir, 'storyboard.json'), null);
    if (!storyboard) return res.status(400).json({ ok: false, error: '缺少 storyboard 数据' });

    const existingCount = fs.readdirSync(snapDir).filter((f) => f.endsWith('.json')).length;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const snapId = `snap_${stamp}_${uuidv4().slice(0, 4)}`;
    const label = String(req.body?.label || '').trim() || `v${existingCount + 1} · ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const sceneCount = Array.isArray(storyboard.scenes) ? storyboard.scenes.length : 0;
    const totalDurationSec = Number(
      storyboard.totalDurationSec ||
        (Array.isArray(storyboard.scenes)
          ? storyboard.scenes.reduce((a: number, s: any) => a + (Number(s.durationSec) || 4), 0)
          : 0)
    );

    const snapshot = {
      id: snapId,
      label,
      createdAt: now.toISOString(),
      sceneCount,
      totalDurationSec: Number(totalDurationSec.toFixed(2)),
      storyboard,
    };
    writeJson(path.join(snapDir, `${snapId}.json`), snapshot);

    // 保留最近 20 个快照，避免目录无限膨胀
    const allFiles = fs
      .readdirSync(snapDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse();
    for (const stale of allFiles.slice(20)) {
      try {
        fs.unlinkSync(path.join(snapDir, stale));
      } catch {}
    }

    res.json({ ok: true, snapshot });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** VibeMotion 版本快照：删除指定快照 */
app.delete('/api/projects/:id/snapshots/:snapId', (req, res) => {
  try {
    const projectId = path.basename(String(req.params.id));
    const snapId = path.basename(String(req.params.snapId)).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!snapId) return res.status(400).json({ ok: false, error: '无效快照 ID' });
    const fp = path.join(PROJECTS_DIR, projectId, 'snapshots', `${snapId}.json`);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 首页直接拖入一段口播视频/音频 → 一键创建工程 + 去气口 + 字幕 + 平滑口型包络 + 配套动效分镜 */
app.post('/api/projects/create-from-narration', upload.single('media'), async (req, res) => {
  let createdProjDir: string | null = null;
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: '请拖入或选择一段口播音频/视频' });
    const aspect = req.body?.aspect || '9:16';
    const theme = req.body?.theme || 'obsidian-cyber';
    const fps = Number(req.body?.fps || 60);
    const cutSilence = req.body?.cutSilence !== 'false';
    const customTitle = (req.body?.title || '').trim();

    const projectId = `proj_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
    const projDir = path.join(PROJECTS_DIR, projectId);
    createdProjDir = projDir;
    const audioDir = path.join(projDir, 'audio');
    const mediaDir = path.join(projDir, 'media');
    ensureDir(audioDir);
    ensureDir(mediaDir);

    const origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(origName).toLowerCase() || '.mp3';
    const isVideo = /\.(mp4|mov|mkv|webm|avi)$/i.test(ext);
    const rawSaved = path.join(audioDir, `raw_input${ext}`);
    fs.copyFileSync(req.file.path, rawSaved);

    // 若是口播视频，也复制一份进工程 media 槽位供直接画中画/切镜使用
    let sourceVideoUrl: string | undefined;
    if (isVideo) {
      const vidCopy = path.join(mediaDir, `source_narration${ext}`);
      fs.copyFileSync(rawSaved, vidCopy);
      sourceVideoUrl = `/static/projects/${projectId}/media/source_narration${ext}`;
    }

    let workAudio = rawSaved;
    let cutReport: any = null;
    if (cutSilence) {
      const cutOut = path.join(audioDir, `cut_input${isVideo ? '.mp3' : ext}`);
      cutReport = await runPythonJson('packages/audio-pipeline/smart_cut.py', [
        'cut-silence',
        '--input',
        rawSaved,
        '--output',
        cutOut,
      ]);
      workAudio = cutOut;
    }

    const masterWav = path.join(audioDir, 'master.wav');
    const masterMp3 = path.join(audioDir, 'master.mp3');
    const normRes = await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'normalize',
      '--input',
      workAudio,
      '--output',
      masterWav,
    ]);
    await runCommand('ffmpeg', ['-y', '-hide_banner', '-v', 'error', '-i', masterWav, '-c:a', 'libmp3lame', '-b:a', '192k', masterMp3]);

    const subJson = path.join(audioDir, 'subtitles.json');
    const subSrt = path.join(audioDir, 'subtitles.srt');
    const asrRes = await runPythonJson('packages/audio-pipeline/subtitle_engine.py', [
      '--input',
      masterWav,
      '--out-json',
      subJson,
      '--out-srt',
      subSrt,
      '--model',
      'tiny',
    ]);

    const rmsJson = path.join(audioDir, 'rms_envelope.json');
    await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'rms',
      '--input',
      masterWav,
      '--output',
      rmsJson,
      '--fps',
      String(fps),
      '--subtitles',
      subJson,
    ]);

    const transcript = asrRes.full_text || '';
    const title = customTitle || path.basename(origName, ext) || '口播自动剪辑大片';
    const distilledRec = await runPythonJson('packages/viral-radar/distiller.py', [
      '--title',
      title,
      '--transcript',
      transcript,
      '--platform',
      aspect === '16:9' ? 'bilibili' : 'douyin',
      '--no-save',
    ]);

    const d = distilledRec.distilled || {};
    const captions = readJsonSafe<any[]>(subJson, []);
    const rawScenes = d.remake_scenes || [];
    const sceneCount = Math.max(1, rawScenes.length);
    const totalDur = Number(normRes.duration_sec || 15);
    const each = totalDur / sceneCount;

    const scenes = rawScenes.map((s: any, idx: number) => ({
      id: `s${idx + 1}`,
      block: isVideo && idx === 0 ? 'IP15_SplitShowcase' : s.block || 'IP01_HeroTitle',
      kicker: s.kicker || `0${idx + 1} / 核心章节`,
      title: s.title || title,
      subtitle: s.subtitle || '',
      narration: s.narration || '',
      startSec: Number((idx * each).toFixed(3)),
      durationSec: Number((idx === sceneCount - 1 ? totalDur - idx * each : each).toFixed(3)),
      themeOverride: idx % 2 === 1 && theme === 'obsidian-cyber' ? 'mist-editorial' : undefined,
      emotion: s.emotion || 'explain',
      bullets: s.bullets || [],
      mediaUrl: isVideo && idx === 0 ? sourceVideoUrl : undefined,
      mediaType: isVideo && idx === 0 ? 'video' : undefined,
    }));

    const rmsObj = readJsonSafe<any>(rmsJson, {});
    const storyboard = {
      projectId,
      title,
      brandName: 'iPanStudio',
      episodeTag: 'EP.01',
      theme,
      aspect,
      fps,
      totalDurationSec: totalDur,
      captionStyle: 'pill',
      avatar: {
        enabled: true,
        bustUrl: '/static/brand/ip_bust.png',
        avatarUrl: '/static/brand/ip_avatar.png',
        fullUrl: '/static/brand/ip_full.png',
        mouthFrames: [
          '/static/brand/mouth/mouth_0_closed.png',
          '/static/brand/mouth/mouth_1_slight.png',
          '/static/brand/mouth/mouth_2_open.png',
          '/static/brand/mouth/mouth_3_wide.png',
        ],
        name: 'iPan AI',
      },
      audio: {
        masterPath: masterWav,
        masterMp3Path: masterMp3,
        masterUrl: `/static/projects/${projectId}/audio/master.mp3?v=${Date.now()}`,
        rmsPath: rmsJson,
        rmsData: rmsObj.rms || [],
        mouthData: rmsObj.mouth || [],
        mouthOpenData: rmsObj.mouth_open || [],
        prosodyData: rmsObj.prosody || [],
        lufs: normRes.after_lufs,
        engine: 'uploaded-narration',
      },
      scenes,
      subtitles: captions,
      cover: {
        template: d.cover_recipe?.template || 'C01_ImpactBold',
        theme,
        aspect: aspect === '9:16' ? '3:4' : '16:9',
        episodeTag: 'EP.01',
        badge: d.cover_recipe?.badge || '口播一键成片 · 60FPS',
        headlineTop: d.cover_recipe?.headline_top || title.slice(0, 8),
        headlineFocus: d.cover_recipe?.headline_focus || '自动字幕+动效',
        headlineBottom: d.cover_recipe?.headline_bottom || '原声口播 · 智能剪辑',
        subTags: ['60FPS', '自动字幕', '流畅对口型'],
        showAvatar: true,
        avatarUrl: '/static/brand/ip_bust.png',
        avatarScale: 1.0,
        brandName: 'iPanStudio',
      },
    };

    writeJson(path.join(projDir, 'storyboard.json'), storyboard);
    createdProjDir = null;
    res.json({ ok: true, projectId, storyboard, cutReport, asrRes });
  } catch (e: any) {
    // 若中途出错且尚未写出 storyboard.json，自动清理半成品空壳目录，避免首页残留空工程
    if (createdProjDir && fs.existsSync(createdProjDir) && !fs.existsSync(path.join(createdProjDir, 'storyboard.json'))) {
      try {
        fs.rmSync(createdProjDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup errors
      }
    }
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 拖入或选择单个镜头的图片 / 视频 / 录屏素材（支持同时自动归档到全局素材库与录屏聚焦分析） */
app.post('/api/projects/:id/upload-media', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: '请选择或拖入素材文件' });
    const projId = String(req.params.id);
    const mediaDir = path.join(PROJECTS_DIR, projId, 'media');
    ensureDir(mediaDir);

    const origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(origName).toLowerCase() || '.png';
    const isVideo = /\.(mp4|mov|webm|mkv)$/i.test(ext);
    const safeName = `${Date.now().toString(36)}_${path.basename(origName, ext).replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_').slice(0, 28)}${ext}`;
    const destPath = path.join(mediaDir, safeName);
    fs.copyFileSync(req.file.path, destPath);

    // 同步归档进全局素材库 Vault 方便以后零成本二次复用
    const vaultSub = isVideo ? 'videos' : 'images';
    const vaultDest = path.join(VAULT_DIR, 'assets', vaultSub, safeName);
    ensureDir(path.dirname(vaultDest));
    fs.copyFileSync(destPath, vaultDest);

    let focusPoint = undefined;
    if (isVideo && req.body?.analyzeScreen === 'true') {
      try {
        const analysis = await runPythonJson('packages/audio-pipeline/smart_cut.py', [
          'analyze-screen',
          '--video',
          destPath,
          '--out-dir',
          path.join(mediaDir, `screen_${Date.now().toString(36)}`),
        ]);
        if (analysis?.highlights?.length) {
          const top = analysis.highlights[0];
          focusPoint = { x: top.focusX, y: top.focusY, zoom: top.zoom, label: 'AI 自动识别高亮操作区' };
        }
      } catch {}
    }

    res.json({
      ok: true,
      name: origName,
      mediaType: isVideo ? 'video' : 'image',
      url: `/static/projects/${projId}/media/${safeName}`,
      vaultUrl: `/static/vault/assets/${vaultSub}/${safeName}`,
      focusPoint,
    });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 将所选 BGM 以人声侧链闪避 (-19dB Sidechain Ducking) 混入工程主音轨 */
app.post('/api/projects/:id/mix-bgm', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const { bgmPath, bgmName = 'BGM', gainDb = -19 } = req.body || {};
    if (!bgmPath || !fs.existsSync(bgmPath)) return res.status(400).json({ ok: false, error: '所选 BGM 文件不存在' });

    const projDir = path.join(PROJECTS_DIR, projId);
    const audioDir = path.join(projDir, 'audio');
    const sbPath = path.join(projDir, 'storyboard.json');
    const dryWav = path.join(audioDir, 'voice_dry.wav');
    const masterWav = path.join(audioDir, 'master.wav');
    const masterMp3 = path.join(audioDir, 'master.mp3');

    const srcVoice = fs.existsSync(dryWav) ? dryWav : fs.existsSync(masterWav) ? masterWav : masterMp3;
    if (!fs.existsSync(srcVoice)) return res.status(400).json({ ok: false, error: '请先为工程配音或拖入口播音频' });
    if (!fs.existsSync(dryWav)) fs.copyFileSync(srcVoice, dryWav);

    const mixedWav = path.join(audioDir, 'master_bgm.wav');
    await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'mix-bgm',
      '--voice',
      dryWav,
      '--bgm',
      bgmPath,
      '--output',
      mixedWav,
      '--gain-db',
      String(gainDb),
    ]);
    fs.copyFileSync(mixedWav, masterWav);
    await runCommand('ffmpeg', ['-y', '-hide_banner', '-v', 'error', '-i', masterWav, '-c:a', 'libmp3lame', '-b:a', '192k', masterMp3]);

    const sb = readJsonSafe<any>(sbPath, {});
    sb.audio = { ...(sb.audio || {}), bgmPath, bgmName, masterPath: masterWav, masterUrl: `/static/projects/${projId}/audio/master.mp3?t=${Date.now()}` };
    writeJson(sbPath, sb);
    res.json({ ok: true, masterUrl: sb.audio.masterUrl, bgmName });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 浏览全部可复用素材库（Vault 图片/视频 + 本地 E:\素材 + 3D IP 表情 + 本地 BGM 曲库） */
app.get('/api/vault/media', (_req, res) => {
  const items: Array<{ id: string; name: string; type: 'image' | 'video' | 'audio'; source: string; url: string; filePath: string }> = [];

  const scanDir = (dir: string, urlPrefix: string, source: string, exts: RegExp, forceType?: 'image' | 'video' | 'audio') => {
    if (!fs.existsSync(dir)) return;
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!exts.test(f)) continue;
        const fp = path.join(dir, f);
        if (fs.statSync(fp).isDirectory()) continue;
        const type = forceType || (/\.(mp4|mov|webm|mkv)$/i.test(f) ? 'video' : /\.(mp3|wav|m4a|flac)$/i.test(f) ? 'audio' : 'image');
        items.push({
          id: `${source}_${f}`,
          name: f,
          type,
          source,
          url: `${urlPrefix}/${encodeURIComponent(f)}`,
          filePath: fp,
        });
      }
    } catch {}
  };

  scanDir(path.join(VAULT_DIR, 'assets', 'images'), '/static/vault/assets/images', '已归档图片库', /\.(png|jpg|jpeg|webp)$/i, 'image');
  scanDir(path.join(VAULT_DIR, 'assets', 'videos'), '/static/vault/assets/videos', '已归档视频库', /\.(mp4|mov|webm)$/i, 'video');
  scanDir(path.join(VAULT_DIR, 'brand', 'expressions'), '/static/brand/expressions', '3D 表情包', /\.png$/i, 'image');
  const atlasJsonPath = path.join(VAULT_DIR, 'frame-atlas', 'atlas.json');
  if (fs.existsSync(atlasJsonPath)) {
    const atlas = readJsonSafe<any>(atlasJsonPath, { items: [] });
    for (const it of atlas?.items || []) {
      const imgs = Array.isArray(it.images) ? it.images : [];
      imgs.forEach((im: any, idx: number) => {
        if (!im?.src) return;
        const suffix = imgs.length > 1 ? ` (图${idx + 1})` : '';
        items.push({
          id: `frame_atlas_${it.id}_${idx}`,
          name: `${it.id} ${it.name}${suffix}`,
          type: 'image',
          source: '画风志 Frame Atlas',
          url: `/static/frame-atlas/${im.src}`,
          filePath: path.join(VAULT_DIR, 'frame-atlas', im.src),
        });
      });
    }
  }
  scanDir(LOCAL_MEDIA_DIR, '/static/local-media', '本地 E:\\素材', /\.(png|jpg|jpeg|webp|mp4|mov)$/i);
  scanDir(LOCAL_BGM_DIR, '/static/local-bgm', '本地 BGM 曲库', /\.(mp3|wav|m4a)$/i, 'audio');

  res.json({ ok: true, items: items.slice(0, 200) });
});

/** 扔一段真实口播音频/视频：去气口 + ASR词级字幕 + RMS口型包络 + 智能配镜 */
app.post('/api/projects/:id/upload-narration', upload.single('media'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: '请上传口播音频或视频文件' });
    const projId = String(req.params.id);
    const projDir = path.join(PROJECTS_DIR, projId);
    const audioDir = path.join(projDir, 'audio');
    ensureDir(audioDir);

    const ext = path.extname(req.file.originalname) || '.mp3';
    const rawSaved = path.join(audioDir, `raw_input${ext}`);
    fs.copyFileSync(req.file.path, rawSaved);

    const cutFlag = req.body?.cutSilence !== 'false';
    let workAudio = rawSaved;
    let cutReport = null;

    if (cutFlag) {
      const cutOut = path.join(audioDir, `cut_input${ext}`);
      cutReport = await runPythonJson('packages/audio-pipeline/smart_cut.py', [
        'cut-silence',
        '--input',
        rawSaved,
        '--output',
        cutOut,
      ]);
      workAudio = cutOut;
    }

    const masterMp3 = path.join(audioDir, 'master.mp3');
    const normRes = await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'normalize',
      '--input',
      workAudio,
      '--output',
      masterMp3,
    ]);

    const rmsJson = path.join(audioDir, 'rms_envelope.json');
    await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'rms',
      '--input',
      masterMp3,
      '--output',
      rmsJson,
      '--fps',
      '60',
    ]);

    const subJson = path.join(audioDir, 'subtitles.json');
    const subSrt = path.join(audioDir, 'subtitles.srt');
    const asrRes = await runPythonJson('packages/audio-pipeline/subtitle_engine.py', [
      '--input',
      masterMp3,
      '--out-json',
      subJson,
      '--out-srt',
      subSrt,
      '--model',
      'tiny',
    ]);

    // 回写工程分镜
    const sbPath = path.join(projDir, 'storyboard.json');
    const sb = readJsonSafe<any>(sbPath, {});
    const captions = readJsonSafe<any[]>(subJson, []);
    sb.totalDurationSec = normRes.duration_sec;
    sb.subtitles = captions;
    sb.audio = {
      masterPath: masterMp3,
      masterUrl: `/static/projects/${projId}/audio/master.mp3`,
      rmsPath: rmsJson,
      lufs: normRes.after_lufs,
      engine: 'uploaded-narration',
    };
    // 将所有现有镜头均匀铺满真实口播时长
    if (sb.scenes?.length) {
      const each = Number((normRes.duration_sec / sb.scenes.length).toFixed(2));
      sb.scenes.forEach((sc: any, i: number) => {
        sc.startSec = Number((i * each).toFixed(2));
        sc.durationSec = i === sb.scenes.length - 1 ? Number((normRes.duration_sec - i * each).toFixed(2)) : each;
      });
    }
    writeJson(sbPath, sb);

    res.json({ ok: true, cutReport, normRes, asrRes, storyboard: sb });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 对分镜表一键配音（声音克隆/Edge-TTS + 发音清洗 + -16 LUFS + RMS包络 + 自动配字幕） */
app.post('/api/projects/:id/voice', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const { engine = 'auto', voiceId, rate = '+5%', fps = 60 } = req.body || {};
    const projDir = path.join(PROJECTS_DIR, projId);
    const sbPath = path.join(projDir, 'storyboard.json');
    const audioDir = path.join(projDir, 'audio');
    const args = [
      'batch-storyboard',
      '--storyboard',
      sbPath,
      '--out-dir',
      audioDir,
      '--engine',
      engine,
      '--rate',
      rate,
      '--fps',
      String(fps),
    ];
    if (voiceId) args.push('--voice-id', voiceId);
    const result = await runPythonJson('packages/audio-pipeline/voice_clone.py', args);
    const updatedSb = readJsonSafe<any>(sbPath, {});
    updatedSb.audio.masterUrl = `/static/projects/${projId}/audio/master.mp3`;
    res.json({ ok: true, result, storyboard: updatedSb });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 一键渲染 60fps 全平台成片 + 自动执行 6 项 QA 质检 */
app.post('/api/projects/:id/render', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const { aspect = '9:16', fps = 60 } = req.body || {};
    const projDir = path.join(PROJECTS_DIR, projId);
    const sbPath = path.join(projDir, 'storyboard.json');
    const aspectSlug = aspect.replace(':', 'x');
    const outFile = `ipan_${projId}_${aspectSlug}_${fps}fps.mp4`;
    const outPath = path.join(projDir, 'renders', outFile);

    const renderRes = await runCommand('node', [
      path.join(REPO_ROOT, 'packages', 'remotion-engine', 'scripts', 'render.mjs'),
      '--mode',
      'video',
      '--storyboard',
      sbPath,
      '--out',
      outPath,
      '--aspect',
      aspect,
      '--fps',
      String(fps),
    ]);
    if (renderRes.code !== 0) {
      throw new Error(renderRes.stderr || renderRes.stdout);
    }

    // 自动跑 8 项 Auto-QA 严丝合缝质检
    const subPath = path.join(projDir, 'audio', 'subtitles.json');
    const rmsPath = path.join(projDir, 'audio', 'rms_envelope.json');
    const mouthDir = path.join(VAULT_DIR, 'brand', 'mouth');
    const qaArgs = [
      '--video',
      outPath,
      '--ip-png',
      path.join(VAULT_DIR, 'brand', 'ip_bust.png'),
      '--output',
      path.join(projDir, 'qa-report.json'),
    ];
    if (fs.existsSync(subPath)) qaArgs.push('--subtitles', subPath);
    if (fs.existsSync(rmsPath)) qaArgs.push('--rms', rmsPath);
    if (fs.existsSync(mouthDir)) qaArgs.push('--mouth-dir', mouthDir);
    const qaReport = await runPythonJson('packages/qa-gate/qa_gate.py', qaArgs);

    res.json({
      ok: true,
      videoUrl: `/static/projects/${projId}/renders/${outFile}`,
      outputPath: outPath,
      qaReport,
    });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 一键渲染多端 2K 大字艺术封面 PNG */
app.post('/api/projects/:id/render-cover', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const projDir = path.join(PROJECTS_DIR, projId);
    const coverDir = path.join(projDir, 'cover');
    ensureDir(coverDir);

    const config = req.body?.config;
    const aspects: string[] = req.body?.aspects || [config?.aspect || '16:9'];
    const cfgPath = path.join(coverDir, 'cover_config.json');
    writeJson(cfgPath, config);

    const outputs: Array<{ aspect: string; url: string; path: string }> = [];
    for (const asp of aspects) {
      const slug = asp.replace(':', 'x');
      const fileName = `cover_${config.template}_${slug}.png`;
      const outPath = path.join(coverDir, fileName);
      const r = await runCommand('node', [
        path.join(REPO_ROOT, 'packages', 'remotion-engine', 'scripts', 'render.mjs'),
        '--mode',
        'cover',
        '--config',
        cfgPath,
        '--out',
        outPath,
        '--aspect',
        asp,
      ]);
      if (r.code !== 0) throw new Error(r.stderr || r.stdout);
      outputs.push({ aspect: asp, url: `/static/projects/${projId}/cover/${fileName}`, path: outPath });
    }
    res.json({ ok: true, covers: outputs });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== 真正的「一键全自动出片」5步总控流水线（异步进度 + 全套交付） ========================
interface PipelineStepState {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  detail?: string;
}

interface OneClickJob {
  jobId: string;
  status: 'running' | 'done' | 'error';
  percent: number;
  mode: 'narration' | 'topic' | 'existing';
  projectId?: string;
  title?: string;
  steps: PipelineStepState[];
  videoUrl?: string;
  covers?: Array<{ aspect: string; url: string }>;
  qaReport?: any;
  publishKit?: any;
  jianyingDraft?: any;
  storyboard?: any;
  error?: string;
  createdAt: number;
}

const ONE_CLICK_JOBS = new Map<string, OneClickJob>();

function updateJobStep(
  job: OneClickJob,
  stepId: string,
  status: PipelineStepState['status'],
  detail: string,
  percent: number
) {
  const s = job.steps.find((x) => x.id === stepId);
  if (s) {
    s.status = status;
    s.detail = detail;
  }
  job.percent = Math.max(job.percent, percent);
}

app.get('/api/jobs/:jobId', (req, res) => {
  const job = ONE_CLICK_JOBS.get(String(req.params.jobId));
  if (!job) return res.status(404).json({ ok: false, error: '任务不存在或已过期' });
  res.json({ ok: true, job });
});

app.post('/api/pipeline/one-click', upload.single('media'), async (req, res) => {
  try {
    const mode = (req.body?.mode || (req.file ? 'narration' : req.body?.projectId ? 'existing' : 'topic')) as
      | 'narration'
      | 'topic'
      | 'existing';
    const aspect = String(req.body?.aspect || '9:16');
    const theme = String(req.body?.theme || 'obsidian-cyber');
    const fps = Number(req.body?.fps || 30);
    const captionStyle = String(req.body?.captionStyle || 'pill');
    const defaultTransition = String(req.body?.defaultTransition || 'smooth-slide');
    const cutSilence = req.body?.cutSilence !== 'false';
    const voiceEngine = String(req.body?.voiceEngine || 'auto');
    const skipCover = req.body?.skipCover === 'true';
    const topic = String(req.body?.topic || '').trim();
    const existingProjectId = String(req.body?.projectId || '').trim();
    const featuredBlocksRaw = req.body?.featuredBlocks;
    const featuredBlocks: string[] = Array.isArray(featuredBlocksRaw)
      ? featuredBlocksRaw
      : typeof featuredBlocksRaw === 'string' && featuredBlocksRaw
        ? JSON.parse(featuredBlocksRaw)
        : [];

    if (mode === 'narration' && !req.file) {
      return res.status(400).json({ ok: false, error: '请先拖入或选择一段口播视频/音频文件' });
    }
    if (mode === 'topic' && !topic) {
      return res.status(400).json({ ok: false, error: '请先输入一句话视频主题或选题' });
    }
    if (mode === 'existing' && !existingProjectId) {
      return res.status(400).json({ ok: false, error: '缺少目标工程 ID' });
    }

    const uploadedFile = req.file ? { path: req.file.path, originalname: req.file.originalname } : null;
    const jobId = `job_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
    const job: OneClickJob = {
      jobId,
      status: 'running',
      percent: 4,
      mode,
      title: topic || (uploadedFile ? Buffer.from(uploadedFile.originalname, 'latin1').toString('utf8') : existingProjectId),
      steps: [
        {
          id: 'script',
          label: mode === 'narration' ? '1. 口播去气口与响度归一' : mode === 'topic' ? '1. AI 总导演策划与爆款拆镜' : '1. 锁定当前工程分镜',
          status: 'pending',
        },
        {
          id: 'voice',
          label: mode === 'narration' ? '2. 离线词级字幕 & Rhubarb 8音素口型' : '2. 本地免费克隆配音 & 8音素精准口型',
          status: 'pending',
        },
        { id: 'render', label: `3. 渲染 ${aspect} @ ${fps}fps 电影级成片`, status: 'pending' },
        { id: 'qa', label: '4. 8 项 Auto-QA 严苛体检', status: 'pending' },
        { id: 'package', label: '5. 生成 2K 大字封面 + 4 平台文案 + 剪映草稿', status: 'pending' },
      ],
      createdAt: Date.now(),
    };
    ONE_CLICK_JOBS.set(jobId, job);

    // 立即响应 jobId，后台异步全自动执行 5 步
    res.json({ ok: true, jobId, job });

    (async () => {
      let projId = existingProjectId;
      let projDir = projId ? path.join(PROJECTS_DIR, projId) : '';
      let sb: any = null;
      try {
        // ========== STEP 1 & 2: 准备工程、音频、字幕、平滑口型 ==========
        if (mode === 'narration' && uploadedFile) {
          updateJobStep(job, 'script', 'running', '正在导入原声、自动剪除静音气口并归一化至 -16 LUFS...', 10);
          projId = `proj_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
          job.projectId = projId;
          projDir = path.join(PROJECTS_DIR, projId);
          const audioDir = path.join(projDir, 'audio');
          const mediaDir = path.join(projDir, 'media');
          ensureDir(audioDir);
          ensureDir(mediaDir);

          const origName = Buffer.from(uploadedFile.originalname, 'latin1').toString('utf8');
          const ext = path.extname(origName).toLowerCase() || '.mp3';
          const isVideo = /\.(mp4|mov|mkv|webm|avi)$/i.test(ext);
          const rawSaved = path.join(audioDir, `raw_input${ext}`);
          fs.copyFileSync(uploadedFile.path, rawSaved);

          let sourceVideoUrl: string | undefined;
          if (isVideo) {
            const vidCopy = path.join(mediaDir, `source_narration${ext}`);
            fs.copyFileSync(rawSaved, vidCopy);
            sourceVideoUrl = `/static/projects/${projId}/media/source_narration${ext}`;
          }

          let workAudio = rawSaved;
          let savedSec = 0;
          if (cutSilence) {
            const cutOut = path.join(audioDir, `cut_input${isVideo ? '.mp3' : ext}`);
            const cutReport = await runPythonJson('packages/audio-pipeline/smart_cut.py', [
              'cut-silence',
              '--input',
              rawSaved,
              '--output',
              cutOut,
            ]);
            workAudio = cutOut;
            savedSec = cutReport?.saved_sec || 0;
          }

          const masterWav = path.join(audioDir, 'master.wav');
          const masterMp3 = path.join(audioDir, 'master.mp3');
          const normRes = await runPythonJson('packages/audio-pipeline/audio_post.py', [
            'normalize',
            '--input',
            workAudio,
            '--output',
            masterWav,
          ]);
          await runCommand('ffmpeg', ['-y', '-hide_banner', '-v', 'error', '-i', masterWav, '-c:a', 'libmp3lame', '-b:a', '192k', masterMp3]);
          updateJobStep(job, 'script', 'done', `已去静音 ${savedSec}s · 响度 ${normRes.after_lufs} LUFS · 时长 ${normRes.duration_sec}s`, 22);

          updateJobStep(job, 'voice', 'running', '正在离线识别词级字幕、本地纠错、提取 Rhubarb 8 音素精准口型并自动配镜...', 28);
          const subJson = path.join(audioDir, 'subtitles.json');
          const subSrt = path.join(audioDir, 'subtitles.srt');
          const asrRes = await runPythonJson('packages/audio-pipeline/subtitle_engine.py', [
            '--input',
            masterWav,
            '--out-json',
            subJson,
            '--out-srt',
            subSrt,
            '--model',
            'tiny',
          ]);
          const rmsJson = path.join(audioDir, 'rms_envelope.json');
          await runPythonJson('packages/audio-pipeline/audio_post.py', [
            'rms',
            '--input',
            masterWav,
            '--output',
            rmsJson,
            '--fps',
            String(fps),
            '--subtitles',
            subJson,
          ]);

          const cleanTitle = topic || path.basename(origName, ext) || '口播一键爆款大片';
          job.title = cleanTitle;
          const distilledRec = await runPythonJson('packages/viral-radar/distiller.py', [
            '--title',
            cleanTitle,
            '--transcript',
            asrRes.full_text || '',
            '--platform',
            aspect === '16:9' ? 'bilibili' : 'douyin',
            '--no-save',
          ]);
          const d = distilledRec.distilled || {};
          const captions = readJsonSafe<any[]>(subJson, []);
          const rawScenes = d.remake_scenes || [];
          const sceneCount = Math.max(1, rawScenes.length);
          const totalDur = Number(normRes.duration_sec || 15);
          const each = totalDur / sceneCount;

          const scenes = rawScenes.map((s: any, idx: number) => ({
            id: `s${idx + 1}`,
            block: isVideo && idx === 0 ? 'IP18_BrowserShowcase' : featuredBlocks[idx] || s.block || 'IP17_KineticType',
            kicker: s.kicker || `0${idx + 1} / 核心章节`,
            title: s.title || cleanTitle,
            subtitle: s.subtitle || '',
            narration: s.narration || '',
            startSec: Number((idx * each).toFixed(3)),
            durationSec: Number((idx === sceneCount - 1 ? totalDur - idx * each : each).toFixed(3)),
            themeOverride: idx % 2 === 1 && theme === 'obsidian-cyber' ? 'mist-editorial' : undefined,
            emotion: s.emotion || 'explain',
            transition: defaultTransition,
            sfx: 'auto',
            bullets: s.bullets || [],
            mediaUrl: isVideo && idx === 0 ? sourceVideoUrl : undefined,
            mediaType: isVideo && idx === 0 ? 'video' : undefined,
          }));

          const rmsObj = readJsonSafe<any>(rmsJson, {});
          sb = {
            projectId: projId,
            title: cleanTitle,
            brandName: 'iPanStudio',
            episodeTag: 'EP.01',
            theme,
            aspect,
            fps,
            totalDurationSec: totalDur,
            captionStyle,
            defaultTransition,
            autoSfx: true,
            avatar: {
              enabled: true,
              bustUrl: '/static/brand/ip_bust.png',
              avatarUrl: '/static/brand/ip_avatar.png',
              fullUrl: '/static/brand/ip_full.png',
              mouthFrames: [
                '/static/brand/mouth/mouth_0_closed.png',
                '/static/brand/mouth/mouth_1_slight.png',
                '/static/brand/mouth/mouth_2_open.png',
                '/static/brand/mouth/mouth_3_wide.png',
              ],
              name: 'iPan AI',
            },
            audio: {
              masterPath: masterWav,
              masterMp3Path: masterMp3,
              masterUrl: `/static/projects/${projId}/audio/master.mp3?v=${Date.now()}`,
              rmsPath: rmsJson,
              rmsData: rmsObj.rms || [],
              mouthData: rmsObj.mouth || [],
              mouthOpenData: rmsObj.mouth_open || [],
              prosodyData: rmsObj.prosody || [],
              lufs: normRes.after_lufs,
              engine: 'uploaded-narration',
            },
            scenes,
            subtitles: captions,
            cover: {
              template: d.cover_recipe?.template || 'C01_ImpactBold',
              theme,
              aspect: aspect === '9:16' ? '3:4' : '16:9',
              episodeTag: 'EP.01',
              badge: d.cover_recipe?.badge || '口播一键成片 · 60FPS',
              headlineTop: d.cover_recipe?.headline_top || cleanTitle.slice(0, 8),
              headlineFocus: d.cover_recipe?.headline_focus || '自动字幕+动效',
              headlineBottom: d.cover_recipe?.headline_bottom || '原声口播 · 智能剪辑',
              subTags: ['60FPS', '自动字幕', '流畅对口型'],
              showAvatar: true,
              avatarUrl: '/static/brand/ip_bust.png',
              avatarScale: 1.0,
              brandName: 'iPanStudio',
            },
          };
          writeJson(path.join(projDir, 'storyboard.json'), sb);
          updateJobStep(job, 'voice', 'done', `已精校 ${captions.length} 条词级字幕 · 匹配 ${scenes.length} 镜电影动效`, 44);
        } else if (mode === 'topic') {
          updateJobStep(job, 'script', 'running', 'AI 总导演正在拆解爆款结构、撰写口播稿与大字封面配方...', 12);
          projId = `proj_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
          job.projectId = projId;
          projDir = path.join(PROJECTS_DIR, projId);
          ensureDir(projDir);

          const distilledRec = await runPythonJson('packages/viral-radar/distiller.py', [
            '--title',
            topic,
            '--transcript',
            '',
            '--platform',
            aspect === '16:9' ? 'bilibili' : 'douyin',
          ]);
          const d = distilledRec.distilled || {};
          let cursor = 0;
          const scenes = (d.remake_scenes || []).map((s: any, idx: number) => {
            const dur = Math.max(3.2, Math.min(6.5, Number(((s.narration || '').length / 4.8).toFixed(1)) || 4.2));
            const item = {
              id: `s${idx + 1}`,
              block: featuredBlocks[idx] || s.block || 'IP01_HeroTitle',
              kicker: s.kicker || `0${idx + 1} / 核心章节`,
              title: s.title || topic,
              subtitle: s.subtitle || '',
              narration: s.narration || '',
              startSec: Number(cursor.toFixed(2)),
              durationSec: dur,
              themeOverride: idx % 2 === 1 && theme === 'obsidian-cyber' ? 'mist-editorial' : undefined,
              emotion: s.emotion || 'explain',
              transition: defaultTransition,
              sfx: 'auto',
              bullets: s.bullets || [],
            };
            cursor += dur;
            return item;
          });
          const coverRecipe = d.cover_recipe || {};
          sb = {
            projectId: projId,
            title: topic,
            brandName: 'iPanStudio',
            episodeTag: 'EP.01',
            theme,
            aspect,
            fps,
            totalDurationSec: Number(cursor.toFixed(2)),
            captionStyle,
            defaultTransition,
            autoSfx: true,
            avatar: {
              enabled: true,
              bustUrl: '/static/brand/ip_bust.png',
              avatarUrl: '/static/brand/ip_avatar.png',
              fullUrl: '/static/brand/ip_full.png',
              name: 'iPanStudio',
            },
            scenes,
            subtitles: [],
            cover: {
              template: coverRecipe.template || 'C01_ImpactBold',
              theme,
              aspect: aspect === '9:16' ? '3:4' : '16:9',
              episodeTag: 'EP.01',
              badge: coverRecipe.badge || 'AI 爆款实战 · 60FPS',
              headlineTop: coverRecipe.headline_top || topic.slice(0, 8),
              headlineFocus: coverRecipe.headline_focus || '一键全自动出片',
              headlineBottom: coverRecipe.headline_bottom || '声音克隆 · 高级动效 · 自动字幕',
              subTags: ['60FPS 电影感', '全平台适配', '开源免费'],
              showAvatar: true,
              avatarUrl: '/static/brand/ip_bust.png',
              avatarScale: 1.0,
              brandName: 'iPanStudio',
            },
          };
          const sbPath = path.join(projDir, 'storyboard.json');
          writeJson(sbPath, sb);
          updateJobStep(job, 'script', 'done', `已完成 ${scenes.length} 镜爆款脚本与封面配方`, 24);

          updateJobStep(job, 'voice', 'running', '正在发音清洗 → 克隆/主播配音 → -16 LUFS → 生成词级字幕与流畅口型...', 30);
          const voiceRes = await runPythonJson('packages/audio-pipeline/voice_clone.py', [
            'batch-storyboard',
            '--storyboard',
            sbPath,
            '--out-dir',
            path.join(projDir, 'audio'),
            '--engine',
            voiceEngine,
            '--rate',
            '+5%',
            '--fps',
            String(fps),
          ]);
          sb = readJsonSafe<any>(sbPath, sb);
          sb.audio = sb.audio || {};
          sb.audio.masterUrl = `/static/projects/${projId}/audio/master.mp3?v=${Date.now()}`;
          writeJson(sbPath, sb);
          updateJobStep(
            job,
            'voice',
            'done',
            `${voiceRes.engine_used || 'auto'} · ${voiceRes.lufs || -16} LUFS · ${voiceRes.caption_count || 0} 条词级字幕`,
            45
          );
        } else {
          // existing 模式：直接基于当前工程全自动补齐配音（如缺失）+ 渲染 + QA + 封面 + 文案
          job.projectId = projId;
          const sbPath = path.join(projDir, 'storyboard.json');
          if (!fs.existsSync(sbPath)) throw new Error(`工程 ${projId} 不存在`);
          sb = readJsonSafe<any>(sbPath, null);
          job.title = sb.title || projId;
          updateJobStep(job, 'script', 'done', `已锁定 ${sb.scenes?.length || 0} 个精剪分镜`, 18);

          const masterMp3 = path.join(projDir, 'audio', 'master.mp3');
          const masterWav = path.join(projDir, 'audio', 'master.wav');
          const hasExistingAudio = fs.existsSync(masterMp3) || fs.existsSync(masterWav);
          if (!hasExistingAudio) {
            updateJobStep(job, 'voice', 'running', '检测到尚无配音，正在自动执行声音克隆/配音 + 字幕 + 平滑口型...', 28);
            const voiceRes = await runPythonJson('packages/audio-pipeline/voice_clone.py', [
              'batch-storyboard',
              '--storyboard',
              sbPath,
              '--out-dir',
              path.join(projDir, 'audio'),
              '--engine',
              voiceEngine,
              '--rate',
              '+5%',
              '--fps',
              String(sb.fps || fps),
            ]);
            sb = readJsonSafe<any>(sbPath, sb);
            updateJobStep(job, 'voice', 'done', `${voiceRes.engine_used || 'auto'} 配音完成`, 44);
          } else {
            updateJobStep(job, 'voice', 'done', `沿用当前已同步音轨与 ${sb.subtitles?.length || 0} 条字幕`, 42);
          }
        }

        // 强制启用纯本地 8 音素精准口型（零收费、秒级响应）
        if (sb?.avatar) {
          sb.avatar.lipSyncMode = 'phoneme-viseme';
          writeJson(path.join(projDir, 'storyboard.json'), sb);
        }

        // ========== STEP 3: Remotion 全平台高清成片渲染 ==========
        const renderAspect = req.body?.aspect ? String(req.body.aspect) : sb.aspect || aspect;
        const renderFps = req.body?.fps ? Number(req.body.fps) : sb.fps || fps;
        updateJobStep(job, 'render', 'running', `正在调用 Remotion 合成 ${renderAspect} @ ${renderFps}fps 电影级成片（含转场与 SFX）...`, 55);
        const sbPath = path.join(projDir, 'storyboard.json');
        const aspectSlug = renderAspect.replace(':', 'x');
        const outFile = `ipan_${projId}_${aspectSlug}_${renderFps}fps.mp4`;
        const outPath = path.join(projDir, 'renders', outFile);
        const renderRes = await runCommand('node', [
          path.join(REPO_ROOT, 'packages', 'remotion-engine', 'scripts', 'render.mjs'),
          '--mode',
          'video',
          '--storyboard',
          sbPath,
          '--out',
          outPath,
          '--aspect',
          renderAspect,
          '--fps',
          String(renderFps),
          '--speed',
          renderFps >= 60 ? 'quality' : 'fast',
        ]);
        if (renderRes.code !== 0) throw new Error(renderRes.stderr || renderRes.stdout || '视频渲染失败');
        job.videoUrl = `/static/projects/${projId}/renders/${outFile}?v=${Date.now()}`;
        updateJobStep(job, 'render', 'done', `高清成片已导出：${outFile}`, 78);

        // ========== STEP 4: 8 项 Auto-QA 严苛体检 ==========
        updateJobStep(job, 'qa', 'running', '正在核验音画毫秒同步、-16 LUFS 响度、口型帧锁与抠图边缘...', 82);
        const subPath = path.join(projDir, 'audio', 'subtitles.json');
        const rmsPath = path.join(projDir, 'audio', 'rms_envelope.json');
        const mouthDir = path.join(VAULT_DIR, 'brand', 'mouth');
        const qaArgs = ['--video', outPath, '--ip-png', path.join(VAULT_DIR, 'brand', 'ip_bust.png'), '--output', path.join(projDir, 'qa-report.json')];
        if (fs.existsSync(subPath)) qaArgs.push('--subtitles', subPath);
        if (fs.existsSync(rmsPath)) qaArgs.push('--rms', rmsPath);
        if (fs.existsSync(mouthDir)) qaArgs.push('--mouth-dir', mouthDir);
        const qaReport = await runPythonJson('packages/qa-gate/qa_gate.py', qaArgs);
        job.qaReport = qaReport;
        updateJobStep(job, 'qa', 'done', `${qaReport.score} 分 · ${qaReport.grade}`, 88);

        // ========== STEP 5: 同步生成 2K 大字封面 + 4 平台爆款文案 + 剪映草稿 ==========
        updateJobStep(job, 'package', 'running', '正在生成 2K 大字艺术封面、4 平台爆款发布文案与剪映草稿包...', 92);
        const covers: Array<{ aspect: string; url: string }> = [];
        if (!skipCover) {
          const coverDir = path.join(projDir, 'cover');
          ensureDir(coverDir);
          const coverCfg = sb.cover || {
            template: 'C01_ImpactBold',
            theme: sb.theme || theme,
            aspect: renderAspect === '16:9' ? '16:9' : '3:4',
            episodeTag: sb.episodeTag || 'EP.01',
            badge: 'AI 爆款实战 · 60FPS',
            headlineTop: (sb.title || 'AI 效率神器').slice(0, 8),
            headlineFocus: '一键全自动出片',
            headlineBottom: '自动字幕 · 电影动效 · 流畅口型',
            subTags: ['60FPS', '全平台适配'],
            showAvatar: true,
            avatarUrl: '/static/brand/ip_bust.png',
            avatarScale: 1.0,
            brandName: sb.brandName || 'iPanStudio',
          };
          const cfgPath = path.join(coverDir, 'cover_config.json');
          writeJson(cfgPath, coverCfg);
          const coverAspects = renderAspect === '16:9' ? ['16:9', '3:4'] : ['3:4', '16:9'];
          for (const cAsp of coverAspects) {
            const cSlug = cAsp.replace(':', 'x');
            const cName = `cover_${coverCfg.template || 'C01'}_${cSlug}.png`;
            const cOut = path.join(coverDir, cName);
            const cr = await runCommand('node', [
              path.join(REPO_ROOT, 'packages', 'remotion-engine', 'scripts', 'render.mjs'),
              '--mode',
              'cover',
              '--config',
              cfgPath,
              '--out',
              cOut,
              '--aspect',
              cAsp,
            ]);
            if (cr.code === 0) {
              covers.push({ aspect: cAsp, url: `/static/projects/${projId}/cover/${cName}?v=${Date.now()}` });
            }
          }
        }
        job.covers = covers;

        try {
          const pk = await runPythonJson('packages/export-pipeline/jianying_draft.py', ['publish-kit', '--project-dir', projDir]);
          job.publishKit = pk.kit;
        } catch {}

        try {
          const jy = await runPythonJson('packages/export-pipeline/jianying_draft.py', ['export-draft', '--project-dir', projDir]);
          job.jianyingDraft = jy;
        } catch {}

        job.storyboard = readJsonSafe<any>(sbPath, sb);
        updateJobStep(job, 'package', 'done', `已备齐 ${covers.length} 张 2K 封面 + 4 平台文案 + 剪映草稿`, 100);
        job.status = 'done';
      } catch (err: any) {
        const cur = job.steps.find((s) => s.status === 'running') || job.steps.find((s) => s.status === 'pending');
        if (cur) {
          cur.status = 'error';
          cur.detail = err?.message || '处理异常';
        }
        job.status = 'error';
        job.error = err?.message || String(err);
      }
    })();
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== 本地 8 音素精准对口型重算 (Rhubarb + pypinyin 零费用) ========================
app.post('/api/projects/:id/refresh-phonemes', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const projDir = path.join(PROJECTS_DIR, projId);
    const sbPath = path.join(projDir, 'storyboard.json');
    const sb = readJsonSafe<any>(sbPath, {});
    const audioDir = path.join(projDir, 'audio');
    const masterAudio = fs.existsSync(path.join(audioDir, 'master.wav'))
      ? path.join(audioDir, 'master.wav')
      : path.join(audioDir, 'master.mp3');
    if (!fs.existsSync(masterAudio)) {
      return res.status(400).json({ ok: false, error: '当前工程尚无音频，请先生成配音或拖入口播' });
    }
    const rmsJson = path.join(audioDir, 'rms_envelope.json');
    const subJson = path.join(audioDir, 'subtitles.json');
    const args = ['--audio', masterAudio, '--output', rmsJson, '--fps', String(sb.fps || 30)];
    if (fs.existsSync(subJson)) args.push('--subtitles', subJson);
    const result = await runPythonJson('packages/audio-pipeline/phoneme_lipsync.py', args);
    res.json({ ok: true, result });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== SFX 音效库 / 纯本地字幕整理 / 长视频切片 / 剪映草稿 & 发布文案 ========================
app.get('/api/sfx', async (_req, res) => {
  try {
    const manifestPath = path.join(VAULT_DIR, 'assets', 'sfx', 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      await runPythonJson('packages/audio-pipeline/sfx_synth.py', ['--out-dir', path.dirname(manifestPath)]);
    }
    const items = readJsonSafe<any[]>(manifestPath, []);
    res.json({ ok: true, items });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 纯本地零费用字幕一键整理：错词清洗(polish) / 爆款节奏规范断句(reflow) / 双语副行编辑(bilingual) */
app.post('/api/projects/:id/subtitles/action', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const { action = 'polish', subtitles } = req.body || {};
    const projDir = path.join(PROJECTS_DIR, projId);
    const sbPath = path.join(projDir, 'storyboard.json');
    if (!fs.existsSync(sbPath)) return res.status(404).json({ ok: false, error: '工程不存在' });
    const sb = readJsonSafe<any>(sbPath, null);
    const audioDir = path.join(projDir, 'audio');
    ensureDir(audioDir);
    const subJson = path.join(audioDir, 'subtitles.json');
    const subSrt = path.join(audioDir, 'subtitles.srt');
    const sourceSubs = Array.isArray(subtitles) ? subtitles : sb.subtitles || [];
    writeJson(subJson, sourceSubs);

    const safeAction = ['polish', 'reflow', 'bilingual'].includes(action) ? action : 'polish';
    const maxLen = sb.aspect === '16:9' ? '18' : '14';
    const out = await runPythonJson('packages/audio-pipeline/subtitle_engine.py', [
      '--action',
      safeAction,
      '--input',
      subJson,
      '--out-json',
      subJson,
      '--out-srt',
      subSrt,
      '--max-len',
      maxLen,
    ]);
    sb.subtitles = out.captions || sourceSubs;
    if (safeAction === 'bilingual') {
      sb.captionStyle = 'bilingual-cinema';
    }
    writeJson(sbPath, sb);
    res.json({ ok: true, action: safeAction, subtitles: sb.subtitles, captionStyle: sb.captionStyle });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 长视频爆款高能切片 Step 1：拖入长视频 → AI 自动扫描全片字幕并甄选 3~5 段黄金高能切片 */
app.post('/api/projects/auto-clip/analyze', upload.single('media'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: '请拖入或选择一段长视频素材' });
    const sessionId = `clip_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
    const workDir = path.join(VAULT_DIR, 'assets', 'autoclip_sessions', sessionId);
    ensureDir(workDir);
    const origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(origName).toLowerCase() || '.mp4';
    const savedVideo = path.join(workDir, `source${ext}`);
    fs.copyFileSync(req.file.path, savedVideo);

    const analysis = await runPythonJson('packages/audio-pipeline/broll_engine.py', [
      'auto-clip',
      '--input',
      savedVideo,
      '--work-dir',
      workDir,
      '--max-clips',
      String(req.body?.maxClips || 4),
    ]);
    res.json({ ok: true, sessionId, sourcePath: savedVideo, originalName: origName, ...analysis });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 长视频爆款高能切片 Step 2：一键将选中的高能片段裁剪并转化为独立 60fps 精剪工程 */
app.post('/api/projects/auto-clip/create', async (req, res) => {
  try {
    const {
      sourcePath,
      startSec,
      endSec,
      title = '高能爆款切片',
      aspect = '9:16',
      theme = 'obsidian-cyber',
      fps = 60,
      captionStyle = 'tiktok-bounce',
    } = req.body || {};
    if (!sourcePath || !fs.existsSync(sourcePath)) {
      return res.status(400).json({ ok: false, error: '源视频文件不存在，请重新拖入分析' });
    }

    const projectId = `proj_${Date.now().toString(36)}_${uuidv4().slice(0, 4)}`;
    const projDir = path.join(PROJECTS_DIR, projectId);
    const audioDir = path.join(projDir, 'audio');
    const mediaDir = path.join(projDir, 'media');
    ensureDir(audioDir);
    ensureDir(mediaDir);

    const clippedVideo = path.join(mediaDir, 'highlight_clip.mp4');
    await runPythonJson('packages/audio-pipeline/broll_engine.py', [
      'extract-clip',
      '--input',
      sourcePath,
      '--output',
      clippedVideo,
      '--start',
      String(startSec || 0),
      '--end',
      String(endSec || 30),
    ]);

    const masterWav = path.join(audioDir, 'master.wav');
    const masterMp3 = path.join(audioDir, 'master.mp3');
    const normRes = await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'normalize',
      '--input',
      clippedVideo,
      '--output',
      masterWav,
    ]);
    await runCommand('ffmpeg', ['-y', '-hide_banner', '-v', 'error', '-i', masterWav, '-c:a', 'libmp3lame', '-b:a', '192k', masterMp3]);

    const subJson = path.join(audioDir, 'subtitles.json');
    const subSrt = path.join(audioDir, 'subtitles.srt');
    const asrRes = await runPythonJson('packages/audio-pipeline/subtitle_engine.py', [
      '--input',
      masterWav,
      '--out-json',
      subJson,
      '--out-srt',
      subSrt,
      '--model',
      'tiny',
    ]);

    const rmsJson = path.join(audioDir, 'rms_envelope.json');
    await runPythonJson('packages/audio-pipeline/audio_post.py', [
      'rms',
      '--input',
      masterWav,
      '--output',
      rmsJson,
      '--fps',
      String(fps),
      '--subtitles',
      subJson,
    ]);

    const captions = readJsonSafe<any[]>(subJson, []);
    const rmsObj = readJsonSafe<any>(rmsJson, {});
    const totalDur = Number(normRes.duration_sec || Math.max(5, Number(endSec) - Number(startSec)));
    const clipUrl = `/static/projects/${projectId}/media/highlight_clip.mp4`;

    // 黄金 3 段切片节奏：高能破题大字 + 原片聚焦实景 + 收尾引导
    const d1 = Number(Math.min(3.5, totalDur * 0.22).toFixed(2));
    const d3 = Number(Math.min(3.5, totalDur * 0.2).toFixed(2));
    const d2 = Number(Math.max(2.0, totalDur - d1 - d3).toFixed(2));
    const scenes = [
      {
        id: 's1',
        block: 'IP22_FullBleedBroll',
        kicker: '01 / 高能原片直击',
        title,
        subtitle: '长视频 AI 智能甄选爆款片段',
        narration: captions[0]?.text || title,
        startSec: 0,
        durationSec: d1,
        transition: 'zoom-burst',
        sfx: 'bass_drop',
        mediaUrl: clipUrl,
        mediaType: 'video',
      },
      {
        id: 's2',
        block: 'IP18_BrowserShowcase',
        kicker: '02 / 核心干货高光',
        title,
        subtitle: asrRes.full_text?.slice(0, 28) || '精华实操画面',
        narration: asrRes.full_text || title,
        startSec: d1,
        durationSec: d2,
        transition: 'smooth-slide',
        sfx: 'whoosh_fast',
        mediaUrl: clipUrl,
        mediaType: 'video',
      },
      {
        id: 's3',
        block: 'IP16_OutroCTA',
        kicker: '03 / 收藏跟学',
        title: '完整版已就绪 · 点赞收藏不迷路',
        subtitle: '关注获取更多 AI 高效实操',
        narration: captions[captions.length - 1]?.text || '点赞收藏跟学',
        startSec: Number((d1 + d2).toFixed(2)),
        durationSec: d3,
        transition: 'cross-blur',
        sfx: 'success_chord',
      },
    ];

    const storyboard = {
      projectId,
      title,
      brandName: 'iPanStudio',
      episodeTag: 'CLIP',
      theme,
      aspect,
      fps,
      totalDurationSec: totalDur,
      captionStyle,
      defaultTransition: 'zoom-burst',
      autoSfx: true,
      avatar: {
        enabled: true,
        bustUrl: '/static/brand/ip_bust.png',
        avatarUrl: '/static/brand/ip_avatar.png',
        fullUrl: '/static/brand/ip_full.png',
        mouthFrames: [
          '/static/brand/mouth/mouth_0_closed.png',
          '/static/brand/mouth/mouth_1_slight.png',
          '/static/brand/mouth/mouth_2_open.png',
          '/static/brand/mouth/mouth_3_wide.png',
        ],
        name: 'iPan AI',
      },
      audio: {
        masterPath: masterWav,
        masterMp3Path: masterMp3,
        masterUrl: `/static/projects/${projectId}/audio/master.mp3?v=${Date.now()}`,
        rmsPath: rmsJson,
        rmsData: rmsObj.rms || [],
        mouthData: rmsObj.mouth || [],
        mouthOpenData: rmsObj.mouth_open || [],
        prosodyData: rmsObj.prosody || [],
        lufs: normRes.after_lufs,
        engine: 'auto-clip',
      },
      scenes,
      subtitles: captions,
    };

    writeJson(path.join(projDir, 'storyboard.json'), storyboard);
    res.json({ ok: true, projectId, storyboard });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 借鉴 pyJianYingDraft：一键导出剪映专业版标准草稿目录 */
app.post('/api/projects/:id/export-jianying', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const projDir = path.join(PROJECTS_DIR, projId);
    const syncToJianying = Boolean(req.body?.syncToJianying);
    const args = ['export-draft', '--project-dir', projDir];
    if (syncToJianying) args.push('--sync-jianying');
    const data = await runPythonJson('packages/export-pipeline/jianying_draft.py', args);
    res.json({ ok: true, ...data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** 一键生成 抖音 / 小红书 / B站 / 视频号 4 平台爆款标题、话题标签与置顶首评 */
app.post('/api/projects/:id/publish-kit', async (req, res) => {
  try {
    const projId = String(req.params.id);
    const projDir = path.join(PROJECTS_DIR, projId);
    const data = await runPythonJson('packages/export-pipeline/jianying_draft.py', [
      'publish-kit',
      '--project-dir',
      projDir,
    ]);
    res.json({ ok: true, ...data });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== Frame Atlas 画风人物库 & 自定义人物资产更换 ========================
function parseFrameAtlasCatalog(): any[] {
  const atlasPath = path.join(VAULT_DIR, 'frame-atlas', 'atlas.js');
  if (!fs.existsSync(atlasPath)) return [];
  try {
    const raw = fs.readFileSync(atlasPath, 'utf-8').trim();
    const startIdx = raw.indexOf('[');
    const endIdx = raw.lastIndexOf(']');
    if (startIdx < 0 || endIdx < 0) return [];
    const arr = JSON.parse(raw.slice(startIdx, endIdx + 1));
    return Array.isArray(arr)
      ? arr.map((item: any) => ({
          ...item,
          images: (item.images || []).map((img: any) => ({
            ...img,
            url: `/static/frame-atlas/${img.src}`,
            thumbUrl: `/static/frame-atlas/${img.thumb || img.src}`,
          })),
        }))
      : [];
  } catch {
    return [];
  }
}

app.get('/api/frame-atlas', (_req, res) => {
  const items = parseFrameAtlasCatalog();
  const categories = Array.from(new Set(items.map((x: any) => x.category).filter(Boolean)));
  const avatarsDir = path.join(VAULT_DIR, 'brand', 'avatars');
  const customAvatars: Array<{ id: string; label: string; url: string }> = [];
  if (fs.existsSync(avatarsDir)) {
    for (const f of fs.readdirSync(avatarsDir)) {
      if (/\.(png|jpg|jpeg|webp)$/i.test(f)) {
        customAvatars.push({
          id: f,
          label: path.basename(f, path.extname(f)),
          url: `/static/brand/avatars/${encodeURIComponent(f)}`,
        });
      }
    }
  }
  const activeAvatar = readJsonSafe<any>(path.join(VAULT_DIR, 'brand', 'active_avatar.json'), {
    useCustomAvatar: false,
    customImageUrl: '',
    customImageLabel: '默认 3D 口型主播',
  });
  res.json({
    ok: true,
    installed: items.length > 0,
    viewerUrl: '/static/frame-atlas/index.html',
    count: items.length,
    categories,
    items,
    customAvatars,
    activeAvatar,
  });
});

app.post('/api/brand/avatars/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: '请选择一张人物图片 (PNG/JPG/WEBP)' });
    const origName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(origName).toLowerCase() || '.png';
    const label = String(req.body?.label || path.basename(origName, ext) || '自定义主播').trim().slice(0, 24);
    const safeName = `${label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_')}_${Date.now().toString(36)}${ext}`;
    const destDir = path.join(VAULT_DIR, 'brand', 'avatars');
    ensureDir(destDir);
    const destPath = path.join(destDir, safeName);
    fs.copyFileSync(req.file.path, destPath);
    try {
      fs.unlinkSync(req.file.path);
    } catch {}
    res.json({
      ok: true,
      avatar: {
        id: safeName,
        label,
        url: `/static/brand/avatars/${encodeURIComponent(safeName)}`,
      },
    });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post('/api/brand/active-avatar', (req, res) => {
  try {
    const { useCustomAvatar = false, customImageUrl = '', customImageLabel = '默认 3D 口型主播' } = req.body || {};
    const cfg = { useCustomAvatar: Boolean(useCustomAvatar), customImageUrl, customImageLabel };
    writeJson(path.join(VAULT_DIR, 'brand', 'active_avatar.json'), cfg);
    res.json({ ok: true, activeAvatar: cfg });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// ======================== Vault 资产库 & AGENTS.md 常驻审美记忆 ========================
app.get('/api/vault', (_req, res) => {
  const skills = readJsonSafe(path.join(VAULT_DIR, 'skills', 'registry.json'), []);
  const formulas = readJsonSafe(path.join(VAULT_DIR, 'formulas', 'distilled_formulas.json'), []);
  const voices = readJsonSafe(path.join(VAULT_DIR, 'brand', 'voices.json'), []);

  // 扫描本地音乐库 (优先环境变量 IPAN_BGM_DIR 或 F:\iMusic)
  const bgmDir = process.env.IPAN_BGM_DIR || 'F:\\iMusic';
  let bgmList: Array<{ name: string; path: string }> = [];
  if (fs.existsSync(bgmDir)) {
    try {
      bgmList = fs
        .readdirSync(bgmDir)
        .filter((f) => /\.(mp3|wav|m4a|flac)$/i.test(f))
        .slice(0, 40)
        .map((f) => ({ name: f, path: path.join(bgmDir, f) }));
    } catch {
      bgmList = [];
    }
  }

  const atlasPath = path.join(VAULT_DIR, 'frame-atlas', 'atlas.json');
  const atlasMeta = fs.existsSync(atlasPath) ? readJsonSafe<any>(atlasPath, { meta: {} })?.meta : null;

  res.json({
    ok: true,
    skills,
    formulas,
    voices,
    bgmDir,
    bgmCount: bgmList.length,
    bgmSample: bgmList.slice(0, 15),
    frameAtlasCount: atlasMeta?.styleCount || 0,
    frameAtlasUrl: fs.existsSync(path.join(VAULT_DIR, 'frame-atlas', 'index.html'))
      ? '/static/frame-atlas/index.html'
      : null,
    brand: {
      bustUrl: '/static/brand/ip_bust.png',
      avatarUrl: '/static/brand/ip_avatar.png',
      fullUrl: '/static/brand/ip_full.png',
    },
  });
});

// ======================== 画风志 Frame Atlas 一键建片 API ========================
app.post('/api/frame-atlas/create-project', (req, res) => {
  try {
    const { styleId, aspect = '9:16', theme = 'obsidian-cyber', fps = 60 } = req.body || {};
    const atlasPath = path.join(VAULT_DIR, 'frame-atlas', 'atlas.json');
    if (!fs.existsSync(atlasPath)) {
      return res.status(404).json({ ok: false, error: '未找到本地 Frame Atlas 图鉴' });
    }
    const atlas = readJsonSafe<any>(atlasPath, { items: [] });
    const allItems: any[] = atlas.items || [];
    const target = allItems.find((x) => String(x.id) === String(styleId));
    if (!target) {
      return res.status(404).json({ ok: false, error: `未找到画风编号: ${styleId}` });
    }

    const projectId = `proj_atlas_${String(target.id)}_${uuidv4().slice(0, 4)}`;
    const projDir = path.join(PROJECTS_DIR, projectId);
    ensureDir(path.join(projDir, 'audio'));
    ensureDir(path.join(projDir, 'cover'));

    const primaryImg = target.images?.[0]?.src
      ? `/static/frame-atlas/${target.images[0].src}`
      : '/static/brand/ip_bust.png';
    const galleryUrls = [target, ...allItems.filter((x) => x.id !== target.id)]
      .slice(0, 12)
      .map((x) => `/static/frame-atlas/${x.images?.[0]?.thumb || x.images?.[0]?.src}`);

    const mouthFiles = ['mouth_0_closed.png', 'mouth_1_slight.png', 'mouth_2_open.png', 'mouth_3_wide.png'];
    const exprDir = path.join(VAULT_DIR, 'brand', 'expressions');
    const exprMap: Record<string, string> = {};
    if (fs.existsSync(exprDir)) {
      for (const f of fs.readdirSync(exprDir)) {
        if (f.startsWith('ip_expr_') && f.endsWith('.png')) {
          exprMap[f.replace('ip_expr_', '').replace('.png', '')] = `/static/brand/expressions/${f}`;
        }
      }
    }

    const scenes = [
      {
        id: 's1',
        block: 'IP23_StyleWallGrid',
        kicker: '01 / 视觉核爆',
        title: `这套「${target.name}」太惊艳了`,
        subtitle: '从 Frame Atlas 32 种精选动画画风中拆解',
        badgeText: `${target.volume} · 32 种画风`,
        galleryUrls,
        narration: `别再盲写提示词抽卡了！今天从32种动画画风里挑出最炸裂的一套：${target.name}！`,
        startSec: 0,
        durationSec: 5.5,
        emotion: 'amazed',
      },
      {
        id: 's2',
        block: 'IP24_StyleSpotlight',
        kicker: '02 / 核心拆解',
        styleCode: String(target.id),
        badgeText: `${target.category} · ${target.volume}`,
        title: target.name,
        subtitle: target.en,
        mediaUrl: primaryImg,
        mediaType: 'image',
        palette: (target.colors || []).slice(0, 6),
        bullets: (target.keys || []).slice(0, 3),
        promptPreview: (target.style || '').slice(0, 120),
        narration: `它的高级感全藏在这几个关键词：${(target.keys || []).join('、')}。${target.note || ''}`.slice(0, 68),
        startSec: 5.5,
        durationSec: 6.5,
        themeOverride: 'gold-noir',
        emotion: 'explain',
      },
      {
        id: 's3',
        block: 'IP07_StepCards',
        kicker: '03 / 四维套用法',
        title: '换题材不崩画风的 3 步公式',
        bullets: [
          '01 复制通用风格词 → 替换主体与剧情',
          '02 喂参考图 + 画面复现词锁住质感',
          '03 追加视频动态词与负面避坑词出片',
        ],
        narration: '想换题材也不崩画风？直接复制通用风格词，再配合参考图与视频动态词，一次锁死世界观。',
        startSec: 12.0,
        durationSec: 6.0,
        themeOverride: 'mist-editorial',
        emotion: 'focus',
      },
      {
        id: 's4',
        block: 'IP08_BeforeAfter',
        kicker: '04 / 效果反差',
        title: '盲写提示词 vs 画风志直调',
        compare: {
          leftTitle: 'BEFORE · 盲写抽卡',
          leftPoints: ['堆砌8K大师级全是塑料感', '换个镜头画风直接撕裂'],
          rightTitle: 'NOW · Frame Atlas 直调',
          rightPoints: ['色板/材质/光影全拆解好', 'iPanStudio 60fps 一键出片'],
        },
        narration: '以前抽卡两小时全是塑料感，现在套用实测色板和完整提示词，一分钟做出电影级质感！',
        startSec: 18.0,
        durationSec: 6.0,
        themeOverride: 'obsidian-cyber',
        emotion: 'approve',
      },
      {
        id: 's5',
        block: 'IP16_OutroCTA',
        kicker: '05 / 免费开源',
        title: '画风志已装进工作台',
        subtitle: '点赞收藏 · 下期带你拆解下一套神仙画风',
        narration: '这套画风已经同步存进我的 iPanStudio 工作台，记得点赞收藏，你最想看哪一套？评论区告诉我！',
        startSec: 24.0,
        durationSec: 5.5,
        themeOverride: 'gold-noir',
        emotion: 'laugh',
      },
    ];

    const storyboard = {
      projectId,
      title: `画风拆解：${target.name}（${target.volume} · #${target.id}）`,
      brandName: 'iPanStudio',
      episodeTag: `FA.${target.id}`,
      theme,
      aspect,
      fps: Number(fps) || 60,
      totalDurationSec: 29.5,
      captionStyle: 'tiktok-bounce',
      defaultTransition: 'smooth-slide',
      autoSfx: true,
      avatar: {
        enabled: true,
        bustUrl: '/static/brand/ip_bust.png',
        avatarUrl: '/static/brand/ip_avatar.png',
        fullUrl: '/static/brand/ip_full.png',
        mouthFrames: mouthFiles.map((f) => `/static/brand/mouth/${f}`),
        expressions: exprMap,
        name: 'iPan AI',
      },
      scenes,
      subtitles: scenes.map((s) => ({
        text: s.title.slice(0, 16),
        start: s.startSec,
        end: Number((s.startSec + s.durationSec - 0.15).toFixed(2)),
        keywords: [target.category, ...(target.keys || []).slice(0, 2)],
      })),
      cover: {
        template: 'C01_ImpactBold',
        theme: 'obsidian-cyber',
        aspect: '16:9',
        episodeTag: `FA.${target.id}`,
        badge: `${target.volume} · ${target.category}`,
        headlineTop: target.name.slice(0, 8),
        headlineFocus: '提示词+色板全拆',
        headlineBottom: '32种画风装进 AI 工作台 · 抄作业直用',
        subTags: (target.keys || []).slice(0, 3),
        showAvatar: true,
        avatarUrl: '/brand/ip_bust.png',
        avatarScale: 1.0,
        brandName: 'iPanStudio',
      },
    };

    writeJson(path.join(projDir, 'storyboard.json'), storyboard);
    fs.writeFileSync(
      path.join(projDir, 'script.md'),
      `# ${storyboard.title}\n\n` + scenes.map((s) => `## ${s.kicker} ${s.title}\n${s.narration}\n`).join('\n'),
      'utf-8'
    );

    res.json({ ok: true, projectId, storyboard });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/agents-md', (_req, res) => {
  const p = path.join(REPO_ROOT, 'AGENTS.md');
  const content = fs.existsSync(p) ? fs.readFileSync(p, 'utf-8') : '';
  res.json({ ok: true, content });
});

app.put('/api/agents-md', (req, res) => {
  const p = path.join(REPO_ROOT, 'AGENTS.md');
  fs.writeFileSync(p, req.body?.content || '', 'utf-8');
  res.json({ ok: true });
});

// ======================== 托管已构建的 Web 前端（桌面一键秒启，省内存无IPv6坑） ========================
const WEB_DIST = path.join(REPO_ROOT, 'apps', 'web', 'dist');
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^\/(?!api\/|static\/).*/, (_req, res) => {
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
}

// 优雅处理静态资源 416 Range 越界与通用错误，避免控制台堆栈刷屏
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err.status === 416 || err.statusCode === 416 || err.name === 'RangeNotSatisfiableError')) {
    res.status(416).end();
    return;
  }
  if (res.headersSent) return next(err);
  res.status(err?.status || 500).json({ ok: false, error: err?.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`iPanStudio Workbench & API running at http://127.0.0.1:${PORT} and http://localhost:${PORT}`);
});
