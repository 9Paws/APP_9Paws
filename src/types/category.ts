export type CategoryTypeApi = 'EXPENSE' | 'INCOME';

export interface CategoryResponse {
  id: string;
  name: string;
  type: CategoryTypeApi;
  groupName?: string;
  iconUrl?: string;
  colorCode?: string;
  isPopular?: boolean;
  isSystem?: boolean;
  createdAt?: string;
}

export interface CreateCategoryRequest {
  name: string;
  type: CategoryTypeApi;
  groupName?: string;
  iconUrl: string;
  colorCode?: string;
}

export interface UpdateCategoryRequest {
  name: string;
  groupName?: string;
  iconUrl: string;
  colorCode?: string;
}
