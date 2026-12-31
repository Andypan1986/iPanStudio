const API_BASE = '';

async function req<T = any>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, options);
  const data = await res.json();
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => req('/api/health'),
  startOneClick: (payload: {
    mode: 'narration' | 'topic' | 'existing';
    file?: File;
    topic?: string;
    projectId?: string;
    aspect: string;
    theme: string;
    fps: number;
    captionStyle?: string;
    defaultTransition?: string;
    cutSilence?: boolean;
    voiceEngine?: string;
    featuredBlocks?: string[];
  }) => {
    const fd = new FormData();
    fd.append('mode', payload.mode);
    if (payload.file) fd.append('media', payload.file);
    if (payload.topic) fd.append('topic', payload.topic);
    if (payload.projectId) fd.append('projectId', payload.projectId);
    fd.append('aspect', payload.aspect);
    fd.append('theme', payload.theme);
    fd.append('fps', String(payload.fps));
    if (payload.captionStyle) fd.append('captionStyle', payload.captionStyle);
    if (payload.defaultTransition) fd.append('defaultTransition', payload.defaultTransition);
    if (payload.cutSilence !== undefined) fd.append('cutSilence', String(payload.cutSilence));
    if (payload.voiceEngine) fd.append('voiceEngine', payload.voiceEngine);
    if (payload.featuredBlocks?.length) fd.append('featuredBlocks', JSON.stringify(payload.featuredBlocks));
    return req('/api/pipeline/one-click', { method: 'POST', body: fd });
  },
  getJob: (jobId: string) => req(`/api/jobs/${jobId}`),
  listProjects: () => req('/api/projects'),
  getProject: (id: string) => req(`/api/projects/${id}`),
  deleteProject: (id: string) => req(`/api/projects/${id}`, { method: 'DELETE' }),
  openProjectFolder: (id: string, sub: 'renders' | 'cover' | 'exports' | '' = 'renders') =>
    req(`/api/projects/${id}/open-folder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sub }),
    }),
  createFromTopic: (payload: any) =>
    req('/api/projects/create-from-topic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  createFromNarration: (file: File, opts: { aspect: string; theme: string; fps: number; cutSilence: boolean; title?: string }) => {
    const fd = new FormData();
    fd.append('media', file);
    fd.append('aspect', opts.aspect);
    fd.append('theme', opts.theme);
    fd.append('fps', String(opts.fps));
    fd.append('cutSilence', String(opts.cutSilence));
    if (opts.title) fd.append('title', opts.title);
    return req('/api/projects/create-from-narration', { method: 'POST', body: fd });
  },
  uploadSceneMedia: (id: string, file: File, analyzeScreen = false) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('analyzeScreen', String(analyzeScreen));
    return req(`/api/projects/${id}/upload-media`, { method: 'POST', body: fd });
  },
  mixBgm: (id: string, bgmPath: string, bgmName: string, gainDb = -19) =>
    req(`/api/projects/${id}/mix-bgm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bgmPath, bgmName, gainDb }),
    }),
  getVaultMedia: () => req('/api/vault/media'),
  getSfxList: () => req('/api/sfx'),
  refreshPhonemes: (id: string) =>
    req(`/api/projects/${id}/refresh-phonemes`, { method: 'POST' }),
  subtitleAction: (id: string, action: 'polish' | 'reflow' | 'bilingual', subtitles: any[]) =>
    req(`/api/projects/${id}/subtitles/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, subtitles }),
    }),
  autoClipAnalyze: (file: File, maxClips = 4) => {
    const fd = new FormData();
    fd.append('media', file);
    fd.append('maxClips', String(maxClips));
    return req('/api/projects/auto-clip/analyze', { method: 'POST', body: fd });
  },
  autoClipCreate: (payload: any) =>
    req('/api/projects/auto-clip/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  exportJianying: (id: string, syncToJianying = true) =>
    req(`/api/projects/${id}/export-jianying`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncToJianying }),
    }),
  generatePublishKit: (id: string) =>
    req(`/api/projects/${id}/publish-kit`, { method: 'POST' }),
  saveStoryboard: (id: string, storyboard: any) =>
    req(`/api/projects/${id}/storyboard`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(storyboard),
    }),
  listSnapshots: (id: string) => req(`/api/projects/${id}/snapshots`),
  createSnapshot: (id: string, label: string, storyboard: any) =>
    req(`/api/projects/${id}/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, storyboard }),
    }),
  deleteSnapshot: (id: string, snapId: string) =>
    req(`/api/projects/${id}/snapshots/${encodeURIComponent(snapId)}`, { method: 'DELETE' }),
  voiceStoryboard: (id: string, payload: any) =>
    req(`/api/projects/${id}/voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  uploadNarration: (id: string, file: File, cutSilence = true) => {
    const fd = new FormData();
    fd.append('media', file);
    fd.append('cutSilence', String(cutSilence));
    return req(`/api/projects/${id}/upload-narration`, { method: 'POST', body: fd });
  },
  renderVideo: (id: string, aspect: string, fps: number) =>
    req(`/api/projects/${id}/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aspect, fps }),
    }),
  renderCover: (id: string, config: any, aspects: string[]) =>
    req(`/api/projects/${id}/render-cover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config, aspects }),
    }),
  viralFeed: () => req('/api/viral/feed'),
  viralCollect: (limit = 10) =>
    req('/api/viral/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit }),
    }),
  viralInspectUrl: (url: string) =>
    req('/api/viral/inspect-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    }),
  viralDistill: (payload: any) =>
    req('/api/viral/distill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  voiceDetect: () => req('/api/voice/detect'),
  normalizePreview: (text: string) =>
    req('/api/voice/normalize-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }),
  enrollVoice: (fd: FormData) => req('/api/voice/enroll', { method: 'POST', body: fd }),
  previewSpeak: (payload: any) =>
    req('/api/voice/preview-speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  voicestudioStatus: () => req('/api/voicestudio/status'),
  voicestudioVoices: () => req('/api/voicestudio/voices'),
  voicestudioDescribe: (description: string) =>
    req('/api/voicestudio/describe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    }),
  voicestudioDesign: (payload: { name: string; description: string; language?: string; seed?: number }) =>
    req('/api/voicestudio/design', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  voicestudioEnroll: (fd: FormData) => req('/api/voicestudio/enroll', { method: 'POST', body: fd }),
  voicestudioInstall: () => req('/api/voicestudio/install', { method: 'POST' }),
  voicestudioLaunch: () => req('/api/voicestudio/launch', { method: 'POST' }),
  getVault: () => req('/api/vault'),
  getFrameAtlas: () => req('/api/frame-atlas'),
  createFromFrameAtlas: (payload: { styleId: string; aspect?: string; theme?: string; fps?: number }) =>
    req('/api/frame-atlas/create-project', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  uploadCustomAvatar: (file: File, label?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (label) fd.append('label', label);
    return req('/api/brand/avatars/upload', { method: 'POST', body: fd });
  },
  setActiveAvatar: (payload: { useCustomAvatar: boolean; customImageUrl?: string; customImageLabel?: string }) =>
    req('/api/brand/active-avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getAgentsMd: () => req('/api/agents-md'),
  saveAgentsMd: (content: string) =>
    req('/api/agents-md', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
};
