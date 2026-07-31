export const PROCEDURE_WORK_REPORT_ACCESS_PERMISSIONS = [
  'production:procedureWorkReport:list',
  'production:workReport:list',
  'work:report:list'
]

export const WORK_ORDER_REPORT_ACCESS_PERMISSIONS = [
  'production:workReport:list',
  'production:workReport:add'
]

export const WORK_ORDER_SCAN_ACCESS_PERMISSIONS = [
  ...PROCEDURE_WORK_REPORT_ACCESS_PERMISSIONS,
  ...WORK_ORDER_REPORT_ACCESS_PERMISSIONS
]
