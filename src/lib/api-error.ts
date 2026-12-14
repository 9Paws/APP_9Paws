import { isAxiosError } from 'axios';

export interface ApiErrorInfo {
  status?: number;
  method?: string;
  url?: string;
  message: string;
  details?: string;
  raw?: string;
}

function formatErrorValue(item: unknown): string {
  if (item == null) return '';
  if (typeof item === 'string') return item;
  if (typeof item === 'object') {
    const obj = item as Record<string, unknown>;
    const msg = obj.message ?? obj.defaultMessage ?? obj.error ?? obj.detail;
    if (obj.field && msg) {
      return `${String(obj.field)}: ${String(msg)}`;
    }
    if (msg !== undefined) {
      return String(msg);
    }
    return JSON.stringify(obj);
  }
  return String(item);
}

export function extractApiError(err: unknown): ApiErrorInfo {
  if (isAxiosError(err)) {
    const status = err.response?.status;
    const method = err.config?.method?.toUpperCase();
    const url = err.config?.url;
    const body = err.response?.data as Record<string, unknown> | string | undefined;

    if (!err.response) {
      return {
        method,
        url,
        message: `Không kết nối được máy chủ (${err.message})`,
      };
    }

    let message = err.message;
    const detailParts: string[] = [];

    if (typeof body === 'string') {
      if (body.trim()) message = body.trim();
    } else if (body && typeof body === 'object') {
      const firstMsg = body.message ?? body.error ?? body.title;
      if (typeof firstMsg === 'string' && firstMsg.trim()) {
        message = firstMsg.trim();
      }

      if (Array.isArray(body.errors)) {
        for (const item of body.errors) {
          const line = formatErrorValue(item);
          if (line) detailParts.push(line);
        }
      } else if (body.errors && typeof body.errors === 'object') {
        for (const [k, v] of Object.entries(body.errors as Record<string, unknown>)) {
          detailParts.push(`${k}: ${formatErrorValue(v)}`);
        }
      }

      if (body.details !== undefined) {
        const d = formatErrorValue(body.details);
        if (d) detailParts.push(d);
      }
      if (body.detail !== undefined) {
        const d = formatErrorValue(body.detail);
        if (d) detailParts.push(d);
      }
      if (body.data && typeof body.data === 'object' && !Array.isArray(body.data)) {
        for (const [k, v] of Object.entries(body.data as Record<string, unknown>)) {
          detailParts.push(`${k}: ${formatErrorValue(v)}`);
        }
      }
    }

    let raw: string | undefined;
    if (body !== undefined) {
      try {
        const str = typeof body === 'string' ? body : JSON.stringify(body, null, 2);
        raw = str.length > 1500 ? `${str.slice(0, 1500)}…` : str;
      } catch {
        raw = undefined;
      }
    }

    return {
      status,
      method,
      url,
      message,
      details: detailParts.length > 0 ? detailParts.join('\n') : undefined,
      raw,
    };
  }

  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: String(err) };
}

export function formatApiError(info: ApiErrorInfo): string {
  const parts: string[] = [];

  if (info.status !== undefined) {
    const reqPart = [info.method, info.url].filter(Boolean).join(' ');
    parts.push(reqPart ? `[HTTP ${info.status}] ${reqPart}` : `[HTTP ${info.status}]`);
  } else if (info.method || info.url) {
    parts.push([info.method, info.url].filter(Boolean).join(' '));
  }

  if (info.message) {
    parts.push(info.message);
  }
  if (info.details) {
    parts.push(info.details);
  }
  if (info.status === 401) {
    parts.push('Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng xuất và đăng nhập lại.');
  } else if (info.status === 403) {
    parts.push('Tài khoản không có quyền thực hiện thao tác này.');
  }
  if (info.raw) {
    parts.push(info.raw);
  }

  return parts.join('\n\n');
}
