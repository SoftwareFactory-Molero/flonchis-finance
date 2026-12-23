/** Página de gestión de categorías, reglas y movimientos sin clasificar. */

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Tags, Plus, Trash2, Filter, AlertCircle,
  CheckCircle, Search, Save, Sparkles
} from 'lucide-react';
import { categories } from '../api/client';
import { CategoryRule, Movement } from '../types';
import { errorMessage } from '../lib/errors';

type Tab = 'uncategorized' | 'rules' | 'categories';

function CategoriesPage() {
  const [activeTab, setActiveTab] = useState<Tab>('uncategorized');
  const [categoriesList, setCategoriesList] = useState<{ id: number; name: string; color: string }[]>([]);
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [uncategorized, setUncategorized] = useState<Movement[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#6366f1');
  const presetColors = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#ef4444', '#10b981'];
  const [newKeyword, setNewKeyword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [autoKeyword, setAutoKeyword] = useState('');
  const [autoKeywordsPerMove, setAutoKeywordsPerMove] = useState<Record<number, string>>({});
  const [searchUncat, setSearchUncat] = useState('');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [reclassifyDays, setReclassifyDays] = useState(90);

  const fetchData = useCallback(async () => {
    try {
      const [catsData, rulesData, uncatData] = await Promise.all([
        categories.list(),
        categories.rules(),
        categories.uncategorized(100),
      ]);
      setCategoriesList(catsData);
      setRules(rulesData);
      setUncategorized(uncatData);
    } catch (e) {
      console.error('Error loading:', e);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    try {
      await categories.createCategory(newCategory.trim(), newCategoryColor);
      setNewCategory('');
      setNewCategoryColor('#6366f1');
      await fetchData();
      showMsg('success', `Categoría "${newCategory.trim()}" creada`);
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error creando categoría'));
    }
  };

  const handleDeleteCategory = async (id: number, name: string) => {
    if (!confirm(`¿Eliminar categoría "${name}"?`)) return;
    try {
      await categories.deleteCategory(id);
      await fetchData();
      showMsg('success', 'Categoría eliminada');
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error eliminando categoría'));
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim() || !selectedCategory) return;
    try {
      await categories.createRule(newKeyword.trim(), selectedCategory);
      setNewKeyword('');
      await fetchData();
      showMsg('success', `Regla creada: "${newKeyword.trim()}" → ${selectedCategory}`);
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error creando regla'));
    }
  };

  const handleDeleteRule = async (id: number, keyword: string) => {
    if (!confirm(`¿Eliminar regla "${keyword}"?`)) return;
    try {
      await categories.deleteRule(id);
      await fetchData();
      showMsg('success', 'Regla eliminada');
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error eliminando regla'));
    }
  };

  const handleCategorize = async (id: number, category: string, moveKeyword?: string) => {
    try {
      const kw = moveKeyword || autoKeyword;
      const result = await categories.categorize(id, category, kw.trim() || undefined);
      await fetchData();
      let msgText = `Movimiento categorizado: ${category}`;
      if (result.rule_created) msgText += ' ✓ Regla creada';
      showMsg('success', msgText);
      setAutoKeywordsPerMove(prev => { const n = { ...prev }; delete n[id]; return n; });
      if (!moveKeyword) setAutoKeyword('');
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error categorizando'));
    }
  };

  const handleReclassify = async () => {
    try {
      const result = await categories.reclassifyAll(reclassifyDays);
      showMsg('success', `${result.reclassified} recategorizado(s) en los últimos ${result.days_back} días`);
      await fetchData();
    } catch (e) {
      showMsg('error', errorMessage(e, 'Error recategorizando'));
    }
  };

  const filteredUncat = searchUncat
    ? uncategorized.filter(m =>
        m.description.toLowerCase().includes(searchUncat.toLowerCase())
      )
    : uncategorized;

  // Extract suggested keyword from description
  const extractKeyword = (description: string): string => {
    const parts = description.split(/[\s./#-]+/);
    return parts[0]?.toUpperCase() || '';
  };

  const tabs = [
    { id: 'uncategorized' as Tab, label: 'Movimientos', icon: AlertCircle, count: uncategorized.length },
    { id: 'rules' as Tab, label: 'Reglas', icon: Filter, count: rules.length },
    { id: 'categories' as Tab, label: 'Categorías', icon: Tags, count: categoriesList.length },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="bg-gradient-to-br from-indigo-600 to-purple-600 p-3 rounded-xl shadow-lg"
        >
          <Tags className="w-6 h-6 text-white" />
        </motion.div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Categorías</h1>
          <p className="text-sm text-gray-500">
            Categorías, reglas y movimientos sin clasificar
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-1.5">
            <span className="text-xs text-gray-500 font-medium">Rango:</span>
            <select
              value={reclassifyDays}
              onChange={e => setReclassifyDays(Number(e.target.value))}
              className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none cursor-pointer"
            >
              <option value={7}>7 días</option>
              <option value={30}>30 días</option>
              <option value={90}>90 días</option>
              <option value={180}>180 días</option>
              <option value={365}>1 año</option>
            </select>
          </div>
          <button
            onClick={handleReclassify}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            Recategorizar todo
          </button>
        </div>
      </div>

      {/* Messages */}
      {msg && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border ${
            msg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {msg.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-medium">{msg.text}</span>
          </div>
        </motion.div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex-1 justify-center ${
                isActive ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className={`px-2 py-0.5 rounded-full text-xs ${isActive ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-200 text-gray-500'}`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ===== TAB: Uncategorized ===== */}
      {activeTab === 'uncategorized' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              Sin clasificar ({filteredUncat.length})
            </h2>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Filtrar..."
                value={searchUncat}
                onChange={e => setSearchUncat(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm w-60"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-orange-50 border-b border-orange-200">
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Fecha</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Descripción</th>
                  <th className="text-right py-3 px-4 font-semibold text-gray-700">Importe</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Categorizar</th>
                  <th className="text-left py-3 px-4 font-semibold text-gray-700">Auto-regla</th>
                </tr>
              </thead>
              <tbody>
                {filteredUncat.map((m) => {
                  const suggested = extractKeyword(m.description);
                  return (
                    <tr key={m.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4 text-gray-700">{m.date}</td>
                      <td className="py-3 px-4 text-gray-900 font-medium max-w-[250px] truncate">{m.description}</td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold ${m.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {m.amount >= 0 ? '+' : '-'}€{Math.abs(m.amount).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={selectedCategory}
                          onChange={e => {
                            if (e.target.value) {
                              handleCategorize(m.id, e.target.value);
                              setSelectedCategory('');
                            }
                          }}
                          className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-xs min-w-[180px]"
                        >
                          <option value="">Asignar...</option>
                          {categoriesList.map(cat => (
                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          placeholder={suggested}
                          value={autoKeywordsPerMove[m.id] || ''}
                          onChange={e => setAutoKeywordsPerMove(prev => ({ ...prev, [m.id]: e.target.value }))}
                          className="px-2 py-1.5 border border-gray-300 rounded-lg text-xs w-32 focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                      </td>
                    </tr>
                  );
                })}
                {filteredUncat.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-gray-500">
                      <CheckCircle className="w-12 h-12 mx-auto mb-3 text-emerald-300" />
                      <p className="text-lg font-medium">¡Todo clasificado!</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* ===== TAB: Rules ===== */}
      {activeTab === 'rules' && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
          >
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" />
              Añadir regla
            </h2>
            <form onSubmit={handleAddRule} className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-gray-500 mb-1">Palabra clave</label>
                <input
                  type="text"
                  value={newKeyword}
                  onChange={e => setNewKeyword(e.target.value)}
                  placeholder="Ej: MERCADONA"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-gray-500 mb-1">Categoría</label>
                <select
                  value={selectedCategory}
                  onChange={e => setSelectedCategory(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Seleccionar...</option>
                  {categoriesList.map(cat => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={!newKeyword.trim() || !selectedCategory}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm font-medium"
              >
                <Save className="w-4 h-4 inline mr-1" />
                Añadir
              </button>
            </form>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
          >
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Filter className="w-5 h-5 text-indigo-600" />
              Reglas ({rules.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">ID</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Keyword</th>
                    <th className="text-left py-3 px-4 font-semibold text-gray-700">Categoría</th>
                    <th className="text-right py-3 px-4 font-semibold text-gray-700">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                      <td className="py-3 px-4 text-gray-400 font-mono text-xs">#{rule.id}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-xs">
                          {rule.keyword}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700">
                          {rule.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteRule(rule.id, rule.keyword)}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rules.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-gray-500">
                        <Filter className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>Sin reglas. Añade reglas para categorizar automáticamente.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </>
      )}

      {/* ===== TAB: Categories ===== */}
      {activeTab === 'categories' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Tags className="w-5 h-5 text-purple-600" />
              Categorías ({categoriesList.length})
            </h2>
            <form onSubmit={handleAddCategory} className="flex gap-2 items-end">
              <input
                type="text"
                value={newCategory}
                onChange={e => setNewCategory(e.target.value)}
                placeholder="Nombre..."
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 text-sm w-40"
              />
              <div className="flex gap-1 items-center">
                {presetColors.map(c => (
                  <button
                    key={c}
                    onClick={() => setNewCategoryColor(c)}
                    className={`w-6 h-6 rounded-full border-2 transition-all ${newCategoryColor === c ? 'border-gray-900 scale-110' : 'border-gray-200 hover:scale-105'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={!newCategory.trim()}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm font-medium"
              >
                <Plus className="w-4 h-4 inline mr-1" />
                Añadir
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-2">
            {categoriesList.map((cat) => {
              const bgLight = cat.color + '20';
              const textDark = cat.color;
              return (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: categoriesList.indexOf(cat) * 0.02 }}
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm border"
                  style={{ backgroundColor: bgLight, borderColor: cat.color + '40' }}
                >
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  <span className="font-medium" style={{ color: textDark }}>{cat.name}</span>
                  <button
                    onClick={() => handleDeleteCategory(cat.id, cat.name)}
                    className="hover:opacity-70 transition-opacity ml-1"
                    title="Eliminar categoría"
                  >
                    <Trash2 className="w-3.5 h-3.5" style={{ color: textDark + '80' }} />
                  </button>
                </motion.div>
              );
            })}
            {categoriesList.length === 0 && (
              <p className="text-gray-500">No hay categorías</p>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default CategoriesPage;
