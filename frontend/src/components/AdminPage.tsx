/** Panel de administración: usuarios y cuentas. Solo administradores. */

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users, Wallet, Plus, Pencil, Trash2, AlertCircle, CheckCircle,
  Loader2, ArrowLeft, Mail, KeyRound, Shield, Building2,
} from 'lucide-react';
import { admin, type AccountWithCounts } from '../api/client';
import type { User } from '../types';

interface AdminPageProps {
  onBack: () => void;
}

interface UserForm {
  email: string;
  display_name: string;
  password: string;
  account_ids: number[];
  is_admin: boolean;
  is_active: boolean;
}

const emptyForm = (accounts: AccountWithCounts[]): UserForm => ({
  email: '',
  display_name: '',
  password: '',
  account_ids: accounts[0] ? [accounts[0].id] : [],
  is_admin: false,
  is_active: true,
});

export default function AdminPage({ onBack }: AdminPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [accounts, setAccounts] = useState<AccountWithCounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm([]));
  const [saving, setSaving] = useState(false);
  const [renameId, setRenameId] = useState<number | null>(null);
  const [renameName, setRenameName] = useState('');
  const [newAccountName, setNewAccountName] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersData, accountsData] = await Promise.all([admin.users(), admin.accounts()]);
      setUsers(usersData);
      setAccounts(accountsData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la administración');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 6000);
  };

  const updateForm = <K extends keyof UserForm>(key: K, value: UserForm[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const toggleAccount = (id: number) => {
    setForm(prev => ({
      ...prev,
      account_ids: prev.account_ids.includes(id)
        ? prev.account_ids.filter(x => x !== id)
        : [...prev.account_ids, id],
    }));
  };

  const openCreate = () => {
    setForm(emptyForm(accounts));
    setEditingId(null);
    setShowForm(true);
    setError('');
  };

  const openEdit = (user: User) => {
    setForm({
      email: user.email,
      display_name: user.display_name,
      password: '',
      account_ids: user.accounts.map(a => a.id),
      is_admin: user.is_admin,
      is_active: user.is_active,
    });
    setEditingId(user.id);
    setShowForm(true);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.display_name.trim()) {
      setError('Email y nombre son obligatorios.');
      return;
    }
    if (form.account_ids.length === 0) {
      setError('Asigna al menos una cuenta al usuario.');
      return;
    }
    if (editingId === null && form.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setSaving(true);
    try {
      if (editingId !== null) {
        const payload: Record<string, unknown> = {
          email: form.email.trim(),
          display_name: form.display_name.trim(),
          account_ids: form.account_ids,
          is_admin: form.is_admin,
          is_active: form.is_active,
        };
        if (form.password) payload.password = form.password;
        await admin.updateUser(editingId, payload as Parameters<typeof admin.updateUser>[1]);
        showMessage('success', `Usuario "${form.display_name.trim()}" actualizado.`);
      } else {
        await admin.createUser({
          email: form.email.trim(),
          password: form.password,
          display_name: form.display_name.trim(),
          account_ids: form.account_ids,
          is_admin: form.is_admin,
        });
        showMessage('success', `Usuario "${form.display_name.trim()}" creado.`);
      }
      setShowForm(false);
      setEditingId(null);
      await loadData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!confirm(`¿Eliminar a ${user.display_name} (${user.email})? Esta acción no se puede deshacer.`)) return;
    try {
      const result = await admin.deleteUser(user.id);
      const orphaned = (result as { orphaned_accounts?: { id: number; name: string }[] }).orphaned_accounts;
      await loadData();
      showMessage(
        'success',
        orphaned?.length
          ? `Usuario eliminado. Cuentas ahora huérfanas: ${orphaned.map(a => a.name).join(', ')}`
          : 'Usuario eliminado.',
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el usuario');
    }
  };

  const handleToggleActive = async (user: User) => {
    const next = !user.is_active;
    if (!confirm(`¿${next ? 'Desactivar' : 'Reactivar'} a ${user.display_name}?`)) return;
    try {
      await admin.updateUser(user.id, { is_active: next });
      await loadData();
      showMessage('success', `${user.display_name} ${next ? 'desactivado' : 'reactivado'}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario');
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newAccountName.trim();
    if (!name) return;
    try {
      await admin.createAccount(name);
      setNewAccountName('');
      await loadData();
      showMessage('success', `Cuenta "${name}" creada.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta');
    }
  };

  const handleRenameAccount = async (account: AccountWithCounts) => {
    const name = renameName.trim();
    if (!name) return;
    try {
      await admin.updateAccount(account.id, name);
      setRenameId(null);
      setRenameName('');
      await loadData();
      showMessage('success', `Cuenta renombrada a "${name}".`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo renombrar la cuenta');
    }
  };

  const handleDeleteAccount = async (account: AccountWithCounts) => {
    if (!confirm(`¿Eliminar la cuenta "${account.name}"? No puede tener usuarios ni movimientos.`)) return;
    try {
      await admin.deleteAccount(account.id);
      await loadData();
      showMessage('success', `Cuenta "${account.name}" eliminada.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la cuenta');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <ArrowLeft className="w-4 h-4" /> Volver
        </button>
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-3 rounded-xl shadow-lg">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Administración</h1>
          <p className="text-sm text-gray-500">Usuarios y cuentas. Solo el administrador puede gestionarlas.</p>
        </div>
      </div>

      {message && (
        <div className={`p-4 rounded-xl border flex items-start gap-2 ${message.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <span className="font-medium">{message.text}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl border bg-red-50 border-red-200 text-red-800 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" /> Usuarios ({users.length})
          </h2>
          <p className="text-xs text-gray-500">Cada usuario puede ver/editar únicamente sus cuentas asignadas.</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Nuevo usuario
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 space-y-4"
        >
          <h3 className="text-base font-semibold text-gray-900">
            {editingId !== null ? 'Editar usuario' : 'Nuevo usuario'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={e => updateForm('email', e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                placeholder="usuario@email.com"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre *</label>
              <input
                type="text"
                value={form.display_name}
                onChange={e => updateForm('display_name', e.target.value)}
                required
                maxLength={120}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                placeholder="Nombre completo"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contraseña {editingId !== null ? '(opcional)' : '*'}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={e => updateForm('password', e.target.value)}
                required={editingId === null}
                minLength={8}
                autoComplete="new-password"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                placeholder={editingId !== null ? 'Deja vacía para no cambiarla' : 'Mínimo 8 caracteres'}
              />
              <p className="mt-1 text-xs text-gray-400 flex items-center gap-1">
                <KeyRound className="w-3 h-3" /> Si la cambias, se cerrarán sus sesiones abiertas.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Rol</label>
              <label className="flex items-center gap-2 mt-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_admin}
                  onChange={e => updateForm('is_admin', e.target.checked)}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <Shield className="w-4 h-4 text-gray-400" />
                Administrador (puede gestionar usuarios y cuentas)
              </label>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-gray-700 mb-2">Cuentas asignadas *</span>
            <div className="flex flex-wrap gap-2">
              {accounts.map(account => {
                const selected = form.account_ids.includes(account.id);
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => toggleAccount(account.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm transition-colors ${
                      selected
                        ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    {account.name}
                  </button>
                );
              })}
              {accounts.length === 0 && <span className="text-sm text-gray-500">No hay cuentas; créalas en la sección de abajo.</span>}
            </div>
          </div>

          {editingId !== null && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={e => updateForm('is_active', e.target.checked)}
                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
              />
              Usuario activo (si lo desactivas, se cerrarán sus sesiones)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => { setShowForm(false); setEditingId(null); setError(''); }}
              className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </motion.form>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Usuario</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Cuentas</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Rol / Estado</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-700">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <div>
                        <div className="font-medium text-gray-900">{user.display_name}</div>
                        <div className="text-xs text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {user.accounts.map(a => (
                        <span key={a.id} className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs">
                          {a.name}
                        </span>
                      ))}
                      {user.accounts.length === 0 && <span className="text-xs text-gray-400">Sin cuentas</span>}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {user.is_admin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-xs">
                          <Shield className="w-3 h-3" /> Admin
                        </span>
                      )}
                      {user.is_active ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs">Activo</span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs">Inactivo</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(user)}
                        className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        aria-label={`Editar ${user.display_name}`}
                        title="Editar"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleToggleActive(user)}
                        className="p-2 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg"
                        aria-label={`${user.is_active ? 'Desactivar' : 'Reactivar'} ${user.display_name}`}
                        title={user.is_active ? 'Desactivar' : 'Reactivar'}
                      >
                        <Users className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(user)}
                        className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        aria-label={`Eliminar ${user.display_name}`}
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>No hay usuarios.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
            <Building2 className="w-5 h-5 text-purple-600" /> Cuentas ({accounts.length})
          </h2>
          <form onSubmit={handleCreateAccount} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newAccountName}
              onChange={e => setNewAccountName(e.target.value)}
              placeholder="Nombre de la nueva cuenta"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!newAccountName.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm font-medium"
            >
              <Plus className="w-4 h-4" /> Crear
            </button>
          </form>

          <div className="space-y-2">
            {accounts.map(account => (
              <div key={account.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2">
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 truncate">{account.name}</div>
                  <div className="text-xs text-gray-500">
                    {account.user_count} usuario(s) · {account.movement_count} movimiento(s)
                  </div>
                </div>
                {renameId === account.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={renameName}
                      onChange={e => setRenameName(e.target.value)}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-sm w-40"
                    />
                    <button
                      onClick={() => handleRenameAccount(account)}
                      className="px-2 py-1 bg-indigo-600 text-white rounded-lg text-xs"
                    >
                      Guardar
                    </button>
                    <button
                      onClick={() => { setRenameId(null); setRenameName(''); }}
                      className="px-2 py-1 border border-gray-300 rounded-lg text-xs"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => { setRenameId(account.id); setRenameName(account.name); }}
                      className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                      aria-label={`Renombrar ${account.name}`}
                      title="Renombrar"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteAccount(account)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                      aria-label={`Eliminar ${account.name}`}
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {accounts.length === 0 && <p className="text-sm text-gray-500">No hay cuentas.</p>}
          </div>
        </div>

        <div className="bg-gray-50 rounded-2xl p-6 border border-gray-200 text-sm text-gray-600 space-y-2">
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-indigo-600" /> Notas de seguridad
          </h2>
          <ul className="list-disc pl-4 space-y-1">
            <li>No hay auto-registro: solo un administrador crea usuarios.</li>
            <li>Cada usuario solo accede a las cuentas asignadas.</li>
            <li>Desactivar un usuario cierra sus sesiones; cambiar su contraseña también.</li>
            <li>No se puede borrar al último administrador activo ni al propio administrador actual.</li>
            <li>Las cuentas con movimientos o usuarios no se pueden eliminar hasta vaciarlas/asignarlas.</li>
          </ul>
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-4 text-sm text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando...
        </div>
      )}
    </div>
  );
}