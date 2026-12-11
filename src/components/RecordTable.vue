<script setup lang="ts">
import { computed, reactive } from 'vue'
import { rowTime } from '../core/workspace'
import type { Adoption, Field, Item, Sheet } from '../core/types'

const props = defineProps<{
  items: Item[]
  fields: Field[]
  editable: boolean
  sheets: Sheet[]
  adoptions: Record<string, Adoption>
}>()
const emit = defineEmits<{
  edit: [item: Item]
  'add-sheet': [item: Item]
  'view-sheets': [item: Item]
  adopt: [categoryId: string, sheetId: string]
  'set-adoption': [categoryId: string, count: number]
}>()

const sheetsByCategory = computed(() => {
  const map = new Map<string, Sheet[]>()
  for (const sheet of props.sheets) {
    const list = map.get(sheet.categoryId) ?? []
    list.push(sheet)
    map.set(sheet.categoryId, list)
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  }
  return map
})

const drafts = reactive<Record<string, string>>({})
function sheetsOf(item: Item): Sheet[] {
  return sheetsByCategory.value.get(item.id) ?? []
}
function hasActivity(item: Item): boolean {
  return sheetsOf(item).length > 0
}
function commitManual(item: Item) {
  const raw = drafts[item.id]
  const fallback = props.adoptions[item.id]?.count ?? 0
  const count = raw === undefined || raw.trim() === '' ? fallback : Number(raw)
  emit('set-adoption', item.id, Number.isFinite(count) ? count : 0)
}
</script>

<template>
  <div v-if="!items.length" class="empty">没有符合条件的记录。请调整搜索或分组。</div>
  <div v-else class="table-scroll"><table aria-label="业务记录">
    <thead><tr>
      <th scope="col">类目名称</th><th scope="col">分组</th>
      <th v-for="field in fields" :key="field.key" scope="col">{{ field.label }} <small v-if="field.unit">{{ field.unit }}</small></th>
      <th scope="col">交单单号 / 读数</th>
      <th scope="col">排版采用数</th>
      <th scope="col">备注</th><th v-if="editable" scope="col">操作</th>
    </tr></thead>
    <tbody>
      <tr v-for="item in items" :key="item.id" :data-category-id="item.id" :data-category-name="item.name">
        <th scope="row" class="category-name">{{ item.name }}<small class="category-code">{{ item.id }}</small></th>
        <td>{{ item.group }}</td>
        <td v-for="field in fields" :key="field.key">{{ item.values[field.key] }}</td>
        <td class="sheets-cell">
          <ul v-if="sheetsOf(item).length" class="sheet-rows">
            <li v-for="sheet in sheetsOf(item)" :key="sheet.id" class="sheet-line"
              :class="{ 'is-adopted': adoptions[item.id]?.sheetId === sheet.id }">
              <div class="sheet-line-head">
                <span class="sheet-no">单号 {{ sheet.sheetNo }}</span>
                <span class="sheet-reads">{{ sheet.reads }} 人次</span>
                <StatusPill v-if="adoptions[item.id]?.sheetId === sheet.id" tone="good">采用中</StatusPill>
                <button v-else-if="editable" type="button" class="row-btn adopt-btn"
                  :aria-label="`采用单号 ${sheet.sheetNo} 的读数 ${sheet.reads} 人次`"
                  @click="emit('adopt', item.id, sheet.id)">采用</button>
              </div>
              <p v-if="sheet.note" class="sheet-note" :title="sheet.note">{{ sheet.note }}</p>
              <small class="sheet-time">{{ rowTime(sheet.createdAt) }}<template v-if="sheet.channel"> · {{ sheet.channel }}</template></small>
            </li>
          </ul>
          <span v-else class="muted">暂无交单</span>
        </td>
        <td class="adoption-cell">
          <div v-if="adoptions[item.id]" class="adoption-current" data-testid="adoption-current">
            <strong class="adoption-count">{{ adoptions[item.id].count }}</strong><span class="adoption-unit">人次</span>
            <small class="adoption-source">取自单号 {{ adoptions[item.id].sheetNo || '手工标明' }}</small>
          </div>
          <div v-if="editable && hasActivity(item)" class="adoption-edit">
            <input class="adoption-input" type="number" min="0" max="100000" step="1"
              :aria-label="`${item.name} 采用数`" :placeholder="adoptions[item.id] ? '' : '采用数'"
              :value="drafts[item.id] ?? (adoptions[item.id] ? String(adoptions[item.id].count) : '')"
              @input="drafts[item.id] = ($event.target as HTMLInputElement).value" />
            <button type="button" class="row-btn" :aria-label="`标明 ${item.name} 的采用数`" @click="commitManual(item)">标明</button>
          </div>
          <span v-else-if="!adoptions[item.id]" class="muted">未标明 · 计 0</span>
        </td>
        <td class="note-cell">{{ item.note || '—' }}</td>
        <td v-if="editable" class="row-actions">
          <button type="button" class="row-btn primary" :aria-label="`为 ${item.name} 登记交单`" @click="emit('add-sheet', item)">交单</button>
          <button type="button" class="row-btn" :aria-label="`查看 ${item.name} 的交单明细`" @click="emit('view-sheets', item)">
            单据<span v-if="sheetsOf(item).length" class="count-badge">{{ sheetsOf(item).length }}</span>
          </button>
          <button type="button" class="row-btn" :aria-label="'编辑 ' + item.name" @click="emit('edit', item)">编辑</button>
        </td>
      </tr>
    </tbody>
  </table></div>
</template>
