import { api } from '@/lib/api';
import type {
    GoogleLoginRequest,
    LinkGoogleAccountResponse,
    SingleResponse,
    UpdateProfileRequest,
    UpdateSettingsRequest,
    UserProfileResponse,
    UserSettingsDto,
} from '@/types';

let inFlightProfileRequest: Promise<SingleResponse<UserProfileResponse>> | null = null;

export const userService = {
    // 1. Lấy thông tin cá nhân và cài đặt người dùng (deduplicate concurrent calls)
    getProfile: async () => {
        if (!inFlightProfileRequest) {
            inFlightProfileRequest = api
                .get<SingleResponse<UserProfileResponse>>('/users/me')
                .then((response) => response.data)
                .finally(() => {
                    inFlightProfileRequest = null;
                });
        }
        return inFlightProfileRequest;
    },

    // 2. Cập nhật thông tin profile (họ tên, số điện thoại)
    updateProfile: async (payload: UpdateProfileRequest) => {
        const sanitizedPayload: UpdateProfileRequest = {
            fullName: payload.fullName.trim(),
            ...(payload.phoneNumber?.trim()
                ? { phoneNumber: payload.phoneNumber.trim() }
                : { phoneNumber: null }),
        };
        const response = await api.put<SingleResponse<UserProfileResponse>>(
            '/users/me',
            sanitizedPayload
        );
        return response.data;
    },

    // 3. Liên kết tài khoản Google bằng idToken
    linkGoogle: async (payload: GoogleLoginRequest) => {
        const response = await api.post<SingleResponse<LinkGoogleAccountResponse>>(
            '/users/me/link-google',
            payload
        );
        return response.data;
    },

    // 4. Cập nhật cài đặt người dùng (biometric, reminder, currency — ngôn ngữ lưu local)
    updateSettings: async (payload: UpdateSettingsRequest) => {
        const { language: _ignoredLang, ...serverPayload } = payload;
        const response = await api.patch<SingleResponse<UserSettingsDto>>(
            '/users/me/settings',
            serverPayload
        );
        return response.data;
    },
};
