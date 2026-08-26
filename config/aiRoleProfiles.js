export const AI_ROLE_PROFILES = Object.freeze({
  material_user: Object.freeze({
    key: 'material_user',
    label: '物料人员',
    title: '物料人员常驻会话',
    chatTitle: '物料人员对话',
    permission: 'ai:procurementConversation:materialUser'
  }),
  quality_user: Object.freeze({
    key: 'quality_user',
    label: '品质人员',
    title: '品质人员常驻会话',
    chatTitle: '品质人员对话',
    permission: 'ai:procurementConversation:qualityUser'
  }),
  processor: Object.freeze({
    key: 'processor',
    label: '加工商',
    title: '加工商常驻会话',
    chatTitle: '加工商对话',
    permission: 'ai:procurementConversation:processor'
  })
})

export function aiRoleProfile(roleKey) {
  return AI_ROLE_PROFILES[roleKey] || null
}
