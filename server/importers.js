/**
 * CSV / Excel 文件解析
 */
import XLSX from 'xlsx'

/**
 * 解析 CSV 文件（支持 BOM）
 */
export function parseCsv(buffer) {
  let text = buffer.toString('utf-8')
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1)
  }
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0)
  if (lines.length === 0) return []

  const headers = parseCsvLine(lines[0])
  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i])
    const row = {}
    for (let j = 0; j < headers.length; j++) {
      if (headers[j]) row[headers[j]] = values[j] || ''
    }
    rows.push(row)
  }
  return rows
}

/**
 * 简易 CSV 行解析（支持引号包裹）
 */
function parseCsvLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += ch
      }
    } else {
      if (ch === ',') {
        result.push(current)
        current = ''
      } else if (ch === '"') {
        inQuotes = true
      } else {
        current += ch
      }
    }
  }
  result.push(current)
  return result
}

/**
 * 解析 Excel 文件（xls/xlsx）
 */
export function parseExcel(buffer) {
  const wb = XLSX.read(buffer, { type: 'buffer' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
  if (rows.length === 0) return []

  const headers = rows[0].map((h) => String(h).trim())
  const result = []
  for (let i = 1; i < rows.length; i++) {
    const row = {}
    for (let j = 0; j < headers.length; j++) {
      if (headers[j]) {
        row[headers[j]] =
          rows[i][j] != null ? String(rows[i][j]).trim() : ''
      }
    }
    result.push(row)
  }
  return result
}
