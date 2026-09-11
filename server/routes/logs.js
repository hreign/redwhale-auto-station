/**
 * 发布日志路由
 */
import { PublishLog } from '../models.js'

export async function registerLogRoutes(app) {
  app.get('/api/logs', async (req, reply) => {
    const page = Number(req.query.page) || 1
    const status = req.query.status || null

    const { rows, total, totalPages } = PublishLog.paginate(status, page, 20)
    const successCount = PublishLog.countByStatus('success')
    const failedCount = PublishLog.countByStatus('failed')
    const timeoutCount = PublishLog.countByStatus('timeout')

    return {
      logs: rows.map(PublishLog.toDict),
      total,
      page,
      totalPages,
      successCount,
      failedCount,
      timeoutCount,
      currentStatus: status,
    }
  })
}
