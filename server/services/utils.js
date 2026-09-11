/**
 * 通用工具函数
 */
import { Task } from '../models.js'

/**
 * 获取时间规则中的总文章数
 */
export function getTotalArticleCount(taskRow) {
  const timeRules = taskRow.time_rules ? JSON.parse(taskRow.time_rules) : []
  return timeRules.reduce((sum, r) => sum + (r.count || 0), 0)
}

/**
 * 格式化日期为 'MM-DD HH:MM'
 */
export function formatShortDate(dateStr) {
  if (!dateStr) return '-'
  // 兼容 'YYYY-MM-DD HH:MM:SS' 和 ISO
  const d = new Date(dateStr.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${min}`
}

/**
 * 格式化日期为 'YYYY-MM-DD HH:MM:SS'
 */
export function formatFullDate(dateStr) {
  if (!dateStr) return '-'
  const d = new Date(dateStr.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`
}

/**
 * 获取今日日期字符串 'YYYY-MM-DD'
 */
export function todayStr() {
  return new Date().toISOString().slice(0, 10)
}
