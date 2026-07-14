<template>
  <view class="finance-page">
    <view class="role-head">
      <button class="menu-btn" @click="openDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="role-title-wrap">
        <text class="role-title">{{ headTitle }}</text>
        <text class="role-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
    </view>

    <view class="tabs">
      <button :class="tabClass('todo')" @click="switchTab('todo')">
        <uni-icons type="checkbox" size="16" color="#0f172a" />
        <text>待办事项</text>
      </button>
      <button :class="tabClass('order')" @click="switchTab('order')">
        <uni-icons type="list" size="16" color="#0f172a" />
        <text>订单中心</text>
      </button>
      <button :class="tabClass('chat')" @click="switchTab('chat')">
        <uni-icons type="plusempty" size="16" color="#0f172a" />
        <text>新对话</text>
      </button>
    </view>

    <scroll-view class="body-scroll" scroll-y :scroll-into-view="scrollIntoView" scroll-with-animation>
      <view class="body-inner">
        <view v-if="currentTab === 'todo'" class="todo-view">
          <view class="title-row">
            <text class="page-title">总经理待办事项</text>
            <button class="refresh-btn" :disabled="todoLoading" @click="loadTodo"><uni-icons type="refreshempty" size="16" color="#334155" /><text>刷新</text></button>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">没有需要处理的任务卡</text>
              </view>
              <button class="small-btn" :disabled="todoLoading" @click="loadTodo"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
            </view>
            <view v-if="todoItems.length" class="todo-list">
              <view v-for="item in todoItems" :key="todoKey(item)" class="todo-row-block">
                <view class="todo-card" @click="toggleTodo(item)">
                  <view class="todo-main">
                    <text>{{ todoTitle(item) }}</text>
                    <text>{{ todoSubtitle(item) }}</text>
                  </view>
                  <view class="todo-actions">
                    <text class="todo-status">{{ todoStatus(item) }}</text>
                    <text class="todo-date">{{ todoDate(item) }}</text>
                    <view class="todo-link-row">
                      <text @click.stop="openStatement(item)">预览</text>
                      <text @click.stop="toggleTodo(item)">{{ expandedTodoKey === todoKey(item) ? '收起' : '展开' }}</text>
                    </view>
                  </view>
                </view>
                <view v-if="expandedTodoKey === todoKey(item)" class="todo-detail">
                  <view class="archive-detail-grid">
                    <view>
                      <text>对账对象</text>
                      <text>{{ statementPartner(item) }}</text>
                    </view>
                    <view>
                      <text>账期</text>
                      <text>{{ statementPeriod(item) }}</text>
                    </view>
                    <view>
                      <text>当前节点</text>
                      <text>{{ statementNode(item) }}</text>
                    </view>
                    <view>
                      <text>异常数</text>
                      <text>{{ statementExceptionCount(item) }}</text>
                    </view>
                  </view>
                  <view class="archive-processing">
                    <view>
                      <text>处理说明</text>
                      <text>来自 ERP 对账流程</text>
                    </view>
                    <text>{{ statementProcessingText(item) }}</text>
                  </view>
                </view>
              </view>
            </view>
            <view v-else class="empty-card">
              <uni-icons type="list" size="18" color="#334155" />
              <view>
                <text>暂无待办任务</text>
                <text>当前角色没有需要及时处理的任务。</text>
              </view>
            </view>
          </view>

          <view class="panel archive-panel">
            <view class="archive-head">
              <view>
                <text class="panel-title">已归档对账记录</text>
                <text class="panel-subtitle">{{ archiveTotalText }}，可预览或下载 Excel</text>
              </view>
              <button class="expand-btn" @click="archiveExpanded = !archiveExpanded">
                <uni-icons :type="archiveExpanded ? 'top' : 'bottom'" size="14" color="#0f172a" />
                <text>{{ archiveExpanded ? '收起' : '展开' }}</text>
              </button>
            </view>
            <view class="archive-tools">
              <view class="tool-input">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="archiveKeyword" placeholder="供应商/加工方" confirm-type="search" @confirm="loadArchivedStatements" />
              </view>
              <view class="tool-input month-input">
                <uni-icons type="search" size="16" color="#64748b" />
                <input v-model="archiveMonth" placeholder="月份" confirm-type="search" @confirm="loadArchivedStatements" />
              </view>
              <button class="search-btn" :disabled="archiveLoading" @click="loadArchivedStatements"><uni-icons type="search" size="14" color="#fff" /><text>搜索</text></button>
            </view>
            <view v-if="archiveExpanded" class="archive-list">
              <view v-if="archiveLoading" class="plain-state">正在同步已归档对账记录...</view>
              <view v-else-if="!archivedRows.length" class="plain-state">暂无已归档对账记录。</view>
              <template v-else>
                <view v-for="row in archivedRows" :key="statementKey(row)" class="archive-row-block">
                  <view class="archive-row" @click="toggleStatement(row)">
                    <view class="archive-main">
                      <text>{{ statementTitle(row) }}</text>
                      <text>{{ statementSubtitle(row) }}</text>
                    </view>
                    <view class="archive-actions">
                      <text class="archive-date">{{ statementDate(row) }}</text>
                      <view class="archive-link-row">
                        <text @click.stop="openStatement(row)">预览</text>
                        <text @click.stop="toggleStatement(row)">{{ expandedStatementKey === statementKey(row) ? '收起' : '展开' }}</text>
                      </view>
                    </view>
                  </view>
                  <view v-if="expandedStatementKey === statementKey(row)" class="archive-detail">
                    <view class="archive-detail-grid">
                      <view>
                        <text>对账对象</text>
                        <text>{{ statementPartner(row) }}</text>
                      </view>
                      <view>
                        <text>账期</text>
                        <text>{{ statementPeriod(row) }}</text>
                      </view>
                      <view>
                        <text>当前节点</text>
                        <text>{{ statementNode(row) }}</text>
                      </view>
                      <view>
                        <text>开票金额</text>
                        <text>{{ statementAmount(row, 'invoice') }}</text>
                      </view>
                      <view>
                        <text>价税合计</text>
                        <text>{{ statementAmount(row, 'total') }}</text>
                      </view>
                      <view>
                        <text>调整金额</text>
                        <text>{{ statementAmount(row, 'adjust') }}</text>
                      </view>
                      <view>
                        <text>异常数</text>
                        <text>{{ statementExceptionCount(row) }}</text>
                      </view>
                    </view>
                    <view class="archive-processing">
                      <view>
                        <text>处理说明</text>
                        <text>来自 ERP 对账流程</text>
                      </view>
                      <text>{{ statementProcessingText(row) }}</text>
                    </view>
                    <view class="archive-detail-actions">
                      <button @click="openStatement(row)">预览</button>
                      <button @click="downloadStatement(row)">下载</button>
                    </view>
                  </view>
                </view>
              </template>
            </view>
          </view>
        </view>

        <view v-else-if="currentTab === 'order'" class="order-view">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="traceKeyword" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" confirm-type="search" @confirm="loadTraces" />
            <button :disabled="traceLoading" @click="loadTraces">查询</button>
          </view>
          <view class="panel order-panel">
            <text class="panel-title">当前角色暂未接入流程追踪</text>
            <text class="panel-subtitle">可通过待办事项处理任务，或新建对话查询具体业务单据。</text>
            </view>
        </view>

        <view v-else class="chat-view">
          <view v-if="!messages.length" class="chat-home">
            <text class="hero-title">有什么我能帮你的吗？</text>
            <view class="suggestions">
              <button v-for="item in suggestions" :key="item" @click="sendSuggestion(item)">{{ item }}</button>
            </view>
          </view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="message.role === 'user' ? 'message-row user-row' : 'message-row'">
            <view v-if="message.role !== 'user'" class="avatar">AI</view>
            <view class="message-main">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '总经理' : '总经理助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'">
                <template v-if="message.flowSummary">
                  <view class="finance-flow-title">
                    <text>{{ message.flowSummary.title }}</text>
                    <text>{{ message.flowSummary.subtitle }}</text>
                  </view>
                  <scroll-view v-if="message.flowSummary.steps?.length" class="finance-flow-strip" scroll-x>
                    <view class="finance-flow-steps">
                      <view v-for="step in message.flowSummary.steps" :key="step.title" class="finance-flow-step" :class="{ done: step.done }">
                        <view class="flow-dot" />
                        <text>{{ step.title }}</text>
                        <text>{{ step.time }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <view class="finance-flow-card">
                    <text class="finance-flow-intro">{{ message.flowSummary.intro }}</text>
                    <view class="finance-current-node">
                      <text>当前节点：</text>
                      <text>{{ message.flowSummary.currentNode }}</text>
                    </view>
                    <view class="finance-flow-events">
                      <text v-for="(line, lineIndex) in message.flowSummary.lines" :key="lineIndex">{{ line }}</text>
                    </view>
                  </view>
                </template>
                <template v-else>
                  <view class="message-content">
                      <block v-for="(block, blockIndex) in messageContentBlocks(message.content)" :key="blockIndex">
                      <view v-if="block.type === 'bullet'" class="message-bullet">
                        <text class="bullet-dot">•</text>
                        <view class="message-inline">
                          <text v-for="(part, partIndex) in block.parts" :key="partIndex" :class="part.className">{{ part.text }}</text>
                        </view>
                      </view>
                      <view v-else class="message-paragraph">
                        <text v-for="(part, partIndex) in block.parts" :key="partIndex" :class="part.className">{{ part.text }}</text>
                      </view>
                      </block>
                  </view>
                  <view v-if="message.cards?.length" class="message-cards">
                    <button v-for="card in message.cards" :key="card.title" class="message-card" @click="handleFinanceCard(card)">
                      <uni-icons type="list" size="17" color="#2f6f5f" />
                      <view>
                        <text>{{ card.title }}</text>
                        <text>{{ card.desc }}</text>
                      </view>
                    </button>
                  </view>
                </template>
              </view>
            </view>
            <view v-if="message.role === 'user'" class="avatar user-avatar">我</view>
          </view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentTab === 'chat'" class="composer">
      <textarea v-model="inputText" class="composer-input" auto-height maxlength="-1" confirm-type="send" placeholder="可查询审批详情、整理风险或说明处理意见..." placeholder-class="composer-placeholder" @confirm="sendMessage" />
      <button class="send-btn" :disabled="!canSend" @click="sendMessage">
        <uni-icons type="up" size="22" color="#fff" />
      </button>
    </view>
    <text v-if="currentTab === 'chat'" class="risk-tip">AI 可能会犯错，请核实重要信息。</text>

    <uni-popup ref="statementPreviewPopup" type="center">
      <view class="statement-preview-modal">
        <view class="statement-preview-head">
          <view>
            <text class="statement-preview-title">对账单预览</text>
            <text class="statement-preview-kicker">{{ previewStatementNo }}</text>
          </view>
          <view class="statement-preview-actions">
            <button @click="downloadStatement(previewStatement)">下载 Excel</button>
            <button @click="showPreviewFlow">审批流</button>
            <button class="statement-preview-close" @click="closeStatementPreview">×</button>
          </view>
        </view>
        <scroll-view class="statement-preview-body" scroll-y>
          <view class="statement-preview-layout">
            <view class="statement-preview-main">
              <view v-if="previewLoading" class="statement-preview-loading">正在加载对账单详情...</view>
              <text class="statement-preview-section">预览结果</text>
              <view class="statement-summary-grid">
                <view v-for="item in previewSummaryFields" :key="item.label" :class="{ wide: item.wide }">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <view class="statement-sheet">
                <text class="statement-sheet-company">{{ statementPartner(previewStatement) }}</text>
                <text class="statement-sheet-name">{{ statementPeriod(previewStatement) }} 对账单</text>
                <view class="statement-table">
                  <view class="statement-table-row statement-table-head">
                    <text>序号</text>
                    <text>创建时间</text>
                    <text>单据编号</text>
                    <text>业务类型</text>
                    <text>模号</text>
                    <text>金额</text>
                    <text>单据链</text>
                  </view>
                  <view v-for="row in previewRows" :key="row.key" class="statement-table-row">
                    <text>{{ row.index }}</text>
                    <text>{{ row.time }}</text>
                    <text>{{ row.no }}</text>
                    <text>{{ row.type }}</text>
                    <text>{{ row.mold }}</text>
                    <text>{{ row.amount }}</text>
                    <button class="statement-chain-link" @click.stop="openStatementChain(row)">查看</button>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="previewFlowVisible" class="statement-preview-flow">
              <template v-if="previewSideMode === 'chain'">
                <view class="statement-chain-side-head">
                  <view>
                    <text>单据链</text>
                    <text>{{ selectedChainTitle }}</text>
                  </view>
                  <button @click="showPreviewFlow">×</button>
                </view>
                <view class="statement-chain-side-summary">
                  <view v-for="item in selectedChainSummary" :key="item.label">
                    <text>{{ item.label }}</text>
                    <text :class="{ danger: item.danger }">{{ item.value }}</text>
                  </view>
                </view>
                <view class="statement-chain-side-docs">
                  <view v-for="doc in selectedChainDocs" :key="doc.label">
                    <text>{{ doc.label }}</text>
                    <text>{{ doc.value }}</text>
                  </view>
                </view>
                <view class="statement-chain-side-note">
                  <text>异议说明</text>
                  <text>{{ selectedChainNote }}</text>
                </view>
              </template>
              <template v-else>
                <view class="flow-title-row">
                  <text>流程节点</text>
                  <text>仅采购内部查看</text>
                </view>
                <view v-for="node in previewFlowNodes" :key="node.key" class="statement-flow-node">
                  <view class="statement-flow-dot" />
                  <view class="statement-flow-content">
                    <text>{{ node.title }}</text>
                    <text>{{ node.status }}</text>
                    <view v-if="node.children && node.children.length" class="statement-flow-actors">
                      <view v-for="child in node.children" :key="child.key" class="statement-flow-actor-card">
                        <text class="statement-flow-role-badge">{{ child.roleShort }}</text>
                        <view class="statement-flow-actor-body">
                          <text>{{ child.actor }}</text>
                          <text>{{ child.note }}</text>
                        </view>
                      </view>
                    </view>
                    <view v-else class="statement-flow-actor-card">
                      <text class="statement-flow-role-badge">{{ node.roleShort }}</text>
                      <view class="statement-flow-actor-body">
                        <text>{{ node.actor }}</text>
                        <text>{{ node.note }}</text>
                      </view>
                    </view>
                  </view>
                  <text>{{ node.time }}</text>
                </view>
              </template>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="drawerPopup" type="left">
      <view class="drawer">
        <view class="drawer-head">
          <text>总经理</text>
          <button class="drawer-close-btn" @click="drawerPopup?.close()">×</button>
        </view>
        <button :class="drawerLinkClass('todo')" @click="switchTab('todo')"><uni-icons type="checkbox" size="17" color="#0f172a" /><text>待办事项</text></button>
        <button :class="drawerLinkClass('order')" @click="switchTab('order')"><uni-icons type="list" size="17" color="#0f172a" /><text>订单中心</text></button>
        <button :class="drawerLinkClass('chat')" @click="switchTab('chat')"><uni-icons type="plusempty" size="17" color="#0f172a" /><text>新对话</text></button>
        <view class="drawer-section">
          <view class="drawer-title"><uni-icons type="chat" size="18" color="#64748b" /><text>历史记录</text></view>
          <view v-if="historyLoading" class="session-empty">正在读取历史...</view>
          <view v-else-if="!historyRows.length" class="session-empty">暂无历史会话</view>
          <template v-else>
            <button v-for="session in historyRows" :key="session.sessionId" class="session-row" @click="openHistory(session)">
              <text>{{ session.title }}</text>
              <text>{{ session.timeLabel }}</text>
            </button>
          </template>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { generalManagerAiConversationApi } from '../../../api/generalManager/aiConversation'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const currentTab = ref('todo')
const drawerPopup = ref(null)
const statementPreviewPopup = ref(null)
const previewStatement = ref({})
const previewFlowVisible = ref(true)
const previewLoading = ref(false)
const previewSideMode = ref('flow')
const selectedStatementChain = ref(null)
const inputText = ref('')
const messages = ref([])
const sessionId = ref('')
const residentSessionId = ref('')
const sending = ref(false)
const todoLoading = ref(false)
const todoItems = ref([])
const archivedAllRows = ref([])
const archivedRows = ref([])
const archiveTotal = ref(0)
const archiveLoading = ref(false)
const archiveExpanded = ref(false)
const expandedStatementKey = ref('')
const expandedTodoKey = ref('')
const archiveKeyword = ref('')
const archiveMonth = ref('')
const traceKeyword = ref('')
const traceLoading = ref(false)
const traceRows = ref([])
const historyRows = ref([])
const historyLoading = ref(false)
const scrollIntoView = ref('')
const initialized = ref(false)

const suggestions = [
  '问一下青岛韩跃 M250238-P4 这单接不接',
  '催一下青岛韩跃确认交期',
  '查一下 M250238-P4 的采购状态',
  '跟进 PO202607080001 的到货进度',
  '汇总 M250238 五金供应商的跟单风险',
  '看一下今天有哪些待接单供应商',
  '帮我整理需要催单的订单',
  '查询库存是否满足 M250238-P4',
  '说明一下待接单和催单中的区别',
  '汇总采购异常和下一步建议'
]

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)
const headTitle = computed(() => {
  if (currentTab.value === 'todo') return '总经理待办事项'
  if (currentTab.value === 'order') return '总经理订单中心'
  return '总经理工作台'
})
const archiveTotalText = computed(() => `${archiveTotal.value || archivedRows.value.length || 0} 条`)
const previewStatementNo = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  return displayText(firstValue(statement, ['statementNo', 'statement_no', 'statementId', 'statement_id', 'no', 'code', 'id']), '对账单')
})
const previewSummaryFields = computed(() => [
  { label: '对账单号', value: previewStatementNo.value },
  { label: '月份', value: statementPeriod(previewStatement.value) },
  { label: '币种', value: statementCurrency(previewStatement.value) },
  { label: '状态', value: statementNode(previewStatement.value) },
  { label: '未税金额', value: statementAmount(previewStatement.value, 'withoutTax') },
  { label: '税额', value: statementAmount(previewStatement.value, 'tax') },
  { label: '价税合计', value: statementAmount(previewStatement.value, 'withTax') },
  { label: '税率', value: statementTaxRate(previewStatement.value) },
  { label: '抹零', value: statementAmount(previewStatement.value, 'rounding') },
  { label: '协商扣款', value: statementAmount(previewStatement.value, 'adjust') },
  { label: '最终金额', value: statementAmount(previewStatement.value, 'final') },
  { label: '金额口径', value: statementAmountBasis(previewStatement.value), wide: true },
  { label: '说明', value: statementPreviewNote(previewStatement.value), wide: true }
])
const previewDetailRows = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  return normalizeList(
    statement.details
      || statement.detailList
      || statement.detail_list
      || statement.items
      || statement.rows
      || statement.lines
      || statement.previewRows
      || statement.preview_rows
      || statement.statementDetails
      || statement.statement_details
      || statement.rawDetail?.details
      || statement.rawDetail?.detailList
      || statement.rawDetail?.detail_list
      || statement.rawDetail?.rows
  )
})
const previewRows = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  const rows = previewDetailRows.value
  if (rows.length) {
    return rows.slice(0, 12).map((row, index) => ({
      key: displayText(row.id || row.no || row.code || index, index),
      index: index + 1,
      time: formatStatementCellTime(firstValue(row, ['occurTime', 'occur_time', 'createdAt', 'created_at', 'billTime', 'bill_time'])),
      no: displayText(firstValue(row, ['documentNo', 'document_no', 'sourceNo', 'source_no', 'billNo', 'bill_no', 'inboundNo', 'inbound_no', 'returnNo', 'return_no', 'deliveryNo', 'delivery_no', 'purchaseOrderNo', 'purchase_order_no', 'ledgerNo', 'ledger_no', 'no', 'code']), '-'),
      type: bizTypeText(firstValue(row, ['bizType', 'biz_type', 'businessType', 'business_type', 'type', 'category'])),
      mold: displayText(firstValue(row, ['moldNo', 'mold_no', 'modelNo', 'model_no', 'projectNo', 'project_no']), '-'),
      amount: moneyText(firstValue(row, ['amountWithTax', 'amount_with_tax', 'amount', 'totalAmount', 'total_amount', 'payableAmount', 'payable_amount'])),
      source: row
    }))
  }
  return [
    {
      key: 'summary',
      index: 1,
      time: statementDate(statement),
      no: previewStatementNo.value,
      type: displayText(statement.bizType || statement.biz_type || statement.type, '对账单'),
      mold: displayText(statement.moldNo || statement.mold_no || statement.projectNo || statement.project_no, '-'),
      amount: statementAmount(previewStatement.value, 'final'),
      source: statement
    }
  ]
})
const selectedChainSource = computed(() => {
  return selectedStatementChain.value?.source
    || selectedStatementChain.value
    || previewRows.value[0]?.source
    || previewStatement.value
    || {}
})
const selectedChainTitle = computed(() => displayText(firstValue(selectedChainSource.value, [
  'sourceChainNo',
  'source_chain_no',
  'chainNo',
  'chain_no',
  'documentChainNo',
  'document_chain_no',
  'documentNo',
  'document_no',
  'sourceNo',
  'source_no',
  'billNo',
  'bill_no',
  'no',
  'code'
]), previewRows.value[0]?.no || previewStatementNo.value))
const selectedChainSummary = computed(() => {
  const source = selectedChainSource.value
  return [
    {
      label: '模具/零件',
      value: displayText(firstValue(source, ['moldNo', 'mold_no', 'modelNo', 'model_no', 'projectNo', 'project_no', 'partNo', 'part_no', 'itemCode', 'item_code']), '-')
    },
    {
      label: '金额',
      value: moneyText(firstValue(source, ['amountWithTax', 'amount_with_tax', 'amount', 'totalAmount', 'total_amount', 'payableAmount', 'payable_amount']))
    },
    {
      label: '异议金额',
      value: moneyText(firstValue(source, ['disputeAmount', 'dispute_amount', 'exceptionAmount', 'exception_amount', 'abnormalAmount', 'abnormal_amount', 'differenceAmount', 'difference_amount'])),
      danger: true
    }
  ]
})
const selectedChainDocs = computed(() => {
  const source = selectedChainSource.value
  const chainText = displayText(firstValue(source, [
    'sourceChainText',
    'source_chain_text',
    'documentChainText',
    'document_chain_text',
    'chainText',
    'chain_text'
  ]), '')
  const docs = [
    ['采购单', firstValue(source, ['purchaseOrderNo', 'purchase_order_no', 'poNo', 'po_no'])],
    ['发货单', firstValue(source, ['deliveryNo', 'delivery_no', 'shipmentNo', 'shipment_no', 'sendNo', 'send_no'])],
    ['入库单', firstValue(source, ['inboundNo', 'inbound_no', 'receiveNo', 'receive_no'])],
    ['退货单', firstValue(source, ['returnNo', 'return_no'])],
    ['质检单', firstValue(source, ['inspectionNo', 'inspection_no', 'qualityNo', 'quality_no', 'qcNo', 'qc_no'])],
    ['异常单', firstValue(source, ['exceptionNo', 'exception_no', 'abnormalNo', 'abnormal_no'])]
  ]
    .filter(([, value]) => value || value === 0)
    .map(([label, value]) => ({ label, value: displayText(value, '-') }))
  if (!docs.length && chainText) return [{ label: '单据链', value: chainText }]
  return docs.length ? docs : [{ label: '单据链', value: '暂无单据链明细' }]
})
const selectedChainNote = computed(() => displayText(firstValue(selectedChainSource.value, [
  'disputeReason',
  'dispute_reason',
  'exceptionReason',
  'exception_reason',
  'abnormalReason',
  'abnormal_reason',
  'remark',
  'note',
  'description'
]), '暂无异议说明。'))
const previewFlowNodes = computed(() => {
  const statement = statementRecord(previewStatement.value || {})
  const nodes = normalizeList(
    statement.workflowNodes
      || statement.workflow_nodes
      || statement.processNodes
      || statement.process_nodes
      || statement.approvalNodes
      || statement.approval_nodes
      || statement.flowNodes
      || statement.flow_nodes
      || statement.workflowProgress?.nodes
      || statement.workflowProgress?.records
      || statement.workflowProgress?.steps
      || statement.workflowProgress?.list
      || statement.workflow_progress?.nodes
      || statement.workflow_progress?.records
      || statement.workflow_progress?.steps
      || statement.workflow_progress?.list
      || statement.rawDetail?.workflowNodes
      || statement.rawDetail?.workflow_nodes
      || statement.rawDetail?.workflowProgress?.nodes
      || statement.rawDetail?.workflowProgress?.records
  )
  if (nodes.length) {
    return nodes.map((node, index) => normalizeFlowNode(node, index))
  }
  const row = previewStatement.value || {}
  const date = statementDate(row)
  const statementNo = previewStatementNo.value
  const partner = statementPartner(row)
  return [
    { key: 'purchase-submit', title: '采购主管提交对账', status: '已通过', time: date, ...flowActor('采购主管', statementNo, '采购主管通过') },
    {
      key: 'quality-warehouse',
      title: '品质/仓库并行通过',
      status: '已通过',
      time: date,
      ...flowActor('品质 / 仓库', '品质 / 仓库', '品质、仓库已同意'),
      children: [
        { key: 'warehouse', ...flowActor('仓库', '孙宁', '仓库通过，同意') },
        { key: 'quality', ...flowActor('品质', '何雅', '品质通过，同意') }
      ]
    },
    { key: 'purchase-pass', title: '采购主管通过', status: '已通过', time: date, ...flowActor('采购主管', '赵六', '采购主管通过') },
    { key: 'finance-pass', title: '财务通过', status: '已通过', time: date, ...flowActor('财务', '陈财务', '财务通过') },
    { key: 'general-pass', title: '总经理通过', status: '已通过', time: date, ...flowActor('总经理', '刘七', '总经理通过') },
    { key: 'internal-complete', title: '内部确认完成，转供应商', status: '已完成', time: date, ...flowActor('系统', '系统', '内部确认完成，转供应商') },
    { key: 'supplier-dispute', title: '供应商金额异议', status: '已提交', time: date, ...flowActor('供应商', partner, '供应商金额异议') },
    { key: 'purchase-dispute', title: '采购主管处理异议', status: '已通过', time: date, ...flowActor('采购主管', '赵六', '采购主管处理异议') },
    { key: 'finance-dispute', title: '财务人员复核异议', status: '已通过', time: date, ...flowActor('财务', '陈财务', '财务人员已通过金额异议复核') },
    { key: 'general-dispute', title: '总经理审批异议', status: '已通过', time: date, ...flowActor('总经理', '刘七', '总经理已通过金额异议审批') },
    { key: 'supplier-confirm', title: '供应商再次确认', status: statementNode(row), time: date, ...flowActor('供应商', partner, '供应商已确认对账结果') },
    { key: 'archive', title: '归档', status: '已完成', time: date, ...flowActor('系统', '系统', '对账单已归档') }
  ]
})

function tabClass(tab) {
  return currentTab.value === tab ? 'tab-item active' : 'tab-item'
}

function drawerLinkClass(tab) {
  return currentTab.value === tab ? 'drawer-link active' : 'drawer-link'
}

function displayText(value, fallback = '-') {
  if (value === undefined || value === null || String(value).trim() === '') return fallback
  return String(value).trim()
}

function firstValue(source = {}, keys = []) {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return ''
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.list)) return value.list
  if (Array.isArray(value?.records)) return value.records
  if (Array.isArray(value?.activeTasks)) return value.activeTasks
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}

function normalizeFlowNode(node = {}, index = 0) {
  const actor = displayText(
    node.assigneeName
      || node.assignee_name
      || node.operatorName
      || node.operator_name
      || node.handlerName
      || node.handler_name
      || node.processorName
      || node.processor_name
      || node.approverName
      || node.approver_name
      || node.userName
      || node.user_name
      || node.actorName
      || node.actor_name
      || node.operator?.name
      || node.assignee?.name
      || node.user?.name
      || node.actor,
    '-'
  )
  const roleLabel = displayText(
    node.roleName
      || node.role_name
      || node.roleLabel
      || node.role_label
      || node.role
      || node.roleTitle
      || node.role_title
      || node.positionName
      || node.position_name
      || node.departmentName
      || node.department_name
      || node.operator?.roleName
      || node.assignee?.roleName
      || node.user?.roleName
      || node.nodeName
      || node.node_name
      || node.title,
    actor
  )
  return {
    key: displayText(node.id || node.nodeId || node.node_id || index, index),
    title: displayText(node.nodeName || node.node_name || node.name || node.title, `流程节点 ${index + 1}`),
    status: displayText(node.statusLabel || node.status_label || node.stateLabel || node.state_label || node.status || node.state, '-'),
    actor,
    roleLabel,
    roleShort: flowRoleInitial(roleLabel || actor),
    note: displayText(node.comment || node.remark || node.note || node.description, ''),
    time: statementDate(node),
    children: normalizeFlowChildren(node, index)
  }
}

function normalizeFlowChildren(node = {}, parentIndex = 0) {
  return normalizeList(
    node.children
      || node.childNodes
      || node.child_nodes
      || node.assignees
      || node.operators
      || node.records
      || node.items
      || node.users
  ).map((child, index) => {
    const actor = displayText(
      child.assigneeName
        || child.assignee_name
        || child.operatorName
        || child.operator_name
        || child.handlerName
        || child.handler_name
        || child.processorName
        || child.processor_name
        || child.approverName
        || child.approver_name
        || child.userName
        || child.user_name
        || child.name
        || child.actorName
        || child.actor_name
        || child.operator?.name
        || child.assignee?.name
        || child.user?.name
        || child.actor,
      '-'
    )
    const roleLabel = displayText(
      child.roleName
        || child.role_name
        || child.roleLabel
        || child.role_label
        || child.role
        || child.roleTitle
        || child.role_title
        || child.positionName
        || child.position_name
        || child.departmentName
        || child.department_name,
      actor
    )
    return {
      key: displayText(child.id || child.userId || child.user_id || child.nodeId || child.node_id || `${parentIndex}-${index}`, `${parentIndex}-${index}`),
      actor,
      roleLabel,
      roleShort: flowRoleInitial(roleLabel || actor),
      note: displayText(child.comment || child.remark || child.note || child.description || child.statusLabel || child.status_label || child.status || child.state, '')
    }
  })
}

function flowActor(roleLabel, actor, note) {
  const role = displayText(roleLabel, actor || '-')
  return {
    actor: displayText(actor, role),
    roleLabel: role,
    roleShort: flowRoleInitial(role),
    note: displayText(note, '')
  }
}

function flowRoleInitial(value = '') {
  const text = displayText(value, '')
  if (!text) return '人'
  if (text.includes('采购')) return '采'
  if (text.includes('仓')) return '仓'
  if (text.includes('品')) return '品'
  if (text.includes('财')) return '财'
  if (text.includes('总')) return '总'
  if (text.includes('供应') || text.includes('青岛')) return '供'
  if (text.includes('系统')) return '系'
  return text.slice(0, 1)
}

function moneyText(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric.toFixed(2) : displayText(value, fallback)
}

function formatStatementCellTime(value) {
  const text = displayText(value, '')
  if (!text) return '-'
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[1]}-${full[2]}-${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[1]}-${day[2]}-${day[3]}` : text
}

function bizTypeText(value) {
  const text = displayText(value, '')
  const map = {
    material: '标准采购',
    purchase: '标准采购',
    standard_purchase: '标准采购',
    outsource: '委外',
    outsourcing: '委外',
    processor: '加工',
    processing: '加工'
  }
  return map[text.toLowerCase()] || displayText(text, '对账明细')
}

const ACTIVE_TASK_STATUSES = ['pending', 'in_progress', 'waiting_external']

function taskPayload(task = {}) {
  return task.payload && typeof task.payload === 'object' ? task.payload : {}
}

function isActiveFinanceTask(task = {}) {
  const status = String(task.status || '').trim().toLowerCase()
  return ACTIVE_TASK_STATUSES.includes(status)
}

function isReadonlyReconcileReceipt(task = {}) {
  return String(task.status || '').trim().toLowerCase() === 'completed'
    && String(task.domain || '').trim().toLowerCase() === 'reconcile'
    && String(task.task_type || task.taskType || taskPayload(task).task_type || '').trim().toLowerCase() === 'reconcile_statement_external_receipt'
}

function normalizeRoleQueueSummary(data = {}) {
  const source = data?.data && typeof data.data === 'object' ? data.data : data
  const directActive = normalizeList(source.activeTasks || source.active_tasks)
  const directReadonly = normalizeList(source.readonlyTasks || source.readonly_tasks)
  if (directActive.length || directReadonly.length) {
    return {
      activeTasks: directActive.filter(isActiveFinanceTask),
      readonlyTasks: directReadonly
    }
  }
  const allTasks = normalizeList(source.items || source.tasks || source)
  return {
    activeTasks: allTasks.filter(isActiveFinanceTask),
    readonlyTasks: allTasks.filter(isReadonlyReconcileReceipt)
  }
}

function normalizeMessage(raw = {}) {
  const role = String(raw.role || raw.type || '').includes('user') ? 'user' : 'assistant'
  return {
    role,
    content: displayText(raw.content || raw.text || raw.message, ''),
    createdAt: raw.createdAt || raw.created_at || raw.time || raw.timestamp || new Date().toISOString(),
    cards: normalizeFinanceCards(raw),
    raw
  }
}

function normalizeFinanceCards(raw = {}) {
  const widgets = normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || raw.metadata?.widgets)
  return widgets.map((widget) => ({
    title: displayText(widget.title || widget.label, '审批查询'),
    desc: displayText(widget.description || widget.desc || widget.subtitle, '查看对账、扣款或付款确认事项'),
    action: widget.action || widget.type || ''
  })).filter((card) => card.title)
}

function switchTab(tab) {
  currentTab.value = tab
  drawerPopup.value?.close()
  if (tab === 'todo') loadTodo()
  if (tab === 'order') loadTraces()
  if (tab === 'chat') {
    sessionId.value = ''
    messages.value = []
    inputText.value = ''
  }
}

function openDrawer() {
  loadHistory()
  drawerPopup.value?.open('left')
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = await generalManagerAiConversationApi.getResidentSession()
  if (res.code === API_CODE_SUCCESS) {
    residentSessionId.value = displayText(res.data?.session_id || res.data?.id || res.data?.session?.id, '')
  }
  return residentSessionId.value
}

async function ensureChatSession(title = '总经理AI对话') {
  if (sessionId.value) return sessionId.value
  const res = await generalManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建会话失败')
  sessionId.value = displayText(res.data?.session_id || res.data?.id, '')
  applySession(res)
  return sessionId.value
}

async function loadTodo() {
  todoLoading.value = true
  try {
    await ensureResidentSession()
    const res = await generalManagerAiConversationApi.getRoleQueueSummary()
    if (res.code === API_CODE_SUCCESS) {
      const summary = normalizeRoleQueueSummary(res.data)
      todoItems.value = summary.activeTasks
    } else {
      todoItems.value = []
    }
  } finally {
    todoLoading.value = false
  }
  loadArchivedStatements()
}

async function loadArchivedStatements() {
  archiveLoading.value = true
  try {
    const params = {
      keyword: archiveKeyword.value.trim() || undefined,
      periodMonth: archiveMonth.value.trim() || undefined
    }
    const res = await generalManagerAiConversationApi.listArchivedStatements(params)
    if (res.code === API_CODE_SUCCESS) {
      archivedRows.value = normalizeList(res.data)
      archiveTotal.value = Number(res.total ?? res.meta?.total ?? archivedRows.value.length)
      if (!archivedRows.value.some((row) => statementKey(row) === expandedStatementKey.value)) {
        expandedStatementKey.value = ''
      }
    } else {
      archivedRows.value = []
      archiveTotal.value = 0
    }
  } finally {
    archiveLoading.value = false
  }
}

async function loadTraces() {
  traceLoading.value = true
  try {
    traceRows.value = []
  } finally {
    traceLoading.value = false
  }
}

async function loadHistory() {
  historyLoading.value = true
  try {
    const res = await generalManagerAiConversationApi.listSidebarSummaries()
    historyRows.value = res.code === API_CODE_SUCCESS
      ? normalizeList(res.data).map(normalizeSessionSummary).filter(isVisibleHistorySession)
      : []
  } finally {
    historyLoading.value = false
  }
}

function applySession(res = {}) {
  const data = res.data || {}
  const state = data.state || data.session?.state || data.conversation?.state || {}
  const rows = normalizeList(
    data.messages
      || data.message_list
      || data.conversation?.messages
      || data.session?.messages
      || state.messages
      || state.message_list
  )
  if (rows.length) {
    const normalizedRows = rows.map(normalizeMessage).filter((item) => item.content || item.cards?.length)
    messages.value = buildFinanceDisplayMessages(normalizedRows, data)
    scrollToBottom()
  }
}

function buildFinanceDisplayMessages(rows = [], data = {}) {
  const meta = extractFinanceFlowMeta(data, rows)
  if (!meta) return rows
  const eventMessages = rows.filter(isFinanceFlowEventMessage)
  if (eventMessages.length < 3) return rows
  const eventSet = new Set(eventMessages)
  const firstIndex = rows.findIndex((item) => eventSet.has(item))
  const displayRows = []
  rows.forEach((item, index) => {
    if (index === firstIndex) {
      displayRows.push({
        role: 'assistant',
        content: meta.intro,
        createdAt: item.createdAt,
        cards: [],
        flowSummary: {
          ...meta,
          lines: buildFinanceFlowLines(eventMessages)
        }
      })
    }
    if (!eventSet.has(item)) displayRows.push(item)
  })
  return displayRows
}

function extractFinanceFlowMeta(data = {}, rows = []) {
  const state = data.state || data.session?.state || data.conversation?.state || {}
  const textBucket = [
    data.title,
    data.session?.title,
    data.conversation?.title,
    state.title,
    state.conversationTitle,
    state.conversation_title,
    state.statementNo,
    state.statement_no,
    ...rows.map((item) => item.content)
  ].filter(Boolean).join(' ')
  if (!/(对账|reconcile|PRS\d{6,}|金额异议|已归档)/.test(textBucket)) return null
  const title = displayText(data.title || data.session?.title || data.conversation?.title || state.title || state.conversationTitle || state.conversation_title, '')
  const statementNo = displayText(
    state.statementNo || state.statement_no || data.statementNo || data.statement_no || textBucket.match(/PRS\d{8,}/)?.[0],
    ''
  )
  const parsed = parseFinanceReconcileTitle(title || textBucket)
  const currentNode = displayText(
    state.currentNode || state.current_node || state.currentNodeLabel || state.current_node_label || state.statusLabel || state.status_label,
    textBucket.includes('已归档') ? '已归档' : '处理中'
  )
  const intro = parsed.partnerName && parsed.month
    ? `正在进行${parsed.partnerName}的${parsed.month}月${parsed.bizTypeLabel}流程。`
    : `正在进行${parsed.bizTypeLabel || '对账'}流程。`
  const flowTitle = title || [parsed.period, parsed.partnerName, parsed.partnerTypeLabel, parsed.bizTypeLabel].filter(Boolean).join(' ')
  return {
    title: flowTitle || '对账流程',
    subtitle: [statementNo, currentNode].filter(Boolean).join(' / '),
    intro,
    currentNode,
    steps: buildFinanceFlowSteps(currentNode)
  }
}

function parseFinanceReconcileTitle(text = '') {
  const normalized = displayText(text, '').replace(/\s+/g, ' ').trim()
  const match = normalized.match(/(\d{4})-(\d{1,2})\s+(.+?)(?:\s+(供应商|加工方))?\s*(原材对账|委外对账|加工方对账|对账)/)
  if (!match) {
    return {
      period: '',
      month: '',
      partnerName: '',
      partnerTypeLabel: normalized.includes('加工方') ? '加工方' : normalized.includes('供应商') ? '供应商' : '',
      bizTypeLabel: normalized.includes('委外') || normalized.includes('加工') ? '委外对账' : '原材对账'
    }
  }
  return {
    period: `${match[1]}-${match[2].padStart(2, '0')}`,
    month: String(Number(match[2])),
    partnerName: match[3].trim(),
    partnerTypeLabel: match[4] || '',
    bizTypeLabel: match[5] === '加工方对账' ? '委外对账' : match[5]
  }
}

function isFinanceFlowEventMessage(message = {}) {
  if (message.role === 'user') return false
  const content = displayText(message.content, '')
  return /(对账|审批|异议|归档|供应商|采购主管|财务人员|总经理|品质人员|仓库人员|内部审批)/.test(content)
}

function buildFinanceFlowLines(eventMessages = []) {
  const lines = []
  eventMessages.forEach((message) => {
    displayText(message.content, '').split(/\n+/).forEach((line) => {
      const normalized = line.trim()
      if (normalized && !lines.includes(normalized)) lines.push(normalized)
    })
  })
  return lines
}

function buildFinanceFlowSteps(currentNode = '') {
  const titles = [
    '采购主管提交对账',
    '品质/仓库并行通过',
    '内部审批完成',
    '供应商金额异议',
    '采购主管处理异议',
    '财务通过',
    '总经理通过',
    '异议审批完成',
    '供应商再次确认',
    '归档'
  ]
  const archived = String(currentNode).includes('归档')
  return titles.map((title) => ({
    title,
    time: archived ? '' : title === currentNode ? '处理中' : '',
    done: archived || title.includes(currentNode)
  }))
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  currentTab.value = 'chat'
  messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), cards: [] })
  scrollToBottom()
  try {
    const id = await ensureChatSession(content.slice(0, 28) || '总经理AI对话')
    const res = await generalManagerAiConversationApi.sendMessage(id, content)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    const sessionRes = await generalManagerAiConversationApi.getSession(id)
    if (sessionRes.code === API_CODE_SUCCESS) {
      const before = messages.value.length
      applySession(sessionRes)
      if (messages.value.length > before) return
    }
    messages.value.push(buildFallbackReply(content))
    scrollToBottom()
  } catch (error) {
    messages.value.push(buildFallbackReply(content))
    toast.showErrorToast(error?.message || '发送失败，已显示本地总经理建议')
    scrollToBottom()
  } finally {
    sending.value = false
  }
}

function sendSuggestion(text) {
  inputText.value = text
  sendMessage()
}

function buildFallbackReply(content) {
  const isReconcile = /对账|扣款|付款|金额|发票|结算/.test(content)
  return {
    role: 'assistant',
    createdAt: new Date().toISOString(),
    content: isReconcile
      ? `已按总经理角色梳理“${content}”：建议先核对对账单归档状态、金额口径、扣款来源和付款确认节点，再回到对账单管理查看明细。`
      : `已收到“${content}”。总经理 AI 可继续帮你查询审批详情、整理风险、说明处理意见和对账归档记录。`,
    cards: [
      { title: '采购对账', desc: '打开对账单管理，查看归档对账记录和明细', action: 'reconcile' }
    ]
  }
}

function handleFinanceCard(card) {
  if (card.action === 'reconcile' || card.title.includes('对账')) {
    uni.navigateTo({ url: '/pages/reconcile/statement/index' })
  }
}

function fillTodoPrompt(item) {
  currentTab.value = 'chat'
  inputText.value = `${displayText(item.title || item.statementNo, '总经理待办')} 如何处理`
}

function toggleTodo(item) {
  const key = todoKey(item)
  expandedTodoKey.value = expandedTodoKey.value === key ? '' : key
}

function todoTitle(item = {}) {
  const statement = statementRecord(item)
  const no = displayText(statement.statementNo || statement.statement_no || statement.no || statement.code || item.statementNo || item.statement_no, '')
  const title = displayText(item.title || statement.title || item.name || statement.name, '')
  if (title && no && !title.includes(no)) return `${title}： ${no}`
  return displayText(title || no, '总经理待办')
}

function todoSubtitle(item = {}) {
  const summary = displayText(item.summary || item.description || statementProcessingText(item), '')
  if (summary && summary !== '-') return summary
  return statementSubtitle(item)
}

function todoStatus(item = {}) {
  return displayText(item.statusLabel || item.status_label || item.statusName || item.status_name || item.status || statementNode(item), '待处理')
}

function todoDate(item = {}) {
  const statement = statementRecord(item)
  const text = displayText(item.updatedAt || item.updated_at || item.createdAt || item.created_at || statement.updatedAt || statement.updated_at || statement.createdAt || statement.created_at, '')
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[2]}/${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[2]}/${day[3]}` : ''
}

function toggleStatement(row) {
  const key = statementKey(row)
  expandedStatementKey.value = expandedStatementKey.value === key ? '' : key
}

async function openStatement(row) {
  const base = statementRecord(row || {})
  previewStatement.value = base
  previewFlowVisible.value = true
  previewSideMode.value = 'flow'
  selectedStatementChain.value = null
  statementPreviewPopup.value?.open('center')
  let statementId = firstValue(base, ['id', 'statementId', 'statement_id'])
  let resolvedBase = base

  previewLoading.value = true
  try {
    if (!statementId && previewStatementNo.value && previewStatementNo.value !== '对账单') {
      const lookup = await generalManagerAiConversationApi.findStatementByNo(previewStatementNo.value)
      if (lookup.code === API_CODE_SUCCESS && lookup.data) {
        resolvedBase = {
          ...base,
          ...statementRecord(lookup.data)
        }
        previewStatement.value = resolvedBase
        statementId = firstValue(resolvedBase, ['id', 'statementId', 'statement_id'])
      }
    }
    if (!statementId) return
    const res = await generalManagerAiConversationApi.getStatementDetail(statementId)
    if (res.code === API_CODE_SUCCESS && res.data) {
      previewStatement.value = {
        ...resolvedBase,
        ...statementRecord(res.data),
        rawDetail: res.data
      }
    }
  } catch (error) {
    console.warn('load statement detail failed', error)
  } finally {
    previewLoading.value = false
  }
}

function closeStatementPreview() {
  statementPreviewPopup.value?.close()
}

function showPreviewFlow() {
  previewSideMode.value = 'flow'
  previewFlowVisible.value = true
}

function openStatementChain(row = {}) {
  selectedStatementChain.value = row
  previewSideMode.value = 'chain'
  previewFlowVisible.value = true
}

function downloadStatement(row) {
  const statement = statementRecord(row)
  const url = statement.downloadUrl || statement.download_url || row.downloadUrl || row.download_url
  if (!url) {
    toast.showToast('暂无可下载文件')
    return
  }
  uni.downloadFile({
    url,
    success: (res) => {
      if (res.tempFilePath) uni.openDocument({ filePath: res.tempFilePath, showMenu: true })
    }
  })
}

async function openHistory(session) {
  if (!session?.sessionId) return
  drawerPopup.value?.close()
  currentTab.value = 'chat'
  sessionId.value = session.sessionId
  messages.value = []
  inputText.value = ''
  try {
    const res = await generalManagerAiConversationApi.getSession(session.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySession(res)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载历史会话失败')
  }
}

function normalizeSessionSummary(session = {}) {
  const updatedAt = session.updatedAt || session.updated_at || session.lastMessageAt || session.last_message_at || session.createdAt || session.created_at || new Date().toISOString()
  return {
    sessionId: displayText(session.sessionId || session.session_id || session.id, ''),
    title: displayText(session.title || session.name, '总经理对话'),
    roleResidentKey: displayText(session.roleResidentKey || session.role_resident_key || session.roleContextKey || session.role_context_key, ''),
    conversationKind: displayText(session.conversationKind || session.conversation_kind || session.kind || session.sessionKind || session.session_kind, ''),
    timeLabel: relativeTime(updatedAt)
  }
}

function isVisibleHistorySession(session = {}) {
  if (!session.sessionId) return false
  const title = displayText(session.title, '')
  const kind = displayText(session.conversationKind, '').toLowerCase()
  if (kind === 'todo') return false
  if (kind.includes('resident')) return false
  if (title.endsWith('常驻会话') || title.endsWith('待办事项')) return false
  return true
}

function legacyStatementKey(row = {}) {
  return displayText(row.id || row.statementId || row.statementNo || JSON.stringify(row), Math.random())
}

function legacyStatementTitle(row = {}) {
  return displayText(row.statementNo || row.title || row.periodName || row.periodMonth, '已归档对账单')
}

function legacyStatementSubtitle(row = {}) {
  const partner = displayText(row.partnerName || row.supplierName || row.processorName || row.counterpartyName, '供应商/加工方')
  const amount = displayText(row.totalAmount || row.statementAmount || row.payableAmount, '')
  return amount ? `${partner} · ${amount}` : partner
}

function legacyStatementDate(row = {}) {
  const text = displayText(row.archivedAt || row.updatedAt || row.createdAt || row.periodMonth, '')
  return text ? text.slice(5, 10).replace('-', '/') : '-'
}

function statementRecord(row = {}) {
  const payload = taskPayload(row)
  const data = row.data && typeof row.data === 'object' ? row.data : {}
  const detail = row.detail && typeof row.detail === 'object' ? row.detail : {}
  const statement = payload.statement && typeof payload.statement === 'object' ? payload.statement : {}
  const rowStatement = row.statement && typeof row.statement === 'object' ? row.statement : {}
  const dataStatement = data.statement && typeof data.statement === 'object' ? data.statement : {}
  const detailStatement = detail.statement && typeof detail.statement === 'object' ? detail.statement : {}
  const preview = payload.preview && typeof payload.preview === 'object' ? payload.preview : {}
  const workflowProgress = row.workflowProgress || row.workflow_progress || row.processProgress || row.process_progress || row.approvalProgress || row.approval_progress || data.workflowProgress || data.workflow_progress || data.processProgress || data.process_progress || payload.workflowProgress || payload.workflow_progress || payload.processProgress || payload.process_progress || statement.workflowProgress || statement.workflow_progress || rowStatement.workflowProgress || rowStatement.workflow_progress || {}
  const details = row.details || row.detailList || row.detail_list || row.items || row.rows || data.details || data.detailList || data.detail_list || data.rows || detail.details || detail.detailList || detail.detail_list || detail.rows || payload.details || payload.detailList || payload.detail_list || payload.rows || statement.details || statement.detailList || statement.detail_list || statement.rows || rowStatement.details || rowStatement.detailList || rowStatement.detail_list || rowStatement.rows || dataStatement.details || detailStatement.details || preview.details || preview.rows
  const workflowNodes = row.workflowNodes || row.workflow_nodes || row.processNodes || row.process_nodes || row.approvalNodes || row.approval_nodes || row.flowNodes || row.flow_nodes || data.workflowNodes || data.workflow_nodes || data.processNodes || data.process_nodes || payload.workflowNodes || payload.workflow_nodes || payload.processNodes || payload.process_nodes || statement.workflowNodes || statement.workflow_nodes || rowStatement.workflowNodes || rowStatement.workflow_nodes || workflowProgress.nodes || workflowProgress.records || workflowProgress.steps || workflowProgress.list
  return {
    ...row,
    ...data,
    ...payload,
    ...preview,
    ...detail,
    ...statement,
    ...rowStatement,
    ...dataStatement,
    ...detailStatement,
    details,
    workflowNodes,
    workflowProgress
  }
}

function applyArchiveFilters() {
  const keyword = archiveKeyword.value.trim().toLowerCase()
  const month = archiveMonth.value.trim().toLowerCase()
  archivedRows.value = archivedAllRows.value.filter((row) => {
    const statement = statementRecord(row)
    const keywordText = [
      statementTitle(row),
      statementPartner(row),
      statement.statementNo,
      statement.statement_no,
      statement.periodName,
      statement.period_name
    ].join(' ').toLowerCase()
    const monthText = [
      statementPeriod(row),
      statement.periodMonth,
      statement.period_month,
      statement.createdAt,
      statement.created_at,
      statement.archivedAt,
      statement.archived_at
    ].join(' ').toLowerCase()
    return (!keyword || keywordText.includes(keyword)) && (!month || monthText.includes(month))
  })
}

function statementKey(row = {}) {
  const statement = statementRecord(row)
  return displayText(statement.id || statement.statementId || statement.statement_id || statement.statementNo || statement.statement_no || row.id || JSON.stringify(row), Math.random())
}

function statementTitle(row = {}) {
  const statement = statementRecord(row)
  const no = displayText(firstValue(statement, ['statementNo', 'statement_no', 'statementId', 'statement_id', 'no', 'code', 'id']), '')
  const title = displayText(statement.title || statement.name, '')
  if (title && title.includes('已归档')) return title
  if (no) return `已归档： ${no}`
  return displayText(title || statement.periodName || statement.period_name || statement.periodMonth || statement.period_month, '已归档对账单')
}

function statementSubtitle(row = {}) {
  const partner = statementPartner(row)
  const period = statementPeriod(row)
  return period && period !== '-' ? `对账对象：${partner} / ${period}` : `对账对象：${partner}`
}

function statementDate(row = {}) {
  const statement = statementRecord(row)
  const text = displayText(firstValue(statement, ['archivedAt', 'archived_at', 'updatedAt', 'updated_at', 'createdAt', 'created_at', 'finishedAt', 'finished_at', 'periodMonth', 'period_month']), '')
  const normalized = text.replace('T', ' ')
  const full = normalized.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (full) return `${full[2]}/${full[3]} ${full[4]}:${full[5]}`
  const day = normalized.match(/(\d{4})-(\d{2})-(\d{2})/)
  return day ? `${day[2]}/${day[3]}` : '-'
}

function statementPartner(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['partnerName', 'partner_name', 'supplierName', 'supplier_name', 'processorName', 'processor_name', 'counterpartyName', 'counterparty_name', 'companyName', 'company_name', 'vendorName', 'vendor_name', 'partner']), '供应商/加工方')
}

function statementPeriod(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['periodMonth', 'period_month', 'periodName', 'period_name', 'accountPeriod', 'account_period', 'statementMonth', 'statement_month', 'billingMonth', 'billing_month', 'month', 'period']), '-')
}

function statementNode(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['currentNode', 'current_node', 'nodeName', 'node_name', 'statusLabel', 'status_label', 'statusName', 'status_name', 'currentStatus', 'current_status', 'status']), '已归档')
}
function statementAmount(row = {}, type = 'total') {
  const statement = statementRecord(row)
  const amountMap = {
    withoutTax: firstValue(statement, ['amountWithoutTax', 'amount_without_tax', 'untaxedAmount', 'untaxed_amount', 'noTaxAmount', 'no_tax_amount', 'netAmount', 'net_amount', 'subtotalAmount', 'subtotal_amount']),
    tax: firstValue(statement, ['taxAmount', 'tax_amount']),
    withTax: firstValue(statement, ['amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount', 'statementAmount', 'statement_amount', 'payableAmount', 'payable_amount', 'invoiceAmount', 'invoice_amount']),
    invoice: firstValue(statement, ['invoiceAmount', 'invoice_amount', 'finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount']),
    total: firstValue(statement, ['finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'invoiceAmount', 'invoice_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount', 'statementAmount', 'statement_amount', 'payableAmount', 'payable_amount']),
    final: firstValue(statement, ['finalAmount', 'final_amount', 'finalInvoiceAmount', 'final_invoice_amount', 'settleAmount', 'settle_amount', 'invoiceAmount', 'invoice_amount', 'amountWithTax', 'amount_with_tax', 'totalAmount', 'total_amount']),
    adjust: firstValue(statement, ['adjustAmount', 'adjust_amount', 'adjustmentAmount', 'adjustment_amount', 'deductionAmount', 'deduction_amount', 'negotiatedDeduction', 'negotiated_deduction']),
    rounding: firstValue(statement, ['roundingAmount', 'rounding_amount', 'roundOffAmount', 'round_off_amount', 'roundAmount', 'round_amount'])
  }
  if ((type === 'final' || type === 'total' || type === 'invoice') && (amountMap[type] === undefined || amountMap[type] === null || amountMap[type] === '')) {
    const withTax = Number(amountMap.withTax)
    const adjust = Number(amountMap.adjust || 0)
    const rounding = Number(amountMap.rounding || 0)
    if (Number.isFinite(withTax)) return moneyText(withTax - adjust - rounding)
  }
  return moneyText(amountMap[type])
}

function statementCurrency(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['currencyName', 'currency_name', 'currency', 'currencyCode', 'currency_code']), '人民币')
}

function statementTaxRate(row = {}) {
  const statement = statementRecord(row)
  const value = firstValue(statement, ['taxRate', 'tax_rate', 'rate'])
  if (!value && value !== 0) return '-'
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return displayText(value, '-')
  return `${(numeric > 1 ? numeric : numeric * 100).toFixed(2)}%`
}

function statementAmountBasis(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['amountBasis', 'amount_basis', 'calculationBasis', 'calculation_basis', 'amountFormula', 'amount_formula']), '价税合计 - 协商扣款 - 抹零')
}

function statementPreviewNote(row = {}) {
  const statement = statementRecord(row)
  return displayText(firstValue(statement, ['previewNote', 'preview_note', 'description', 'remark', 'note']), '此区域仅用于系统查看，不参与供应商对账 Excel 导出；下方表格为对账模板。')
}

function statementExceptionCount(row = {}) {
  const statement = statementRecord(row)
  return displayText(statement.exceptionCount ?? statement.exception_count ?? statement.disputeCount ?? statement.dispute_count ?? statement.abnormalCount ?? statement.abnormal_count, '0')
}

function statementProcessingText(row = {}) {
  const statement = statementRecord(row)
  const text = statement.processingText || statement.processing_text || statement.handleSuggestion || statement.handle_suggestion || statement.remark || statement.note || statement.summary
  return displayText(text, '暂无处理说明。')
}

function todoKey(item = {}) {
  return displayText(item.id || item.taskId || item.statementNo || JSON.stringify(item), Math.random())
}

function traceKey(item = {}) {
  return displayText(item.id || item.trace_key || item.orderNo || item.requestNo || JSON.stringify(item), Math.random())
}

function messageKey(message, index) {
  return `${message.createdAt || ''}-${index}`
}

function inlineMessageParts(text = '') {
  const source = displayText(text, '')
  const parts = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match
  while ((match = pattern.exec(source))) {
    if (match.index > lastIndex) {
      parts.push({ text: source.slice(lastIndex, match.index), className: '' })
    }
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push({ text: token.slice(2, -2), className: 'inline-strong' })
    } else {
      parts.push({ text: token.slice(1, -1), className: 'inline-code' })
    }
    lastIndex = pattern.lastIndex
  }
  if (lastIndex < source.length) {
    parts.push({ text: source.slice(lastIndex), className: '' })
  }
  return parts.length ? parts : [{ text: source, className: '' }]
}

function messageContentBlocks(content = '') {
  const lines = displayText(content, '').replace(/\r/g, '').split('\n')
  const blocks = []
  lines.forEach((line) => {
    const text = line.trim()
    if (!text) return
    const bullet = text.match(/^[-*•]\s+(.+)$/)
    blocks.push({
      type: bullet ? 'bullet' : 'paragraph',
      parts: inlineMessageParts(bullet ? bullet[1] : text)
    })
  })
  return blocks.length ? blocks : [{ type: 'paragraph', parts: inlineMessageParts(content) }]
}

function formatTime(value) {
  const text = displayText(value, '').replace('T', ' ')
  const match = text.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}/${match[2]} ${match[3]}:${match[4]}` : text.slice(5, 16)
}

function relativeTime(value) {
  const diff = Date.now() - new Date(value || Date.now()).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'bottom-anchor'
    })
  })
}

onLoad(() => {
  loadHistory()
})

onShow(() => {
  if (initialized.value) return
  initialized.value = true
  loadTodo()
})
</script>

<style scoped>
.finance-page{height:calc(100vh - 44px);max-height:calc(100vh - 44px);background:#f3f7fb;color:#0f172a;display:flex;flex-direction:column;overflow:hidden}.role-head{padding:18rpx 20rpx;background:#fff;display:flex;align-items:center;gap:16rpx;border-bottom:1rpx solid #dbe4ef;position:sticky;top:0;z-index:20;flex-shrink:0}.menu-btn{width:50rpx;height:50rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.role-title-wrap{min-width:0}.role-title{display:block;font-size:31rpx;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.role-subtitle{display:block;margin-top:4rpx;color:#64748b;font-size:23rpx}.tabs{padding:14rpx 20rpx;background:#eef3f9;border-bottom:1rpx solid #dbe4ef;display:grid;grid-template-columns:repeat(3,1fr);gap:10rpx;position:sticky;top:0;z-index:19;flex-shrink:0}.tab-item{height:70rpx;margin:0;padding:0 8rpx;border:0;border-radius:14rpx;background:transparent;display:flex;align-items:center;justify-content:center;gap:8rpx}.tab-item text{font-size:24rpx;font-weight:900}.tab-item.active{background:#dbe7f6}.body-scroll{flex:1;min-height:0;height:0;overflow:hidden}.body-inner{padding:20rpx;box-sizing:border-box}.title-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:18rpx}.page-title{font-size:38rpx;font-weight:900}.panel{width:100%;margin-bottom:20rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;box-shadow:0 10rpx 28rpx rgba(15,23,42,.05);box-sizing:border-box;overflow:hidden}.panel-head,.archive-head{min-height:88rpx;padding:18rpx 22rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:14rpx;box-sizing:border-box}.panel-title{display:block;font-size:28rpx;font-weight:900}.panel-subtitle{display:block;color:#64748b;font-size:21rpx}.refresh-btn,.small-btn,.expand-btn{height:58rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:flex;align-items:center;justify-content:center;gap:8rpx;color:#334155;font-size:22rpx;font-weight:800}.todo-list{padding:20rpx 22rpx;display:grid;gap:14rpx}.todo-card{width:100%;min-height:86rpx;margin:0;padding:16rpx 18rpx;border:1rpx solid #d6e1ee;border-radius:10rpx;background:#fff;display:flex;align-items:center;justify-content:space-between;text-align:left}.todo-card view{display:grid;gap:6rpx}.todo-card view text:first-child{font-size:27rpx;font-weight:900}.todo-card view text:last-child,.todo-card>text{color:#64748b;font-size:22rpx}.empty-card{margin:24rpx 22rpx;padding:24rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:18rpx}.empty-card view{display:grid;gap:4rpx}.empty-card view text:first-child{font-size:26rpx;font-weight:900}.empty-card view text:last-child{color:#64748b;font-size:22rpx}.archive-tools{padding:18rpx 22rpx;border-bottom:1rpx solid #eef2f7;display:grid;grid-template-columns:1fr 150rpx 116rpx;gap:12rpx}.tool-input{height:62rpx;padding:0 14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;align-items:center;gap:8rpx;box-sizing:border-box}.tool-input input{flex:1;height:58rpx;font-size:23rpx}.search-btn{height:62rpx;margin:0;border:0;border-radius:10rpx;background:#2f6f5f;color:#fff;display:flex;align-items:center;justify-content:center;gap:6rpx;font-size:23rpx;font-weight:900}.archive-list{padding:12rpx 22rpx 22rpx;display:grid;gap:12rpx}.archive-row{width:100%;margin:0;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;justify-content:space-between;text-align:left;gap:12rpx}.archive-row view:first-child{display:grid;gap:5rpx;min-width:0}.archive-row view:first-child text:first-child{font-size:25rpx;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.archive-row view:first-child text:last-child,.archive-date{color:#64748b;font-size:21rpx}.archive-actions{display:grid;justify-items:end;gap:6rpx}.archive-actions view{display:flex;gap:10rpx;color:#2563eb;font-size:21rpx;font-weight:800}.plain-state{padding:18rpx;color:#64748b;font-size:24rpx}.order-search{margin-bottom:18rpx;min-height:66rpx;padding:0 10rpx 0 18rpx;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;display:flex;align-items:center;gap:12rpx}.order-search input{flex:1;height:66rpx;font-size:24rpx}.order-search button{width:86rpx;height:52rpx;margin:0;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:23rpx;font-weight:900}.order-panel{padding:22rpx}.trace-list{margin-top:18rpx;display:grid;gap:10rpx}.trace-row{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;justify-content:space-between;gap:10rpx}.trace-row text{font-size:22rpx}.chat-view{min-height:100%;padding-bottom:170rpx;box-sizing:border-box}.chat-home{min-height:760rpx;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.hero-title{font-size:44rpx;font-weight:900;margin-bottom:36rpx}.suggestions{display:flex;flex-wrap:wrap;justify-content:center;gap:14rpx}.suggestions button{width:auto;height:56rpx;margin:0;padding:0 22rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;color:#0f172a;font-size:23rpx}.message-row{display:flex;align-items:flex-start;margin-bottom:28rpx}.message-row.user-row{flex-direction:row-reverse}.avatar{width:58rpx;height:58rpx;border-radius:50%;background:#3f7d6d;color:#fff;font-size:23rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.message-main{max-width:82%;min-width:0;margin-left:12rpx}.user-row .message-main{margin-left:0;margin-right:12rpx;display:flex;flex-direction:column;align-items:flex-end}.message-meta{margin-bottom:6rpx;display:flex;align-items:center;gap:8rpx;color:#64748b;font-size:20rpx}.me-badge{width:52rpx;height:52rpx;border-radius:50%;background:#2563eb;color:#fff!important;display:flex;align-items:center;justify-content:center;font-size:22rpx!important;font-weight:900}.bubble{padding:18rpx 20rpx;border-radius:14rpx;font-size:27rpx;line-height:1.55;text-align:left}.ai-bubble{background:#fff}.user-bubble{background:#2563eb;color:#fff}.message-cards{margin-top:16rpx;display:grid;gap:10rpx}.message-card{width:100%;margin:0;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;gap:12rpx;text-align:left}.message-card view{display:grid;gap:4rpx}.message-card view text:first-child{font-size:24rpx;font-weight:900}.message-card view text:last-child{color:#64748b;font-size:21rpx}.bottom-anchor{height:1rpx}.composer{margin:0 20rpx 10rpx;padding:18rpx 76rpx 18rpx 20rpx;border:1rpx solid #dbe4ef;border-radius:18rpx;background:#fff;box-shadow:0 -8rpx 26rpx rgba(15,23,42,.05);position:relative;box-sizing:border-box}.composer-input{width:100%;min-height:66rpx;max-height:180rpx;font-size:26rpx;line-height:1.55}.composer-placeholder{color:#64748b;font-size:26rpx}.send-btn{position:absolute;right:18rpx;bottom:18rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#111827;display:flex;align-items:center;justify-content:center}.send-btn[disabled]{background:#e5e7eb}.risk-tip{padding:0 20rpx calc(12rpx + env(safe-area-inset-bottom));color:#64748b;font-size:21rpx}.drawer{width:560rpx;max-width:82vw;height:100vh;padding:24rpx 20rpx;background:#f8fafc;box-sizing:border-box}.drawer-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.drawer-head text{font-size:30rpx;font-weight:900}.drawer-head button{width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.drawer-link{width:100%;height:72rpx;margin:12rpx 0 0;padding:0 18rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:flex-start;gap:12rpx;font-size:25rpx;font-weight:900}.drawer-link.active{background:#dbe7f6}.drawer-section{margin-top:18rpx;padding-top:18rpx;border-top:1rpx solid #e2e8f0}.drawer-title{display:flex;gap:10rpx;padding:0 14rpx 14rpx;color:#64748b;font-size:27rpx;font-weight:900}.session-empty{padding:16rpx 14rpx;color:#94a3b8;font-size:24rpx}.session-row{width:100%;height:64rpx;margin:0;padding:0 14rpx;border:0;background:transparent;display:flex;align-items:center;justify-content:space-between;gap:10rpx;text-align:left}.session-row text:first-child{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:24rpx}.session-row text:last-child{color:#94a3b8;font-size:22rpx}
.finance-flow-title{margin-bottom:16rpx;padding-bottom:12rpx;border-bottom:1rpx solid #e2e8f0;display:grid;gap:4rpx;text-align:center}.finance-flow-title text:first-child{font-size:28rpx;font-weight:900}.finance-flow-title text:last-child{color:#64748b;font-size:21rpx}.finance-flow-strip{width:100%;margin:0 0 18rpx}.finance-flow-steps{min-width:960rpx;display:grid;grid-template-columns:repeat(10,1fr);align-items:start}.finance-flow-step{position:relative;display:grid;justify-items:center;gap:6rpx;color:#64748b;font-size:20rpx;text-align:center}.finance-flow-step:before{content:"";position:absolute;top:11rpx;left:-50%;right:50%;height:2rpx;background:#bfdbfe}.finance-flow-step:first-child:before{display:none}.flow-dot{width:22rpx;height:22rpx;border:4rpx solid #93c5fd;border-radius:50%;background:#fff;box-sizing:border-box;z-index:1}.finance-flow-step.done .flow-dot{border-color:#3b82f6;background:#dbeafe}.finance-flow-step text:nth-child(2){font-weight:800;color:#0f172a}.finance-flow-step text:nth-child(3){min-height:22rpx;color:#64748b}.finance-flow-card{display:grid;gap:16rpx}.finance-flow-intro{font-size:27rpx;line-height:1.6}.finance-current-node{display:flex;align-items:center;gap:8rpx;padding:8rpx 12rpx;border-radius:8rpx;background:#f1f5f9;width:max-content;max-width:100%;box-sizing:border-box}.finance-current-node text:first-child{font-weight:900}.finance-current-node text:last-child{color:#0f172a}.finance-flow-events{padding-top:10rpx;border-top:1rpx solid #e2e8f0;display:grid;gap:14rpx}.finance-flow-events text{font-size:25rpx;line-height:1.65}.composer{padding-top:14rpx}.composer-tools{margin-bottom:10rpx;display:flex;align-items:center;gap:10rpx}.composer-tool{width:auto;height:48rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;background:#f8fafc;display:flex;align-items:center;gap:8rpx;color:#334155;font-size:22rpx;font-weight:800}.archive-tools{grid-template-columns:minmax(0,1fr) 132rpx 148rpx;gap:8rpx}.tool-input{min-width:0}.search-btn{min-width:148rpx;padding:0 14rpx;white-space:nowrap;line-height:1;box-sizing:border-box}.search-btn text{display:inline-block;white-space:nowrap;word-break:keep-all;line-height:1}.search-btn .uni-icons{flex-shrink:0}
.archive-row-block{border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;overflow:hidden}.archive-row-block .archive-row{border:0;border-radius:0;background:#f8fafc}.archive-badges{display:flex;gap:8rpx;justify-content:flex-end;flex-wrap:wrap}.archive-badge{padding:3rpx 10rpx;border-radius:999rpx;font-size:20rpx;font-weight:800}.archive-badge.done{color:#047857;background:#dcfce7;border:1rpx solid #86efac}.archive-badge.status{color:#1d4ed8;background:#eff6ff;border:1rpx solid #bfdbfe}.archive-detail{padding:16rpx;border-top:1rpx solid #e2e8f0;background:#fff}.archive-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10rpx}.archive-detail-grid view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.archive-detail-grid text:first-child{color:#64748b;font-size:20rpx}.archive-detail-grid text:last-child{font-size:24rpx;font-weight:900}.archive-processing{margin-top:14rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f1f5f9;display:grid;gap:10rpx}.archive-processing view{display:flex;justify-content:space-between;gap:12rpx}.archive-processing view text:first-child{font-size:24rpx;font-weight:900}.archive-processing view text:last-child{color:#64748b;font-size:20rpx}.archive-processing>text{font-size:23rpx;line-height:1.55;font-weight:800}.archive-detail-actions{margin-top:14rpx;display:flex;justify-content:flex-end;gap:12rpx}.archive-detail-actions button{width:auto;height:52rpx;margin:0;padding:0 18rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:900}
.drawer-close-btn{width:58rpx!important;height:58rpx!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:#eef2f7!important;color:#64748b!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:46rpx!important;font-weight:300!important;line-height:54rpx!important;font-family:Arial,sans-serif!important}.finance-page button::after{border:0}.tabs{border-bottom:0;box-shadow:none}.tab-item,.drawer-link{border:0!important;box-shadow:none!important}.panel{border:0;box-shadow:none}.todo-card,.archive-row{box-shadow:none}.drawer-head,.drawer-section{border-color:#e8eef6}
.archive-row-block{background:#fff}.archive-row-block .archive-row{min-height:112rpx;padding:16rpx;background:#f8fafc;align-items:flex-start}.archive-main{min-width:0;flex:1;display:grid;gap:8rpx}.archive-actions{min-width:110rpx;display:flex!important;flex-direction:column;align-items:flex-end;justify-content:space-between;gap:12rpx}.archive-link-row{display:flex!important;gap:14rpx;color:#2563eb;font-size:22rpx;font-weight:900;white-space:nowrap}.archive-badges{display:none!important}.archive-date{white-space:nowrap}
.todo-row-block{border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;overflow:hidden}.todo-row-block .todo-card{min-height:118rpx;padding:18rpx;background:#f8fafc;border:0;border-radius:0;align-items:flex-start;gap:16rpx}.todo-main{min-width:0;flex:1;display:grid!important;gap:8rpx}.todo-main text:first-child{font-size:27rpx!important;font-weight:900;color:#0f172a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.todo-main text:last-child{font-size:22rpx!important;color:#64748b;line-height:1.45;white-space:normal}.todo-actions{min-width:112rpx;display:flex!important;flex-direction:column;align-items:flex-end;gap:8rpx}.todo-status{padding:4rpx 12rpx;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:21rpx;font-weight:900}.todo-date{color:#64748b;font-size:20rpx}.todo-link-row{display:flex!important;gap:14rpx;color:#2563eb;font-size:22rpx;font-weight:900;white-space:nowrap}.todo-detail{padding:16rpx;border-top:1rpx solid #e2e8f0;background:#fff}
.order-search{height:74rpx;min-height:74rpx;padding:0 8rpx 0 18rpx;border-color:#d7e4f3;border-radius:14rpx;box-shadow:0 6rpx 18rpx rgba(15,23,42,.04);box-sizing:border-box;overflow:hidden}.order-search .uni-icons{flex-shrink:0}.order-search input{min-width:0;height:72rpx;color:#0f172a}.order-search button{width:112rpx;min-width:112rpx;height:56rpx;padding:0;margin:0;white-space:nowrap;line-height:1;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-color:#bfdbfe;background:#eff6ff;color:#1d4ed8}.order-search button[disabled]{opacity:.65}
.statement-preview-modal{width:92vw;max-width:1520rpx;max-height:88vh;background:#fff;border-radius:14rpx;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 32rpx 80rpx rgba(15,23,42,.28)}.statement-preview-head{min-height:96rpx;padding:18rpx 24rpx;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:18rpx;box-sizing:border-box}.statement-preview-kicker{display:block;color:#047857;font-size:22rpx;font-weight:900}.statement-preview-title{display:block;margin-top:4rpx;font-size:30rpx;font-weight:900;color:#0f172a}.statement-preview-actions{display:flex;align-items:center;gap:10rpx}.statement-preview-actions button{width:auto;height:56rpx;margin:0;padding:0 18rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;color:#0f172a;font-size:22rpx;font-weight:800}.statement-preview-close{width:58rpx!important;padding:0!important;border-radius:50%!important;font-size:40rpx!important;line-height:48rpx!important;color:#334155!important}.statement-preview-body{height:calc(88vh - 96rpx);background:#fff}.statement-preview-layout{padding:20rpx;display:grid;grid-template-columns:minmax(0,1fr) 360rpx;gap:18rpx;box-sizing:border-box}.statement-preview-main,.statement-preview-flow{min-width:0}.statement-preview-loading{margin-bottom:12rpx;padding:12rpx 16rpx;border:1rpx solid #bfdbfe;border-radius:10rpx;background:#eff6ff;color:#1d4ed8;font-size:22rpx;font-weight:800}.statement-preview-section{display:block;margin-bottom:12rpx;font-size:25rpx;font-weight:900}.statement-summary-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1rpx solid #dbe4ef;border-radius:8rpx;overflow:hidden}.statement-summary-grid view{min-height:70rpx;padding:12rpx 16rpx;border-right:1rpx solid #e2e8f0;border-bottom:1rpx solid #e2e8f0;display:grid;gap:4rpx;background:#f8fafc;box-sizing:border-box}.statement-summary-grid view:nth-child(3n){border-right:0}.statement-summary-grid text:first-child{color:#64748b;font-size:20rpx}.statement-summary-grid text:last-child{font-size:24rpx;font-weight:900}.statement-sheet{margin-top:18rpx;padding:16rpx;border:1rpx solid #dbe4ef;background:#fff;min-height:520rpx}.statement-sheet-company{display:block;text-align:center;font-size:30rpx;font-weight:900}.statement-sheet-name{display:block;margin:10rpx 0 18rpx;text-align:center;font-size:28rpx;font-weight:900}.statement-table{border-top:1rpx solid #cbd5e1;border-left:1rpx solid #cbd5e1}.statement-table-row{display:grid;grid-template-columns:90rpx 180rpx 1.4fr 1fr 1fr 1fr}.statement-table-row text{min-height:54rpx;padding:10rpx;border-right:1rpx solid #cbd5e1;border-bottom:1rpx solid #cbd5e1;font-size:22rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statement-table-head text{background:#eef2f7;color:#475569;font-weight:900}.statement-preview-flow{padding-left:18rpx;border-left:1rpx solid #e2e8f0}.flow-title-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:12rpx}.flow-title-row text:first-child{font-size:25rpx;font-weight:900}.flow-title-row text:last-child{color:#64748b;font-size:20rpx}.statement-flow-node{position:relative;padding:0 0 24rpx 30rpx;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10rpx;border-left:2rpx solid #bbf7d0}.statement-flow-node>view:nth-child(2){display:grid;gap:6rpx}.statement-flow-node>view:nth-child(2)>text:first-child{font-size:23rpx;font-weight:900}.statement-flow-node>view:nth-child(2)>text:nth-child(2){color:#16a34a;font-size:20rpx}.statement-flow-node>view:nth-child(2)>view{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.statement-flow-node>view:nth-child(2)>view text:first-child{font-weight:900}.statement-flow-node>view:nth-child(2)>view text:last-child{color:#64748b;font-size:20rpx}.statement-flow-node>text{color:#64748b;font-size:20rpx}.statement-flow-dot{position:absolute;left:-11rpx;top:0;width:20rpx;height:20rpx;border-radius:50%;background:#22c55e;border:4rpx solid #dcfce7;box-sizing:border-box}
@media (min-width: 768px){.finance-page{max-width:none}.body-inner{width:1040rpx;max-width:1040px;margin:0 auto;padding-top:56rpx}.chat-home{min-height:560rpx}.composer{width:1040rpx;max-width:1040px;margin-left:auto;margin-right:auto}.role-head,.tabs{display:none}.body-scroll{background:linear-gradient(180deg,#fff 0%,#f8fbff 100%)}.page-title{font-size:40rpx;text-align:center;display:block}.title-row{justify-content:center;position:relative}.title-row .refresh-btn{position:absolute;right:0}.hero-title{font-size:48rpx}.suggestions{max-width:760px}.message-main{max-width:920px}.finance-flow-title{margin-bottom:20px}.finance-flow-strip{overflow:hidden}.finance-flow-steps{min-width:900px}.finance-flow-events text{font-size:16px}}
@media (max-width: 767px){.statement-preview-modal{width:94vw;max-height:82vh;border-radius:14rpx}.statement-preview-head{align-items:flex-start}.statement-preview-actions button:not(.statement-preview-close){display:none}.statement-preview-body{height:calc(82vh - 96rpx)}.statement-preview-layout{display:block;padding:16rpx}.statement-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.statement-summary-grid view:nth-child(3n){border-right:1rpx solid #e2e8f0}.statement-summary-grid view:nth-child(2n){border-right:0}.statement-sheet{min-height:auto;padding:12rpx}.statement-table{overflow-x:auto}.statement-table-row{min-width:760rpx}.statement-preview-flow{margin-top:18rpx;padding-left:0;border-left:0}.statement-flow-node{margin-left:10rpx}}
.statement-summary-grid .wide{grid-column:span 3}.statement-preview-title{margin:0 0 4rpx;font-size:30rpx;font-weight:900;color:#0f172a}.statement-preview-kicker{color:#64748b;font-size:22rpx;font-weight:700}.statement-preview-main{overflow:hidden}.statement-sheet{overflow:auto}.statement-table{min-width:1040rpx}.statement-table-row{grid-template-columns:80rpx 180rpx 1.4fr 1fr 1fr 1fr}.statement-preview-body{overflow:hidden}.statement-preview-layout{min-height:100%;box-sizing:border-box}
@media (max-width: 767px){.statement-preview-modal{width:calc(100vw - 20rpx)!important;max-height:88vh!important;border-radius:18rpx!important}.statement-preview-head{min-height:92rpx!important;padding:14rpx 18rpx!important;align-items:center!important}.statement-preview-title{font-size:30rpx!important}.statement-preview-kicker{display:block!important;margin-top:2rpx!important;font-size:21rpx!important;color:#64748b!important}.statement-preview-close{width:58rpx!important;height:58rpx!important}.statement-preview-body{height:calc(88vh - 92rpx)!important}.statement-preview-layout{display:block!important;padding:14rpx!important}.statement-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}.statement-summary-grid .wide{grid-column:span 2}.statement-summary-grid view{min-height:64rpx!important;padding:10rpx 12rpx!important}.statement-summary-grid text:first-child{font-size:20rpx!important}.statement-summary-grid text:last-child{font-size:23rpx!important;word-break:break-all;white-space:normal}.statement-sheet{max-width:100%;min-height:360rpx!important;padding:12rpx!important;overflow:auto!important}.statement-sheet-company{font-size:28rpx!important}.statement-sheet-name{font-size:26rpx!important}.statement-table{min-width:920rpx!important}.statement-table-row{grid-template-columns:70rpx 170rpx 1.35fr .9fr .9fr 1fr!important;min-width:920rpx!important}.statement-table-row text{min-height:52rpx!important;font-size:21rpx!important}.statement-preview-flow{margin-top:16rpx!important;padding:16rpx!important;border:1rpx solid #dbe4ef!important;border-radius:12rpx!important;background:#fff!important}.statement-flow-node{grid-template-columns:minmax(0,1fr)!important;margin-left:8rpx!important;padding-left:24rpx!important}.statement-flow-node>text{margin-left:0!important}.flow-title-row{align-items:flex-start!important}}
.statement-table{min-width:1140rpx!important}.statement-table-row{grid-template-columns:80rpx 180rpx 1.4fr 1fr 1fr 1fr 100rpx!important}.statement-table-row>text,.statement-table-row>.statement-chain-link{min-height:54rpx;padding:10rpx;border-right:1rpx solid #cbd5e1;border-bottom:1rpx solid #cbd5e1;font-size:22rpx;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statement-table-head>text{background:#eef2f7;color:#475569;font-weight:900}.statement-chain-link{width:100%;height:54rpx;margin:0;border:0;border-radius:0;background:#fff;color:#2563eb;font-weight:900;line-height:34rpx;text-align:center}
@media (max-width: 767px){.statement-table{min-width:1080rpx!important}.statement-table-row{grid-template-columns:70rpx 170rpx 1.35fr .9fr .9fr 1fr 96rpx!important;min-width:1080rpx!important}.statement-table-row>text,.statement-table-row>.statement-chain-link{min-height:52rpx!important;font-size:21rpx!important}.statement-chain-link{height:52rpx!important;line-height:32rpx!important}}
.statement-preview-main{overflow:hidden!important}.statement-preview-body{overflow-x:hidden!important}.statement-preview-layout{overflow-x:hidden!important}.statement-sheet{overflow-x:auto!important;overflow-y:visible!important}.statement-table{width:100%;min-width:1120rpx!important;overflow:visible!important}.statement-table-row{width:100%;min-width:1120rpx!important}.statement-chain-side-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx;margin-bottom:14rpx;padding-bottom:12rpx;border-bottom:1rpx solid #e2e8f0}.statement-chain-side-head view{display:grid;gap:4rpx;min-width:0}.statement-chain-side-head text:first-child{font-size:26rpx;font-weight:900;color:#0f172a}.statement-chain-side-head text:last-child{font-size:22rpx;color:#64748b;word-break:break-all}.statement-chain-side-head button{width:44rpx;height:44rpx;margin:0;padding:0;border:0;background:transparent;color:#334155;font-size:34rpx;line-height:40rpx}.statement-chain-side-summary{display:grid;grid-template-columns:1fr;gap:8rpx;margin-bottom:14rpx}.statement-chain-side-summary view,.statement-chain-side-docs view{padding:12rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#f8fafc;display:grid;gap:4rpx}.statement-chain-side-summary text:first-child,.statement-chain-side-docs text:first-child,.statement-chain-side-note text:first-child{color:#64748b;font-size:20rpx}.statement-chain-side-summary text:last-child,.statement-chain-side-docs text:last-child{font-size:23rpx;font-weight:900;color:#0f172a;word-break:break-all}.statement-chain-side-summary .danger{color:#dc2626!important}.statement-chain-side-docs{display:grid;gap:8rpx;margin-bottom:14rpx}.statement-chain-side-note{padding:14rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff1f2;display:grid;gap:6rpx}.statement-chain-side-note text:last-child{font-size:23rpx;font-weight:800;color:#b91c1c;line-height:1.5}
@media (max-width: 767px){.statement-sheet{overflow-x:auto!important;overflow-y:visible!important}.statement-table{min-width:1080rpx!important;overflow:visible!important}.statement-table-row{min-width:1080rpx!important}.statement-preview-flow{max-height:none!important}.statement-chain-side-head text:first-child{font-size:25rpx}.statement-chain-side-head text:last-child{font-size:21rpx}}
.statement-flow-content{display:grid;gap:6rpx}.statement-flow-content>text:first-child{font-size:23rpx;font-weight:900}.statement-flow-content>text:nth-child(2){color:#16a34a;font-size:20rpx}.statement-flow-actors{display:grid!important;gap:8rpx!important;padding:0!important;border:0!important;background:transparent!important}.statement-flow-actor-card{padding:12rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#f8fafc;display:grid;grid-template-columns:38rpx minmax(0,1fr);align-items:start;gap:10rpx}.statement-flow-actor-card .statement-flow-role-badge{width:32rpx;height:32rpx;border-radius:50%;background:#e8f1ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:18rpx;font-weight:900;line-height:32rpx}.statement-flow-actor-body{display:grid;gap:4rpx;min-width:0}.statement-flow-actor-body text:first-child{font-weight:900;color:#0f172a}.statement-flow-actor-body text:last-child{color:#64748b;font-size:20rpx}
.message-row.user-row{flex-direction:row;justify-content:flex-end;align-items:flex-start}.user-row .message-main{margin-left:0;margin-right:12rpx;display:flex;flex-direction:column;align-items:flex-end}.user-row .message-meta{justify-content:flex-end}.user-avatar{flex-shrink:0;background:#2563eb}.me-badge{display:none!important}.bubble{word-break:break-word}.ai-bubble{border-top-left-radius:6rpx}.user-bubble{max-width:100%;border-top-right-radius:6rpx;box-shadow:0 8rpx 18rpx rgba(37,99,235,.18)}.message-content{display:grid;gap:12rpx}.message-paragraph,.message-inline{font-size:27rpx;line-height:1.62;color:inherit;word-break:break-word}.message-bullet{display:flex;align-items:flex-start;gap:10rpx}.bullet-dot{width:16rpx;line-height:1.62;font-size:27rpx;color:#0f172a;font-weight:900;flex-shrink:0}.message-inline{flex:1;min-width:0}.inline-strong{font-weight:900;color:#0f172a}.inline-code{margin:0 4rpx;padding:1rpx 8rpx;border-radius:6rpx;background:#eef2f7;color:#334155;font-family:monospace;font-size:24rpx}
</style>


