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

export interface Account {
  id: number;
  name: string;
}

export interface User {
  id: number;
  email: string;
  display_name: string;
  is_admin: boolean;
  is_active: boolean;
  accounts: Account[];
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
