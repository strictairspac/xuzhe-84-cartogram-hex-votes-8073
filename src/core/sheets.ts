import type { Adoption, Item, Sheet, SheetInput, State } from './types'

/** 从备注原文里解析“单号：…”与“读数：…”（录入员按演练要求把单号和读数写在备注里）。 */
export function parseSheetRef(note: string): { sheetNo?: string; reads?: number } {
  const text = note ?? ''
  const noMatch = text.match(/单号\s*[:：#]?\s*([A-Za-z0-9一-龥_-]{1,24})/)
  const readMatch =
    text.match(/读数\s*[:：]?\s*(\d+(?:\.\d+)?)/) ??
    text.match(/(\d+(?:\.\d+)?)\s*人次/)
  return {
    sheetNo: noMatch?.[1],
    reads: readMatch ? Number(readMatch[1]) : undefined,
  }
}

/** 没有显式单号、备注也解析不出时，给该类目按交单顺序生成可辨认的单号。 */
export function nextSheetNo(sheets: Sheet[], categoryId: string): string {
  const count = sheets.filter(sheet => sheet.categoryId === categoryId).length + 1
  return `交单-${String(count).padStart(2, '0')}`
}

/** 蜂窝排版使用的权重：只取该类目被标明的采用数；未标明一律按 0。 */
export function adoptedCount(adoptions: Record<string, Adoption>, item: Item): number {
  const adoption = adoptions[item.id]
  if (!adoption || !Number.isFinite(adoption.count)) return 0
  return Math.max(0, Math.trunc(adoption.count))
}

export function adoptionTotal(adoptions: Record<string, Adoption>): number {
  return Object.values(adoptions).reduce((sum, adoption) => {
    if (!adoption || !Number.isFinite(adoption.count)) return sum
    return sum + Math.max(0, Math.trunc(adoption.count))
  }, 0)
}

export type AppendSheetInput = SheetInput & { categoryName: string; via?: Sheet['via']; now?: string }

export type AppendResult = { state: State; sheet: Sheet }

/**
 * 把一张新交单追加进状态。交单只追加、永不覆盖；
 * 若该类目已有一张“待关联单号”的暂定采用数且读数与本单一致，
 * 就把采用来源关联到这张真实交单，让采用数能看出取自哪张单。
 */
export function appendSheet(state: State, input: AppendSheetInput): AppendResult {
  const now = input.now ?? new Date().toISOString()
  const parsed = parseSheetRef(input.note ?? '')
  const sheetNo = input.sheetNo?.trim() || parsed.sheetNo || nextSheetNo(state.sheets, input.categoryId)
  const sheet: Sheet = {
    id: crypto.randomUUID(),
    categoryId: input.categoryId,
    categoryName: input.categoryName,
    sheetNo,
    reads: Math.max(0, Math.trunc(Number(input.reads) || 0)),
    note: (input.note ?? '').trim(),
    channel: input.channel?.trim() || undefined,
    via: input.via ?? 'sheet',
    createdAt: now,
  }

  let adoptions = state.adoptions
  const current = adoptions[input.categoryId]
  if (current && !current.sheetId && current.count === sheet.reads) {
    adoptions = {
      ...adoptions,
      [input.categoryId]: { ...current, sheetId: sheet.id, sheetNo: sheet.sheetNo, at: now },
    }
  }

  return { state: { ...state, sheets: [...state.sheets, sheet], adoptions }, sheet }
}

export function sheetsOfCategory(state: State, categoryId: string): Sheet[] {
  return state.sheets
    .filter(sheet => sheet.categoryId === categoryId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
}
