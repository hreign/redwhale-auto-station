/**
 * 发布调度系统 - 每分钟检查待发布文章，到 scheduled_at 时刻触发发布
 */
import { CronJob } from 'cron'

import { Article, Task } from '../models.js'
import { Publisher } from './publisher.js'

class TaskLock {
  constructor() {
    this._running = new Set()
  }
  acquire(id) {
    if (this._running.has(id)) return false
    this._running.add(id)
    return true
  }
  release(id) {
    this._running.delete(id)
  }
  isRunning(id) {
    return this._running.has(id)
  }
}

export class TaskScheduler {
  constructor(db) {
    this.db = db
    this.publisher = new Publisher(db)
    this._lock = new TaskLock()
    this._job = null
    this._enabled = false
  }

  start() {
    const task = Task.createOrGet()
    this._enabled = task ? task.enabled === 1 : false
    if (this._enabled) {
      this._startCron()
    }
    console.info(`调度器已启动（${this._enabled ? '已启用' : '已禁用'}）`)
  }

  stop() {
    if (this._job) {
      this._job.stop()
      this._job = null
    }
    console.info('调度器已停止')
  }

  _startCron() {
    if (this._job) return
    // 每分钟检查一次
    this._job = new CronJob(
      '0 * * * * *',
      () => this._checkPending(),
      null,
      true,
      undefined,
      false
    )
    console.info('已注册每分钟检查任务')
  }

  _stopCron() {
    if (this._job) {
      this._job.stop()
      this._job = null
    }
  }

  async _checkPending() {
    if (!this._enabled) return

    const pending = Article.pendingScheduled()
    const now = new Date()

    for (const article of pending) {
      const scheduledTime = new Date(article.scheduled_at.replace(' ', 'T'))
      if (scheduledTime > now) continue

      if (!this._lock.acquire(article.id)) {
        continue
      }

      try {
        console.info(`开始发布文章 ${article.id}: ${article.title}`)
        const publisher = new Publisher(this.db)
        const result = await publisher.publishArticle(article.id)
        if (result.success) {
          console.info(`文章 ${article.id} 发布成功`)
        } else {
          console.error(`文章 ${article.id} 发布失败: ${result.error || result.message}`)
        }
      } catch (e) {
        console.error(`文章 ${article.id} 发布异常: ${e.message}`)
      } finally {
        this._lock.release(article.id)
      }
    }
  }

  getRunningStatus() {
    return {
      isRunning: this._lock._running.size > 0,
      enabled: this._enabled,
      runningArticles: Array.from(this._lock._running),
    }
  }

  refreshSchedule() {
    const task = Task.createOrGet()
    const wasEnabled = this._enabled
    this._enabled = task ? task.enabled === 1 : false

    if (this._enabled && !wasEnabled) {
      this._startCron()
      console.info('调度已启用')
    } else if (!this._enabled && wasEnabled) {
      this._stopCron()
      console.info('调度已禁用')
    }
  }
}
