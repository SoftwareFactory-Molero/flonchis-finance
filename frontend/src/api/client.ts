/* API client. */

const API_BASE = "/api";

async function fetchAPI(path: string, options?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

export const movements = {
  list: (params: Record<string, string>) => fetchAPI(`/movements?${new URLSearchParams(params).toString()}`),
  updateCategory: (id: number, category: string) => fetchAPI(`/movements/${id}/category?category=${encodeURIComponent(category)}`, { method: "PUT" }),
};

export const dashboard = {
  summary: (params: Record<string, string>) => fetchAPI(`/dashboard/summary?${new URLSearchParams(params).toString()}`),
  byCategory: (params: Record<string, string>) => fetchAPI(`/dashboard/by-category?${new URLSearchParams(params).toString()}`),
};

export const categories = {
  list: () => fetchAPI("/categories"),
};
