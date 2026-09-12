/**
 * 文章管理路由 - 含素材关联、定时发布、搜索
 */
import path from 'node:path'
import fs from 'node:fs'
import { Article, Task } from '../models.js'
import { parseCsv, parseExcel } from '../importers.js'
import { getMaterialFullPath } from '../services/material_scanner.js'

/** 检查文章的素材是否全部存在 */
function checkMaterialsValid(article) {
  const materials = article.materials ? JSON.parse(article.materials) : []
  if (materials.length === 0) return { materialsValid: false, materialsMissing: [] }
  const missing = materials.filter((relPath) => !fs.existsSync(getMaterialFullPath(relPath)))
  return { materialsValid: missing.length === 0, materialsMissing: missing }
}

/** 将 Date 格式化为本地时间字符串 YYYY-MM-DD HH:mm:ss（避免 toISOString 的 UTC 偏移问题） */
function formatLocalDateTime(d) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 根据系统配置的时间规则计算下一个发布时间 */
function calculateNextSchedule(existingScheduledTimes = []) {
  const task = Task.createOrGet()
  const rules = task.time_rules ? JSON.parse(task.time_rules) : []
  if (rules.length === 0) return null

  const now = new Date()
  // 收集已占用的时间点（按本地日期过滤）
  const todayStr = formatLocalDateTime(now).slice(0, 10)
  const occupied = new Set(
    existingScheduledTimes
      .filter((t) => t && t.startsWith(todayStr))
      .map((t) => t)
  )

  // 尝试今天和未来 7 天
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const date = new Date(now)
    date.setDate(date.getDate() + dayOffset)
    const dateStr = formatLocalDateTime(date).slice(0, 10)

    for (const rule of rules) {
      const [sh, sm] = rule.start_time.split(':').map(Number)
      const [eh, em] = rule.end_time.split(':').map(Number)
      const windowStart = new Date(date)
      windowStart.setHours(sh, sm, 0, 0)
      const windowEnd = new Date(date)
      windowEnd.setHours(eh, em, 0, 0)

      // 在时间窗口内均匀选取 count 个时间点
      const count = rule.count || 1
      const windowMs = windowEnd - windowStart
      const step = windowMs / count
      for (let i = 0; i < count; i++) {
        const t = new Date(windowStart.getTime() + step * i + step / 2)
        if (t <= now) continue
        const ts = formatLocalDateTime(t)
        if (!occupied.has(ts)) {
          return ts
        }
      }
    }
  }
  return null
}

export async function registerArticleRoutes(app) {
  // 文章列表（分页 + 搜索）
  app.get('/api/articles', async (req, reply) => {
    const page = Number(req.query.page) || 1
    const keyword = req.query.keyword || ''
    const { rows, total, totalPages } = Article.paginate(page, 20, keyword)
    return {
      articles: rows.map((row) => {
        const dict = Article.toDict(row)
        const { materialsValid } = checkMaterialsValid(row)
        dict.materialsValid = materialsValid
        return dict
      }),
      total,
      page,
      totalPages,
    }
  })

  // 获取下一可用发布时间
  app.get('/api/articles/next-schedule', async (req, reply) => {
    const pending = Article.pendingScheduled()
    const occupied = pending.map((a) => a.scheduled_at)
    const next = calculateNextSchedule(occupied)
    return { scheduledAt: next }
  })

  // 创建文章
  app.post('/api/articles/create', async (req, reply) => {
    const {
      title, content = '', isOriginal = true,
      materials = [], scheduledAt = null,
    } = req.body || {}
    if (!title) {
      return reply.code(400).send({ success: false, error: '标题不能为空' })
    }
    if (!Array.isArray(materials) || materials.length === 0) {
      return reply.code(400).send({ success: false, error: '素材不能为空，请至少选择一个素材' })
    }
    if (!scheduledAt) {
      return reply.code(400).send({ success: false, error: '发布时间不能为空，请指定发布时间' })
    }

    Article.create({ title, content, isOriginal, materials, scheduledAt })
    return { success: true, message: '文章已创建', scheduledAt }
  })

  // 更新文章
  app.post('/api/articles/:id/update', async (req, reply) => {
    const id = Number(req.params.id)
    const {
      title, content = '', isOriginal = true,
      materials = [], scheduledAt = null,
    } = req.body || {}
    const article = Article.get(id)
    if (!article) {
      return reply.code(404).send({ success: false, error: '文章不存在' })
    }
    if (!Array.isArray(materials) || materials.length === 0) {
      return reply.code(400).send({ success: false, error: '素材不能为空，请至少选择一个素材' })
    }
    Article.update(id, { title, content, isOriginal, materials, scheduledAt })
    return { success: true, message: '文章已更新' }
  })

  // 删除文章
  app.post('/api/articles/:id/delete', async (req, reply) => {
    const id = Number(req.params.id)
    const article = Article.get(id)
    if (!article) {
      return reply.code(404).send({ success: false, error: '文章不存在' })
    }
    Article.delete(id)
    return { success: true, message: '文章已删除' }
  })

  // 导入文章（CSV/Excel）
  app.post('/api/articles/import', async (req, reply) => {
    const file = await req.file()
    if (!file) {
      return reply.code(400).send({ success: false, error: '未提供文件' })
    }
    const buffer = await file.toBuffer()
    const ext = path.extname(file.filename || '').toLowerCase()

    let rows
    try {
      if (ext === '.xls' || ext === '.xlsx') {
        rows = parseExcel(buffer)
      } else {
        rows = parseCsv(buffer)
      }
    } catch (e) {
      return reply.code(400).send({
        success: false,
        error: '文件解析失败: ' + e.message,
      })
    }

    let successCount = 0
    const failedRows = []
    rows.forEach((row, i) => {
      const rowNum = i + 1
      const title = (row['标题'] || row['title'] || '').trim()
      const body = (row['内容'] || row['content'] || '').trim()
      if (!title || !body) {
        failedRows.push(rowNum)
        return
      }
      const isOriginalStr = (row['是否原创'] || row['is_original'] || '是').trim()
      const isOriginal = ['是', 'true', '1', 'True'].includes(isOriginalStr)
      Article.create({ title, content: body, isOriginal })
      successCount++
    })

    if (failedRows.length > 0) {
      const failedStr = failedRows.join('、')
      return {
        success: successCount > 0,
        message: `导入完成：成功 ${successCount} 条，失败 ${failedRows.length} 条（第 ${failedStr} 行）`,
      }
    }
    return {
      success: true,
      message: `导入完成：成功 ${successCount} 条`,
    }
  })
}
