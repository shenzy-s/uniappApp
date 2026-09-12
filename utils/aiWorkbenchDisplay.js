const WORKBENCH_TITLES = Object.freeze({
  design_user: '设计员工作台',
  design_manager: '设计主管工作台',
  mold_manager: '模具总经理工作台',
  purchase_user: '采购人员工作台',
  purchase_manager: '采购主管工作台',
  warehouse_user: '仓库人员工作台',
  production_planner: '排产人员工作台',
  production_leader: '班组长工作台',
  supplier: '供应商工作台',
  processor: '加工方工作台',
  material_user: '物料人员工作台',
  quality_user: '品质人员工作台',
  finance_user: '财务人员工作台',
  general_manager: '董事长工作台',
})

const PATH_ROLE_ENTRIES = Object.freeze([
  ['/pages/design/aiConversation/index', 'design_user'],
  ['/pages/design/managerAiConversation/index', 'design_manager'],
  ['/pages/design/moldManagerAiConversation/index', 'mold_manager'],
  ['/pages/purchase/aiConversation/index', 'purchase_user'],
  ['/pages/purchase/managerAiConversation/index', 'purchase_manager'],
  ['/pages/warehouse/aiConversation/index', 'warehouse_user'],
  ['/pages/production/aiConversation/index', 'production_planner'],
  ['/pages/production/teamLeaderAiConversation/index', 'production_leader'],
  ['/pages/supplier/residentAiConversation/index', 'supplier'],
  ['/pages/processor/aiConversation/index', 'processor'],
  ['/pages/material/aiConversation/index', 'material_user'],
  ['/pages/quality/aiConversation/index', 'quality_user'],
  ['/pages/finance/aiConversation/index', 'finance_user'],
  ['/pages/generalManager/aiConversation/index', 'general_manager'],
])

export const AI_WORKBENCH_TITLES = WORKBENCH_TITLES

export function chairmanDisplayText(value) {
  return value == null ? '' : String(value).replace(/模具总经理|总经理/g, (label) => label === '模具总经理' ? label : '董事长')
}

export function workbenchTitleForRole(roleKey, fallback = '') {
  return WORKBENCH_TITLES[String(roleKey || '').trim()] || chairmanDisplayText(fallback)
}

export function workbenchTitleForPath(path, fallback = '') {
  const normalizedPath = String(path || '').split('?')[0]
  const entry = PATH_ROLE_ENTRIES.find(([candidate]) => normalizedPath === candidate)
  return entry ? workbenchTitleForRole(entry[1], fallback) : chairmanDisplayText(fallback)
}
