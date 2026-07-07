'use strict';

const APP_ID = '__UNI__18EC4E0';
const DEFAULT_PLATFORM = ['app-android'];

const TARGET_KEYS = [
	'user_id',
	'user_tag',
	'device_id',
	'push_clientid',
	'getui_custom_tag',
	'getui_big_data_tag',
	'getui_alias'
];

const PASSTHROUGH_KEYS = [
	...TARGET_KEYS,
	'platform',
	'check_token',
	'title',
	'content',
	'payload',
	'category',
	'force_notification',
	'badge',
	'channel',
	'request_id',
	'group_name',
	'sound',
	'content_available',
	'open_url',
	'settings',
	'options'
];

function hasValue(value) {
	return value !== undefined && value !== null && value !== '' && (!Array.isArray(value) || value.length > 0);
}

function hasTarget(params) {
	return TARGET_KEYS.some((key) => hasValue(params[key]));
}

function pickMessageParams(event) {
	const params = {};

	PASSTHROUGH_KEYS.forEach((key) => {
		if (event[key] !== undefined) {
			params[key] = event[key];
		}
	});

	return params;
}

function validateMessage(params, event) {
	const isSilentPush = Number(params.content_available) === 1;

	if (!isSilentPush) {
		if (!hasValue(params.title)) {
			return 'title 不能为空';
		}

		if (!hasValue(params.content)) {
			return 'content 不能为空';
		}

		if (String(params.title).length > 20) {
			return 'title 长度不能超过 20 个字符';
		}

		if (String(params.content).length > 50) {
			return 'content 长度不能超过 50 个字符';
		}
	}

	if (!hasValue(params.payload)) {
		params.payload = {};
	}

	if (typeof params.payload === 'string' && params.payload.length > 800) {
		return 'payload 长度不能超过 800 个字符';
	}

	if (!params.platform) {
		params.platform = DEFAULT_PLATFORM;
	}

	if (!hasTarget(params) && event.broadcast !== true) {
		return '缺少推送目标。请传入 push_clientid、user_id 等目标字段；如需群发，请显式传入 broadcast: true';
	}

	return '';
}

exports.main = async (event = {}, context) => {
	const action = event.action || 'send';

	if (action !== 'send') {
		return {
			errCode: 'INVALID_ACTION',
			errMsg: `不支持的 action: ${action}`
		};
	}

	const params = pickMessageParams(event);
	const invalidMessage = validateMessage(params, event);

	if (invalidMessage) {
		return {
			errCode: 'INVALID_PARAMS',
			errMsg: invalidMessage
		};
	}

	try {
		const pushManager = uniCloud.getPushManager({
			appId: APP_ID
		});
		const result = await pushManager.sendMessage(params);

		return {
			errCode: 0,
			errMsg: 'success',
			data: result
		};
	} catch (error) {
		console.error('pushMessage error:', error);

		return {
			errCode: error.errCode || 'PUSH_MESSAGE_FAILED',
			errMsg: error.errMsg || error.message || '推送失败'
		};
	}
};
