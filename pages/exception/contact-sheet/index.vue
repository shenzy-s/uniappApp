<template>
  <view class="page">
    <scroll-view scroll-y class="sheet-scroll">
      <view class="recognition-bar">
        <text v-if="recognitionHint" class="recognition-text">{{ recognitionHint }}</text>
        <text v-if="unresolvedHint" class="recognition-warn">{{ unresolvedHint }}</text>
        <text v-if="reviewHint" class="recognition-warn">{{ reviewHint }}</text>
        <text v-if="!submitted" class="recognition-action" @click="resetDraft">清空重填</text>
      </view>

      <!-- 字典接口失败时不再静默渲染空表格：常驻提示 + 重试入口，内容仍可填写。 -->
      <view v-if="optionsError" class="options-error">
        <text class="options-error-text">字段字典未加载：{{ optionsError }}。已用本地模板继续填写，提交前建议点「重新加载」。</text>
        <text class="options-error-action" @click="loadOptions">重新加载</text>
      </view>

      <view class="paper">
        <view class="paper-top">
          <text class="company">青岛瑞利杰金属有限公司</text>
        </view>
        <text class="doc-title">工程变更申请联络单</text>

        <view class="project-row">
          <text class="project-label">项目编号</text>
          <input class="project-input" :value="form.projectCode" placeholder="按模号匹配不到时填写" @input="onInput('projectCode', $event)" />
        </view>

        <view class="sheet-table">
          <view class="tr">
            <view class="th"><text>客户</text></view>
            <view class="td">
              <input class="cell-input" :value="form.customerName" placeholder="必填，填模具号自动匹配" @input="onInput('customerName', $event)" />
              <text v-if="customerMatchHint" class="cell-tip">{{ customerMatchHint }}</text>
              <text v-if="errors.customerName" class="cell-error">{{ errors.customerName }}</text>
            </view>
            <view class="th"><text>责任部门</text></view>
            <view class="td"><input class="cell-input" :value="form.responsibleDepartment" @input="onInput('responsibleDepartment', $event)" /></view>
          </view>
          <view class="tr">
            <view class="th"><text>申请日期</text></view>
            <view class="td">
              <picker mode="date" :value="form.applicationDate || today" @change="onDate('applicationDate', $event)">
                <view class="cell-value">{{ form.applicationDate || '请选择' }}</view>
              </picker>
            </view>
            <view class="th"><text>计划完成日期</text></view>
            <view class="td">
              <picker mode="date" :value="form.completionDate || today" @change="onDate('completionDate', $event)">
                <view class="cell-value">{{ form.completionDate || '请选择' }}</view>
              </picker>
            </view>
          </view>
          <view class="tr">
            <view class="th"><text>品名</text></view>
            <view class="td"><input class="cell-input" :value="form.productName" @input="onInput('productName', $event)" /></view>
            <view class="th"><text>模具编号</text></view>
            <view class="td">
              <input class="cell-input" :value="form.moldNumber" placeholder="必填" @input="onInput('moldNumber', $event)" />
              <text v-if="errors.moldNumber" class="cell-error">{{ errors.moldNumber }}</text>
            </view>
          </view>
          <view class="tr">
            <view class="th"><text>产品料号</text></view>
            <view class="td"><input class="cell-input" :value="form.productRef" @input="onInput('productRef', $event)" /></view>
            <view class="th"><text>紧急程度</text></view>
            <view class="td choice-cell">
              <view v-for="row in urgencyRows" :key="row.code" class="check" @click="setUrgency(row.code)">
                <view class="check-box" :class="{ 'check-box-on': form.urgency === row.code }">{{ form.urgency === row.code ? '✓' : '' }}</view>
                <text>{{ row.label }}</text>
              </view>
            </view>
          </view>
          <view class="tr">
            <view class="th"><text>变更种类</text></view>
            <view class="td choice-cell category-cell">
              <view v-for="row in categoryRows" :key="row.code" class="check" @click="toggleCategory(row.code)">
                <view class="check-box" :class="{ 'check-box-on': form.changeCategories.includes(row.code) }">{{ form.changeCategories.includes(row.code) ? '✓' : '' }}</view>
                <text>{{ row.label }}</text>
              </view>
              <text v-if="errors.changeCategories" class="cell-error">{{ errors.changeCategories }}</text>
            </view>
          </view>
        </view>

        <view class="sheet-table table-gap">
          <view class="tr write-row">
            <view class="th write-th"><text>变更说明</text></view>
            <view class="td"><textarea class="cell-textarea" :value="form.description" maxlength="10000" placeholder="必填" @input="onInput('description', $event)" /></view>
            <view class="th write-th"><text>对策</text></view>
            <view class="td"><textarea class="cell-textarea" :value="form.countermeasure" maxlength="10000" @input="onInput('countermeasure', $event)" /></view>
          </view>
        </view>

        <view class="section-title">相关单位 · 工艺计价栏</view>
        <view class="unit-list">
          <view v-for="unit in form.units" :key="unit.label" class="unit-block">
            <view class="unit-head" @click="toggleUnit(unit)">
              <view class="check-box" :class="{ 'check-box-on': unit.checked }">{{ unit.checked ? '✓' : '' }}</view>
              <text class="unit-name">{{ unit.label }}</text>
              <text class="unit-summary">{{ unitSummary(unit) }}</text>
            </view>
            <view v-if="unit.checked" class="unit-grid">
              <view class="unit-cell sign-cell" @click="openPersonnelPicker(unit)">
                <text class="unit-label">签名</text>
                <text class="cell-value sign-value" :class="{ 'sign-placeholder': !unit.signature }">{{ unit.signature || '点击选择人员' }}</text>
              </view>
              <view class="unit-cell cell-last">
                <text class="unit-label">完成时间</text>
                <picker mode="date" :value="unit.completionDate || today" @change="onUnitDate(unit, $event)">
                  <view class="cell-value">{{ unit.completionDate || '请选择' }}</view>
                </picker>
              </view>
              <view class="unit-cell wide">
                <text class="unit-label">作业内容</text>
                <input class="cell-input" :value="unit.workContent" maxlength="4000" @input="onUnitInput(unit, 'workContent', $event)" />
              </view>
              <view class="unit-cell cell-last">
                <text class="unit-label">工时（小时）</text>
                <input class="cell-input" type="digit" :value="unit.hours" @input="onUnitInput(unit, 'hours', $event)" />
              </view>
              <view class="unit-cell">
                <text class="unit-label">金额</text>
                <input class="cell-input" type="digit" :value="unit.amount" @input="onUnitInput(unit, 'amount', $event)" />
              </view>
              <view class="unit-cell wide">
                <text class="unit-label">备注</text>
                <input class="cell-input" :value="unit.remark" maxlength="1000" @input="onUnitInput(unit, 'remark', $event)" />
              </view>
            </view>
            <text v-if="unit.checked && errors['unitDate_' + unit.label]" class="cell-error">{{ errors['unitDate_' + unit.label] }}</text>
          </view>
        </view>
        <text v-if="errors.hours" class="cell-error">{{ errors.hours }}</text>

        <view class="sheet-table table-gap">
          <view class="tr">
            <view class="th foot-th"><text>说明</text></view>
            <view class="td foot-note">请各单位在规定时限内完成相关作业，并速传至下一位。</view>
          </view>
          <view class="tr">
            <view class="th"><text>计价</text></view>
            <view class="td"><input class="cell-input" :value="form.pricingNote" maxlength="2000" @input="onInput('pricingNote', $event)" /></view>
            <view class="th"><text>金额合计</text></view>
            <view class="td"><input class="cell-input" type="digit" :value="form.totalAmount" @input="onInput('totalAmount', $event)" /></view>
          </view>
          <view class="tr">
            <view class="th"><text>原件计划完成日期</text></view>
            <view class="td">
              <picker mode="date" :value="form.paperDates.completionDate || today" @change="onPaperDate">
                <view class="cell-value">{{ form.paperDates.completionDate || '请选择' }}</view>
              </picker>
            </view>
            <view class="th"><text>对策签名</text></view>
            <view class="td"><input class="cell-input" :value="form.countermeasureSignature" maxlength="100" @input="onInput('countermeasureSignature', $event)" /></view>
          </view>
        </view>

        <view class="paper-notes">
          <text class="notes-title">说明：</text>
          <text class="notes-line">1. 特急件在收到联络单后立即执行工作，急件在 2 小时内必须安排工作。</text>
          <text class="notes-line">2. 发起时可填写整张表并勾选相关部门，品质审批时可核对和修改。</text>
          <text class="notes-line">3. 项目负责人确认计划完成日期后通知执行部门负责人。各部门登记实际执行情况并确认完成，全部完成后自动归档。</text>
          <text class="notes-line">4. 办理顺序：发起申请→品质审批→项目填写计划完成日期→通知部门负责人→按需重新排产及执行→保存备查</text>
        </view>

        <view class="paper-sign">
          <view v-for="row in signatureRows" :key="row.key" class="sign-item">
            <text>{{ row.label }}：</text>
            <input class="sign-input" :value="form[row.key]" maxlength="100" @input="onInput(row.key, $event)" />
          </view>
        </view>

        <view class="paper-foot">
          <text>文件编号：RJLJR-COP-04-01</text>
          <text>版本号：B/0</text>
          <text>页码：1/1</text>
        </view>
      </view>
    </scroll-view>

    <view class="submit-bar">
      <text v-if="submitError" class="submit-error">{{ submitError }}</text>
      <text v-else-if="receipt" class="submit-ok">{{ receiptText }}</text>
      <view class="btn-row">
        <button v-if="!receipt" class="save-btn" :disabled="submitting" @click="save">保存</button>
        <button v-if="!receipt" class="submit-btn" :disabled="submitting" @click="submit">
          {{ submitting ? '提交中…' : '提交审批' }}
        </button>
        <button v-else class="submit-btn" @click="goApproval">前往审批</button>
      </view>
    </view>

    <view v-if="personnelPicker.visible" class="picker-mask" @click="closePersonnelPicker">
      <view class="picker-panel" @click.stop>
        <view class="picker-head">
          <text class="picker-title">{{ personnelPicker.unitLabel }} · 选择签名人员</text>
          <text class="picker-close" @click="closePersonnelPicker">关闭</text>
        </view>
        <scroll-view scroll-y class="picker-list">
          <view v-for="name in personnelPicker.names" :key="name" class="picker-item" @click="pickPersonnel(name)">
            <text>{{ name }}</text>
          </view>
          <view v-if="!personnelPicker.names.length" class="picker-empty">
            <text>{{ personnelPicker.unitLabel }}在 MoldPilot 里还没有配置在职人员</text>
          </view>
          <view class="picker-item picker-manual" @click="openManualInput">
            <text>手动输入姓名</text>
          </view>
        </scroll-view>
        <text class="picker-tip">共 {{ personnelPicker.names.length }} 人 · 点空白处关闭</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import { contactPhotoApi } from '../../../api/common/contactPhoto'
import { contactSheetApi } from '../../../api/common/contactSheet'

const DRAFT_PREFIX = 'contact_sheet_draft:'
const FILE_UNIT_KEYS = { design: '设计部', machining: '机加部', assembly: '组立部', quality: '品质部', planning: '生 管', project: '项目部', business: '业务部', technology: '生技部', stamping: '冲压部' }

/**
 * 仅作离线降级：字典的正式来源始终是 MoldPilot `/contact/sheet/options`
 * （见 mobile_contact_sheet.py 的 UNIT_LABELS / CATEGORY_LABELS / URGENCY_LABELS）。
 * ERP 代理未配置 MOLDPILOT_MOBILE_* 时该接口返回 503，旧实现会把整张表的
 * 相关单位、变更种类、紧急程度渲染成空白；这里用与后端同值的模板兜底，
 * 并由 tests/contact-sheet-mobile.test.mjs 锁死两侧一致，避免枚举漂移。
 * 签名人员名单不在此兜底：拿不到时就走「手动输入姓名」。
 */
const FALLBACK_OPTIONS = {
  units: ['设计部', '机加部', '组立部', '品质部', '生 管', '项目部', '业务部', '生技部', '冲压部'],
  categories: {
    CUSTOMER_CHANGE: '客户设变', DESIGN_ISSUE: '设计异常', ASSEMBLY_ISSUE: '组立异常',
    MACHINING_ISSUE: '加工异常', OUTSOURCE_DEFECT: '外协不良', COST_REDUCTION: '降低成本',
    PROCESS_IMPROVEMENT: '制程改善', OTHER: '其它',
  },
  urgencies: { NORMAL: '一般', URGENT: '急件', CRITICAL: '特急件' },
}

const options = reactive({ units: [], categories: {}, urgencies: {}, today: todayText(), unitPersonnel: {} })
const optionsError = ref('')
const optionsLoading = ref(false)
const form = reactive(blankForm())
const errors = reactive({})
const submitting = ref(false)
const submitError = ref('')
const receipt = ref(null)
const recognitionHint = ref('')
const unresolvedHint = ref('')
const reviewHint = ref('')
const intakeId = ref('')
const fileId = ref('')
let submissionKey = ''
let submissionFingerprint = ''
/** 模号→客户匹配：防抖定时器、请求序号（丢弃过期响应）、上一次自动写入的客户名。 */
const MOLD_LOOKUP_MIN_LENGTH = 4
const MOLD_LOOKUP_DELAY = 500
const customerMatchHint = ref('')
let moldLookupTimer = null
let moldLookupSeq = 0
let autoCustomerName = ''

const today = computed(() => options.today || todayText())
const submitted = computed(() => Boolean(receipt.value))
const urgencyRows = computed(() => Object.entries(options.urgencies).map(([code, label]) => ({ code, label })))
const categoryRows = computed(() => Object.entries(options.categories).map(([code, label]) => ({ code, label })))
const signatureRows = [
  { key: 'approvedBy', label: '批准' },
  { key: 'reviewedBy', label: '审核' },
  { key: 'appliedBy', label: '申请' },
]
const receiptText = computed(() => {
  const value = receipt.value || {}
  if (value.status === 'AWAITING_APPROVAL') return `已提交审批，等待品质审批（${value.project_code || ''}）`
  if (value.status === 'APPROVED') return '品质审批已通过'
  return value.status ? `已提交：${value.status}` : '已提交'
})

onLoad(async (query = {}) => {
  intakeId.value = query.intake ? decodeURIComponent(query.intake) : ''
  fileId.value = query.file ? decodeURIComponent(query.file) : ''
  await loadOptions()
  restoreDraft()
  if (intakeId.value) await prefillFromRecognition()
})

onUnload(() => {
  if (moldLookupTimer) clearTimeout(moldLookupTimer)
  moldLookupTimer = null
  moldLookupSeq += 1
})

function todayText() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function blankForm() {
  return {
    projectCode: '', customerName: '', responsibleDepartment: '', applicationDate: todayText(),
    completionDate: '', productName: '', moldNumber: '', productRef: '', urgency: 'NORMAL',
    changeCategories: [], description: '', countermeasure: '', countermeasureSignature: '',
    pricingNote: '', totalAmount: '', approvedBy: '', reviewedBy: '', appliedBy: '',
    paperDates: { completionDate: '', unitCompletionDates: {} },
    units: [],
  }
}

function blankUnits(labels) {
  return labels.map((label) => ({
    label, checked: false, signature: '', completionDate: '', workContent: '', hours: '', amount: '', remark: '',
  }))
}

async function loadOptions() {
  if (optionsLoading.value) return
  optionsLoading.value = true
  try {
    const data = await contactSheetApi.options()
    options.units = data?.units?.length ? data.units : [...FALLBACK_OPTIONS.units]
    options.categories = Object.keys(data?.categories || {}).length ? data.categories : { ...FALLBACK_OPTIONS.categories }
    options.urgencies = Object.keys(data?.urgencies || {}).length ? data.urgencies : { ...FALLBACK_OPTIONS.urgencies }
    options.today = data?.today || todayText()
    options.unitPersonnel = data?.unit_personnel || {}
    optionsError.value = ''
  } catch (error) {
    // 503「工程联络单识别服务尚未配置」与拍照失败同源：共用 ERP 代理。
    options.units = [...FALLBACK_OPTIONS.units]
    options.categories = { ...FALLBACK_OPTIONS.categories }
    options.urgencies = { ...FALLBACK_OPTIONS.urgencies }
    options.today = options.today || todayText()
    options.unitPersonnel = {}
    optionsError.value = error?.message || '读取字段失败'
    uni.showToast({ title: optionsError.value, icon: 'none' })
  } finally {
    if (!form.units.length) form.units = blankUnits(options.units)
    if (!form.applicationDate) form.applicationDate = options.today
    optionsLoading.value = false
  }
}

/**
 * 与 MoldPilot Web 端 applyContactRecognition / useContactRecognitionAutofill 同口径：
 * 识别结果直接写进表格格子，只填空字段，用户改过的格子不被覆盖；不展示识别结果清单。
 */
async function prefillFromRecognition() {
  try {
    const detail = await contactPhotoApi.getIntake(intakeId.value)
    const extracted = detail?.extracted || {}
    const matches = detail?.field_matches || {}
    const value = (key) => {
      const row = extracted[key]
      const text = typeof row === 'string' ? row : row?.value
      return typeof text === 'string' ? text.trim() : ''
    }
    const apply = (key, raw) => { if (raw && !form[key]) form[key] = raw }
    apply('customerName', value('customer_name'))
    apply('moldNumber', value('mold_number'))
    apply('productName', value('product_name'))
    apply('productRef', value('product_ref'))
    apply('description', value('description'))
    apply('countermeasure', value('countermeasure'))
    apply('pricingNote', value('pricing_note'))
    apply('totalAmount', value('total_amount'))
    apply('approvedBy', value('approved_by'))
    apply('reviewedBy', value('reviewed_by'))
    apply('appliedBy', value('applied_by'))
    const department = normalizeDepartment(value('responsible_department'))
    if (department && !form.responsibleDepartment) form.responsibleDepartment = department
    const applicationDate = isoDate(value('application_date'))
    if (applicationDate) form.applicationDate = applicationDate
    const completionDate = isoDate(value('completion_date'))
    if (completionDate) form.paperDates.completionDate = completionDate
    const urgency = matchOption(value('urgency'), options.urgencies)
    if (urgency) form.urgency = urgency
    const categories = matchOptions(value('change_categories'), options.categories)
    if (categories.length) form.changeCategories = categories

    // 与 Web 端一致：有原件勾选像素证据的分类结果优先于文本推断。
    const categoryMatch = matches.change_categories
    if (categoryMatch?.source === 'original_checkbox_pixels' && Array.isArray(categoryMatch.value)) {
      const picked = categoryMatch.value.filter((code) => Object.prototype.hasOwnProperty.call(options.categories, code))
      if (picked.length) form.changeCategories = [...picked]
    }
    const urgencyMatch = matches.urgency
    if (urgencyMatch?.source === 'original_checkbox_pixels'
      && Object.prototype.hasOwnProperty.call(options.urgencies, urgencyMatch.value)) {
      form.urgency = urgencyMatch.value
    }

    for (const [key, label] of Object.entries(FILE_UNIT_KEYS)) {
      const unit = form.units.find((item) => item.label === label)
      if (!unit) continue
      const signature = value(`unit_${key}_signature`)
      const workContent = value(`unit_${key}_work_content`)
      const hours = value(`unit_${key}_hours`)
      const amount = value(`unit_${key}_amount`)
      const remark = value(`unit_${key}_remark`)
      const unitDate = isoDate(value(`unit_${key}_completion_date`))
      if (signature) unit.signature = signature
      if (workContent) unit.workContent = workContent
      if (hours) unit.hours = hours
      if (amount) unit.amount = amount
      if (remark) unit.remark = remark
      if (unitDate) { unit.completionDate = unitDate; form.paperDates.unitCompletionDates[label] = unitDate }
      if (signature || workContent || hours || amount || remark || unitDate) unit.checked = true
    }

    const total = Object.keys(extracted).length
    recognitionHint.value = total ? '识别结果已自动带入，可核对修改' : ''
    const unresolved = detail?.checkbox_recognition?.unresolved_fields || []
    unresolvedHint.value = unresolved.length ? `${unresolved.length} 项勾选未能确定，请核对` : ''
    const conflicts = (detail?.conflicts || []).length
    reviewHint.value = conflicts ? `另有 ${conflicts} 处需对照原件核对` : ''
    // 识别出来的模号同样要补客户：手机端没有 Web 的识别结果字段匹配，只能自己查一次。
    if (String(form.moldNumber || '').trim()) scheduleCustomerLookup()
    saveDraft()
  } catch (error) {
    uni.showToast({ title: error?.message || '读取识别结果失败', icon: 'none' })
  }
}

function matchOption(raw, dict) {
  const text = String(raw || '').trim()
  if (!text) return ''
  if (Object.prototype.hasOwnProperty.call(dict, text)) return text
  const hit = Object.entries(dict).find(([, label]) => text.includes(label))
  return hit ? hit[0] : ''
}

function matchOptions(raw, dict) {
  const text = String(raw || '').trim()
  if (!text) return []
  return Object.entries(dict)
    .filter(([, label]) => text.includes(label))
    .map(([code]) => code)
}

function isoDate(raw) {
  const match = String(raw || '').trim().match(/^(\d{4})\D{1,2}(\d{1,2})\D{1,2}(\d{1,2})$/)
  if (!match) return ''
  const [, year, month, day] = match
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const parsed = new Date(`${iso}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : ''
}

/** 与 Web displayDepartment 一致：去掉尾部“部/部门”，生管统一写法。 */
function normalizeDepartment(raw) {
  const name = String(raw || '').trim().replace(/^生\s+管((?:部门|部)?)$/u, '生管$1')
  if (['全部部门', '未设置部门', '选择部门', '请先配置部门'].includes(name)) return name
  return name.replace(/(?:部门|部)$/u, '').trim()
}

function onInput(key, event) {
  form[key] = event?.detail?.value ?? ''
  delete errors[key]
  if (key === 'moldNumber') scheduleCustomerLookup()
  saveDraft()
}

/**
 * 模号→客户：输入停下 500ms 后查询。
 * 只填空格或覆盖上一次自动写入的值，用户手改过的客户永远不覆盖；
 * 无匹配、多匹配、无项目读取权限一律静默，真正的拦截交给提交接口给准确原因。
 */
function scheduleCustomerLookup() {
  if (moldLookupTimer) {
    clearTimeout(moldLookupTimer)
    moldLookupTimer = null
  }
  const moldNumber = String(form.moldNumber || '').trim()
  if (moldNumber.length < MOLD_LOOKUP_MIN_LENGTH) {
    customerMatchHint.value = ''
    return
  }
  moldLookupTimer = setTimeout(() => {
    moldLookupTimer = null
    lookupCustomerByMold(moldNumber)
  }, MOLD_LOOKUP_DELAY)
}

async function lookupCustomerByMold(moldNumber) {
  const seq = ++moldLookupSeq
  let result = null
  try {
    result = await contactSheetApi.customerByMold(moldNumber)
  } catch (error) {
    if (seq === moldLookupSeq) customerMatchHint.value = ''
    return
  }
  // 期间又改了模号：丢弃这次结果，避免旧模号的客户写进表格。
  if (seq !== moldLookupSeq || String(form.moldNumber || '').trim() !== moldNumber) return
  const name = String(result?.customer_name || '').trim()
  if (!name || result?.ambiguous) {
    customerMatchHint.value = ''
    return
  }
  const current = String(form.customerName || '').trim()
  if (!current || current === autoCustomerName) {
    if (current !== name) {
      form.customerName = name
      autoCustomerName = name
      delete errors.customerName
      saveDraft()
    }
    customerMatchHint.value = `已按模号匹配：${name}`
    return
  }
  autoCustomerName = ''
  customerMatchHint.value = `模号对应客户为「${name}」，与已填内容不同，请核对`
}

function onDate(key, event) {
  form[key] = event?.detail?.value || ''
  saveDraft()
}

function onPaperDate(event) {
  form.paperDates.completionDate = event?.detail?.value || ''
  saveDraft()
}

function onUnitInput(unit, key, event) {
  unit[key] = event?.detail?.value ?? ''
  delete errors.hours
  saveDraft()
}

function onUnitDate(unit, event) {
  unit.completionDate = event?.detail?.value || ''
  if (unit.completionDate) form.paperDates.unitCompletionDates[unit.label] = unit.completionDate
  saveDraft()
}

/**
 * 签名下拉：点签名格即弹出该部门在 MoldPilot 里配置的在职人员（后端 unit_personnel_map）。
 * 选中写入签名格；名单为空时弹层仍会打开，并给出「手动输入」入口。
 */
const personnelPicker = reactive({ visible: false, unitLabel: '', names: [] })

function openPersonnelPicker(unit) {
  personnelPicker.unitLabel = unit.label
  personnelPicker.names = options.unitPersonnel?.[unit.label] || []
  personnelPicker.visible = true
}

function closePersonnelPicker() {
  personnelPicker.visible = false
}

function pickPersonnel(name) {
  const unit = form.units.find((item) => item.label === personnelPicker.unitLabel)
  if (unit) unit.signature = name
  personnelPicker.visible = false
  saveDraft()
}

/** 名单里没有目标人时的手动兜底：弹可编辑对话框，不再依赖格内键盘。 */
function openManualInput() {
  const label = personnelPicker.unitLabel
  const unit = form.units.find((item) => item.label === label)
  const current = unit?.signature || ''
  personnelPicker.visible = false
  uni.showModal({
    title: `${label} · 手动输入签名`,
    editable: true,
    placeholderText: '请输入姓名',
    content: current,
    success: (res) => {
      if (!res.confirm) return
      if (unit) unit.signature = String(res.content || '').trim()
      saveDraft()
    },
  })
}

function setUrgency(code) {
  form.urgency = code
  saveDraft()
}

function toggleCategory(code) {
  const index = form.changeCategories.indexOf(code)
  if (index >= 0) form.changeCategories.splice(index, 1)
  else form.changeCategories.push(code)
  delete errors.changeCategories
  saveDraft()
}

function toggleUnit(unit) {
  unit.checked = !unit.checked
  saveDraft()
}

function unitSummary(unit) {
  const parts = []
  if (unit.signature) parts.push(unit.signature)
  if (unit.hours) parts.push(`${unit.hours}h`)
  if (unit.workContent) parts.push(unit.workContent.slice(0, 8))
  return parts.join(' · ')
}

function draftKey() {
  return DRAFT_PREFIX + (fileId.value || 'new')
}

/** 与 Web 端 draft 一致：按文件维度保存未提交内容，提交成功后清掉。 */
function saveDraft() {
  if (receipt.value) return
  try {
    uni.setStorageSync(draftKey(), JSON.stringify({
      form: { ...form, units: form.units.map((unit) => ({ ...unit })) },
      submissionKey,
      submissionFingerprint,
    }))
  } catch (error) { /* 草稿写失败不影响填写 */ }
}

function restoreDraft() {
  try {
    const raw = uni.getStorageSync(draftKey())
    if (!raw) return
    const saved = JSON.parse(raw)
    if (!saved?.form) return
    const savedUnits = saved.form.units || []
    Object.assign(form, saved.form, {
      units: (options.units.length ? options.units : savedUnits.map((unit) => unit.label)).map((label) => {
        const found = savedUnits.find((unit) => unit.label === label)
        return found ? { ...found } : blankUnits([label])[0]
      }),
      paperDates: { completionDate: '', unitCompletionDates: {}, ...(saved.form.paperDates || {}) },
      changeCategories: saved.form.changeCategories || [],
    })
    submissionKey = saved.submissionKey || ''
    submissionFingerprint = saved.submissionFingerprint || ''
  } catch (error) { /* 草稿损坏按新表单处理 */ }
}

function clearDraft() {
  try { uni.removeStorageSync(draftKey()) } catch (error) { /* ignore */ }
}

/** 显式保存按钮：与自动保存共用同一份草稿实现。 */
function save() {
  saveDraft()
  uni.showToast({ title: '已保存，可继续编辑或提交审批', icon: 'none' })
}

function resetDraft() {
  uni.showModal({
    title: '清空重填',
    content: '将清空本张表格已填写的内容和本地草稿，确定继续？',
    success: (res) => {
      if (!res.confirm) return
      clearDraft()
      Object.assign(form, blankForm())
      form.units = blankUnits(options.units.length ? options.units : FALLBACK_OPTIONS.units)
      for (const key of Object.keys(errors)) delete errors[key]
      submitError.value = ''
      autoCustomerName = ''
      customerMatchHint.value = ''
      moldLookupSeq += 1
      uni.showToast({ title: '已清空', icon: 'none' })
    }
  })
}

/** 与 Web validateContactSheet 同一套规则。 */
function validate() {
  for (const key of Object.keys(errors)) delete errors[key]
  if (!String(form.customerName || '').trim()) errors.customerName = '请填写客户'
  if (!String(form.moldNumber || '').trim()) errors.moldNumber = '请填写模具编号'
  if (!String(form.description || '').trim()) errors.description = '请填写变更说明'
  if (!form.changeCategories.length) errors.changeCategories = '请至少勾选一项变更种类'
  for (const unit of form.units) {
    const hours = String(unit.hours ?? '').trim()
    if (hours && (!Number.isFinite(Number(hours)) || Number(hours) < 0)) {
      errors.hours = '工时须为不小于 0 的数字，可暂时留空'
    }
    // 与后端 SheetForm.validate_dates_and_design 同口径：单位完成时间不得早于申请日期。
    if (unit.checked && unit.completionDate && form.applicationDate && unit.completionDate < form.applicationDate) {
      errors[`unitDate_${unit.label}`] = `${unit.label}完成时间不能早于申请日期`
    }
  }
  if (form.completionDate && form.completionDate < form.applicationDate) {
    errors.completionDate = '完成日期不能早于申请日期'
  }
  return Object.keys(errors).length === 0
}

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

/** 与 Web sheetSubmission 完全相同的请求体构造。 */
function buildPayload() {
  const paperDates = {}
  if (form.paperDates.completionDate) paperDates.completionDate = form.paperDates.completionDate
  const unitDates = Object.fromEntries(Object.entries(form.paperDates.unitCompletionDates || {}).filter(([, value]) => value))
  if (Object.keys(unitDates).length) paperDates.unitCompletionDates = unitDates

  const fields = {
    ...(String(form.projectCode || '').trim() ? { projectCode: String(form.projectCode).trim() } : {}),
    ...(Object.keys(paperDates).length ? { paperDates } : {}),
    customerName: form.customerName || '',
    responsibleDepartment: normalizeDepartment(form.responsibleDepartment),
    applicationDate: form.applicationDate || '',
    completionDate: form.completionDate || '',
    productName: form.productName || '',
    moldNumber: form.moldNumber || '',
    productRef: form.productRef || '',
    urgency: form.urgency || 'NORMAL',
    changeCategories: form.changeCategories || [],
    description: form.description || '',
    countermeasure: form.countermeasure || '',
    countermeasureSignature: form.countermeasureSignature || '',
    units: form.units || [],
    pricingNote: form.pricingNote || '',
    totalAmount: form.totalAmount || '',
    approvedBy: form.approvedBy || '',
    reviewedBy: form.reviewedBy || '',
    appliedBy: form.appliedBy || '',
  }
  const body = { file_id: fileId.value || null, form: fields }
  const fingerprint = JSON.stringify(body)
  if (!submissionKey || submissionFingerprint !== fingerprint) {
    submissionKey = uuid()
    submissionFingerprint = fingerprint
  }
  return { request_key: submissionKey, ...body }
}

async function submit() {
  if (submitting.value || receipt.value) return
  if (!validate()) {
    const first = Object.values(errors)[0]
    uni.showToast({ title: first || '请先补全必填项', icon: 'none' })
    return
  }
  submitting.value = true
  submitError.value = ''
  try {
    const result = await contactSheetApi.submit(buildPayload())
    receipt.value = result || { status: 'AWAITING_APPROVAL' }
    clearDraft()
    uni.showToast({ title: '已提交审批', icon: 'none' })
  } catch (error) {
    submitError.value = error?.message || '提交失败'
    uni.showToast({ title: submitError.value, icon: 'none' })
  } finally {
    submitting.value = false
  }
}

function goApproval() {
  uni.navigateTo({ url: '/pages/exception/contact-approval/index' })
}
</script>

<style scoped>
.page { display: flex; flex-direction: column; height: 100vh; background: #f1f3f5; }
.sheet-scroll { flex: 1; min-height: 0; padding: 20rpx 20rpx 24rpx; box-sizing: border-box; }
.recognition-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12rpx; margin-bottom: 16rpx; padding: 14rpx 18rpx; border-radius: 12rpx; background: #e8f1ff; }
.recognition-text { color: #1d4ed8; font-size: 23rpx; }
.recognition-warn { color: #92400e; font-size: 23rpx; }
.recognition-action { margin-left: auto; color: #1d4ed8; font-size: 23rpx; font-weight: 700; }
.options-error { display: flex; align-items: flex-start; gap: 16rpx; margin-bottom: 16rpx; padding: 16rpx 18rpx; border-radius: 12rpx; background: #fee2e2; }
.options-error-text { flex: 1; min-width: 0; color: #b91c1c; font-size: 23rpx; line-height: 1.5; }
.options-error-action { flex: none; color: #b91c1c; font-size: 23rpx; font-weight: 800; }

.paper { padding: 24rpx 18rpx 20rpx; border: 2rpx solid #222; background: #ffffff; color: #111; font-family: "SimSun", "Songti SC", serif; }
.paper-top { text-align: center; padding-bottom: 6rpx; }
.company { font-size: 38rpx; font-weight: 800; letter-spacing: 4rpx; }
.doc-title { display: block; text-align: center; font-size: 34rpx; font-weight: 800; letter-spacing: 8rpx; padding: 18rpx 0 20rpx; }
.project-row { display: flex; align-items: center; gap: 14rpx; margin-bottom: 16rpx; padding: 10rpx 14rpx; border: 1rpx solid #333; }
.project-label { flex: none; width: 130rpx; color: #333; font-size: 23rpx; }
.project-input { flex: 1; min-width: 0; height: 52rpx; font-size: 24rpx; color: #111; }

.sheet-table { border-top: 1rpx solid #333; border-left: 1rpx solid #333; }
.table-gap { margin-top: -1rpx; }
.tr { display: flex; min-height: 68rpx; }
.th { flex: none; width: 128rpx; display: flex; align-items: center; justify-content: center; padding: 6rpx 4rpx; border-right: 1rpx solid #333; border-bottom: 1rpx solid #333; background: #e8f0f4; color: #111; font-size: 22rpx; text-align: center; box-sizing: border-box; }
.td { flex: 1; min-width: 0; display: flex; align-items: center; padding: 4rpx 8rpx; border-right: 1rpx solid #333; border-bottom: 1rpx solid #333; box-sizing: border-box; }
.cell-input { width: 100%; min-width: 0; height: 56rpx; font-size: 24rpx; color: #111; }
.cell-value { width: 100%; min-width: 0; height: 56rpx; line-height: 56rpx; font-size: 23rpx; color: #111; }
.cell-textarea { width: 100%; min-width: 0; height: 220rpx; padding: 10rpx 4rpx; box-sizing: border-box; font-size: 24rpx; color: #111; line-height: 1.6; }
.write-row .th { width: 96rpx; }
.write-row .td { min-height: 240rpx; align-items: stretch; }
.choice-cell { flex-wrap: wrap; gap: 8rpx 14rpx; padding: 8rpx; }
.check { display: flex; align-items: center; gap: 6rpx; font-size: 22rpx; color: #111; }
.check-box { flex: none; width: 26rpx; height: 26rpx; line-height: 24rpx; text-align: center; border: 1rpx solid #333; background: #ffffff; color: #111; font-size: 20rpx; }
.check-box-on { background: #1d4ed8; border-color: #1d4ed8; color: #ffffff; }
.category-cell { gap: 10rpx 18rpx; }
.cell-error { display: block; padding: 6rpx 10rpx; color: #b91c1c; font-size: 22rpx; }
.cell-tip { display: block; padding: 6rpx 10rpx; color: #15803d; font-size: 21rpx; line-height: 1.4; }
.foot-th { width: 96rpx; }
.foot-note { font-size: 21rpx; color: #333; line-height: 1.5; }

.section-title { padding: 14rpx 0 10rpx; font-size: 25rpx; font-weight: 800; color: #111; }
.unit-list { border-top: 1rpx solid #333; border-left: 1rpx solid #333; }
.unit-block { border-right: 1rpx solid #333; border-bottom: 1rpx solid #333; }
.unit-head { display: flex; align-items: center; gap: 12rpx; padding: 12rpx 14rpx; background: #f5f8fa; }
.unit-name { font-size: 25rpx; font-weight: 700; color: #111; }
.unit-summary { flex: 1; min-width: 0; text-align: right; color: #6b7280; font-size: 21rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.unit-grid { display: flex; flex-wrap: wrap; }
.unit-cell { display: flex; align-items: center; width: 50%; min-width: 0; padding: 4rpx 8rpx; border-top: 1rpx solid #333; border-right: 1rpx solid #333; box-sizing: border-box; }
.unit-cell.cell-last { border-right: none; }
.unit-cell.wide { width: 100%; border-right: none; }
.unit-label { flex: none; width: 158rpx; color: #333; font-size: 21rpx; }
.unit-cell .cell-input, .unit-cell .cell-value { flex: 1; min-width: 0; }
.sign-cell { cursor: pointer; }
.sign-value { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sign-placeholder { color: #94a3b8; }
.picker-mask { position: fixed; left: 0; right: 0; top: 0; bottom: 0; background: rgba(15, 23, 42, 0.45); display: flex; align-items: flex-end; z-index: 60; }
.picker-panel { width: 100%; max-height: 70vh; background: #ffffff; border-radius: 20rpx 20rpx 0 0; padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.picker-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12rpx; border-bottom: 1rpx solid #e5e7eb; }
.picker-title { font-size: 28rpx; font-weight: 700; color: #0f172a; }
.picker-close { font-size: 24rpx; color: #64748b; }
.picker-list { max-height: 50vh; }
.picker-item { padding: 22rpx 8rpx; border-bottom: 1rpx solid #f1f5f9; font-size: 27rpx; color: #111827; }
.picker-manual { color: #1d4ed8; }
.picker-empty { padding: 22rpx 8rpx; font-size: 23rpx; color: #94a3b8; border-bottom: 1rpx solid #f1f5f9; }
.picker-tip { display: block; padding-top: 14rpx; font-size: 21rpx; color: #94a3b8; text-align: center; }

.paper-notes { padding: 14rpx 12rpx; border: 1rpx solid #333; border-top: none; }
.notes-title { display: block; font-size: 23rpx; font-weight: 700; margin-bottom: 6rpx; }
.notes-line { display: block; font-size: 21rpx; line-height: 1.7; color: #222; }
.paper-sign { display: flex; gap: 16rpx; padding: 20rpx 12rpx; border: 1rpx solid #333; border-top: none; }
.sign-item { flex: 1; min-width: 0; display: flex; align-items: center; font-size: 23rpx; color: #111; }
.sign-input { flex: 1; min-width: 0; height: 48rpx; border-bottom: 1rpx solid #333; font-size: 23rpx; color: #111; }
.paper-foot { display: flex; justify-content: flex-end; gap: 26rpx; padding-top: 12rpx; font-size: 20rpx; color: #444; }

.submit-bar { flex: none; z-index: 50; padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom)); background: #ffffff; border-top: 1rpx solid #d8dee7; }
.submit-error { display: block; margin-bottom: 8rpx; color: #b91c1c; font-size: 22rpx; }
.submit-ok { display: block; margin-bottom: 8rpx; color: #15803d; font-size: 22rpx; }
.btn-row { display: flex; gap: 16rpx; }
.save-btn, .submit-btn { height: 84rpx; line-height: 84rpx; border-radius: 14rpx; font-size: 28rpx; font-weight: 800; }
.save-btn { flex: 1; background: #f1f5f9; color: #334155; }
.submit-btn { flex: 1.6; background: var(--app-primary, #2563eb); color: #ffffff; }
.save-btn[disabled], .submit-btn[disabled] { opacity: .6; }
</style>
