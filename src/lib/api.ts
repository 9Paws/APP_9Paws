import type { AuthResponse, SingleResponse } from '@/types';
import axios, { create, InternalAxiosRequestConfig } from 'axios';
import { STORAGE_KEYS } from './constants';
import { getItem, removeItem, setItem } from './secure-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, '');

declare module 'axios' {
    interface AxiosRequestConfig {
        /** @deprecated Bỏ qua overlay loading toàn cục nếu còn dùng */
        skipGlobalLoading?: boolean;
        _globalLoadingTracked?: boolean;
        /** Skip auth handling for guest requests */
        skipAuth?: boolean;
        _transientRetried?: boolean;
    }
}

export const api = create({
    baseURL: BASE_URL,
    timeout: 15000,
    headers: {
        'Content-Type': 'application/json',
    },
});

const PUBLIC_AUTH_PATHS = [
    '/auth/login',
    '/auth/register',
    '/auth/google',
    '/auth/forgot-password',
    '/auth/verify-registration-otp',
    '/auth/verify-forgot-password-otp',
    '/auth/reset-password',
    '/auth/resend-otp',
    '/auth/refresh-token',
] as const;

function isPublicAuthPath(url?: string): boolean {
    if (!url) return false;
    return PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
}

// =============================================================================
// 1. REQUEST INTERCEPTOR: Tự động đính kèm Bearer token vào Header
// =============================================================================
api.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
        // Skip auth for guest requests or public auth endpoints
        if (config.skipAuth || isPublicAuthPath(config.url)) {
            return config;
        }
        const accessToken = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
        if (accessToken && config.headers) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// =============================================================================
// 2. RESPONSE INTERCEPTOR: Tự động Refresh Token khi gặp lỗi 401 Unauthorized
// =============================================================================
let isRefreshing = false;
let failedQueue: {
    resolve: (value?: unknown) => void;
    reject: (reason?: unknown) => void;
}[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
    failedQueue.forEach((promise) => {
        if (error) {
            promise.reject(error);
        } else {
            promise.resolve(token);
        }
    });
    failedQueue = [];
};

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        // Log chi tiết lỗi mạng khi gặp sự cố để dễ theo dõi trong quá trình kiểm thử
        if (error.response) {
            console.warn(
                `[API Error] ${originalRequest?.method?.toUpperCase()} ${originalRequest?.url} -> Status ${error.response.status}`
            );
        } else if (error.request) {
            console.warn(
                `[API Network Error] Unable to reach the API server: ${error.message}`
            );
        }

        // Safe 1-time retry for idempotent GET requests on transient network/5xx errors
        const method = originalRequest?.method?.toUpperCase();
        const status = error.response?.status;
        const isTransient =
            !error.response || status === 502 || status === 503 || status === 504;
        if (
            method === 'GET' &&
            isTransient &&
            !originalRequest?._transientRetried
        ) {
            originalRequest._transientRetried = true;
            return api(originalRequest);
        }

        // Chỉ kích hoạt khi bị 401 và không phải là request refresh hay login
        // Skip refresh for guest requests (skipAuth flag or no refresh token)
        if (
            error.response?.status === 401 &&
            !originalRequest._retry &&
            !isPublicAuthPath(originalRequest.url) &&
            !originalRequest.skipAuth
        ) {
            const refreshToken = await getItem(STORAGE_KEYS.REFRESH_TOKEN);
            if (!refreshToken) {
                // No refresh token = guest mode, don't try to refresh
                return Promise.reject(error);
            }

            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then((token) => {
                        originalRequest.headers.Authorization = `Bearer ${token}`;
                        return api(originalRequest);
                    })
                    .catch((err) => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Gọi API refresh bằng axios gốc (độc lập, không đi qua interceptor này nữa)
                const response = await axios.post<SingleResponse<AuthResponse>>(
                    `${BASE_URL}/auth/refresh-token`,
                    { refreshToken }
                );

                const newAuthData = response.data.data;
                await setItem(STORAGE_KEYS.ACCESS_TOKEN, newAuthData.accessToken);
                await setItem(STORAGE_KEYS.REFRESH_TOKEN, newAuthData.refreshToken);

                processQueue(null, newAuthData.accessToken);

                originalRequest.headers.Authorization = `Bearer ${newAuthData.accessToken}`;
                return api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError, null);
                // Refresh thất bại: Xoá token đã lưu
                await removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                await removeItem(STORAGE_KEYS.REFRESH_TOKEN);
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);
