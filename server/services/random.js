/**
 * 随机数工具 - 使用 crypto 避免伪随机偏差
 */
import crypto from 'node:crypto'

/** 返回 [min, max] 闭区间内的随机整数 */
export function randomInt(min, max) {
  if (min > max) [min, max] = [max, min]
  const range = max - min + 1
  if (range <= 0) return min
  // 拒绝采样消除模偏差
  const maxUsable = Math.floor(0xffffffff / range) * range
  let x
  do {
    x = crypto.randomUInt32()
  } while (x >= maxUsable)
  return min + (x % range)
}

/** 从数组中无放回随机抽取 n 个元素 */
export function randomSample(arr, n) {
  const copy = arr.slice()
  const count = Math.min(n, copy.length)
  for (let i = 0; i < count; i++) {
    const j = randomInt(i, copy.length - 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, count)
}
