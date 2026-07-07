# Bottom Nav Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 UniApp 首页补一个自定义底部导航，并新增一个极简我的页。

**Architecture:** 使用一个共享的 `bottom-nav` 组件分别挂到首页和我的页。通过 `pages.json` 注册新的我的页，页面之间使用重新打开主页面的方式切换，避免额外引入原生 tabBar 约束。

**Tech Stack:** UniApp、Vue 3 单文件组件、PowerShell 校验脚本

---

### Task 1: Add a failing verification script

**Files:**
- Create: `uniappApp/scripts/verify-bottom-nav.ps1`

- [ ] **Step 1: Write the failing test**

创建一个 PowerShell 校验脚本，断言以下条件全部成立：
- `pages.json` 已注册 `pages/profile/index`
- `components/bottom-nav/bottom-nav.vue` 存在
- `pages/index/index.vue` 使用 `<bottom-nav current="home" />`
- `pages/profile/index.vue` 使用 `<bottom-nav current="profile" />`

- [ ] **Step 2: Run test to verify it fails**

Run: `powershell -ExecutionPolicy Bypass -File .\uniappApp\scripts\verify-bottom-nav.ps1`
Expected: FAIL，提示至少缺少一个目标文件或引用

### Task 2: Implement shared bottom navigation

**Files:**
- Create: `uniappApp/components/bottom-nav/bottom-nav.vue`

- [ ] **Step 1: Write minimal implementation**

新增固定底部导航组件，只包含 `首页`、中间主按钮、`我的` 三个可点击区域。

- [ ] **Step 2: Wire navigation behavior**

为组件增加 `current` 属性和页面切换逻辑：
- `home` 高亮首页
- `profile` 高亮我的
- 中间按钮始终回首页

### Task 3: Add profile page and connect pages

**Files:**
- Modify: `uniappApp/pages.json`
- Modify: `uniappApp/pages/index/index.vue`
- Create: `uniappApp/pages/profile/index.vue`

- [ ] **Step 1: Register the page**

在 `pages.json` 中注册 `pages/profile/index`

- [ ] **Step 2: Connect the shared navigation**

首页接入底部导航并补足底部留白；新增一个极简我的页并接入相同组件。

- [ ] **Step 3: Reuse logout behavior**

我的页复用现有用户信息读取和退出登录逻辑，保持行为一致。

### Task 4: Verify

**Files:**
- Test: `uniappApp/scripts/verify-bottom-nav.ps1`

- [ ] **Step 1: Run verification script**

Run: `powershell -ExecutionPolicy Bypass -File .\uniappApp\scripts\verify-bottom-nav.ps1`
Expected: PASS

- [ ] **Step 2: Review changed files**

Run: `git -C . status --short`
Expected: 只出现本次新增或修改的导航相关文件
