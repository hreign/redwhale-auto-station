/**
 * 小红鲸工作台 - Fastify 后端入口
 */
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import fastifyMultipart from '@fastify/multipart'
import fastifyHttpProxy from '@fastify/http-proxy'

import { initDb, getDb } from './server/db.js'
import { registerRoutes } from './server/routes/index.js'
import { TaskScheduler } from './server/services/scheduler.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const BASE_DIR = __dirname
const PORT = Number(process.env.PORT || 12580)
const HOST = process.env.HOST || '0.0.0.0'

// 全局调度器实例
let scheduler = null

async function build() {
  const app = Fastify({
    logger: {
      level: 'info',
      transport: process.env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty' }
        : undefined,
    },
  })

  // multipart 支持（文件上传）
  await app.register(fastifyMultipart, {
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  })

  // 初始化数据库
  initDb()
  const db = getDb()

  // 启动调度器
  scheduler = new TaskScheduler(db)
  scheduler.start()
  app.decorate('scheduler', scheduler)

  // 注册 API 路由
  await registerRoutes(app)

  // 静态文件：素材（位于 server/materials，含子目录）
  const materialsDir = path.join(BASE_DIR, 'server', 'materials')
  await app.register(fastifyStatic, {
    root: materialsDir,
    prefix: '/files/materials/',
    decorateReply: false,
  })

  if (process.env.NODE_ENV === 'production') {
    // 生产环境：托管前端构建产物（位于 server/public）
    const webDistDir = path.join(BASE_DIR, 'server', 'public')
    await app.register(fastifyStatic, {
      root: webDistDir,
      prefix: '/',
      decorateReply: true,
    })
    // SPA 回退：非 /api、/files 路径返回 index.html
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api') || req.url.startsWith('/files')) {
        reply.code(404).send({ error: 'Not Found' })
      } else {
        return reply.sendFile('index.html')
      }
    })
  } else {
    // 开发环境：将非 API 请求代理到 Vite dev server
    const VITE_PORT = Number(process.env.VITE_PORT || 5173)
    await app.register(fastifyHttpProxy, {
      upstream: `http://localhost:${VITE_PORT}`,
      prefix: '/',
      rewritePrefix: '/',
      replyOptions: { rewriteRequestHeaders: () => ({}) },
    })
  }

  return app
}

async function start() {
  const app = await build()
  try {
    await app.listen({ port: PORT, host: HOST })
    app.log.info(`小红鲸工作台已启动: http://localhost:${PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

// 优雅关闭
process.on('SIGINT', async () => {
  if (scheduler) scheduler.stop()
  process.exit(0)
})
process.on('SIGTERM', async () => {
  if (scheduler) scheduler.stop()
  process.exit(0)
})

start()
