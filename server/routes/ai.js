/**
 * AI 代理路由 - 转发模型列表与对话请求，避免前端直接请求跨域
 */
import { Task } from '../models.js'

/** 根据 baseUrl 推断 /models 端点 */
function getModelsUrl(baseUrl) {
  baseUrl = baseUrl.replace(/\/+$/, '')
  if (baseUrl.endsWith('/models')) return baseUrl
  const idx = baseUrl.lastIndexOf('/v1')
  if (idx !== -1) return baseUrl.substring(0, idx + 3) + '/models'
  return baseUrl + '/v1/models'
}

/** 根据 baseUrl 推断 /chat/completions 端点 */
function getChatUrl(baseUrl) {
  baseUrl = baseUrl.replace(/\/+$/, '')
  if (baseUrl.endsWith('/chat/completions')) return baseUrl
  const idx = baseUrl.lastIndexOf('/v1')
  if (idx !== -1) return baseUrl.substring(0, idx + 3) + '/chat/completions'
  return baseUrl + '/v1/chat/completions'
}

export async function registerAiRoutes(app) {
  // 获取模型列表
  app.post('/api/ai/models', async (req, reply) => {
    const body = req.body || {}
    const baseUrl = body.baseUrl || ''
    const apiKey = body.apiKey || ''
    if (!baseUrl || !apiKey) {
      return reply.code(400).send({ error: '请填写 BaseURL 和 API Key' })
    }
    try {
      const url = getModelsUrl(baseUrl)
      const res = await fetch(url, {
        headers: { Authorization: 'Bearer ' + apiKey },
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return reply.code(res.status).send({ error: err.error?.message || res.statusText })
      }
      const data = await res.json()
      const models = (data.data || []).map((m) => m.id || m)
      return { models }
    } catch (e) {
      return reply.code(500).send({ error: '获取模型失败: ' + e.message })
    }
  })

  // 对话补全（支持流式转发）
  app.post('/api/ai/chat', async (req, reply) => {
    const body = req.body || {}
    // 允许前端传入完整配置，或从系统配置读取
    let cfg = null
    if (body.baseUrl && body.apiKey && body.model) {
      cfg = {
        baseUrl: body.baseUrl,
        apiKey: body.apiKey,
        model: body.model,
        stream: body.stream !== false,
      }
    } else {
      const task = Task.createOrGet()
      const taskDict = Task.toDict(task)
      const ai = taskDict.aiConfig || {}
      if (!ai.baseUrl || !ai.apiKey || !ai.model) {
        return reply.code(400).send({ error: '请先在系统配置中设置 AI 参数' })
      }
      cfg = { ...ai, stream: body.stream !== undefined ? body.stream : ai.stream !== false }
    }

    const messages = body.messages
    if (!Array.isArray(messages) || messages.length === 0) {
      return reply.code(400).send({ error: 'messages 不能为空' })
    }

    const url = getChatUrl(cfg.baseUrl)
    const isStream = cfg.stream !== false
    const payload = JSON.stringify({ model: cfg.model, messages, stream: isStream })

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + cfg.apiKey,
        },
        body: payload,
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return reply.code(res.status).send({ error: err.error?.message || res.statusText })
      }

      const ct = res.headers.get('content-type') || ''
      if (isStream && ct.includes('text/event-stream')) {
        // 流式转发
        reply.raw.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        })
        const reader = res.body.getReader()
        try {
          while (true) {
            const result = await reader.read()
            if (result.done) break
            reply.raw.write(result.value)
          }
        } finally {
          reply.raw.end()
        }
        return reply
      } else {
        // 非流式直接返回 JSON
        const data = await res.json()
        return data
      }
    } catch (e) {
      return reply.code(500).send({ error: 'AI 请求失败: ' + e.message })
    }
  })
}
