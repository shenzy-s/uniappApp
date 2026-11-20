<template>
  <view class="outsource-progress">
    <view class="heading"><text>整件委外 · {{ rows.length }} 项</text><button class="app-refresh-button" size="mini" @tap="load"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button></view>
    <text v-if="loading">正在读取委外进度…</text>
    <text v-else-if="error" class="error" @tap="load">{{ error }}（点击重试）</text>
    <text v-else-if="!rows.length">该模具暂无整件委外记录</text>
    <view v-for="row in rows.slice(0, visibleCount)" :key="row.partCode" class="part">
      <text>{{ row.partNo }} · {{ row.partName }} · {{ row.qty }} 件</text>
      <text>{{ row.status }} · {{ row.supplier }}</text>
      <text>委外单号：{{ row.orderNo || '待下单' }}</text>
      <text>委外交期：{{ row.dueTime ? String(row.dueTime).replace('T', ' ').slice(0, 16) : '—' }}</text>
    </view>
    <button v-if="rows.length > visibleCount" size="mini" @tap="visibleCount += 20">显示更多（剩余 {{ rows.length - visibleCount }} 项）</button>
  </view>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { http } from '../api/request'
import { loadPages, mapProjects, buildMoldOutsourceRows } from '../utils/moldOutsourceProgress'
import { displayOrderStatus } from '../utils/entrustOrder'
const props = defineProps({ moldCode: String, revision: { type: Number, default: 0 } })
const rows = ref([]), loading = ref(false), error = ref(''), visibleCount = ref(20)
let requestId = 0
async function get(url, params = {}) {
  const response = await http.get(url, params)
  if (response?.code != null && Number(response.code) !== 200) throw new Error(response.msg || '委外进度加载失败')
  return response
}
async function load() {
  const id = ++requestId, mold = String(props.moldCode || '').trim().toUpperCase()
  if (!mold) return
  loading.value = true; error.value = ''; rows.value = []; visibleCount.value = 20
  try {
    const projects = await loadPages(params => get('/entrust/project/list', params), { mold_no: mold, outsource_type: 'part' })
    const batches = await mapProjects(projects, async project => {
      const [parts, orders] = await Promise.all([
        get(`/entrust/project/${project.id}/parts`),
        loadPages(params => get('/entrust/inquiry/order/list', params), { projectNo: project.project_no }),
      ])
      return { project, parts: parts.data || [], orders }
    }, () => id === requestId)
    if (id === requestId) rows.value = buildMoldOutsourceRows(batches, mold, displayOrderStatus)
  } catch (reason) {
    if (id === requestId) error.value = reason.message || '委外进度加载失败'
  } finally { if (id === requestId) loading.value = false }
}
watch(() => [props.moldCode, props.revision], load, { immediate: true })
onBeforeUnmount(() => { requestId++ })
</script>

<style scoped>
.outsource-progress { background: #fff7ed; border-radius: 12rpx; padding: 20rpx; margin-bottom: 16rpx; font-size: 24rpx; }
.heading { display: flex; align-items: center; justify-content: space-between; font-weight: 600; }
.heading button { margin: 0; }
.part { display: flex; flex-direction: column; gap: 8rpx; padding: 16rpx 0; border-bottom: 1px solid #fed7aa; overflow-wrap: anywhere; }
.error { color: #b45309; }
</style>
