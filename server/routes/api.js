/**
 * 系统 API 路由 - 状态查询、任务执行、统计
 */
import { PublishLog } from '../models.js'
import { Publisher } from '../services/publisher.js'

export async function registerApiRoutes(app) {
  // 获取系统状态
  app.get('/api/status', async (req, reply) => {
    return app.scheduler.getRunningStatus()
  })

  // 立即执行任务
  app.post('/api/tasks/:id/execute', async (req, reply) => {
    const taskId = Number(req.params.id)
    const publisher = new Publisher(app.db)
    const result = await publisher.executeTask(taskId)
    return result
  })

  // 日志统计
  app.get('/api/logs/stats', async (req, reply) => {
    return {
      success: PublishLog.countByStatus('success'),
      failed: PublishLog.countByStatus('failed'),
      timeout: PublishLog.countByStatus('timeout'),
    }
  })
}
