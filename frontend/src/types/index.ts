export interface Movement {
  id: number;
  date: string;
  description: string;
  amount: number;
  category: string | null;
  hash: string;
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

export interface CategoryRule {
  id: number;
  keyword: string;
  category: string;
}
