/**
 * 发布执行服务 - 通过子进程调用 Python 脚本 bridge/cli.py
 * 按文章的 scheduled_at 定时发布，使用文章关联的素材
 */
import path from 'node:path'
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'

import { Article, PublishLog, Task } from '../models.js'
import { getMaterialFullPath } from './material_scanner.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
// server/ 目录
const SERVER_DIR = path.resolve(__dirname, '..')

export class Publisher {
  constructor(db) {
    this.db = db
    this.baseDir = SERVER_DIR
    this.tasksDir = path.join(SERVER_DIR, 'tasks')
    fs.mkdirSync(this.tasksDir, { recursive: true })
    this.isRunning = false
    this.currentArticleId = null
  }

  /** 发布单篇文章（由调度器在 scheduled_at 时刻触发） */
  async publishArticle(articleId) {
    const article = Article.get(articleId)
    if (!article) return { success: false, error: '文章不存在' }
    if (article.published) return { success: true, message: '已发布，跳过' }

    this.isRunning = true
    this.currentArticleId = articleId

    const taskDir = path.join(this.tasksDir, `article_${articleId}`)
    fs.mkdirSync(taskDir, { recursive: true })

    try {
      const materials = article.materials ? JSON.parse(article.materials) : []
      if (materials.length === 0) {
        // 素材为空，停用发布
        Article.update(article.id, { scheduledAt: null })
        PublishLog.create({
          articleId: article.id,
          status: 'failed',
          message: '文章未关联素材，已自动停用发布',
        })
        return { success: false, error: '文章未关联素材，已自动停用发布' }
      }

      // 检查素材文件是否都存在
      const missing = []
      for (const relPath of materials) {
        const fullPath = getMaterialFullPath(relPath)
        if (!fs.existsSync(fullPath)) {
          missing.push(relPath)
        }
      }
      if (missing.length > 0) {
        // 素材被删除，停用发布
        Article.update(article.id, { scheduledAt: null })
        PublishLog.create({
          articleId: article.id,
          status: 'failed',
          message: `素材已被删除: ${missing.join(', ')}，已自动停用发布`,
        })
        return { success: false, error: `素材已被删除: ${missing.join(', ')}，已自动停用发布` }
      }

      // 复制素材到任务目录
      const materialPaths = []
      for (const relPath of materials) {
        const fullPath = getMaterialFullPath(relPath)
        const dest = path.join(taskDir, path.basename(relPath))
        fs.copyFileSync(fullPath, dest)
        materialPaths.push(dest)
      }

      const result = await this._callPublishScript({
        title: article.title,
        content: article.content,
        materialPaths,
        isOriginal: article.is_original === 1,
      })

      PublishLog.create({
        articleId: article.id,
        status: result.timeout ? 'timeout' : (result.success ? 'success' : 'failed'),
        message: result.message || '',
      })

      if (result.success) {
        Article.markPublished(article.id)
      }

      return result
    } catch (e) {
      PublishLog.create({
        articleId: article.id,
        status: 'failed',
        message: String(e.message || e),
      })
      return { success: false, error: String(e.message || e) }
    } finally {
      this.isRunning = false
      this.currentArticleId = null
      if (fs.existsSync(taskDir)) {
        fs.rmSync(taskDir, { recursive: true, force: true })
      }
    }
  }

  /** 手动执行任务（发布所有到期文章） */
  async executeTask(taskId) {
    const pending = Article.pendingScheduled()
    const now = new Date()
    const due = pending.filter((a) => new Date(a.scheduled_at.replace(' ', 'T')) <= now)

    if (due.length === 0) {
      return { success: true, message: '没有待发布文章' }
    }

    const results = []
    for (const article of due) {
      const result = await this.publishArticle(article.id)
      results.push({ articleId: article.id, ...result })
    }

    return { success: true, results }
  }

  _callPublishScript({ title, content, materialPaths, isOriginal }) {
    return new Promise((resolve) => {
      const tmpName = `_content_${Date.now()}.txt`
      const tmpPath = path.join(this.tasksDir, tmpName)
      fs.writeFileSync(tmpPath, `${title}\n${content}`, 'utf-8')

      const cliPath = path.join(SERVER_DIR, '..', 'bridge', 'cli.py')
      const cmd = [
        process.env.PYTHON_EXEC || 'python3',
        cliPath, 'publish',
        '--title', title,
        '--content-file', tmpPath,
        '--images', ...materialPaths,
      ]
      if (isOriginal) cmd.push('--original')

      const child = spawn(cmd[0], cmd.slice(1), {
        cwd: this.baseDir,
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (d) => (stdout += d.toString()))
      child.stderr.on('data', (d) => (stderr += d.toString()))

      const timer = setTimeout(() => {
        child.kill('SIGKILL')
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
        resolve({ success: false, error: '执行超时', timeout: true })
      }, 120000)

      child.on('close', (code) => {
        clearTimeout(timer)
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
        const stdoutText = stdout.trim()
        if (code === 0) {
          try {
            const result = JSON.parse(stdoutText)
            if (result.success) {
              resolve({
                success: true,
                message: result.status || '发布成功',
              })
              return
            }
          } catch {
            // 非 JSON 输出视为失败
          }
        }
        const stderrText = stderr.trim()
        resolve({ success: false, message: stderrText || stdoutText })
      })

      child.on('error', (err) => {
        clearTimeout(timer)
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
        resolve({ success: false, error: String(err.message) })
      })
    })
  }
}
