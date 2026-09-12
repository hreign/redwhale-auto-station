/**
 * 数据访问层 - 文章、任务、发布日志
 */
import { getDb, toBool, fromBool } from './db.js'

// ---------- Article ----------
export const Article = {
  all() {
    return getDb().prepare('SELECT * FROM articles ORDER BY id ASC').all()
  },
  paginate(page = 1, perPage = 20, keyword = '') {
    const offset = (page - 1) * perPage
    const db = getDb()
    let total, rows
    if (keyword) {
      const kw = `%${keyword}%`
      total = db
        .prepare('SELECT COUNT(*) as c FROM articles WHERE title LIKE ? OR content LIKE ?')
        .get(kw, kw).c
      rows = db
        .prepare(
          'SELECT * FROM articles WHERE title LIKE ? OR content LIKE ? ORDER BY id ASC LIMIT ? OFFSET ?'
        )
        .all(kw, kw, perPage, offset)
    } else {
      total = db.prepare('SELECT COUNT(*) as c FROM articles').get().c
      rows = db
        .prepare('SELECT * FROM articles ORDER BY id ASC LIMIT ? OFFSET ?')
        .all(perPage, offset)
    }
    return { rows, total, totalPages: Math.max(1, Math.ceil(total / perPage)) }
  },
  get(id) {
    return getDb().prepare('SELECT * FROM articles WHERE id = ?').get(id)
  },
  create({ title, content = '', isOriginal = true, materials = [], scheduledAt = null }) {
    const info = getDb()
      .prepare(
        `INSERT INTO articles (title, content, is_original, materials, scheduled_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, datetime('now','localtime'), datetime('now','localtime'))`
      )
      .run(title, content, fromBool(isOriginal), JSON.stringify(materials), scheduledAt)
    return this.get(info.lastInsertRowid)
  },
  update(id, { title, content, isOriginal, materials, scheduledAt }) {
    const sets = []
    const params = []
    if (title !== undefined) { sets.push('title = ?'); params.push(title) }
    if (content !== undefined) { sets.push('content = ?'); params.push(content) }
    if (isOriginal !== undefined) { sets.push('is_original = ?'); params.push(fromBool(isOriginal)) }
    if (materials !== undefined) { sets.push('materials = ?'); params.push(JSON.stringify(materials)) }
    if (scheduledAt !== undefined) { sets.push('scheduled_at = ?'); params.push(scheduledAt) }
    sets.push("updated_at = datetime('now', 'localtime')")
    params.push(id)
    getDb().prepare(`UPDATE articles SET ${sets.join(', ')} WHERE id = ?`).run(...params)
    return this.get(id)
  },
  markPublished(id) {
    getDb().prepare("UPDATE articles SET published = 1, updated_at = datetime('now','localtime') WHERE id = ?").run(id)
  },
  delete(id) {
    getDb().prepare('DELETE FROM articles WHERE id = ?').run(id)
  },
  /** 获取所有已设定发布时间且未发布的文章，按时间升序 */
  pendingScheduled() {
    return getDb()
      .prepare(
        `SELECT * FROM articles WHERE scheduled_at IS NOT NULL AND published = 0
         ORDER BY scheduled_at ASC`
      )
      .all()
  },
  toDict(row) {
    if (!row) return null
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      isOriginal: toBool(row.is_original),
      materials: row.materials ? JSON.parse(row.materials) : [],
      scheduledAt: row.scheduled_at,
      published: toBool(row.published),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  },
}

// ---------- Task ----------
export const Task = {
  first() {
    return getDb().prepare('SELECT * FROM tasks LIMIT 1').get()
  },
  get(id) {
    return getDb().prepare('SELECT * FROM tasks WHERE id = ?').get(id)
  },
  getEnabled() {
    return getDb().prepare('SELECT * FROM tasks WHERE enabled = 1').all()
  },
  createOrGet() {
    let task = this.first()
    if (!task) {
      const defaultTimeRules = JSON.stringify([
        { start_time: '08:00', end_time: '09:00', count: 1 },
      ])
      const defaultConfig = JSON.stringify({ randomImageMin: 3, randomImageMax: 6 })
      getDb()
        .prepare(
          `INSERT INTO tasks (time_rules, default_config, ai_config, enabled, created_at, updated_at)
           VALUES (?, ?, '{}', 1, datetime('now','localtime'), datetime('now','localtime'))`
        )
        .run(defaultTimeRules, defaultConfig)
      task = this.first()
    }
    return task
  },
  update(id, data) {
    const setClauses = []
    const params = []
    if (data.timeRules !== undefined) {
      setClauses.push('time_rules = ?')
      params.push(JSON.stringify(data.timeRules))
    }
    if (data.defaultConfig !== undefined) {
      setClauses.push('default_config = ?')
      params.push(JSON.stringify(data.defaultConfig))
    }
    if (data.aiConfig !== undefined) {
      setClauses.push('ai_config = ?')
      params.push(JSON.stringify(data.aiConfig))
    }
    if (data.enabled !== undefined) {
      setClauses.push('enabled = ?')
      params.push(fromBool(data.enabled))
    }
    if (setClauses.length === 0) return this.get(id)
    setClauses.push("updated_at = datetime('now', 'localtime')")
    params.push(id)
    getDb()
      .prepare(`UPDATE tasks SET ${setClauses.join(', ')} WHERE id = ?`)
      .run(...params)
    return this.get(id)
  },
  toDict(row) {
    if (!row) return null
    return {
      id: row.id,
      timeRules: row.time_rules ? JSON.parse(row.time_rules) : [],
      defaultConfig: row.default_config ? JSON.parse(row.default_config) : {},
      aiConfig: row.ai_config ? JSON.parse(row.ai_config) : {},
      enabled: toBool(row.enabled),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  },
}

// ---------- PublishLog ----------
export const PublishLog = {
  all() {
    return getDb()
      .prepare('SELECT * FROM publish_logs ORDER BY created_at DESC')
      .all()
  },
  paginate(status = null, page = 1, perPage = 20) {
    const db = getDb()
    let total, rows
    if (status) {
      total = db
        .prepare('SELECT COUNT(*) as c FROM publish_logs WHERE status = ?')
        .get(status).c
      rows = db
        .prepare(
          'SELECT * FROM publish_logs WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
        )
        .all(status, perPage, (page - 1) * perPage)
    } else {
      total = db.prepare('SELECT COUNT(*) as c FROM publish_logs').get().c
      rows = db
        .prepare(
          'SELECT * FROM publish_logs ORDER BY created_at DESC LIMIT ? OFFSET ?'
        )
        .all(perPage, (page - 1) * perPage)
    }
    return { rows, total, totalPages: Math.max(1, Math.ceil(total / perPage)) }
  },
  countByStatus(status) {
    return getDb()
      .prepare('SELECT COUNT(*) as c FROM publish_logs WHERE status = ?')
      .get(status).c
  },
  countToday(taskId = null) {
    const today = new Date().toISOString().slice(0, 10)
    if (taskId) {
      return getDb()
        .prepare(
          'SELECT COUNT(*) as c FROM publish_logs WHERE task_id = ? AND created_at >= ?'
        )
        .get(taskId, today).c
    }
    return getDb()
      .prepare('SELECT COUNT(*) as c FROM publish_logs WHERE created_at >= ?')
      .get(today).c
  },
  todayLogs() {
    const today = new Date().toISOString().slice(0, 10)
    return getDb()
      .prepare('SELECT * FROM publish_logs WHERE created_at >= ?')
      .all(today)
  },
  create({ taskId = null, articleId = null, status, message = '' }) {
    const info = getDb()
      .prepare(
        `INSERT INTO publish_logs (task_id, article_id, status, message, created_at)
         VALUES (?, ?, ?, ?, datetime('now','localtime'))`
      )
      .run(taskId, articleId, status, message)
    return this.get(info.lastInsertRowid)
  },
  get(id) {
    return getDb().prepare('SELECT * FROM publish_logs WHERE id = ?').get(id)
  },
  toDict(row) {
    if (!row) return null
    // 关联文章标题，便于发布记录展示是哪篇文章
    let articleTitle = null
    if (row.article_id) {
      const article = Article.get(row.article_id)
      articleTitle = article ? article.title : null
    }
    return {
      id: row.id,
      taskId: row.task_id,
      articleId: row.article_id,
      articleTitle,
      status: row.status,
      message: row.message,
      createdAt: row.created_at,
    }
  },
}
