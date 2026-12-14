import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  NotificationPageResponse,
  NotificationResponse,
  UnreadCountResponse,
} from '@/types/notification';

export const notificationApiService = {
  list: async (params?: { page?: number; size?: number }) => {
    const response = await api.get<SingleResponse<NotificationPageResponse>>('/notifications', {
      params,
    });
    return response.data;
  },

  getUnreadCount: async () => {
    const response = await api.get<SingleResponse<UnreadCountResponse>>(
      '/notifications/unread-count',
    );
    return response.data;
  },

  markAsRead: async (id: string) => {
    const response = await api.patch<SingleResponse<NotificationResponse>>(
      `/notifications/${id}/read`,
    );
    return response.data;
  },

  markAllAsRead: async () => {
    const response = await api.patch<SuccessResponse>('/notifications/read-all');
    return response.data;
  },

  confirmRecurring: async (id: string) => {
    const response = await api.post<SingleResponse<NotificationResponse>>(
      `/notifications/${id}/confirm`,
    );
    return response.data;
  },

  skipRecurring: async (id: string) => {
    const response = await api.post<SingleResponse<NotificationResponse>>(
      `/notifications/${id}/skip`,
    );
    return response.data;
  },
};
