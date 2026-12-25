import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, removeItem, setItem } from '@/lib/secure-storage';
import { googleAuthService } from '@/services/google-auth.service';
import { useSyncStore } from '@/stores/sync.store';
import type { AuthResponse, UserResponse } from '@/types';
import { create } from 'zustand';

interface AuthState {
    user: UserResponse | null;
    isAuthenticated: boolean;
    isGuestMode: boolean;
    isLoading: boolean;

    setAuth: (authData: AuthResponse) => Promise<void>;
    updateUser: (fields: Partial<UserResponse>) => void;
    logout: () => Promise<void>;
    initializeAuth: () => Promise<void>;
    setGuestMode: (mode: boolean) => void;
}

const clearAuthState = {
    user: null,
    isAuthenticated: false,
    isGuestMode: false,
    isLoading: false,
};

function parseJwtPayload(token: string): Record<string, any> | null {
    try {
        const parts = token.split('.');
        if (parts.length < 2) return null;
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonString = decodeURIComponent(
            atob(base64)
                .split('')
                .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                .join('')
        );
        return JSON.parse(jsonString);
    } catch {
        return null;
    }
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    isAuthenticated: false,
    isGuestMode: true,
    isLoading: true,

    setAuth: async ({ accessToken, refreshToken, user }) => {
        const savedAvatar = await getItem(STORAGE_KEYS.AVATAR);
        const enrichedUser: UserResponse = {
            ...user,
            avatarUrl: user.avatarUrl || savedAvatar || null,
            createdAt: user.createdAt || new Date().toISOString(),
        };
        await Promise.all([
            setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken),
            setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken),
            setItem(STORAGE_KEYS.USER, JSON.stringify(enrichedUser)),
            removeItem(STORAGE_KEYS.GUEST_MODE),
        ]);

        set({ user: enrichedUser, isAuthenticated: true, isGuestMode: false, isLoading: false });
        void useSyncStore.getState().startBackgroundPull();
    },

    updateUser: (fields) => {
        const user = get().user;
        if (user) {
            const updated = { ...user, ...fields };
            if (fields.avatarUrl) {
                setItem(STORAGE_KEYS.AVATAR, fields.avatarUrl).catch(() => {});
            }
            setItem(STORAGE_KEYS.USER, JSON.stringify(updated)).catch(() => {});
            set({ user: updated });
        }
    },

    logout: async () => {
        // Xoá phiên Google để lần đăng nhập sau hiển thị màn hình chọn tài khoản
        // thay vì tự động chọn lại tài khoản vừa đăng xuất.
        await googleAuthService.signOut();

        await Promise.all([
            removeItem(STORAGE_KEYS.ACCESS_TOKEN),
            removeItem(STORAGE_KEYS.REFRESH_TOKEN),
            removeItem(STORAGE_KEYS.USER),
            setItem(STORAGE_KEYS.GUEST_MODE, 'false'),
        ]);

        set(clearAuthState);
    },

    initializeAuth: async () => {
        try {
            const [accessToken, userJson, savedAvatar, savedGuestMode] = await Promise.all([
                getItem(STORAGE_KEYS.ACCESS_TOKEN),
                getItem(STORAGE_KEYS.USER),
                getItem(STORAGE_KEYS.AVATAR),
                getItem(STORAGE_KEYS.GUEST_MODE),
            ]);

            let user: UserResponse | null = null;
            if (userJson) {
                try {
                    user = JSON.parse(userJson) as UserResponse;
                    if (user && savedAvatar && !user.avatarUrl) {
                        user.avatarUrl = savedAvatar;
                    }
                    if (user && !user.createdAt) {
                        user.createdAt = new Date().toISOString();
                        setItem(STORAGE_KEYS.USER, JSON.stringify(user)).catch(() => {});
                    }
                } catch {
                    // Ignore parse error
                }
            } else if (accessToken) {
                const payload = parseJwtPayload(accessToken);
                if (payload) {
                    user = {
                        id: (payload.userId as string) || (payload.sub as string) || 'user',
                        fullName: (payload.fullName as string) || (payload.name as string) || (payload.sub as string) || '',
                        email: (payload.email as string) || (payload.sub as string) || '',
                        avatarUrl: savedAvatar || null,
                        emailVerified: true,
                        createdAt: (payload.createdAt as string) || (payload.iat ? new Date(payload.iat * 1000).toISOString() : new Date().toISOString()),
                    };
                    setItem(STORAGE_KEYS.USER, JSON.stringify(user)).catch(() => {});
                }
            }

            const hasToken = Boolean(accessToken);

            set({
                user,
                isAuthenticated: hasToken,
                isGuestMode: !hasToken && savedGuestMode !== 'false',
                isLoading: false,
            });
        } catch {
            set(clearAuthState);
        }
    },

    setGuestMode: (mode: boolean) => {
        setItem(STORAGE_KEYS.GUEST_MODE, mode ? 'true' : 'false').catch(() => {});
        set({ isGuestMode: mode });
    },
}));
