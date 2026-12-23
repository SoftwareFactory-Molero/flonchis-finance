import type { ComponentType } from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, DollarSign, TrendingDown, TrendingUp } from 'lucide-react';
import type { DashboardSummary } from '../../types';
import { formatMoney, formatPercent, formatSignedMoney } from '../../lib/format';
import { Skeleton } from '../ui/Skeleton';

interface SummaryCardProps {
  title: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
  color: string;
  trend?: string | null;
  trendTone?: 'positive' | 'negative' | 'neutral';
}

function SummaryCard({ title, value, icon: Icon, color, trend, trendTone = 'neutral' }: SummaryCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            {value}
          </p>
        </div>
        <div className={`rounded-xl p-3 ${color}`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>

      {trend ? (
        <div
          className={`mt-3 flex items-center gap-1 text-xs ${
            trendTone === 'positive'
              ? 'text-emerald-600 dark:text-emerald-400'
              : trendTone === 'negative'
                ? 'text-red-600 dark:text-red-400'
                : 'text-gray-500 dark:text-gray-400'
          }`}
        >
          {trend.startsWith('-') ? <ArrowDownRight className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
          <span className="font-medium">{trend}</span>
          <span className="text-gray-400 dark:text-gray-500">vs. periodo anterior</span>
        </div>
      ) : null}
    </motion.div>
  );
}

interface SummaryCardsProps {
  summary: DashboardSummary | undefined;
  previousSummary: DashboardSummary | undefined;
  isLoading: boolean;
}

export function SummaryCards({ summary, previousSummary, isLoading }: SummaryCardsProps) {
  if (isLoading && !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-40 rounded-2xl" />
        ))}
      </div>
    );
  }

  const income = summary?.income ?? 0;
  const expenses = summary?.expenses ?? 0;
  const savings = summary?.savings ?? 0;
  const incomeTrend = previousSummary ? formatPercent(income, previousSummary.income) : null;
  const expenseTrend = previousSummary ? formatPercent(expenses, previousSummary.expenses) : null;
  const savingsTrend = previousSummary ? formatPercent(savings, previousSummary.savings) : null;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <SummaryCard
        title="Ingresos"
        value={formatMoney(income)}
        icon={TrendingUp}
        color="bg-emerald-500"
        trend={incomeTrend}
        trendTone={income && previousSummary && income >= previousSummary.income ? 'positive' : 'negative'}
      />
      <SummaryCard
        title="Gastos"
        value={formatMoney(expenses)}
        icon={TrendingDown}
        color="bg-red-500"
        trend={expenseTrend}
        trendTone={expenses && previousSummary && expenses >= previousSummary.expenses ? 'negative' : 'positive'}
      />
      <SummaryCard
        title="Ahorro Neto"
        value={formatSignedMoney(savings)}
        icon={DollarSign}
        color={savings >= 0 ? 'bg-blue-500' : 'bg-orange-500'}
        trend={savingsTrend}
        trendTone={savings >= 0 ? 'positive' : 'negative'}
      />
    </div>
  );
}