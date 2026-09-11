/**
 * 仪表盘路由
 */
import { PublishLog, Task } from '../models.js'
import { getMaterialStats } from '../services/material_scanner.js'
import { toBool } from '../db.js'

export async function registerDashboardRoutes(app) {
  app.get('/api/dashboard', async (req, reply) => {
    const todayLogs = PublishLog.todayLogs()
    const successCount = todayLogs.filter((l) => l.status === 'success').length
    const failedCount = todayLogs.filter((l) => l.status === 'failed').length
    const stats = getMaterialStats()
    const task = Task.first()
    const isEnabled = task ? toBool(task.enabled) : false

    return {
      successCount,
      failedCount,
      totalMaterials: stats.total,
      totalImages: stats.images,
      totalVideos: stats.videos,
      isEnabled,
    }
  })
}
