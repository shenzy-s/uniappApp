import { schedulingHttp } from '../request'

/**
 * 人员加工任务（生产制造 → 人员加工任务）
 * 后端：module_scheduling/runtime/routers/production_leader_tasks.py
 * 返回体为直接结构：{ success, start_date, end_date, team, locked_team, teams, tasks, summary }
 */
export function fetchWorkerTasks(params = {}) {
  return schedulingHttp.get('/scheduling/api/production-leader/worker-tasks/', params)
}

/** 当前账号绑定的班组（班组长查看自己的范围时使用） */
export function fetchLeaderScope() {
  return schedulingHttp.get('/scheduling/api/production-leader/scope/')
}
