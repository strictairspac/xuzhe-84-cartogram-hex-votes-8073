<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'
import { meta } from '../core/workspace'
import { fields } from '../domain/records'
import { emptyRecord } from '../core/validation'
import { adoptionTotal } from '../core/sheets'
import type { Item, SheetInput } from '../core/types'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'
import SheetDialog from '../components/SheetDialog.vue'
import SheetsDialog from '../components/SheetsDialog.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const edited = ref<Item>()
const sheetCategory = ref<Item>()
const sheetsCategory = ref<Item>()
const lastSaved = ref('')

const editable = computed(() => app.state.role === 'operator')
const groups = computed(() => [...new Set(app.state.items.map(item => item.group))].sort((a, b) => a.localeCompare(b, 'zh-CN')))
const sheetCount = computed(() => app.state.sheets.length)
const adoptedCountTotal = computed(() => adoptionTotal(app.state.adoptions))
const adoptedCategoryCount = computed(() => Object.keys(app.state.adoptions).length)

const visible = computed(() => {
  const term = query.value.trim().toLocaleLowerCase()
  return app.state.items.filter(item => {
    if (group.value && item.group !== group.value) return false
    if (!term) return true
    const itemContent = [item.id, item.name, item.group, item.note, ...Object.values(item.values)]
      .some(value => String(value).toLocaleLowerCase().includes(term))
    if (itemContent) return true
    return app.state.sheets
      .filter(sheet => sheet.categoryId === item.id)
      .some(sheet => [sheet.sheetNo, sheet.note, sheet.channel].some(value => value?.toLocaleLowerCase().includes(term)))
  })
})

function notifySaved(text: string) {
  lastSaved.value = text
  ElMessage.success(text)
}

async function handleSaveRecord(item: Item): Promise<string> {
  const error = await workspace.save(item)
  if (!error) {
    const sheet = app.state.sheets.filter(candidate => candidate.categoryId === item.id).at(-1)
    notifySaved(`保存成功：「${item.name}」本窗单已留存（单号 ${sheet?.sheetNo ?? item.id}，${sheet?.reads ?? Number(item.values.visits) ?? 0} 人次）`)
  }
  return error
}

async function handleRemove(id: string): Promise<string> {
  return workspace.remove(id)
}

async function handleAddSheet(input: SheetInput): Promise<string> {
  const error = await workspace.addSheet(input)
  if (!error) {
    const sheet = app.state.sheets.filter(candidate => candidate.categoryId === input.categoryId).at(-1)
    notifySaved(`保存成功：交单已收下，单号 ${sheet?.sheetNo ?? '—'} · ${sheet?.reads ?? input.reads} 人次，两张单分别留存、互不覆盖`)
  }
  return error
}

async function handleAdopt(categoryId: string, sheetId: string) {
  const error = await workspace.adopt(categoryId, sheetId)
  if (!error) {
    const adoption = app.state.adoptions[categoryId]
    notifySaved(`排版采用数已标明：${adoption?.count ?? 0} 人次，取自单号 ${adoption?.sheetNo ?? '—'}`)
  } else {
    ElMessage.error(error)
  }
}

async function handleSetAdoption(categoryId: string, count: number) {
  const error = await workspace.setAdoption(categoryId, count)
  if (!error) {
    const adoption = app.state.adoptions[categoryId]
    const name = app.state.items.find(item => item.id === categoryId)?.name ?? categoryId
    notifySaved(`「${name}」采用数已标明：${adoption?.count ?? count} 人次`)
  } else {
    ElMessage.error(error)
  }
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="两个录入窗口各自交单，单号与读数分别留存；回到类目行即可核对每张单。">
      <AppButton v-if="editable" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>

    <section class="records-summary" data-testid="records-summary" aria-label="今晚交单与采用口径">
      <div class="summary-stat"><strong data-testid="sheet-count">{{ sheetCount }}</strong><span>已收交单（张）</span></div>
      <div class="summary-stat"><strong data-testid="adopted-category-count">{{ adoptedCategoryCount }}</strong><span>已标明采用类目</span></div>
      <div class="summary-stat"><strong data-testid="adopted-total">{{ adoptedCountTotal }}</strong><span>排版采用总人次</span></div>
      <p class="summary-note">蜂窝排版只把各行「排版采用数」中标明的数计入总人次；现场共 {{ app.state.items.length }} 个类目，未标明的其余类目今天按 0 人次。</p>
    </section>
    <p v-if="lastSaved" class="save-status" role="status" data-testid="save-status">已收下 · {{ lastSaved }}</p>

    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注、单号或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groups" :key="name">{{ name }}</option></select>
        </label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 个类目</small>
      </div>
      <RecordTable :items="visible" :fields="fields" :editable="editable"
        :sheets="app.state.sheets" :adoptions="app.state.adoptions"
        @edit="edited = $event"
        @add-sheet="sheetCategory = $event"
        @view-sheets="sheetsCategory = $event"
        @adopt="handleAdopt"
        @set-adoption="handleSetAdoption" />
    </section>

    <RecordEditor v-if="edited && editable" :source="edited" :on-save="handleSaveRecord" :on-remove="handleRemove"
      @close="edited = undefined" />
    <SheetDialog v-if="sheetCategory && editable" :category="sheetCategory" :on-submit="handleAddSheet"
      @close="sheetCategory = undefined" />
    <SheetsDialog v-if="sheetsCategory" :category="sheetsCategory" @close="sheetsCategory = undefined" />
  </main>
</template>
