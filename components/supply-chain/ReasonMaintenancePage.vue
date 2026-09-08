<template>
  <view class="page">
    <view class="header"><view><text class="title">{{ title }}</text><text class="subtitle">维护后会同步到加工商业务操作页面</text></view><text class="count">{{ total }} 条</text></view>
    <view class="toolbar"><uni-search-bar v-model="keyword" radius="18" placeholder="搜索原因名称" cancel-button="none" @confirm="reload" @clear="reload" /><button class="add" v-if="canAdd" @click="openForm()">新增</button></view>
    <view class="filter"><uni-data-checkbox v-model="statusFilter" mode="button" :localdata="statusOptions" selected-color="#2f7df6" @change="reload" /></view>
    <view v-if="loading && !rows.length" class="state">加载中...</view>
    <view v-else-if="!rows.length" class="state">暂无{{ title }}</view>
    <view v-for="item in rows" :key="item.id" class="card">
      <view class="card-head"><view class="card-title"><text class="label">{{ item.label }}</text><text class="meta">排序 {{ item.sortOrder ?? 0 }}</text></view><radio-group v-if="canEdit" class="status-radios" :value="String(item.status)" @change="changeStatus(item, $event)"><label v-for="option in statusEditOptions" :key="option.value" class="status-radio" :class="{ active: String(item.status) === option.value }"><radio :value="option.value" :checked="String(item.status) === option.value" color="#2f7df6" /><text>{{ option.text }}</text></label></radio-group><text v-else :class="item.status === '0' ? 'enabled' : 'disabled'">{{ item.status === '0' ? '启用' : '停用' }}</text></view>
      <view class="actions"><button v-if="canEdit" class="plain" @click="openForm(item)">修改</button><button v-if="canRemove" class="danger" @click="remove(item)">删除</button></view>
    </view>
    <view v-if="rows.length && rows.length < total" class="more" @click="nextPage">加载更多</view>
    <uni-popup ref="popup" type="bottom" background-color="#fff" :is-mask-click="!saving">
      <view class="panel"><view class="panel-head"><text>{{ editing ? '编辑' : '新增' }}{{ title }}</text><text @click="closeForm">×</text></view>
        <view class="field"><text>原因名称</text><uni-easyinput v-model="form.label" placeholder="请输入原因名称" :input-border="false" /></view>
        <view class="field"><text>展示排序</text><uni-number-box v-model="form.sortOrder" :min="0" :max="9999" /></view>
        <view class="field" v-if="editing"><text>状态</text><radio-group class="status-radios form-status-radios" :value="String(form.status)" @change="form.status = $event.detail.value"><label v-for="option in statusEditOptions" :key="option.value" class="status-radio" :class="{ active: String(form.status) === option.value }"><radio :value="option.value" :checked="String(form.status) === option.value" color="#2f7df6" /><text>{{ option.text }}</text></label></radio-group></view>
        <view class="form-actions"><button class="plain" @click="closeForm">取消</button><button class="primary" :disabled="saving" @click="submit">{{ saving ? '保存中' : '保存' }}</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { authGuard, hasAnyPermission } from '../../pages/processor/router/guard'

const props = defineProps({ title: { type: String, required: true }, api: { type: Object, required: true }, permissions: { type: Object, required: true } })
const keyword = ref(''); const statusFilter = ref(''); const rows = ref([]); const total = ref(0); const page = ref(1); const loading = ref(false); const saving = ref(false); const editing = ref(null); const popup = ref(null)
const form = reactive({ label: '', sortOrder: 0, status: '0' })
const statusOptions = [{ text: '全部', value: '' }, { text: '启用', value: '0' }, { text: '停用', value: '1' }]
const statusEditOptions = statusOptions.slice(1)
const canAdd = computed(() => hasAnyPermission([props.permissions.add])); const canEdit = computed(() => hasAnyPermission([props.permissions.edit])); const canRemove = computed(() => hasAnyPermission([props.permissions.remove]))
function notify(message, type = 'none') { uni.showToast({ title: message, icon: type }) }
async function load(reset = false) { if (reset) { page.value = 1; rows.value = [] }; loading.value = true; try { const res = await props.api.list({ keyword: keyword.value.trim() || undefined, status: statusFilter.value || undefined, pageNum: page.value, pageSize: 20 }); rows.value = page.value === 1 ? (res.rows || []) : rows.value.concat(res.rows || []); total.value = Number(res.total || rows.value.length) } catch (error) { notify(error.message || '加载失败') } finally { loading.value = false; uni.stopPullDownRefresh() } }
function reload() { load(true) }
function nextPage() { page.value += 1; load() }
function openForm(item) { editing.value = item || null; Object.assign(form, { label: item?.label || '', sortOrder: Number(item?.sortOrder || 0), status: item?.status || '0' }); popup.value?.open() }
function closeForm() { if (!saving.value) popup.value?.close() }
async function submit() { const label = form.label.trim(); if (!label) return notify('请输入原因名称'); saving.value = true; try { const data = { label, sortOrder: Number(form.sortOrder || 0), status: form.status || '0' }; if (editing.value) await props.api.update(editing.value.id, data); else await props.api.add(data); notify('保存成功', 'success'); closeForm(); await load(true) } catch (error) { notify(error.message || '保存失败') } finally { saving.value = false } }
async function changeStatus(item, event) { const next = String(event?.detail?.value ?? item.status); const previous = next === '0' ? '1' : '0'; try { await props.api.status(item.id, next); item.status = next; notify(next === '0' ? '已启用' : '已停用', 'success') } catch (error) { item.status = previous; notify(error.message || '修改状态失败') } }
async function remove(item) { const result = await new Promise(resolve => uni.showModal({ title: '确认删除', content: `确定删除“${item.label}”吗？`, success: resolve })); if (!result.confirm) return; try { await props.api.remove(item.id); notify('删除成功', 'success'); await load(true) } catch (error) { notify(error.message || '删除失败') } }
onLoad(async () => { const ok = await authGuard([props.permissions.list]); if (ok) load(true) })
onPullDownRefresh(() => load(true))
</script>

<style scoped>
.page{min-height:100vh;background:#f4f7fb;padding:24rpx 24rpx 60rpx;box-sizing:border-box}.header,.toolbar,.card-head,.actions,.form-actions,.panel-head{display:flex;align-items:center;justify-content:space-between}.header{padding:20rpx 4rpx}.title{display:block;font-size:36rpx;font-weight:700;color:#182338}.subtitle,.meta{display:block;color:#8290a5;font-size:23rpx;margin-top:8rpx}.count{color:#2f7df6;font-size:24rpx}.toolbar{gap:16rpx}.toolbar :deep(.uni-searchbar){padding:0;flex:1}.add,.primary{background:#2f7df6;color:#fff;border:0;border-radius:14rpx;padding:0 28rpx;height:76rpx;line-height:76rpx;font-size:26rpx}.filter{margin:18rpx 0}.card{background:#fff;border-radius:18rpx;padding:24rpx;margin:16rpx 0;box-shadow:0 4rpx 18rpx rgba(30,55,90,.05)}.card-head{align-items:flex-start;gap:16rpx}.card-title{min-width:0;flex:1}.label{display:block;font-weight:600;color:#1f2c43;font-size:30rpx;line-height:1.35;word-break:break-word}.meta{font-size:23rpx;margin-top:8rpx}.status-radios{display:flex;align-items:center;gap:10rpx;flex:none}.status-radio{display:flex;align-items:center;gap:2rpx;min-height:54rpx;padding:0 12rpx;border:1px solid #dfe5ee;border-radius:8rpx;background:#fff;color:#52627a;font-size:23rpx;line-height:1;white-space:nowrap}.status-radio.active{border-color:#2f7df6;color:#2f7df6;background:#f4f8ff}.status-radio radio{transform:scale(.7);margin:0 -2rpx 0 -6rpx}.form-status-radios{margin-top:8rpx}.enabled,.disabled{font-size:24rpx;padding:8rpx 14rpx;border-radius:20rpx}.enabled{color:#16834b;background:#e8f8ef}.disabled{color:#9a5b15;background:#fff2db}.actions{justify-content:flex-end;gap:14rpx;margin-top:22rpx}.plain,.danger{background:#f5f7fa;color:#40516b;border:0;border-radius:12rpx;font-size:24rpx;padding:0 24rpx;height:60rpx;line-height:60rpx}.danger{color:#d9485f;background:#fff0f1}.state,.more{text-align:center;color:#8b98aa;padding:100rpx 0;font-size:26rpx}.more{padding:28rpx}.panel{padding:30rpx 28rpx 44rpx;border-radius:26rpx 26rpx 0 0}.panel-head{font-size:32rpx;font-weight:700;margin-bottom:28rpx}.field{margin:22rpx 0}.field>text{display:block;color:#52627a;font-size:25rpx;margin-bottom:12rpx}.form-actions{gap:20rpx;margin-top:36rpx}.form-actions button{flex:1}.primary[disabled]{opacity:.6}
</style>
