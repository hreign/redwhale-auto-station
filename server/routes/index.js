/**
 * 路由注册入口
 */
import { registerDashboardRoutes } from './dashboard.js'
import { registerSettingsRoutes } from './settings.js'
import { registerArticleRoutes } from './articles.js'
import { registerMaterialRoutes } from './materials.js'
import { registerLogRoutes } from './logs.js'
import { registerApiRoutes } from './api.js'
import { registerAiRoutes } from './ai.js'

export async function registerRoutes(app) {
  await registerDashboardRoutes(app)
  await registerSettingsRoutes(app)
  await registerArticleRoutes(app)
  await registerMaterialRoutes(app)
  await registerLogRoutes(app)
  await registerApiRoutes(app)
  await registerAiRoutes(app)
}
