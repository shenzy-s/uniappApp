# uniappApp 项目架构说明

## 📋 项目概述

**项目名称**：模具排产系统  
**技术栈**：uni-app + Vue 3 + JavaScript  
**目标平台**：Android、iOS、H5、小程序

## 🏗️ 架构设计

### 整体架构

```
uniappApp/
├── api/              # API 接口层
├── components/       # 公共组件
├── constants/        # 常量配置
├── hooks/            # 组合式函数
├── models/           # 数据模型
├── pages/            # 页面组件
├── router/           # 路由守卫
├── store/            # 状态管理
├── utils/            # 工具函数
└── static/           # 静态资源
```

## 📦 分层架构详解

### 1. API 层 (`api/`)

**职责**：封装所有后端接口请求

**核心文件**：
- `request.js` - 统一请求封装，支持 Token、CSRF 认证
- `user.js` - 用户相关接口
- `equipment.js` - 设备管理接口
- `workReport.js` - 报工接口
- `materialInventory.js` - 物料库存接口

**使用示例**：
```javascript
import { userApi } from '@/api'

// 登录
const res = await userApi.login({ username, password })

// 获取用户信息
const profile = await userApi.getProfile()
```

### 2. Store 层 (`store/`)

**职责**：全局状态管理

**核心模块**：
- `user.js` - 用户状态（登录信息、权限）
- `app.js` - 应用全局状态

**使用示例**：
```javascript
import { useUserStore } from '@/store'

const userStore = useUserStore()

// 登录
await userStore.login({ username, password })

// 检查登录状态
const isLoggedIn = await userStore.checkLoginStatus()

// 获取用户信息
const userInfo = userStore.userInfo.value
```

### 3. Router 层 (`router/`)

**职责**：路由守卫和权限控制

**核心功能**：
- `authGuard()` - 登录鉴权守卫
- `guestGuard()` - 访客守卫（已登录用户跳转）

**使用示例**：
```javascript
import { authGuard } from '@/router'

export default {
  async onMounted() {
    const canAccess = await authGuard()
    if (!canAccess) {
      return
    }
  }
}
```

### 4. Hooks 层 (`hooks/`)

**职责**：可复用的组合式函数

**核心模块**：
- `useToast` - 消息提示
- `useLoading` - 加载状态
- `useNetwork` - 网络状态
- `usePagination` - 分页逻辑

**使用示例**：
```javascript
import { useToast, useLoading, usePagination } from '@/hooks'

const toast = useToast()
const { loading, withLoading } = useLoading()
const { list, loadMore, refresh } = usePagination(api.list)

// 显示提示
toast.showSuccessToast('操作成功')

// 加载状态
await withLoading(async () => {
  await api.save(data)
}, '保存中...')

// 分页加载
await refresh()
await loadMore()
```

### 5. Utils 层 (`utils/`)

**职责**：工具函数

**核心模块**：
- `format.js` - 格式化工具（日期、数字、金额）
- `validate.js` - 验证工具
- `common.js` - 通用工具

**使用示例**：
```javascript
import { formatDate, formatMoney, isEmail } from '@/utils'

// 格式化日期
const dateStr = formatDate(Date.now(), 'YYYY-MM-DD HH:mm:ss')

// 格式化金额
const money = formatMoney(1234.56, '¥')

// 验证邮箱
const valid = isEmail('test@example.com')
```

### 6. Models 层 (`models/`)

**职责**：数据模型定义

**核心文件**：
- `user.js` - 用户模型
- `common.js` - 通用模型

**使用示例**：
```javascript
import { User, ApiResponse } from '@/models'

const user = new User(userData)
console.log(user.displayName)
```

### 7. Constants 层 (`constants/`)

**职责**：常量配置

**核心文件**：
- `app.js` - 应用常量（API地址、超时时间等）
- `style.js` - 样式常量（颜色、间距等）

**使用示例**：
```javascript
import { BASE_URL, COLORS } from '@/constants'

console.log(BASE_URL)
console.log(COLORS.primary)
```

### 8. Components 层 (`components/`)

**职责**：公共组件

**核心组件**：
- `empty` - 空状态组件
- `loading` - 加载组件
- `list-item` - 列表项组件

**使用示例**：
```vue
<template>
  <empty text="暂无数据" :show-button="true" @click="handleRefresh" />
  <loading text="加载中..." :size="40" />
  <list-item 
    title="标题" 
    description="描述" 
    status="进行中" 
    status-type="primary"
    @click="handleClick"
  />
</template>
```

## 🎯 架构优势

✅ **清晰的分层架构**：API、Store、Router、Hooks、Utils 职责明确  
✅ **模块化设计**：按业务领域划分，易于维护和扩展  
✅ **响应式状态管理**：使用 Vue 3 Composition API，状态管理简洁高效  
✅ **统一的请求封装**：统一的错误处理和认证机制  
✅ **路由守卫**：集中式的权限控制和鉴权逻辑  
✅ **可复用的组合式函数**：Hooks 模式提高代码复用性  
✅ **类型安全**：完整的类型定义（可升级为 TypeScript）

## 📝 开发规范

### 1. 文件命名
- 文件夹：小写字母，多个单词用连字符 `-` 连接
- 文件：小写字母，多个单词用连字符 `-` 连接
- 组件：大驼峰命名（PascalCase）

### 2. 代码规范
- 使用 Vue 3 Composition API
- 使用 `import/export` 模块化
- 函数使用小驼峰命名（camelCase）
- 常量使用大写字母加下划线（UPPER_SNAKE_CASE）

### 3. 目录规范
- 每个模块一个文件夹
- 每个文件夹包含 `index.js` 导出文件
- 相关文件放在同一目录下

## 🚀 快速开始

### 1. 安装依赖
```bash
npm install
```

### 2. 运行项目
```bash
# H5
npm run dev:h5

# 微信小程序
npm run dev:mp-weixin

# App
npm run dev:app
```

### 3. 构建项目
```bash
# H5
npm run build:h5

# 微信小程序
npm run build:mp-weixin

# App
npm run build:app
```

## 📚 相关文档

- [uni-app 官方文档](https://uniapp.dcloud.io/)
- [Vue 3 官方文档](https://v3.vuejs.org/)
- [Vue 3 Composition API](https://v3.vuejs.org/guide/composition-api-introduction.html)

## 🔄 与 uniappxApp 的对比

| 特性 | uniappApp | uniappxApp |
|------|-----------|------------|
| 技术栈 | uni-app + Vue 3 + JS | uni-app x + Vue 3 + UTS |
| 文件扩展名 | .vue, .js | .uvue, .uts |
| 类型系统 | JavaScript | TypeScript (UTS) |
| 编译目标 | 多端（H5、小程序、App） | 原生应用（Android、iOS） |
| 性能 | 良好 | 优秀（原生性能） |
| 学习曲线 | 平缓 | 较陡（需学习 UTS） |

## 📊 架构图

```
┌─────────────────────────────────────────────────────────┐
│                      Pages (页面层)                      │
│  login / index / work-report / material-inventory / ... │
└─────────────────────┬───────────────────────────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
┌───────▼──────┐ ┌────▼────┐ ┌─────▼──────┐
│  Components  │ │  Hooks  │ │   Router   │
│  (公共组件)   │ │(组合函数)│ │ (路由守卫)  │
└──────────────┘ └────┬────┘ └─────┬──────┘
                      │             │
        ┌─────────────┼─────────────┤
        │             │             │
┌───────▼──────┐ ┌────▼────┐ ┌─────▼──────┐
│    Store     │ │   API   │ │   Utils    │
│  (状态管理)   │ │(接口层)  │ │ (工具函数)  │
└───────┬──────┘ └────┬────┘ └─────┬──────┘
        │             │             │
        └─────────────┼─────────────┘
                      │
              ┌───────▼────────┐
              │    Models      │
              │   (数据模型)    │
              └───────┬────────┘
                      │
              ┌───────▼────────┐
              │   Constants    │
              │   (常量配置)    │
              └────────────────┘
```

## 🎉 总结

uniappApp 采用现代化的前端架构设计，具有清晰的分层结构、良好的可维护性和可扩展性。通过模块化设计和组合式 API，实现了高内聚、低耦合的代码组织方式，适合中大型项目的开发和维护。
