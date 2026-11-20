// 与 management-system /production/workOrder/{overview,bom-overview} 的契约一致。
export function readWorkOrderSnapshot(response, kind = 'overview') {
  if (Number(response?.code) === 403) return { status: 'forbidden', data: {} }
  if (!response || response.success === false || (response.code != null && Number(response.code) !== 200)) {
    return { status: 'error', data: {} }
  }
  const data = response.data ?? response
  const required = kind === 'bom'
    ? [data?.shortageParts, data?.completeRate]
    : [data?.summary?.totalWorkOrders, data?.summary?.inProgressWorkOrders, data?.summary?.completedWorkOrders, data?.summary?.completionRate]
  if (data?.connected === false || required.some((value) => value == null || value === '' || !Number.isFinite(Number(value)))) {
    return { status: 'error', data: {} }
  }
  return { status: 'ready', data }
}

export function formatWorkOrderPercent(value) {
  const number = Number(value)
  if (value == null || value === '' || !Number.isFinite(number)) return '--'
  return `${Number.isInteger(number) ? number : number.toFixed(2)}%`
}

export function buildWorkOrderCards({ overview = {}, bom = {}, status = 'loading', bomStatus = 'loading', periodLabel = '本月' } = {}) {
  const summary = overview.summary || {}
  const execution = overview.execution || {}
  const abnormal = overview.abnormal || {}
  const number = (value) => value != null && value !== '' && Number.isFinite(Number(value)) ? String(Number(value)) : '--'
  const cards = [
    { key: 'schedule', label: '工单总数', value: number(summary.totalWorkOrders), foot: `待排产 ${number(summary.pendingScheduleWorkOrders)} 单`, sideTop: '已排产', sideValue: `${number(summary.scheduledWorkOrders)} 单`, sideBottom: periodLabel, tone: 'blue' },
    { key: 'workOrder', label: '进行中工单', value: number(summary.inProgressWorkOrders), foot: `${periodLabel}创建的工单`, sideTop: '已完成', sideValue: `${number(summary.completedWorkOrders)} 单`, sideBottom: periodLabel, tone: 'green' },
    { key: 'completion', label: '工单完成率', value: formatWorkOrderPercent(summary.completionRate), foot: `已完成 ${number(summary.completedWorkOrders)} 单`, sideTop: '工单总数', sideValue: `${number(summary.totalWorkOrders)} 单`, sideBottom: periodLabel, tone: 'purple' },
    { key: 'cycle', label: '周期完工', value: number(execution.todayCompletedWorkOrders), foot: `${periodLabel}实际完工`, sideTop: '周期开工', sideValue: `${number(execution.todayStartedWorkOrders)} 单`, sideBottom: `${periodLabel}实际开工`, tone: 'warning' },
    { key: 'material', label: '缺料零件', value: number(bom.shortageParts), foot: `受阻 ${number(bom.blockedParts ?? bom.blockedWorkOrders)} 个`, sideTop: '齐套率', sideValue: formatWorkOrderPercent(bom.completeRate), sideBottom: `齐套零件 ${number(bom.materialReadyParts)} 个 · 当前清单`, tone: 'warning' },
    { key: 'exception', label: '异常工单', value: number(abnormal.abnormalWorkOrders), foot: `待重排 ${number(abnormal.pendingRescheduleRequests)} 单`, sideTop: '返工工单', sideValue: `${number(abnormal.reworkWorkOrders)} 单`, sideBottom: `设计变更影响 ${number(abnormal.designImpactWorkOrders)} 单`, tone: 'danger' },
  ]
  const messages = { loading: '正在加载', forbidden: '无查看权限', error: '加载失败，下拉重试' }
  return cards.map((card) => {
    const state = card.key === 'material' ? bomStatus : status
    if (state === 'ready') return card
    return { ...card, value: '--', foot: messages[state] || messages.error, sideValue: '--', sideBottom: '' }
  })
}
