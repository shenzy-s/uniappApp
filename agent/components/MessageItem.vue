<template>
  <view class="msg-wrap">
    <view v-if="msg.role === 'user'" class="row-user">
      <view class="bubble-user">{{ msg.content }}</view>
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
          <view v-if="!msg.productionReport && !msg.personalWageReport && !msg.workerWageReport" class="ai-text">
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
                <text>产线</text><text>产品编码</text><text>产品名称</text><text>班次</text><text>产量</text>
              </view>
              <view v-for="(row, index) in productionDisplayRows" :key="row.key || index" :class="['production-table-row', { 'production-total-row': row.isLineTotal }]">
                <text>{{ row.lineName }}</text>
                <text>{{ row.productCode }}</text>
                <text>{{ row.productName }}</text>
                <text>{{ row.shiftName }}</text>
                <text>{{ row.quantity }} 件</text>
              </view>
              <view v-if="!productionDisplayRows.length" class="report-empty">暂无产量记录</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.personalWageReport" class="personal-wage-report">
            <view class="personal-wage-title">{{ personalWageDateLabel }} 工资明细</view>
            <view class="personal-wage-meta">{{ personalWageMeta }}</view>
            <scroll-view :class="['personal-wage-table', { 'is-range': personalWageIsRange }]" scroll-x>
              <view class="personal-wage-row personal-wage-head">
                <text v-if="personalWageIsRange">日期</text>
                <text>姓名（员工账号）</text><text>产线</text><text>工件名称（产品编号）</text><text>产量</text><text>单价</text><text>工资</text>
              </view>
              <view v-for="(row, index) in personalWageRows" :key="personalWageRowKey(row, index)" class="personal-wage-row">
                <text v-if="personalWageIsRange">{{ row.work_date || '--' }}</text>
                <text>{{ personalWagePersonLabel(row) }}</text>
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ personalWageWorkpieceLabel(row) }}</text>
                <text>{{ row.quantity || 0 }} 件</text>
                <text>{{ formatWageMoney(row.unit_price) }} 元/件</text>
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
              <view class="worker-wage-title">{{ workerWageDateLabel }} 工人工资明细</view>
              <view class="report-export" @tap.stop="exportWorkerWageReport">导出Excel</view>
            </view>
            <view class="worker-wage-meta">三条产线 · {{ workerWagePeopleCount }} 人 · 总体汇总 {{ formatWageMoney(workerWageTotal) }} 元</view>
            <scroll-view class="worker-wage-table" scroll-x>
              <view class="worker-wage-row worker-wage-head">
                <text>日期</text><text>姓名（员工账号）</text><text>产线</text><text>工件名称（产品编号）</text><text>产量</text><text>单价</text><text>系数</text><text>打卡</text><text>工资</text><text>个人汇总</text>
              </view>
              <view v-for="(row, index) in workerWageRows" :key="workerWageRowKey(row, index)" class="worker-wage-row">
                <text>{{ row.work_date || '--' }}</text>
                <text>{{ personalWagePersonLabel(row) }}</text>
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ personalWageWorkpieceLabel(row) }}</text>
                <text>{{ row.quantity || 0 }} 件</text>
                <text>{{ formatWageMoney(row.unit_price) }} 元/件</text>
                <text>{{ row.coefficient || 0 }}</text>
                <text>{{ row.attendance_status === 'checked_out' ? '已签退' : (row.attendance_status === 'checked_in' ? '未签退' : '未打卡') }}</text>
                <text>{{ formatWageMoney(row.calculated_amount) }} 元</text>
                <text>{{ formatWageMoney(row.personal_total) }} 元</text>
              </view>
              <view v-if="!workerWageRows.length" class="report-empty">当前条件暂无员工工资明细</view>
              <view class="worker-wage-row worker-wage-total">
                <text>总体汇总工资</text><text>{{ formatWageMoney(workerWageTotal) }} 元</text>
              </view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.productionPlanReport" class="production-plan-report">
            <view class="report-title-row">
              <view class="production-plan-report-title">排产计划表</view>
              <view class="report-export" @tap.stop="exportPlanReport">导出Excel</view>
            </view>
            <view class="production-plan-report-meta">{{ planReportDate }} · 计划 {{ planReportTotal }} 件 · 已完成 {{ planReportCompleted }} 件</view>
            <scroll-view class="production-plan-table" scroll-x>
              <view class="production-plan-table-row production-plan-table-head">
                <text>产线</text><text>班次</text><text>日期</text><text>名称</text><text>数量</text>
              </view>
              <view v-for="row in planReportRows" :key="row.id" class="production-plan-table-row">
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ row.shift_name || '--' }}</text>
                <text>{{ row.due_date || '--' }}</text>
                <text>{{ row.product_name || row.product_code || '--' }}</text>
                <text>{{ row.planned_quantity || 0 }} 件</text>
              </view>
              <view v-if="!planReportRows.length" class="report-empty">暂无排产计划</view>
            </scroll-view>
          </view>

          <view v-if="msg.status === 'done' && msg.cards && msg.cards.length" class="cards">
            <DataCard v-for="(c, i) in msg.cards" :key="i" :card="c"></DataCard>
          </view>

          <view v-if="msg.status === 'done' && msg.payrollReport" class="payroll-report">
            <view class="report-title-row">
              <view class="payroll-title">{{ msg.payrollReport.work_date }} 员工计件工资报表</view>
              <view class="report-export" @tap.stop="exportPayrollReport">导出Excel</view>
            </view>
            <view class="payroll-summary">
              <text>涉及 {{ msg.payrollReport.total_people_count || 0 }} 人</text>
              <text>工资合计 {{ msg.payrollReport.total_calculated_amount || '0' }} 元</text>
              <text>计件件数 {{ msg.payrollReport.total_output_quantity || 0 }} 件</text>
            </view>
            <scroll-view class="payroll-table" scroll-x>
              <view class="payroll-row payroll-head">
                <text>产线</text><text>员工</text><text>系数</text><text>件数</text><text>工资</text>
              </view>
              <block v-for="line in payrollLineSummaries" :key="line.line_id">
                <view class="payroll-line-row">
                  <text>{{ line.line_name || line.line_code }}：件数 {{ line.output_quantity || 0 }}，工资小计 {{ line.total_piece_amount || '0' }} 元</text>
                </view>
                <view v-for="item in payrollRowsForLine(line.line_id)" :key="payrollRowKey(item)" class="payroll-row">
                  <text>{{ line.line_name || line.line_code }}</text>
                  <text>{{ item.person_name }}</text>
                  <text>{{ item.coefficient }}</text>
                  <text>{{ item.output_quantity || 0 }}</text>
                  <text>{{ item.calculated_amount || '0' }}</text>
                </view>
              </block>
              <view v-if="!payrollLineSummaries.length" class="report-empty">暂无工资明细</view>
            </scroll-view>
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
                <text>账号</text><text>产线</text><text>今日系数</text><text>默认系数</text>
              </view>
              <view v-for="row in coefficientRows" :key="coefficientRowKey(row)" class="coefficient-row">
                <text>{{ row.account || row.person_name || '--' }}</text>
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ formatCoefficient(row.effective_coefficient) }}</text>
                <text>{{ formatCoefficient(row.default_coefficient) }}</text>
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
                <text>产线</text><text>账号</text><text>出勤时间</text>
              </view>
              <view v-for="row in attendanceReportRows" :key="attendanceRowKey(row)" class="attendance-row">
                <text>{{ row.line_name || row.line_code || '--' }}</text>
                <text>{{ row.account || row.person_name || '--' }}</text>
                <text>{{ row.check_in_at || '--' }}</text>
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
              <text>加工不良品 {{ defectProcessingTotal }} 件</text>
              <text>来件不良品 {{ defectIncomingTotal }} 件</text>
              <text>记录 {{ defectRecordCount }} 条</text>
              <view v-if="defectCanWriteOff && defectOpenRecords.length" class="defect-write-all" @tap.stop="writeOffAllDefects">全部销核</view>
            </view>
            <view v-for="table in defectTables" :key="table.kind" class="defect-kind-table">
              <view class="defect-kind-title">{{ table.title }} <text>{{ table.total }} 件</text></view>
              <scroll-view class="defect-table" scroll-x>
                <view class="defect-row defect-head">
                  <text>编号</text><text>产线</text><text>不合格原因</text><text>出现时间</text><text>数量</text><text>操作</text>
                </view>
                <view v-for="row in table.records" :key="row.id" class="defect-row">
                  <text>{{ row.id }}</text>
                  <text>{{ row.line_name || row.line_code || '--' }}</text>
                  <text>{{ row.category_name || '--' }}</text>
                  <text>{{ formatDefectTime(row.recorded_at) }}</text>
                  <text>{{ row.remaining_quantity || 0 }} 件</text>
                  <view v-if="defectCanWriteOff && row.remaining_quantity > 0" class="defect-write-btn" @tap.stop="writeOffDefectRecord(row)">销核</view>
                  <text v-else>已销核</text>
                </view>
                <view v-if="!table.records.length" class="report-empty">暂无{{ table.title }}记录</view>
                <view class="defect-total-row"><text>汇总</text><text>{{ table.total }} 件</text><view v-if="defectCanWriteOff && table.records.length" class="defect-write-btn" @tap.stop="writeOffDefectRecords(table.records)">全部销核</view></view>
              </scroll-view>
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.auditReport" class="audit-report">
            <view class="report-title-row">
              <view class="audit-title">{{ msg.auditReport.work_date || '当天' }} 基础数据变更记录</view>
              <view class="report-export" @tap.stop="exportAuditReport">导出CSV</view>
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
            <view class="settlement-summary">
              <text>已结算 {{ msg.shiftSettlementReport.settlement_count || 0 }} 个班次</text>
              <text>总产量 {{ msg.shiftSettlementReport.total_output_quantity || 0 }} 件</text>
              <text>计件总额 {{ msg.shiftSettlementReport.total_piece_amount || '0' }} 元</text>
            </view>
            <scroll-view class="settlement-table" scroll-x>
              <view class="settlement-row settlement-head">
                <text>结算时间</text><text>班次</text><text>产线</text><text>产量</text><text>计件总额</text><text>方式</text>
              </view>
              <view v-for="row in settlementRows" :key="row.settlement_id + '-' + row.line_id" class="settlement-row">
                <text>{{ formatSettlementTime(row.settled_at) }}</text>
                <text>{{ row.shift_name || '--' }}</text>
                <text>{{ row.line_code || row.line_name || '--' }}</text>
                <text>{{ row.output_quantity || 0 }}</text>
                <text>{{ row.total_piece_amount || '0' }}</text>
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
                  <text>{{ item.shift_name || '--' }}</text><text>{{ item.line_code || item.line_name || '--' }}</text><text>{{ item.account || '--' }}</text><text>{{ item.person_name || '--' }}</text><text>{{ item.coefficient || 0 }}</text><text>{{ item.unit_price || 0 }}</text><text>{{ item.output_quantity || 0 }}</text><text>{{ item.calculated_amount || 0 }}</text><text>{{ item.attendance_status || '未签到' }}</text>
                </view>
              </scroll-view>
            </view>
          </view>

          <view v-if="msg.status === 'done' && msg.materialIssueReport" class="u9-report">
            <view class="report-title-row">
              <view class="u9-title">{{ materialIssueDate }} 领料记录</view>
              <view class="report-export" @tap.stop="exportMaterialIssueReport">导出CSV</view>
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
              <view class="report-export" @tap.stop="exportWarehouseReceiptReport">导出CSV</view>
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
            <view v-if="msg.uiAction" class="act" @tap="onOpenUiAction">{{ uiActionLabel }}</view>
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
import { downloadBackendTableExcel, writeOffBackendDefect } from '../api/agentback'
import { getCurrentUser } from '../store/userStore'

const props = defineProps({
  msg: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['copy', 'confirm', 'open'])
const materialScrollPercent = ref(0)
const materialScrollLeft = ref(0)
const receiptScrollPercent = ref(0)
const receiptScrollLeft = ref(0)
const systemMessageLabel = computed(() => {
  if (props.msg.status === 'thinking') return '系统处理中'
  if (props.msg.status === 'streaming') return '系统回复中'
  if (props.msg.pendingConfirmation) return '系统提示'
  return '系统已完成'
})
const uiActionLabel = computed(() => (
  props.msg.uiAction && props.msg.uiAction.name === 'open_report_dialogs'
    ? '重新打开报表'
    : '打开页面'
))

const reportRows = computed(() => {
  const rows = props.msg.productionReport && props.msg.productionReport.rows
  return Array.isArray(rows) ? rows : []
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
  const productRowsByLine = new Map()
  reportProductRows.value.forEach((row) => {
    const key = String(row.line_id || '')
    const rows = productRowsByLine.get(key) || []
    rows.push(row)
    productRowsByLine.set(key, rows)
  })
  const rows = []
  reportRows.value.forEach((line) => {
    const lineName = line.line_name || line.line_code || '--'
    rows.push({
      key: `total-${line.line_id || line.line_code}`,
      lineName,
      productCode: '产线总产量',
      productName: '该产线全部计数',
      shiftName: '--',
      quantity: Number(line.quantity || 0),
      isLineTotal: true
    })
    ;(productRowsByLine.get(String(line.line_id || '')) || []).forEach((product, index) => {
      rows.push({
        key: `product-${line.line_id || line.line_code}-${product.product_code || index}-${index}`,
        lineName,
        productCode: product.product_code || '--',
        productName: product.product_name || '未关联产品',
        shiftName: product.shift_name || (product.shift_id ? `班次${product.shift_id}` : '--'),
        quantity: Number(product.quantity || 0),
        isLineTotal: false
      })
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
  const coefficient = report.coefficient == null ? '1.0000' : report.coefficient
  return `${report.person_name || '--'}（${report.account || '--'}） · ${lineName} · 工资系数 ${coefficient}`
})
const personalWageTotal = computed(() => personalWageReport.value.calculated_amount || 0)
const workerWageReport = computed(() => props.msg.workerWageReport || {})
const workerWageRows = computed(() => {
  const rows = workerWageReport.value.rows
  return Array.isArray(rows) ? rows : []
})
const workerWageDateLabel = computed(() => {
  const report = workerWageReport.value
  return report.start_date && report.end_date && report.start_date !== report.end_date
    ? `${report.start_date} 至 ${report.end_date}`
    : (report.work_date || '今日')
})
const workerWagePeopleCount = computed(() => workerWageReport.value.total_people_count || 0)
const workerWageTotal = computed(() => workerWageReport.value.total_calculated_amount || 0)
const planReportRows = computed(() => {
  const rows = props.msg.productionPlanReport && props.msg.productionPlanReport.rows
  return Array.isArray(rows) ? rows : []
})
const planReportDate = computed(() => {
  const report = props.msg.productionPlanReport || {}
  return report.start_date && report.end_date && report.start_date !== report.end_date
    ? `${report.start_date} 至 ${report.end_date}`
    : (report.work_date || report.start_date || '今日')
})
const planReportTotal = computed(() => props.msg.productionPlanReport?.total_planned_quantity || 0)
const planReportCompleted = computed(() => props.msg.productionPlanReport?.total_completed_quantity || 0)
const payrollRows = computed(() => {
  const rows = props.msg.payrollReport && props.msg.payrollReport.rows
  return Array.isArray(rows) ? rows : []
})
const payrollLineSummaries = computed(() => {
  const lines = props.msg.payrollReport && props.msg.payrollReport.line_summaries
  return Array.isArray(lines) ? lines : []
})
const coefficientRows = computed(() => {
  const rows = props.msg.coefficientReport && props.msg.coefficientReport.records
  return Array.isArray(rows) ? rows : []
})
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
function payrollRowsForLine(lineId) {
  return payrollRows.value.filter((row) => row.line_id === lineId)
}
function payrollRowKey(row) {
  return `${row.line_id || 'line'}-${row.person_id || 'person'}-${row.shift_id || 'day'}-${row.output_quantity || 0}`
}
function personalWageRowKey(row, index) {
  return `${row.work_date || 'date'}-${row.product_id || row.product_code || 'product'}-${index}`
}
function workerWageRowKey(row, index) {
  return `${row.work_date || 'date'}-${row.person_id || 'person'}-${row.product_id || row.product_code || 'product'}-${index}`
}
function personalWagePersonLabel(row) {
  const name = row.person_name || '--'
  const account = row.account || '--'
  return `${name}（${account}）`
}
function personalWageWorkpieceLabel(row) {
  const name = row.product_name || '未关联产品'
  const code = row.product_code || '--'
  return `${name}（${code}）`
}
function formatWageMoney(value) {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}
const settlementRows = computed(() => {
  const rows = props.msg.shiftSettlementReport && props.msg.shiftSettlementReport.rows
  return Array.isArray(rows) ? rows : []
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
const defectReportRows = computed(() => {
  const report = props.msg.defectReport || {}
  const rows = report.records || report.rows
  return Array.isArray(rows) ? rows : []
})
const defectProcessingRecords = computed(() => defectRecordsByKind('processing'))
const defectIncomingRecords = computed(() => defectRecordsByKind('incoming'))
const defectProcessingTotal = computed(() => Number(props.msg.defectReport?.processing_total ?? sumDefectRecords(defectProcessingRecords.value)))
const defectIncomingTotal = computed(() => Number(props.msg.defectReport?.incoming_total ?? sumDefectRecords(defectIncomingRecords.value)))
const defectOpenRecords = computed(() => [...defectProcessingRecords.value, ...defectIncomingRecords.value].filter((row) => Number(row.remaining_quantity || 0) > 0))
const defectCanWriteOff = computed(() => !!(props.msg.defectReport?.can_write_off && ['admin', 'manager'].includes(getCurrentUser()?.role)))
const defectTables = computed(() => [
  { kind: 'processing', title: '加工不良品', records: defectProcessingRecords.value, total: defectProcessingTotal.value },
  { kind: 'incoming', title: '来件不良品', records: defectIncomingRecords.value, total: defectIncomingTotal.value }
])
const attendanceReportRows = computed(() => {
  const rows = props.msg.attendanceReport && props.msg.attendanceReport.records
  return Array.isArray(rows) ? rows : []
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
const defectReportDate = computed(() => props.msg.defectReport?.work_date || '今日')
const defectReportTotal = computed(() => props.msg.defectReport?.total_defect_quantity || 0)
const defectRecordCount = computed(() => props.msg.defectReport?.total_record_count || 0)
const auditRows = computed(() => Array.isArray(props.msg.auditReport?.records) ? props.msg.auditReport.records : [])

function formatSettlementTime(value) {
  if (!value) return '--'
  return String(value).replace('T', ' ').slice(0, 16)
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

function exportProductionReport() {
  exportTable(
    `${reportDate.value}产量报表`,
    ['产线', '产品编码', '产品名称', '班次', '产量'],
    [
      ...productionDisplayRows.value.map((row) => [
        row.lineName,
        row.productCode,
        row.productName,
        row.shiftName,
        row.quantity
      ]),
      [reportLineScope.value + '合计', '--', '--', '--', reportTotal.value]
    ]
  )
}

function exportPlanReport() {
  exportTable(
    `${planReportDate.value}排产计划表`,
    ['产线', '班次', '日期', '名称', '数量'],
    planReportRows.value.map((row) => [
      row.line_name || row.line_code || '--',
      row.shift_name || '--',
      row.due_date || '--',
      row.product_name || row.product_code || '--',
      row.planned_quantity || 0
    ])
  )
}

function exportPayrollReport() {
  const report = props.msg.payrollReport || {}
  exportTable(
    `${report.work_date || '当天'}员工计件工资报表`,
    ['产线', '员工', '系数', '件数', '工资'],
    payrollRows.value.map((row) => [
      row.line_name || row.line_code || '--',
      row.person_name || '--',
      row.coefficient || 0,
      row.output_quantity || 0,
      row.calculated_amount || 0
    ])
  )
}

function exportWorkerWageReport() {
  exportTable(
    `${workerWageDateLabel.value}工人工资明细`,
    ['日期', '姓名（员工账号）', '产线', '工件名称（产品编号）', '产量', '单价', '系数', '打卡', '工资', '个人汇总'],
    [
      ...workerWageRows.value.map((row) => [
        row.work_date || '--', personalWagePersonLabel(row), row.line_name || row.line_code || '--',
        personalWageWorkpieceLabel(row), row.quantity || 0,
        formatWageMoney(row.unit_price), row.coefficient || 0,
        row.attendance_status === 'checked_out' ? '已签退' : (row.attendance_status === 'checked_in' ? '未签退' : '未打卡'),
        formatWageMoney(row.calculated_amount), formatWageMoney(row.personal_total)
      ]),
      ['总体汇总工资', '', '', '', '', '', '', '', '', formatWageMoney(workerWageTotal.value)]
    ]
  )
}

function exportCoefficientReport() {
  exportTable(
    `${coefficientReportDate.value}工资系数表`,
    ['账号', '产线', '今日系数', '默认系数'],
    coefficientRows.value.map((row) => [
      row.account || row.person_name || '--',
      row.line_name || row.line_code || '--',
      formatCoefficient(row.effective_coefficient),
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
    ['产线', '账号', '出勤时间'],
    [
      ...attendanceReportRows.value.map((row) => [
        row.line_name || row.line_code || '--',
        row.account || row.person_name || '--',
        row.check_in_at || '--'
      ]),
      ['汇总', attendanceLineSummary.value, attendanceTotalLabel.value]
    ]
  )
}

function exportDefectReport() {
  exportTable(
    `${defectReportDate.value}不良品报表`,
    ['类型', '编号', '产线', '不合格原因', '出现时间', '数量'],
    defectTables.value.flatMap((table) => table.records.map((row) => [
      table.title, row.id, row.line_name || row.line_code || '--', row.category_name || '--',
      formatDefectTime(row.recorded_at), row.remaining_quantity || 0
    ]))
  )
}

function defectRecordsByKind(kind) {
  const report = props.msg.defectReport || {}
  const direct = report[kind === 'processing' ? 'processing_records' : 'incoming_records']
  if (Array.isArray(direct)) return direct
  return defectReportRows.value.filter((row) => row.kind === kind)
}

function sumDefectRecords(records) {
  return records.reduce((sum, row) => sum + Number(row.remaining_quantity || row.quantity || 0), 0)
}

function formatDefectTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '--'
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
      content: `将编号 ${record.id} 的${record.category_name || '不良品'} ${quantity} 件销核为良品？`,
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
      uni.showToast({ title: `编号${row.id}销核失败`, icon: 'none' })
      break
    }
  }
  uni.showToast({ title: '销核处理完成', icon: 'success' })
}

function writeOffAllDefects() { return writeOffDefectRecords(defectOpenRecords.value) }

function exportAuditReport() {
  exportCsv(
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
      ['结算时间', '班次', '产线', '账号', '员工', '系数', '单价', '件数', '工资', '签到情况', '结算方式'],
      settlementAllocationRows.value.map((row) => [
        formatSettlementTime(row.settled_at),
        row.shift_name || '--',
        row.line_code || row.line_name || '--',
        row.account || '--',
        row.person_name || '--',
        row.coefficient || 0,
        row.unit_price || 0,
        row.output_quantity || 0,
        row.calculated_amount || 0,
        row.attendance_status || '未签到',
        row.auto_settled ? '自动' : '手动'
      ])
    )
    return
  }
  exportTable(
    `${report.work_date || '当天'}班次结算表`,
    ['结算时间', '班次', '产线', '产量', '计件总额', '结算方式'],
    settlementRows.value.map((row) => [
      formatSettlementTime(row.settled_at),
      row.shift_name || '--',
      row.line_code || row.line_name || '--',
      row.output_quantity || 0,
      row.total_piece_amount || 0,
      row.auto_settled ? '自动' : '手动'
    ])
  )
}

function csvCell(value) {
  const text = String(value == null ? '' : value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function exportCsv(title, headers, rows) {
  if (!rows.length) {
    uni.showToast({ title: '暂无可导出的报表数据', icon: 'none' })
    return
  }
  const data = '\ufeff' + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const safeName = String(title || '报表').replace(/[\\/:*?"<>|]/g, '_')
  const userDataPath = typeof wx !== 'undefined' && wx.env && wx.env.USER_DATA_PATH
  if (!userDataPath || typeof uni.getFileSystemManager !== 'function') {
    uni.showToast({ title: '当前环境不支持CSV导出', icon: 'none' })
    return
  }
  uni.showLoading({ title: '正在生成CSV' })
  const filePath = `${userDataPath}/${safeName}.csv`
  uni.getFileSystemManager().writeFile({
    filePath,
    data,
    encoding: 'utf8',
    success: () => {
      uni.openDocument({
        filePath,
        showMenu: true,
        success: () => {},
        fail: () => uni.showToast({ title: 'CSV已生成，可在微信文件中查看', icon: 'none' })
      })
    },
    fail: () => uni.showToast({ title: 'CSV导出失败', icon: 'none' }),
    complete: () => uni.hideLoading()
  })
}

function exportMaterialIssueReport() {
  exportCsv(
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
  exportCsv(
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

.bubble-user {
  max-width: 78%;
  background: #eef2ff;
  color: #1a1a1a;
  font-size: 29rpx;
  line-height: 1.55;
  padding: 18rpx 24rpx;
  border-radius: 22rpx;
  border-top-right-radius: 6rpx;
  word-break: break-all;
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
  grid-template-columns: 190rpx 150rpx 300rpx 110rpx 150rpx 130rpx;
  min-width: 1030rpx;
  border-bottom: 1rpx solid #eef2f6;
}

.personal-wage-table.is-range .personal-wage-row {
  grid-template-columns: 160rpx 190rpx 150rpx 300rpx 110rpx 150rpx 130rpx;
  min-width: 1190rpx;
}

.personal-wage-row:last-child { border-bottom: 0; }

.personal-wage-row text {
  overflow: hidden;
  padding: 14rpx 10rpx;
  color: #334155;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  grid-template-columns: 150rpx 190rpx 135rpx 310rpx 105rpx 145rpx 105rpx 115rpx 140rpx 150rpx;
  min-width: 1545rpx;
  border-bottom: 1rpx solid #eef2f6;
}

.worker-wage-row:last-child { border-bottom: 0; }

.worker-wage-row text {
  overflow: hidden;
  padding: 14rpx 10rpx;
  color: #334155;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.audit-table { width: 100%; white-space: nowrap; }
.audit-row { display: grid; grid-template-columns: 250rpx 150rpx 100rpx 220rpx 120rpx 420rpx 420rpx; min-height: 64rpx; border-bottom: 1rpx solid #eef1f4; }
.audit-row text { overflow: hidden; padding: 12rpx 10rpx; color: #475569; font-size: 20rpx; text-overflow: ellipsis; }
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
  overflow: hidden;
  padding: 14rpx 10rpx;
  color: #4b535c;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  overflow: hidden;
  padding: 14rpx 10rpx;
  color: #4b535c;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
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
.coefficient-row { display: grid; grid-template-columns: 220rpx 190rpx 180rpx 180rpx; min-width: 770rpx; border-bottom: 1rpx solid #eef2f6; }
.coefficient-row:last-child { border-bottom: 0; }
.coefficient-row text { overflow: hidden; padding: 14rpx 10rpx; color: #334155; font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.coefficient-head text { background: #f6f8fb; color: #1f2937; font-weight: 700; }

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
  grid-template-columns: 190rpx 220rpx 310rpx;
  min-width: 720rpx;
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
  grid-template-columns: 190rpx 500rpx 220rpx;
  min-width: 910rpx;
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
.defect-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.defect-row, .defect-total-row { display: grid; grid-template-columns: 90rpx 130rpx 190rpx 190rpx 110rpx 100rpx; min-width: 810rpx; border-bottom: 1rpx solid #f0f1f3; }
.defect-row:last-child { border-bottom: 0; }
.defect-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.defect-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.defect-write-all, .defect-write-btn { padding: 8rpx 14rpx; border-radius: 6rpx; background: #1f2329; color: #fff; font-size: 21rpx; white-space: nowrap; }
.defect-write-all { margin-left: auto; }
.defect-write-btn { align-self: center; justify-self: start; }
.defect-total-row { background: #f8fafc; color: #1f2937; font-size: 21rpx; font-weight: 600; }
.defect-total-row text { padding: 14rpx 10rpx; }

.settlement-title { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.settlement-summary { display: flex; flex-wrap: wrap; gap: 12rpx; margin: 8rpx 0 14rpx; color: #86909c; font-size: 22rpx; }
.settlement-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.settlement-row { display: grid; grid-template-columns: 190rpx 150rpx 110rpx 100rpx 150rpx 90rpx; min-width: 790rpx; border-bottom: 1rpx solid #f0f1f3; }
.settlement-row:last-child { border-bottom: 0; }
.settlement-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.settlement-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.settlement-allocation { margin-top: 16rpx; }
.settlement-allocation-title { margin-bottom: 10rpx; color: #4e5969; font-size: 23rpx; font-weight: 600; }
.settlement-allocation-table { width: 100%; border: 1rpx solid #e5e6eb; border-radius: 8rpx; }
.settlement-allocation-row { display: grid; grid-template-columns: 130rpx 100rpx 150rpx 140rpx 90rpx 100rpx 100rpx 130rpx 160rpx; min-width: 1100rpx; border-bottom: 1rpx solid #f0f1f3; }
.settlement-allocation-row:last-child { border-bottom: 0; }
.settlement-allocation-row text { padding: 14rpx 10rpx; color: #4e5969; font-size: 21rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.settlement-allocation-head text { color: #1f2329; background: #f7f8fa; font-weight: 600; }

.production-plan-report-title {
  color: #1f2329;
  font-size: 27rpx;
  font-weight: 600;
}
.report-title-row { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.report-export { flex: 0 0 auto; padding: 8rpx 12rpx; border: 1rpx solid #b9cafc; border-radius: 6rpx; color: #3563d9; font-size: 21rpx; line-height: 1.2; }
.report-export-modal { align-self: flex-end; margin: 14rpx 0 4rpx; }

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
  grid-template-columns: 150rpx 150rpx 190rpx 360rpx 130rpx;
  min-width: 980rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.production-plan-table-row:last-child { border-bottom: 0; }
.production-plan-table-row text {
  padding: 14rpx 10rpx;
  color: #4e5969;
  font-size: 21rpx;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.production-plan-table-head text {
  color: #1f2329;
  background: #f7f8fa;
  font-weight: 600;
}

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
  overflow: hidden;
  padding: 14rpx 10rpx;
  color: #4e5969;
  font-size: 21rpx;
  text-overflow: ellipsis;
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
  max-height: 48vh;
  border: 1rpx solid #e5e6eb;
  border-radius: 8rpx;
}

.production-table-row {
  display: grid;
  grid-template-columns: 160rpx 190rpx 310rpx 160rpx 130rpx;
  min-width: 950rpx;
  border-bottom: 1rpx solid #f0f1f3;
}

.production-table-row:last-child {
  border-bottom: 0;
}

.production-table-row text {
  padding: 18rpx 14rpx;
  color: #4e5969;
  font-size: 23rpx;
  white-space: nowrap;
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
  grid-template-columns: 150rpx 150rpx 90rpx 100rpx 130rpx;
  min-width: 620rpx;
  border-bottom: 1rpx solid #eef0f2;
}

.payroll-row:last-child { border-bottom: 0; }
.payroll-row text {
  padding: 12rpx 10rpx;
  color: #47505b;
  font-size: 21rpx;
  white-space: nowrap;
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
</style>
