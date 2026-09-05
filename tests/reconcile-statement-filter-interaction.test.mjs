import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')

test('内部对账列表提供业务类型快捷页签并同步查询条件', () => {
  assert.match(page, /v-if="isInternalUser" scroll-x class="business-tab-scroll"/)
  assert.match(page, /v-for="item in statementTypeTabs"/)
  assert.match(page, /function selectStatementTypeTab\(value\)[\s\S]*?queryForm\.bizType = tab\.value === 'all' \? '' : tab\.value[\s\S]*?filterDraft\.bizType = queryForm\.bizType[\s\S]*?reload\(\)/)
  assert.match(page, /function resetFilter\(\)[\s\S]*?activeBizTypeTab\.value = 'all'[\s\S]*?reload\(\)/)
})

test('筛选弹层使用独立草稿并在确认后才写入生效条件', () => {
  assert.match(page, /const queryForm = reactive\(defaultQueryForm\(\)\)/)
  assert.match(page, /const filterDraft = reactive\(defaultQueryForm\(\)\)/)
  assert.match(page, /function openFilter\(\)[\s\S]*?Object\.assign\(filterDraft, queryForm\)[\s\S]*?filterPopup\.value\?\.open\('bottom'\)/)
  assert.match(page, /function closeFilter\(\) \{ filterPopup\.value\?\.close\(\) \}/)
  assert.match(page, /function confirmFilter\(\)[\s\S]*?Object\.assign\(queryForm, defaultQueryForm\(\), filterDraft\)[\s\S]*?reload\(\)/)
  assert.match(page, /const activeFilterCount = computed\(\(\) => activeFilterTags\.value\.length\)/)
  assert.match(page, /v-for="item in activeFilterTags"[\s\S]*?clearAppliedFilter\(item\.key\)/)
})

test('账期筛选使用月份选择器并校验 YYYY-MM', () => {
  assert.match(page, /<picker class="filter-month-picker" mode="date" fields="month"/)
  assert.match(page, /function selectFilterMonth\(event\) \{ filterDraft\.statementMonth = trimText\(event\?\.detail\?\.value\) \}/)
  assert.match(page, /function clearFilterMonth\(\) \{ filterDraft\.statementMonth = '' \}/)
  assert.match(page, /function validStatementMonth\(value\)[\s\S]*?\^\\d\{4\}-\(0\[1-9\]\|1\[0-2\]\)\$/)
  assert.match(page, /filterDraft\.statementMonth && !validStatementMonth\(filterDraft\.statementMonth\)/)
})

test('生成对账单的单位、模具和组装单使用可搜索选择弹层', () => {
  for (const mode of ['partner', 'mold', 'assembly']) {
    assert.ok(page.includes(`openCandidateSelector('${mode}')`), `missing ${mode} selector trigger`)
  }
  assert.match(page, /<uni-popup ref="candidateSelectorPopup" type="bottom"/)
  assert.match(page, /v-model="candidateSelectorKeyword"/)
  assert.match(page, /const filteredCandidateSelectorOptions = computed\(\(\) => \{[\s\S]*?candidateSelectorSearchText\(item\)\.includes\(keyword\)/)
  assert.match(page, /function candidateSelectorSearchText\(item = \{\}\)[\s\S]*?item\.partnerCode[\s\S]*?item\.moldNo[\s\S]*?item\.projectNo[\s\S]*?item\.assemblyNo/)
  assert.match(page, /async function selectCandidateSelectorOption\(item = \{\}\)[\s\S]*?applyGeneratePartner\(item\)[\s\S]*?applyCandidateMold\(item\)[\s\S]*?applyCandidateAssembly\(item\)/)
})

test('候选区固定展示已选流水和结算金额且保留选择上限', () => {
  assert.match(page, /<view class="candidate-sticky-footer">[\s\S]*?selectedCandidateLedgerIds\.length[\s\S]*?candidateSelectedSettlementAmount/)
  assert.match(page, /candidateSummaryExpanded = !candidateSummaryExpanded/)
  assert.match(page, /const candidatePreviewDisabledReason = computed\(\(\) => \{[\s\S]*?RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.match(page, /ledgerIds: selectedCandidateLedgerIds\.value/)
})

test('关联异常默认折叠并支持逐条查看证据', () => {
  assert.match(page, /const exceptionListExpanded = ref\(false\)/)
  assert.match(page, /exceptionListExpanded\.value = false/)
  assert.match(page, /v-if="exceptionListExpanded" class="exception-list"/)
  assert.match(page, /toggleExceptionEvidence\(exception, 'statement'\)/)
  assert.match(page, /function toggleExceptionEvidence\(exception = \{\}, scope = 'statement'\)[\s\S]*?expandedExceptionEvidenceKeys\.value = next/)
})

test('详情顶部提供独立审批流程入口', () => {
  assert.match(page, /v-if="hasInternalApproval" class="approval-shortcut" @click="openApprovalFlow"/)
  assert.match(page, /<uni-popup ref="approvalPopup" type="bottom"/)
  assert.match(page, /function openApprovalFlow\(\)[\s\S]*?approvalPopup\.value\?\.open\('bottom'\)/)
  assert.match(page, /v-for="\(group, groupIndex\) in approvalFlowGroups"/)
})
