<template>
    <view v-if="!redirectingToHome" class="login-page">
        <view class="login-shell">
            <view class="login-brand">
                <view class="brand-mark">
                    <image
                        class="brand-mark-image"
                        src="/static/logo2.png"
                        mode="aspectFit"
                    />
                </view>
                <view class="brand-copy">
                    <text class="login-kicker">Procurement Mobile</text>
                    <text class="login-title">Mold RY</text>
                    <text class="login-subtitle"
                        >使用平台账号进入移动工作台</text
                    >
                </view>
            </view>

            <uni-forms
                ref="loginFormRef"
                class="login-form"
                :model-value="form"
                :rules="formRules"
                label-position="top"
                err-show-type="undertext"
                validate-trigger="blur"
            >
                <uni-forms-item name="username" label="账号" required>
                    <uni-easyinput
                        v-model="form.username"
                        class="field-input"
                        type="text"
                        prefix-icon="person"
                        :input-border="true"
                        :clearable="true"
                        trim="both"
                        primary-color="#2f7df6"
                        :styles="easyInputStyles"
                        placeholder="请输入用户名"
                        placeholder-style="color: #8a94a6;font-size: 28rpx;"
                    />
                </uni-forms-item>

                <uni-forms-item name="password" label="密码" required>
                    <uni-easyinput
                        v-model="form.password"
                        class="field-input"
                        type="password"
                        prefix-icon="locked"
                        :input-border="true"
                        :clearable="false"
                        :password-icon="true"
                        primary-color="#2f7df6"
                        :styles="easyInputStyles"
                        placeholder="请输入密码"
                        placeholder-style="color: #8a94a6;font-size: 28rpx;"
                    />
                </uni-forms-item>

                <uni-forms-item
                    v-if="captchaEnabled"
                    name="code"
                    label="验证码"
                    required
                >
                    <view class="captcha-row">
                        <uni-easyinput
                            v-model="form.code"
                            class="field-input captcha-input-wrap"
                            type="text"
                            prefix-icon="auth"
                            :input-border="true"
                            :clearable="true"
                            trim="both"
                            primary-color="#2f7df6"
                            :styles="easyInputStyles"
                            placeholder="请输入验证码"
                            placeholder-style="color: #8a94a6;font-size: 28rpx;"
                        />
                        <view class="captcha-box" @click="refreshCaptcha">
                            <image
                                v-if="captchaImg"
                                :src="captchaImg"
                                class="captcha-image"
                                mode="heightFix"
                            />
                            <text v-else class="captcha-tip">{{
                                captchaError ? "点击重试" : "加载中"
                            }}</text>
                        </view>
                    </view>
                </uni-forms-item>

                <view class="agreement-row" @click="toggleAgreement">
                    <checkbox-group
                        class="agreement-checkbox-group"
                        @change="handleAgreementChange"
                        @click.stop
                    >
                        <checkbox
                            class="agreement-checkbox"
                            value="accepted"
                            :checked="agreementAccepted"
                            color="#2f7df6"
                        />
                    </checkbox-group>
                    <view class="agreement-copy">
                        <text>我已阅读并同意</text>
                        <text class="agreement-link" @click.stop="openLegalPage('/pages/legal/user-agreement')">《用户服务协议》</text>
                        <text>和</text>
                        <text class="agreement-link" @click.stop="openLegalPage('/pages/legal/privacy-policy')">《隐私政策》</text>
                    </view>
                </view>

                <button
                    class="login-button"
                    :class="{ disabled: loading }"
                    :disabled="loading"
                    @click="handleLogin"
                >
                    <text>{{ loading ? "登录中..." : "登录" }}</text>
                </button>
            </uni-forms>
            <button class="agent-entry-button" @tap="openAgentModule">
                <text>进入组装线 Agent</text>
            </button>
        </view>
    </view>
</template>

<script>
import { ref, onMounted } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { userApi } from "../../api/system/user";
import { useUserStore } from "../../store/user";
import { useToast } from "../../hooks/useToast";
import { STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from "../../constants/app";
import { consumePendingScanWorkOrderUrl } from "../../utils/scanWorkOrder";
import {
    resolveLoginLandingPage,
    resolveStackedLoginLandingPage,
    syncAiLandingRoleState,
} from "../../utils/aiLandingPage";
import { isPressCollectionUser, resolvePostLoginUrl } from "../../utils/roleHome";

const PRIVACY_CONSENT_KEY = "privacy_consent";
const PRIVACY_POLICY_VERSION = "2026-08-27";

function isTransientRequestError(error) {
    const message = String(error?.message || error?.errMsg || error || "");
    return /request:fail|timeout|timed out|network|failed to fetch|econn/i.test(message);
}

function loginFailureMessage(error) {
    if (isTransientRequestError(error)) {
        return "ERP 服务响应超时，请确认后端已启动后重试";
    }
    return error?.message || "登录失败";
}

export default {
    setup() {
        const userStore = useUserStore();
        const toast = useToast();
        const loading = ref(false);
        const redirectingToHome = ref(Boolean(uni.getStorageSync(STORAGE_KEY_TOKEN)));
        const loginFormRef = ref(null);
        const captchaEnabled = ref(true);
        const captchaImg = ref("");
        const captchaError = ref(false);
        const uuid = ref("");
        const easyInputStyles = {
            color: "#1f2937",
            backgroundColor: "rgba(255, 255, 255, 0.76)",
            borderColor: "#e5eaf2",
            disableColor: "transparent",
        };
        const form = ref({
            username: "",
            password: "",
            code: "",
            uuid: "",
        });
        let redirectCheckInFlight = null;
        const formRules = {
            username: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入用户名",
                    },
                ],
            },
            password: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入密码",
                    },
                ],
            },
            code: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入验证码",
                    },
                ],
            },
        };
        const agreementAccepted = ref(false);

        const toggleAgreement = () => {
            agreementAccepted.value = !agreementAccepted.value;
        };

        const handleAgreementChange = (event = {}) => {
            const values = event?.detail?.value || [];
            agreementAccepted.value =
                Array.isArray(values) && values.includes("accepted");
        };

        const openLegalPage = (url) => {
            uni.navigateTo({ url });
        };

        const recordPrivacyConsent = () => {
            uni.setStorageSync(PRIVACY_CONSENT_KEY, {
                version: PRIVACY_POLICY_VERSION,
                agreedAt: new Date().toISOString(),
            });
        };

        const updateCaptchaState = (res) => {
            captchaEnabled.value = res.captchaEnabled !== false;
            uuid.value = res.uuid || "";
            form.value.uuid = uuid.value;
            form.value.code = "";
            captchaImg.value =
                captchaEnabled.value && res.img
                    ? `data:image/png;base64,${String(res.img).replace(/\s+/g, "")}`
                    : "";
        };

        const getCaptcha = async () => {
            captchaImg.value = "";
            captchaError.value = false;
            try {
                const res = await userApi.getCodeImg();
                if (res.code === 200) {
                    updateCaptchaState(res);
                } else {
                    captchaError.value = true;
                    toast.showErrorToast(res.msg || res.message || "验证码加载失败");
                }
            } catch (error) {
                console.error("获取验证码失败:", error);
                captchaError.value = true;
                toast.showErrorToast(error.message || "验证码加载失败");
                captchaImg.value = "";
            }
        };

        const refreshCaptcha = () => {
            getCaptcha();
        };

        const reLaunchToLandingPage = (priorityUrl = "") => {
            const userInfo = userStore.userInfo.value
                || uni.getStorageSync(STORAGE_KEY_USER_INFO)
                || {};
            const targetUrl = priorityUrl
                || (isPressCollectionUser(userInfo)
                    ? resolvePostLoginUrl(userInfo)
                    : resolveLoginLandingPage(userInfo));
            syncAiLandingRoleState(targetUrl);
            uni.reLaunch({ url: resolveStackedLoginLandingPage(targetUrl) });
        };

        const redirectIfLoggedIn = async () => {
            if (redirectCheckInFlight) {
                return redirectCheckInFlight;
            }

            redirectCheckInFlight = (async () => {
                const token = userStore.token.value || uni.getStorageSync(STORAGE_KEY_TOKEN);
                if (!token) {
                    redirectingToHome.value = false;
                    return false;
                }

                redirectingToHome.value = true;
                const isLoggedIn = await userStore.checkLoginStatus({ allowCached: false });
                if (!isLoggedIn) {
                    redirectingToHome.value = false;
                    return false;
                }

                reLaunchToLandingPage(consumePendingScanWorkOrderUrl());
                return true;
            })();

            try {
                return await redirectCheckInFlight;
            } finally {
                redirectCheckInFlight = null;
            }
        };

        const extractToken = (res) => {
            return (
                res?.token ||
                res?.access_token ||
                res?.data?.token ||
                res?.data?.access_token ||
                ""
            );
        };

        const handleLogin = async () => {
            if (!agreementAccepted.value) {
                toast.showToast("请先阅读并同意用户服务协议和隐私政策");
                return;
            }

            const isValid = await validateLoginForm();
            if (!isValid) {
                return;
            }

            loading.value = true;
            try {
                recordPrivacyConsent();
                const res = await userApi.login(
                    form.value.username,
                    form.value.password,
                    form.value.code,
                    uuid.value,
                );

                if (res.code === 200) {
                    const token = extractToken(res);
                    if (!token) {
                        throw new Error("登录响应缺少令牌");
                    }
                    userStore.token.value = token;
                    userStore.isLoggedIn.value = true;
                    uni.setStorageSync("Admin-Token", token);
                    // Do not let a previous account's role decide this login's landing page.
                    userStore.userInfo.value = null;
                    uni.removeStorageSync(STORAGE_KEY_USER_INFO);

                    try {
                        const refreshedProfile = await userStore.getProfile();
                        if (!refreshedProfile) {
                            throw new Error("登录成功但用户身份刷新失败，请重试");
                        }
                    } catch (profileError) {
                        console.error("获取用户信息失败:", profileError);
                        toast.showErrorToast(profileError.message || "用户身份刷新失败，请重试");
                        return;
                    }

                    toast.showSuccessToast("登录成功");
                    reLaunchToLandingPage(consumePendingScanWorkOrderUrl());
                } else {
                    toast.showErrorToast(res.msg || "登录失败");
                    if (captchaEnabled.value) {
                        getCaptcha();
                    }
                }
            } catch (error) {
                if (isTransientRequestError(error)) {
                    console.warn("登录请求超时:", error);
                } else {
                    console.error("登录失败:", error);
                }
                toast.showErrorToast(loginFailureMessage(error));
                if (captchaEnabled.value && !isTransientRequestError(error)) {
                    getCaptcha();
                }
            } finally {
                loading.value = false;
            }
        };

        const validateLoginForm = () => {
            return new Promise((resolve) => {
                if (!loginFormRef.value) {
                    resolve(
                        Boolean(
                            form.value.username &&
                            form.value.password &&
                            (!captchaEnabled.value || form.value.code),
                        ),
                    );
                    return;
                }
                const skipFields = captchaEnabled.value ? [] : ["code"];
                loginFormRef.value.validate(skipFields, (errors) => {
                    resolve(!errors);
                });
            });
        };

        const openAgentModule = () => {
            uni.navigateTo({ url: "/agent/pages/login/login" });
        };

        onMounted(async () => {
            if (await redirectIfLoggedIn()) {
                return;
            }
            uni.removeStorageSync("remember_login_credentials");
            getCaptcha();
        });

        onShow(() => {
            redirectIfLoggedIn();
        });

        return {
            loading,
            redirectingToHome,
            loginFormRef,
            captchaEnabled,
            captchaImg,
            captchaError,
            easyInputStyles,
            form,
            formRules,
            agreementAccepted,
            toggleAgreement,
            handleAgreementChange,
            openLegalPage,
            refreshCaptcha,
            handleLogin,
            openAgentModule,
        };
    },
};
</script>

<style scoped>
/* 隐藏下方错误文字 */
::v-deep .uni-forms-item__error {
    display: none !important;
}

.login-page {
    position: relative;
    overflow: hidden;
    min-height: 100vh;
    background: linear-gradient(180deg, #f7faff 0%, #f3f6fb 100%);
    padding: calc(40rpx + env(safe-area-inset-top)) 36rpx
        calc(42rpx + env(safe-area-inset-bottom));
}

.login-shell {
    position: relative;
    z-index: 1;
    min-height: calc(
        100vh - 82rpx - env(safe-area-inset-top) - env(safe-area-inset-bottom)
    );
    display: flex;
    flex-direction: column;
    justify-content: center;
}

.login-brand {
    display: flex;
    align-items: center;
    gap: 22rpx;
    margin-bottom: 46rpx;
}

.brand-mark {
    flex-shrink: 0;
    width: 112rpx;
    height: 112rpx;
    display: flex;
    align-items: center;
    justify-content: center;
}

.brand-mark-image {
    display: block;
    width: 100%;
    height: 100%;
}

.brand-copy {
    flex: 1;
    min-width: 0;
}

.login-kicker {
    display: block;
    font-size: 22rpx;
    color: var(--app-primary);
    font-weight: 600;
}

.login-title {
    display: block;
    margin-top: 4rpx;
    font-size: 44rpx;
    font-weight: 700;
    color: var(--app-text);
    line-height: 1.2;
}

.login-subtitle {
    display: block;
    margin-top: 10rpx;
    font-size: 26rpx;
    line-height: 1.5;
    color: var(--app-text-muted);
}

.login-form {
    padding: 0;
}

.login-form :deep(.uni-forms-item) {
    margin-bottom: 28rpx;
}

.login-form :deep(.uni-forms-item__label) {
    width: auto !important;
    height: auto;
    margin-bottom: 14rpx;
    padding: 0;
    color: var(--app-text-secondary);
}

.login-form :deep(.uni-forms-item__label text) {
    font-size: 25rpx;
    font-weight: 600;
}

.login-form :deep(.uni-forms-item__error) {
    padding-top: 8rpx;
    font-size: 22rpx;
}

.field-input {
    width: 100%;
    height: 100%;
    font-size: 28rpx;
    min-width: 0;
}

.field-input :deep(.uni-easyinput),
.field-input :deep(.uni-easyinput__content),
.field-input :deep(.uni-easyinput__content-input) {
    width: 100%;
    height: 96rpx;
    min-height: 0;
}

.field-input :deep(.uni-easyinput__content) {
    min-height: 96rpx;
    padding: 0 22rpx;
    border-radius: 22rpx !important;
    box-shadow: 0 10rpx 26rpx rgba(15, 23, 42, 0.04);
}

.field-input :deep(.uni-easyinput__content-input) {
    padding-left: 0 !important;
    font-size: 28rpx;
    color: var(--app-text);
    line-height: 96rpx;
}

.field-input :deep(.is-input-border) {
    border-width: 2rpx !important;
}

.field-input :deep(.content-clear-icon:first-child) {
    padding: 0 16rpx 0 0;
    color: var(--app-primary) !important;
    font-size: 48rpx !important;
}

.field-input :deep(.content-clear-icon:first-child .uni-icons) {
    color: var(--app-primary) !important;
    font-size: 48rpx !important;
}

.field-input :deep(.content-clear-icon) {
    padding: 0 0 0 12rpx;
}

.captcha-row {
    display: flex;
    gap: 16rpx;
    align-items: center;
}

.captcha-input-wrap {
    flex: 1;
    min-width: 0;
}

.captcha-box {
    flex-shrink: 0;
    width: 198rpx;
    height: 96rpx;
    border-radius: 22rpx;
    border: 2rpx solid var(--app-border);
    background: rgba(255, 255, 255, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.8);
}

.captcha-image {
    width: 100%;
    height: 100%;
}

.captcha-tip {
    font-size: 24rpx;
    color: var(--app-text-muted);
}

.agreement-row {
    display: flex;
    align-items: flex-start;
    margin-top: 30rpx;
    min-height: 38rpx;
}

.agreement-checkbox-group {
    flex: 0 0 auto;
}

.agreement-checkbox {
    flex: 0 0 auto;
    margin: 0 12rpx 0 0;
    transform: scale(0.82);
    transform-origin: left top;
}

.agreement-copy {
    flex: 1;
    min-width: 0;
    font-size: 24rpx;
    line-height: 1.6;
    color: var(--app-text-secondary);
}

.agreement-link {
    color: var(--app-primary);
}

.login-button {
    margin-top: 42rpx;
    width: 100%;
    height: 96rpx;
    border-radius: 24rpx;
    background: linear-gradient(135deg, #2f7df6 0%, #49a5ff 100%);
    color: #fff;
    font-size: 31rpx;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 18rpx 34rpx rgba(47, 125, 246, 0.24);
}

.login-button.disabled {
    opacity: 0.7;
    box-shadow: none;
}

.agent-entry-button {
    margin-top: 22rpx;
    width: 100%;
    height: 88rpx;
    border: 1px solid var(--app-border);
    border-radius: 24rpx;
    background: #fff;
    color: var(--app-text);
    font-size: 28rpx;
    font-weight: 500;
}

.placeholder {
    color: var(--app-text-muted);
}

@media (max-width: 360px) {
    .login-page {
        padding-left: 24rpx;
        padding-right: 24rpx;
    }

    .login-brand {
        gap: 18rpx;
    }

    .brand-mark {
        width: 96rpx;
        height: 96rpx;
        border-radius: 24rpx;
    }

    .login-title {
        font-size: 38rpx;
    }

    .captcha-box {
        width: 168rpx;
    }
}


/* #ifdef APP-PLUS */
.login-brand {
  gap: 0;
}

.login-brand > * + * {
  margin-left: 22rpx;
}

.captcha-row {
  gap: 0;
}

.captcha-row > * + * {
  margin-left: 16rpx;
}

@media (max-width: 360px) {
  .login-brand > * + * {
    margin-left: 18rpx;
  }
}
/* #endif */
</style>
