import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  CategoryResponse,
  CategoryTypeApi,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/category';

export const categoryService = {
  list: async (type?: CategoryTypeApi) => {
    const response = await api.get<SingleResponse<CategoryResponse[]>>('/categories', {
      params: type ? { type } : undefined,
    });
    return response.data;
  },

  create: async (payload: CreateCategoryRequest) => {
    const response = await api.post<SingleResponse<CategoryResponse>>('/categories', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateCategoryRequest) => {
    const response = await api.put<SingleResponse<CategoryResponse>>(`/categories/${id}`, payload);
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete<SuccessResponse>(`/categories/${id}`);
    return response.data;
  },
};
