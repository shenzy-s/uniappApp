import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/purchase/aiConversation/index.vue', import.meta.url), 'utf8')

test('采购人员待办按 Web 端支持模具号搜索全部采购待办', () => {
  assert.match(page, /import \{ computed, nextTick, ref, watch \} from 'vue'/)
  assert.match(page, /const workbenchMoldNoSearchDraft = ref\(''\)/)
  assert.match(page, /const workbenchMoldNoSearch = ref\(''\)/)
  assert.match(page, /placeholder="输入模具号，搜索全部采购待办"/)
  assert.match(page, /@confirm="applyWorkbenchMoldNoSearch\(\)"/)
  assert.match(page, /class="workbench-search-clear"/)
  assert.match(page, /const hasWorkbenchMoldNoSearch = computed\(\(\) => Boolean\(workbenchMoldNoSearch\.value\)\)/)
  assert.match(page, /搜索到 \$\{normalWorkbenchPurchaseOrderCount\.value\} 个普通采购待办/)
  assert.match(page, /当前显示 \$\{normalWorkbenchPurchaseOrderCount\.value\} 个普通采购待办/)
  assert.match(page, /模具号：\$\{workbenchMoldNoSearch\.value\} · 当前加载 \$\{normalWorkbenchPurchaseOrderCount\.value\} 个 · \$\{normalWorkbenchMaterialGroupCount\.value\} 个物料组/)
  assert.match(page, /共 \$\{normalWorkbenchPurchaseOrderCount\.value\} 个普通采购待办 · 当前 \$\{normalWorkbenchMaterialGroupCount\.value\} 个物料组/)
  assert.match(page, /正在搜索模具号 \$\{workbenchMoldNoSearch\}，请稍候。/)
  assert.match(page, /未找到模具号包含“\$\{workbenchMoldNoSearch\}”的采购待办。/)
  assert.match(page, /<template v-if="activeTodoTab === 'workbench'">[\s\S]*?purchase-todo-normal-panel/)
  assert.match(page, /purchase-todo-normal-panel[\s\S]*?purchase-todo-outsource-panel/)
  assert.match(page, /normalWorkbenchGroups/)
})

test('采购人员工作台搜索走 ERP 订单列表 moldNo 参数并随刷新保持', () => {
  assert.match(page, /function stopWorkbenchMoldNoSearchTimer\(\)/)
  assert.match(page, /async function applyWorkbenchMoldNoSearch\(value = workbenchMoldNoSearchDraft\.value\)/)
  assert.match(page, /watch\(workbenchMoldNoSearchDraft,\s*\(value\) => \{[\s\S]*?setTimeout\(\(\) => \{[\s\S]*?applyWorkbenchMoldNoSearch\(value\)[\s\S]*?\}, 300\)/)
  assert.match(page, /function buildPurchaseWorkbenchTodoContextParams\(pageNum = 1\) \{[\s\S]*?const params = \{ \.\.\.PURCHASE_WORKBENCH_LIST_PARAMS, pageNum \}[\s\S]*?if \(workbenchMoldNoSearch\.value\) params\.moldNo = workbenchMoldNoSearch\.value[\s\S]*?return params/)
  assert.match(page, /async function loadPurchaseWorkbenchRows\(options = \{\}\) \{[\s\S]*?loadTodoRowsFromTodoContext\(params\)/)
  assert.match(page, /function loadTodoRowsFromLegacyApi\(params = \{\}\) \{[\s\S]*?purchaseAiWorkbenchApi\.listPurchaseOrders\(\s*params,/)
  assert.match(page, /async function refreshPurchaseWorkbench\(\)[\s\S]*?const \[workbenchResult\] = await Promise\.all\(\[[\s\S]*?loadPurchaseWorkbenchRows\(\{ pageCount: purchaseWorkbenchPage\.value \}\)/)
  assert.match(page, /async function refreshPurchaseWorkbench\(\)[\s\S]*?erpTodoRows\.value = workbenchResult\.rows[\s\S]*?syncWorkbenchGroupExpansion/)
  assert.match(page, /const PURCHASE_WORKBENCH_LIST_PARAMS = Object\.freeze\(\{[\s\S]*?pageSize: 100[\s\S]*?todoOnly: true/)
  assert.match(page, /function uniquePurchaseWorkbenchSourceRows\(rows = \[\]\)/)
  assert.match(page, /async function loadMorePurchaseWorkbenchRows\(\)/)
  assert.match(page, /purchaseWorkbenchHasMore\.value/)
  assert.match(page, /onHide\(\(\) => \{[\s\S]*?stopWorkbenchMoldNoSearchTimer\(\)/)
  assert.match(page, /onUnload\(\(\) => \{[\s\S]*?stopTodoAutoRefresh\(\)[\s\S]*?stopWorkbenchMoldNoSearchTimer\(\)/)
})
