<template>
  <view v-if="canAccess" class="page">
    <view class="date-filter">
      <text class="date-label">班次日期</text>
      <picker mode="date" :value="workDate" @change="onDateChange">
        <view class="date-picker">{{ workDate }}</view>
      </picker>
      <view class="query-button" :class="{ disabled: loading }" @tap="loadReport">查询</view>
      <view class="export-button" :class="{ disabled: loading || exporting }" @tap="exportReport">{{ exporting ? '导出中' : '导出Excel' }}</view>
    </view>

    <view class="summary-grid">
      <view class="summary-card"><text>总完工件数</text><text class="summary-value">{{ report.total_quantity || 0 }} 件</text></view>
      <view class="summary-card"><text>总产值</text><text class="summary-value">¥ {{ money(report.total_output_value) }}</text></view>
      <view class="summary-card"><text>总人工成本</text><text class="summary-value">{{ money(report.total_labor_cost) }}元（含辅工、主管 {{ money(allLinesWages) }}元）</text></view>
      <view class="summary-card"><text>总盈亏</text><text :class="['summary-value', profitClass(report.total_profit_loss)]">{{ signedMoney(report.total_profit_loss) }}</text></view>
      <view class="summary-card"><text>不良率</text><text class="summary-value">{{ report.total_processing_defect_quantity || 0 }}件（{{ money(report.defect_rate) }}%）</text></view>
    </view>

    <view class="section">
      <scroll-view class="table-scroll" scroll-x>
        <view class="table">
          <view class="table-row table-head">
            <text>产线</text><text>产品编号</text><text>计划件数</text><text>完工件数</text><text>单价(元)</text><text>产值(元)</text><text>人员数量</text><text>员工工资(元)</text><text>分摊人工成本(元)</text><text>计划工时(h)</text><text>完工标准工时(h)</text><text>生产时间(h)</text><text>盈亏(元)</text><text>不良品</text><text>备注</text>
          </view>
          <view v-for="row in tableRows" :key="row.key" class="table-row" :class="row.type">
            <text>{{ row.line_label }}</text><text>{{ row.product_label }}</text><text>{{ row.planned_label }}</text><text>{{ row.quantity_label }}</text><text>{{ row.unit_price_label }}</text><text>{{ row.output_label }}</text><text>{{ row.staff_label }}</text><text>{{ row.wages_label }}</text><text>{{ row.labor_label }}</text><text>{{ row.planned_hours_label }}</text><text>{{ row.standard_hours_label }}</text><text>{{ row.production_hours_label }}</text><text :class="row.profit_class">{{ row.profit_label }}</text><text>{{ row.defects_label }}</text><text>{{ row.remarks_label }}</text>
          </view>
          <view v-if="!loading && !tableRows.length" class="empty">该班次日期暂无班次盈亏数据</view>
          <view v-if="loading" class="empty">正在读取班次盈亏数据…</view>
        </view>
      </scroll-view>
    </view>

  </view>
  <view v-else class="forbidden">当前账号没有班次盈亏查询权限</view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { downloadBackendTableExcel, getBackendShiftProfitLoss } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const workDate = ref(localDateText())
const report = ref({ rows: [], line_summaries: [], total_quantity: 0, total_output_value: 0, total_labor_cost: 0, total_profit_loss: 0, total_processing_defect_quantity: 0, defect_rate: 0 })
const loading = ref(false)
const exporting = ref(false)
const rows = computed(() => Array.isArray(report.value.rows) ? report.value.rows : [])
const summaries = computed(() => Array.isArray(report.value.line_summaries) ? report.value.line_summaries : [])
const allLinesWages = computed(() => summaries.value
  .filter((item) => item.line_name === '全部产线')
  .reduce((total, item) => total + number(item.employee_wages), 0))
const displayRows = computed(() => {
  const summaryByLine = new Map(summaries.value.map((item) => [`${item.line_id || item.line_code}-${item.work_date}`, item]))
  return rows.value.map((row, index) => {
    const key = `${row.line_id || row.line_code}-${row.work_date}`
    const previous = rows.value[index - 1]
    const firstInDay = !previous || `${previous.line_id || previous.line_code}-${previous.work_date}` !== key
    const summary = summaryByLine.get(key) || {}
    return { ...row, firstInDay, employee_wages: summary.employee_wages || 0 }
  })
})
const tableRows = computed(() => {
  const groupsByLine = new Map()
  const getGroup = (source) => {
    const lineName = String(source.line_name || source.line_code || '未分配产线')
    const key = lineName === '全部产线' ? lineName : String(source.line_id || source.line_code || lineName)
    if (!groupsByLine.has(key)) groupsByLine.set(key, { key, lineName, summaries: [], rows: [] })
    return groupsByLine.get(key)
  }
  summaries.value.forEach((item) => getGroup(item).summaries.push(item))
  rows.value.forEach((item) => getGroup(item).rows.push(item))
  const groups = [...groupsByLine.values()].sort((left, right) => {
    const rank = (name) => name === '全部产线' ? 2 : name.startsWith('A') ? 0 : name.startsWith('B') ? 1 : 3
    return rank(left.lineName) - rank(right.lineName) || left.lineName.localeCompare(right.lineName, 'zh-CN')
  })
  return groups.flatMap((group) => {
    const summary = summarizeLine(group.summaries)
    if (group.lineName === '全部产线') {
      return [{
        key: `${group.key}-all-lines`, type: 'all-lines', line_label: group.lineName,
        product_label: '', planned_label: '', quantity_label: '', unit_price_label: '', output_label: '',
        staff_label: String(summary.staff_count), wages_label: money(summary.employee_wages), labor_label: '',
        planned_hours_label: '', standard_hours_label: '', production_hours_label: '', profit_label: '',
        profit_class: '', defects_label: '', remarks_label: ''
      }]
    }
    const detailRows = group.rows.map((row, index) => ({
      key: `${group.key}-detail-${index}`, type: 'detail',
      line_label: group.lineName, product_label: row.product_code || '',
      planned_label: String(number(row.planned_quantity)), quantity_label: String(number(row.quantity)),
      unit_price_label: money(row.product_unit_price), output_label: money(row.output_value),
      staff_label: index === 0 ? String(summary.staff_count || row.staff_count || 0) : '',
      wages_label: index === 0 ? money(summary.employee_wages || row.employee_wages) : '',
      labor_label: money(row.allocated_labor_cost), planned_hours_label: hours(row.planned_hours),
      standard_hours_label: hours(row.standard_completion_hours), production_hours_label: hours(row.production_hours),
      profit_label: signedMoney(row.profit_loss), profit_class: profitClass(row.profit_loss),
      defects_label: String(number(row.processing_defect_quantity)), remarks_label: row.remarks || ''
    }))
    detailRows.push({
      key: `${group.key}-summary`, type: 'line-summary', line_label: `${group.lineName} 合计`,
      product_label: '—', planned_label: String(summary.planned_quantity), quantity_label: String(summary.total_quantity),
      unit_price_label: '—', output_label: money(summary.total_output_value),
      staff_label: String(summary.staff_count), wages_label: money(summary.employee_wages),
      labor_label: money(summary.total_labor_cost), planned_hours_label: hours(summary.planned_hours),
      standard_hours_label: hours(summary.standard_completion_hours), production_hours_label: hours(summary.production_hours),
      profit_label: signedMoney(summary.total_profit_loss), profit_class: profitClass(summary.total_profit_loss),
      defects_label: String(summary.processing_defect_quantity), remarks_label: summary.remarks || '—'
    })
    return detailRows
  })
})
onShow(() => { if (canAccess.value) loadReport() })

function localDateText() {
  const value = new Date()
  const pad = (part) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

function onDateChange(event) { workDate.value = event.detail.value }

async function loadReport() {
  if (loading.value) return
  loading.value = true
  try {
    const result = await getBackendShiftProfitLoss({ startDate: workDate.value, endDate: workDate.value })
    report.value = result || { rows: [], line_summaries: [] }
  } catch (error) {
    report.value = { rows: [], line_summaries: [], total_quantity: 0, total_output_value: 0, total_labor_cost: 0, total_profit_loss: 0, total_processing_defect_quantity: 0, defect_rate: 0 }
    uni.showToast({ title: error.message || '班次盈亏查询失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function exportReport() {
  if (loading.value || exporting.value) return
  if (!rows.value.length && !summaries.value.length) return uni.showToast({ title: '暂无可导出的班次盈亏报表', icon: 'none' })
  const headers = ['产线', '产品编号', '计划件数', '完工件数', '产品单价(元)', '产值(元)', '人员数量', '员工工资(元)', '分摊人工成本(元)', '计划工时(h)', '完工标准工时(h)', '生产时间(h)', '盈亏(元)', '不良品', '备注']
  const groupsByLine = new Map()
  const getGroup = (source) => {
    const lineName = String(source.line_name || source.line_code || '未分配产线')
    const key = lineName === '全部产线' ? lineName : String(source.line_code || source.line_id || lineName)
    if (!groupsByLine.has(key)) groupsByLine.set(key, { key, lineName, summaries: [], rows: [] })
    return groupsByLine.get(key)
  }
  summaries.value.forEach((summary) => getGroup(summary).summaries.push(summary))
  displayRows.value.forEach((row) => getGroup(row).rows.push(row))
  const groups = [...groupsByLine.values()].sort((left, right) => {
    const rank = (name) => name === '全部产线' ? 2 : name.startsWith('A') ? 0 : name.startsWith('B') ? 1 : 3
    return rank(left.lineName) - rank(right.lineName) || left.lineName.localeCompare(right.lineName, 'zh-CN')
  })
  const exportRows = []
  groups.forEach((group) => {
    const summary = group.summaries.reduce((total, item) => ({
      staff_count: total.staff_count + number(item.staff_count),
      employee_wages: total.employee_wages + number(item.employee_wages),
      planned_quantity: total.planned_quantity + number(item.planned_quantity),
      planned_hours: total.planned_hours + number(item.planned_hours),
      standard_completion_hours: total.standard_completion_hours + number(item.standard_completion_hours),
      production_hours: total.production_hours + number(item.production_hours),
      total_quantity: total.total_quantity + number(item.total_quantity),
      total_output_value: total.total_output_value + number(item.total_output_value),
      total_labor_cost: total.total_labor_cost + number(item.total_labor_cost),
      total_profit_loss: total.total_profit_loss + number(item.total_profit_loss),
      processing_defect_quantity: total.processing_defect_quantity + number(item.processing_defect_quantity),
      remarks: [...new Set([total.remarks, item.remarks].filter(Boolean))].join('；')
    }), { staff_count: 0, employee_wages: 0, planned_quantity: 0, planned_hours: 0, standard_completion_hours: 0, production_hours: 0, total_quantity: 0, total_output_value: 0, total_labor_cost: 0, total_profit_loss: 0, processing_defect_quantity: 0, remarks: '' })
    group.rows.forEach((row, index) => exportRows.push([
      group.lineName, row.product_code || '', number(row.planned_quantity), number(row.quantity), money(row.product_unit_price), money(row.output_value),
      index === 0 ? row.staff_count : '', index === 0 ? money(row.employee_wages) : '', money(row.allocated_labor_cost), money(row.planned_hours),
      money(row.standard_completion_hours), money(row.production_hours), signedMoney(row.profit_loss), number(row.processing_defect_quantity), row.remarks || ''
    ]))
    if (group.lineName === '全部产线') {
      exportRows.push([group.lineName, '', '', '', '', '', summary.staff_count, money(summary.employee_wages), '', '', '', '', '', '', ''])
    } else {
      exportRows.push([
        `${group.lineName} 合计`, '', summary.planned_quantity, summary.total_quantity, '', money(summary.total_output_value), summary.staff_count,
        money(summary.employee_wages), money(summary.total_labor_cost), money(summary.planned_hours), money(summary.standard_completion_hours),
        money(summary.production_hours), signedMoney(summary.total_profit_loss), summary.processing_defect_quantity, summary.remarks
      ])
    }
  })
  exportRows.push([
    '全厂汇总',
    '总完工件数', `${number(report.value.total_quantity)} 件`,
    '总产值', `${money(report.value.total_output_value)} 元`,
    '总人工成本', `${money(report.value.total_labor_cost)}元（含辅工、主管 ${money(allLinesWages.value)}元）`,
    '总盈亏', `${signedMoney(report.value.total_profit_loss)}元`,
    '不良率', `${number(report.value.total_processing_defect_quantity)}件（${money(report.value.defect_rate)}%）`,
    '', '', '', ''
  ])
  exporting.value = true
  uni.showLoading({ title: '正在生成Excel' })
  try {
    const filePath = await downloadBackendTableExcel({ title: `班次盈亏-${workDate.value}`, headers, rows: exportRows }, `班次盈亏${workDate.value.replace(/-/g, '')}.xlsx`)
    await new Promise((resolve, reject) => {
      uni.openDocument({ filePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  } catch (error) {
    uni.showToast({ title: error.message || '班次盈亏导出失败', icon: 'none' })
  } finally {
    exporting.value = false
    uni.hideLoading()
  }
}

function number(value) {
  const result = Number(value || 0)
  return Number.isFinite(result) ? result : 0
}
function summarizeLine(items) {
  return items.reduce((total, item) => ({
    staff_count: total.staff_count + number(item.staff_count),
    employee_wages: total.employee_wages + number(item.employee_wages),
    planned_quantity: total.planned_quantity + number(item.planned_quantity),
    planned_hours: total.planned_hours + number(item.planned_hours),
    standard_completion_hours: total.standard_completion_hours + number(item.standard_completion_hours),
    production_hours: total.production_hours + number(item.production_hours),
    total_quantity: total.total_quantity + number(item.total_quantity),
    total_output_value: total.total_output_value + number(item.total_output_value),
    total_labor_cost: total.total_labor_cost + number(item.total_labor_cost),
    total_profit_loss: total.total_profit_loss + number(item.total_profit_loss),
    processing_defect_quantity: total.processing_defect_quantity + number(item.processing_defect_quantity),
    remarks: [...new Set([total.remarks, item.remarks].filter(Boolean))].join('；')
  }), { staff_count: 0, employee_wages: 0, planned_quantity: 0, planned_hours: 0, standard_completion_hours: 0, production_hours: 0, total_quantity: 0, total_output_value: 0, total_labor_cost: 0, total_profit_loss: 0, processing_defect_quantity: 0, remarks: '' })
}
function money(value) { return number(value).toFixed(2) }
function signedMoney(value) { const result = number(value); return `${result > 0 ? '+' : ''}${result.toFixed(2)}` }
function hours(value) { return number(value).toFixed(2) }
function profitClass(value) { return number(value) < 0 ? 'negative' : 'positive' }
</script>

<style>
.page{min-height:100vh;box-sizing:border-box;padding:24rpx 20rpx 48rpx;background:#f5f6f8}.head{display:flex;align-items:center;justify-content:space-between;margin-bottom:18rpx}.head-actions{display:flex;align-items:center;gap:8rpx}.title{color:#1f2329;font-size:36rpx;font-weight:700}.sub{margin-top:8rpx;color:#8c959f;font-size:23rpx}.action,.refresh{padding:12rpx;color:#4d6bfe;font-size:25rpx;white-space:nowrap}.action.disabled,.refresh.disabled{opacity:.5;pointer-events:none}.date-filter{display:flex;align-items:center;gap:12rpx;margin-bottom:12rpx;padding:18rpx 20rpx;border-radius:12rpx;background:#fff}.date-label{color:#5f6b7a;font-size:23rpx}.date-picker{min-width:230rpx;height:58rpx;line-height:58rpx;padding:0 16rpx;box-sizing:border-box;border-radius:8rpx;background:#f5f6f8;color:#1f2329;font-size:23rpx}.query-button{height:58rpx;line-height:58rpx;padding:0 22rpx;border-radius:8rpx;background:#1f2329;color:#fff;font-size:22rpx}.query-button.disabled{opacity:.5;pointer-events:none}.status{margin:0 4rpx 12rpx;color:#8c959f;font-size:20rpx}.summary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0;margin-bottom:14rpx;overflow:hidden;border:1rpx solid #e9edf2;border-radius:10rpx;background:#fff}.summary-card{min-width:0;box-sizing:border-box;padding:12rpx 14rpx;border-right:1rpx solid #edf0f3;border-bottom:1rpx solid #edf0f3;background:transparent}.summary-card:nth-child(2n){border-right:0}.summary-card:last-child{grid-column:1 / -1;border-right:0;border-bottom:0}.summary-card text{display:block;color:#8c959f;font-size:19rpx}
.summary-value{display:block;margin-top:5rpx;color:#1f2329;font-size:23rpx;line-height:1.3;font-weight:700;overflow-wrap:anywhere}.section{margin-bottom:14rpx;padding:12rpx;border-radius:10rpx;background:#fff}.table-scroll{display:block;width:100%;max-width:100%;border:1rpx solid #edf0f2;border-radius:8rpx}.table{width:max-content;min-width:100%}.table-row{display:grid;grid-template-columns:150rpx 180rpx 120rpx 120rpx 120rpx 130rpx 120rpx 150rpx 180rpx 150rpx 180rpx 150rpx 130rpx 110rpx 240rpx;gap:10rpx;align-items:center;box-sizing:border-box;min-height:70rpx;padding:10rpx 10rpx;border-bottom:1rpx solid #f0f1f3;color:#4e5969;font-size:20rpx}.table-row text{min-width:0;overflow-wrap:anywhere;word-break:break-word}.table-head{min-height:64rpx;background:#f7f8fa;color:#5f6b7a;font-weight:600}.table-row.line-summary text{background:#f8fafc;color:#344054;font-weight:700}.table-row.all-lines{border-top:4rpx solid #dce3ea;background:#f7f8fa}.table-row.all-lines text{color:#344054;font-weight:700}.empty{width:max-content;min-width:100%;box-sizing:border-box;padding:36rpx;color:#9aa0a6;text-align:center;font-size:23rpx}.positive{color:#087968}.negative{color:#b42318}.forbidden{padding:100rpx 30rpx;color:#8a949e;text-align:center;font-size:28rpx}
.date-filter{flex-wrap:wrap}.query-button.disabled,.export-button.disabled{opacity:.5;pointer-events:none}.export-button{height:58rpx;line-height:58rpx;padding:0 16rpx;border-radius:8rpx;color:#4d6bfe;font-size:22rpx;white-space:nowrap}
</style>

