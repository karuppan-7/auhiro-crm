import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'telecaller',
  });
  const [creating, setCreating] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await apiRequest('/api/users');
      setUsers(res.users || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm({ name: '', email: '', password: '', role: 'telecaller' });
      await fetchUsers();
    } catch (err) {
      setError(err.message || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this operator account?')) return;
    try {
      await apiRequest(`/api/users/${id}`, { method: 'DELETE' });
      await fetchUsers();
    } catch (err) {
      setError(err.message || 'Failed to delete user');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg sm:text-xl font-bold typing-heading">
          &gt; OPERATOR_ACCESS_CONTROL // ADMIN
        </h1>
        <p className="text-xs text-[#0b9a2b] mt-1">
          Manage dealership admins and telecaller accounts.
        </p>
      </div>

      {error && (
        <div className="p-3 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
          [ERROR] {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create User Form */}
        <form onSubmit={handleCreate} className="terminal-card p-5 space-y-3 text-xs h-fit">
          <h2 className="text-sm font-bold border-b border-[#0b9a2b]/50 pb-2">
            &gt; PROVISION_USER
          </h2>
          <div>
            <label className="block text-[#0b9a2b] mb-1">NAME</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="Telecaller Name"
            />
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">EMAIL</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="operator@auhiro.com"
            />
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">PASSWORD (MIN 6 CHARS)</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="••••••"
            />
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">ROLE</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
            >
              <option value="telecaller">telecaller</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 bg-[#00ff41] text-black font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{creating ? '[CREATING...]' : '[CREATE_OPERATOR]'}</span>
          </button>
        </form>

        {/* Users Table */}
        <div className="lg:col-span-2 terminal-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#0b9a2b] bg-black/80 text-[#0b9a2b]">
                <th className="py-3 px-3">NAME</th>
                <th className="py-3 px-3">EMAIL</th>
                <th className="py-3 px-3">ROLE</th>
                <th className="py-3 px-3">CREATED</th>
                <th className="py-3 px-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#0b9a2b]">
                    &gt; LOADING_OPERATORS...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="border-b border-[#0b9a2b]/25">
                    <td className="py-3 px-3 font-medium">{u.name}</td>
                    <td className="py-3 px-3 text-[#0b9a2b]">{u.email}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-1.5 py-0.5 border text-[11px] ${
                          u.role === 'admin'
                            ? 'border-[#ffb000] text-[#ffb000]'
                            : 'border-[#0b9a2b] text-[#00ff41]'
                        }`}
                      >
                        [{u.role.toUpperCase()}]
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#0b9a2b]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        disabled={u.id === currentUser?.id}
                        onClick={() => handleDelete(u.id)}
                        className="p-1.5 border border-[#ff003c]/70 text-[#ff003c] hover:bg-[#ff003c]/15 disabled:opacity-30 cursor-pointer"
                        title={u.id === currentUser?.id ? 'Cannot delete current user' : 'Delete user'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
