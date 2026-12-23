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
  listProjects: () => req('/api/projects'),
  getProject: (id: string) => req(`/api/projects/${id}`),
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
  subtitleAction: (id: string, action: 'polish' | 'bilingual', subtitles: any[]) =>
    req(`/api/projects/${id}/subtitles/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, subtitles }),
    }),
  generateAiBroll: (id: string, payload: { prompt: string; aspect: string; theme: string }) =>
    req(`/api/projects/${id}/generate-broll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  searchStockBroll: (query: string, aspect: string) =>
    req('/api/broll/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, aspect }),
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
  getVault: () => req('/api/vault'),
  getAgentsMd: () => req('/api/agents-md'),
  saveAgentsMd: (content: string) =>
    req('/api/agents-md', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    }),
};
