import { sendBackendAgentMessage } from './agentback'

// Keep the chat-facing adapter in its own module. The mini-program chat page
// resolves this module from its independent subpackage; leaving the adapter
// there avoids depending on a re-export added to the shared request module.
function formatToolCalls(toolCalls = []) {
  if (!Array.isArray(toolCalls)) return []
  return toolCalls.map((item) => ({
    name: item && item.name ? item.name : '业务工具',
    result: item && item.result ? item.result : {}
  }))
}

function reportFromToolCalls(toolCalls, names) {
  const calls = Array.isArray(toolCalls) ? toolCalls : []
  const match = calls.find((item) => item && names.includes(item.name))
  return match && match.result ? match.result : null
}

function defectReportFromToolCalls(toolCalls) {
  const result = reportFromToolCalls(toolCalls, ['defects'])
  if (!result || result.presentation === 'analysis' || result.report_mode === 'write_off_summary') {
    return null
  }
  return result
}

function productionReportFromToolCalls(toolCalls) {
  const result = reportFromToolCalls(toolCalls, ['production_summary'])
  if (!result || typeof result !== 'object') return null
  if (result.report && typeof result.report === 'object') return result.report

  const lineSummaries = Array.isArray(result.line_summaries) ? result.line_summaries : []
  const productRows = Array.isArray(result.product_rows) ? result.product_rows : []
  if (!lineSummaries.length && !productRows.length) return null

  const rows = Array.isArray(result.rows) && result.rows.length
    ? result.rows
    : lineSummaries.map((row) => ({
        ...row,
        quantity: row.quantity == null ? (row.total_count || 0) : row.quantity,
        generated_at: result.latest_recorded_at || null
      }))

  return {
    ...result,
    rows,
    product_rows: productRows,
    total_quantity: result.total_quantity == null ? (result.total_count || 0) : result.total_quantity
  }
}

function personalWageReportFromToolCalls(toolCalls) {
  const result = reportFromToolCalls(toolCalls, ['my_work_summary'])
  return result && typeof result === 'object' ? result : null
}

export async function sendAgentMessage(text, options = {}) {
  // Report pages load their own data after navigation. Do not block the chat
  // response with a duplicate report request here.
  const result = await sendBackendAgentMessage(String(text || '').trim(), options)
  const toolCalls = Array.isArray(result.tool_calls) ? result.tool_calls : []

  return {
    text: result.message || '后端未返回回复内容。',
    cards: [],
    thinking: Array.isArray(result.reasoning_steps) ? result.reasoning_steps.join('\n') : '',
    conversationId: result.conversation_id || null,
    toolCalls: formatToolCalls(toolCalls),
    productionReport: result.production_report
      || productionReportFromToolCalls(toolCalls)
      || null,
    productionPlanReport: reportFromToolCalls(toolCalls, ['production_plan_summary']),
    attendanceReport: reportFromToolCalls(toolCalls, ['attendance_report']),
    defectReport: defectReportFromToolCalls(toolCalls),
    payrollReport: result.payroll_report || reportFromToolCalls(toolCalls, ['payroll', 'payroll_report']),
    personalWageReport: result.personal_wage_report || personalWageReportFromToolCalls(toolCalls),
    coefficientReport: reportFromToolCalls(toolCalls, ['people_coefficients']),
    auditReport: reportFromToolCalls(toolCalls, ['audit_log_report']),
    shiftSettlementReport: reportFromToolCalls(toolCalls, ['shift_settlement_report']),
    materialIssueReport: reportFromToolCalls(toolCalls, ['material_issue_report']),
    warehouseReceiptReport: reportFromToolCalls(toolCalls, ['warehouse_receipt_report']),
    retrievedContext: Array.isArray(result.retrieved_context) ? result.retrieved_context : [],
    sources: Array.isArray(result.sources) ? result.sources : [],
    pendingConfirmation: result.pending_confirmation || null,
    taskId: result.task_id || null,
    taskStatus: result.task_status || null,
    uiAction: result.ui_action || null,
    taskEvents: Array.isArray(result.task_events) ? result.task_events : [],
    backend: true
  }
}
