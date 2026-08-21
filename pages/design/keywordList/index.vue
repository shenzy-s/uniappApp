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
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索关键词"
              cancel-button="none"
              @confirm="reload"
              @clear="reload"
            />
            <button class="bulk-btn" :disabled="!selectedIds.length" @click="removeSelected">
              <uni-icons type="trash" size="17" color="#dc2626" />
              <text>批量删除</text>
            </button>
          </view>
          <view class="selection-bar">
            <text>共 {{ total }} 条关键词</text>
            <text v-if="selectedIds.length" class="selected-count">已选 {{ selectedIds.length }} 条</text>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty">暂无关键词</view>
      <view class="list">
        <view v-for="item in rows" :key="item.id" class="card">
          <view class="card-main">
            <view class="card-select" @click.stop="toggleSelection(item.id)">
              <checkbox :checked="isSelected(item.id)" color="#2f7df6" />
            </view>
            <view class="card-content">
              <text class="title">{{ text(item.keywordText) }}</text>
              <text class="remark">{{ text(item.remark, '暂无备注') }}</text>
              <text class="time">创建于 {{ date(item.createdAt) }}</text>
            </view>
          </view>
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

    <uni-popup ref="formPopup" type="bottom" background-color="#fff">
      <view class="popup">
        <view class="popup-head">
          <text>{{ form.id ? '修改' : '新增' }}关键词</text>
          <button @click="formPopup?.close?.()">
            <uni-icons type="closeempty" size="24" />
          </button>
        </view>
        <view class="field">
          <text>关键词</text>
          <uni-easyinput v-model="form.keywordText" type="textarea" placeholder="支持逗号或换行分隔" :input-border="false" />
        </view>
        <view class="field">
          <text>备注</text>
          <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" />
        </view>
        <view class="actions">
          <button @click="formPopup?.close?.()">取消</button>
          <button class="primary" @click="save">保存</button>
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
const formPopup = ref(null)
const rows = ref([])
const total = ref(0)
const loaded = ref(false)
const keyword = ref('')
const selectedIds = ref([])
const toast = useToast()
const form = reactive({ id: null, keywordText: '', remark: '' })

const canAdd = computed(() => hasAnyPermission(['master:splitRule:add']))
const canEdit = computed(() => hasAnyPermission(['master:splitRule:edit']))
const canRemove = computed(() => hasAnyPermission(['master:splitRule:remove']))

const text = (value, fallback = '-') => String(value ?? '').trim() || fallback
const date = (value) => String(value || '').replace('T', ' ').slice(0, 19) || '-'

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

async function load(pageNum = 1, pageSize = 20) {
  const result = await api.listKeywords({ pageNum, pageSize, keywordText: keyword.value })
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

function openForm(row = {}) {
  Object.assign(form, {
    id: row.id || null,
    keywordText: row.keywordText || '',
    remark: row.remark || ''
  })
  formPopup.value?.open?.('bottom')
}

function normalizeKeywordValues(value) {
  return [...new Set(String(value || '')
    .replace(/[，；;\n\t]/g, ',')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean))]
}

async function save() {
  const values = normalizeKeywordValues(form.keywordText)
  if (!values.length) {
    toast.showToast('请输入关键词')
    return
  }
  const result = await api.saveKeyword({ ...form, keywordText: values.join(',') })
  if (result.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(result.message)
    return
  }
  toast.showSuccessToast('保存成功')
  formPopup.value?.close?.()
  reload()
}

function remove(row) {
  removeIds([row.id], `确认删除“${row.keywordText}”？`)
}

function removeSelected() {
  if (!selectedIds.value.length) return
  removeIds(selectedIds.value, `确认删除选中的 ${selectedIds.value.length} 条关键词？`)
}

function removeIds(ids, content) {
  if (!canRemove.value || !ids.length) return
  uni.showModal({
    title: '删除关键词',
    content,
    success: async (result) => {
      if (!result.confirm) return
      const response = await api.removeKeyword(ids.map(idText).join(','))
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

onLoad(async () => {
  if (await authGuard(['master:splitRule:list'])) reload()
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.top { padding:16rpx 24rpx; color:#64748b; font-size:23rpx; }
.toolbar { display:flex; align-items:center; gap:10rpx; }
.search-bar { flex:1; min-width:0; }
.bulk-btn { width:164rpx; height:64rpx; min-height:64rpx; margin:0; padding:0 8rpx; border:2rpx solid #fecaca; border-radius:12rpx; background:#fff1f2; color:#dc2626; font-size:20rpx; display:flex; align-items:center; justify-content:center; gap:4rpx; }
.bulk-btn[disabled] { opacity:.5; }
.selection-bar { margin-top:8rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.selected-count { color:#2563eb; font-weight:800; }
.list { padding:0 24rpx calc(120rpx + env(safe-area-inset-bottom)); }
.card { margin-bottom:14rpx; padding:18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; }
.card-main { display:flex; align-items:flex-start; gap:12rpx; min-width:0; }
.card-select { flex:0 0 auto; padding-top:2rpx; }
.card-content { flex:1; min-width:0; }
.title,.remark,.time { display:block; }
.title { font-size:28rpx; font-weight:800; color:#0f172a; word-break:break-word; }
.remark { margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.4; word-break:break-word; }
.time { margin-top:8rpx; color:#94a3b8; font-size:20rpx; }
.ops { display:flex; justify-content:flex-end; gap:10rpx; margin-top:14rpx; padding-top:12rpx; border-top:1rpx solid #edf2f7; }
.ops button { width:auto; height:52rpx; min-height:52rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; display:flex; align-items:center; justify-content:center; gap:4rpx; }
.ops .danger { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); height:84rpx; min-height:84rpx; padding:0 24rpx; border:0; border-radius:42rpx; background:#2f7df6; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; }
.empty { padding:180rpx 0; text-align:center; color:#94a3b8; }
.popup { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); }
.popup-head,.actions { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.popup-head > text { font-size:30rpx; font-weight:800; color:#0f172a; }
.popup-head button { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.field { margin-top:20rpx; }
.field > text { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:700; color:#334155; }
.actions { margin-top:26rpx; }
.actions button { flex:1; height:76rpx; min-height:76rpx; margin:0; border-radius:16rpx; }
.primary { border:0; background:#2f7df6; color:#fff; }
.page-paging { height:100%; min-height:0; }
</style>
