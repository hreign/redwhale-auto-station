/**
 * 素材扫描服务 - 直接读取文件系统，不入库
 * 支持图片和视频格式
 */
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
// server/ 目录
const BASE_DIR = path.resolve(__dirname, '..')

const IMAGE_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg',
])
const VIDEO_EXTENSIONS = new Set([
  '.mp4', '.avi', '.mov',
])

/** 扫描 materials 目录下所有素材文件 */
export function scanMaterials() {
  const materialsDir = path.join(BASE_DIR, 'materials')
  const result = []

  if (!fs.existsSync(materialsDir)) {
    fs.mkdirSync(materialsDir, { recursive: true })
    return result
  }

  function walk(dir) {
    for (const entry of fs.readdirSync(dir)) {
      const fullPath = path.join(dir, entry)
      const stat = fs.statSync(fullPath)
      if (stat.isDirectory()) {
        walk(fullPath)
      } else if (stat.isFile()) {
        const ext = path.extname(entry).toLowerCase()
        let type = null
        if (IMAGE_EXTENSIONS.has(ext)) type = 'image'
        else if (VIDEO_EXTENSIONS.has(ext)) type = 'video'
        if (!type) continue

        const relPath = path.relative(materialsDir, fullPath).replace(/\\/g, '/')
        result.push({
          filename: entry,
          path: relPath,
          fullPath: fullPath.replace(/\\/g, '/'),
          type,
          ext,
          size: stat.size,
          mtime: stat.mtime.toISOString(),
        })
      }
    }
  }

  walk(materialsDir)
  // 按文件名排序
  result.sort((a, b) => a.filename.localeCompare(b.filename))
  return result
}

/** 获取素材统计 */
export function getMaterialStats() {
  const all = scanMaterials()
  return {
    total: all.length,
    images: all.filter((m) => m.type === 'image').length,
    videos: all.filter((m) => m.type === 'video').length,
  }
}

/** 分页+搜索 */
export function queryMaterials({ keyword = '', type = '', page = 1, perPage = 24 } = {}) {
  let all = scanMaterials()

  if (type) {
    all = all.filter((m) => m.type === type)
  }
  if (keyword) {
    const kw = keyword.toLowerCase()
    all = all.filter((m) =>
      m.filename.toLowerCase().includes(kw) ||
      m.path.toLowerCase().includes(kw) ||
      m.ext.toLowerCase().includes(kw)
    )
  }

  const total = all.length
  const totalPages = Math.max(1, Math.ceil(total / perPage))
  const offset = (page - 1) * perPage
  const rows = all.slice(offset, offset + perPage)

  return { rows, total, totalPages }
}

/** 素材绝对路径（用于发布时复制文件） */
export function getMaterialFullPath(relPath) {
  return path.join(BASE_DIR, 'materials', relPath).replace(/\\/g, '/')
}

export { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS }
