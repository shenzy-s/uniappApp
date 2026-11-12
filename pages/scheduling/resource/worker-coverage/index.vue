<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="12"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :auto-scroll-to-top-when-reload="false"
      :auto-clean-list-when-reload="false"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多记录"
      loading-more-default-text="上拉加载更多记录"
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 资源配置</text>
            <text class="page-title">排班配置</text>
            <text class="page-subtitle">管理人员、班次模板、人员排班和设备分配</text>
          </view>
        </view>

        <view class="stats-grid">
          <view><text>人员</text><text>{{ counts.workers }}</text></view>
          <view><text>班次</text><text>{{ counts.shifts }}</text></view>
          <view><text>排班</text><text>{{ counts.workerShifts }}</text></view>
          <view><text>分配</text><text>{{ counts.assignments }}</text></view>
        </view>

        <view class="tab-row">
          <view
            v-for="tab in tabs"
            :key="tab.key"
            :class="['tab-item', { active: activeTab === tab.key }]"
            @click="switchTab(tab.key)"
          >
            <text>{{ tab.shortLabel || tab.label }}</text>
          </view>
        </view>

        <view class="action-card">
          <button v-if="activeTab === 'workers'" class="upload-btn" :disabled="importing" @click="showImportNotice">
            {{ importing ? '导入中' : '上传文件' }}
          </button>
          <picker v-if="activeTab === 'workerShifts'" mode="date" :value="workerScheduleDate" @change="changeWorkerScheduleDate">
            <button class="upload-btn">选择日期</button>
          </picker>
          <button class="new-btn" @click="openForm">{{ primaryActionText }}</button>
        </view>
        <view v-if="activeTab === 'workers' && importing" class="import-progress">
          <view class="import-progress-bar"><view :style="{ width: `${importProgress}%` }"></view></view>
          <text>{{ importProgressText }}</text>
        </view>

        <view v-if="activeTab === 'workerShifts'" class="schedule-date-card">
          <text>当前查看日期</text>
          <picker mode="date" :value="workerScheduleDate" @change="changeWorkerScheduleDate">
            <view class="schedule-date-value">{{ workerScheduleDate }}<uni-icons type="right" size="15" color="#2563eb" /></view>
          </picker>
          <text>选择日期查看当天人员、班次和加工任务。</text>
        </view>
        <view v-else-if="activeTabHint" class="tab-meta">
          <text>{{ activeTabHint }}</text>
        </view>
      </view>

      <view v-if="activeTab === 'workers' && activeRows.length" class="batch-toolbar">
        <label class="batch-check" @click="toggleSelectAllWorkers">
          <checkbox :checked="allWorkersSelected" @click.stop="toggleSelectAllWorkers" />
          <text>全选</text>
        </label>
        <text class="selected-count">已选择 {{ selectedWorkerCount }} 条</text>
        <button class="batch-delete-btn" :disabled="!selectedWorkerCount || batchDeletingWorkers" @click="deleteSelectedWorkers">
          {{ batchDeletingWorkers ? '删除中...' : '删除所选' }}
        </button>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载排班配置</text>
        <text class="empty-desc">同步人员、班次和设备分配信息</text>
      </view>

      <view v-else-if="loaded && !activeRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无配置记录</text>
        <text class="empty-desc">请新增配置记录</text>
      </view>

      <view v-for="item in visibleRows" :key="rowKey(item)" class="config-card">
        <view class="card-head">
          <checkbox
            v-if="activeTab === 'workers'"
            class="row-check"
            :checked="isWorkerSelected(item)"
            @click.stop="toggleWorkerSelection(item)"
          />
          <view class="card-main">
            <text class="card-title">{{ rowTitle(item) }}</text>
            <text class="card-subtitle">{{ rowSubtitle(item) }}</text>
          </view>
          <text v-if="activeTab === 'workers'" :class="['status-chip', isWorkerActive(item) ? 'on' : 'off']">{{ isWorkerActive(item) ? '启用' : '停用' }}</text>
        </view>

        <view class="info-grid">
          <view v-for="field in rowFields(item)" :key="field.label" :class="{ wide: field.wide }">
            <text>{{ field.label }}</text>
            <text :class="{ muted: field.muted }">{{ field.value }}</text>
          </view>
        </view>

        <view :class="['card-footer', { 'actions-only': activeTab === 'workerShifts' }]">
          <text v-if="activeTab !== 'workerShifts'">{{ rowRemark(item) }}</text>
          <view class="card-actions">
            <template v-if="activeTab === 'workerShifts'">
              <button class="mini-btn" @click="editWorkerShiftSummary(item)">编辑</button>
              <button class="mini-btn shift-view-btn" @click="openWorkerShiftDetails(item)">查看班次</button>
              <button class="mini-btn processing-task-btn" @click="openProcessingTasks(item)">加工任务</button>
              <button
                class="mini-btn danger"
                :disabled="!item.worker_shift_ids?.length || batchDeletingWorkerShifts"
                @click="removeWorkerShiftGroup(item)"
              >
                {{ batchDeletingWorkerShifts ? '删除中' : '删除' }}
              </button>
            </template>
            <template v-else-if="activeTab === 'assignments'">
              <button class="mini-btn" @click="editRow(item)">编辑</button>
              <button v-if="item.assignment_ids?.length" class="mini-btn danger" @click="removeAssignmentGroup(item)">删除</button>
            </template>
            <template v-else>
              <button class="mini-btn" @click="editRow(item)">编辑</button>
              <button class="mini-btn danger" @click="removeRow(item)">删除</button>
            </template>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="workerShiftDetailPopup" type="bottom" background-color="#ffffff">
      <view class="worker-shift-detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">查看有效班次</text>
            <text class="popup-subtitle">{{ workerShiftDetailTitle }}</text>
          </view>
          <button class="popup-close" @click="closeWorkerShiftDetails">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="worker-shift-detail-notice">
          <uni-icons type="info" size="17" color="#2563eb" />
          <text>共 {{ workerShiftDetailRows.length }} 条有效班次，逐日数据仅在此处展示。</text>
        </view>
        <view v-if="selectedOvertimeShifts.length" class="card-actions shift-overtime-toolbar">
          <button class="mini-btn" :disabled="overtimeSubmitting" @tap="openOvertime(selectedOvertimeShifts)">批量加班（{{ selectedOvertimeShifts.length }}）</button>
          <button v-if="selectedOvertimeShifts.some(shift => Number(shift.overtime_minutes) > 0)"
            class="mini-btn danger" :disabled="overtimeSubmitting" @tap="confirmCancelOvertime(selectedOvertimeShifts)">撤销所选加班</button>
        </view>
        <scroll-view scroll-y class="worker-shift-detail-list">
          <view v-if="!workerShiftDetailRows.length" class="device-picker-empty">暂无有效班次</view>
          <view v-for="shift in workerShiftDetailRows" :key="shift.worker_shift_id" class="worker-shift-detail-card">
            <view class="shift-overtime-select" @tap="toggleOvertimeShift(shift.worker_shift_id)">
              <uni-icons :type="selectedOvertimeIds.includes(String(shift.worker_shift_id)) ? 'checkbox-filled' : 'circle'" size="19" color="#2563eb" />
              <text class="worker-shift-detail-date">{{ displayText(shift.shift_date) }}</text>
            </view>
            <text class="worker-shift-detail-template">{{ formatShiftTemplateLabel(shift.shift_template_id) }}</text>
            <text class="worker-shift-detail-window">{{ dateText(shift.effective_start) }} ~ {{ dateText(shift.effective_end) }}</text>
            <text class="worker-shift-detail-source">来源：{{ displayText(shift.source_type, '-') }}</text>
            <text v-if="Number(shift.overtime_minutes) > 0" class="worker-shift-detail-source">
              已加班 {{ shift.overtime_minutes }} 分钟 · 原结束时间 {{ dateText(shift.base_effective_end) }}
            </text>
            <text v-if="shift.overtime_reason" class="worker-shift-detail-source">加班原因：{{ shift.overtime_reason }}</text>
            <view class="worker-shift-detail-footer">
              <text>{{ displayText(shift.remark, '暂无备注') }}</text>
              <view class="card-actions">
                <button class="mini-btn" :disabled="overtimeSubmitting" @tap="openOvertime([shift])">加班</button>
                <button v-if="Number(shift.overtime_minutes) > 0" class="mini-btn danger"
                  :disabled="overtimeSubmitting" @tap="confirmCancelOvertime([shift])">撤销加班</button>
                <button class="mini-btn" @click="editWorkerShift(shift)">编辑</button>
                <button class="mini-btn danger" @click="removeWorkerShift(shift)">删除</button>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="overtimePopup" type="center" background-color="#ffffff" :is-mask-click="false">
      <view class="shift-overtime-dialog">
        <text class="popup-title">延长班次</text>
        <text class="popup-subtitle">为 {{ overtimeTargetIds.length }} 条班次追加加班时长</text>
        <view class="shift-overtime-field">
          <text>追加时长（分钟）</text>
          <input v-model="overtimeMinutes" type="number" placeholder="5 至 720 分钟" />
        </view>
        <view class="shift-overtime-field">
          <text>加班原因</text>
          <input v-model="overtimeReason" maxlength="200" placeholder="选填" />
        </view>
        <view class="card-actions">
          <button class="mini-btn" :disabled="overtimeSubmitting" @tap="closeOvertime">取消</button>
          <button class="mini-btn primary" :disabled="overtimeSubmitting" @tap="submitOvertime">{{ overtimeSubmitting ? '处理中...' : '确认加班' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="processingTaskPopup" type="bottom" background-color="#ffffff">
      <view class="processing-task-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">加工任务</text>
            <text class="popup-subtitle">{{ processingTaskTitle }}</text>
          </view>
          <button class="popup-close" @click="closeProcessingTasks">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="processing-task-notice">
          <uni-icons type="info" size="17" color="#2563eb" />
          <text>加工任务按 APS 计划设备与人员班次绑定关系生成；跨班次任务从交接时间点开始计入下一班人员。</text>
        </view>
        <scroll-view scroll-y class="processing-task-list">
          <view v-if="processingTasksLoading" class="device-picker-empty">正在加载加工任务</view>
          <view v-else-if="!processingTasks.length" class="device-picker-empty">暂无加工任务</view>
          <view v-for="task in processingTasks" :key="task.task_row_key" class="processing-task-card">
            <view class="processing-task-title-row">
              <text>{{ displayText(task.project_no, '-') }}</text>
              <text>{{ displayText(task.resource_id, '-') }}</text>
            </view>
            <view class="processing-task-grid">
              <view><text>模具号</text><text>{{ displayText(task.mold_no, '-') }}</text></view>
              <view><text>零件</text><text>{{ displayText(task.part_display, '-') }}</text></view>
              <view class="wide"><text>工序</text><text>{{ displayText(task.operation_display, '-') }}</text></view>
            </view>
            <view class="processing-task-time"><text>APS计划时间</text><text>{{ dateText(task.planned_start) }} ~ {{ dateText(task.planned_end) }}</text></view>
            <view class="processing-task-time"><text>本班加工时间</text><text>{{ dateText(task.scheduled_start) }} ~ {{ dateText(task.scheduled_end) }}</text></view>
            <view class="processing-task-handover">
              <text>交接</text>
              <text>{{ task.is_handover ? `${dateText(task.handover_at)} 接班` : '本班开始' }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff">
      <view :class="['popup-panel', { 'worker-form': activeTab === 'workers', 'worker-shift-form': activeTab === 'workerShifts' }]">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">{{ activeTabLabel }}</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <scroll-view
          class="form-body"
          :scroll-y="activeTab === 'workerShifts'"
          :show-scrollbar="false"
        >
          <template v-if="activeTab === 'workers'">
            <view class="worker-input-grid">
              <view class="field-block"><text>人员编码 <text class="required-mark">*</text></text><input v-model="form.worker_code" class="text-input" placeholder="请输入人员编码" placeholder-style="color:#94a3b8;font-size:24rpx" /></view>
              <view class="field-block"><text>姓名 <text class="required-mark">*</text></text><input v-model="form.worker_name" class="text-input" placeholder="请输入姓名" placeholder-style="color:#94a3b8;font-size:24rpx" /></view>
              <view class="field-block"><text>班组</text><input v-model="form.team_name" class="text-input" placeholder="请输入班组" placeholder-style="color:#94a3b8;font-size:24rpx" /></view>
              <view class="field-block">
                <text>工序能力</text>
                <view class="multi-picker" @click="openWorkerMultiPicker('capability')">
                  <text v-if="!selectedWorkerCapabilities.length" class="muted">请选择工序能力</text>
                  <view v-else class="selected-tag-list">
                    <view v-for="option in selectedWorkerCapabilities" :key="option.value" class="selected-tag" @click.stop="removeWorkerMultiOption('capability', option.value)">
                      <text>{{ option.text }}</text>
                      <uni-icons type="closeempty" size="14" color="#64748b" />
                    </view>
                  </view>
                  <uni-icons type="right" size="18" color="#94a3b8" />
                </view>
              </view>
              <view class="field-block">
                <text>默认负责设备（可多选）</text>
                <view class="multi-picker" @click="openWorkerMultiPicker('resource')">
                  <text v-if="!selectedWorkerDefaultResources.length" class="muted">请选择默认负责设备</text>
                  <view v-else class="selected-tag-list">
                    <view v-for="option in selectedWorkerDefaultResources" :key="option.value" class="selected-tag" @click.stop="removeWorkerMultiOption('resource', option.value)">
                      <text>{{ option.text }}</text>
                      <uni-icons type="closeempty" size="14" color="#64748b" />
                    </view>
                  </view>
                  <uni-icons type="right" size="18" color="#94a3b8" />
                </view>
              </view>
            </view>
          </template>

          <template v-else-if="activeTab === 'shifts'">
            <view class="field-block"><text>班次编码</text><input v-model="form.shift_code" class="text-input" placeholder="如 DAY" /></view>
            <view class="field-block"><text>班次名称</text><input v-model="form.shift_name" class="text-input" placeholder="如 白班" /></view>
            <view class="two-grid">
              <view class="field-block"><text>开始</text><view class="native-time-picker" @click="openShiftTimePicker('start_time')">{{ form.start_time || '选择时间' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
              <view class="field-block"><text>结束</text><view class="native-time-picker" @click="openShiftTimePicker('end_time')">{{ form.end_time || '选择时间' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            </view>
            <view class="active-switch-row">
              <view class="active-switch-copy">
                <text class="active-switch-title">跨天班次</text>
              </view>
              <switch
                :checked="form.cross_day"
                color="#2563eb"
                style="transform:scale(.82)"
                @change="form.cross_day = $event.detail.value"
              />
            </view>
          </template>

          <template v-else-if="activeTab === 'workerShifts'">
            <view v-if="formMode !== 'edit' || form.range_edit" class="worker-shift-create-notice">
              <uni-icons type="info" size="17" color="#2563eb" />
              <text>{{ form.range_edit ? '系统将按新的日期范围逐日更新排班；范围外的原排班会被移除。' : '系统将按日期逐日生成排班；人员班组只用于带出默认班次，仍可手工改选其他班次模板。' }}</text>
            </view>
            <view class="field-block"><text>能力</text><view :class="['device-picker', { 'derived-time-picker': form.range_edit }]" @click="!form.range_edit && openOptionPicker('capability')"><text :class="{ muted: !form.capability_code }">{{ selectedCapabilityText || '不选择能力时显示全部人员' }}</text><uni-icons v-if="!form.range_edit" type="right" size="18" color="#94a3b8" /></view></view>
            <view class="field-block"><text>人员</text><view :class="['device-picker', { 'derived-time-picker': form.range_edit }]" @click="!form.range_edit && openOptionPicker('worker')"><text :class="{ muted: !form.worker_code }">{{ selectedWorkerText || '请选择' }}</text><uni-icons v-if="!form.range_edit" type="right" size="18" color="#94a3b8" /></view></view>
            <view v-if="!form.range_edit" class="field-block">
              <text>对应设备</text>
              <text class="field-help">设备按所选人员能力过滤；跨白班、晚班的工序需要分别为两个班次人员绑定同一设备。</text>
              <view :class="['multi-picker', { muted: !form.worker_code }]" @click="form.worker_code && openWorkerMultiPicker('assignment')">
                <text v-if="!selectedAssignmentResources.length" class="muted">{{ form.worker_code ? '选择该班次人员负责的设备' : '请先选择人员' }}</text>
                <view v-else class="selected-tag-list">
                  <view v-for="option in selectedAssignmentResources" :key="option.value" class="selected-tag" @click.stop="removeWorkerMultiOption('assignment', option.value)">
                    <text>{{ option.text }}</text>
                    <uni-icons type="closeempty" size="14" color="#64748b" />
                  </view>
                </view>
                <uni-icons type="right" size="18" color="#94a3b8" />
              </view>
            </view>
            <template v-if="formMode === 'edit' && !form.range_edit">
              <view class="field-block"><text>班次日期</text><view class="native-time-picker" @click="openScheduleDateTimePicker('shift_date', 'date')">{{ form.shift_date || '选择日期' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            </template>
            <template v-else-if="formMode !== 'edit'">
              <view class="field-block"><text>开始日期</text><view class="native-time-picker" @click="openScheduleDateTimePicker('start_date', 'date')">{{ form.start_date || '选择日期' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
              <view class="field-block"><text>结束日期</text><view class="native-time-picker" @click="openScheduleDateTimePicker('end_date', 'date')">{{ form.end_date || '选择日期' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            </template>
            <template v-else>
              <view class="field-block"><text>排班开始日期</text><view class="native-time-picker" @click="openScheduleDateTimePicker('start_date', 'date')">{{ form.start_date || '选择日期' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
              <view class="field-block"><text>排班结束日期</text><view class="native-time-picker" @click="openScheduleDateTimePicker('end_date', 'date')">{{ form.end_date || '选择日期' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            </template>
            <view class="field-block"><text>班次模板</text><view class="device-picker" @click="openOptionPicker('shift')"><text :class="{ muted: !form.shift_template_id }">{{ selectedShiftText || '请选择' }}</text><uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            <template v-if="!form.range_edit">
              <view class="field-block"><text>{{ formMode === 'edit' ? '有效开始' : '区间首日有效开始' }}</text><view :class="['native-time-picker', { 'derived-time-picker': formMode !== 'edit' }]" @click="formMode === 'edit' && openScheduleDateTimePicker('effective_start', 'datetime')">{{ form.effective_start || '选择时间' }}<uni-icons v-if="formMode === 'edit'" type="right" size="18" color="#94a3b8" /></view></view>
              <view class="field-block"><text>{{ formMode === 'edit' ? '有效结束' : '区间末日有效结束' }}</text><view :class="['native-time-picker', { 'derived-time-picker': formMode !== 'edit' }]" @click="formMode === 'edit' && openScheduleDateTimePicker('effective_end', 'datetime')">{{ form.effective_end || '选择时间' }}<uni-icons v-if="formMode === 'edit'" type="right" size="18" color="#94a3b8" /></view></view>
            </template>
            <view class="field-block"><text>来源</text><view class="device-picker" @click="openOptionPicker('source')"><text>{{ selectedSourceText || '模板班次' }}</text><uni-icons type="right" size="18" color="#94a3b8" /></view></view>
          </template>

          <template v-else>
            <view v-if="formMode !== 'edit'" class="field-block"><text>人员</text><view class="device-picker" @click="openOptionPicker('worker')"><text :class="{ muted: !form.worker_code }">{{ selectedWorkerText || '请选择' }}</text><uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            <view class="field-block">
              <text>设备（可多选）</text>
              <view class="multi-picker" @click="openWorkerMultiPicker('assignment')">
                <text v-if="!selectedAssignmentResources.length" class="muted">请选择一个或多个兼容机台</text>
                <view v-else class="selected-tag-list">
                  <view v-for="option in selectedAssignmentResources" :key="option.value" class="selected-tag" @click.stop="removeWorkerMultiOption('assignment', option.value)">
                    <text>{{ option.text }}</text>
                    <uni-icons type="closeempty" size="14" color="#64748b" />
                  </view>
                </view>
                <uni-icons type="right" size="18" color="#94a3b8" />
              </view>
            </view>
            <view v-if="formMode !== 'edit'" class="field-block"><text>关联排班</text><view class="device-picker" @click="openOptionPicker('workerShift')"><text :class="{ muted: !form.worker_shift_id }">{{ selectedWorkerShiftText || '不关联排班' }}</text><uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            <view v-if="formMode !== 'edit'" class="field-block"><text>开始时间</text><view class="native-time-picker" @click="openScheduleDateTimePicker('effective_start', 'datetime')">{{ form.effective_start || '选择时间' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            <view v-if="formMode !== 'edit'" class="field-block"><text>结束时间</text><view class="native-time-picker" @click="openScheduleDateTimePicker('effective_end', 'datetime')">{{ form.effective_end || '选择时间' }}<uni-icons type="right" size="18" color="#94a3b8" /></view></view>
            <view v-if="formMode !== 'edit'" class="field-block"><text>优先级</text><input v-model.number="form.priority" class="text-input" type="number" placeholder="0" /></view>
          </template>

          <view v-if="activeTab !== 'assignments' || formMode !== 'edit'" class="field-block">
            <text>备注</text>
            <textarea
              v-if="activeTab === 'workerShifts' && formMode === 'edit'"
              v-model="form.remark"
              class="text-input remark-input"
              placeholder="可选"
              :placeholder-style="activeTab === 'workers' ? 'color:#94a3b8;font-size:24rpx' : ''"
            />
            <input
              v-else
              v-model="form.remark"
              class="text-input"
              placeholder="可选"
              :placeholder-style="activeTab === 'workers' ? 'color:#94a3b8;font-size:24rpx' : ''"
            />
          </view>
          <view v-if="activeTab === 'workers'" class="active-switch-row">
            <view class="active-switch-copy">
              <text class="active-switch-title">启用</text>
            </view>
            <switch
              :checked="form.is_active"
              color="#2563eb"
              style="transform:scale(.82)"
              @change="form.is_active = $event.detail.value"
            />
          </view>
          <button class="submit-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="optionPopup" type="bottom" background-color="#ffffff">
      <view class="device-picker-panel">
        <view class="device-picker-head">
          <text class="device-picker-title">{{ optionPickerTitle }}</text>
          <button class="popup-close" @click="optionPopup?.close?.()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="device-picker-list">
          <view v-if="!activeOptionList.length" class="device-picker-empty">暂无可选数据</view>
          <view
            v-for="option in activeOptionList"
            :key="String(option.value)"
            :class="['device-option', { active: isOptionSelected(option) }]"
            @click="selectOption(option)"
          >
            <text>{{ option.text }}</text>
            <uni-icons v-if="isOptionSelected(option)" type="checkmarkempty" size="20" color="#2563eb" />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="workerMultiPickerPopup" type="bottom" background-color="#ffffff">
      <view class="device-picker-panel">
        <view class="device-picker-head">
          <text class="device-picker-title">{{ workerMultiPickerTitle }}</text>
          <button class="popup-close" @click="workerMultiPickerPopup?.close?.()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="device-picker-list">
          <view v-if="!activeWorkerMultiOptions.length" class="device-picker-empty">暂无可选数据</view>
          <view
            v-for="option in activeWorkerMultiOptions"
            :key="String(option.value)"
            :class="['device-option', { active: isWorkerMultiOptionSelected(option) }]"
            @click="toggleWorkerMultiOption(option)"
          >
            <text>{{ option.text }}</text>
            <uni-icons v-if="isWorkerMultiOptionSelected(option)" type="checkbox-filled" size="20" color="#2563eb" />
            <uni-icons v-else type="circle" size="20" color="#cbd5e1" />
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="shiftTimePopup" type="bottom" background-color="#ffffff">
      <view class="time-picker-panel">
        <view class="time-picker-head">
          <button class="time-picker-action cancel" @click="closeShiftTimePicker">取消</button>
          <button class="time-picker-action done" @click="confirmShiftTimePicker">完成</button>
        </view>
        <picker-view
          class="time-picker-view"
          :value="shiftTimePickerValue"
          indicator-style="height: 72rpx;"
          @change="changeShiftTimePicker"
        >
          <picker-view-column>
            <view v-for="item in hourOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="item in minuteOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="item in secondOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
        </picker-view>
      </view>
    </uni-popup>

    <uni-popup ref="scheduleDateTimePopup" type="bottom" background-color="#ffffff">
      <view class="time-picker-panel">
        <view class="time-picker-head">
          <button class="time-picker-action cancel" @click="closeScheduleDateTimePicker">取消</button>
          <button class="time-picker-action done" @click="confirmScheduleDateTimePicker">完成</button>
        </view>
        <picker-view
          class="time-picker-view"
          :value="schedulePickerValue"
          indicator-style="height: 72rpx;"
          @change="changeScheduleDateTimePicker"
        >
          <picker-view-column>
            <view v-for="item in yearOptions" :key="item" class="time-picker-item">{{ item }}年</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="item in monthOptions" :key="item" class="time-picker-item">{{ item }}月</view>
          </picker-view-column>
          <picker-view-column>
            <view v-for="item in scheduleDayOptions" :key="item" class="time-picker-item">{{ item }}日</view>
          </picker-view-column>
          <picker-view-column v-if="schedulePickerMode === 'datetime'">
            <view v-for="item in hourOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
          <picker-view-column v-if="schedulePickerMode === 'datetime'">
            <view v-for="item in minuteOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
          <picker-view-column v-if="schedulePickerMode === 'datetime'">
            <view v-for="item in secondOptions" :key="item" class="time-picker-item">{{ item }}</view>
          </picker-view-column>
        </picker-view>
      </view>
    </uni-popup>

    <uni-popup ref="devicePopup" type="bottom" background-color="#ffffff">
      <view class="device-picker-panel">
        <view class="device-picker-head">
          <text class="device-picker-title">选择设备</text>
          <button class="popup-close" @click="devicePopup?.close?.()">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="device-picker-list">
          <view v-if="!resourceOptions.length" class="device-picker-empty">暂无可用设备</view>
          <view
            v-for="option in resourceOptions"
            :key="option.value"
            :class="['device-option', { active: form.resource_id === option.value }]"
            @click="selectDevice(option.value)"
          >
            <text>{{ option.text }}</text>
            <uni-icons v-if="form.resource_id === option.value" type="checkmarkempty" size="20" color="#2563eb" />
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { deviceWorkReportApi } from '../../api/scheduling/deviceWorkReport'
import { workerConfigApi } from '../../api/scheduling/workerConfig'
import { authGuard } from '../../router/guard'
// #ifdef APP-PLUS
import * as XLSXModule from 'xlsx-js-style'
// #endif

const paging = ref(null)
const formPopup = ref(null)
const workerShiftDetailPopup = ref(null)
const overtimePopup = ref(null)
const selectedOvertimeIds = ref([])
const overtimeTargetIds = ref([])
const overtimeMinutes = ref('30')
const overtimeReason = ref('')
const overtimeSubmitting = ref(false)
const processingTaskPopup = ref(null)
const devicePopup = ref(null)
const optionPopup = ref(null)
const workerMultiPickerPopup = ref(null)
const shiftTimePopup = ref(null)
const scheduleDateTimePopup = ref(null)

const tabs = [
  { key: 'workers', label: '人员名单', shortLabel: '人员', action: '新增人员', hint: '维护人员主数据，不依赖系统登录用户。' },
  { key: 'shifts', label: '班次模板', shortLabel: '班次', action: '新增班次', hint: '维护标准班次时段，供排班和责任分配复用。' },
  { key: 'workerShifts', label: '人员排班', shortLabel: '排班', action: '新增排班', hint: '按日期维护人员有效班次窗口。' },
  { key: 'assignments', label: '设备分配', shortLabel: '分配', action: '新增分配', hint: '按时间窗维护人员负责设备，供报工、预排产和正式排产统一分析。' },
]

const idFields = {
  workers: 'worker_id',
  shifts: 'shift_template_id',
  workerShifts: 'worker_shift_id',
  assignments: 'assignment_id',
}

const activeTab = ref('workers')
const initialized = ref(false)
const visibleRows = ref([])
const loading = ref(false)
const loaded = ref(false)
const saving = ref(false)
const importing = ref(false)
const importProgress = ref(0)
const importProgressText = ref('准备读取人员名单')
const batchDeletingWorkers = ref(false)
const batchDeletingWorkerShifts = ref(false)
const selectedWorkerKeys = ref([])
const resourceRows = ref([])
const formMode = ref('create')
const form = ref(createEmptyForm())
const optionPickerType = ref('worker')
const workerMultiPickerType = ref('capability')
const workerScheduleDate = ref(todayText())
const workerShiftDetailWorkerCode = ref('')
const processingTaskWorkerCode = ref('')
const processingTaskWorkerName = ref('')
const processingTasks = ref([])
const processingTasksLoading = ref(false)
const activeShiftTimeField = ref('')
const shiftTimePickerValue = ref([8, 0, 0])
const activeScheduleDateTimeField = ref('')
const schedulePickerMode = ref('datetime')
const schedulePickerValue = ref([3, 0, 0, 8, 0, 0])
const lists = ref({
  workers: [],
  shifts: [],
  workerShifts: [],
  assignments: [],
})

const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 7 }, (_, index) => currentYear - 3 + index)
const monthOptions = Array.from({ length: 12 }, (_, index) => padTimeUnit(index + 1))
const hourOptions = Array.from({ length: 24 }, (_, index) => padTimeUnit(index))
const minuteOptions = Array.from({ length: 60 }, (_, index) => padTimeUnit(index))
const secondOptions = Array.from({ length: 60 }, (_, index) => padTimeUnit(index))
const scheduleDayOptions = computed(() => {
  const [yearIndex, monthIndex] = schedulePickerValue.value
  const year = yearOptions[yearIndex] || currentYear
  const month = (Number(monthIndex) || 0) + 1
  return Array.from({ length: daysInMonth(year, month) }, (_, index) => padTimeUnit(index + 1))
})
const WORKER_IMPORT_FINGERPRINT_KEY = 'scheduling.worker-import-fingerprint.v2'
const WORKER_CAPABILITY_CODES = new Set(['CNC', 'CNC_ROUGH', 'CNC_DRILL', 'CNC_FINISH', 'LC', 'WE', 'WZ', 'WC', 'CK', 'M', 'EDM', 'DK'])
const WORKER_CAPABILITY_LABELS = Object.freeze({
  CNC: 'CNC',
  CNC_ROUGH: 'CNC开粗',
  CNC_DRILL: 'CNC钻孔',
  CNC_FINISH: 'CNC精铣',
  LC: '立车',
  WE: '线割慢丝',
  WZ: '线割中丝',
  WC: '线割快丝',
  CK: '车床',
  M: '磨床',
  EDM: '电火花',
  DK: '雕刻',
})
const WORKER_CAPABILITY_GROUPS = Object.freeze({
  CNC: ['CNC'],
  线割: ['WE', 'WZ', 'WC'],
  磨床: ['M'],
})

const counts = computed(() => ({
  workers: lists.value.workers.length,
  shifts: lists.value.shifts.length,
  workerShifts: lists.value.workerShifts.length,
  assignments: lists.value.assignments.length,
}))
const workerShiftSummaryRows = computed(() => {
  const groups = new Map()
  const allShiftsByWorker = new Map()
  for (const shift of lists.value.workerShifts) {
    const workerCode = String(shift.worker_code || '').trim()
    if (!workerCode) continue
    if (!allShiftsByWorker.has(workerCode)) allShiftsByWorker.set(workerCode, [])
    allShiftsByWorker.get(workerCode).push(shift)
    if (String(shift.shift_date || '').slice(0, 10) !== workerScheduleDate.value) continue
    if (!groups.has(workerCode)) {
      groups.set(workerCode, {
        worker_code: workerCode,
        worker_name: String(shift.worker_name || '').trim(),
        shifts: [],
      })
    }
    groups.get(workerCode).shifts.push(shift)
  }
  return [...groups.values()].map((group) => {
    const allShifts = allShiftsByWorker.get(group.worker_code) || group.shifts
    const dates = allShifts.map((shift) => String(shift.shift_date || '').slice(0, 10)).filter(Boolean).sort()
    const templates = [...new Set(allShifts.map((shift) => formatShiftTemplateLabel(shift.shift_template_id)).filter(Boolean))]
    const sourceTypes = [...new Set(allShifts.map((shift) => String(shift.source_type || '').trim()).filter(Boolean))]
    const remarks = [...new Set(allShifts.map((shift) => String(shift.remark || '').trim()).filter(Boolean))]
    return {
      worker_code: group.worker_code,
      worker_name: group.worker_name,
      shift_date_range: dates.length > 1 ? `${dates[0]} ~ ${dates[dates.length - 1]}` : (dates[0] || '-'),
      shift_template_summary: templates.join('、') || '-',
      shift_count: allShifts.length,
      source_type_summary: sourceTypes.join('、') || '-',
      remark_summary: remarks.join('；'),
      range_edit: true,
      worker_shift_ids: allShifts.map((shift) => shift.worker_shift_id).filter((id) => id != null),
      range_start: dates[0] || workerScheduleDate.value,
      range_end: dates[dates.length - 1] || workerScheduleDate.value,
      shift_template_id: allShifts[0]?.shift_template_id || '',
    }
  }).sort((left, right) => left.worker_code.localeCompare(right.worker_code, undefined, { numeric: true }))
})
const assignmentSummaryRows = computed(() => {
  const groups = new Map()
  const ensureGroup = (workerCode, seed = {}) => {
    const key = String(workerCode || '').trim()
    if (!key) return null
    if (!groups.has(key)) {
      groups.set(key, {
        ...seed,
        worker_code: key,
        worker_name: String(seed.worker_name || '').trim(),
        assignment_key: `worker-${key}`,
        assignment_ids: [],
        assignment_groups: [],
        resource_ids: [],
        remarks: [],
      })
    }
    return groups.get(key)
  }
  for (const assignment of lists.value.assignments) {
    const group = ensureGroup(assignment.worker_code, assignment)
    if (!group) continue
    if (!group.worker_name && assignment.worker_name) group.worker_name = String(assignment.worker_name).trim()
    if (assignment.assignment_id != null) group.assignment_ids.push(assignment.assignment_id)
    const resourceId = String(assignment.resource_id || '').trim()
    if (resourceId && !group.resource_ids.includes(resourceId)) group.resource_ids.push(resourceId)
    const remark = String(assignment.remark || '').trim()
    if (remark && !group.remarks.includes(remark)) group.remarks.push(remark)
    const sourceKey = `${assignment.worker_shift_id || 'window'}|${assignment.effective_start || ''}|${assignment.effective_end || ''}`
    if (!group.assignment_groups.some((source) => source.source_key === sourceKey)) {
      group.assignment_groups.push({ ...assignment, source_key: sourceKey })
    }
  }
  for (const shift of lists.value.workerShifts) {
    const group = ensureGroup(shift.worker_code, shift)
    if (!group) continue
    if (!group.worker_name && shift.worker_name) group.worker_name = String(shift.worker_name).trim()
    const sourceKey = `${shift.worker_shift_id || 'window'}|${shift.effective_start || ''}|${shift.effective_end || ''}`
    if (shift.worker_shift_id && !group.assignment_groups.some((source) => source.source_key === sourceKey)) {
      group.assignment_groups.push({
        ...shift,
        source_key: sourceKey,
        assignment_id: undefined,
        resource_id: undefined,
        priority: 0,
        is_active: true,
        remark: '',
      })
    }
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      resource_ids: [...group.resource_ids].sort((left, right) => left.localeCompare(right, undefined, { numeric: true })),
      remark_summary: group.remarks.join('；'),
    }))
    .sort((left, right) => left.worker_code.localeCompare(right.worker_code, undefined, { numeric: true }))
})
const workerShiftDetailRows = computed(() => lists.value.workerShifts
  .filter((shift) => String(shift.worker_code || '').trim() === workerShiftDetailWorkerCode.value)
  .sort((left, right) => (
    String(left.shift_date || '').localeCompare(String(right.shift_date || ''))
    || Number(left.worker_shift_id || 0) - Number(right.worker_shift_id || 0)
  )))
const selectedOvertimeShifts = computed(() => workerShiftDetailRows.value.filter(
  shift => selectedOvertimeIds.value.includes(String(shift.worker_shift_id))
))
const workerShiftDetailTitle = computed(() => {
  const row = workerShiftDetailRows.value[0]
  return row ? `${row.worker_code} / ${row.worker_name || '-'}` : '暂无人员信息'
})
const processingTaskTitle = computed(() => `${processingTaskWorkerCode.value || '-'} / ${processingTaskWorkerName.value || '-'} / ${workerScheduleDate.value}`)
const activeRows = computed(() => activeTab.value === 'workerShifts'
  ? workerShiftSummaryRows.value
  : activeTab.value === 'assignments'
    ? assignmentSummaryRows.value
    : (lists.value[activeTab.value] || []))
const activeTabMeta = computed(() => tabs.find((tab) => tab.key === activeTab.value) || tabs[0])
const activeTabLabel = computed(() => activeTabMeta.value.label || '')
const activeTabHint = computed(() => activeTabMeta.value.hint || '')
const primaryActionText = computed(() => activeTabMeta.value.action || '新增')
const formTitle = computed(() => activeTab.value === 'workers'
  ? `${formMode.value === 'edit' ? '编辑' : '新增'}人员`
  : `${formMode.value === 'edit' ? '编辑' : '新增'}${activeTabLabel.value}`)
const workerIds = computed(() => lists.value.workers.map((row) => row.worker_id).filter((id) => id != null))
const selectedWorkerCount = computed(() => selectedWorkerKeys.value.length)
const allWorkersSelected = computed(() => workerIds.value.length > 0 && workerIds.value.every((id) => selectedWorkerKeys.value.includes(id)))
const workerOptions = computed(() => lists.value.workers.map((row) => ({
  text: `${row.worker_code} ${row.worker_name || ''}`.trim(),
  value: row.worker_code,
})).filter((option) => {
  if (activeTab.value !== 'workerShifts' || !form.value.capability_code) return true
  const worker = lists.value.workers.find((row) => valuesEqual(row.worker_code, option.value))
  return normalizeWorkerCapabilityCodes(worker?.capability_codes).includes(form.value.capability_code)
}))
const shiftOptions = computed(() => lists.value.shifts.map((row) => ({
  text: `${row.shift_code} ${row.shift_name || ''}`.trim(),
  value: row.shift_template_id,
})))
const sourceOptions = [
  { text: '模板班次', value: 'template' },
  { text: '手工覆盖', value: 'override' },
]
const workerShiftOptions = computed(() => [
  { text: '不关联排班', value: '' },
  ...lists.value.workerShifts
    .filter((row) => !form.value.worker_code || valuesEqual(row.worker_code, form.value.worker_code))
    .map((row) => ({
      text: `${row.worker_name || row.worker_code} ${row.shift_date}`,
      value: row.worker_shift_id,
    })),
])
const resourceOptions = computed(() => resourceRows.value.map((row) => ({
  text: `${row.resource_id || ''}${row.resource_name ? ` / ${row.resource_name}` : ''}`.trim(),
  value: row.resource_id,
})).filter((item) => item.value))
const workerCapabilityOptions = computed(() => Object.entries(WORKER_CAPABILITY_LABELS).map(([value, text]) => ({ value, text })))
const workerDefaultResourceOptions = computed(() => buildWorkerDefaultResourceOptions())
const selectedWorkerCapabilities = computed(() => selectedMultiOptions(
  workerCapabilityOptions.value,
  form.value.capability_codes,
))
const selectedWorkerDefaultResources = computed(() => selectedMultiOptions(
  workerDefaultResourceOptions.value,
  form.value.default_resource_ids,
))
const assignmentResourceOptions = computed(() => {
  const worker = lists.value.workers.find((row) => valuesEqual(row.worker_code, form.value.worker_code))
  const selectedIds = normalizeTextList(form.value.resource_ids)
  const options = resourceRows.value
    .filter((resource) => !isWorkerResourceBlocked(resource) && isWorkerResourceCompatible(resource, worker?.capability_codes || []))
    .map((resource) => ({ value: resourceOptionText(resource), text: formatWorkerResourceLabel(resource) }))
    .filter((option) => option.value)
  for (const resourceId of selectedIds) {
    if (!options.some((option) => valuesEqual(option.value, resourceId))) options.push({ value: resourceId, text: resourceId })
  }
  return options
})
const selectedAssignmentResources = computed(() => selectedMultiOptions(
  assignmentResourceOptions.value,
  form.value.resource_ids,
))
const optionPickerTitle = computed(() => ({
  capability: '选择能力',
  worker: '选择人员',
  shift: '选择班次模板',
  workerShift: '选择关联排班',
  source: '选择来源',
}[optionPickerType.value] || '请选择'))
const activeOptionList = computed(() => ({
  capability: [{ text: '全部人员', value: '' }, ...workerCapabilityOptions.value],
  worker: workerOptions.value,
  shift: shiftOptions.value,
  workerShift: workerShiftOptions.value,
  source: sourceOptions,
}[optionPickerType.value] || []))
const workerMultiPickerTitle = computed(() => workerMultiPickerType.value === 'capability'
  ? '选择工序能力'
  : workerMultiPickerType.value === 'assignment' ? '选择设备（可多选）' : '选择默认负责设备')
const activeWorkerMultiOptions = computed(() => workerMultiPickerType.value === 'capability'
  ? workerCapabilityOptions.value
  : workerMultiPickerType.value === 'assignment' ? assignmentResourceOptions.value : workerDefaultResourceOptions.value)
const selectedWorkerText = computed(() => optionText(workerOptions.value, form.value.worker_code))
const selectedCapabilityText = computed(() => optionText(workerCapabilityOptions.value, form.value.capability_code))
const selectedShiftText = computed(() => optionText(shiftOptions.value, form.value.shift_template_id))
const selectedWorkerShiftText = computed(() => optionText(workerShiftOptions.value, form.value.worker_shift_id))
const selectedSourceText = computed(() => optionText(sourceOptions, form.value.source_type))

function createEmptyForm() {
  return {
    worker_id: '',
    worker_code: '',
    worker_name: '',
    team_name: '',
    capability_codes: [],
    capability_code: '',
    capability_text: '',
    default_resource_ids: [],
    shift_template_id: '',
    shift_code: '',
    shift_name: '',
    start_time: '08:00:00',
    end_time: '20:00:00',
    cross_day: false,
    worker_shift_id: '',
    range_edit: false,
    worker_shift_ids: [],
    shift_date: todayText(),
    start_date: todayText(),
    end_date: todayText(),
    effective_start: `${todayText()} 08:00:00`,
    effective_end: `${todayText()} 20:00:00`,
    source_type: 'template',
    assignment_id: '',
    resource_id: '',
    resource_ids: [],
    priority: 0,
    is_active: true,
    remark: '',
  }
}

function todayText() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function valuesEqual(left, right) {
  return String(left ?? '') === String(right ?? '')
}

function optionText(options, value) {
  return options.find((option) => valuesEqual(option.value, value))?.text || ''
}

function selectedMultiOptions(options, values) {
  return normalizeTextList(values).map((value) => (
    options.find((option) => valuesEqual(option.value, value)) || { value, text: value }
  ))
}

function padTimeUnit(value) {
  const number = Number(value)
  return String(Number.isFinite(number) ? number : 0).padStart(2, '0')
}

function normalizeClockText(value, fallback = '00:00:00') {
  const source = String(value || fallback).trim()
  const match = source.match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/)
  if (!match) return fallback
  const hour = Math.min(Math.max(Number(match[1]), 0), 23)
  const minute = Math.min(Math.max(Number(match[2]), 0), 59)
  const second = Math.min(Math.max(Number(match[3] || 0), 0), 59)
  return `${padTimeUnit(hour)}:${padTimeUnit(minute)}:${padTimeUnit(second)}`
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate()
}

function clampNumber(value, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return min
  return Math.min(Math.max(number, min), max)
}

function normalizeDateText(value, fallback = todayText()) {
  const source = String(value || fallback).trim()
  const match = source.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (!match) return fallback
  const year = clampNumber(match[1], yearOptions[0], yearOptions[yearOptions.length - 1])
  const month = clampNumber(match[2], 1, 12)
  const day = clampNumber(match[3], 1, daysInMonth(year, month))
  return `${year}-${padTimeUnit(month)}-${padTimeUnit(day)}`
}

function normalizeDateTimeText(value, fallback = `${todayText()} 08:00:00`) {
  const source = String(value || fallback).trim().replace('T', ' ')
  const date = normalizeDateText(source, fallback.slice(0, 10))
  const time = normalizeClockText(source, fallback.slice(11, 19))
  return `${date} ${time}`
}

function timeTextToPickerValue(value) {
  const [hour, minute, second] = normalizeClockText(value).split(':').map((item) => Number(item))
  return [hour, minute, second]
}

function dateTimeTextToPickerValue(value, mode = 'datetime') {
  const normalized = mode === 'date' ? normalizeDateText(value) : normalizeDateTimeText(value)
  const [datePart, timePart = '00:00:00'] = normalized.split(' ')
  const [year, month, day] = datePart.split('-').map((item) => Number(item))
  const [hour, minute, second] = normalizeClockText(timePart).split(':').map((item) => Number(item))
  const yearIndex = Math.max(yearOptions.indexOf(year), 0)
  return [yearIndex, month - 1, day - 1, hour, minute, second]
}

function openShiftTimePicker(field) {
  activeShiftTimeField.value = field
  shiftTimePickerValue.value = timeTextToPickerValue(form.value[field])
  shiftTimePopup.value?.open()
}

function changeShiftTimePicker(event) {
  const value = event?.detail?.value || [0, 0, 0]
  shiftTimePickerValue.value = [
    Number(value[0]) || 0,
    Number(value[1]) || 0,
    Number(value[2]) || 0,
  ]
}

function closeShiftTimePicker() {
  shiftTimePopup.value?.close()
}

function confirmShiftTimePicker() {
  if (activeShiftTimeField.value) {
    const [hour, minute, second] = shiftTimePickerValue.value
    form.value[activeShiftTimeField.value] = `${hourOptions[hour]}:${minuteOptions[minute]}:${secondOptions[second]}`
  }
  closeShiftTimePicker()
}

function openScheduleDateTimePicker(field, mode = 'datetime') {
  activeScheduleDateTimeField.value = field
  schedulePickerMode.value = mode
  schedulePickerValue.value = dateTimeTextToPickerValue(form.value[field], mode)
  scheduleDateTimePopup.value?.open()
}

function changeScheduleDateTimePicker(event) {
  const value = event?.detail?.value || [0, 0, 0, 0, 0, 0]
  const next = [
    Number(value[0]) || 0,
    Number(value[1]) || 0,
    Number(value[2]) || 0,
    Number(value[3]) || 0,
    Number(value[4]) || 0,
    Number(value[5]) || 0,
  ]
  const year = yearOptions[next[0]] || currentYear
  const month = next[1] + 1
  next[2] = clampNumber(next[2], 0, daysInMonth(year, month) - 1)
  schedulePickerValue.value = next
}

function closeScheduleDateTimePicker() {
  scheduleDateTimePopup.value?.close()
}

function confirmScheduleDateTimePicker() {
  if (activeScheduleDateTimeField.value) {
    const [yearIndex, monthIndex, dayIndex, hour, minute, second] = schedulePickerValue.value
    const date = `${yearOptions[yearIndex]}-${monthOptions[monthIndex]}-${scheduleDayOptions.value[dayIndex]}`
    form.value[activeScheduleDateTimeField.value] = schedulePickerMode.value === 'date'
      ? date
      : `${date} ${hourOptions[hour]}:${minuteOptions[minute]}:${secondOptions[second]}`
    if (activeTab.value === 'workerShifts' && ['shift_date', 'start_date', 'end_date'].includes(activeScheduleDateTimeField.value)) {
      if (activeScheduleDateTimeField.value === 'start_date' && form.value.end_date < date) {
        form.value.end_date = date
      }
      syncWorkerShiftEffectiveWindow()
    }
  }
  closeScheduleDateTimePicker()
}

function syncWorkerShiftEffectiveWindow() {
  if (activeTab.value !== 'workerShifts') return
  const template = lists.value.shifts.find((item) => valuesEqual(item.shift_template_id, form.value.shift_template_id))
  if (!template) return
  const startDate = normalizeDateText(formMode.value === 'edit' ? form.value.shift_date : form.value.start_date)
  const endDate = normalizeDateText(formMode.value === 'edit' ? form.value.shift_date : form.value.end_date)
  const startTime = normalizeClockText(template.start_time, '08:00:00')
  const endTime = normalizeClockText(template.end_time, '20:00:00')
  form.value.effective_start = `${startDate} ${startTime}`
  const startsNextDay = isCrossDay(template.cross_day) || endTime <= startTime
  form.value.effective_end = `${startsNextDay ? nextDateText(endDate) : endDate} ${endTime}`
}

function nextDateText(value) {
  const date = new Date(`${normalizeDateText(value)}T00:00:00`)
  date.setDate(date.getDate() + 1)
  return todayTextFromDate(date)
}

function todayTextFromDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function isWorkerActive(item) {
  const value = item?.is_active
  if (value === false || value === 0) return false
  const normalized = String(value ?? '').trim().toLowerCase()
  return !['0', 'false', 'no', '否', '停用', 'inactive'].includes(normalized)
}

function normalizeTextList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item || '').trim()).filter(Boolean)
  const text = String(value || '').trim()
  if (!text) return []
  if (text.startsWith('[') && text.endsWith(']')) {
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return normalizeTextList(parsed)
    } catch (_) {
      // Accept legacy comma-separated values when the source is not valid JSON.
    }
  }
  return text.split(/[,，、\s]+/).map((item) => item.trim()).filter(Boolean)
}

function normalizeWorkerShiftIds(value) {
  const values = Array.isArray(value) ? value : [value]
  return [...new Set(values
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0))]
}

function isCrossDay(value) {
  if (value === true || value === 1) return true
  return ['1', 'true', 'yes', '是', '跨天'].includes(String(value ?? '').trim().toLowerCase())
}

function normalizeImportText(value) {
  return String(value ?? '').replace(/\u00a0/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function pushCapabilityCodes(target, values) {
  for (const value of values || []) {
    const code = String(value || '').trim().toUpperCase()
    if (WORKER_CAPABILITY_CODES.has(code) && !target.includes(code)) target.push(code)
  }
}

function capabilityCodesFromText(value) {
  const text = String(value || '').trim()
  if (!text) return []
  const codes = []
  const direct = text.toUpperCase()
  if (WORKER_CAPABILITY_CODES.has(direct)) pushCapabilityCodes(codes, [direct])
  if (/开粗|CNC[_ -]?ROUGH/i.test(text)) pushCapabilityCodes(codes, ['CNC_ROUGH'])
  if (/钻孔|钻床|CNC[_ -]?DRILL/i.test(text)) pushCapabilityCodes(codes, ['CNC_DRILL'])
  if (/精铣|CNC[_ -]?FINISH/i.test(text)) pushCapabilityCodes(codes, ['CNC_FINISH'])
  if (!codes.some((code) => ['CNC_ROUGH', 'CNC_DRILL', 'CNC_FINISH'].includes(code)) && /CNC|数控|加工中心|龙门铣|高速龙门铣/i.test(text)) pushCapabilityCodes(codes, ['CNC'])
  if (/立车|\bLC\b/i.test(text)) pushCapabilityCodes(codes, ['LC'])
  if (/慢丝|\bWE\b/i.test(text)) pushCapabilityCodes(codes, ['WE'])
  if (/中丝|\bWZ\b/i.test(text)) pushCapabilityCodes(codes, ['WZ'])
  if (/快丝|\bWC\b/i.test(text)) pushCapabilityCodes(codes, ['WC'])
  if (/车床|\bCK\b/i.test(text)) pushCapabilityCodes(codes, ['CK'])
  if (/磨床|研磨|\bM\d*/i.test(text)) pushCapabilityCodes(codes, ['M'])
  if (/电火花|\bEDM\b/i.test(text)) pushCapabilityCodes(codes, ['EDM'])
  if (/雕刻|\bDK\b/i.test(text)) pushCapabilityCodes(codes, ['DK'])
  if (/线割/.test(text) && !/慢丝|中丝|快丝/.test(text)) pushCapabilityCodes(codes, WORKER_CAPABILITY_GROUPS.线割)
  return codes
}

function inferWorkerCapabilityCodesFromExcelCell(value, groupLabel = '') {
  const codes = capabilityCodesFromText(value)
  const group = String(groupLabel || '').trim()
  if (!codes.length && WORKER_CAPABILITY_GROUPS[group]) pushCapabilityCodes(codes, WORKER_CAPABILITY_GROUPS[group])
  return codes
}

function extractResourceHintNumbersFromExcelCell(value) {
  const text = String(value || '').trim()
  if (!text) return []
  const numbers = []
  const pushNumber = (valueToAdd) => {
    const numeric = String(Number.parseInt(valueToAdd, 10))
    if (numeric !== 'NaN' && numeric && !numbers.includes(numeric)) numbers.push(numeric)
  }
  for (const rangeMatch of text.matchAll(/\d+\s*#?(?:\s*[-–—~至到]\s*\d+\s*#?)+/g)) {
    const rangeNumbers = [...rangeMatch[0].matchAll(/\d+/g)].map((match) => Number.parseInt(match[0], 10)).filter(Number.isFinite)
    for (let index = 1; index < rangeNumbers.length; index += 1) {
      const start = rangeNumbers[index - 1]
      const end = rangeNumbers[index]
      const step = start <= end ? 1 : -1
      for (let current = start; current !== end + step; current += step) pushNumber(current)
    }
  }
  for (const match of text.matchAll(/\d+/g)) pushNumber(match[0])
  return numbers.sort((left, right) => Number(left) - Number(right))
}

function normalizeResourceHintId(value) {
  const text = String(value || '').trim().toUpperCase()
  if (!text) return ''
  const typedResource = text.match(/^([A-Z]+)[\s_-]*0*(\d+)$/)
  if (typedResource) return `${typedResource[1]}-${Number.parseInt(typedResource[2], 10)}`
  const digits = text.match(/\d+/g)
  if (!digits || !digits.length) return text
  return String(Number.parseInt(digits[0], 10))
}

function resolveCapabilityGroupRowIndex(rows) {
  const capabilityGroups = new Set(['CNC', '线割', '线切割', '磨床', '物料'])
  let bestRowIndex = 0
  let bestGroupCount = 0
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 8); rowIndex += 1) {
    const matchedGroups = new Set((rows[rowIndex] || []).map(normalizeImportText).filter((value) => capabilityGroups.has(value)))
    if (matchedGroups.size > bestGroupCount) {
      bestRowIndex = rowIndex
      bestGroupCount = matchedGroups.size
    }
  }
  return bestRowIndex
}

function resolveWorkerColumnMeta(rows, columnIndex, groupRowIndex) {
  const groupTitle = normalizeImportText(rows[groupRowIndex]?.[columnIndex])
  const columnTitle = normalizeImportText(rows[groupRowIndex + 1]?.[columnIndex])
  const title = `${groupTitle} ${columnTitle}`
  const team = title.match(/([AB])\s*班/i)?.[1]?.toUpperCase()
  const explicitNonCapabilityColumn = /备料组|备料|编程|物料/.test(columnTitle)
  return {
    team_name: team ? `${team}班` : '',
    group_title: groupTitle,
    group_label: explicitNonCapabilityColumn ? '' : groupTitle,
  }
}

function extractWorkerResourceHints(rowHeaderValue, groupTitle = '') {
  const hints = extractResourceHintNumbersFromExcelCell(rowHeaderValue)
  const headerText = normalizeImportText(rowHeaderValue)
  if (/\bLC\b|立车/i.test(headerText)) return hints.map((hint) => `LC-${hint}`)
  if (normalizeImportText(groupTitle).toUpperCase() === 'CNC') return hints.map((hint) => `CNC${String(hint).padStart(2, '0')}`)
  return hints
}

function resolveWorkerCellHeader(rows, rowIndex, columnIndex, groupTitle, groupRowIndex) {
  let groupStart = columnIndex
  while (groupStart > 0 && normalizeImportText(rows[groupRowIndex]?.[groupStart - 1]) === groupTitle) groupStart -= 1
  for (let headerColumn = columnIndex - 1; headerColumn >= groupStart; headerColumn -= 1) {
    const headerText = normalizeImportText(rows[rowIndex]?.[headerColumn])
    if (extractWorkerResourceHints(headerText).length) return headerText
  }
  return ''
}

function extractWorkerName(cellValue) {
  let text = normalizeImportText(cellValue)
  if (!text || /^合计$/.test(text)) return ''
  text = text.replace(/[（(][^）)]*[）)]/g, ' ')
  text = text
    .replace(/[AB]\s*班/gi, ' ')
    .replace(/CNC|数控|加工中心|开粗|钻孔|精铣|慢丝|中丝|快丝|线割|立车|高速龙门铣|高速龙门|龙门铣|龙门|磨床|车床|电火花|雕刻|钻床|备料组|备料|编程|物料|莱通|学徒机|合计/gi, ' ')
    .replace(/\d+\s*#?(?:\s*[-—~至]\s*\d+\s*#?)*/g, ' ')
    .replace(/[^\u4e00-\u9fff]/g, ' ')
  const candidates = text.match(/[\u4e00-\u9fff]{2,4}/g) || []
  const forbidden = new Set(['人员', '姓名', '班组', '设备', '工序', '机台', '组织架构'])
  return candidates.find((item) => !forbidden.has(item)) || ''
}

function capabilityText(value) {
  const labels = normalizeWorkerCapabilityCodes(value)
    .map((code) => WORKER_CAPABILITY_LABELS[code] || code)
  return labels.length ? labels.join('、') : '暂无能力'
}

function normalizeWorkerCapabilityCodes(value) {
  const codes = []
  for (const item of normalizeTextList(value)) {
    pushCapabilityCodes(codes, capabilityCodesFromText(item))
  }
  return codes
}

function resourceOptionText(resource) {
  return String(resource?.resource_id || '').trim()
}

function formatResourceMoldCapability(value) {
  const capability = String(value || 'both').trim().toLowerCase()
  if (capability === 'new_mold') return '新模设备'
  if (capability === 'repair_modify') return '修模改模设备'
  return '两类兼容设备'
}

function formatWorkerResourceLabel(resource) {
  const resourceId = String(resource?.resource_id || '').trim()
  const resourceName = String(resource?.resource_name || resource?.description || '').trim()
  const capabilityCodes = resourceCapabilityCodes(resource)
  const status = String(resource?.machine_status || resource?.resource_status || '').trim()
  return [
    resourceId,
    resourceName && resourceName !== resourceId ? resourceName : '',
    capabilityCodes.join('/'),
    status,
    formatResourceMoldCapability(resource?.mold_business_capability),
  ].filter(Boolean).join(' / ')
}

function assignmentResourceText(resourceIds) {
  return normalizeTextList(resourceIds).map((resourceId) => {
    const resource = resourceRows.value.find((item) => valuesEqual(item.resource_id, resourceId))
    return resource ? formatWorkerResourceLabel(resource) : resourceId
  }).join('、') || '暂无设备'
}

function resourceCapabilityCodes(resource) {
  return normalizeWorkerCapabilityCodes([
    resource?.resource_id,
    resource?.resource_name,
    resource?.description,
    resource?.category,
    resource?.machine_type,
    resource?.type,
  ])
}

function isWorkerResourceBlocked(resource) {
  const status = String(resource?.machine_status || resource?.resource_status || '').trim().toLowerCase()
  return ['停用', '维修', '检修', '保养', '故障', '异常', 'disabled', 'offline', 'scrapped', 'maintenance']
    .some((token) => status.includes(token))
}

function isWorkerResourceCompatible(resource, capabilityCodes) {
  const workerCodes = normalizeWorkerCapabilityCodes(capabilityCodes)
  if (!workerCodes.length) return true
  const resourceCodes = resourceCapabilityCodes(resource)
  return resourceCodes.some((resourceCode) => workerCodes.some((workerCode) => (
    workerCode === resourceCode
    || (workerCode === 'CNC' && ['CNC_ROUGH', 'CNC_DRILL', 'CNC_FINISH', 'LC'].includes(resourceCode))
    || (resourceCode === 'CNC' && ['CNC_ROUGH', 'CNC_DRILL', 'CNC_FINISH'].includes(workerCode))
  )))
}

function buildWorkerDefaultResourceOptions() {
  const selectedIds = normalizeTextList(form.value.default_resource_ids)
  const options = resourceRows.value
    .filter((resource) => !isWorkerResourceBlocked(resource) && isWorkerResourceCompatible(resource, form.value.capability_codes))
    .map((resource) => ({ value: resourceOptionText(resource), text: resourceOptionText(resource) }))
    .filter((option) => option.value)
  for (const resourceId of selectedIds) {
    if (options.some((option) => valuesEqual(option.value, resourceId))) continue
    options.push({ value: resourceId, text: resourceId })
  }
  return options
}

function defaultResourceText(value) {
  const resourceIds = normalizeTextList(value)
  return resourceIds.length ? resourceIds.join('、') : '暂无默认设备'
}

function formatShiftTemplateLabel(shiftTemplateId) {
  if (shiftTemplateId == null || shiftTemplateId === '') return '-'
  const matched = lists.value.shifts.find((shift) => valuesEqual(shift.shift_template_id, shiftTemplateId))
  return matched ? `${matched.shift_code} / ${matched.shift_name}` : String(shiftTemplateId)
}

function stripMoldPrefix(value, moldNo) {
  const text = String(value ?? '').trim()
  const mold = String(moldNo ?? '').trim()
  if (!text || !mold || !text.toLowerCase().startsWith(mold.toLowerCase())) return text
  const suffix = text.slice(mold.length)
  return suffix && /^[-_\s]/.test(suffix) ? suffix.replace(/^[-_\s]+/, '').trim() : text
}

function dateText(value) {
  const text = String(value || '').trim()
  return text ? text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 19) : '-'
}

function rowKey(item) {
  if (activeTab.value === 'workerShifts') return item.worker_code || JSON.stringify(item)
  if (activeTab.value === 'assignments') return item.assignment_key || item.worker_code || JSON.stringify(item)
  return item[idFields[activeTab.value]] || JSON.stringify(item)
}

function rowTitle(item) {
  if (activeTab.value === 'workers') return `${displayText(item.worker_code)} ${displayText(item.worker_name, '')}`.trim()
  if (activeTab.value === 'shifts') return `${displayText(item.shift_code)} ${displayText(item.shift_name, '')}`.trim()
  if (activeTab.value === 'workerShifts') return `${displayText(item.worker_code)} / ${displayText(item.worker_name)}`
  return `${displayText(item.worker_name || item.worker_code)} -> ${displayText(item.resource_ids?.join('、'), '暂无设备')}`
}

function rowSubtitle(item) {
  if (activeTab.value === 'workers') return displayText(item.team_name, '未设置班组')
  if (activeTab.value === 'shifts') return `${displayText(item.start_time)} ~ ${displayText(item.end_time)}${isCrossDay(item.cross_day) ? ' / 跨天' : ''}`
  if (activeTab.value === 'workerShifts') return `${displayText(item.shift_date_range)} / 有效班次 ${displayText(item.shift_count)} 条`
  if (activeTab.value === 'assignments') return '仅维护人员编号与负责设备'
  return `${dateText(item.effective_start)} ~ ${dateText(item.effective_end)}`
}

function rowRemark(item) {
  if (activeTab.value === 'workerShifts') return displayText(item.remark_summary, '暂无备注')
  if (activeTab.value === 'assignments') return displayText(item.remark_summary, '暂无备注')
  return displayText(item.remark, '暂无备注')
}

function rowFields(item) {
  if (activeTab.value === 'workers') {
    return [
      { label: '编码', value: displayText(item.worker_code) },
      { label: '姓名', value: displayText(item.worker_name) },
      { label: '班组', value: displayText(item.team_name) },
      { label: '能力', value: capabilityText(item.capability_codes), muted: !normalizeWorkerCapabilityCodes(item.capability_codes).length, wide: true },
      { label: '默认设备', value: defaultResourceText(item.default_resource_ids), muted: !normalizeTextList(item.default_resource_ids).length, wide: true },
    ]
  }
  if (activeTab.value === 'shifts') {
    return [
      { label: '编码', value: displayText(item.shift_code) },
      { label: '开始', value: displayText(item.start_time) },
      { label: '结束', value: displayText(item.end_time) },
    ]
  }
  if (activeTab.value === 'workerShifts') {
    return [
      { label: '日期范围', value: displayText(item.shift_date_range) },
      { label: '班次模板', value: displayText(item.shift_template_summary) },
      { label: '有效班次数', value: displayText(item.shift_count) },
      { label: '来源', value: displayText(item.source_type_summary), wide: true },
      { label: '备注', value: displayText(item.remark_summary, '暂无备注'), muted: !String(item.remark_summary || '').trim(), wide: true },
    ]
  }
  if (activeTab.value === 'assignments') {
    return [
      { label: '人员', value: displayText(item.worker_code) },
      { label: '姓名', value: displayText(item.worker_name) },
      { label: '设备（能力类型，可多选）', value: assignmentResourceText(item.resource_ids), muted: !item.resource_ids?.length, wide: true },
    ]
  }
  return [
    { label: '人员', value: displayText(item.worker_code) },
    { label: '设备', value: displayText(item.resource_id) },
    { label: '优先级', value: displayText(item.priority) },
  ]
}

function completePaging(pageNo, pageSize) {
  const list = activeRows.value
  const start = (pageNo - 1) * pageSize
  paging.value?.completeByTotal(list.slice(start, start + pageSize), list.length)
}

async function queryRows(pageNo = 1, pageSize = 12) {
  // z-paging 下拉刷新会从第一页重新触发 query，需要重新读取接口数据。
  if (!loaded.value || pageNo === 1) await loadAll()
  completePaging(pageNo, pageSize)
}

function extractRows(response) {
  const data = response?.data
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.rows)) return data.rows
  if (Array.isArray(data?.resources)) return data.resources
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.resources)) return response.resources
  return []
}

function fillMergedCells(rows, merges = []) {
  const filled = rows.map((row) => [...row])
  for (const merge of merges) {
    const value = filled[merge.s.r]?.[merge.s.c] ?? ''
    for (let rowIndex = merge.s.r; rowIndex <= merge.e.r; rowIndex += 1) {
      if (!filled[rowIndex]) filled[rowIndex] = []
      for (let columnIndex = merge.s.c; columnIndex <= merge.e.c; columnIndex += 1) {
        if (!filled[rowIndex][columnIndex]) filled[rowIndex][columnIndex] = value
      }
    }
  }
  return filled
}

function parseWorkerImportRows(rawRows = [], merges = []) {
  const rows = fillMergedCells(rawRows, merges)
  const groupRowIndex = resolveCapabilityGroupRowIndex(rows)
  const imported = new Map()
  const columnCount = rows.reduce((count, row) => Math.max(count, row.length), 0)
  for (let rowIndex = groupRowIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    for (let columnIndex = 1; columnIndex < columnCount; columnIndex += 1) {
      const meta = resolveWorkerColumnMeta(rows, columnIndex, groupRowIndex)
      const value = rows[rowIndex]?.[columnIndex]
      const workerName = extractWorkerName(value)
      if (!workerName) continue
      const cellHeader = resolveWorkerCellHeader(rows, rowIndex, columnIndex, meta.group_title, groupRowIndex)
      const valueCodes = inferWorkerCapabilityCodesFromExcelCell(value, meta.group_label)
      const resourceHints = (meta.group_label || valueCodes.length) ? extractWorkerResourceHints(cellHeader, meta.group_title) : []
      const current = imported.get(workerName) || {
        worker_name: workerName,
        team_names: new Set(),
        capability_codes: new Set(),
        resource_hints: new Set(),
      }
      if (meta.team_name) current.team_names.add(meta.team_name)
      for (const hint of resourceHints) current.resource_hints.add(hint)
      const inferredCodes = [...valueCodes]
      const hasCncBranch = inferredCodes.some((code) => ['CNC_ROUGH', 'CNC_DRILL', 'CNC_FINISH'].includes(code))
      if (hasCncBranch) current.capability_codes.delete('CNC')
      for (const code of inferredCodes) {
        if (code === 'CNC' && current.capability_codes.has('CNC_ROUGH')) continue
        if (code === 'CNC' && current.capability_codes.has('CNC_DRILL')) continue
        if (code === 'CNC' && current.capability_codes.has('CNC_FINISH')) continue
        current.capability_codes.add(code)
      }
      imported.set(workerName, current)
    }
  }
  return [...imported.values()]
    .map((item) => ({
      worker_name: item.worker_name,
      team_name: [...item.team_names].sort().join('、'),
      capability_codes: [...item.capability_codes].sort(),
      default_resource_ids: [...item.resource_hints]
        .sort((left, right) => Number(left) - Number(right))
        .map((item) => String(item)),
    }))
    .sort((left, right) => left.worker_name.localeCompare(right.worker_name, 'zh-CN'))
}

function buildWorkerImportFingerprint(records) {
  return JSON.stringify(records.map((item) => ({
    worker_name: item.worker_name,
    team_name: item.team_name,
    capability_codes: [...item.capability_codes].sort(),
    default_resource_ids: [...item.default_resource_ids].map(normalizeResourceHintId).sort((left, right) => Number(left) - Number(right)),
  })))
}

function importedWorkersAlreadyPresent(importedWorkers) {
  const existingByName = new Map(lists.value.workers.map((item) => [String(item.worker_name || '').trim(), item]))
  return importedWorkers.every((item) => {
    const existing = existingByName.get(item.worker_name)
    if (!existing) return false
    const existingCodes = normalizeTextList(existing.capability_codes)
    const existingResources = new Set(normalizeTextList(existing.default_resource_ids).map(normalizeResourceHintId))
    return item.capability_codes.every((code) => existingCodes.includes(code))
      && item.default_resource_ids.every((resourceId) => existingResources.has(normalizeResourceHintId(resourceId)))
  })
}

function nextImportedWorkerCode() {
  const maxCode = lists.value.workers.reduce((max, item) => {
    const numeric = Number.parseInt(String(item.worker_code || '').replace(/\D/g, ''), 10)
    return Number.isFinite(numeric) ? Math.max(max, numeric) : max
  }, 0)
  return maxCode + 1
}

function chooseExcelFile() {
  return new Promise((resolve, reject) => {
    if (!uni.chooseFile) {
      reject(new Error('当前运行环境不支持选择 Excel 文件'))
      return
    }
    uni.chooseFile({
      count: 1,
      type: 'file',
      extension: ['.xlsx', '.xls'],
      success: (res) => resolve(res.tempFiles?.[0] || null),
      fail: (error) => {
        const message = String(error?.errMsg || '')
        if (/cancel/i.test(message)) {
          resolve(null)
          return
        }
        reject(new Error(message || '选择文件失败'))
      },
    })
  })
}

function readFileArrayBuffer(file) {
  if (file?.file?.arrayBuffer) return file.file.arrayBuffer()
  if (file?.arrayBuffer) return file.arrayBuffer()
  return new Promise((resolve, reject) => {
    const filePath = file?.path || file?.tempFilePath
    if (!filePath || !uni.getFileSystemManager) {
      reject(new Error('当前运行环境无法读取该文件，请选择 .xlsx 文件'))
      return
    }
    uni.getFileSystemManager().readFile({
      filePath,
      success: (res) => resolve(res.data),
      fail: (error) => reject(new Error(error?.errMsg || '读取文件失败')),
    })
  })
}

// #ifndef MP-WEIXIN
async function parseWorkerImportFile(file) {
  const buffer = await readFileArrayBuffer(file)
  let XLSX
  // #ifdef APP-PLUS
  XLSX = XLSXModule.default || XLSXModule
  // #endif
  // #ifndef APP-PLUS
  const XLSXModule = await import('xlsx-js-style')
  XLSX = XLSXModule.default || XLSXModule
  // #endif
  const workbook = XLSX.read(buffer, { type: 'array' })
  const firstSheetName = workbook.SheetNames.find((name) => {
    const sheet = workbook.Sheets[name]
    return sheet && sheet['!ref']
  })
  if (!firstSheetName) return []
  const sheet = workbook.Sheets[firstSheetName]
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false })
  return parseWorkerImportRows(rows, sheet['!merges'] || [])
}
// #endif

// #ifdef MP-WEIXIN
async function parseWorkerImportFile() {
  throw new Error('当前小程序暂不支持直接导入 Excel 文件')
}
// #endif

async function loadAll() {
  loading.value = true
  try {
    const results = await Promise.all([
      ...tabs.map((tab) => workerConfigApi.list(tab.key)),
      deviceWorkReportApi.resources(),
    ])
    const next = { workers: [], shifts: [], workerShifts: [], assignments: [] }
    tabs.forEach((tab, index) => {
      const response = results[index]
      if (response.code !== API_CODE_SUCCESS) {
        uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
      }
      next[tab.key] = extractRows(response)
    })
    const resourceResponse = results[tabs.length]
    if (resourceResponse.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: resourceResponse.msg || '加载设备资源失败', icon: 'none' })
    }
    resourceRows.value = extractRows(resourceResponse)
    lists.value = next
    syncSelectedWorkers()
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

function refreshRows() {
  if (paging.value?.refresh) {
    return paging.value.refresh()
  }
  return paging.value?.reload()
}

async function reloadData() {
  loaded.value = false
  await refreshRows()
}

function switchTab(key) {
  activeTab.value = key
  reloadRows()
}

function changeWorkerScheduleDate(event) {
  const value = String(event?.detail?.value || '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return
  workerScheduleDate.value = value
  reloadRows()
}

function openForm() {
  formMode.value = 'create'
  form.value = createEmptyForm()
  if (activeTab.value === 'workerShifts') {
    form.value.start_date = workerScheduleDate.value
    form.value.end_date = workerScheduleDate.value
    form.value.shift_date = workerScheduleDate.value
    syncWorkerShiftEffectiveWindow()
  }
  formPopup.value?.open()
}

function editRow(item) {
  formMode.value = 'edit'
  form.value = { ...createEmptyForm(), ...item }
  if (activeTab.value === 'workers') {
    form.value.is_active = isWorkerActive(item)
    form.value.capability_codes = normalizeWorkerCapabilityCodes(item.capability_codes)
    form.value.default_resource_ids = normalizeTextList(item.default_resource_ids)
    form.value.capability_text = ''
  }
  if (activeTab.value === 'shifts') {
    form.value.shift_code = item.shift_code
    form.value.shift_name = item.shift_name
    form.value.start_time = normalizeClockText(item.start_time, '08:00:00')
    form.value.end_time = normalizeClockText(item.end_time, '20:00:00')
    form.value.cross_day = isCrossDay(item.cross_day)
  }
  if (activeTab.value === 'workerShifts') {
    form.value.shift_date = normalizeDateText(item.shift_date)
    form.value.start_date = form.value.shift_date
    form.value.end_date = form.value.shift_date
    form.value.effective_start = normalizeDateTimeText(item.effective_start, `${form.value.shift_date} 08:00:00`)
    form.value.effective_end = normalizeDateTimeText(item.effective_end, `${form.value.shift_date} 20:00:00`)
    form.value.source_type = item.source_type || 'template'
    form.value.is_active = isWorkerActive(item)
  }
  if (activeTab.value === 'assignments') {
    form.value.resource_ids = normalizeTextList(item.resource_ids)
    form.value.resource_id = form.value.resource_ids[0] || ''
    form.value.assignment_groups = Array.isArray(item.assignment_groups) ? item.assignment_groups : []
    const firstGroup = form.value.assignment_groups[0]
    form.value.worker_shift_id = firstGroup?.worker_shift_id || ''
    form.value.effective_start = normalizeDateTimeText(firstGroup?.effective_start, `${todayText()} 08:00:00`)
    form.value.effective_end = normalizeDateTimeText(firstGroup?.effective_end, `${todayText()} 20:00:00`)
  }
  formPopup.value?.open()
}

function openWorkerShiftDetails(item) {
  selectedOvertimeIds.value = []
  workerShiftDetailWorkerCode.value = String(item?.worker_code || '').trim()
  if (workerShiftDetailWorkerCode.value) workerShiftDetailPopup.value?.open()
}

function editWorkerShiftSummary(item) {
  const workerCode = String(item?.worker_code || '').trim()
  const workerRows = lists.value.workerShifts
    .filter((row) => String(row.worker_code || '').trim() === workerCode)
    .sort((left, right) => String(left.shift_date || '').localeCompare(String(right.shift_date || '')))
  if (!workerRows.length) {
    uni.showToast({ title: '当前日期未找到可编辑排班', icon: 'none' })
    return
  }
  const firstShift = workerRows[0]
  formMode.value = 'edit'
  form.value = {
    ...createEmptyForm(),
    ...item,
    range_edit: true,
    worker_shift_ids: workerRows.map((row) => row.worker_shift_id).filter((id) => id != null),
    worker_code: workerCode,
    worker_name: firstShift.worker_name || item.worker_name || '',
    start_date: String(item.range_start || firstShift.shift_date || workerScheduleDate.value).slice(0, 10),
    end_date: String(item.range_end || workerRows[workerRows.length - 1].shift_date || workerScheduleDate.value).slice(0, 10),
    shift_template_id: item.shift_template_id || firstShift.shift_template_id || '',
    source_type: firstShift.source_type || 'template',
    is_active: isWorkerActive(firstShift),
    remark: firstShift.remark || item.remark_summary || '',
  }
  formPopup.value?.open()
}

function toggleOvertimeShift(id) {
  const value = String(id)
  selectedOvertimeIds.value = selectedOvertimeIds.value.includes(value)
    ? selectedOvertimeIds.value.filter(item => item !== value)
    : [...selectedOvertimeIds.value, value]
}

function openOvertime(shifts) {
  if (overtimeSubmitting.value) return
  const ids = shifts.map(shift => Number(shift.worker_shift_id)).filter(id => id > 0)
  if (!ids.length) return
  overtimeTargetIds.value = ids
  overtimeMinutes.value = '30'
  overtimeReason.value = ''
  overtimePopup.value?.open()
}

function closeOvertime() {
  if (!overtimeSubmitting.value) overtimePopup.value?.close()
}

async function submitOvertime() {
  if (overtimeSubmitting.value || !overtimeTargetIds.value.length) return
  const minutes = Number(overtimeMinutes.value)
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 720) {
    toast('请输入 5 至 720 的整数分钟')
    return
  }
  await saveOvertime(() => workerConfigApi.applyOvertime({
    worker_shift_ids: overtimeTargetIds.value,
    overtime_minutes: minutes,
    reason: overtimeReason.value.trim(),
  }), 'updated_count', '已延长', true)
}

function confirmCancelOvertime(shifts) {
  if (overtimeSubmitting.value) return
  const ids = shifts.filter(shift => Number(shift.overtime_minutes) > 0)
    .map(shift => Number(shift.worker_shift_id)).filter(id => id > 0)
  if (!ids.length) return
  uni.showModal({
    title: '撤销加班',
    content: '所选班次将恢复加班前的结束时间。',
    success: ({ confirm }) => {
      if (confirm) void saveOvertime(() => workerConfigApi.cancelOvertime(ids), 'reverted_count', '已撤销', false)
    },
  })
}

async function saveOvertime(request, countKey, successLabel, closePopup) {
  if (overtimeSubmitting.value) return
  overtimeSubmitting.value = true
  try {
    const result = await request()
    const data = result.data || {}
    const count = Number(data[countKey]) || 0
    const skipped = Array.isArray(data.skipped) ? data.skipped : []
    if (Number(result.code) !== API_CODE_SUCCESS || data.success === false || !count) {
      toast(skipped[0]?.message || data.message || (Number(result.code) !== API_CODE_SUCCESS ? result.msg : '没有班次变更'))
      return
    }
    if (closePopup) overtimePopup.value?.close()
    selectedOvertimeIds.value = []
    await loadAll()
    const message = successLabel === '已延长' ? '已延长 ' + count + ' 条班次' : '已撤销 ' + count + ' 条班次的加班'
    if (skipped.length) {
      uni.showModal({ title: message, content: skipped.length + ' 条未处理：' + (skipped[0].message || '请核对班次'), showCancel: false })
    } else {
      toast(message)
    }
  } finally {
    overtimeSubmitting.value = false
  }
}

function closeWorkerShiftDetails() {
  workerShiftDetailPopup.value?.close()
  workerShiftDetailWorkerCode.value = ''
}

async function openProcessingTasks(item) {
  processingTaskWorkerCode.value = String(item?.worker_code || '').trim()
  processingTaskWorkerName.value = String(item?.worker_name || '').trim()
  processingTasks.value = []
  processingTasksLoading.value = true
  processingTaskPopup.value?.open()
  try {
    const response = await workerConfigApi.processingTasks({
      date: workerScheduleDate.value,
      worker_code: processingTaskWorkerCode.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载加工任务失败', icon: 'none' })
      return
    }
    const rows = response.data?.rows || response.data?.tasks || []
    processingTasks.value = rows.map((task, index) => ({
      ...task,
      part_display: task.part_display || stripMoldPrefix(task.part_no || task.item_id || task.name, task.mold_no || task.mold_code || task.mold_id),
      operation_display: task.operation_display || stripMoldPrefix(task.operation_id || task.name, task.mold_no || task.mold_code || task.mold_id),
      task_row_key: `${task.operationplan_id || task.reference || task.operation_id || 'task'}-${index}`,
    }))
  } finally {
    processingTasksLoading.value = false
  }
}

function closeProcessingTasks() {
  processingTaskPopup.value?.close()
  processingTaskWorkerCode.value = ''
  processingTaskWorkerName.value = ''
  processingTasks.value = []
}

function editWorkerShift(item) {
  editRow(item)
}

function removeWorkerShift(item) {
  removeRow(item)
}

function removeWorkerShiftGroup(item) {
  const workerShiftIds = normalizeWorkerShiftIds(item?.worker_shift_ids)
  if (!workerShiftIds.length) {
    uni.showToast({ title: '该人员暂无可删除的排班', icon: 'none' })
    return
  }
  const workerName = item?.worker_name || item?.worker_code || '该人员'
  uni.showModal({
    title: '确认删除',
    content: `确认删除 ${workerName} 的全部 ${workerShiftIds.length} 条排班？将同步删除关联设备分配。`,
    success: async ({ confirm }) => {
      if (!confirm || batchDeletingWorkerShifts.value) return
      batchDeletingWorkerShifts.value = true
      try {
        const response = await workerConfigApi.removeWorkerShifts(workerShiftIds)
        if (response.code !== API_CODE_SUCCESS || response.data?.success === false) {
          uni.showToast({ title: response.data?.message || response.msg || '批量删除人员排班失败', icon: 'none' })
          return
        }
        if (workerShiftDetailWorkerCode.value === String(item?.worker_code || '').trim()) {
          closeWorkerShiftDetails()
        }
        uni.showToast({ title: '删除成功', icon: 'success' })
        await reloadData()
      } finally {
        batchDeletingWorkerShifts.value = false
      }
    },
  })
}

function closeForm() {
  formPopup.value?.close()
}

function openOptionPicker(type) {
  optionPickerType.value = type
  optionPopup.value?.open()
}

function openWorkerMultiPicker(type) {
  workerMultiPickerType.value = type
  workerMultiPickerPopup.value?.open()
}

function isWorkerMultiOptionSelected(option) {
  const values = workerMultiPickerType.value === 'capability'
    ? form.value.capability_codes
    : workerMultiPickerType.value === 'assignment' ? form.value.resource_ids : form.value.default_resource_ids
  return normalizeTextList(values).some((value) => valuesEqual(value, option.value))
}

function toggleWorkerMultiOption(option) {
  const field = workerMultiPickerType.value === 'capability'
    ? 'capability_codes'
    : workerMultiPickerType.value === 'assignment' ? 'resource_ids' : 'default_resource_ids'
  const selected = normalizeTextList(form.value[field])
  form.value[field] = isWorkerMultiOptionSelected(option)
    ? selected.filter((value) => !valuesEqual(value, option.value))
    : [...selected, String(option.value)]
}

function removeWorkerMultiOption(type, value) {
  const field = type === 'capability'
    ? 'capability_codes'
    : type === 'assignment' ? 'resource_ids' : 'default_resource_ids'
  form.value[field] = normalizeTextList(form.value[field]).filter((item) => !valuesEqual(item, value))
}

function isOptionSelected(option) {
  const field = optionPickerType.value === 'capability'
    ? 'capability_code'
    : optionPickerType.value === 'shift'
    ? 'shift_template_id'
    : optionPickerType.value === 'workerShift'
      ? 'worker_shift_id'
      : optionPickerType.value === 'source'
        ? 'source_type'
      : 'worker_code'
  return valuesEqual(form.value[field], option.value)
}

function selectOption(option) {
  if (optionPickerType.value === 'capability') {
    form.value.capability_code = option.value || ''
    if (form.value.worker_code && !workerOptions.value.some((item) => valuesEqual(item.value, form.value.worker_code))) {
      form.value.worker_code = ''
      form.value.resource_ids = []
    }
  } else if (optionPickerType.value === 'shift') {
    form.value.shift_template_id = option.value
    if (activeTab.value === 'workerShifts') syncWorkerShiftEffectiveWindow()
  } else if (optionPickerType.value === 'workerShift') {
    form.value.worker_shift_id = option.value
  } else if (optionPickerType.value === 'source') {
    form.value.source_type = option.value
  } else {
    form.value.worker_code = option.value
    const selectedShift = lists.value.workerShifts.find((row) => valuesEqual(row.worker_shift_id, form.value.worker_shift_id))
    if (selectedShift && !valuesEqual(selectedShift.worker_code, option.value)) form.value.worker_shift_id = ''
  }
  optionPopup.value?.close()
}

function openDevicePicker() {
  devicePopup.value?.open()
}

function selectDevice(resourceId) {
  form.value.resource_id = resourceId
  devicePopup.value?.close()
}

function buildPayload() {
  const payload = { ...form.value }
  if (activeTab.value === 'workers') {
    payload.capability_codes = normalizeWorkerCapabilityCodes(payload.capability_codes)
    payload.default_resource_ids = normalizeTextList(payload.default_resource_ids)
    delete payload.capability_text
  } else {
    delete payload.capability_codes
    delete payload.capability_text
    delete payload.default_resource_ids
  }
  if (activeTab.value === 'shifts') {
    payload.start_time = normalizeClockText(payload.start_time, '08:00:00')
    payload.end_time = normalizeClockText(payload.end_time, '20:00:00')
    payload.cross_day = isCrossDay(payload.cross_day)
  }
  if (activeTab.value === 'workerShifts') {
    payload.source_type = payload.source_type || 'template'
    if (form.value.range_edit) {
      payload.start_date = normalizeDateText(payload.start_date)
      payload.end_date = normalizeDateText(payload.end_date, payload.start_date)
      payload.worker_shift_ids = normalizeTextList(payload.worker_shift_ids)
      delete payload.shift_date
      delete payload.effective_start
      delete payload.effective_end
    } else {
      payload.shift_date = normalizeDateText(payload.shift_date)
      payload.effective_start = normalizeDateTimeText(payload.effective_start, `${payload.shift_date} 08:00:00`)
      payload.effective_end = normalizeDateTimeText(payload.effective_end, `${payload.shift_date} 20:00:00`)
    }
    if (formMode.value === 'create') {
      payload.start_date = normalizeDateText(payload.start_date, payload.shift_date)
      payload.end_date = normalizeDateText(payload.end_date, payload.start_date)
    } else if (!form.value.range_edit) {
      delete payload.start_date
      delete payload.end_date
    }
  } else {
    delete payload.start_date
    delete payload.end_date
    delete payload.source_type
  }
  delete payload.capability_code
  if (activeTab.value === 'assignments') {
    payload.resource_ids = normalizeTextList(payload.resource_ids || payload.resource_id)
    payload.resource_id = payload.resource_ids[0] || ''
    payload.effective_start = normalizeDateTimeText(payload.effective_start)
    payload.effective_end = normalizeDateTimeText(payload.effective_end, `${todayText()} 20:00:00`)
    delete payload.assignment_groups
  }
  if (activeTab.value !== 'assignments') delete payload.assignment_id
  if (activeTab.value !== 'workerShifts' && activeTab.value !== 'assignments') delete payload.worker_shift_id
  return payload
}

async function submitForm() {
  if (!validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    let response
    if (activeTab.value === 'assignments' && formMode.value === 'edit') {
      const groups = Array.isArray(form.value.assignment_groups) && form.value.assignment_groups.length
        ? form.value.assignment_groups
        : [{ worker_shift_id: form.value.worker_shift_id, effective_start: form.value.effective_start, effective_end: form.value.effective_end }]
      const responses = []
      for (const group of groups) {
        responses.push(await workerConfigApi.syncAssignments({
          worker_code: payload.worker_code,
          resource_ids: payload.resource_ids,
          worker_shift_id: group.worker_shift_id,
          effective_start: group.effective_start,
          effective_end: group.effective_end,
          priority: group.priority || 0,
          is_active: group.is_active !== false,
          remark: payload.remark || group.remark || '',
        }))
      }
      const failed = responses.find((item) => item.code !== API_CODE_SUCCESS)
      response = failed || { code: API_CODE_SUCCESS, msg: '保存成功', data: {} }
    } else {
      response = activeTab.value === 'workerShifts' && formMode.value === 'edit'
        ? form.value.range_edit ? await workerConfigApi.updateRange(payload) : await workerConfigApi.update(activeTab.value, payload)
        : await workerConfigApi.save(activeTab.value, payload)
    }
    if (response.code === API_CODE_SUCCESS) {
      uni.showToast({ title: '保存成功', icon: 'success' })
      closeForm()
      await reloadData()
    } else {
      uni.showToast({ title: response.msg || '保存失败', icon: 'none' })
    }
  } finally {
    saving.value = false
  }
}

function validateForm() {
  if (activeTab.value === 'workers' && !form.value.worker_code) return toast('请填写人员编码')
  if (activeTab.value === 'workers' && !form.value.worker_name) return toast('请填写人员姓名')
  if (activeTab.value === 'shifts' && !form.value.shift_code) return toast('请填写班次编码')
  if (activeTab.value === 'workerShifts' && !form.value.worker_code) return toast('请选择人员')
  if (activeTab.value === 'workerShifts' && !form.value.shift_template_id) return toast('请选择班次模板')
  if (activeTab.value === 'workerShifts' && (formMode.value === 'create' || form.value.range_edit) && (!form.value.start_date || !form.value.end_date)) return toast('请选择日期范围')
  if (activeTab.value === 'workerShifts' && (formMode.value === 'create' || form.value.range_edit) && form.value.end_date < form.value.start_date) return toast('结束日期不能早于开始日期')
  if (activeTab.value === 'workerShifts' && !form.value.range_edit && (!form.value.effective_start || !form.value.effective_end)) return toast('未能按班次模板推导排班时间')
  if (activeTab.value === 'assignments' && !form.value.worker_code) return toast('请选择人员')
  if (activeTab.value === 'assignments' && !normalizeTextList(form.value.resource_ids || form.value.resource_id).length) return toast('请选择设备')
  if (activeTab.value === 'assignments' && (!form.value.effective_start || !form.value.effective_end)) return toast('请选择分配时间')
  return true
}

function toast(title) {
  uni.showToast({ title, icon: 'none' })
  return false
}

async function showImportNotice() {
  if (importing.value) return
  importing.value = true
  importProgress.value = 2
  importProgressText.value = '请选择 Excel 文件'
  try {
    const file = await chooseExcelFile()
    if (!file) {
      importing.value = false
      return
    }
    importProgress.value = 6
    importProgressText.value = '正在读取 Excel 文件'
    const importedWorkers = await parseWorkerImportFile(file)
    if (!importedWorkers.length) throw new Error('未识别到有效人员，请确认表格列头和姓名内容')

    importProgress.value = 10
    importProgressText.value = `已识别 ${importedWorkers.length} 名有效人员`
    const fingerprint = buildWorkerImportFingerprint(importedWorkers)
    const previousFingerprint = uni.getStorageSync(WORKER_IMPORT_FINGERPRINT_KEY)
    if (previousFingerprint === fingerprint && importedWorkersAlreadyPresent(importedWorkers)) {
      uni.showToast({ title: '人员名单无变化', icon: 'none' })
      return
    }

    let nextCode = nextImportedWorkerCode()
    const existingByName = new Map(lists.value.workers.map((item) => [String(item.worker_name || '').trim(), item]))
    for (const [index, item] of importedWorkers.entries()) {
      const existing = existingByName.get(item.worker_name)
      const payload = {
        worker_id: existing?.worker_id,
        worker_code: existing?.worker_code || String(nextCode).padStart(3, '0'),
        worker_name: item.worker_name,
        team_name: item.team_name,
        capability_codes: item.capability_codes,
        default_resource_ids: item.default_resource_ids,
        is_active: existing ? isWorkerActive(existing) : true,
        remark: existing?.remark || '',
      }
      if (!existing) nextCode += 1
      const response = await workerConfigApi.save('workers', payload)
      if (response.code !== API_CODE_SUCCESS) throw new Error(response.msg || `保存人员 ${item.worker_name} 失败`)
      importProgress.value = Math.min(96, Math.round(10 + ((index + 1) / importedWorkers.length) * 86))
      importProgressText.value = `正在保存人员 ${index + 1}/${importedWorkers.length}：${item.worker_name}`
    }
    uni.setStorageSync(WORKER_IMPORT_FINGERPRINT_KEY, fingerprint)
    importProgress.value = 98
    importProgressText.value = '正在刷新人员名单'
    await reloadData()
    importProgress.value = 100
    importProgressText.value = `导入完成，共 ${importedWorkers.length} 名人员`
    uni.showToast({ title: `导入完成 ${importedWorkers.length} 人`, icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error?.message || '导入失败', icon: 'none' })
  } finally {
    importing.value = false
  }
}

function syncSelectedWorkers() {
  const validIds = new Set(workerIds.value)
  selectedWorkerKeys.value = selectedWorkerKeys.value.filter((id) => validIds.has(id))
}

function isWorkerSelected(item) {
  return selectedWorkerKeys.value.includes(item?.worker_id)
}

function toggleWorkerSelection(item) {
  const workerId = item?.worker_id
  if (workerId == null) return
  if (selectedWorkerKeys.value.includes(workerId)) {
    selectedWorkerKeys.value = selectedWorkerKeys.value.filter((id) => id !== workerId)
    return
  }
  selectedWorkerKeys.value = [...selectedWorkerKeys.value, workerId]
}

function toggleSelectAllWorkers() {
  selectedWorkerKeys.value = allWorkersSelected.value ? [] : [...workerIds.value]
}

async function deleteSelectedWorkers() {
  const ids = selectedWorkerKeys.value.filter((id) => workerIds.value.includes(id))
  if (!ids.length) return
  uni.showModal({
    title: '确认删除',
    content: `删除选中的 ${ids.length} 名人员？将同步删除关联排班和设备分配。`,
    success: async ({ confirm }) => {
      if (!confirm) return
      batchDeletingWorkers.value = true
      try {
        let failed = 0
        for (const workerId of ids) {
          const response = await workerConfigApi.remove('workers', { worker_id: workerId })
          if (response.code !== API_CODE_SUCCESS) failed += 1
        }
        if (failed) {
          uni.showToast({ title: `删除完成，${failed} 条失败`, icon: 'none' })
        } else {
          uni.showToast({ title: '删除成功', icon: 'success' })
        }
        selectedWorkerKeys.value = []
        await reloadData()
      } finally {
        batchDeletingWorkers.value = false
      }
    },
  })
}

function removeRow(item) {
  if (activeTab.value === 'assignments') {
    removeAssignmentGroup(item)
    return
  }
  uni.showModal({
    title: '确认删除',
    content: `删除 ${rowTitle(item)}？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      const idField = idFields[activeTab.value]
      const response = await workerConfigApi.remove(activeTab.value, { [idField]: item[idField] })
      if (response.code === API_CODE_SUCCESS) {
        uni.showToast({ title: '删除成功', icon: 'success' })
        await reloadData()
      } else {
        uni.showToast({ title: response.msg || '删除失败', icon: 'none' })
      }
    },
  })
}

function removeAssignmentGroup(item) {
  const assignmentIds = Array.isArray(item?.assignment_ids) ? item.assignment_ids.filter((id) => id != null) : []
  if (!assignmentIds.length) return
  uni.showModal({
    title: '确认删除',
    content: `删除 ${item.worker_name || item.worker_code} 的全部设备分配？`,
    success: async ({ confirm }) => {
      if (!confirm) return
      let failed = 0
      for (const assignmentId of assignmentIds) {
        const response = await workerConfigApi.remove('assignments', { assignment_id: assignmentId })
        if (response.code !== API_CODE_SUCCESS) failed += 1
      }
      uni.showToast({
        title: failed ? `删除完成，${failed} 条失败` : '删除成功',
        icon: failed ? 'none' : 'success',
      })
      await reloadData()
    },
  })
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:workerCoverage:list', 'scheduling:workerConfig:list', 'scheduling:machine:list'])
  if (initialized.value) reloadRows()
})

onShow(() => {
  if (initialized.value && !loaded.value) reloadRows()
})
</script>

<style scoped>
.shift-overtime-select { display: flex; align-items: center; gap: 10rpx; }
.shift-overtime-toolbar { padding: 12rpx 20rpx; }
.shift-overtime-dialog { width: 610rpx; max-width: 90vw; padding: 26rpx; box-sizing: border-box; }
.shift-overtime-field { display: flex; flex-direction: column; gap: 8rpx; margin: 16rpx 0; font-size: 25rpx; }
.shift-overtime-field input { padding: 12rpx; background: #f1f5f9; border-radius: 8rpx; }

.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 10rpx; }
.summary-card,.batch-toolbar,.config-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
button::after { border:0; }
.new-btn,.submit-btn,.mini-btn,.popup-close { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; line-height:1; }
.new-btn,.submit-btn { border-radius:18rpx; background:#2563eb; color:#fff; font-weight:900; }
.new-btn { flex:none; min-width:132rpx; height:72rpx; padding:0 22rpx; font-size:24rpx; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; }
.stats-grid text:last-child { margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.tab-row { margin-top:18rpx; padding:8rpx; background:#eaf1fb; border-radius:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:8rpx; }
.tab-item { height:60rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; color:#64748b; font-size:23rpx; font-weight:800; }
.tab-item.active { color:#fff; background:#2563eb; }
.action-card { margin-top:18rpx; padding:0; display:flex; align-items:center; justify-content:flex-end; gap:16rpx; }
.tab-meta { margin-top:14rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.tab-meta > text { flex:1; min-width:0; }
.schedule-date-card { margin-top:14rpx; padding:16rpx; display:flex; align-items:center; flex-wrap:wrap; gap:10rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; box-sizing:border-box; }
.schedule-date-card > text:first-child { color:#334155; font-size:22rpx; font-weight:800; }
.schedule-date-card > text:last-child { width:100%; color:#64748b; font-size:21rpx; line-height:1.4; }
.schedule-date-value { min-width:188rpx; height:48rpx; padding:0 12rpx; display:flex; align-items:center; justify-content:space-between; gap:8rpx; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:800; box-sizing:border-box; }
.upload-btn { flex:none; min-width:132rpx; height:72rpx; margin:0; padding:0 22rpx; border:2rpx solid #cbd5e1; border-radius:18rpx; background:#fff; color:#334155; font-size:24rpx; font-weight:800; line-height:72rpx; box-sizing:border-box; }
.upload-btn:active { background:#f8fafc; border-color:#94a3b8; }
.upload-btn[disabled] { color:#94a3b8; background:#f1f5f9; border-color:#dbe5f1; }
.import-progress { margin-top:14rpx; display:grid; gap:8rpx; }
.import-progress text { color:#64748b; font-size:22rpx; }
.import-progress-bar { height:10rpx; border-radius:999rpx; background:#dbeafe; overflow:hidden; }
.import-progress-bar view { height:100%; border-radius:999rpx; background:#2563eb; transition:width .2s ease; }
.new-btn { min-width:136rpx; box-shadow:0 8rpx 18rpx rgba(37,99,235,.2); }
.new-btn:active { background:#1d4ed8; }
.popup-close { background:transparent; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.config-card { margin:18rpx 24rpx 0; padding:22rpx; }
.card-head { display:flex; align-items:flex-start; gap:16rpx; }
.row-check { flex:none; margin-top:4rpx; transform:scale(.86); }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.card-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.status-chip { flex:none; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-chip.on { color:#047857; background:#d1fae5; }
.status-chip.off { color:#be123c; background:#ffe4e6; }
.info-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.info-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.info-grid view.wide { grid-column:1 / -1; }
.info-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.info-grid text:first-child { color:#64748b; font-size:20rpx; }
.info-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.info-grid text.muted { color:#94a3b8; font-weight:700; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:14rpx; color:#64748b; font-size:22rpx; }
.card-footer.actions-only { justify-content:flex-end; }
.card-footer > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { display:flex; align-items:center; gap:12rpx; flex:none; }
.mini-btn { height:52rpx; min-width:88rpx; padding:0 14rpx; border:0; border-radius:14rpx; color:#2563eb; background:#eff6ff; font-size:22rpx; font-weight:900; white-space:nowrap; }
.shift-view-btn { border:2rpx solid #bfdbfe; background:#f8fbff; color:#1d4ed8; }
.processing-task-btn { color:#fff; background:#2563eb; box-shadow:0 6rpx 14rpx rgba(37,99,235,.2); }
.shift-view-btn:active { background:#eff6ff; }
.processing-task-btn:active { background:#1d4ed8; }
.mini-btn.danger { color:#be123c; background:#ffe4e6; }
.batch-toolbar { margin:18rpx 24rpx 0; padding:16rpx 18rpx; display:flex; align-items:center; gap:14rpx; }
.batch-check { flex:none; display:flex; align-items:center; gap:6rpx; color:#0f172a; font-size:23rpx; font-weight:800; }
.batch-check checkbox { transform:scale(.86); }
.selected-count { flex:1; min-width:0; color:#64748b; font-size:21rpx; }
.batch-delete-btn { flex:none; height:56rpx; margin:0; padding:0 16rpx; border:0; border-radius:14rpx; background:#ffe4e6; color:#be123c; font-size:22rpx; font-weight:900; line-height:56rpx; }
.batch-delete-btn[disabled] { color:#94a3b8; background:#f1f5f9; }
.popup-panel { max-height:88vh; padding:22rpx 24rpx 26rpx; border-radius:24rpx 24rpx 0 0; box-sizing:border-box; overflow-y:auto; scrollbar-width:none; }
.popup-panel::-webkit-scrollbar { width:0; height:0; }
.worker-shift-form { display:flex; flex-direction:column; overflow:hidden; }
.worker-shift-form .popup-head { flex:none; }
.worker-shift-form .form-body { flex:1; min-height:0; overflow:hidden; overscroll-behavior:contain; }
.worker-shift-form .form-body::-webkit-scrollbar { width:0; height:0; }
.popup-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.popup-head .popup-close,.device-picker-head .popup-close { margin-left:auto; flex:none; }
.form-body { padding-top:18rpx; }
.worker-shift-create-notice { margin:0 0 18rpx; padding:14rpx; display:flex; align-items:flex-start; gap:8rpx; border-radius:12rpx; background:#eaf4ff; color:#1d4ed8; font-size:21rpx; line-height:1.45; }
.worker-shift-create-notice :deep(.uni-icons) { flex:none; margin-top:2rpx; }
.field-block { margin-bottom:16rpx; }
.field-block > text { display:block; margin-bottom:8rpx; color:#334155; font-size:23rpx; font-weight:800; }
.field-block > text.field-help { margin:-2rpx 0 8rpx; color:#64748b; font-size:20rpx; font-weight:400; line-height:1.4; }
.text-input { height:72rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.text-input.remark-input { display:block; width:100%; min-width:0; min-height:160rpx !important; height:160rpx !important; padding:0; line-height:1.45; box-sizing:border-box; overflow:hidden !important; white-space:pre-wrap; word-break:break-all; }
.text-input.remark-input :deep(.uni-textarea-wrapper) { overflow:hidden; }
.text-input.remark-input :deep(.uni-textarea-textarea) { height:100%; padding:14rpx 18rpx 28rpx; box-sizing:border-box; overflow-y:auto; scroll-padding-bottom:28rpx; }
.text-input.remark-input :deep(.uni-textarea-placeholder) { padding:14rpx 18rpx; box-sizing:border-box; }
.field-block :deep(.uni-select),.field-block :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.two-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.check-row { margin:8rpx 0 20rpx; display:flex; align-items:center; gap:8rpx; color:#334155; font-size:24rpx; }
.submit-btn { width:100%; height:84rpx; font-size:28rpx; }
.active-switch-row { margin:2rpx 0 18rpx; display:flex; flex-direction:column; align-items:flex-start; gap:8rpx; }
.active-switch-copy { flex:none; min-width:0; }
.active-switch-title { display:block; color:#1e293b; font-size:24rpx; font-weight:800; }
.active-switch-row switch { flex:none; margin-left:-8rpx; }
.worker-form .popup-head { padding-bottom:16rpx; }
.worker-form .popup-title { font-size:34rpx; }
.worker-form .form-body { padding-top:16rpx; }
.worker-form .worker-input-grid { display:grid; grid-template-columns:minmax(0, 1fr); }
.worker-form .field-block { margin-bottom:14rpx; }
.worker-form .field-block > text { margin-bottom:7rpx; color:#334155; font-size:28rpx; font-weight:800; }
.worker-form .required-mark { display:inline; margin:0; color:#ef4444; font-size:28rpx; }
.worker-form .text-input { height:68rpx; padding:0 14rpx; border:0; border-radius:2rpx; background:#f8fafc; color:#0f172a; font-size:28rpx; line-height:68rpx; }
.worker-form .remark-input { min-height:160rpx; height:160rpx; padding:14rpx; line-height:1.45; }
.worker-form .text-input::placeholder { color:#94a3b8; font-size:24rpx; }
.worker-form .text-input:focus { background:#f1f5f9; }
.multi-picker { width:100%; min-height:68rpx; padding:10rpx 14rpx; display:flex; align-items:center; gap:12rpx; background:#f8fafc; border-radius:2rpx; color:#0f172a; font-size:28rpx; box-sizing:border-box; }
.multi-picker > text { flex:1; min-width:0; color:#94a3b8; font-size:24rpx; }
.multi-picker > .uni-icons { margin-left:auto; flex:none; }
.selected-tag-list { flex:1; min-width:0; display:flex; flex-wrap:wrap; gap:8rpx; }
.selected-tag { min-height:42rpx; padding:0 10rpx; display:flex; align-items:center; gap:4rpx; border-radius:6rpx; background:#eaf1fb; color:#1d4ed8; box-sizing:border-box; }
.selected-tag text { color:#1d4ed8; font-size:23rpx; font-weight:700; white-space:nowrap; }
.native-time-picker { width:100%; height:68rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; background:#f8fafc; border-radius:2rpx; color:#0f172a; font-size:28rpx; box-sizing:border-box; }
.native-time-picker :deep(.uni-icons) { margin-left:auto; flex:none; }
.derived-time-picker { background:#f1f5f9; color:#94a3b8; }
.time-picker-panel { background:#fff; border-radius:24rpx 24rpx 0 0; overflow:hidden; }
.time-picker-head { height:88rpx; padding:0 24rpx; display:flex; align-items:center; justify-content:space-between; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.time-picker-action { margin:0; padding:0; border:0; background:transparent; font-size:30rpx; line-height:1; }
.time-picker-action.cancel { color:#64748b; }
.time-picker-action.done { color:#1677ff; }
.time-picker-view { width:100%; height:360rpx; }
.time-picker-item { height:72rpx; display:flex; align-items:center; justify-content:center; color:#0f172a; font-size:32rpx; }
.worker-form .check-row { margin:2rpx 0 18rpx; height:44rpx; }
.worker-form .active-switch-row { margin:2rpx 0 18rpx; display:flex; flex-direction:column; align-items:flex-start; gap:8rpx; }
.worker-form .active-switch-copy { flex:none; min-width:0; }
.worker-form .active-switch-title { display:block; color:#1e293b; font-size:28rpx; font-weight:800; }
.worker-form .active-switch-row switch { flex:none; margin-left:-8rpx; }
.worker-form .submit-btn { height:80rpx; border-radius:16rpx; box-shadow:0 8rpx 18rpx rgba(37,99,235,.18); }
.device-picker { width:100%; height:68rpx; padding:0 14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; background:#f8fafc; border-radius:2rpx; box-sizing:border-box; color:#0f172a; font-size:28rpx; }
.device-picker text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.device-picker text.muted { color:#94a3b8; font-size:24rpx; }
.device-picker :deep(.uni-icons) { margin-left:auto; flex:none; }
.device-picker-panel { max-height:72vh; padding:22rpx 24rpx 26rpx; border-radius:24rpx 24rpx 0 0; box-sizing:border-box; }
.worker-shift-detail-panel { max-height:82vh; padding:22rpx 24rpx 26rpx; border-radius:24rpx 24rpx 0 0; box-sizing:border-box; }
.worker-shift-detail-notice { margin-top:14rpx; padding:14rpx; display:flex; align-items:flex-start; gap:8rpx; border-radius:12rpx; background:#eaf4ff; color:#1d4ed8; font-size:21rpx; line-height:1.45; }
.worker-shift-detail-notice :deep(.uni-icons) { flex:none; margin-top:2rpx; }
.worker-shift-detail-list { max-height:62vh; padding-top:14rpx; }
.worker-shift-detail-card { margin-bottom:14rpx; padding:18rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.worker-shift-detail-date,.worker-shift-detail-template,.worker-shift-detail-window { display:block; }
.worker-shift-detail-date { color:#0f172a; font-size:27rpx; font-weight:900; }
.worker-shift-detail-template { margin-top:6rpx; color:#2563eb; font-size:23rpx; font-weight:800; }
.worker-shift-detail-window { margin-top:6rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.worker-shift-detail-source { display:block; margin-top:8rpx; color:#334155; font-size:21rpx; line-height:1.4; }
.worker-shift-detail-footer { margin-top:14rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#64748b; font-size:21rpx; }
.worker-shift-detail-footer > text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.processing-task-panel { max-height:88vh; padding:22rpx 24rpx 26rpx; border-radius:24rpx 24rpx 0 0; box-sizing:border-box; }
.processing-task-notice { margin-top:14rpx; padding:14rpx; display:flex; align-items:flex-start; gap:8rpx; border-radius:12rpx; background:#eaf4ff; color:#1d4ed8; font-size:21rpx; line-height:1.45; }
.processing-task-notice :deep(.uni-icons) { flex:none; margin-top:2rpx; }
.processing-task-list { max-height:68vh; padding-top:14rpx; }
.processing-task-card { margin-bottom:14rpx; padding:18rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.processing-task-title-row { display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.processing-task-title-row text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.processing-task-title-row text:last-child { flex:none; color:#2563eb; font-size:23rpx; }
.processing-task-grid { margin-top:14rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.processing-task-grid view { min-width:0; padding:12rpx; border-radius:10rpx; background:#fff; border:2rpx solid #e2e8f0; }
.processing-task-grid view.wide { grid-column:1 / -1; }
.processing-task-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.processing-task-grid text:first-child,.processing-task-time text:first-child,.processing-task-handover text:first-child { color:#64748b; font-size:20rpx; }
.processing-task-grid text:last-child { margin-top:5rpx; color:#0f172a; font-size:23rpx; font-weight:800; }
.processing-task-time,.processing-task-handover { margin-top:12rpx; display:flex; align-items:flex-start; gap:12rpx; font-size:21rpx; line-height:1.4; }
.processing-task-time text:first-child,.processing-task-handover text:first-child { flex:none; width:150rpx; }
.processing-task-time text:last-child,.processing-task-handover text:last-child { flex:1; min-width:0; color:#334155; text-align:right; }
.processing-task-handover text:last-child { color:#2563eb; font-weight:800; }
.device-picker-head { display:flex; align-items:center; justify-content:space-between; padding-bottom:16rpx; border-bottom:2rpx solid #eef2f7; }
.device-picker-title { color:#0f172a; font-size:32rpx; font-weight:900; }
.device-picker-list { max-height:58vh; padding-top:8rpx; }
.device-option { min-height:76rpx; padding:0 8rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; border-bottom:2rpx solid #f1f5f9; color:#334155; font-size:26rpx; }
.device-option.active { color:#2563eb; font-weight:900; }
.device-picker-empty { padding:60rpx 0; color:#94a3b8; font-size:24rpx; text-align:center; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
