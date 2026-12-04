import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp, TrendingDown, DollarSign, Calendar, Search, FileText,
  BarChart3, PieChart as PieChartIcon, Loader2,
  Wallet, LayoutDashboard, ArrowUpRight, ArrowDownRight,
  Filter, RefreshCw, Tags, ChevronDown
} from 'lucide-react';
import { dashboard, movements, categories } from './api/client';
import { DashboardSummary, CategoryStat, Movement } from './types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
  ResponsiveContainer
} from 'recharts';
import { Button } from './components/ui/button';
import UploadCSV from './components/UploadCSV';
import CategoriesPage from './components/CategoriesPage';

type DateRange = 'all' | '7d' | '30d' | '90d' | 'custom';

function SummaryCard({ title, value, icon: Icon, trend, color }: {
  title: string; value: string; icon: any; trend?: string; color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {trend && (
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
            {trend}
          </span>
        )}
      </div>
      <p className="text-sm text-gray-500 mb-1">{title}</p>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      <div className={`absolute -bottom-4 -right-4 w-24 h-24 rounded-full opacity-5 ${color}`} />
    </motion.div>
  );
}

function formatDate(d: Date) {
  return d.toISOString().split('T')[0];
}

function getDateRange(range: DateRange): { start?: string; end?: string } {
  const now = new Date();
  const end = formatDate(now);
  let start = '2000-01-01'; // all time default
  if (range === '7d') {
    const d = new Date(now); d.setDate(d.getDate() - 7);
    start = formatDate(d);
  } else if (range === '30d') {
    const d = new Date(now); d.setDate(d.getDate() - 30);
    start = formatDate(d);
  } else if (range === '90d') {
    const d = new Date(now); d.setDate(d.getDate() - 90);
    start = formatDate(d);
  }
  return { start: start !== '2000-01-01' ? start : undefined, end };
}

function App() {
  // Routing
  const [currentPage, setCurrentPage] = useState<'dashboard' | 'categories'>('dashboard');
  useEffect(() => {
    if (window.location.hash === '#categories') setCurrentPage('categories');
  }, []);
  const switchPage = (p: 'dashboard' | 'categories') => {
    setCurrentPage(p);
    window.location.hash = p === 'dashboard' ? '' : 'categories';
  };

  // Dashboard state
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [byCategory, setByCategory] = useState<CategoryStat[]>([]);
  const [movementsList, setMovementsList] = useState<Movement[]>([]);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [categoriesList, setCategoriesList] = useState<{ id: number; name: string; color: string }[]>([]);
  const [page, setPage] = useState(1);
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const [palette, setPalette] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Load palette + categories
  useEffect(() => {
    Promise.all([
      categories.palette().then(p => setPalette(p)).catch(() => {}),
      categories.list().then(c => setCategoriesList(c)).catch(() => {}),
    ]);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: '50' };
      if (search) params.search = search;
      if (filterCategory) params.category = filterCategory;

      if (dateRange === 'custom') {
        if (customStart) params.start_date = customStart;
        if (customEnd) params.end_date = customEnd;
      } else {
        const { start, end } = getDateRange(dateRange);
        if (start) params.start_date = start;
        if (end) params.end_date = end;
      }

      const [summaryData, categoryData, movementsData] = await Promise.all([
        dashboard.summary(params),
        dashboard.byCategory(params),
        movements.list(params),
      ]);
      setSummary(summaryData);
      setByCategory(categoryData);
      setMovementsList(movementsData);
      setLastUpdate(new Date());
    } catch (e) {
      console.error('Error fetching data:', e);
    } finally {
      setLoading(false);
    }
  }, [page, search, filterCategory, dateRange, customStart, customEnd]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredCategories = [...new Set(byCategory.map(c => c.category))].filter(Boolean);

  // Pie chart data: valores absolutos, sin categorías vacías
  const pieData = byCategory.filter(c => Math.abs(c.total) > 0).map(c => ({
    ...c,
    total: Math.abs(c.total),
  }));

  // Inline recategorize
  const handleRecategorize = async (id: number, category: string) => {
    try {
      await categories.recategorize(id, category);
      await fetchData();
    } catch (e: any) {
      console.error('Recategorize error:', e);
    }
  };

  const presetOptions: { value: DateRange; label: string }[] = [
    { value: 'all', label: 'Todo' },
    { value: '7d', label: '7 días' },
    { value: '30d', label: '30 días' },
    { value: '90d', label: '90 días' },
    { value: 'custom', label: 'Personalizado...' },
  ];

  if (loading && !summary) return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mx-auto mb-4" />
        <p className="text-gray-600">Cargando FlonchisFinance...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-2 rounded-xl shadow-lg">
                <Wallet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                  FlonchisFinance
                </h1>
                <p className="text-xs text-gray-500">Gestor de gastos personal</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <nav className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                <button onClick={() => switchPage('dashboard')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${currentPage === 'dashboard' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </button>
                <button onClick={() => switchPage('categories')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${currentPage === 'categories' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                  <Tags className="w-4 h-4" />
                  <span className="hidden sm:inline">Categorías</span>
                </button>
              </nav>
              <span className="text-xs text-gray-500">
                Actualizado: {lastUpdate.toLocaleTimeString('es-ES')}
              </span>
              <Button variant="outline" size="icon" onClick={fetchData} disabled={loading}>
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {currentPage === 'categories' ? (
          <CategoriesPage />
        ) : (
          <>
        {/* Summary Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <SummaryCard title="Ingresos" value={`€${summary?.income?.toFixed(2) || '0.00'}`} icon={TrendingUp} color="bg-emerald-500" />
          <SummaryCard title="Gastos" value={`€${summary?.expenses?.toFixed(2) || '0.00'}`} icon={TrendingDown} color="bg-red-500" />
          <SummaryCard title="Ahorro Neto" value={`€${summary?.savings?.toFixed(2) || '0.00'}`} icon={DollarSign}
            color={((summary?.savings || 0) >= 0 ? 'bg-blue-500' : 'bg-orange-500') as string} />
        </motion.div>

        {/* Upload */}
        <UploadCSV onUploadComplete={fetchData} />

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center bg-white rounded-xl p-4 shadow-sm border border-gray-200">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="Buscar movimiento..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm"
              value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
              <option value="">Todas las categorías</option>
              {filteredCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          <div className="relative">
            <button onClick={() => setShowDateDropdown(!showDateDropdown)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
              <Calendar className="w-4 h-4 text-gray-400" />
              {presetOptions.find(o => o.value === dateRange)?.label || dateRange}
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>
            {showDateDropdown && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowDateDropdown(false)} />
                <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-gray-200 z-20 py-2 w-48 min-w-[200px]">
                  {presetOptions.map(opt => (
                    <button key={opt.value} onClick={() => { setDateRange(opt.value); setShowDateDropdown(false); }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 ${dateRange === opt.value ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-gray-700'}`}>
                      {opt.label}
                    </button>
                  ))}
                  {dateRange === 'custom' && (
                    <div className="px-4 py-2 border-t border-gray-100">
                      <div className="text-xs text-gray-500 mb-1">Desde</div>
                      <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded mb-1" />
                      <div className="text-xs text-gray-500 mb-1">Hasta</div>
                      <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded" />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw className="w-3 h-3 mr-1" /> Actualizar
          </Button>
        </div>

        {/* Charts */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          <motion.div whileHover={{ y: -2 }}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Gastos por Categoría</h2>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => `€${Math.abs(value).toFixed(2)}`}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }} />
                <Bar dataKey="total" name="Total" radius={[4, 4, 0, 0]}>
                  {byCategory.map((entry, i) => (
                    <Cell key={i} fill={palette[entry.category] || '#6366f1'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </motion.div>

          <motion.div whileHover={{ y: -2 }}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center gap-2 mb-4">
              <PieChartIcon className="w-5 h-5 text-purple-600" />
              <h2 className="text-lg font-semibold text-gray-900">Distribución</h2>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} dataKey="total" nameKey="category"
                  cx="50%" cy="50%" outerRadius={90} innerRadius={45}
                  label={false} isAnimationActive={false}>
                  {pieData.map((entry, i) => (
                    <Cell key={`cell-${i}`} fill={palette[entry.category] || COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap justify-center gap-2 mt-1">
              {pieData.map((entry, i) => (
                <div key={i} className="flex items-center gap-1.5 text-xs text-gray-600">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: palette[entry.category] || COLORS[i % COLORS.length] }} />
                  <span>{entry.category}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>

        {/* Movements Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <LayoutDashboard className="w-5 h-5 text-gray-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Movimientos ({movementsList.length})
              </h2>
            </div>
            <span className="text-sm text-gray-500">Página {page}</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Fecha</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Descripción</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Categoría</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700 w-[160px]">Cambiar</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">Importe</th>
                </tr>
              </thead>
              <tbody>
                {movementsList.map((m, idx) => {
                  const catColor = palette[m.category || ''] || '#e0e7ff';
                  const textColor = m.category ? (palette[m.category || ''] || '#4338ca') : '#9ca3af';
                  return (
                    <motion.tr key={m.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.02 }}
                      className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3 h-3 text-gray-400" />
                          <span className="text-gray-700">{m.date}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-900 font-medium">{m.description}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
                          style={{
                            backgroundColor: catColor + '20',
                            color: textColor,
                          }}>
                          {m.category && (
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: textColor }} />
                          )}
                          {m.category || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={m.category || ''}
                          onChange={e => handleRecategorize(m.id, e.target.value)}
                          className="px-2 py-1 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 bg-white"
                        >
                          <option value="">Sin categoría</option>
                          {categoriesList.map(cat => (
                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold ${m.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        <div className="flex items-center justify-end gap-1">
                          {m.amount >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          +€{Math.abs(m.amount).toFixed(2)}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
                {movementsList.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-gray-500">
                      <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="text-lg font-medium">No hay movimientos</p>
                      <p className="text-sm">Sube un CSV bancario para empezar</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-center items-center gap-3 mt-4">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Anterior</Button>
            <span className="text-sm text-gray-600 px-4">Página {page}</span>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)}>Siguiente →</Button>
          </div>
        </motion.div>
          </>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-center text-sm text-gray-500">
        <p>FlonchisFinance · Gestor personal de gastos · 100% local</p>
      </footer>
    </div>
  );
}

const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6'];

export default App;
