/**
 * 系统配置路由 - 默认参数 + AI配置 + 启用开关
 * 支持分项保存：默认参数与 AI 配置各自独立保存
 */
import { Task } from '../models.js'
import { toBool } from '../db.js'

export async function registerSettingsRoutes(app) {
  // 获取系统配置
  app.get('/api/settings', async (req, reply) => {
    const task = Task.createOrGet()
    return Task.toDict(task)
  })

  // 更新系统配置（全量保存，兼容旧入口）
  app.post('/api/settings', async (req, reply) => {
    const body = req.body || {}
    const task = Task.createOrGet()

    const taskData = {}
    if (body.timeRules !== undefined) taskData.timeRules = body.timeRules
    if (body.defaultConfig !== undefined) taskData.defaultConfig = body.defaultConfig
    if (body.aiConfig !== undefined) taskData.aiConfig = body.aiConfig
    if (body.enabled !== undefined) taskData.enabled = body.enabled !== false

    Task.update(task.id, taskData)

    // 刷新调度
    app.scheduler.refreshSchedule()

    return { success: true, message: '配置已保存' }
  })

  // 单独保存默认参数（发布时间规则 + 随机图片数量等）
  app.post('/api/settings/default', async (req, reply) => {
    const body = req.body || {}
    const task = Task.createOrGet()
    Task.update(task.id, {
      timeRules: body.timeRules || [],
      defaultConfig: body.defaultConfig || {},
    })
    app.scheduler.refreshSchedule()
    return { success: true, message: '默认参数已保存' }
  })

  // 单独保存 AI 配置
  app.post('/api/settings/ai', async (req, reply) => {
    const body = req.body || {}
    const task = Task.createOrGet()
    Task.update(task.id, { aiConfig: body.aiConfig || {} })
    return { success: true, message: 'AI 配置已保存' }
  })

  // 切换启用状态
  app.post('/api/settings/toggle', async (req, reply) => {
    const body = req.body || {}
    const task = Task.createOrGet()
    const enabled = body.enabled !== false
    Task.update(task.id, { enabled })
    app.scheduler.refreshSchedule()
    return { success: true, enabled, message: enabled ? '已启用自动发布' : '已禁用自动发布' }
  })
}
