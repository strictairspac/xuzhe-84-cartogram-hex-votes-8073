import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'visits', label: '参与人次', type: 'number', min: 0, max: 100000, step: 1, unit: '人次' },
  { key: 'tone', label: '绘图色', type: 'select', options: ['墨蓝', '陶红', '芥黄', '苔绿', '松灰', '桑紫'] },
]

/** 当晚有资料、有剧情的六个类目；线画练习与纸绳绕结是演练主线。 */
export const seedRecords: Item[] = [
  { id: 'G01', name: '旧物修补', group: '手作单元', values: { visits: 116, tone: '墨蓝' }, note: '四场报名后的实到数。' },
  { id: 'G02', name: '手绘地卡', group: '街区单元', values: { visits: 77, tone: '陶红' }, note: '含周六步行小组。' },
  { id: 'G03', name: '线画练习', group: '手作单元', values: { visits: 48, tone: '芥黄' }, note: '使用现场登记表。' },
  { id: 'G04', name: '展签刻字', group: '陈列单元', values: { visits: 23, tone: '苔绿' }, note: '体验工作坊。' },
  { id: 'G05', name: '走廊拼贴', group: '陈列单元', values: { visits: 10, tone: '松灰' }, note: '小桌联展资料。' },
  { id: 'G06', name: '纸绳绕结', group: '手作单元', values: { visits: 4, tone: '桑紫' }, note: '本次仅开放单场。' },
]

const poolTones = ['墨蓝', '陶红', '芥黄', '苔绿', '松灰', '桑紫']
const poolGroups = ['手作单元', '街区单元', '陈列单元', '互动单元', '资料单元']

/**
 * 现场共留有 400 个类目。除上面六个演示/演练类目外，其余类目当晚没有交单，
 * 人次一律为 0；蜂窝排版只统计被标明的采用数，因此它们不会抬高总人次。
 */
export const VENUE_CATEGORY_TOTAL = 400

export const venuePoolRecords: Item[] = Array.from(
  { length: VENUE_CATEGORY_TOTAL - seedRecords.length },
  (_, index) => {
    const serial = seedRecords.length + index + 1
    const code = 'C' + String(serial).padStart(3, '0')
    return {
      id: code,
      name: `现场类目 ${String(serial).padStart(3, '0')}`,
      group: poolGroups[index % poolGroups.length],
      values: { visits: 0, tone: poolTones[index % poolTones.length] },
      note: '今晚无交单，人次为零。',
    }
  },
)

export const seedAllRecords: Item[] = [...seedRecords, ...venuePoolRecords]
