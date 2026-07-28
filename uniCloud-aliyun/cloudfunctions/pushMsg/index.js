'use strict';

const DEFAULT_APP_ID = '__UNI__B65DBB6';
const DEFAULT_PLATFORM = ['app-android'];
const PUSH_BINDING_COLLECTION = 'procurement_push_devices';
const MAX_BINDING_QUERY_LIMIT = 500;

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

function normalizeText(value) {
	return value === undefined || value === null ? '' : String(value).trim();
}

function parseJsonObject(value) {
	if (!value) return {};
	if (typeof value === 'object') return value;
	if (typeof value !== 'string') return {};
	try {
		const parsed = JSON.parse(value);
		return parsed && typeof parsed === 'object' ? parsed : {};
	} catch (error) {
		return {};
	}
}

function normalizeEvent(event = {}) {
	const args = parseJsonObject(event.args);
	const argsBody = parseJsonObject(args.body);
	const argsQuery = parseJsonObject(args.queryStringParameters || args.query);
	const body = parseJsonObject(event.body);
	const query = parseJsonObject(event.queryStringParameters || event.query);
	const params = parseJsonObject(event.params);
	return {
		...argsQuery,
		...query,
		...params,
		...argsBody,
		...body,
		...args,
		...event
	};
}

function normalizeList(value) {
	if (Array.isArray(value)) {
		return value.map((item) => normalizeText(item)).filter(Boolean);
	}
	if (hasValue(value)) {
		return [normalizeText(value)].filter(Boolean);
	}
	return [];
}

function uniqueList(values) {
	return Array.from(new Set((values || []).map((item) => normalizeText(item)).filter(Boolean)));
}

function assignPushClientTarget(params, cids) {
	const values = uniqueList(cids);
	params.push_clientid = values.length === 1 ? values[0] : values;
	delete params.user_id;
	delete params.platform;
	delete params.check_token;
}

function pickUserKeys(event = {}) {
	return uniqueList([
		...normalizeList(event.user_keys),
		...normalizeList(event.user_id),
		...normalizeList(event.userId),
		...normalizeList(event.uid),
		...normalizeList(event.username),
		...normalizeList(event.userName)
	]);
}

function pickMessageParams(event) {
	const params = {};

	PASSTHROUGH_KEYS.forEach((key) => {
		if (event[key] !== undefined) {
			params[key] = event[key];
		}
	});

	if (!hasValue(params.push_clientid) && hasValue(event.cid)) {
		params.push_clientid = event.cid;
	}

	if (hasValue(params.push_clientid)) {
		params.push_clientid = normalizeList(params.push_clientid);
	}

	if (params.options && typeof params.options === 'object') {
		['force_notification', 'channel', 'badge', 'sound', 'category'].forEach((key) => {
			if (params[key] === undefined && params.options[key] !== undefined) {
				params[key] = params.options[key];
			}
		});
		delete params.options;
	}

	if (typeof params.payload === 'string') {
		params.payload = parseJsonObject(params.payload) || params.payload;
	}

	return params;
}

function getBindingCollection() {
	return uniCloud.database().collection(PUSH_BINDING_COLLECTION);
}

async function queryBindings(where) {
	try {
		const result = await getBindingCollection().where(where).limit(MAX_BINDING_QUERY_LIMIT).get();
		return Array.isArray(result.data) ? result.data : [];
	} catch (error) {
		console.warn('query push bindings failed:', error);
		return [];
	}
}

async function bindPushClient(event, appId) {
	const cids = uniqueList([
		...normalizeList(event.push_clientid),
		...normalizeList(event.cid)
	]);
	const userKeys = pickUserKeys(event);
	const userId = normalizeText(event.user_id || event.userId || event.uid) || userKeys[0];

	if (!cids.length || !userId) {
		return {
			errCode: 'INVALID_PARAMS',
			errMsg: 'bind requires push_clientid/cid and user_id'
		};
	}

	const now = Date.now();
	const collection = getBindingCollection();
	const deviceId = normalizeText(event.device_id || event.deviceId);
	if (deviceId) {
		const staleRows = await queryBindings({
			appid: appId,
			user_id: userId,
			device_id: deviceId,
			status: 'active'
		});
		const staleIds = uniqueList(staleRows
			.filter((row) => !cids.includes(normalizeText(row.push_clientid || row.cid)))
			.map((row) => row._id));
		for (const id of staleIds) {
			await collection.doc(id).update({
				status: 'inactive',
				updated_at: now
			});
		}
	}

	for (const cid of cids) {
		const record = {
			appid: appId,
			appId,
			push_clientid: cid,
			cid,
			user_id: userId,
			user_keys: uniqueList([userId, ...userKeys]),
			user_name: normalizeText(event.user_name || event.userName || event.username),
			device_id: deviceId,
			platform: normalizeText(event.platform),
			status: 'active',
			updated_at: now
		};

		const existing = await collection.where({ appid: appId, push_clientid: cid }).limit(1).get();
		const oldRecord = Array.isArray(existing.data) ? existing.data[0] : null;
		if (oldRecord && oldRecord._id) {
			await collection.doc(oldRecord._id).update(record);
		} else {
			await collection.add({
				...record,
				created_at: now
			});
		}
	}

	return {
		errCode: 0,
		errMsg: 'success',
		data: {
			bound: cids.length,
			user_id: userId,
			push_clientid: cids
		}
	};
}

function bindingMatchesUserKeys(row, userKeys) {
	if (!userKeys.length) return true;
	const rowKeys = uniqueList([row.user_id, ...(Array.isArray(row.user_keys) ? row.user_keys : [])]);
	return rowKeys.some((key) => userKeys.includes(key));
}

async function unbindPushClient(event, appId) {
	const cids = uniqueList([
		...normalizeList(event.push_clientid),
		...normalizeList(event.cid)
	]);
	const userKeys = pickUserKeys(event);

	if (!cids.length && !userKeys.length) {
		return {
			errCode: 'INVALID_PARAMS',
			errMsg: 'unbind requires push_clientid/cid or user_id'
		};
	}

	const db = uniCloud.database();
	const command = db.command;
	let rows = [];

	if (cids.length) {
		rows = rows.concat(await queryBindings({
			appid: appId,
			push_clientid: command.in(cids),
			status: 'active'
		}));
	}

	if (!rows.length && userKeys.length) {
		rows = rows.concat(await queryBindings({
			appid: appId,
			user_id: command.in(userKeys),
			status: 'active'
		}));
		rows = rows.concat(await queryBindings({
			appid: appId,
			user_keys: command.in(userKeys),
			status: 'active'
		}));
	}

	const now = Date.now();
	const collection = getBindingCollection();
	const touchedIds = uniqueList(rows.filter((row) => bindingMatchesUserKeys(row, userKeys)).map((row) => row._id));
	for (const id of touchedIds) {
		await collection.doc(id).update({
			status: 'inactive',
			updated_at: now
		});
	}

	return {
		errCode: 0,
		errMsg: 'success',
		data: {
			unbound: touchedIds.length
		}
	};
}

async function resolveBoundPushClientIds(params, appId, options = {}) {
	const explicitCids = uniqueList(normalizeList(params.push_clientid));
	if (explicitCids.length) {
		assignPushClientTarget(params, explicitCids);
		return { explicit: true, userIds: [], cids: explicitCids };
	}

	const userIds = uniqueList(normalizeList(params.user_id));
	if (!userIds.length) return { explicit: false, userIds: [], cids: [] };

	const db = uniCloud.database();
	const command = db.command;
	const rows = [
		...(await queryBindings({
			appid: appId,
			user_id: command.in(userIds),
			status: 'active'
		})),
		...(await queryBindings({
			appid: appId,
			user_keys: command.in(userIds),
			status: 'active'
		}))
	];
	const cids = uniqueList(rows.map((row) => row.push_clientid || row.cid));
	const bindingIds = uniqueList(rows.map((row) => row._id));

	if (cids.length && options.dryRun !== true) {
		assignPushClientTarget(params, cids);
	}

	return { explicit: false, userIds, cids, bindingIds };
}

async function markBindingsInactive(bindingIds = []) {
	const ids = uniqueList(bindingIds);
	if (!ids.length) return 0;
	const now = Date.now();
	const collection = getBindingCollection();
	for (const id of ids) {
		await collection.doc(id).update({
			status: 'inactive',
			updated_at: now,
			last_error: 'uni-push-user-invalid'
		});
	}
	return ids.length;
}

function isPushSendFailed(result) {
	return result && result.errCode !== undefined && result.errCode !== 0 && result.errCode !== '0';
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

	if (!params.platform && !hasValue(params.push_clientid)) {
		params.platform = DEFAULT_PLATFORM;
	}

	if (!hasTarget(params) && event.broadcast !== true) {
		return '缺少推送目标。请传入 push_clientid、user_id 等目标字段；如需群发，请显式传入 broadcast: true';
	}

	return '';
}

exports.main = async (event = {}, context) => {
	const normalizedEvent = normalizeEvent(event);
	const action = normalizedEvent.action || 'send';
	const appId = normalizedEvent.appid || normalizedEvent.appId || DEFAULT_APP_ID;

	if (action === 'debug') {
		const params = pickMessageParams(normalizedEvent);
		const targetResolution = await resolveBoundPushClientIds(params, appId, { dryRun: true });
		return {
			errCode: 0,
			errMsg: 'success',
			data: {
				appId,
				params,
				resolvedPushClientIds: targetResolution.cids,
				resolvedBindingIds: targetResolution.bindingIds || [],
				hasBody: hasValue(event.body) || hasValue(event.args && event.args.body)
			}
		};
	}

	if (action === 'bind') {
		return bindPushClient(normalizedEvent, appId);
	}

	if (action === 'unbind') {
		return unbindPushClient(normalizedEvent, appId);
	}

	if (action !== 'send') {
		return {
			errCode: 'INVALID_ACTION',
			errMsg: `不支持的 action: ${action}`
		};
	}

	const params = pickMessageParams(normalizedEvent);
	const targetResolution = await resolveBoundPushClientIds(params, appId);
	if (
		targetResolution.userIds.length > 0 &&
		targetResolution.cids.length === 0 &&
		normalizedEvent.allow_unbound_user_id !== true
	) {
		return {
			errCode: 'PUSH_TARGET_NOT_BOUND',
			errMsg: 'No push_clientid binding found for user_id',
			data: {
				user_id: targetResolution.userIds
			}
		};
	}

	const invalidMessage = validateMessage(params, normalizedEvent);

	if (invalidMessage) {
		return {
			errCode: 'INVALID_PARAMS',
			errMsg: invalidMessage
		};
	}

	try {
		const pushManager = uniCloud.getPushManager({
			appId
		});
		const result = await pushManager.sendMessage(params);
		if (isPushSendFailed(result)) {
			const invalidated = result.errCode === 'uni-push-user-invalid' && !targetResolution.explicit
				? await markBindingsInactive(targetResolution.bindingIds)
				: 0;
			return {
				errCode: result.errCode,
				errMsg: result.errMsg || 'Push send failed',
				data: {
					...result,
					resolvedPushClientIds: targetResolution.cids,
					invalidatedBindings: invalidated
				}
			};
		}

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
