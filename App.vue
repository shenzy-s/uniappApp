<script>
import { checkForAppUpdateOnLaunch } from './utils/appUpdate'
import { syncPushClientId } from './utils/pushClient'
import { useWorkbenchReminderStore } from './store/workbenchReminder'
import { installPlatformNoticeGuard } from './utils/platformNotice'

export default {
	onLaunch() {
		console.log('App Launch')
		// #ifdef APP-PLUS || MP
		installPlatformNoticeGuard()
		// #endif
		// 仅在 App 端启动时检查版本更新，避免打扰页面内业务流。
		// #ifdef APP-PLUS
		checkForAppUpdateOnLaunch()
		syncPushClientId().catch(() => {})
		// #endif
	},
	onShow() {
		console.log('App Show')
		const workbenchReminderStore = useWorkbenchReminderStore()
		workbenchReminderStore.refresh()
	},
	onHide() {
		console.log('App Hide')
	}
}
</script>

<style>
/* #ifdef APP-PLUS */
@import './styles/app-plus-spacing.css';
/* #endif */

page {
	--app-primary: #2f7df6;
	--app-primary-soft: #eaf2ff;
	--app-success: #22a06b;
	--app-success-soft: #eaf7f0;
	--app-warning: #c58a11;
	--app-warning-soft: #fff6e0;
	--app-danger: #d14343;
	--app-danger-soft: #fff0f0;
	--app-bg: #f5f7fb;
	--app-surface: #ffffff;
	--app-surface-soft: #f8fafc;
	--app-border: #e5eaf2;
	--app-text: #1f2937;
	--app-text-secondary: #5b6778;
	--app-text-muted: #8a94a6;
	--app-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.05);
	--app-radius-sm: 12rpx;
	--app-radius: 20rpx;
	--app-radius-lg: 28rpx;
	background-color: var(--app-bg);
	color: var(--app-text);
	font-size: 28rpx;
	line-height: 1.5;
}

view,
text,
input,
textarea,
button {
	box-sizing: border-box;
}

button {
	margin: 0;
	padding: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	line-height: 1.2;
	text-align: center;
	border: none;
	background: transparent;
}

button::after {
	border: none;
}

button.app-refresh-button {
	width: auto !important;
	min-width: 104rpx;
	padding-right: 16rpx !important;
	padding-left: 16rpx !important;
	gap: 8rpx;
	font-size: 20rpx !important;
	font-weight: 700;
	line-height: 1 !important;
	white-space: nowrap;
}

button.app-refresh-button > text {
	flex: 0 0 auto;
	font-size: 20rpx !important;
	font-weight: 700;
	line-height: 1 !important;
	white-space: nowrap;
}

input,
textarea {
	color: var(--app-text);
}
</style>
