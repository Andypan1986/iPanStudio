#!/usr/bin/env node
/**
 * iPanStudio Remotion 60fps 视频 & 2K 大字艺术封面命令行渲染器
 * 用法：
 *   node render.mjs --mode video --storyboard projects/demo/storyboard.json --out projects/demo/renders/out.mp4 --aspect 9:16 --fps 60
 *   node render.mjs --mode cover --config projects/demo/cover/cover_config.json --out projects/demo/cover/cover_16x9.png --aspect 16:9
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '../..');
const BUNDLE_CACHE_DIR = path.join(REPO_ROOT, '.cache', 'remotion_bundle');

/** 计算 Remotion 源码 mtime 签名：源码未变时直接秒级复用磁盘 Webpack Bundle（每次出片立省 25s+） */
function computeEngineHash() {
  const srcDir = path.join(ENGINE_ROOT, 'src');
  const hash = crypto.createHash('md5');
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (/\.(ts|tsx|css|json)$/.test(entry.name)) {
        const st = fs.statSync(p);
        hash.update(`${p}:${st.size}:${Math.floor(st.mtimeMs)};`);
      }
    }
  };
  walk(srcDir);
  return hash.digest('hex').slice(0, 16);
}

async function getCachedBundle() {
  const sig = computeEngineHash();
  const sigFile = path.join(BUNDLE_CACHE_DIR, '.sig');
  if (fs.existsSync(sigFile) && fs.readFileSync(sigFile, 'utf-8').trim() === sig && fs.existsSync(path.join(BUNDLE_CACHE_DIR, 'index.html'))) {
    console.log(`[iPanStudio Renderer] Reusing cached Remotion bundle (${sig}) — 0s bundle time!`);
    return BUNDLE_CACHE_DIR;
  }
  console.log(`[iPanStudio Renderer] Bundling Remotion engine (${sig})...`);
  fs.mkdirSync(BUNDLE_CACHE_DIR, { recursive: true });
  const entryPoint = path.join(ENGINE_ROOT, 'src', 'remotion-entry.ts');
  const outDir = await bundle({
    entryPoint,
    publicDir: path.join(ENGINE_ROOT, 'public'),
    outDir: BUNDLE_CACHE_DIR,
  });
  fs.writeFileSync(sigFile, sig, 'utf-8');
  return outDir;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[k] = v;
    }
  }
  return args;
}

function findBrowserExecutable() {
  const candidates = [
    process.env.IPAN_BROWSER_EXECUTABLE,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

/** 启动轻量临时本地静态服务器，使 Remotion 无缝读取项目音频/图片/品牌透明图 */
function startAssetServer() {
  const MIME = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.mp4': 'video/mp4',
    '.json': 'application/json',
  };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let target = null;
        if (urlPath.startsWith('/brand/')) {
          target = path.join(REPO_ROOT, 'vault', 'brand', urlPath.slice('/brand/'.length));
        } else if (urlPath.startsWith('/projects/')) {
          target = path.join(REPO_ROOT, 'projects', urlPath.slice('/projects/'.length));
        } else if (urlPath.startsWith('/frame-atlas/')) {
          target = path.join(REPO_ROOT, 'vault', 'frame-atlas', urlPath.slice('/frame-atlas/'.length));
        } else if (urlPath.startsWith('/vault/')) {
          target = path.join(REPO_ROOT, 'vault', urlPath.slice('/vault/'.length));
        } else if (urlPath.startsWith('/frame-atlas/')) {
          target = path.join(REPO_ROOT, 'vault', 'frame-atlas', urlPath.slice('/frame-atlas/'.length));
        } else if (urlPath.startsWith('/local-media/')) {
          target = path.join(process.env.IPAN_LOCAL_MEDIA_DIR || 'E:\\素材', urlPath.slice('/local-media/'.length));
        } else if (urlPath.startsWith('/local-bgm/')) {
          target = path.join(process.env.IPAN_BGM_DIR || 'F:\\iMusic', urlPath.slice('/local-bgm/'.length));
        } else if (urlPath.startsWith('/file/')) {
          target = urlPath.slice('/file/'.length);
        }
        if (!target || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(target).toLowerCase();
        const stat = fs.statSync(target);
        const range = req.headers.range;
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (range) {
          const [s, e] = range.replace(/bytes=/, '').split('-');
          const start = parseInt(s, 10);
          const end = e ? parseInt(e, 10) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': MIME[ext] || 'application/octet-stream',
          });
          fs.createReadStream(target, { start, end }).pipe(res);
        } else {
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Content-Type': MIME[ext] || 'application/octet-stream',
          });
          fs.createReadStream(target).pipe(res);
        }
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function rewriteAssetUrl(url, baseUrl) {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  if (url.startsWith('/static/')) {
    return `${baseUrl}${url.replace('/static', '')}`;
  }
  if (
    url.startsWith('/brand/') ||
    url.startsWith('/projects/') ||
    url.startsWith('/vault/') ||
    url.startsWith('/frame-atlas/') ||
    url.startsWith('/local-media/') ||
    url.startsWith('/local-bgm/')
  ) {
    return `${baseUrl}${url}`;
  }
  if (fs.existsSync(url)) {
    return `${baseUrl}/file/${encodeURIComponent(path.resolve(url))}`;
  }
  return url;
}

async function main() {
  const args = parseArgs(process.argv);
  const mode = args.mode || 'video';
  const browserExecutable = findBrowserExecutable();
  const { server, baseUrl } = await startAssetServer();

  try {
    console.log(`[iPanStudio Renderer] Ready (browser=${browserExecutable || 'auto'})`);
    const serveUrl = await getCachedBundle();

    if (mode === 'cover') {
      const cfgPath = path.resolve(args.config);
      const outPath = path.resolve(args.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const config = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      if (args.aspect) config.aspect = args.aspect;
      if (config.avatarUrl) config.avatarUrl = rewriteAssetUrl(config.avatarUrl, baseUrl);
      if (config.backgroundImageUrl) config.backgroundImageUrl = rewriteAssetUrl(config.backgroundImageUrl, baseUrl);

      const comp = await selectComposition({
        serveUrl,
        id: 'iPanCover',
        inputProps: { config },
        browserExecutable,
        timeoutInMilliseconds: 60000,
      });

      await renderStill({
        composition: comp,
        serveUrl,
        output: outPath,
        inputProps: { config },
        imageFormat: 'png',
        browserExecutable,
        timeoutInMilliseconds: 60000,
      });
      console.log(JSON.stringify({ ok: true, mode: 'cover', output: outPath, width: comp.width, height: comp.height }));
    } else {
      const sbPath = path.resolve(args.storyboard);
      const outPath = path.resolve(args.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const sb = JSON.parse(fs.readFileSync(sbPath, 'utf-8'));
      if (args.aspect) sb.aspect = args.aspect;
      if (args.fps) sb.fps = parseInt(args.fps, 10);

      const sbDir = path.dirname(sbPath);
      const resolveExisting = (...candidates) => {
        for (const c of candidates) {
          if (!c) continue;
          if (fs.existsSync(c)) return c;
          const rel = path.resolve(REPO_ROOT, c);
          if (fs.existsSync(rel)) return rel;
        }
        return null;
      };

      // 加载真实 60fps RMS、连续平滑口型开合度、8音素 Viseme 与自然眨眼曲线
      const resolvedRms = resolveExisting(sb.audio?.rmsPath, path.join(sbDir, 'audio', 'rms_envelope.json'));
      if (resolvedRms) {
        const rmsJson = JSON.parse(fs.readFileSync(resolvedRms, 'utf-8'));
        sb.audio = sb.audio || {};
        sb.audio.rmsData = rmsJson.rms || [];
        sb.audio.mouthData = rmsJson.mouth || [];
        sb.audio.mouthOpenData = rmsJson.mouth_open || [];
        sb.audio.prosodyData = rmsJson.prosody || [];
        sb.audio.visemeData = rmsJson.visemes || [];
        sb.audio.blinkData = rmsJson.blink || [];
      }
      const resolvedMaster = resolveExisting(
        sb.audio?.masterPath,
        sb.audio?.masterMp3Path,
        path.join(sbDir, 'audio', 'master.wav'),
        path.join(sbDir, 'audio', 'master.mp3')
      );
      if (resolvedMaster) {
        sb.audio = sb.audio || {};
        sb.audio.masterUrl = rewriteAssetUrl(resolvedMaster, baseUrl);
      } else if (sb.audio?.masterUrl) {
        sb.audio.masterUrl = rewriteAssetUrl(sb.audio.masterUrl, baseUrl);
      }
      if (sb.avatar) {
        sb.avatar.bustUrl = rewriteAssetUrl(sb.avatar.bustUrl || '/brand/ip_bust.png', baseUrl);
        sb.avatar.avatarUrl = rewriteAssetUrl(sb.avatar.avatarUrl || '/brand/ip_avatar.png', baseUrl);
        if (sb.avatar.fullUrl) sb.avatar.fullUrl = rewriteAssetUrl(sb.avatar.fullUrl, baseUrl);
        if (sb.avatar.customImageUrl) sb.avatar.customImageUrl = rewriteAssetUrl(sb.avatar.customImageUrl, baseUrl);
        // 自动挂载 4 档像素对齐口型图与 9 宫格表情图
        const mouthDir = path.join(REPO_ROOT, 'vault', 'brand', 'mouth');
        const defaultMouth = ['mouth_0_closed.png', 'mouth_1_slight.png', 'mouth_2_open.png', 'mouth_3_wide.png'];
        if (defaultMouth.every((f) => fs.existsSync(path.join(mouthDir, f)))) {
          sb.avatar.mouthFrames = defaultMouth.map((f) => rewriteAssetUrl(`/brand/mouth/${f}`, baseUrl));
        } else if (sb.avatar.mouthFrames) {
          sb.avatar.mouthFrames = sb.avatar.mouthFrames.map((u) => rewriteAssetUrl(u, baseUrl));
        }
        // 自动挂载 8 音素 Viseme + 眨眼图集供精准离线对口型使用
        const visemeDir = path.join(REPO_ROOT, 'vault', 'brand', 'visemes');
        if (fs.existsSync(visemeDir)) {
          const vMap = {};
          for (const f of fs.readdirSync(visemeDir)) {
            if (f.startsWith('viseme_') && f.endsWith('.png')) {
              const key = f.replace('viseme_', '').replace('.png', '');
              vMap[key] = rewriteAssetUrl(`/brand/visemes/${f}`, baseUrl);
            }
          }
          if (Object.keys(vMap).length >= 6) sb.avatar.visemeFrames = vMap;
        }
        // 自动挂载 AI 电影级活体对口型视频（wan2.2-s2v 生成的 talking_avatar.mp4 / alpha.webm）
        const projAudioDir = path.join(path.dirname(sbPath), 'audio');
        const talkingMp4 = path.join(projAudioDir, 'talking_avatar.mp4');
        const talkingAlpha = path.join(projAudioDir, 'talking_avatar_alpha.webm');
        if (sb.avatar.talkingVideoUrl) {
          sb.avatar.talkingVideoUrl = rewriteAssetUrl(sb.avatar.talkingVideoUrl, baseUrl);
        } else if (fs.existsSync(talkingMp4)) {
          sb.avatar.talkingVideoUrl = rewriteAssetUrl(talkingMp4, baseUrl);
        }
        if (sb.avatar.talkingAlphaUrl) {
          sb.avatar.talkingAlphaUrl = rewriteAssetUrl(sb.avatar.talkingAlphaUrl, baseUrl);
        } else if (fs.existsSync(talkingAlpha)) {
          sb.avatar.talkingAlphaUrl = rewriteAssetUrl(talkingAlpha, baseUrl);
        }
        const exprDir = path.join(REPO_ROOT, 'vault', 'brand', 'expressions');
        if (fs.existsSync(exprDir)) {
          const exprMap = {};
          for (const f of fs.readdirSync(exprDir)) {
            if (f.startsWith('ip_expr_') && f.endsWith('.png')) {
              const key = f.replace('ip_expr_', '').replace('.png', '');
              exprMap[key] = rewriteAssetUrl(`/brand/expressions/${f}`, baseUrl);
            }
          }
          if (Object.keys(exprMap).length) sb.avatar.expressions = exprMap;
        }
      }
      for (const s of sb.scenes || []) {
        if (s.mediaUrl) s.mediaUrl = rewriteAssetUrl(s.mediaUrl, baseUrl);
        if (Array.isArray(s.galleryUrls)) {
          s.galleryUrls = s.galleryUrls.map((u) => rewriteAssetUrl(u, baseUrl));
        }
      }
      // 挂载本地 SFX 音效库供离线 60fps 渲染精准混入转场与踩点音效
      sb.sfxBaseUrl = `${baseUrl}/vault/assets/sfx`;

      const comp = await selectComposition({
        serveUrl,
        id: 'iPanVideo',
        inputProps: { storyboard: sb },
        browserExecutable,
        timeoutInMilliseconds: 60000,
      });

      if (mode === 'still') {
        const targetFrame = Math.max(0, Math.min(comp.durationInFrames - 1, parseInt(args.frame || '0', 10)));
        const isPng = outPath.toLowerCase().endsWith('.png');
        await renderStill({
          composition: comp,
          serveUrl,
          output: outPath,
          frame: targetFrame,
          inputProps: { storyboard: sb },
          imageFormat: isPng ? 'png' : 'jpeg',
          ...(isPng ? {} : { jpegQuality: 90 }),
          browserExecutable,
          timeoutInMilliseconds: 60000,
        });
        console.log(
          JSON.stringify({
            ok: true,
            mode: 'still',
            output: outPath,
            frame: targetFrame,
            width: comp.width,
            height: comp.height,
          })
        );
      } else {
        const speedMode = args.speed || process.env.IPAN_RENDER_SPEED || 'fast';
        const isFast = speedMode !== 'quality';
        const concurrency = parseInt(args.concurrency || process.env.IPAN_RENDER_CONCURRENCY || (isFast ? '3' : '2'), 10);
        let frameRange = null;
        if (args['frame-range']) {
          const [sStr, eStr] = String(args['frame-range']).split('-');
          const sFrame = Math.max(0, parseInt(sStr, 10));
          const eFrame = Math.min(comp.durationInFrames - 1, parseInt(eStr, 10));
          if (!Number.isNaN(sFrame) && !Number.isNaN(eFrame) && eFrame >= sFrame) {
            frameRange = [sFrame, eFrame];
          }
        }
        let lastPct = -1;
        await renderMedia({
          composition: comp,
          serveUrl,
          codec: 'h264',
          audioCodec: 'aac',
          outputLocation: outPath,
          inputProps: { storyboard: sb },
          concurrency,
          imageFormat: isFast ? 'jpeg' : 'png',
          jpegQuality: isFast ? 86 : 95,
          crf: isFast ? 21 : 18,
          x264Preset: isFast ? 'veryfast' : 'medium',
          pixelFormat: 'yuv420p',
          browserExecutable,
          timeoutInMilliseconds: 60000,
          ...(frameRange ? { frameRange } : {}),
          onProgress: ({ progress }) => {
            const pct = Math.round(progress * 100);
            if (pct !== lastPct && pct % 10 === 0) {
              lastPct = pct;
              console.log(`[Render Progress] ${pct}%`);
            }
          },
        });
        console.log(
          JSON.stringify({
            ok: true,
            mode: 'video',
            output: outPath,
            width: comp.width,
            height: comp.height,
            fps: comp.fps,
            durationSec: Number((comp.durationInFrames / comp.fps).toFixed(2)),
            ...(frameRange ? { frameRange } : {}),
          })
        );
      }
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error('[iPanStudio Renderer Error]', err);
  process.exit(1);
});
