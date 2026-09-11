/**
 * 素材管理路由 - 只读列表 + 搜索 + 预览
 */
import { queryMaterials, getMaterialStats } from '../services/material_scanner.js'

export async function registerMaterialRoutes(app) {
  // 素材列表（分页 + 搜索）
  app.get('/api/materials', async (req, reply) => {
    const keyword = req.query.keyword || ''
    const type = req.query.type || ''
    const page = Number(req.query.page) || 1
    const perPage = Number(req.query.perPage) || 24

    const { rows, total, totalPages } = queryMaterials({ keyword, type, page, perPage })
    const stats = getMaterialStats()

    return {
      materials: rows.map((m) => ({
        filename: m.filename,
        path: m.path,
        type: m.type,
        ext: m.ext,
        size: m.size,
        mtime: m.mtime,
        previewUrl: `/files/materials/${m.path}`,
      })),
      total,
      page,
      totalPages,
      stats,
    }
  })

  // 素材统计
  app.get('/api/materials/stats', async (req, reply) => {
    return getMaterialStats()
  })
}
