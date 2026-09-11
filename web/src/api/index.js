/**
 * API 请求封装
 */
async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  let data
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('application/json')) {
    data = await res.json()
  } else {
    data = await res.text()
  }
  if (!res.ok) {
    const msg = (data && data.error) || res.statusText || '请求失败'
    throw new Error(msg)
  }
  return data
}

export const api = {
  // 仪表盘
  getDashboard: () => request('/api/dashboard'),

  // 系统配置
  getSettings: () => request('/api/settings'),
  saveSettings: (data) =>
    request('/api/settings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  saveDefaultConfig: (data) =>
    request('/api/settings/default', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  saveAiConfig: (aiConfig) =>
    request('/api/settings/ai', {
      method: 'POST',
      body: JSON.stringify({ aiConfig }),
    }),
  toggleSettings: (enabled) =>
    request('/api/settings/toggle', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),

  // 文章
  getArticles: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.page) qs.set('page', params.page)
    if (params.keyword) qs.set('keyword', params.keyword)
    return request(`/api/articles?${qs.toString()}`)
  },
  getNextSchedule: () => request('/api/articles/next-schedule'),
  createArticle: (data) =>
    request('/api/articles/create', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateArticle: (id, data) =>
    request(`/api/articles/${id}/update`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  deleteArticle: (id) =>
    request(`/api/articles/${id}/delete`, { method: 'POST' }),
  importArticles: (formData) =>
    request('/api/articles/import', {
      method: 'POST',
      body: formData,
      headers: {},
    }),

  // 素材
  getMaterials: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.keyword) qs.set('keyword', params.keyword)
    if (params.type) qs.set('type', params.type)
    if (params.page) qs.set('page', params.page)
    if (params.perPage) qs.set('perPage', params.perPage)
    return request(`/api/materials?${qs.toString()}`)
  },

  // 日志
  getLogs: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.status) qs.set('status', params.status)
    if (params.page) qs.set('page', params.page)
    return request(`/api/logs?${qs.toString()}`)
  },

  // AI 代理
  fetchAiModels: (baseUrl, apiKey) =>
    request('/api/ai/models', {
      method: 'POST',
      body: JSON.stringify({ baseUrl, apiKey }),
    }),
  // AI 对话（非流式）
  aiChat: (messages, config = null) =>
    request('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ messages, ...(config || {}) }),
    }),

  // 系统
  getStatus: () => request('/api/status'),
  executeTask: (id) =>
    request(`/api/tasks/${id}/execute`, { method: 'POST' }),
}
