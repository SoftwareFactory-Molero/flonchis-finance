/* API client. */

const API_BASE = "/api";

async function fetchAPI(path: string, options?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API error ${res.status}: ${text}`);
  }
  return res.json();
}

export const movements = {
  list: (params: Record<string, string>) =>
    fetchAPI(`/movements?${new URLSearchParams(params).toString()}`),
  updateCategory: (id: number, category: string) =>
    fetchAPI(`/movements/${id}/category?category=${encodeURIComponent(category)}`, {
      method: "PUT",
    }),
};

export const dashboard = {
  summary: (params: Record<string, string>) =>
    fetchAPI(`/dashboard/summary?${new URLSearchParams(params).toString()}`),
  byCategory: (params: Record<string, string>) =>
    fetchAPI(`/dashboard/by-category?${new URLSearchParams(params).toString()}`),
};

export const categories = {
  list: () => fetchAPI("/categories"),
  palette: () => fetchAPI("/categories/palette"),
  rules: () => fetchAPI("/categories/rules"),
  createCategory: (name: string, color: string = "#6366f1") =>
    fetchAPI("/categories", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `name=${encodeURIComponent(name)}&color=${encodeURIComponent(color)}`,
    }),
  deleteCategory: (id: number) =>
    fetchAPI(`/categories/categories/${id}`, { method: "DELETE" }),
  createRule: (keyword: string, category: string) =>
    fetchAPI("/categories/rules", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `keyword=${encodeURIComponent(keyword)}&category=${encodeURIComponent(category)}`,
    }),
  deleteRule: (id: number) =>
    fetchAPI(`/categories/rules/${id}`, { method: "DELETE" }),
  uncategorized: (limit = 100) =>
    fetchAPI(`/categories/uncategorized?limit=${limit}`),
  categorize: (id: number, category: string, autoKeyword?: string) =>
    fetchAPI(`/categories/movements/${id}/categorize`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `category=${encodeURIComponent(category)}${autoKeyword ? `&auto_keyword=${encodeURIComponent(autoKeyword)}` : ''}`,
    }),
  reclassifyAll: (daysBack: number = 90) =>
    fetchAPI(`/categories/reclassify?days_back=${daysBack}`, { method: "POST" }),
  recategorize: (id: number, category: string, autoKeyword?: string) =>
    fetchAPI(`/categories/movements/${id}/categorize`, {
      method: "PUT",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `category=${encodeURIComponent(category)}${autoKeyword ? `&auto_keyword=${encodeURIComponent(autoKeyword)}` : ''}`,
    }),
};
