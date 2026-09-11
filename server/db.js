/**
 * 数据库配置和会话管理
 * 使用 better-sqlite3，直接建立新库，不做旧库兼容迁移
 */
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import Database from 'better-sqlite3'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
// server/ 目录即为数据根目录，data/、materials/、tasks/ 均位于其下
const BASE_DIR = __dirname
const DATA_DIR = path.join(BASE_DIR, 'data')

let _db = null

/**
 * 初始化数据库（建表）
 */
export function initDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
  const dbPath = path.join(DATA_DIR, 'app.db')
  _db = new Database(dbPath)
  _db.pragma('journal_mode = WAL')
  _db.pragma('foreign_keys = ON')

  _db.exec(`
    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      is_original INTEGER DEFAULT 1,
      materials TEXT DEFAULT '[]',
      scheduled_at TEXT,
      published INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS publish_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      article_id INTEGER,
      status TEXT NOT NULL,
      message TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      time_rules TEXT,
      default_config TEXT DEFAULT '{}',
      ai_config TEXT DEFAULT '{}',
      enabled INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `)

  return _db
}

/**
 * 获取数据库实例
 */
export function getDb() {
  if (!_db) {
    throw new Error('数据库未初始化，请先调用 initDb()')
  }
  return _db
}

/**
 * 关闭数据库
 */
export function closeDb() {
  if (_db) {
    _db.close()
    _db = null
  }
}

/**
 * 将数据库行中的整数布尔字段转为 JS boolean
 */
export function toBool(value) {
  return value === 1 || value === true
}

/**
 * 将 JS boolean 转为数据库整数
 */
export function fromBool(value) {
  return value ? 1 : 0
}
