<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      :auto="false"
      :fixed="false"
      :hide-empty-view="true"
      @query="load"
    >
      <template #top>
        <view class="top">
          <view class="toolbar">
            <uni-search-bar
              v-model="query.categoryName"
              class="search-bar"
              radius="18"
              placeholder="搜索分组名"
              cancel-button="none"
              @confirm="reload"
            />
            <button class="filter-btn" @click="filterPopup?.open?.('bottom')">
              <uni-icons type="tune" size="17" color="#64748b" />
              <text>筛选</text>
            </button>
            <button class="bulk-btn" :disabled="!selectedIds.length" @click="removeSelected">
              <uni-icons type="trash" size="17" color="#dc2626" />
              <text>批量删除</text>
            </button>
          </view>
          <view class="selection-bar">
            <text>共 {{ total }} 个分组</text>
            <text v-if="selectedIds.length" class="selected-count">已选 {{ selectedIds.length }} 个</text>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty">暂无分组规则</view>
      <view class="list">
        <view v-for="item in rows" :key="item.id" class="card">
          <view class="head">
            <view class="card-main">
              <view class="card-select" @click.stop="toggleSelection(item.id)">
                <checkbox :checked="isSelected(item.id)" color="#2f7df6" />
              </view>
              <view class="card-content">
                <text class="title">{{ text(item.categoryName) }}</text>
                <text class="sub">{{ category(item.materialCategory) }} · 优先级 {{ item.priority ?? 100 }}</text>
              </view>
            </view>
            <switch :checked="item.status === 'active'" color="#2f7df6" :disabled="!canToggle" @change="toggle(item, $event)" />
          </view>
          <view class="keywords">{{ formatKeywords(item.keywordText) }}</view>
          <view class="tags">
            <text>{{ Number(item.isExact) === 1 ? '精准匹配' : '模糊匹配' }}</text>
            <text>{{ Number(item.forceSplit) === 1 ? '强制拆分' : '不强拆' }}</text>
            <text :class="item.status === 'active' ? 'active' : ''">{{ item.status === 'active' ? '启用' : '停用' }}</text>
          </view>
          <text class="remark">{{ text(item.remark, '暂无备注') }}</text>
          <view class="ops">
            <button v-if="canEdit" @click="openForm(item)">
              <uni-icons type="compose" size="15" color="#2563eb" />
              <text>编辑</text>
            </button>
            <button v-if="canRemove" class="danger" @click="remove(item)">
              <uni-icons type="trash" size="15" color="#dc2626" />
              <text>删除</text>
            </button>
          </view>
        </view>
      </view>
    </z-paging>

    <button v-if="canAdd" class="fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#fff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#fff">
      <view class="popup">
        <view class="popup-head">
          <text>筛选分组</text>
          <button @click="filterPopup?.close?.()"><uni-icons type="closeempty" size="24" /></button>
        </view>
        <view class="field">
          <text>关键词</text>
          <button class="picker-trigger" @click="openKeywordPicker('query')">
            <text>{{ selectedKeywordFilterText }}</text>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
        </view>
        <view class="field">
          <text>品类</text>
          <uni-data-checkbox v-model="query.materialCategory" mode="button" :localdata="categoryOptions" selected-color="#2f7df6" />
        </view>
        <view class="field">
          <text>状态</text>
          <uni-data-checkbox v-model="query.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="actions">
          <button @click="reset">重置</button>
          <button class="primary" @click="apply">查询</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#fff">
      <view class="popup form-popup">
        <view class="popup-head">
          <text>{{ form.id ? '修改' : '新增' }}分组</text>
          <button @click="formPopup?.close?.()"><uni-icons type="closeempty" size="24" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field">
            <text>分组名</text>
            <uni-easyinput v-model="form.categoryName" placeholder="请输入分组名" :input-border="false" />
          </view>
          <view class="field">
            <text>品类</text>
            <uni-data-checkbox v-model="form.materialCategory" mode="button" :localdata="categoryOptions.slice(1)" selected-color="#2f7df6" />
          </view>
          <view class="field">
            <text>关键词</text>
            <button class="picker-trigger" @click="openKeywordPicker('form')">
              <text>{{ selectedFormKeywordText }}</text>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
          </view>
          <view class="field">
            <text>优先级</text>
            <uni-easyinput v-model="form.priority" type="number" placeholder="请输入优先级" :input-border="false" />
          </view>
          <view class="checks">
            <label><checkbox :checked="form.isExact === 1" @click="form.isExact = form.isExact === 1 ? 0 : 1" />精准匹配</label>
            <label><checkbox :checked="form.forceSplit === 1" @click="form.forceSplit = form.forceSplit === 1 ? 0 : 1" />强制拆分</label>
            <label><checkbox :checked="form.status === 'active'" @click="form.status = form.status === 'active' ? 'inactive' : 'active'" />启用规则</label>
          </view>
          <view class="field">
            <text>备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" />
          </view>
        </scroll-view>
        <view class="actions">
          <button @click="formPopup?.close?.()">取消</button>
          <button class="primary" @click="save">保存</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="keywordPickerPopup" type="bottom" background-color="#fff">
      <view class="popup keyword-picker">
        <view class="popup-head">
          <view>
            <text>选择关键词</text>
            <text class="picker-subtitle">已选 {{ keywordPickerSelection.length }} 个</text>
          </view>
          <button @click="keywordPickerPopup?.close?.()"><uni-icons type="closeempty" size="24" /></button>
        </view>
        <uni-search-bar v-model="keywordPickerQuery" radius="18" placeholder="搜索关键词" cancel-button="none" />
        <scroll-view scroll-y class="keyword-picker-list">
          <view v-for="keywordItem in keywordPickerRows" :key="keywordItem" class="keyword-option" @click="toggleKeywordPickerItem(keywordItem)">
            <checkbox :checked="keywordPickerSelection.includes(keywordItem)" color="#2f7df6" />
            <text>{{ keywordItem }}</text>
          </view>
          <view v-if="!keywordPickerRows.length" class="mini-empty">暂无匹配关键词</view>
        </scroll-view>
        <view class="actions">
          <button @click="keywordPickerPopup?.close?.()">取消</button>
          <button class="primary" @click="confirmKeywordPicker">确定</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { designGroupRuleApi as api } from '../api/design/groupRule'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { API_CODE_SUCCESS } from '../constants/app'

const paging = ref(null)
const filterPopup = ref(null)
const formPopup = ref(null)
const keywordPickerPopup = ref(null)
const rows = ref([])
const total = ref(0)
const loaded = ref(false)
const selectedIds = ref([])
const keywordCatalog = ref([])
const keywordPickerMode = ref('query')
const keywordPickerQuery = ref('')
const keywordPickerSelection = ref([])
const toast = useToast()

const query = reactive({ categoryName: '', keywordValues: [], materialCategory: '', status: '' })
const form = reactive(blank())
const categoryOptions = [
  { text: '全部', value: '' },
  { text: '钢料', value: 'steel_plate' },
  { text: '五金', value: 'hardware_standard' }
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '启用', value: 'active' },
  { text: '停用', value: 'inactive' }
]

const canAdd = computed(() => hasAnyPermission(['master:splitRule:add']))
const canEdit = computed(() => hasAnyPermission(['master:splitRule:edit']))
const canRemove = computed(() => hasAnyPermission(['master:splitRule:remove']))
const canToggle = computed(() => hasAnyPermission(['master:splitRule:toggle']))
const keywordPickerRows = computed(() => {
  const keyword = String(keywordPickerQuery.value || '').trim().toLowerCase()
  return keyword ? keywordCatalog.value.filter((item) => item.toLowerCase().includes(keyword)) : keywordCatalog.value
})
const selectedKeywordFilterText = computed(() => formatSelectedKeywords(query.keywordValues, '请选择关键词'))
const selectedFormKeywordText = computed(() => formatSelectedKeywords(form.keywordValues, '请选择关键词'))

const text = (value, fallback = '-') => String(value ?? '').trim() || fallback
const category = (value) => ({ steel_plate: '钢料', hardware_standard: '五金' }[value] || value || '-')
const formatKeywords = (value) => normalizeKeywordValues(value).join('、') || '-'

function blank() {
  return {
    id: null,
    categoryName: '',
    materialCategory: '',
    keywordText: '',
    keywordValues: [],
    matchScope: 'material_name',
    priority: 100,
    isExact: 0,
    forceSplit: 0,
    status: 'active',
    remark: ''
  }
}

function normalizeKeywordValues(value) {
  const source = Array.isArray(value) ? value.join(',') : String(value || '')
  return [...new Set(source
    .replace(/[，；;\n\t]/g, ',')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean))]
}

function formatSelectedKeywords(values, emptyLabel) {
  const normalized = normalizeKeywordValues(values)
  if (!normalized.length) return emptyLabel
  return normalized.length > 2 ? `${normalized.slice(0, 2).join('、')} 等 ${normalized.length} 个` : normalized.join('、')
}

function idText(value) {
  return value === undefined || value === null ? '' : String(value)
}

function isSelected(id) {
  return selectedIds.value.includes(idText(id))
}

function toggleSelection(id) {
  const key = idText(id)
  if (!key) return
  selectedIds.value = isSelected(key)
    ? selectedIds.value.filter((item) => item !== key)
    : [...selectedIds.value, key]
}

function clearSelection() {
  selectedIds.value = []
}

function buildQuery(pageNum, pageSize) {
  return {
    pageNum,
    pageSize,
    categoryName: query.categoryName,
    keywordText: normalizeKeywordValues(query.keywordValues).join(','),
    materialCategory: query.materialCategory,
    status: query.status
  }
}

async function loadKeywordOptions() {
  const result = await api.listKeywords({ pageNum: 1, pageSize: 10000 })
  const sourceRows = result.code === API_CODE_SUCCESS ? result.rows || [] : []
  const fallback = sourceRows.length ? sourceRows : (await api.listRules({ pageNum: 1, pageSize: 10000 })).rows || []
  keywordCatalog.value = [...new Set(fallback.flatMap((item) => normalizeKeywordValues(item.keywordText || item.keywordValues)))]
}

async function load(pageNum = 1, pageSize = 20) {
  const result = await api.listRules(buildQuery(pageNum, pageSize))
  if (result.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(result.message)
    paging.value?.completeByError?.()
    return
  }
  rows.value = result.rows || []
  total.value = Number(result.total || rows.value.length)
  loaded.value = true
  clearSelection()
  paging.value?.completeByTotal?.(rows.value, total.value)
}

function reload() {
  paging.value?.reload?.(true)
}

function apply() {
  filterPopup.value?.close?.()
  reload()
}

function reset() {
  Object.assign(query, { categoryName: '', keywordValues: [], materialCategory: '', status: '' })
  apply()
}

function openForm(row = {}) {
  const values = normalizeKeywordValues(row.keywordValues || row.keywordText)
  Object.assign(form, blank(), row, { keywordValues: values, keywordText: values.join(',') })
  formPopup.value?.open?.('bottom')
}

async function save() {
  const values = normalizeKeywordValues(form.keywordValues)
  if (!String(form.categoryName || '').trim()) return toast.showToast('请输入分组名')
  if (!form.materialCategory) return toast.showToast('请选择品类')
  if (!values.length) return toast.showToast('请选择关键词')
  const result = await api.saveRule({
    ...form,
    priority: Number(form.priority || 0),
    keywordText: values.join(','),
    keywordValues: values
  })
  if (result.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(result.message)
    return
  }
  toast.showSuccessToast('保存成功')
  formPopup.value?.close?.()
  reload()
}

function remove(row) {
  removeIds([row.id], `确认删除“${row.categoryName}”？`)
}

function removeSelected() {
  if (!selectedIds.value.length) return
  removeIds(selectedIds.value, `确认删除选中的 ${selectedIds.value.length} 个分组？`)
}

function removeIds(ids, content) {
  if (!canRemove.value || !ids.length) return
  uni.showModal({
    title: '删除分组',
    content,
    success: async (result) => {
      if (!result.confirm) return
      const response = await api.removeRule(ids.map(idText).join(','))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message)
        return
      }
      toast.showSuccessToast('删除成功')
      clearSelection()
      reload()
    }
  })
}

function openKeywordPicker(mode) {
  keywordPickerMode.value = mode
  keywordPickerQuery.value = ''
  keywordPickerSelection.value = mode === 'query' ? [...query.keywordValues] : [...form.keywordValues]
  keywordPickerPopup.value?.open?.('bottom')
}

function toggleKeywordPickerItem(keywordItem) {
  keywordPickerSelection.value = keywordPickerSelection.value.includes(keywordItem)
    ? keywordPickerSelection.value.filter((item) => item !== keywordItem)
    : [...keywordPickerSelection.value, keywordItem]
}

function confirmKeywordPicker() {
  const values = normalizeKeywordValues(keywordPickerSelection.value)
  if (keywordPickerMode.value === 'query') {
    query.keywordValues = values
  } else {
    form.keywordValues = values
    form.keywordText = values.join(',')
  }
  keywordPickerPopup.value?.close?.()
}

async function toggle(row, event) {
  const status = event.detail.value ? 'active' : 'inactive'
  const result = await api.toggleRule(row.id, status)
  if (result.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(result.message)
    reload()
    return
  }
  row.status = status
}

onLoad(async () => {
  if (await authGuard(['master:splitRule:list'])) {
    await loadKeywordOptions()
    reload()
  }
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.top { padding:16rpx 24rpx; color:#64748b; font-size:23rpx; }
.toolbar { display:flex; align-items:center; gap:8rpx; }
.search-bar { flex:1; min-width:0; }
.filter-btn,.bulk-btn { width:86rpx; height:64rpx; min-height:64rpx; margin:0; padding:0 6rpx; border:2rpx solid #dbe5f1; border-radius:12rpx; background:#fff; color:#475569; font-size:20rpx; display:flex; align-items:center; justify-content:center; gap:3rpx; }
.bulk-btn { width:164rpx; border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.bulk-btn[disabled] { opacity:.5; }
.selection-bar { margin-top:8rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.selected-count { color:#2563eb; font-weight:800; }
.list { padding:0 24rpx calc(120rpx + env(safe-area-inset-bottom)); }
.card { margin-bottom:14rpx; padding:20rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.head,.ops,.popup-head,.actions { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.card-main { flex:1; min-width:0; display:flex; align-items:flex-start; gap:12rpx; }
.card-select { flex:0 0 auto; padding-top:2rpx; }
.card-content { flex:1; min-width:0; }
.title,.sub,.remark { display:block; }
.title { font-size:29rpx; font-weight:800; color:#0f172a; word-break:break-word; }
.sub { margin-top:7rpx; color:#64748b; font-size:22rpx; }
.keywords { margin-top:16rpx; padding:14rpx; border-radius:12rpx; background:#f8fafc; color:#334155; font-size:24rpx; line-height:1.5; word-break:break-word; }
.tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.tags text { padding:6rpx 10rpx; border-radius:8rpx; background:#fff7ed; color:#c2410c; font-size:20rpx; }
.tags .active { background:#f0fdf4; color:#16a34a; }
.remark { margin-top:12rpx; color:#64748b; font-size:22rpx; word-break:break-word; }
.ops { justify-content:flex-end; margin-top:14rpx; padding-top:12rpx; border-top:1rpx solid #edf2f7; }
.ops button { width:auto; height:52rpx; min-height:52rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; display:flex; align-items:center; justify-content:center; gap:4rpx; }
.ops .danger { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); height:84rpx; min-height:84rpx; padding:0 24rpx; border:0; border-radius:42rpx; background:#2f7df6; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; }
.empty,.mini-empty { padding:120rpx 0; text-align:center; color:#94a3b8; }
.popup { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); }
.popup-head > view { min-width:0; display:grid; gap:5rpx; }
.popup-head > text,.popup-head > view > text:first-child { color:#0f172a; font-size:30rpx; font-weight:800; }
.popup-head button { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.field { margin-top:20rpx; }
.field > text { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:700; }
.picker-trigger { width:100%; min-height:76rpx; margin:0; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; color:#334155; display:flex; align-items:center; justify-content:space-between; gap:12rpx; text-align:left; font-size:23rpx; }
.picker-trigger text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.actions { margin-top:26rpx; }
.actions button { flex:1; height:76rpx; min-height:76rpx; margin:0; border-radius:16rpx; }
.primary { border:0; background:#2f7df6; color:#fff; }
.form-popup { max-height:88vh; }
.form-scroll { max-height:64vh; }
.checks { display:flex; flex-wrap:wrap; gap:16rpx; margin-top:22rpx; color:#334155; font-size:23rpx; }
.keyword-picker { max-height:82vh; display:flex; flex-direction:column; box-sizing:border-box; }
.picker-subtitle { color:#64748b; font-size:21rpx; }
.keyword-picker-list { flex:1; min-height:260rpx; max-height:52vh; margin-top:10rpx; }
.keyword-option { min-height:70rpx; padding:0 8rpx; border-bottom:1rpx solid #edf2f7; display:flex; align-items:center; gap:12rpx; color:#334155; font-size:24rpx; }
.keyword-option text { flex:1; min-width:0; word-break:break-word; }
.page-paging { height:100%; min-height:0; }
</style>
