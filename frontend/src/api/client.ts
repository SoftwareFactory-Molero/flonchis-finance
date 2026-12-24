/* API client. Las sesiones viajan en cookie httpOnly (flonchis_session). */

const API_BASE = "/api";

async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...options,
  });
  if (!res.ok) {
    let detail = `API error ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
      else if (data?.detail) detail = JSON.stringify(data.detail);
    } catch {
      /* la respuesta no era JSON */
    }
    throw new Error(detail);
  }
  return res;
}

async function fetchAPI<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await request(path, options);
  if (res.status === 204) return undefined as T;
  return res.json();
}

async function fetchPage<T>(path: string, options: RequestInit = {}): Promise<{ items: T; total: number }> {
  const res = await request(path, options);
  const items = (await res.json()) as T;
  const totalHeader = res.headers.get("X-Total-Count");
  const total = totalHeader ? Number(totalHeader) : Array.isArray(items) ? items.length : 0;
  return { items, total };
}

const jsonHeaders = { "Content-Type": "application/json" };

export const auth = {
  login: (email: string, password: string) =>
    fetchAPI<{ user: User }>("/auth/login", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ email, password }),
    }),
  logout: () => fetchAPI<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  me: () => fetchAPI<{ user: User }>("/auth/me"),
};

export const admin = {
  users: () => fetchAPI<User[]>("/admin/users"),
  createUser: (data: UserCreateInput) =>
    fetchAPI<User>("/admin/users", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify(data),
    }),
  updateUser: (id: number, data: UserUpdateInput) =>
    fetchAPI<User>(`/admin/users/${id}`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify(data),
    }),
  deleteUser: (id: number) =>
    fetchAPI<{ ok: boolean; orphaned_accounts?: { id: number; name: string }[] }>(
      `/admin/users/${id}`,
      { method: "DELETE" },
    ),
  accounts: () => fetchAPI<AccountWithCounts[]>("/admin/accounts"),
  createAccount: (name: string) =>
    fetchAPI<AccountWithCounts>("/admin/accounts", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ name }),
    }),
  updateAccount: (id: number, name: string) =>
    fetchAPI<AccountWithCounts>(`/admin/accounts/${id}`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify({ name }),
    }),
  deleteAccount: (id: number) => fetchAPI<{ ok: boolean }>(`/admin/accounts/${id}`, { method: "DELETE" }),
};

export const movements = {
  list: (params: Record<string, string>) =>
    fetchAPI<Movement[]>(`/movements?${new URLSearchParams(params).toString()}`),
  listPage: (params: Record<string, string>) =>
    fetchPage<Movement[]>(`/movements?${new URLSearchParams(params).toString()}`),
  create: (data: MovementInput) =>
    fetchAPI<Movement>("/movements", { method: "POST", headers: jsonHeaders, body: JSON.stringify(data) }),
  update: (id: number, data: MovementUpdate) =>
    fetchAPI<Movement>(`/movements/${id}`, { method: "PUT", headers: jsonHeaders, body: JSON.stringify(data) }),
  remove: (id: number) => fetchAPI<{ ok: boolean }>(`/movements/${id}`, { method: "DELETE" }),
  updateCategory: (id: number, category: string) =>
    fetchAPI<Movement>(`/movements/${id}/category?category=${encodeURIComponent(category)}`, {
      method: "PUT",
    }),
};

export const dashboard = {
  summary: (params: Record<string, string>) =>
    fetchAPI<DashboardSummary>(`/dashboard/summary?${new URLSearchParams(params).toString()}`),
  byCategory: (params: Record<string, string>) =>
    fetchAPI<CategoryStat[]>(`/dashboard/by-category?${new URLSearchParams(params).toString()}`),
  months: (accountId: number | '') =>
    fetchAPI<{ months: string[] }>(
      `/dashboard/months${accountId !== '' ? `?account_id=${accountId}` : ''}`,
    ),
};

export const categories = {
  list: () => fetchAPI<Category[]>("/categories"),
  palette: () => fetchAPI<Record<string, string>>("/categories/palette"),
  rules: () => fetchAPI<CategoryRule[]>("/categories/rules"),
  createCategory: (name: string, color: string = "#6366f1") =>
    fetchAPI<Category>("/categories", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `name=${encodeURIComponent(name)}&color=${encodeURIComponent(color)}`,
    }),
  deleteCategory: (id: number) => fetchAPI<{ ok: boolean }>(`/categories/categories/${id}`, { method: "DELETE" }),
  createRule: (keyword: string, category: string) =>
    fetchAPI<CategoryRule>("/categories/rules", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `keyword=${encodeURIComponent(keyword)}&category=${encodeURIComponent(category)}`,
    }),
  deleteRule: (id: number) => fetchAPI<{ ok: boolean }>(`/categories/rules/${id}`, { method: "DELETE" }),
  uncategorized: (limit = 100) =>
    fetchAPI<Movement[]>(`/categories/uncategorized?limit=${limit}`),
  categorize: (id: number, category: string, autoKeyword?: string) =>
    fetchAPI<{ ok: boolean; rule_created?: boolean }>(
      `/categories/movements/${id}/categorize`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `category=${encodeURIComponent(category)}${autoKeyword ? `&auto_keyword=${encodeURIComponent(autoKeyword)}` : ""}`,
      },
    ),
  reclassifyAll: (daysBack: number = 90) =>
    fetchAPI<{ reclassified: number; days_back: number }>(`/categories/reclassify?days_back=${daysBack}`, {
      method: "POST",
    }),
  recategorize: (id: number, category: string, autoKeyword?: string) =>
    fetchAPI<Movement>(`/categories/movements/${id}/categorize`, {
      method: "PUT",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `category=${encodeURIComponent(category)}${autoKeyword ? `&auto_keyword=${encodeURIComponent(autoKeyword)}` : ""}`,
    }),
};

/* Tipos locales del cliente (duplicados conscientes de src/types). */
export interface Account {
  id: number;
  name: string;
  user_count?: number;
  movement_count?: number;
}

export interface AccountWithCounts extends Account {
  user_count: number;
  movement_count: number;
}

export interface User {
  id: number;
  email: string;
  display_name: string;
  is_admin: boolean;
  is_active: boolean;
  accounts: Account[];
}

export interface UserCreateInput {
  email: string;
  password: string;
  display_name: string;
  account_ids: number[];
  is_admin?: boolean;
}

export interface UserUpdateInput {
  email?: string;
  password?: string;
  display_name?: string;
  account_ids?: number[];
  is_admin?: boolean;
  is_active?: boolean;
}

export interface Movement {
  id: number;
  account_id: number;
  date: string;
  value_date: string | null;
  description: string;
  extra: string | null;
  amount: number;
  balance: number | null;
  category: string | null;
  hash: string;
}

export interface MovementInput {
  account_id: number;
  date: string;
  description: string;
  amount: number;
  category: string | null;
  value_date?: string | null;
  extra?: string | null;
  balance?: number | null;
}

export interface MovementUpdate {
  account_id?: number;
  date?: string;
  description?: string;
  amount?: number;
  category?: string | null;
  value_date?: string | null;
  extra?: string | null;
  balance?: number | null;
}

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface CategoryRule {
  id: number;
  keyword: string;
  category: string;
}

export interface DashboardSummary {
  income: number;
  expenses: number;
  savings: number;
}

export interface CategoryStat {
  category: string;
  count: number;
  total: number;
}