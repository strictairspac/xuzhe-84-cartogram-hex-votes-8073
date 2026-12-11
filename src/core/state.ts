import { fields, seedAllRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState, withStorageLock, STORAGE_KEY } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { adoptedCount, appendSheet } from './sheets'
import type { Adoption, Item, Parameters, Role, SheetInput, Snapshot, State } from './types'

/** 首次打开时的今晚工作区：400 个现场类目，线画练习已有今晚敲定的 48 采用数口径。 */
export function createInitialState(): State {
  const now = new Date().toISOString()
  const adoption: Adoption = {
    categoryId: 'G03',
    count: 48,
    sheetNo: '两窗录入读数均为 48（交单后关联具体单号）',
    at: now,
    by: 'system',
  }
  return {
    schema: 2,
    items: structuredClone(seedAllRecords),
    sheets: [],
    adoptions: { G03: adoption },
    runs: [],
    handoffs: [],
    role: 'operator',
  }
}

export function createWorkspace() {
  let current: State = readState() ?? createInitialState()
  const observers = new Set<() => void>()
  // 同一窗口内的写操作排队，避免本窗口两次提交交错。
  let chain: Promise<unknown> = Promise.resolve()

  function notify() {
    for (const refresh of observers) refresh()
  }

  // 其他窗口写入后，本窗口立即读到最新状态（交单、备注、采用数都实时可见）。
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
      if (event.key !== STORAGE_KEY) return
      const latest = readState()
      if (latest) {
        current = latest
        notify()
      }
    })
  }

  /**
   * 所有变更都在跨窗口锁内：重新读取磁盘上的最新状态，再把本次变更应用上去，
   * 最后整体写回。交单按 id 追加，因此两个窗口同时交单也不会互相覆盖。
   * 任务返回字符串时视为校验错误，不写入、不通知。
   */
  function enqueue(task: (fresh: State) => State | string): Promise<string> {
    const run = chain.then(async () => {
      try {
        const outcome = await withStorageLock(() => {
          const fresh = readState() ?? current
          const result = task(fresh)
          if (typeof result === 'string') return result
          const writeError = writeState(result)
          if (writeError) return writeError
          current = result
          return ''
        })
        if (!outcome) notify()
        return outcome
      } catch {
        return '保存失败，请重试。'
      }
    })
    chain = run.catch(() => undefined)
    return run
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },

    role(role: Role) {
      return enqueue(fresh => ({ ...fresh, role, roleAt: new Date().toISOString() }))
    },

    /** 编辑类目记录（含纸绳绕结备注）；保存时同时留下一张同口径交单快照。 */
    async save(source: Item): Promise<string> {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item: Item = {
        ...source,
        name: source.name.trim(),
        group: source.group.trim(),
        values: { ...source.values },
        updatedAt: new Date().toISOString(),
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      return enqueue(fresh => {
        const id = item.id || crypto.randomUUID()
        const saved: Item = { ...item, id }
        const exists = fresh.items.some(existing => existing.id === id)
        const items = exists
          ? fresh.items.map(existing => (existing.id === id ? saved : existing))
          : [...fresh.items, saved]
        const appended = appendSheet({ ...fresh, items }, {
          categoryId: id,
          categoryName: saved.name,
          reads: Number(saved.values.visits) || 0,
          note: saved.note,
          via: 'editor',
        })
        return appended.state
      })
    },

    /** 两个录入窗口各自登记一张交单：单号、读数、备注独立留存。 */
    async addSheet(input: SheetInput): Promise<string> {
      if (current.role !== 'operator') return '当前身份仅可录入交单。'
      const reads = Number(input.reads)
      if (!Number.isFinite(reads) || reads < 0 || reads > 100000) {
        return '读数（人次）需要是 0 到 100000 之间的整数。'
      }
      if (!current.items.some(item => item.id === input.categoryId)) return '请选择有效的类目。'
      return enqueue(fresh => {
        const category = fresh.items.find(item => item.id === input.categoryId)
        if (!category) return '请选择有效的类目。'
        return appendSheet(fresh, {
          categoryId: category.id,
          categoryName: category.name,
          sheetNo: input.sheetNo,
          reads,
          note: input.note,
          channel: input.channel,
          via: 'sheet',
        }).state
      })
    },

    /** 把某张交单的读数标明为该类目的排版采用数，并记录来源单号。 */
    async adopt(categoryId: string, sheetId: string): Promise<string> {
      if (current.role !== 'operator') return '当前身份仅可标明采用数。'
      return enqueue(fresh => {
        const sheet = fresh.sheets.find(item => item.id === sheetId && item.categoryId === categoryId)
        if (!sheet) return fresh
        const adoption: Adoption = {
          categoryId,
          count: sheet.reads,
          sheetId: sheet.id,
          sheetNo: sheet.sheetNo,
          at: new Date().toISOString(),
          by: 'operator',
        }
        return { ...fresh, adoptions: { ...fresh.adoptions, [categoryId]: adoption } }
      })
    },

    /** 直接填写采用数；可选择一张交单作为来源，不选则记为手工标明。 */
    async setAdoption(categoryId: string, count: number, sheetId?: string): Promise<string> {
      if (current.role !== 'operator') return '当前身份仅可标明采用数。'
      const value = Math.trunc(Number(count))
      if (!Number.isFinite(value) || value < 0 || value > 100000) {
        return '采用数需要是 0 到 100000 之间的整数。'
      }
      return enqueue(fresh => {
        const sheet = sheetId ? fresh.sheets.find(item => item.id === sheetId && item.categoryId === categoryId) : undefined
        const previous = fresh.adoptions[categoryId]
        const adoption: Adoption = {
          categoryId,
          count: value,
          sheetId: sheet?.id,
          sheetNo: sheet?.sheetNo ?? previous?.sheetNo ?? '手工标明',
          at: new Date().toISOString(),
          by: 'operator',
        }
        return { ...fresh, adoptions: { ...fresh.adoptions, [categoryId]: adoption } }
      })
    },

    remove(id: string) {
      if (current.role !== 'operator') return Promise.resolve('当前身份仅可查看原始记录。')
      return enqueue(fresh => {
        const adoptions = { ...fresh.adoptions }
        delete adoptions[id]
        return {
          ...fresh,
          items: fresh.items.filter(item => item.id !== id),
          sheets: fresh.sheets.filter(sheet => sheet.categoryId !== id),
          adoptions,
        }
      })
    },

    async run(parameters: Parameters, scenario: string, selected: string[]): Promise<string> {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      return enqueue(fresh => {
        const runItems = fresh.items.filter(item => selected.includes(item.id))
        if (!runItems.length) return '请至少选择一条记录。'
        try {
          const run: Snapshot = {
            id: crypto.randomUUID(),
            at: new Date().toISOString(),
            scenario,
            parameters: { ...parameters },
            inputs: runItems.map(item => {
              const adoption = fresh.adoptions[item.id]
              return adoption
                ? item.name + ' · ' + item.id + ' · 采用 ' + adoption.count + '（单号 ' + (adoption.sheetNo ?? '—') + '）'
                : item.name + ' · ' + item.id + ' · 未标明采用数，计 0'
            }),
            result: evaluate(runItems, parameters, item => adoptedCount(fresh.adoptions, item)),
          }
          return { ...fresh, runs: [run, ...fresh.runs] }
        } catch {
          return '演算未完成，请检查当前输入和参数。'
        }
      })
    },

    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return Promise.resolve('请切换到复核员后签发。')
      if (!note.trim()) return Promise.resolve('请填写交接说明。')
      return enqueue(fresh => {
        if (!fresh.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
        if (fresh.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
        const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...fresh.handoffs]
        return { ...fresh, handoffs }
      })
    },
  }
}

export const workspace = createWorkspace()
