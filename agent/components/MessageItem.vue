<template>
  <view class="msg-wrap">
    <view v-if="msg.role === 'user'" class="row-user">
      <view class="user-message-content">
        <view class="bubble-user">{{ msg.content }}</view>
        <view class="copy-to-input" @tap.stop="onCopyToInput">复制到对话框</view>
      </view>
    </view>

    <view v-else class="row-ai">
      <view class="system-message-mark">
        <image class="system-clock-icon" src="/static/agent/icons/clock-system.svg" mode="aspectFit"></image>
        <text class="system-message-label">{{ systemMessageLabel }}</text>
      </view>
      <view class="ai-main">
        <view v-if="msg.status === 'thinking'" class="dots">
          <view class="d"></view>
          <view class="d"></view>
          <view class="d"></view>
        </view>

        <block v-else>
          <view v-if="!hasRichReport || showNarrativeWithReport" class="ai-text">
            <text>{{ msg.content }}</text>
            <text v-if="msg.status === 'streaming'" class="cursor"></text>
          </view>

          <view v-if="msg.status === 'done' && msg.productionReport" class="production-report">
            <view class="report-title-row">
              <view class="production-report-copy">
                <text class="production-report-label">{{ productionReportTitle }}</text>
                <text class="production-report-meta">{{ reportLineScope }}合计 {{ reportTotal }} 件</text>
              </view>
              <view class="report-export" @tap.stop="exportProductionReport">导出Excel</view>
            </view>
            <scroll-view class="production-table" scroll-x>
              <view class="production-table-row production-table-head">
                <text>日期</text><text>产线</text><text>产品编码</text><text>产品名称</text><text>班次</text><text>产量</text>
              </view>
              <view v-for="(row, index) in productionDisplayRows" :key="row.key || index" :class="['production-table-row', { 'production-total-row': row.isLineTotal }]">
                <text>{{ row.workDate }}</text>
                <text>{{ row.lineName }}</text>
                <text>{{ row.productCode }}</text>
                <text>{{ row.productName }}</text>
                <text>{{ row.shiftName }}</text>
                <text>{{ row.quantity }} 件</text>
              </view>
              <view v-if="!productionDisplayRows.length" class="report-empty">暂无产量记录</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.shiftProfitLossReport" class="shift-profit-loss-report">
            <view class="report-title-row">
              <view class="shift-profit-loss-title">组装线班次盈亏报表｜{{ shiftProfitLossDateLabel }}</view>
              <view class="report-export" @tap.stop="exportShiftProfitLossReport">导出Excel</view>
            </view>
            <view v-if="!shiftProfitLossLineGroups.length" class="report-empty">该日期范围暂无班次盈亏数据</view>
            <view v-for="group in shiftProfitLossLineGroups" :key="group.key" class="shift-profit-loss-line-block">
              <view class="shift-profit-loss-line-title">{{ group.line_label }}</view>
              <scroll-view class="shift-profit-loss-table" scroll-x>
                <view class="shift-profit-loss-row shift-profit-loss-head">
                  <text>产线</text><text>产品编号</text><text>计划件数</text><text>完工件数</text><text>产品单价(元)</text><text>产值(元)</text><text>人员数量</text><text>员工工资(元)</text><text>分摊人工成本(元)</text><text>计划工时(h)</text><text>完工标准工时(h)</text><text>生产时间(h)</text><text>盈亏(元)</text><text>不良品</text><text>备注</text>
                </view>
                <view v-for="row in group.rows" :key="row.key" class="shift-profit-loss-row">
                  <text>{{ group.line_label }}</text><text>{{ row.product_code }}</text><text>{{ row.planned_quantity ?? 0 }}</text><text>{{ row.quantity ?? 0 }}</text><text>{{ reportMoney(row.product_unit_price) }}</text><text>{{ reportMoney(row.output_value) }}</text><text>{{ row.firstInLine ? row.staff_count : '' }}</text><text>{{ row.firstInLine ? reportMoney(row.employee_wages) : '' }}</text><text>{{ reportMoney(row.allocated_labor_cost) }}</text><text>{{ reportHours(row.planned_hours) }}</text><text>{{ reportHours(row.standard_completion_hours) }}</text><text>{{ reportHours(row.production_hours) }}</text><text :class="profitClass(row.profit_loss)">{{ reportSignedMoney(row.profit_loss) }}</text><text>{{ row.processing_defect_quantity || 0 }}</text><text>{{ row.remarks || '--' }}</text>
                </view>
                <view class="shift-profit-loss-row shift-profit-loss-summary">
                  <text>{{ group.isAllLines ? '全部产线' : `${group.line_label}合计` }}</text><text></text><text>{{ group.isAllLines ? '' : group.summary.planned_quantity }}</text><text>{{ group.isAllLines ? '' : group.summary.total_quantity }}</text><text></text><text>{{ group.isAllLines ? '' : reportMoney(group.summary.total_output_value) }}</text><text>{{ group.summary.staff_count }}</text><text>{{ reportMoney(group.summary.employee_wages) }}</text><text>{{ group.isAllLines ? '' : reportMoney(group.summary.total_labor_cost) }}</text><text>{{ group.isAllLines ? '' : reportHours(group.summary.planned_hours) }}</text><text>{{ group.isAllLines ? '' : reportHours(group.summary.standard_completion_hours) }}</text><text>{{ group.isAllLines ? '' : reportHours(group.summary.production_hours) }}</text><text :class="group.isAllLines ? '' : profitClass(group.summary.total_profit_loss)">{{ group.isAllLines ? '' : reportSignedMoney(group.summary.total_profit_loss) }}</text><text>{{ group.isAllLines ? '' : (group.summary.processing_defect_quantity || 0) }}</text><text>{{ group.isAllLines ? '' : (group.summary.remarks || '-') }}</text>
                </view>
              </scroll-view>
            </view>
            <view v-if="shiftProfitLossLineGroups.length" class="shift-profit-loss-factory-block">
              <view class="shift-profit-loss-line-title">全厂汇总</view>
              <scroll-view class="shift-profit-loss-factory-table" scroll-x>
                <view class="shift-profit-loss-factory-row shift-profit-loss-factory-head"><text>汇总项</text><text v-for="group in shiftProfitLossLineGroups" :key="group.key">{{ group.line_label }}</text><text>全厂合计</text></view>
                <view v-for="item in shiftProfitLossFactoryRows" :key="item.label" class="shift-profit-loss-factory-row" :class="{ 'factory-profit-row': item.isProfit }"><text>{{ item.label }}</text><text v-for="group in shiftProfitLossLineGroups" :key="group.key">{{ item.value(group.summary, group) }}</text><text>{{ item.total }}</text></view>
              </scroll-view>
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.personalWageReport" class="personal-wage-report">
            <view class="personal-wage-title">{{ personalWageDateLabel }} 工资明细</view>
            <view class="personal-wage-meta">{{ personalWageMeta }}</view>
            <scroll-view :class="['personal-wage-table', { 'is-range': personalWageIsRange }]" scroll-x>
              <view class="personal-wage-row personal-wage-head">
                <text v-if="personalWageIsRange">日期</text>
                <text>账号</text><text>产线</text><text>产品名称</text><text>产量</text><text>单价</text><text>签到</text><text>签退</text><text>工资</text>
              </view>
              <view v-for="(row, index) in personalWageRows" :key="personalWageRowKey(row, index)" class="personal-wage-row">
                <text v-if="personalWageIsRange">{{ row.work_date || '--' }}</text>
                <text>{{ personalWagePersonLabel(row) }}</text>
                <text>{{ planLineName(row) }}</text>
                <text>{{ personalWageWorkpieceLabel(row) }}</text>
                <text>{{ row.quantity || 0 }} 件</text>
                <text>{{ formatWageMoney(row.unit_price) }} 元/件</text>
                <text>{{ row.check_in_at ? formatSettlementTime(row.check_in_at) : '未签到' }}</text>
                <text>{{ row.check_out_at ? formatSettlementTime(row.check_out_at) : '未签退' }}</text>
                <text>{{ formatWageMoney(row.calculated_amount) }} 元</text>
              </view>
              <view v-if="!personalWageRows.length" class="report-empty">该日期暂无扫码关联的产品计件记录</view>
              <view class="personal-wage-row personal-wage-total">
                <text>汇总工资</text><text>{{ formatWageMoney(personalWageTotal) }} 元</text>
              </view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.workerWageReport" class="worker-wage-report">
            <view class="report-title-row">
              <view class="worker-wage-title">{{ workerWageDateLabel }} 计件工资明细</view>
              <view class="report-export" @tap.stop="exportWorkerWageReport">导出Excel</view>
            </view>
            <view class="worker-wage-meta">三条产线 · {{ workerWagePeopleCount }} 人 · {{ workerWageTotalLabel }}</view>
            <scroll-view class="worker-wage-table" scroll-x>
              <view class="worker-wage-row worker-wage-head">
                <text>账号</text><text>产线</text><text>产品名称</text><text>产量</text><text>单价</text><text>今日系数</text><text>签到</text><text>签退</text><text>工资</text>
              </view>
              <view v-for="(row, index) in workerWageRows" :key="workerWageRowKey(row, index)" class="worker-wage-row">
                <text>{{ personalWagePersonLabel(row) }}</text>
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ row.productNames }}</text>
                <text>{{ row.quantities }}</text>
                <text>{{ row.unitPrices }}</text>
                <text>{{ formatCoefficient(row.today_coefficient ?? row.coefficient) }}</text>
                <text>{{ formatWorkerWageTime(row.check_in_at) }}</text>
                <text>{{ formatWorkerWageTime(row.check_out_at) }}</text>
                <text>{{ workerWageLabel(row) }}</text>
              </view>
              <view v-if="!workerWageRows.length" class="report-empty">当前条件暂无计件工资记录</view>
              <view class="worker-wage-row worker-wage-total">
                <text>总体汇总工资</text><text>{{ workerWageTotalValue }}</text>
              </view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.productionPlanReport" class="production-plan-report">
            <view class="report-title-row">
              <view class="production-plan-report-title">排产计划表</view>
              <view class="report-export" @tap.stop="exportPlanReport">导出Excel</view>
            </view>
            <view class="production-plan-report-meta">{{ planReportDate }} · 计划交货时间：{{ planReportDeliveryLabel }} · 计划 {{ planReportTotal }} 件 · 已完成 {{ planReportCompleted }} 件</view>
            <scroll-view class="production-plan-table" scroll-x>
              <view class="production-plan-table-row production-plan-table-head">
                <text>产线</text><text>班次</text><text>产品编号</text><text>产品名称</text><text>计划数量</text><text>完成数量</text><text>状态</text>
              </view>
              <view v-for="row in planReportRows" :key="row.id" class="production-plan-table-row">
                <text>{{ planLineName(row) }}</text>
                <text>{{ planShiftLabel(row) }}</text>
                <text>{{ row.product_code || '--' }}</text>
                <text>{{ row.product_name || '--' }}</text>
                <text>{{ row.planned_quantity || 0 }} 件</text>
                <text>{{ row.completed_quantity || 0 }} 件</text>
                <text :class="['plan-status', 'plan-status-' + planProgressStatus(row)]">{{ planProgressLabel(row) }}</text>
              </view>
              <view v-if="!planReportRows.length" class="report-empty">暂无排产计划</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.cards && msg.cards.length" class="cards">
            <DataCard v-for="(c, i) in msg.cards" :key="i" :card="c"></DataCard>
          </view>

          <view v-if="msg.status === 'done' && msg.payrollReport" class="payroll-report">
            <view class="report-title-row">
              <view class="payroll-title">{{ payrollSettlementTitle }}</view>
              <view class="report-export" @tap.stop="exportPayrollReport">导出Excel</view>
            </view>
            <view class="payroll-summary">
              <text>涉及 {{ msg.payrollReport.total_people_count || 0 }} 人</text>
              <text>工资合计 {{ formatWageMoney(msg.payrollReport.total_calculated_amount) }} 元</text>
              <text>计件件数 {{ msg.payrollReport.total_output_quantity || 0 }} 件</text>
            </view>
            <view v-if="payrollSettlementPeriods.length" class="settlement-periods"><view v-for="period in payrollSettlementPeriods" :key="period.key">{{ period.label }}</view></view>
            <scroll-view class="payroll-table" scroll-x>
              <view class="payroll-row payroll-head">
                <text>产线</text><text>姓名</text><text>签到时间</text><text>签退时间</text><text>默认系数</text><text>出勤系数</text><text>完工数量</text><text>计件工资</text><text>结算时间</text><text>结算人</text>
              </view>
              <view v-for="item in payrollRows" :key="payrollRowKey(item)" class="payroll-row"><text>{{ settlementLineLabel(item) }}</text><text>{{ item.account || item.person_name || '--' }}</text><text>{{ formatSettlementTime(item.check_in_at) }}</text><text>{{ formatSettlementTime(item.check_out_at) }}</text><text>{{ formatCoefficient(item.default_coefficient ?? 1) }}</text><text>{{ formatCoefficient(item.coefficient) }}</text><text>{{ item.output_quantity || 0 }}</text><text>{{ formatWageMoney(item.calculated_amount) }}</text><text>{{ formatSettlementTime(item.finalizes_at) }}</text><text>{{ item.auto_settled ? '自动结算' : '手动结算' }}</text></view>
              <view v-if="!payrollRows.length" class="report-empty">暂无工资明细</view>
            </scroll-view>
            <view v-if="payrollExceptionEntries.length" class="payroll-exceptions"><view class="payroll-exception-title">异常上报</view><view v-for="item in payrollExceptionEntries" :key="item.id" class="payroll-exception-item">{{ item.remark || '未填写异常上报内容' }}</view></view>
          </view>

          <view v-if="msg.status === 'done' && msg.coefficientReport" class="coefficient-report">
            <view class="report-title-row">
              <view class="coefficient-title">{{ coefficientReportDate }} 工资系数表</view>
              <view class="report-export" @tap.stop="exportCoefficientReport">导出Excel</view>
            </view>
            <view class="coefficient-summary">
              <text>{{ coefficientReportScope }}</text>
              <text>共 {{ coefficientRows.length }} 条</text>
            </view>
            <scroll-view class="coefficient-table" scroll-x>
              <view class="coefficient-row coefficient-head">
                <text>账号</text><text>产线</text><text>签到时间</text><text>工位</text><text>今日系数</text><text>默认系数</text>
              </view>
              <view v-for="row in coefficientRows" :key="coefficientRowKey(row)" class="coefficient-row">
                <text>{{ row.account || row.person_name || '--' }}</text>
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ formatCoefficientCheckIn(row.check_in_at) }}</text>
                <text>{{ coefficientWorkstation(row) }}</text>
                <input class="coefficient-input" type="digit" :value="coefficientInputValue(row, 'today')" @input="onCoefficientInput(row, 'today', $event)" @blur="saveCoefficient(row, 'today')" @confirm="saveCoefficient(row, 'today')" />
                <input class="coefficient-input" type="digit" :value="coefficientInputValue(row, 'default')" @input="onCoefficientInput(row, 'default', $event)" @blur="saveCoefficient(row, 'default')" @confirm="saveCoefficient(row, 'default')" />
              </view>
              <view v-if="!coefficientRows.length" class="report-empty">该日期范围暂无工资系数记录</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.attendanceReport" class="attendance-report">
            <view class="report-title-row">
              <view class="attendance-title">{{ attendanceReportDate }} 出勤人员报表</view>
              <view class="report-export" @tap.stop="exportAttendanceReport">导出Excel</view>
            </view>
            <view class="attendance-summary">
              <text>{{ attendanceSummaryLabel }}</text>
            </view>
            <scroll-view class="attendance-table" scroll-x>
              <view class="attendance-row attendance-head">
                <text>产线</text><text>账号</text><text>签到时间</text><text>签退时间</text>
              </view>
              <view v-for="row in attendanceReportRows" :key="attendanceRowKey(row)" class="attendance-row">
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ row.account || row.person_name || '--' }}</text>
                <text>{{ row.check_in_at || '--' }}</text>
                <text>{{ row.check_out_at || '--' }}</text>
              </view>
              <view v-if="!attendanceReportRows.length" class="report-empty">该日期范围暂无出勤记录</view>
              <view class="attendance-row attendance-total">
                <text>汇总</text><text>{{ attendanceLineSummary }}</text><text>{{ attendanceTotalLabel }}</text>
              </view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.defectReport" class="defect-report">
            <view class="report-title-row">
              <view class="defect-title">{{ defectReportDate }} 不良品报表</view>
              <view class="report-export" @tap.stop="exportDefectReport">导出Excel</view>
            </view>
            <view class="defect-summary">
              <text v-if="!msg.defectReport.kind || msg.defectReport.kind === 'processing'">加工不良品 {{ defectProcessingTotal }} 件</text>
              <text v-if="!msg.defectReport.kind || msg.defectReport.kind === 'incoming'">来件不良品 {{ defectIncomingTotal }} 件</text>
              <text>记录 {{ defectRecordCount }} 条</text>
              <view v-if="defectCanWriteOff && defectOpenRecords.length" class="defect-write-all" @tap.stop="writeOffAllDefects">全部销核</view>
            </view>
            <view v-for="table in defectTables" :key="table.kind" class="defect-kind-table">
              <view class="defect-tree-kind">
                <text class="defect-tree-bullet">•</text>
                <text class="defect-kind-title">{{ table.title }} <text>{{ table.total }} 件</text></text>
              </view>
              <view class="defect-category-table">
                <view class="defect-category-row defect-category-head"><text>不良类别</text><text>A产线</text><text>B产线</text><text>汇总</text></view>
                <view v-for="category in table.categoryGroups" :key="category.name" class="defect-category-row">
                  <text class="defect-category-name">{{ category.name }}</text>
                  <text>{{ category.aTotal }}</text>
                  <text>{{ category.bTotal }}</text>
                  <view class="defect-category-total"><text>{{ category.total }}</text><view v-if="defectCanWriteOff && category.records.length" class="defect-write-btn" @tap.stop="writeOffDefectRecords(category.records)">销核</view></view>
                </view>
              </view>
              <view v-if="!table.records.length" class="report-empty">暂无{{ table.title }}记录</view>
              <view class="defect-tree-total"><text>汇总 {{ table.total }} 件</text><view v-if="defectCanWriteOff && table.records.length" class="defect-write-btn" @tap.stop="writeOffDefectRecords(table.records)">全部销核</view></view>
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.auditReport" class="audit-report">
            <view class="report-title-row">
              <view class="audit-title">{{ msg.auditReport.work_date || '当天' }} 基础数据变更记录</view>
              <view class="report-export" @tap.stop="exportAuditReport">导出Excel</view>
            </view>
            <view class="audit-summary">共 {{ auditRows.length }} 条记录</view>
            <scroll-view class="audit-table" scroll-x>
              <view class="audit-row audit-head"><text>时间</text><text>操作人</text><text>动作</text><text>数据表</text><text>记录</text><text>修改前</text><text>修改后</text></view>
              <view v-for="row in auditRows" :key="row.id" class="audit-row">
                <text>{{ formatAuditTime(row.created_at) }}</text><text>{{ row.actor_name || '系统' }}</text><text>{{ auditAction(row.action) }}</text><text>{{ row.table_name }}</text><text>{{ row.record_id }}</text><text>{{ auditValue(row.before) }}</text><text>{{ auditValue(row.after) }}</text>
              </view>
              <view v-if="!auditRows.length" class="report-empty">暂无变更记录</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.shiftSettlementReport" class="settlement-report">
            <view class="report-title-row">
              <view class="settlement-title">{{ msg.shiftSettlementReport.work_date }} 班次结算表</view>
              <view class="report-export" @tap.stop="exportSettlementReport">导出Excel</view>
            </view>
            <view v-if="settlementPeriods.length" class="settlement-periods">
              <view v-for="period in settlementPeriods" :key="period.key">{{ period.label }}</view>
            </view>
            <view class="settlement-summary">
              <text>已结算 {{ msg.shiftSettlementReport.settlement_count || 0 }} 个班次</text>
              <text>总产量 {{ msg.shiftSettlementReport.total_output_quantity || 0 }} 件</text>
              <text>计件总额 {{ formatWageMoney(msg.shiftSettlementReport.total_piece_amount) }} 元</text>
            </view>
            <scroll-view class="settlement-table" scroll-x>
              <view class="settlement-row settlement-head">
                <text>班次</text><text>产线</text><text>产量</text><text>计件总额</text><text>方式</text>
              </view>
              <view v-for="row in settlementRows" :key="row.settlement_id + '-' + row.line_id" class="settlement-row">
                <text>{{ row.shift_name || '--' }}</text>
                <text>{{ settlementLineLabel(row) }}</text>
                <text>{{ row.output_quantity || 0 }}</text>
                <text>{{ formatWageMoney(row.total_piece_amount) }}</text>
                <text>{{ row.auto_settled ? '自动' : '手动' }}</text>
              </view>
              <view v-if="!settlementRows.length" class="report-empty">该时间范围暂无已完成的班次结算</view>
            </scroll-view>
            <view v-if="settlementAllocationRows.length" class="settlement-allocation">
              <view class="settlement-allocation-title">当日计件工资分配表</view>
              <scroll-view class="settlement-allocation-table" scroll-x>
                <view class="settlement-allocation-row settlement-allocation-head">
                  <text>班次</text><text>产线</text><text>账号</text><text>员工</text><text>系数</text><text>单价</text><text>件数</text><text>工资</text><text>签到情况</text>
                </view>
                <view v-for="item in settlementAllocationRows" :key="settlementAllocationKey(item)" class="settlement-allocation-row">
                  <text>{{ item.shift_name || '--' }}</text><text>{{ settlementLineLabel(item) }}</text><text>{{ item.account || '--' }}</text><text>{{ item.person_name || '--' }}</text><text>{{ formatCoefficient(item.coefficient) }}</text><text>{{ formatWageMoney(item.unit_price) }}</text><text>{{ item.output_quantity || 0 }}</text><text>{{ formatWageMoney(item.calculated_amount) }}</text><text>{{ item.attendance_status || '未签到' }}</text>
                </view>
              </scroll-view>
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.materialIssueReport" class="u9-report">
            <view class="report-title-row">
              <view class="u9-title">{{ materialIssueDate }} 领料记录</view>
              <view class="report-export" @tap.stop="exportMaterialIssueReport">导出Excel</view>
            </view>
            <view class="u9-summary">
              <text>单据 {{ materialIssueCount }} 张</text>
              <text>实发数量 {{ materialIssueQuantity }}</text>
            </view>
            <scroll-view v-if="false" class="u9-table" scroll-x>
              <view class="material-issue-row material-issue-head">
                <text>单据编号</text><text>创建时间</text><text>生产订单</text><text>料号</text><text>料品名称</text><text>规格</text><text>实发数量</text><text>退料数量</text><text>存储地点</text><text>状态</text>
              </view>
              <view v-for="(row, index) in materialIssueRows" :key="u9RowKey(row, index)" class="material-issue-row">
                <text>{{ row.doc_no || '--' }}</text><text>{{ formatU9Time(row.created_on) }}</text><text>{{ row.mo_no || '--' }}</text><text>{{ row.item_code || '--' }}</text><text>{{ row.item_name || '--' }}</text><text>{{ row.specs || '--' }}</text><text>{{ row.issued_qty || 0 }}</text><text>{{ row.recede_issued_qty || 0 }}</text><text>{{ row.warehouse_name || row.warehouse_code || '--' }}</text><text>{{ row.doc_state_label || row.doc_state || '--' }}</text>
              </view>
              <view v-if="!materialIssueRows.length" class="report-empty">该日期暂无领料记录</view>
            </scroll-view>
            <view v-else class="u9-full-table-wrap">
              <scroll-view class="u9-full-table" scroll-x :scroll-left="materialScrollLeft">
                <view class="u9-full-issue-row u9-full-head">
                  <text>单据状态</text><text>创建人</text><text>创建时间</text><text>审核人</text><text>审核时间</text><text>业务类型</text><text>单据类型</text><text>单据编号</text><text>料品料号</text><text>料品名称</text><text>料品规格</text><text>库存主单位</text><text>实发数量</text><text>累计退料数量</text><text>存储地点</text><text>生产订单号</text>
                </view>
                <view v-for="(row, index) in materialIssueRows" :key="u9RowKey(row, index)" class="u9-full-issue-row">
                  <text>{{ u9Value(row.doc_state_label || row.doc_state) }}</text><text>{{ u9Value(row.created_by) }}</text><text>{{ formatU9Time(row.created_on) }}</text><text>{{ u9Value(row.approve_by) }}</text><text>{{ formatU9Time(row.approve_on) }}</text><text>{{ u9Value(row.issue_type_label || row.issue_type) }}</text><text>{{ u9Value(row.issue_doc_type) }}</text><text>{{ u9Value(row.doc_no) }}</text><text>{{ u9Value(row.item_code) }}</text><text>{{ u9Value(row.item_name) }}</text><text>{{ u9Value(row.specs) }}</text><text>{{ u9Value(row.store_base_uom_code || row.store_base_uom) }}</text><text>{{ u9Value(row.issued_qty) }}</text><text>{{ u9Value(row.recede_issued_qty) }}</text><text>{{ u9Warehouse(row) }}</text><text>{{ u9Value(row.mo_no) }}</text>
                </view>
              </scroll-view>
              <slider class="u9-table-slider" :value="materialScrollPercent" :min="0" :max="100" :step="1" activeColor="#3563d9" backgroundColor="#d8dee8" block-color="#3563d9" block-size="16" @changing="onMaterialSlider" @change="onMaterialSlider" />
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.warehouseReceiptReport" class="u9-report">
            <view class="report-title-row">
              <view class="u9-title">{{ warehouseReceiptDate }} 入库记录</view>
              <view class="report-export" @tap.stop="exportWarehouseReceiptReport">导出Excel</view>
            </view>
            <view class="u9-summary">
              <text>单据 {{ warehouseReceiptCount }} 张</text>
              <text>实际入库 {{ warehouseReceiptQuantity }}</text>
            </view>
            <scroll-view v-if="false" class="u9-table" scroll-x>
              <view class="warehouse-receipt-row warehouse-receipt-head">
                <text>单号</text><text>创建时间</text><text>生产订单</text><text>生产线</text><text>料号</text><text>品名</text><text>料品描述</text><text>规格</text><text>实际入库</text><text>存储地点</text><text>状态</text>
              </view>
              <view v-for="(row, index) in warehouseReceiptRows" :key="u9RowKey(row, index)" class="warehouse-receipt-row">
                <text>{{ row.doc_no || '--' }}</text><text>{{ formatU9Time(row.created_on) }}</text><text>{{ row.mo_no || '--' }}</text><text>{{ row.production_line_name || row.production_line || '--' }}</text><text>{{ row.item_code || '--' }}</text><text>{{ row.item_name || '--' }}</text><text>{{ row.item_description || '--' }}</text><text>{{ row.specs || '--' }}</text><text>{{ row.received_qty || 0 }}</text><text>{{ row.warehouse_name || row.warehouse_code || '--' }}</text><text>{{ row.doc_state_label || row.doc_state || '--' }}</text>
              </view>
              <view v-if="!warehouseReceiptRows.length" class="report-empty">该日期暂无入库记录</view>
            </scroll-view>
            <view v-else class="u9-full-table-wrap">
              <scroll-view class="u9-full-table" scroll-x :scroll-left="receiptScrollLeft">
                <view class="u9-full-receipt-row u9-full-head">
                  <text>业务类型</text><text>创建人</text><text>创建时间</text><text>仓库确认人</text><text>确认时间</text><text>单号</text><text>收发类型</text><text>单据状态</text><text>生产订单</text><text>产品类型</text><text>生产线</text><text>料号</text><text>料品规格</text><text>料品描述</text><text>品名</text><text>存储地点</text><text>库存类型</text><text>实际入库数量</text><text>生产单位</text><text>备注</text>
                </view>
                <view v-for="(row, index) in warehouseReceiptRows" :key="u9RowKey(row, index)" class="u9-full-receipt-row">
                  <text>{{ u9Value(row.rcv_rpt_doc_type) }}</text><text>{{ u9Value(row.created_by) }}</text><text>{{ formatU9Time(row.created_on) }}</text><text>{{ u9Value(row.approve_by) }}</text><text>{{ formatU9Time(row.approve_on) }}</text><text>{{ u9Value(row.doc_no) }}</text><text>{{ u9Value(row.direction_label || row.direction) }}</text><text>{{ u9Value(row.doc_state_label || row.doc_state) }}</text><text>{{ u9Value(row.mo_no) }}</text><text>{{ u9Value(row.output_type_label || row.output_type) }}</text><text>{{ u9Value(row.production_line_name || row.production_line_code || row.production_line) }}</text><text>{{ u9Value(row.item_code) }}</text><text>{{ u9Value(row.specs) }}</text><text>{{ u9Value(row.item_description) }}</text><text>{{ u9Value(row.item_name) }}</text><text>{{ u9Warehouse(row) }}</text><text>{{ u9Value(row.storage_type_label || row.storage_type) }}</text><text>{{ u9Value(row.received_qty) }}</text><text>{{ u9Value(row.product_uom_code || row.product_uom) }}</text><text>{{ u9Value(row.remark) }}</text>
                </view>
              </scroll-view>
              <slider class="u9-table-slider" :value="receiptScrollPercent" :min="0" :max="100" :step="1" activeColor="#3563d9" backgroundColor="#d8dee8" block-color="#3563d9" block-size="16" @changing="onReceiptSlider" @change="onReceiptSlider" />
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.pendingConfirmation" class="confirm-box">
            <view class="confirm-title">{{ msg.pendingConfirmation.title || '确认修改' }}</view>
            <view class="confirm-desc">{{ msg.pendingConfirmation.description }}</view>
            <view class="confirm-btn" @tap="onConfirm">{{ msg.pendingConfirmation.action_label || '确认修改' }}</view>
          </view>

          <view v-if="msg.status === 'done' && msg.content" class="actions">
            <view v-if="msg.uiAction && msg.uiAction.name !== 'open_report_dialogs'" class="act" @tap="onOpenUiAction">{{ uiActionLabel }}</view>
            <view class="act" @tap="onCopy">复制</view>
          </view>
        </block>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import DataCard from './DataCard.vue'
import { downloadBackendTableExcel, updateBackendPersonCoefficients, writeOffBackendDefect } from '../api/agentback'
import { getCurrentUser } from '../store/userStore'
import { groupWorkerWageRows, formatWorkerWageTime, workerWageLabel } from '../utils/workerWageReport'

const props = defineProps({
  msg: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['copy', 'copy-to-input', 'confirm', 'open'])
const materialScrollPercent = ref(0)
const materialScrollLeft = ref(0)
const receiptScrollPercent = ref(0)
const receiptScrollLeft = ref(0)
const latestTaskEvent = computed(() => {
  const events = Array.isArray(props.msg.taskEvents) ? props.msg.taskEvents : []
  return [...events]
    .filter(Boolean)
    .sort((left, right) => Number(left.sequence || 0) - Number(right.sequence || 0))
    .pop() || null
})
const taskProgressLabel = computed(() => {
  const phase = String(latestTaskEvent.value?.phase || '')
  const labels = {
    understand: '正在理解问题',
    planning: '正在制定任务计划',
    plan: '正在制定任务计划',
    step: '正在执行任务步骤',
    action: '正在选择业务工具',
    preflight: '正在核对执行条件',
    tool: '正在查询业务数据',
    observation: '正在整理查询结果',
    replan: '正在补充任务计划',
    review: '正在核对分析证据',
    compose: '正在生成分析结论'
  }
  return labels[phase] || ''
})
const systemMessageLabel = computed(() => {
  if (props.msg.status === 'thinking') return taskProgressLabel.value || '系统处理中'
  if (props.msg.status === 'streaming') return taskProgressLabel.value || '系统回复中'
  if (props.msg.pendingConfirmation) return '系统提示'
  return '系统已完成'
})
// A report is the useful result of a tool call.  Do not show a stale agent
// planning/error sentence above it when the same message already contains a
// rendered report (for example, a defect report returned with a failed plan
// summary).
const hasRichReport = computed(() => {
  const message = props.msg || {}
  return !!(
    message.productionReport
    || message.productionPlanReport
    || message.attendanceReport
    || message.defectReport
    || message.payrollReport
    || message.workerWageReport
    || message.shiftProfitLossReport
    || message.personalWageReport
    || message.coefficientReport
    || message.auditReport
    || message.shiftSettlementReport
    || message.materialIssueReport
    || message.warehouseReceiptReport
    || (Array.isArray(message.cards) && message.cards.length)
  )
})
const showNarrativeWithReport = computed(() => {
  if (!hasRichReport.value || !String(props.msg.content || '').trim()) return false
  return (Array.isArray(props.msg.taskEvents) ? props.msg.taskEvents : []).some((event) => {
    const goal = event && event.detail && event.detail.task_goal
    return !!(goal && (goal.analysis_required || goal.answer_mode === 'analysis'))
  })
})
const uiActionLabel = computed(() => '打开页面')

const reportRows = computed(() => {
  const rows = props.msg.productionReport && props.msg.productionReport.rows
  return Array.isArray(rows) ? rows : []
})

const shiftProfitLossReport = computed(() => props.msg.shiftProfitLossReport || {})
const shiftProfitLossDateLabel = computed(() => {
  const report = shiftProfitLossReport.value
  return report.start_date && report.end_date && report.start_date !== report.end_date
    ? `${report.start_date} 至 ${report.end_date}`
    : (report.start_date || report.end_date || '今日')
})
function shiftProfitLossLineCode(value) {
  return String(value || '').trim().toUpperCase().replace(/^LINE-/, '')
}
function emptyShiftProfitLossSummary(lineCode) {
  return {
    line_code: lineCode,
    line_name: `${lineCode}线`,
    staff_count: 0,
    employee_wages: 0,
    planned_quantity: 0,
    planned_hours: 0,
    standard_completion_hours: 0,
    production_hours: 0,
    total_quantity: 0,
    total_output_value: 0,
    total_labor_cost: 0,
    total_profit_loss: 0,
    processing_defect_quantity: 0,
    remarks: ''
  }
}
function mergeShiftProfitLossSummaries(lineCode, summaries) {
  const merged = emptyShiftProfitLossSummary(lineCode)
  const remarks = new Set()
  summaries.forEach((summary) => {
    merged.line_name = summary.line_name || merged.line_name
    merged.staff_count += Number(summary.staff_count || 0)
    merged.employee_wages += Number(summary.employee_wages || 0)
    merged.planned_quantity += Number(summary.planned_quantity || 0)
    merged.planned_hours += Number(summary.planned_hours || 0)
    merged.standard_completion_hours += Number(summary.standard_completion_hours || 0)
    merged.production_hours += Number(summary.production_hours || 0)
    merged.total_quantity += Number(summary.total_quantity || 0)
    merged.total_output_value += Number(summary.total_output_value || 0)
    merged.total_labor_cost += Number(summary.total_labor_cost || 0)
    merged.total_profit_loss += Number(summary.total_profit_loss || 0)
    merged.processing_defect_quantity += Number(summary.processing_defect_quantity || 0)
    if (summary.remarks) remarks.add(String(summary.remarks))
  })
  merged.remarks = [...remarks].join('；')
  return merged
}
const shiftProfitLossLineGroups = computed(() => {
  const report = shiftProfitLossReport.value
  const summaryByCode = new Map()
  const rowsByCode = new Map()
  const lineNames = new Map()
  ;(report.line_summaries || []).forEach((summary) => {
    const code = shiftProfitLossLineCode(summary.line_code) || String(summary.line_name || '未分配产线')
    if (!summaryByCode.has(code)) summaryByCode.set(code, [])
    summaryByCode.get(code).push(summary)
    lineNames.set(code, summary.line_name || `${code}线`)
  })
  ;(report.rows || []).forEach((row) => {
    const code = shiftProfitLossLineCode(row.line_code) || String(row.line_name || '未分配产线')
    if (!rowsByCode.has(code)) rowsByCode.set(code, [])
    rowsByCode.get(code).push(row)
    lineNames.set(code, row.line_name || `${code}线`)
  })
  const codes = [...new Set([...summaryByCode.keys(), ...rowsByCode.keys()])].sort((left, right) => {
    const order = (code) => lineNames.get(code) === '全部产线' ? 2 : (['A', 'B'].indexOf(code) < 0 ? 99 : ['A', 'B'].indexOf(code))
    return order(left) - order(right) || String(lineNames.get(left) || left).localeCompare(String(lineNames.get(right) || right), 'zh-CN')
  })
  return codes.map((code) => {
    const sourceSummaries = summaryByCode.get(code) || []
    const summary = mergeShiftProfitLossSummaries(code, sourceSummaries)
    summary.line_name = lineNames.get(code) || summary.line_name
    const summaryByDate = new Map(sourceSummaries.map((item) => [String(item.work_date || ''), item]))
    const sourceRows = rowsByCode.get(code) || []
    const rows = sourceRows.map((row, index) => ({
      ...row,
      key: `${code}-${row.work_date || ''}-${row.product_code || ''}-${index}`,
      staff_count: Number(summaryByDate.get(String(row.work_date || ''))?.staff_count ?? row.staff_count ?? 0),
      employee_wages: Number(summaryByDate.get(String(row.work_date || ''))?.employee_wages || 0),
      production_hours: Number(row.production_hours || 0),
      firstInLine: index === 0 || sourceRows[index - 1]?.work_date !== row.work_date
    }))
    const lineLabel = lineNames.get(code) || `${code}线`
    return { key: code, line_label: lineLabel, isAllLines: lineLabel === '全部产线', summary, rows, hasData: sourceSummaries.length > 0 || rows.length > 0 }
  }).filter((group) => group.hasData)
})
const shiftProfitLossFactoryRows = computed(() => {
  const groups = shiftProfitLossLineGroups.value
  const report = shiftProfitLossReport.value
  const totalPeople = groups.reduce((total, group) => total + Number(group.summary.staff_count || 0), 0)
  const defectRate = (summary) => summary.total_quantity ? `${reportMoney(Number(summary.processing_defect_quantity || 0) * 100 / Number(summary.total_quantity))}%` : '0.00%'
  const allLinesWages = groups
    .filter((group) => group.isAllLines)
    .reduce((total, group) => total + Number(group.summary.employee_wages || 0), 0)
  return [
    { label: '总产量（件）', value: (summary) => String(summary.total_quantity || 0), total: String(report.total_quantity || 0) },
    { label: '总产值（元）', value: (summary) => reportMoney(summary.total_output_value), total: reportMoney(report.total_output_value) },
    { label: '人员数量', value: (summary) => String(summary.staff_count || 0), total: String(totalPeople) },
    { label: '人员工资（元）', value: (summary) => reportMoney(summary.employee_wages), total: `${reportMoney(report.total_labor_cost)}元（含辅工、主管 ${reportMoney(allLinesWages)}元）` },
    { label: '生产时间（h）', value: (summary) => reportHours(summary.production_hours), total: reportHours(groups.reduce((total, group) => total + Number(group.summary.production_hours || 0), 0)) },
    { label: '当日盈亏（元）', value: (summary) => reportSignedMoney(summary.total_profit_loss), total: reportSignedMoney(report.total_profit_loss), isProfit: true },
    { label: '不良率', value: (summary) => `${summary.processing_defect_quantity || 0}件（${defectRate(summary)}）`, total: `${report.total_processing_defect_quantity || 0}件（${reportMoney(report.defect_rate)}%）` }
  ]
})

const reportProductRows = computed(() => {
  const rows = props.msg.productionReport && props.msg.productionReport.product_rows
  return Array.isArray(rows) ? rows : []
})

const reportTotal = computed(() => {
  const report = props.msg.productionReport || {}
  return report.total_quantity == null ? (report.total_count || 0) : report.total_quantity
})

const reportDate = computed(() => {
  const report = props.msg.productionReport || {}
  if (report.start_date && report.end_date && report.start_date !== report.end_date) {
    return `${report.start_date} 至 ${report.end_date}`
  }
  return report.work_date || report.start_date || '累计'
})

const productionReportMeta = computed(() => `${reportDate.value} · 共 ${reportTotal.value} 件`)
const productionReportTitle = computed(() => `${reportDate.value}产量报表`)
const reportLineScope = computed(() => {
  const report = props.msg.productionReport || {}
  if (report.requested_line_name) return report.requested_line_name
  return report.requested_line_id != null ? '指定产线' : '三条产线'
})
const productionDisplayRows = computed(() => {
  const report = props.msg.productionReport || {}
  const isRange = report.scope === 'range'
    || (report.start_date && report.end_date && report.start_date !== report.end_date)
  const fallbackDate = report.work_date || (isRange ? report.start_date : '累计') || '--'
  const summaries = isRange && Array.isArray(report.daily_rows) && report.daily_rows.length
    ? report.daily_rows
    : reportRows.value
  const productRowsByLine = new Map()
  reportProductRows.value.forEach((row) => {
    const key = `${row.work_date || fallbackDate}|${row.line_id || ''}`
    const rows = productRowsByLine.get(key) || []
    rows.push(row)
    productRowsByLine.set(key, rows)
  })
  const rows = []
  summaries.forEach((line) => {
    const lineName = line.line_name || line.line_code || '--'
    const workDate = line.work_date || fallbackDate
    ;(productRowsByLine.get(`${workDate}|${line.line_id || ''}`) || []).forEach((product, index) => {
      rows.push({
        key: `product-${workDate}-${line.line_id || line.line_code}-${product.product_code || index}-${index}`,
        workDate,
        lineName,
        productCode: product.product_code || '--',
        productName: product.product_name || '未关联产品',
        shiftName: product.shift_name || (product.shift_id ? `班次${product.shift_id}` : '--'),
        quantity: Number(product.quantity || 0),
        isLineTotal: false
      })
    })
    rows.push({
      key: `total-${workDate}-${line.line_id || line.line_code}`,
      workDate,
      lineName,
      productCode: '产线汇总',
      productName: '--',
      shiftName: '--',
      quantity: Number(line.quantity || 0),
      isLineTotal: true
    })
  })
  return rows
})
const personalWageReport = computed(() => props.msg.personalWageReport || {})
const personalWageRows = computed(() => {
  const rows = personalWageReport.value.work_rows
  return Array.isArray(rows) ? rows : []
})
const personalWageIsRange = computed(() => personalWageReport.value.summary_scope === 'range')
const personalWageDateLabel = computed(() => {
  const report = personalWageReport.value
  if (personalWageIsRange.value) {
    return `${report.start_date || '--'} 至 ${report.end_date || '--'}`
  }
  return report.work_date || '今日'
})
const personalWageMeta = computed(() => {
  const report = personalWageReport.value
  const lineName = report.line_name || report.line_code || '--'
  const coefficient = formatCoefficient(report.coefficient == null ? 1 : report.coefficient)
  const name = String(report.person_name || '').trim()
  const account = String(report.account || '').trim()
  const personLabel = account && name && account === name ? account : (name || account || '--')
  return `${personLabel} · ${lineName} · 工资系数 ${coefficient}`
})
const personalWageTotal = computed(() => personalWageReport.value.calculated_amount || 0)
const workerWageReport = computed(() => props.msg.workerWageReport || {})
const workerWageRows = computed(() => groupWorkerWageRows(workerWageReport.value.rows))
const workerWageDateLabel = computed(() => {
  const report = workerWageReport.value
  return report.start_date && report.end_date && report.start_date !== report.end_date
    ? `${report.start_date} 至 ${report.end_date}`
    : (report.work_date || '今日')
})
const workerWagePeopleCount = computed(() => workerWageReport.value.total_people_count || 0)
const workerWageTotal = computed(() => workerWageReport.value.total_calculated_amount || 0)
const workerWageHasSettledRows = computed(() => workerWageRows.value.some((row) => row.settled))
const workerWageTotalValue = computed(() => workerWageHasSettledRows.value
  ? `${formatWageMoney(workerWageTotal.value)} 元` : '当前班次未结算')
const workerWageTotalLabel = computed(() => workerWageHasSettledRows.value
  ? `${workerWageReport.value.settled ? '总体' : '已结算'}汇总 ${workerWageTotalValue.value}`
  : workerWageTotalValue.value)
const planReportRows = computed(() => {
  const rows = props.msg.productionPlanReport && props.msg.productionPlanReport.rows
  return Array.isArray(rows) ? rows : []
})
function planLineName(row) {
  const name = String(row?.line_name || '').trim()
  if (name && !/未知产线|未分配产线/.test(name)) return name
  const directCode = String(row?.line_code || '').trim().toUpperCase().replace(/^LINE-/, '')
  if (/^[A-Z]$/.test(directCode)) return `${directCode}产线`
  const parts = String(row?.external_id || '').split('|')
  const batchCode = String(parts[1] || '').trim().toUpperCase().replace(/^LINE-/, '')
  return /^[A-Z]$/.test(batchCode) ? `${batchCode}产线` : (name || '--')
}
function planShiftLabel(row) {
  const snapshot = String(row?.external_id || '').match(/(?:^|\|)SHIFTTIME(\d{4})(\d{4})(?:\||$)/i)
  if (snapshot) return `${snapshot[1].slice(0, 2)}:${snapshot[1].slice(2)}-${snapshot[2].slice(0, 2)}:${snapshot[2].slice(2)}`
  const label = String(row?.shift_label || '')
  const labelTime = label.match(/(\d{1,2}:\d{2})\s*[-至]\s*(\d{1,2}:\d{2})/)
  if (labelTime) return `${labelTime[1].padStart(5, '0')}-${labelTime[2].padStart(5, '0')}`
  const starts = String(row?.shift_start || '').slice(0, 5)
  const ends = String(row?.shift_end || '').slice(0, 5)
  if (/^\d{2}:\d{2}$/.test(starts) && /^\d{2}:\d{2}$/.test(ends)) return `${starts}-${ends}`
  return (row?.shift_name || row?.shift_id || row?.shift) ? String(row.shift_name || row.shift || `班次${row.shift_id}`) : '--'
}
function planDeliveryLabel(row) {
  const externalId = String(row?.external_id || '')
  const delivery = externalId.match(/(?:^|\|)DELIVERY(\d{8})(\d{4})(?:\||$)/i)
  if (delivery) {
    const date = `${delivery[1].slice(0, 4)}-${delivery[1].slice(4, 6)}-${delivery[1].slice(6, 8)}`
    return `${date} ${delivery[2].slice(0, 2)}:${delivery[2].slice(2)}`
  }
  const oldTime = externalId.match(/(?:^|\|)DUE(\d{4})(?:\||$)/i)
  if (oldTime) return `${row?.due_date || '--'} ${oldTime[1].slice(0, 2)}:${oldTime[1].slice(2)}`
  return row?.due_date || '--'
}
function planProgressStatus(row) {
  const planned = Number(row?.planned_quantity || 0)
  const completed = Number(row?.completed_quantity || 0)
  if (planned > 0 && completed >= planned) return 'completed'
  if (completed > 0) return 'in_progress'
  return 'pending'
}
function planProgressLabel(row) {
  return {
    pending: '待排产',
    in_progress: '排产中',
    completed: '已完成'
  }[planProgressStatus(row)]
}
const planReportDate = computed(() => {
  const report = props.msg.productionPlanReport || {}
  return report.start_date && report.end_date && report.start_date !== report.end_date
    ? `${report.start_date} 至 ${report.end_date}`
    : (report.work_date || report.start_date || '今日')
})
const planReportDeliveryLabel = computed(() => {
  const labels = [...new Set(planReportRows.value.map(planDeliveryLabel).filter((label) => label && label !== '--'))]
  return labels.length ? labels.join('、') : '--'
})
const planReportTotal = computed(() => props.msg.productionPlanReport?.total_planned_quantity || 0)
const planReportCompleted = computed(() => props.msg.productionPlanReport?.total_completed_quantity || 0)
const payrollRows = computed(() => {
  const rows = props.msg.payrollReport && props.msg.payrollReport.rows
  return Array.isArray(rows) ? rows : []
})
const payrollSettlementTitle = computed(() => {
  const names = [...new Set((props.msg.payrollReport?.shifts || []).map((shift) => String(shift.shift_name || '').trim()).filter(Boolean))]
  return names.length ? `${names.join('、')}结算` : '班次结算'
})
const payrollSettlementPeriods = computed(() => (props.msg.payrollReport?.shifts || []).flatMap((shift, index) => {
  if (!shift.opened_at || !shift.finalizes_at) return []
  const start = formatSettlementTime(shift.opened_at)
  const end = formatSettlementTime(shift.finalizes_at)
  const endLabel = start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end
  return [{ key: `${shift.shift_id || index}-${shift.work_date || ''}`, label: `班次结算时间：${start} - ${endLabel}` }]
}))
const payrollExceptionEntries = computed(() => Array.isArray(props.msg.payrollReport?.exception_report_entries) ? props.msg.payrollReport.exception_report_entries : [])
const payrollLineSummaries = computed(() => {
  const lines = props.msg.payrollReport && props.msg.payrollReport.line_summaries
  return Array.isArray(lines) ? lines : []
})
const coefficientRows = computed(() => {
  const rows = props.msg.coefficientReport && props.msg.coefficientReport.records
  return Array.isArray(rows) ? rows : []
})
const coefficientDrafts = ref({})
const coefficientReportDate = computed(() => {
  const report = props.msg.coefficientReport || {}
  return report.start_date === report.end_date
    ? (report.start_date || '今日')
    : `${report.start_date || '--'} 至 ${report.end_date || '--'}`
})
const coefficientReportScope = computed(() => {
  const report = props.msg.coefficientReport || {}
  const scopes = []
  if (report.requested_line_name) scopes.push(report.requested_line_name)
  else scopes.push('A、B、C产线')
  if (report.requested_name) scopes.push(report.requested_name)
  return scopes.join(' · ')
})
function coefficientRowKey(row) {
  return `${row.work_date || 'date'}-${row.line_id || 'line'}-${row.person_id || row.person_name}-${row.effective_coefficient}`
}
function formatCoefficient(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(1) : '--'
}
function formatCoefficientCheckIn(value) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '--'
}
function coefficientWorkstation(row) {
  return row.workstation_name || row.workstation || row.default_workstation_name || row.default_workstation || '--'
}
function coefficientDraftKey(row, field) {
  return `${coefficientRowKey(row)}:${field}`
}
function coefficientInputValue(row, field) {
  const key = coefficientDraftKey(row, field)
  if (coefficientDrafts.value[key] !== undefined) return coefficientDrafts.value[key]
  const source = field === 'today' ? (row.today_coefficient ?? row.effective_coefficient) : row.default_coefficient
  const number = Number(source)
  return Number.isFinite(number) ? number.toFixed(1) : ''
}
function onCoefficientInput(row, field, event) {
  coefficientDrafts.value[coefficientDraftKey(row, field)] = String(event?.detail?.value ?? event?.target?.value ?? '')
}
async function saveCoefficient(row, field) {
  const key = coefficientDraftKey(row, field)
  const raw = coefficientDrafts.value[key]
  if (raw === undefined) return
  const value = Number(String(raw).trim())
  if (!Number.isFinite(value) || value < 0) {
    delete coefficientDrafts.value[key]
    uni.showToast({ title: '系数必须是非负数字', icon: 'none' })
    return
  }
  try {
    const payload = field === 'today' ? { todayCoefficient: value } : { defaultCoefficient: value }
    const savedPerson = await updateBackendPersonCoefficients(row.person_id, payload)
    if (field === 'today') {
      row.today_coefficient = value
      row.effective_coefficient = value
    } else {
      row.default_coefficient = savedPerson?.default_coefficient ?? value
      if (savedPerson?.today_coefficient != null && savedPerson.today_coefficient_date === row.work_date) {
        row.today_coefficient = savedPerson.today_coefficient
        row.effective_coefficient = savedPerson.today_coefficient
      }
    }
    delete coefficientDrafts.value[key]
    uni.showToast({ title: '系数已保存', icon: 'success' })
  } catch (error) {
    delete coefficientDrafts.value[key]
    uni.showToast({ title: error?.message || '系数保存失败', icon: 'none' })
  }
}
function payrollRowsForLine(lineId) {
  return payrollRows.value.filter((row) => row.line_id === lineId)
}
function payrollRowKey(row) {
  return `${row.line_id || 'line'}-${row.person_id || 'person'}-${row.shift_id || 'day'}-${row.output_quantity || 0}`
}
function personalWageRowKey(row, index) {
  return `${row.work_date || 'date'}-${row.product_id || row.product_code || 'product'}-${index}`
}
function workerWageRowKey(row) {
  return row.key
}
function personalWagePersonLabel(row) {
  const account = String(row.account || '').trim()
  return account || '--'
}
function personalWageWorkpieceLabel(row) {
  return row.product_name || '未关联产品'
}
function formatWageMoney(value) {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}
const settlementRows = computed(() => {
  const rows = props.msg.shiftSettlementReport && props.msg.shiftSettlementReport.rows
  return Array.isArray(rows) ? rows : []
})
const settlementPeriods = computed(() => {
  const seen = new Set()
  return settlementRows.value.flatMap((row) => {
    const key = `${row.shift_id}-${row.work_date}`
    if (seen.has(key) || !row.shift_started_at || !row.settlement_deadline_at) return []
    seen.add(key)
    const start = formatSettlementTime(row.shift_started_at)
    const end = formatSettlementTime(row.settlement_deadline_at)
    const endLabel = start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end
    return [{ key, label: `班次结算时间：${start} - ${endLabel}` }]
  })
})
const settlementAllocationRows = computed(() => {
  const rows = props.msg.shiftSettlementReport && props.msg.shiftSettlementReport.allocation_rows
  return Array.isArray(rows) ? rows : []
})
const materialIssueRows = computed(() => {
  const rows = props.msg.materialIssueReport && props.msg.materialIssueReport.rows
  return Array.isArray(rows) ? rows : []
})
const materialIssueDate = computed(() => props.msg.materialIssueReport?.work_date || '今天')
const materialIssueCount = computed(() => props.msg.materialIssueReport?.record_count ?? materialIssueRows.value.length)
const materialIssueQuantity = computed(() => props.msg.materialIssueReport?.total_issued_quantity ?? 0)
const warehouseReceiptRows = computed(() => {
  const rows = props.msg.warehouseReceiptReport && props.msg.warehouseReceiptReport.rows
  return Array.isArray(rows) ? rows : []
})
const warehouseReceiptDate = computed(() => props.msg.warehouseReceiptReport?.work_date || '今天')
const warehouseReceiptCount = computed(() => props.msg.warehouseReceiptReport?.record_count ?? warehouseReceiptRows.value.length)
const warehouseReceiptQuantity = computed(() => props.msg.warehouseReceiptReport?.total_received_quantity ?? 0)
function settlementAllocationKey(row) {
  return `${row.settlement_id || 'settlement'}-${row.line_id || 'line'}-${row.person_id || 'person'}`
}
const DEFECT_CATEGORY_NAMES = ['压伤', '划伤', '掉漆', '原材不良', '其他']

function normalizeDefectCategory(value) {
  const category = String(value || '').trim()
  return DEFECT_CATEGORY_NAMES.includes(category) ? category : '其他'
}

function parseDefectTime(value) {
  if (!value) return null
  const text = String(value).trim().replace(' ', 'T')
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : `${text}Z`
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function defectBusinessDate(value) {
  const parsed = parseDefectTime(value)
  if (!parsed) return 'unknown'
  let chinaTime = parsed.getTime() + 8 * 60 * 60 * 1000
  if (new Date(chinaTime).getUTCHours() < 8) chinaTime -= 24 * 60 * 60 * 1000
  return new Date(chinaTime).toISOString().slice(0, 10)
}

function prepareDefectRows(rows) {
  const prepared = rows.filter(Boolean).map((row) => ({
    ...row,
    category_name: normalizeDefectCategory(row.category_name)
  }))
  if (prepared.every((row) => Number(row.display_number) > 0)) return prepared

  const counters = new Map()
  const ordered = [...prepared].sort((left, right) => {
    const leftTime = parseDefectTime(left.recorded_at)?.getTime() || 0
    const rightTime = parseDefectTime(right.recorded_at)?.getTime() || 0
    return leftTime - rightTime || Number(left.id || 0) - Number(right.id || 0)
  })
  ordered.forEach((row) => {
    const workDate = defectBusinessDate(row.recorded_at)
    const nextNumber = (counters.get(workDate) || 0) + 1
    counters.set(workDate, nextNumber)
    row.display_number = nextNumber
  })
  return prepared
}

const defectReportRows = computed(() => {
  const report = props.msg.defectReport || {}
  let rows = report.records || report.rows
  if (!Array.isArray(rows)) {
    rows = [...(report.processing_records || []), ...(report.incoming_records || [])]
  }
  return prepareDefectRows((Array.isArray(rows) ? rows : []).filter((row) => defectLineKey(row)))
})
const defectProcessingRecords = computed(() => defectRecordsByKind('processing'))
const defectIncomingRecords = computed(() => defectRecordsByKind('incoming'))
const defectProcessingTotal = computed(() => sumDefectRecords(defectProcessingRecords.value))
const defectIncomingTotal = computed(() => sumDefectRecords(defectIncomingRecords.value))
const defectOpenRecords = computed(() => [...defectProcessingRecords.value, ...defectIncomingRecords.value].filter((row) => Number(row.remaining_quantity || 0) > 0))
const defectCanWriteOff = computed(() => {
  const role = getCurrentUser()?.role
  return !!(
    props.msg.defectReport?.can_write_off
    && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(role)
  )
})
function defectLineKey(row) {
  const values = [row?.line_code, row?.line_name].map((value) => String(value || '').trim().toUpperCase().replace(/^LINE[-_ ]?/, '').replace(/(?:产线|线)$/, ''))
  const key = values.find((value) => value === 'A' || value === 'B' || value === 'L1' || value === 'L2')
  return key === 'L1' ? 'A' : key === 'L2' ? 'B' : key || ''
}

function groupDefectRecordsByCategory(records) {
  return DEFECT_CATEGORY_NAMES.map((name) => {
    const matching = records.filter((row) => normalizeDefectCategory(row.category_name) === name)
    const aRecords = matching.filter((row) => defectLineKey(row) === 'A')
    const bRecords = matching.filter((row) => defectLineKey(row) === 'B')
    const aTotal = sumDefectRecords(aRecords)
    const bTotal = sumDefectRecords(bRecords)
    return { name, aTotal, bTotal, total: aTotal + bTotal, records: matching }
  })
}

const defectTables = computed(() => [
  { kind: 'processing', title: '加工不良品', records: defectProcessingRecords.value, total: defectProcessingTotal.value },
  { kind: 'incoming', title: '来件不良品', records: defectIncomingRecords.value, total: defectIncomingTotal.value }
].filter((table) => !props.msg.defectReport?.kind || props.msg.defectReport.kind === table.kind).map((table) => ({
  ...table,
  categoryGroups: groupDefectRecordsByCategory(table.records)
})))
const attendanceReportRows = computed(() => {
  const rows = props.msg.attendanceReport && props.msg.attendanceReport.records
  return Array.isArray(rows)
    ? rows.filter((row) => row && String(row.check_in_at || '').trim())
    : []
})
const attendanceReportDate = computed(() => {
  const report = props.msg.attendanceReport || {}
  if (report.scope === 'range') return `${report.start_date || '--'} 至 ${report.end_date || '--'}`
  return report.work_date || report.start_date || '今日'
})
const attendanceReportTotal = computed(() => props.msg.attendanceReport?.total_attendance_count || 0)
const attendanceLineSummaries = computed(() => {
  const rows = props.msg.attendanceReport && props.msg.attendanceReport.line_summaries
  return Array.isArray(rows) ? rows : []
})
const attendanceLineSummary = computed(() => attendanceLineSummaries.value
  .map((row) => `${row.line_name || row.line_code || '--'} ${row.attendance_count || 0} 人`)
  .join('；') || '暂无出勤')
const attendanceTotalLabel = computed(() => props.msg.attendanceReport?.scope === 'range'
  ? `累计出勤 ${attendanceReportTotal.value} 人次`
  : `共出勤 ${attendanceReportTotal.value} 人`)
const attendanceSummaryLabel = computed(() => props.msg.attendanceReport?.scope === 'range'
  ? `日期范围累计出勤 ${attendanceReportTotal.value} 人次`
  : `三条产线共出勤 ${attendanceReportTotal.value} 人`)
const defectReportDate = computed(() => {
  const report = props.msg.defectReport || {}
  if (report.scope === 'range') return `${report.start_date || '--'} 至 ${report.end_date || '--'}`
  return report.work_date || report.start_date || '今日'
})
const defectReportTotal = computed(() => props.msg.defectReport?.total_defect_quantity || 0)
const defectRecordCount = computed(() => defectTables.value.reduce((sum, table) => sum + table.records.length, 0))
const auditRows = computed(() => Array.isArray(props.msg.auditReport?.records) ? props.msg.auditReport.records : [])

function formatSettlementTime(value) {
  if (!value) return '--'
  const text = String(value)
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return text.replace('T', ' ').slice(0, 16)
  const timestamp = Date.parse(text)
  if (!Number.isFinite(timestamp)) return '--'
  return new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ')
}

function settlementLineLabel(row) {
  const value = String(row && (row.line_code || row.line_name) || '').trim()
  const match = value.toUpperCase().match(/^(?:LINE-)?([ABC])$/)
    || value.toUpperCase().match(/^产线([ABC])$/)
    || value.toUpperCase().match(/^([ABC])产线$/)
  return match ? `${match[1]}产线` : (value || '--')
}

function formatU9Time(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '--'
}

function u9RowKey(row, index) {
  return `${row.doc_no || 'doc'}-${row.item_code || 'item'}-${row.created_on || 'time'}-${index}`
}

function u9Value(value) {
  return value == null || value === '' ? '--' : String(value)
}

function u9Warehouse(row) {
  const code = u9Value(row.warehouse_code)
  const name = u9Value(row.warehouse_name)
  if (code === '--') return name
  return name === '--' ? code : `${code} / ${name}`
}

function formatAuditTime(value) { return value ? String(value).replace('T', ' ').slice(0, 19) : '--' }
function auditAction(value) { return ({ create: '新增', update: '修改', delete: '删除', system: '系统处理' }[value] || value || '操作') }
function auditValue(value) {
  if (value == null) return '--'
  try { return JSON.stringify(value) } catch (error) { return String(value) }
}

function setU9Scroll(event, percent, left) {
  const value = Number(event && event.detail && event.detail.value) || 0
  percent.value = value
  left.value = value * 20
}

function onMaterialSlider(event) {
  setU9Scroll(event, materialScrollPercent, materialScrollLeft)
}

function onReceiptSlider(event) {
  setU9Scroll(event, receiptScrollPercent, receiptScrollLeft)
}

async function exportTable(title, headers, rows) {
  if (!rows.length) {
    uni.showToast({ title: '暂无可导出的报表数据', icon: 'none' })
    return
  }
  uni.showLoading({ title: '正在生成Excel' })
  try {
    const filePath = await downloadBackendTableExcel({ title, headers, rows })
    await new Promise((resolve, reject) => {
      uni.openDocument({ filePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  } catch (error) {
    uni.showToast({ title: error.message || 'Excel导出失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

function reportMoney(value) {
  if (value === '' || value === '-') return value
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

function reportSignedMoney(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number) || number === 0) return '0.00'
  return `${number > 0 ? '+' : ''}${number.toFixed(2)}`
}

function reportHours(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

function profitClass(value) {
  return Number(value || 0) < 0 ? 'profit-negative' : 'profit-positive'
}

function exportShiftProfitLossReport() {
  const headers = ['产线', '产品编号', '计划件数', '完工件数', '产品单价(元)', '产值(元)', '人员数量', '员工工资(元)', '分摊人工成本(元)', '计划工时(h)', '完工标准工时(h)', '生产时间(h)', '盈亏(元)', '不良品', '备注']
  const rows = []
  shiftProfitLossLineGroups.value.forEach((group) => {
    rows.push([`${group.line_label}（${shiftProfitLossDateLabel.value}）`])
    group.rows.forEach((row) => rows.push([
      group.line_label,
      row.product_code,
      Number(row.planned_quantity || 0),
      row.quantity,
      reportMoney(row.product_unit_price),
      reportMoney(row.output_value),
      row.firstInLine ? row.staff_count : '',
      row.firstInLine ? reportMoney(row.employee_wages) : '',
      reportMoney(row.allocated_labor_cost),
      reportHours(row.planned_hours),
      reportHours(row.standard_completion_hours),
      reportHours(row.production_hours),
      reportSignedMoney(row.profit_loss),
      Number(row.processing_defect_quantity || 0),
      row.remarks || ''
    ]))
    rows.push([
      group.isAllLines ? '全部产线' : `${group.line_label}合计`, '', group.isAllLines ? '' : group.summary.planned_quantity,
      group.isAllLines ? '' : group.summary.total_quantity, '', group.isAllLines ? '' : reportMoney(group.summary.total_output_value),
      group.summary.staff_count, reportMoney(group.summary.employee_wages), group.isAllLines ? '' : reportMoney(group.summary.total_labor_cost),
      group.isAllLines ? '' : reportHours(group.summary.planned_hours), group.isAllLines ? '' : reportHours(group.summary.standard_completion_hours),
      group.isAllLines ? '' : reportHours(group.summary.production_hours), group.isAllLines ? '' : reportSignedMoney(group.summary.total_profit_loss), group.isAllLines ? '' : (group.summary.processing_defect_quantity || 0), group.isAllLines ? '' : (group.summary.remarks || '')
    ])
    rows.push([])
  })
  const factoryMetricTotal = (label) => shiftProfitLossFactoryRows.value.find((item) => item.label === label)?.total || ''
  const report = shiftProfitLossReport.value
  rows.push([
    '全厂汇总',
    '总完工件数', `${Number(report.total_quantity || 0)} 件`,
    '总产值', `${reportMoney(report.total_output_value)} 元`,
    '总人工成本', factoryMetricTotal('人员工资（元）'),
    '总盈亏', `${factoryMetricTotal('当日盈亏（元）')}元`,
    '不良率', factoryMetricTotal('不良率'),
    '', '', '', ''
  ])
  exportTable(
    `${shiftProfitLossDateLabel.value}组装线班次盈亏日报`,
    headers,
    rows
  )
}

function exportProductionReport() {
  exportTable(
    `${reportDate.value}产量报表`,
    ['日期', '产线', '产品编码', '产品名称', '班次', '产量'],
    [
      ...productionDisplayRows.value.map((row) => [
        row.workDate,
        row.lineName,
        row.productCode,
        row.productName,
        row.shiftName,
        row.quantity
      ]),
      [reportDate.value, reportLineScope.value + '合计', '--', '--', '--', reportTotal.value]
    ]
  )
}

function exportPlanReport() {
  exportTable(
    `${planReportDate.value}排产计划表`,
    ['产线', '班次', '产品编号', '产品名称', '计划数量', '完成数量', '状态'],
    planReportRows.value.map((row) => [
      planLineName(row),
      planShiftLabel(row),
      row.product_code || '--',
      row.product_name || '--',
      row.planned_quantity || 0,
      row.completed_quantity || 0,
      planProgressLabel(row)
    ])
  )
}

function exportPayrollReport() {
  const report = props.msg.payrollReport || {}
  exportTable(
    `${report.work_date || '当天'}${payrollSettlementTitle.value}`,
    ['产线', '姓名', '签到时间', '签退时间', '默认系数', '出勤系数', '完工数量', '计件工资', '结算时间', '结算人'],
    payrollRows.value.map((row) => [
      settlementLineLabel(row),
      row.account || row.person_name || '--',
      formatSettlementTime(row.check_in_at),
      formatSettlementTime(row.check_out_at),
      formatCoefficient(row.default_coefficient ?? 1),
      formatCoefficient(row.coefficient),
      row.output_quantity || 0,
      formatWageMoney(row.calculated_amount),
      formatSettlementTime(row.finalizes_at),
      row.auto_settled ? '自动结算' : '手动结算'
    ])
  )
}

function exportWorkerWageReport() {
  exportTable(
    `${workerWageDateLabel.value}计件工资明细`,
    ['账号', '产线', '产品名称', '产量', '单价', '今日系数', '签到', '签退', '工资'],
    [
      ...workerWageRows.value.map((row) => [
        personalWagePersonLabel(row), row.line_name || row.line_code || '--',
        row.productNames, row.quantities, row.unitPrices,
        formatCoefficient(row.today_coefficient ?? row.coefficient),
        formatWorkerWageTime(row.check_in_at), formatWorkerWageTime(row.check_out_at),
        workerWageLabel(row)
      ]),
      ['总体汇总工资', '', '', '', '', '', '', '', workerWageTotalValue.value]
    ]
  )
}

function exportCoefficientReport() {
  exportTable(
    `${coefficientReportDate.value}工资系数表`,
    ['账号', '产线', '签到时间', '工位', '今日系数', '默认系数'],
    coefficientRows.value.map((row) => [
      row.account || row.person_name || '--',
      row.line_name || row.line_code || '--',
      formatCoefficientCheckIn(row.check_in_at),
      coefficientWorkstation(row),
      formatCoefficient(row.today_coefficient ?? row.effective_coefficient),
      formatCoefficient(row.default_coefficient)
    ])
  )
}

function attendanceRowKey(row) {
  return `${row.work_date || 'date'}-${row.line_id || 'line'}-${row.person_id || row.account}-${row.check_in_at || 'time'}`
}

function exportAttendanceReport() {
  exportTable(
    `${attendanceReportDate.value}出勤人员报表`,
    ['产线', '账号', '签到时间', '签退时间'],
    [
      ...attendanceReportRows.value.map((row) => [
        row.line_name || row.line_code || '--',
        row.account || row.person_name || '--',
        row.check_in_at || '--',
        row.check_out_at || '--'
      ]),
      ['汇总', attendanceLineSummary.value, '', attendanceTotalLabel.value]
    ]
  )
}

function exportDefectReport() {
  exportTable(
    `${defectReportDate.value}不良品报表`,
    ['类型', '编号', '产线', '不合格原因', '出现时间'],
    defectTables.value.flatMap((table) => table.records.map((row) => [
      table.title, defectDisplayNumber(row), `${defectLineKey(row)}产线`, row.category_name || '--',
      formatDefectTime(row.recorded_at)
    ]))
  )
}

function defectRecordsByKind(kind) {
  return defectReportRows.value.filter((row) => row.kind === kind)
}

function sumDefectRecords(records) {
  return records.reduce((sum, row) => sum + Number(row.remaining_quantity == null ? row.quantity || 0 : row.remaining_quantity), 0)
}

function formatDefectTime(value) {
  const parsed = parseDefectTime(value)
  if (!parsed) return '--'
  return new Date(parsed.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ')
}

function defectDisplayNumber(row) {
  return Number(row?.display_number) || '--'
}

function removeDefectRecord(recordId) {
  const report = props.msg.defectReport
  if (!report) return
  for (const key of ['records', 'processing_records', 'incoming_records']) {
    if (Array.isArray(report[key])) report[key] = report[key].filter((row) => Number(row.id) !== Number(recordId))
  }
  report.total_record_count = Math.max(0, Number(report.total_record_count || 0) - 1)
  report.processing_total = sumDefectRecords(report.processing_records || [])
  report.incoming_total = sumDefectRecords(report.incoming_records || [])
  report.total_defect_quantity = report.processing_total + report.incoming_total
}

async function writeOffDefectRecord(record) {
  const quantity = Number(record.remaining_quantity || 0)
  if (!quantity) return
  const result = await new Promise((resolve) => {
    uni.showModal({
      title: '确认销核',
      content: `将编号 ${defectDisplayNumber(record)} 的${record.category_name || '不良品'} ${quantity} 件销核为良品？`,
      success: resolve
    })
  })
  if (!result.confirm) return
  try {
    await writeOffBackendDefect({ record_id: record.id, quantity })
    removeDefectRecord(record.id)
    uni.showToast({ title: '销核成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '销核失败', icon: 'none' })
  }
}

async function writeOffDefectRecords(records) {
  const pending = records.filter((row) => Number(row.remaining_quantity || 0) > 0)
  if (!pending.length) return
  const result = await new Promise((resolve) => {
    uni.showModal({ title: '确认全部销核', content: `将当前表格 ${pending.length} 条不良品全部销核为良品？`, success: resolve })
  })
  if (!result.confirm) return
  for (const row of pending) {
    try {
      await writeOffBackendDefect({ record_id: row.id, quantity: Number(row.remaining_quantity) })
      removeDefectRecord(row.id)
    } catch (error) {
      uni.showToast({ title: `编号${defectDisplayNumber(row)}销核失败`, icon: 'none' })
      break
    }
  }
  uni.showToast({ title: '销核处理完成', icon: 'success' })
}

function writeOffAllDefects() { return writeOffDefectRecords(defectOpenRecords.value) }

function exportAuditReport() {
  exportTable(
    `${props.msg.auditReport?.work_date || '当天'}基础数据变更记录`,
    ['时间', '操作人', '动作', '数据表', '记录', '修改前', '修改后'],
    auditRows.value.map((row) => [
      formatAuditTime(row.created_at), row.actor_name || '系统', auditAction(row.action),
      row.table_name || '--', row.record_id || '--', auditValue(row.before), auditValue(row.after)
    ])
  )
}

function exportSettlementReport() {
  const report = props.msg.shiftSettlementReport || {}
  if (settlementAllocationRows.value.length) {
    exportTable(
      `${report.work_date || '当天'}班次计件工资分配表`,
      ['班次', '产线', '账号', '员工', '系数', '单价', '件数', '工资', '签到情况', '结算方式'],
      settlementAllocationRows.value.map((row) => [
        row.shift_name || '--',
        settlementLineLabel(row),
        row.account || '--',
        row.person_name || '--',
        formatCoefficient(row.coefficient),
        formatWageMoney(row.unit_price),
        row.output_quantity || 0,
        formatWageMoney(row.calculated_amount),
        row.attendance_status || '未签到',
        row.auto_settled ? '自动' : '手动'
      ])
    )
    return
  }
  exportTable(
    `${report.work_date || '当天'}班次结算表`,
    ['班次', '产线', '产量', '计件总额', '结算方式'],
    settlementRows.value.map((row) => [
      row.shift_name || '--',
      settlementLineLabel(row),
      row.output_quantity || 0,
      formatWageMoney(row.total_piece_amount),
      row.auto_settled ? '自动' : '手动'
    ])
  )
}

function exportMaterialIssueReport() {
  exportTable(
    `${materialIssueDate.value}领料记录`,
    ['单据编号', '创建时间', '创建人', '审核人', '生产订单', '料号', '料品名称', '规格', '实发数量', '累计退料数量', '存储地点', '单据状态'],
    materialIssueRows.value.map((row) => [
      row.doc_no || '--', formatU9Time(row.created_on), row.created_by || '--', row.approve_by || '--',
      row.mo_no || '--', row.item_code || '--', row.item_name || '--', row.specs || '--',
      row.issued_qty || 0, row.recede_issued_qty || 0, row.warehouse_name || row.warehouse_code || '--',
      row.doc_state_label || row.doc_state || '--'
    ])
  )
}

function exportWarehouseReceiptReport() {
  exportTable(
    `${warehouseReceiptDate.value}入库记录`,
    ['单号', '创建时间', '创建人', '确认人', '确认时间', '生产订单', '生产线', '料号', '品名', '料品描述', '规格', '实际入库数量', '存储地点', '单据状态', '备注'],
    warehouseReceiptRows.value.map((row) => [
      row.doc_no || '--', formatU9Time(row.created_on), row.created_by || '--', row.approve_by || '--',
      formatU9Time(row.approve_on), row.mo_no || '--', row.production_line_name || row.production_line || '--',
      row.item_code || '--', row.item_name || '--', row.item_description || '--', row.specs || '--',
      row.received_qty || 0, row.warehouse_name || row.warehouse_code || '--',
      row.doc_state_label || row.doc_state || '--', row.remark || ''
    ])
  )
}

function onCopy() {
  uni.setClipboardData({
    data: props.msg.content,
    success: () => {
      uni.showToast({ title: '已复制', icon: 'none' })
    }
  })
  emit('copy', props.msg)
}

function onCopyToInput() {
  emit('copy-to-input', props.msg)
}

function onConfirm() {
  emit('confirm', props.msg)
}

function onOpenUiAction() {
  emit('open', props.msg.uiAction)
}
</script>

<style>
.msg-wrap {
  padding: 10rpx 0 22rpx;
}

.row-user {
  display: flex;
  justify-content: flex-end;
  padding: 10rpx 28rpx;
}

.user-message-content {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  max-width: 78%;
}

.bubble-user {
  max-width: 100%;
  background: #eef2ff;
  color: #1a1a1a;
  font-size: 29rpx;
  line-height: 1.55;
  padding: 18rpx 24rpx;
  border-radius: 22rpx;
  border-top-right-radius: 6rpx;
  word-break: break-all;
}

.copy-to-input {
  margin-top: 8rpx;
  padding: 3rpx 10rpx;
  color: #86909c;
  font-size: 21rpx;
  line-height: 1.4;
}

.copy-to-input:active {
  color: #3563d9;
}

.row-ai {
  position: relative;
  display: flex;
  align-items: flex-start;
  padding: 10rpx 28rpx;
}

.system-message-mark {
  position: absolute;
  top: 10rpx;
  left: 28rpx;
  display: flex;
  align-items: center;
  height: 28rpx;
  color: #86909c;
}

.system-clock-icon {
  width: 24rpx;
  height: 24rpx;
  margin-right: 6rpx;
}

.system-message-label {
  font-size: 19rpx;
  line-height: 1;
}



.ai-main {
  flex: 1;
  min-width: 0;
  padding-top: 34rpx;
}

.dots {
  display: flex;
  align-items: center;
  padding: 10rpx 0;
}

.d {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #b4c0ff;
  margin-right: 10rpx;
  animation: bounce 1s infinite ease-in-out;
}

.d:nth-child(2) {
  animation-delay: 0.15s;
}

.d:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes bounce {
  0%,
  60%,
  100% {
    transform: translateY(0);
    opacity: 0.5;
  }
  30% {
    transform: translateY(-8rpx);
    opacity: 1;
  }
}

.think-box {
  background: #f7f8fa;
  border-left: 4rpx solid #d9deea;
  padding: 14rpx 18rpx;
  margin-bottom: 16rpx;
}

.think-head {
  font-size: 24rpx;
  color: #8c8c8c;
  font-weight: 600;
  margin-bottom: 8rpx;
}

.think-body {
  font-size: 24rpx;
  color: #9aa0a6;
  line-height: 1.6;
}

.ai-text {
  font-size: 29rpx;
  color: #1a1a1a;
  line-height: 1.65;
  word-break: break-all;
}

.cursor {
  display: inline-block;
  width: 4rpx;
  height: 32rpx;
  background: #4d6bfe;
  margin-left: 4rpx;
  vertical-align: middle;
  animation: blink 0.8s infinite;
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}

.cards {
  margin-top: 4rpx;
}

.production-report-entry {
  display: flex;
  align-items: center;
  margin-top: 10rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.production-plan-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.production-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.personal-wage-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.personal-wage-title {
  color: #1f2937;
  font-size: 28rpx;
  font-weight: 700;
}

.personal-wage-meta {
  margin: 10rpx 0 14rpx;
  color: #64748b;
  font-size: 22rpx;
}

.personal-wage-table {
  width: 100%;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
}

.personal-wage-row {
  display: grid;
  grid-template-columns: 190rpx 150rpx 300rpx 110rpx 150rpx 190rpx 190rpx 130rpx;
  min-width: 1410rpx;
  border-bottom: 1rpx solid #eef2f6;
}

.personal-wage-table.is-range .personal-wage-row {
  grid-template-columns: 160rpx 190rpx 150rpx 300rpx 110rpx 150rpx 190rpx 190rpx 130rpx;
  min-width: 1570rpx;
}

.personal-wage-row:last-child { border-bottom: 0; }

.personal-wage-row text {
  overflow: visible;
  padding: 14rpx 10rpx;
  color: #334155;
  font-size: 21rpx;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.personal-wage-head text {
  background: #f6f8fb;
  color: #1f2937;
  font-weight: 700;
}

.personal-wage-total text:first-child {
  grid-column: 1 / -2;
  color: #1f2937;
  font-weight: 700;
  text-align: right;
}

.personal-wage-total text:last-child {
  color: #0f766e;
  font-weight: 700;
}

.worker-wage-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.worker-wage-title {
  color: #1f2937;
  font-size: 28rpx;
  font-weight: 700;
}

.worker-wage-meta {
  margin: 10rpx 0 14rpx;
  color: #64748b;
  font-size: 22rpx;
}

.worker-wage-table {
  width: 100%;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
}

.worker-wage-row {
  display: grid;
  grid-template-columns: 190rpx 135rpx 340rpx 180rpx 220rpx 130rpx 210rpx 210rpx 170rpx;
  min-width: 1785rpx;
  border-bottom: 1rpx solid #eef2f6;
}

.worker-wage-row:last-child { border-bottom: 0; }

.worker-wage-row text {
  overflow: visible;
  padding: 14rpx 10rpx;
  color: #334155;
  font-size: 21rpx;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.worker-wage-head text {
  background: #f6f8fb;
  color: #1f2937;
  font-weight: 700;
}

.worker-wage-total text:first-child {
  grid-column: 1 / -2;
  color: #1f2937;
  font-weight: 700;
  text-align: right;
}

.worker-wage-total text:last-child {
  color: #0f766e;
  font-weight: 700;
}

.settlement-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.u9-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.audit-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.audit-title { color: #1f2937; font-size: 28rpx; font-weight: 700; }
.audit-summary { margin: 12rpx 0; color: #475569; font-size: 22rpx; }
.audit-table { width: 100%; }
.audit-row { display: grid; grid-template-columns: 250rpx 150rpx 100rpx 220rpx 120rpx 420rpx 420rpx; min-height: 64rpx; border-bottom: 1rpx solid #eef1f4; }
.audit-row text { overflow: visible; padding: 12rpx 10rpx; color: #475569; font-size: 20rpx; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.audit-head text { color: #1f2937; font-weight: 700; background: #f7f8fa; }

.u9-title {
  color: #1f2937;
  font-size: 28rpx;
  font-weight: 700;
}

.u9-summary {
  display: flex;
  gap: 18rpx;
  margin: 12rpx 0;
  color: #475569;
  font-size: 22rpx;
}

.u9-table {
  width: 100%;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
}

.u9-full-table-wrap {
  overflow: hidden;
  border: 1rpx solid #e5e7eb;
  border-radius: 8rpx;
}

.u9-full-table { width: 100%; }

.u9-full-issue-row {
  display: grid;
  grid-template-columns: 130rpx 150rpx 190rpx 150rpx 190rpx 150rpx 180rpx 170rpx 160rpx 160rpx 160rpx 150rpx 140rpx 170rpx 240rpx 190rpx;
  min-width: 2840rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.u9-full-receipt-row {
  display: grid;
  grid-template-columns: 180rpx 150rpx 190rpx 170rpx 190rpx 170rpx 140rpx 130rpx 190rpx 150rpx 180rpx 160rpx 160rpx 280rpx 150rpx 240rpx 160rpx 170rpx 140rpx 220rpx;
  min-width: 3480rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.u9-full-issue-row:last-child,
.u9-full-receipt-row:last-child { border-bottom: 0; }

.u9-full-issue-row text,
.u9-full-receipt-row text {
  overflow: visible;
  padding: 14rpx 10rpx;
  color: #4b535c;
  font-size: 21rpx;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.u9-full-head text {
  background: #f7f8fa;
  color: #1f2329;
  font-weight: 600;
}

.u9-table-slider { margin: 4rpx 18rpx 6rpx; }

.material-issue-row {
  display: grid;
  grid-template-columns: 150rpx 180rpx 180rpx 150rpx 180rpx 150rpx 130rpx 130rpx 180rpx 120rpx;
  min-width: 1570rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.warehouse-receipt-row {
  display: grid;
  grid-template-columns: 150rpx 180rpx 180rpx 140rpx 150rpx 150rpx 230rpx 150rpx 140rpx 180rpx 120rpx;
  min-width: 1870rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.material-issue-row:last-child,
.warehouse-receipt-row:last-child {
  border-bottom: 0;
}

.material-issue-row text,
.warehouse-receipt-row text {
  overflow: visible;
  padding: 14rpx 10rpx;
  color: #4b535c;
  font-size: 21rpx;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.material-issue-head text,
.warehouse-receipt-head text {
  background: #f7f8fa;
  color: #1f2329;
  font-weight: 600;
}

.attendance-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.coefficient-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 8rpx;
  background: #ffffff;
}

.coefficient-title { color: #1f2937; font-size: 28rpx; font-weight: 700; }
.coefficient-summary { display: flex; flex-wrap: wrap; gap: 14rpx; margin: 10rpx 0 14rpx; color: #64748b; font-size: 22rpx; }
.coefficient-table { width: 100%; border: 1rpx solid #e5e7eb; border-radius: 8rpx; }
.coefficient-row { display: grid; grid-template-columns: 220rpx 190rpx 300rpx 250rpx 180rpx 180rpx; min-width: 1320rpx; border-bottom: 1rpx solid #eef2f6; }
.coefficient-row:last-child { border-bottom: 0; }
.coefficient-row text { overflow: visible; padding: 14rpx 10rpx; color: #334155; font-size: 21rpx; text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.coefficient-head text { background: #f6f8fb; color: #1f2937; font-weight: 700; }
.coefficient-input { box-sizing: border-box; width: 160rpx; height: 58rpx; margin: 8rpx 10rpx; padding: 0 12rpx; border: 1rpx solid #cbd5e1; border-radius: 8rpx; color: #1f2937; font-size: 21rpx; background: #fff; }

.attendance-title {
  font-size: 28rpx;
  font-weight: 700;
  color: #1f2937;
}

.attendance-summary {
  margin: 12rpx 0;
  color: #475569;
  font-size: 24rpx;
}

.attendance-table {
  width: 100%;
  white-space: nowrap;
}

.attendance-row {
  display: grid;
  grid-template-columns: 190rpx 220rpx 310rpx 310rpx;
  min-width: 1030rpx;
  border-bottom: 1rpx solid #eef2f6;
  color: #334155;
  font-size: 23rpx;
}

.attendance-row text {
  padding: 14rpx 12rpx;
}

.attendance-head {
  background: #f6f8fb;
  color: #475569;
  font-weight: 700;
}

.attendance-total {
  grid-template-columns: 190rpx 310rpx 310rpx 220rpx;
  min-width: 1030rpx;
  background: #f8fafc;
  color: #1f2937;
  font-weight: 700;
}

.attendance-total text {
  white-space: normal;
  line-height: 1.5;
  word-break: break-all;
}

.defect-report {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.defect-title { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.defect-summary { display: flex; flex-wrap: wrap; gap: 12rpx; margin: 8rpx 0 14rpx; color: #86909c; font-size: 22rpx; }
.defect-kind-table { margin-top: 16rpx; }
.defect-kind-title { margin: 8rpx 0; color: #1f2329; font-size: 23rpx; font-weight: 600; }
.defect-kind-title text { color: #86909c; font-weight: 400; }
.defect-category-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; overflow: hidden; }
.defect-category-row { display: grid; grid-template-columns: minmax(130rpx, 1.5fr) minmax(64rpx, .7fr) minmax(64rpx, .7fr) minmax(116rpx, 1.2fr); align-items: center; min-height: 56rpx; border-bottom: 1rpx solid #f0f1f3; color: #4e5969; font-size: 20rpx; text-align: center; }
.defect-category-row:last-child { border-bottom: 0; }
.defect-category-row > text { min-width: 0; padding: 8rpx 4rpx; }
.defect-category-name { text-align: left; padding-left: 12rpx !important; }
.defect-category-head { background: #f7f8fa; color: #1f2329; font-size: 19rpx; font-weight: 600; }
.defect-category-total { display: flex; align-items: center; justify-content: center; gap: 6rpx; min-width: 0; padding: 4rpx; }
.defect-category-total > text { min-width: 18rpx; }
.defect-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.defect-line-title { display: flex; align-items: center; justify-content: space-between; padding: 12rpx 14rpx; background: #f7f8fa; border-top: 1rpx solid #e5e6eb; border-bottom: 1rpx solid #e5e6eb; color: #1f2329; font-size: 22rpx; font-weight: 600; }
.defect-line-title text + text { color: #86909c; font-weight: 400; }
.defect-row, .defect-total-row { display: grid; grid-template-columns: 90rpx 130rpx 190rpx 190rpx 110rpx 100rpx; min-width: 810rpx; border-bottom: 1rpx solid #f0f1f3; }
.defect-row:last-child { border-bottom: 0; }
.defect-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; }
.defect-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.defect-write-all, .defect-write-btn { padding: 8rpx 14rpx; border-radius: 6rpx; background: #1f2329; color: #fff; font-size: 21rpx; white-space: nowrap; }
.defect-write-all { margin-left: auto; }
.defect-write-btn { align-self: center; justify-self: start; }
.defect-total-row { background: #f8fafc; color: #1f2937; font-size: 21rpx; font-weight: 600; }
.defect-total-row text { padding: 14rpx 10rpx; }

.defect-tree-kind {
  display: flex;
  align-items: center;
  min-height: 48rpx;
  color: #1f2329;
}

.defect-tree-bullet {
  width: 34rpx;
  flex: 0 0 34rpx;
  color: #86909c;
  font-size: 23rpx;
  text-align: center;
}

.defect-tree-kind .defect-tree-bullet {
  color: #4e5969;
  font-size: 27rpx;
}

.defect-tree-line {
  margin-left: 30rpx;
  border-left: 1rpx solid #e5e6eb;
}

.defect-tree-line-title {
  display: flex;
  align-items: center;
  min-height: 46rpx;
  padding-left: 12rpx;
  color: #4e5969;
  font-size: 23rpx;
}

.defect-tree-count {
  margin-left: 12rpx;
  color: #86909c;
  font-size: 20rpx;
}

.defect-tree-category {
  margin-left: 40rpx;
  border-top: 1rpx solid #f0f1f3;
}

.defect-tree-category-title {
  display: flex;
  align-items: center;
  min-height: 44rpx;
  padding-left: 10rpx;
  color: #4e5969;
  font-size: 22rpx;
  font-weight: 600;
}

.defect-category-empty {
  padding: 4rpx 12rpx 10rpx 54rpx;
  color: #c0c4cc;
  font-size: 19rpx;
}

.defect-tree-record {
  display: flex;
  align-items: flex-start;
  min-height: 62rpx;
  margin-left: 42rpx;
  padding: 8rpx 0 8rpx 12rpx;
  border-top: 1rpx solid #f0f1f3;
}

.defect-tree-record-body {
  flex: 1;
  min-width: 0;
}

.defect-tree-record-title {
  color: #4e5969;
  font-size: 22rpx;
  line-height: 1.4;
}

.defect-tree-record-meta {
  margin-top: 3rpx;
  overflow: visible;
  color: #86909c;
  font-size: 19rpx;
  line-height: 1.4;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word;
}

.defect-tree-written-off {
  align-self: center;
  margin: 0 12rpx;
  color: #86909c;
  font-size: 19rpx;
}

.defect-tree-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 10rpx 0 0 30rpx;
  padding: 10rpx 12rpx;
  background: #f8fafc;
  color: #1f2937;
  font-size: 21rpx;
  font-weight: 600;
}

.settlement-title { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.settlement-periods { margin-top: 8rpx; color: #56616f; font-size: 22rpx; line-height: 1.6; }
.settlement-summary { display: flex; flex-wrap: wrap; gap: 12rpx; margin: 8rpx 0 14rpx; color: #86909c; font-size: 22rpx; }
.settlement-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.settlement-row { display: grid; grid-template-columns: 150rpx 120rpx 100rpx 150rpx 90rpx; min-width: 610rpx; border-bottom: 1rpx solid #f0f1f3; }
.settlement-row:last-child { border-bottom: 0; }
.settlement-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.settlement-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.settlement-allocation { margin-top: 16rpx; }
.settlement-allocation-title { margin-bottom: 10rpx; color: #4e5969; font-size: 23rpx; font-weight: 600; }
.settlement-allocation-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.settlement-allocation-row { display: grid; grid-template-columns: 130rpx 100rpx 150rpx 140rpx 90rpx 100rpx 100rpx 130rpx 160rpx; min-width: 1100rpx; border-bottom: 1rpx solid #f0f1f3; }
.settlement-allocation-row:last-child { border-bottom: 0; }
.settlement-allocation-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.settlement-allocation-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }

.production-plan-report-title {
  color: #1f2329;
  font-size: 27rpx;
  font-weight: 600;
}
.report-title-row { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.report-export { flex: 0 0 auto; padding: 8rpx 12rpx; border: 1rpx solid #b9cafc; border-radius: 6rpx; color: #3563d9; font-size: 21rpx; line-height: 1.2; }
.report-export-modal { align-self: flex-end; margin: 14rpx 0 4rpx; }

.shift-profit-loss-report { margin-top: 14rpx; }
.shift-profit-loss-title { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.shift-profit-loss-meta { margin: 8rpx 0 14rpx; color: #86909c; font-size: 21rpx; line-height: 1.5; }
.shift-profit-loss-line-block { margin-top: 16rpx; }
.shift-profit-loss-line-title { padding: 10rpx 14rpx; background: #3c68b6; color: #fff; font-size: 24rpx; font-weight: 600; }
.shift-profit-loss-table { width: 100%; margin-top: 12rpx; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.shift-profit-loss-row { display: grid; grid-template-columns: 150rpx 150rpx 115rpx 115rpx 135rpx 135rpx 110rpx 145rpx 170rpx 125rpx 165rpx 125rpx 135rpx 95rpx 240rpx; min-width: 2140rpx; border-bottom: 1rpx solid #f0f1f3; }
.shift-profit-loss-row:last-child { border-bottom: 0; }
.shift-profit-loss-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.shift-profit-loss-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.shift-profit-loss-summary text { color: #315b8f; background: #f8fbff; font-weight: 600; }
.shift-profit-loss-factory-block { width: 62%; min-width: 620rpx; margin-top: 20rpx; }
.shift-profit-loss-factory-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.shift-profit-loss-factory-row { display: grid; grid-template-columns: 190rpx repeat(4, 150rpx); min-width: 790rpx; border-bottom: 1rpx solid #edf0f3; }
.shift-profit-loss-factory-row:last-child { border-bottom: 0; }
.shift-profit-loss-factory-row text { padding: 12rpx 10rpx; color: #4e5969; font-size: 21rpx; text-align: right; white-space: normal; overflow-wrap: anywhere; word-break: break-word; }
.shift-profit-loss-factory-row text:first-child { text-align: left; }
.shift-profit-loss-factory-head text { background: #f7f8fa; color: #1f2329; font-weight: 600; }
.factory-profit-row text { background: #fff0e6; color: #1f2329; font-weight: 700; }
.profit-positive { color: #16803c !important; }
.profit-negative { color: #d23c3c !important; }

.production-plan-report-meta {
  margin: 8rpx 0 14rpx;
  color: #86909c;
  font-size: 22rpx;
}

.production-plan-table {
  width: 100%;
  border: 1rpx solid #e5e6eb;
  border-radius: 8rpx;
}

.production-plan-table-row {
  display: grid;
  grid-template-columns: 150rpx 170rpx 180rpx 360rpx 140rpx 140rpx 140rpx;
  min-width: 1280rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.production-plan-table-row:last-child { border-bottom: 0; }
.production-plan-table-row text {
  padding: 14rpx 10rpx;
  color: #4e5969;
  font-size: 21rpx;
  white-space: normal;
  overflow: visible;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}
.production-plan-table-head text {
  color: #1f2329;
  background: #f7f8fa;
  font-weight: 600;
}
.plan-status-pending { color: #b7791f !important; }
.plan-status-in_progress { color: #4d6bfe !important; }
.plan-status-completed { color: #2d9b63 !important; }

.production-report-copy {
  flex: 1;
  min-width: 0;
  margin-left: 0;
}

.production-report-label,
.production-report-meta {
  display: block;
}

.production-report-label {
  color: #1f2329;
  font-size: 27rpx;
  font-weight: 600;
}

.production-report-meta {
  margin-top: 5rpx;
  color: #86909c;
  font-size: 22rpx;
}

.production-product-title {
  margin: 18rpx 0 8rpx;
  color: #1f2329;
  font-size: 23rpx;
  font-weight: 600;
}

.production-product-table {
  width: 100%;
  white-space: nowrap;
}

.production-product-row {
  display: grid;
  grid-template-columns: 140rpx 170rpx 340rpx 130rpx;
  min-width: 780rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.production-product-row:last-child {
  border-bottom: 0;
}

.production-product-row text {
  overflow: visible;
  padding: 14rpx 10rpx;
  color: #4e5969;
  font-size: 21rpx;
  text-overflow: clip;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}

.report-modal-mask {
  position: fixed;
  z-index: 20;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36rpx;
  background: rgba(0, 0, 0, 0.48);
}

.report-modal {
  width: 100%;
  max-height: 78vh;
  padding: 26rpx;
  background: #ffffff;
  border-radius: 12rpx;
  box-sizing: border-box;
}

.report-modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: 22rpx;
  border-bottom: 1rpx solid #eef0f2;
}

.report-modal-title,
.report-modal-date {
  display: block;
}

.report-modal-title {
  color: #1f2329;
  font-size: 34rpx;
  font-weight: 600;
}

.report-modal-date {
  margin-top: 6rpx;
  color: #86909c;
  font-size: 23rpx;
}

.report-close {
  padding: 8rpx 0 8rpx 20rpx;
  color: #1677ff;
  font-size: 24rpx;
}

.report-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 24rpx 4rpx;
}

.report-total-label {
  color: #4e5969;
  font-size: 25rpx;
}

.report-total-value {
  color: #1677ff;
  font-size: 40rpx;
  font-weight: 600;
}

.production-table {
  width: 100%;
  border: 1rpx solid #e5e6eb;
  border-radius: 8rpx;
}

.production-table-row {
  display: grid;
  grid-template-columns: 190rpx 160rpx 190rpx 310rpx 160rpx 130rpx;
  min-width: 1140rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.production-table-row:last-child {
  border-bottom: 0;
}

.production-table-row text {
  padding: 18rpx 14rpx;
  color: #4e5969;
  font-size: 23rpx;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}

.production-table-head text {
  color: #1f2329;
  background: #f7f8fa;
  font-weight: 600;
}

.production-total-row text {
  color: #1f2329;
  background: #f8fbff;
  font-weight: 600;
}

.report-empty {
  min-width: 640rpx;
  padding: 30rpx;
  color: #86909c;
  text-align: center;
  font-size: 24rpx;
}

.payroll-report {
  margin-top: 18rpx;
  padding: 16rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #ffffff;
}

.payroll-title {
  color: #1f2329;
  font-size: 24rpx;
  font-weight: 600;
}

.payroll-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin: 12rpx 0;
  color: #6f7782;
  font-size: 21rpx;
}

.payroll-table {
  width: 100%;
  border: 1rpx solid #e3e5e9;
  border-radius: 8rpx;
}

.payroll-row {
  display: grid;
  grid-template-columns: 120rpx 180rpx 190rpx 190rpx 110rpx 110rpx 120rpx 140rpx 190rpx 140rpx;
  min-width: 1490rpx;
  border-bottom: 1rpx solid #eef0f2;
}
.payroll-exceptions{margin-top:16rpx;padding:16rpx;border-radius:8rpx;background:#fff7e6;color:#7a4d13}.payroll-exception-title{margin-bottom:8rpx;font-size:23rpx;font-weight:700}.payroll-exception-item{padding:5rpx 0;font-size:20rpx;line-height:1.5;overflow-wrap:anywhere;word-break:break-word}

.payroll-row:last-child { border-bottom: 0; }
.payroll-row text {
  padding: 12rpx 10rpx;
  color: #47505b;
  font-size: 21rpx;
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}
.payroll-head text {
  color: #1f2329;
  background: #f7f8fa;
  font-weight: 600;
}

.payroll-line-row {
  display: block;
  min-width: 620rpx;
  color: #1f2329;
  background: #eef7f6;
  font-size: 21rpx;
  font-weight: 600;
}
.payroll-line-row text {
  display: block;
  padding: 12rpx 10rpx;
}

.confirm-box {
  margin-top: 16rpx;
  padding: 16rpx;
  border: 1rpx solid #dfe4ea;
  border-radius: 10rpx;
  background: #f7f8fa;
}

.confirm-title {
  color: #1f2329;
  font-size: 24rpx;
  font-weight: 600;
}

.confirm-desc {
  margin-top: 8rpx;
  color: #6f7782;
  font-size: 22rpx;
  line-height: 1.5;
}

.confirm-btn {
  width: 136rpx;
  height: 56rpx;
  margin-top: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8rpx;
  background: #1f2329;
  color: #ffffff;
  font-size: 22rpx;
}

.actions {
  display: flex;
  margin-top: 14rpx;
}

.act {
  font-size: 24rpx;
  color: #737a84;
  padding: 8rpx 16rpx;
  background: transparent;
  border: 1rpx solid #e3e5e9;
  border-radius: 10rpx;
}

/* Keep generated report columns independent when a value is longer than its column. */
.personal-wage-row text,
.worker-wage-row text,
.audit-row text,
.u9-full-issue-row text,
.u9-full-receipt-row text,
.material-issue-row text,
.warehouse-receipt-row text,
.coefficient-row text,
.defect-row text,
.defect-total-row text,
.settlement-row text,
.settlement-allocation-row text,
.production-plan-table-row text,
.production-product-row text,
.production-table-row text,
.payroll-row text,
.payroll-line-row text {
  display: block;
  min-width: 0;
  box-sizing: border-box;
  overflow: visible;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35;
}

.coefficient-row {
  overflow: hidden;
}

.coefficient-input {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  box-sizing: border-box;
}

.attendance-row text {
  display: block;
  min-width: 0;
  box-sizing: border-box;
  overflow: visible;
  text-overflow: clip; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35;
}

.attendance-total text {
  overflow: visible;
  text-overflow: clip;
  white-space: normal;
  word-break: break-all;
}
</style>


