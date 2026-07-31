import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'
const clean = (q = {}) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== '' && v !== null && v !== undefined))
async function run(fn, message, defaults = {}) { try { const r = await fn(); return { code: r?.code ?? API_CODE_SUCCESS, message: r?.msg || 'success', ...defaults, ...r } } catch (e) { return { code: 500, message: e?.message || message, ...defaults } } }
export const designGroupRuleApi = {
  listKeywords: q => run(() => http.get('/design/group-keyword/list', clean(q)), '加载关键词失败', { rows: [], total: 0 }),
  getKeyword: id => run(() => http.get(`/design/group-keyword/${id}`), '加载关键词失败'),
  saveKeyword: data => run(() => data.id ? http.put('/design/group-keyword', data) : http.post('/design/group-keyword', data), '保存关键词失败'),
  removeKeyword: id => run(() => http.delete(`/design/group-keyword/${id}`), '删除关键词失败'),
  listRules: q => run(() => http.get('/design/group-rule/list', clean(q)), '加载分组失败', { rows: [], total: 0 }),
  getRule: id => run(() => http.get(`/design/group-rule/${id}`), '加载分组失败'),
  saveRule: data => run(() => data.id ? http.put('/design/group-rule', data) : http.post('/design/group-rule', data), '保存分组失败'),
  removeRule: id => run(() => http.delete(`/design/group-rule/${id}`), '删除分组失败'),
  toggleRule: (id, status) => run(() => http.put(`/design/group-rule/${id}/toggle/${status}`), '更新状态失败'),
}
