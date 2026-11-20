<template>
  <scroll-view class="table-scroll" scroll-x scroll-y>
    <view class="schedule-table" :class="{ 'planner-table': planner, 'manager-table': managerLayout, 'issued-plan-table': managerLayout && issuedPlanLayout, 'manager-pending-table': managerLayout && !showActions && selectable, 'receipt-table': showActualReceipt, 'with-order-numbers': showOrderNumbers, 'with-completion-status': showCompletionStatus }">
      <view class="schedule-tr head" :class="{ 'has-check': selectable, 'no-actions': !showActions }">
        <template v-if="planner">
          <text>编号</text><text>计划编号</text><text>产品编号</text><text>数量</text><text>领料数量</text><text>计划时间</text><text>订单完成时间</text><text>产线</text><text v-if="showActions">操作</text>
        </template>
        <template v-else-if="managerLayout && issuedPlanLayout">
          <text>编号</text><text>计划编号</text><text>产品编号</text><text>计划数量</text><text>实际完成</text><text v-if="showCompletionStatus">状态</text><text>计划完成时间</text><text>计划预估时间</text><text>产线</text><text v-if="showActions">操作</text><text v-if="showActualReceipt">计划已入库数量</text><text v-if="showOrderNumbers">订单编号</text><text v-if="showOrderNumbers">下达人员</text><text v-if="showOrderNumbers">下达时间</text>
        </template>
        <template v-else-if="managerLayout">
          <text v-if="selectable" class="check-col"></text><text>编号</text><text>订单编号</text><text>产品编号</text><text>计划数量</text><text>已下达数量</text><text>下达数量</text><text>领料数量</text><text>实际完成</text><text>计划完成时间</text><text>产线</text><text v-if="showActions">操作</text><text v-if="showActualReceipt">计划已入库数量</text>
        </template>
        <template v-else>
          <text v-if="selectable" class="check-col"></text><text>编号</text><text>单据编号</text><text>产品编号</text><text>领料数量</text><text>计划数量</text><text>已下达数量</text><text>下达数量</text><text>实际完成</text><text>计划时间</text><text>产线</text><text v-if="showActions">操作</text><text v-if="showActualReceipt">计划已入库数量</text>
        </template>
      </view>
      <view v-for="(row, index) in rows" :key="row.id" class="schedule-tr" :class="{ 'has-check': selectable, 'no-actions': !showActions }">
        <template v-if="planner">
          <text>{{ index + 1 }}</text>
          <ExpandableText :value="displayPlanNumber(row)" />
          <ExpandableText :value="row.product_code" />
          <text>{{ row.planned_quantity || 0 }}</text>
          <text>{{ row.pick_quantity || 0 }}</text>
          <ExpandableText :value="formatShortTime(row.planned_time)" />
          <ExpandableText :value="formatShortTime(row.planned_time)" />
          <text>{{ row.line_code || 'A' }}</text>
          <view v-if="showActions" class="schedule-actions">
            <view v-if="row.status === 'issued'" class="action danger" @tap="$emit('cancel', row)">取消下达</view>
          </view>
          <text v-if="showActualReceipt">{{ planReceivedQuantity(row) }}</text>
        </template>
        <template v-else-if="managerLayout && issuedPlanLayout">
          <text>{{ index + 1 }}</text>
          <view class="plan-number-cell"><ExpandableText class="plan-number-value" :class="{ 'current-plan-number': row.is_current_plan }" :value="displayPlanNumber(row)" /></view>
          <ExpandableText :value="row.product_code" />
          <text>{{ row.planned_quantity || 0 }}</text>
          <text>{{ row.actual_quantity || 0 }}</text>
          <view v-if="showCompletionStatus" class="completion-status-cell">
            <text v-if="row.is_stopped" class="completion-status-stopped">已停止</text>
            <picker v-else :range="completionStatusOptions" :value="completionStatusIndex(row)" @change="$emit('completion-status-change', row, $event)">
              <view class="completion-status-value" :class="{ 'manual-completed': row.completion_status_highlight === 'yellow', 'manual-uncompleted': row.completion_status_highlight === 'green' }">{{ completionStatusOptions[completionStatusIndex(row)] }}</view>
            </picker>
          </view>
          <ExpandableText :value="formatDateOnly(row.planned_time)" />
          <ExpandableText :value="row.estimated_duration_text" />
          <text>{{ row.line_code || 'A' }}</text>
          <view v-if="showActions" class="schedule-actions">
            <view v-if="['issued', 'in_progress'].includes(row.status)" class="action" :class="{ disabled: !canCancel(row) }" @tap="requestCancel(row)">取消下达</view>
          </view>
          <text v-if="showActualReceipt">{{ planReceivedQuantity(row) }}</text>
          <ExpandableText v-if="showOrderNumbers" class="order-numbers" :value="orderNumbersText(row)" />
          <ExpandableText v-if="showOrderNumbers" class="order-numbers" :value="listText(row.issued_by_names)" />
          <ExpandableText v-if="showOrderNumbers" class="order-numbers" :value="listText(row.issued_at_times)" />
        </template>
        <template v-else-if="managerLayout">
          <view v-if="selectable" class="check-col checkbox" :class="{ checked: selectedIds.includes(row.id) }" @tap="$emit('toggle-select', row)">{{ selectedIds.includes(row.id) ? '✓' : '' }}</view>
          <text>{{ index + 1 }}</text>
          <ExpandableText :value="displayManagerOrderNo(row)" />
          <ExpandableText :value="row.product_code" />
          <text>{{ row.planned_quantity || 0 }}</text>
          <text>{{ row.issued_quantity || 0 }}</text>
          <input v-if="dispatchable" class="dispatch-input" type="number" :max="row.remaining_quantity || 0" :value="row._dispatchQuantity || ''" placeholder="填写" @input="$emit('change-quantity', row, $event)" />
          <text v-else>{{ dispatchQuantity(row) }}</text>
          <text>{{ row.pick_quantity || 0 }}</text>
          <text>{{ row.actual_quantity || 0 }}</text>
          <view v-if="editableTime && ['issued', 'in_progress'].includes(row.status)" class="schedule-time-picker"><picker mode="date" :value="planDate(row)" @change="$emit('time-change', row, 'date', $event)"><text class="schedule-date">{{ planDate(row) }}</text></picker><picker mode="time" :value="planTime(row)" @change="$emit('time-change', row, 'time', $event)"><text class="schedule-clock">{{ planTime(row) }}</text></picker></view>
          <ExpandableText v-else :value="formatShortTime(row.planned_time)" />
          <view v-if="editableLine && lineActionSheet" class="line-select" @tap="chooseLine(row)"><text class="line-choice-text">{{ row.line_code || 'A' }}</text><text class="line-chevron">⌄</text></view>
          <picker v-else-if="editableLine" :range="lineOptions" :value="lineOptions.indexOf(row.line_code || 'A') < 0 ? 0 : lineOptions.indexOf(row.line_code || 'A')" @change="$emit('line-change', row, $event)"><view class="line-edit">{{ row.line_code || 'A' }}产线⌄</view></picker>
          <text v-else>{{ row.line_code || 'A' }}</text>
          <view v-if="showActions" class="schedule-actions">
            <view v-if="dispatchable && (row.remaining_quantity || 0) > 0" class="action" @tap="$emit('issue', row)">下达计划</view>
            <view v-if="manager && ['issued', 'in_progress'].includes(row.status)" class="action" @tap="$emit('cancel', row)">取消下达</view>
          </view>
          <text v-if="showActualReceipt">{{ planReceivedQuantity(row) }}</text>
        </template>
        <template v-else>
          <view v-if="selectable" class="check-col checkbox" :class="{ checked: selectedIds.includes(row.id) }" @tap="$emit('toggle-select', row)">{{ selectedIds.includes(row.id) ? '✓' : '' }}</view>
          <text>{{ index + 1 }}</text>
          <ExpandableText :value="row.plan_no" />
          <ExpandableText :value="row.product_code" />
          <text>{{ row.pick_quantity || 0 }}</text>
          <text>{{ row.planned_quantity || 0 }}</text>
          <text>{{ row.issued_quantity || 0 }}</text>
          <input v-if="dispatchable" class="dispatch-input" type="number" :max="row.remaining_quantity || 0" :value="row._dispatchQuantity || ''" placeholder="填写" @input="$emit('change-quantity', row, $event)" />
          <text v-else>{{ dispatchQuantity(row) }}</text>
          <text>{{ row.actual_quantity || 0 }}</text>
          <ExpandableText :value="formatTime(row.planned_time)" />
          <picker v-if="editableLine" :range="lineOptions" :value="lineOptions.indexOf(row.line_code || 'A') < 0 ? 0 : lineOptions.indexOf(row.line_code || 'A')" @change="$emit('line-change', row, $event)"><view class="line-edit">{{ row.line_code || 'A' }}产线⌄</view></picker>
          <text v-else>{{ row.line_code || 'A' }}</text>
          <view v-if="showActions" class="schedule-actions">
            <view v-if="dispatchable && (row.remaining_quantity || 0) > 0" class="action" @tap="$emit('issue', row)">下达计划</view>
            <view v-if="manager && ['issued', 'in_progress'].includes(row.status)" class="action" @tap="$emit('cancel', row)">取消</view>
          </view>
          <text v-if="showActualReceipt">{{ planReceivedQuantity(row) }}</text>
        </template>
      </view>
      <view v-if="!rows.length" class="schedule-empty">暂无数据</view>
    </view>
  </scroll-view>
</template>

<script>
import ExpandableText from './ExpandableText.vue'

export default {
  components: { ExpandableText },
  props: {
    rows: { type: Array, default: () => [] },
    planner: Boolean,
    managerLayout: Boolean,
    executionLayout: Boolean,
    issuedPlanLayout: Boolean,
    dispatchable: Boolean,
    manager: Boolean,
    showActions: { type: Boolean, default: true },
    editableLine: Boolean,
    lineActionSheet: Boolean,
    editableTime: Boolean,
    selectable: Boolean,
    selectedIds: { type: Array, default: () => [] },
    showActualReceipt: Boolean,
    showOrderNumbers: Boolean,
    showCompletionStatus: Boolean
  },
  emits: ['issue', 'confirm', 'change-quantity', 'cancel', 'toggle-select', 'line-change', 'time-change', 'completion-status-change'],
  data() {
    return { lineOptions: ['A', 'B'], completionStatusOptions: ['未完成', '完成'] }
  },
  methods: {
    completionStatusIndex(row) {
      return String(row && row.completion_status || '') === 'completed' ? 1 : 0
    },
    formatTime(value) {
      // Search and history tables display date and minute only.
      return value ? String(value).replace('T', ' ').slice(0, 16) : '--'
    },
    formatShortTime(value) {
      return value ? String(value).replace('T', ' ').slice(0, 16) : '--'
    },
    formatDateOnly(value) {
      return value ? String(value).replace('T', ' ').slice(0, 10) : '--'
    },
    planDate(row) {
      const value = String(row && row.planned_time || '').replace('T', ' ')
      return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : new Date().toISOString().slice(0, 10)
    },
    planTime(row) {
      const value = String(row && row.planned_time || '').replace('T', ' ')
      return /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(value) ? value.slice(11, 16) : '00:00'
    },
    chooseLine(row) {
      uni.showActionSheet({
        itemList: this.lineOptions,
        success: (result) => this.$emit('line-change', row, { detail: { value: Number(result.tapIndex) } })
      })
    },
    canCancel(row) {
      return Number(row && row.actual_quantity || 0) === 0
    },
    planReceivedQuantity(row) {
      return Number(row && (row.plan_received_quantity ?? row.actual_receipt_quantity) || 0)
    },
    requestCancel(row) {
      if (!this.canCancel(row)) {
        uni.showToast({ title: '实际完成数量不为0，无法取消计划', icon: 'none' })
        return
      }
      this.$emit('cancel', row)
    },
    displayManagerOrderNo(row) {
      const value = String(row && row.plan_no || '').trim()
      if (!value) return '--'
      if (!this.executionLayout || !['in_progress', 'completed', 'stopped'].includes(String(row && row.status))) return value
      return value.split('|').map((item) => item.replace(/^MO(?=[-_0-9])/, 'JH')).join('|')
    },
    displayIssuedOrderNo(row) {
      const members = Array.isArray(row && row._members) && row._members.length ? row._members : [row]
      const dispatchNumbers = members.flatMap((member) => Array.isArray(member && member.dispatches) ? member.dispatches.filter((item) => item && item.status !== 'cancelled').map((item) => item.dispatch_plan_no).filter(Boolean) : [])
      const unique = [...new Set(dispatchNumbers)]
      if (unique.length) return unique.join('|')
      return String(row && row.plan_no || '--').split('|').map((item) => item.replace(/^MO(?=[-_0-9])/, 'JH')).join('|')
    },
    displayPlanNumber(row) {
      return String(row && row.plan_number || '').trim() || this.displayIssuedOrderNo(row)
    },
    orderNumbersText(row) {
      const direct = Array.isArray(row && row.order_numbers) ? row.order_numbers : []
      if (direct.length) return [...new Set(direct.filter(Boolean))].join('\n')
      const members = Array.isArray(row && row._members) && row._members.length ? row._members : [row]
      const values = members.map((member) => member && member.source_order_no || member && member.plan_no).filter(Boolean)
      return [...new Set(values)].join('\n') || '--'
    },
    listText(values) {
      const rows = Array.isArray(values) ? values : []
      return [...new Set(rows.filter(Boolean))].join('\n') || '--'
    },
    dispatchQuantity(row) {
      if (row && row.dispatch_quantity != null) return Number(row.dispatch_quantity || 0)
      const dispatches = Array.isArray(row && row.dispatches) ? row.dispatches.filter((item) => item && item.status !== 'cancelled') : []
      const latest = dispatches.length ? dispatches[dispatches.length - 1] : null
      return Number(latest && latest.dispatch_quantity || 0)
    },
    statusText(value) {
      return {
        pending: '未下达',
        issued: '未执行',
        in_progress: '排产中',
        completed: '已完成',
        stopped: '停止',
        cancelled: '已取消'
      }[value] || value || '--'
    }
  }
}
</script>

<style>
/* 表格组件自带布局，避免微信小程序编译时只继承到文字而丢失网格结构。 */
.table-scroll {
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.schedule-table {
  display: block;
  width: max-content;
  min-width: 1850rpx;
  min-height: 112rpx;
  background: #fff;
}
.schedule-table .schedule-tr {
  display: grid;
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 240rpx;
  min-height: 82rpx;
  box-sizing: border-box;
  align-items: center;
  border-bottom: 1rpx solid #edf0f2;
  background: #fff;
}
.schedule-table .schedule-tr.has-check {
  grid-template-columns: 64rpx 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 240rpx;
}
.schedule-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 155rpx 190rpx;
}
.schedule-table .schedule-tr.has-check.no-actions {
  grid-template-columns: 64rpx 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 155rpx 190rpx;
}
.schedule-table .schedule-tr.head {
  min-height: 72rpx;
  background: #f7f9fc;
  color: #526170;
  font-weight: 600;
}
.schedule-table .schedule-tr > text,
.schedule-table .schedule-tr > view,
.schedule-table .schedule-tr > input,
.schedule-table .schedule-tr > picker {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 56rpx;
  padding: 0 8rpx;
  box-sizing: border-box;
  color: #27313b;
  font-size: 23rpx;
  text-align: center;
}
.schedule-table .schedule-tr > text {
  white-space: normal;
  word-break: break-all;
  line-height: 32rpx;
}
.schedule-table .schedule-tr > picker { width: 100%; }
.schedule-table .schedule-tr .check-col { min-height: 0; }
.checkbox {
  width: 38rpx;
  min-width: 38rpx;
  height: 38rpx;
  min-height: 38rpx;
  margin: auto;
  padding: 0;
  border: 2rpx solid #b8c0cc;
  border-radius: 6rpx;
  color: #fff;
  line-height: 34rpx;
}
.checkbox.checked { border-color: #1677ff; background: #1677ff; }
.dispatch-input {
  width: 118rpx;
  min-width: 118rpx;
  height: 54rpx;
  min-height: 54rpx;
  margin: auto;
  padding: 0 8rpx;
  border: 1rpx solid #d9e2f0;
  border-radius: 8rpx;
  color: #1677ff;
  text-align: center;
}
.line-edit {
  min-width: 140rpx;
  height: 56rpx;
  line-height: 56rpx;
  padding: 0 10rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f4f8ff;
  color: #1677ff !important;
  white-space: nowrap !important;
}
.schedule-table.manager-pending-table .line-select {
  display: flex !important;
  align-items: center;
  justify-content: center;
  width: 168rpx;
  min-width: 168rpx;
  height: 56rpx;
  min-height: 56rpx;
  padding: 0 10rpx;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 12rpx;
  background: #f4f8ff;
  color: #1677ff;
  white-space: nowrap !important;
}
.schedule-table.manager-pending-table .line-choice-text {
  color: #1677ff !important;
  font-size: 24rpx !important;
  font-weight: 600;
  letter-spacing: 1rpx;
}
.schedule-table.manager-pending-table .line-chevron {
  margin-left: 1rpx;
  color: #6b8fcf !important;
  font-size: 24rpx !important;
  line-height: 1;
}
.schedule-time-picker {
  display: flex !important;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  width: 100%;
  min-width: 0;
  padding: 0 !important;
  white-space: nowrap !important;
}
.schedule-time-picker picker {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 54rpx;
  padding: 0 4rpx;
  border: 1rpx solid #b7d3ff;
  border-radius: 8rpx;
  background: #f4f8ff;
}
.schedule-date,
.schedule-clock {
  color: #1677ff !important;
  font-size: 21rpx !important;
  line-height: 54rpx;
  white-space: nowrap !important;
}
.schedule-date { max-width: 132rpx; }
.schedule-clock { max-width: 76rpx; }
.schedule-table.manager-pending-table .schedule-time-picker {
  width: 210rpx !important;
  min-width: 210rpx !important;
  height: 56rpx !important;
  gap: 4rpx;
  padding: 0 4rpx !important;
  box-sizing: border-box;
  border: 1rpx solid #b7d3ff;
  border-radius: 10rpx;
  background: #f4f8ff;
}
.schedule-table.manager-pending-table .schedule-time-picker picker {
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
}
.schedule-table.manager-pending-table .schedule-time-picker picker:first-child {
  flex: 0 0 128rpx;
}
.schedule-table.manager-pending-table .schedule-time-picker picker:last-child {
  flex: 0 0 68rpx;
}
.schedule-table.manager-pending-table .line-select {
  width: 132rpx;
  min-width: 132rpx;
  margin-left: 0;
  padding: 0 6rpx;
}
.schedule-actions {
  display: flex !important;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  min-width: 220rpx;
  white-space: normal !important;
}
.action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 112rpx;
  min-height: 52rpx;
  padding: 8rpx 12rpx;
  box-sizing: border-box;
  border-radius: 8rpx;
  background: #e6f4ff;
  color: #1677ff !important;
  font-size: 22rpx !important;
  white-space: nowrap !important;
}
.action.danger { background: #fff1f0; color: #cf1322 !important; }
.action.disabled { background: #f2f4f7; color: #98a2b3 !important; opacity: 1; }
.schedule-empty {
  padding: 34rpx 20rpx;
  color: #9aa3ad;
  font-size: 24rpx;
  text-align: center;
}

/* 生产订单下达的已下达订单专用列。 */
.schedule-table.planner-table { min-width: 1640rpx; }
.schedule-table.planner-table .schedule-tr {
  grid-template-columns: 64rpx 230rpx 205rpx 140rpx 140rpx 190rpx 220rpx 170rpx 220rpx;
}
.schedule-table.planner-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 230rpx 205rpx 140rpx 140rpx 190rpx 220rpx 170rpx;
}
.schedule-table.receipt-table {
  min-width: 1680rpx;
}
.schedule-table.receipt-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 220rpx 205rpx 125rpx 145rpx 145rpx 145rpx 145rpx 190rpx 170rpx 130rpx;
}
/* 生产计划按计划编号显示，并展示订单、下达人员和下达时间。 */
.schedule-table.issued-plan-table { min-width: 2080rpx; }
.schedule-table.issued-plan-table .schedule-tr {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 180rpx 180rpx 110rpx 250rpx 130rpx;
}
.schedule-table.issued-plan-table .schedule-tr.no-actions {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 180rpx 180rpx 110rpx 130rpx;
}
.schedule-table.issued-plan-table.with-order-numbers { min-width: 2544rpx; }
.schedule-table.issued-plan-table.with-order-numbers .schedule-tr {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 180rpx 180rpx 110rpx 250rpx 130rpx 280rpx 180rpx 320rpx;
}
.schedule-table.issued-plan-table.with-order-numbers .schedule-tr.no-actions {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 180rpx 180rpx 110rpx 130rpx 280rpx 180rpx 320rpx;
}
.schedule-table.issued-plan-table.with-order-numbers.with-completion-status { min-width: 2694rpx; }
.schedule-table.issued-plan-table.with-order-numbers.with-completion-status .schedule-tr {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 150rpx 180rpx 180rpx 110rpx 250rpx 130rpx 280rpx 180rpx 320rpx;
}
.schedule-table.issued-plan-table.with-order-numbers.with-completion-status .schedule-tr.no-actions {
  grid-template-columns: 64rpx 250rpx 220rpx 150rpx 150rpx 150rpx 180rpx 180rpx 110rpx 130rpx 280rpx 180rpx 320rpx;
}
.completion-status-cell { display: flex !important; align-items: center; justify-content: center; min-width: 0; }
.completion-status-cell picker { width: 100%; }
.completion-status-value,
.completion-status-stopped { display: inline-flex !important; align-items: center; justify-content: center; min-width: 104rpx; min-height: 48rpx !important; padding: 0 10rpx !important; border-radius: 8rpx; font-size: 22rpx !important; white-space: nowrap !important; }
.completion-status-value { border: 1rpx solid #d9e2f0; background: #f7f9fc; color: #475467 !important; }
.completion-status-value.manual-completed { border-color: #ffd666; background: #fff1b8; color: #8c5b00 !important; }
.completion-status-value.manual-uncompleted { border-color: #95de64; background: #d9f7be; color: #237804 !important; }
.completion-status-stopped { color: #cf1322 !important; background: #fff1f0; }
.plan-number-cell { display: flex !important; align-items: center; justify-content: center; min-width: 0; }
.plan-number-value { display: inline-flex; align-items: center; justify-content: center; max-width: 100%; min-height: 40rpx; padding: 3rpx 8rpx; box-sizing: border-box; border-radius: 8rpx; line-height: 32rpx; word-break: break-all; }
.plan-number-value.current-plan-number { background: #fed7aa; color: #9a3412 !important; font-weight: 700; }
.order-numbers{white-space:pre-line!important;line-height:1.6;text-align:center}
</style>
