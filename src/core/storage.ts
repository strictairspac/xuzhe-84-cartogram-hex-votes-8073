import { meta } from './workspace'
import type { State } from './types'

export const STORAGE_KEY = meta.slug + ':workspace:v1'
export const WRITE_LOCK = meta.slug + ':workspace-write'

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

/**
 * 读取并归一化当前站点状态。兼容 v1（只有 items/runs/handoffs/role）
 * 以及缺少 sheets/adoptions 的早期快照；结构损坏时返回 undefined 由调用方装载样例。
 */
export function readState(): State | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return undefined
    const data = JSON.parse(raw) as Partial<State> | null
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return undefined
    const role = data.role === 'operator' || data.role === 'reviewer' || data.role === 'reader' ? data.role : 'operator'
    return {
      schema: 2,
      items: data.items as State['items'],
      sheets: Array.isArray(data.sheets) ? (data.sheets as State['sheets']) : [],
      adoptions: data.adoptions && typeof data.adoptions === 'object' ? (data.adoptions as State['adoptions']) : {},
      runs: data.runs as State['runs'],
      handoffs: data.handoffs as State['handoffs'],
      role,
      roleAt: asString(data.roleAt) || undefined,
    }
  } catch {
    return undefined
  }
}

export function writeState(state: State): string {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

type LockManagerLike = {
  request: (name: string, callback: () => unknown) => Promise<unknown>
}

/**
 * 跨标签页（多个录入窗口）串行化“读最新值→合并→写回”临界区。
 * Web Locks 在同源的多个窗口/标签之间互斥；不支持时退化为当前窗口内队列。
 */
export function withStorageLock<T>(task: () => T | Promise<T>): Promise<T> {
  const locks = (globalThis as { navigator?: { locks?: LockManagerLike } }).navigator?.locks
  if (locks && typeof locks.request === 'function') {
    return locks.request(WRITE_LOCK, () => task()) as Promise<T>
  }
  return Promise.resolve().then(task)
}
