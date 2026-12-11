export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string }

/** 一张录入单（交单）：同一类目可有多个窗口各自提交的单，彼此独立、只追加不覆盖。 */
export type Sheet = {
  id: string
  categoryId: string
  categoryName: string
  /** 单号：录入员填写的本单编号（也可能由备注中的“单号：…”解析得到）。 */
  sheetNo: string
  /** 读数：本单上的人次。 */
  reads: number
  /** 备注：按演练要求写明单号与读数的原文。 */
  note: string
  /** 交单窗口，如“一号窗口”。 */
  channel?: string
  /** sheet=交单弹窗登记；editor=类目编辑保存时留下的同口径快照。 */
  via?: 'sheet' | 'editor'
  createdAt: string
}

export type SheetInput = {
  categoryId: string
  sheetNo?: string
  reads: number
  note?: string
  channel?: string
}

/** 蜂窝排版标明采用的数；count 即计入总人次的唯一口径，sheetNo 标明它取自哪张单。 */
export type Adoption = {
  categoryId: string
  count: number
  sheetId?: string
  sheetNo?: string
  at: string
  by?: Role | 'system'
}

export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string; updatedAt?: string }
export type State = {
  schema?: number
  items: Item[]
  sheets: Sheet[]
  adoptions: Record<string, Adoption>
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  roleAt?: string
}
