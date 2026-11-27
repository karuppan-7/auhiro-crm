import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus, Phone, MessageCircle, Eye, X, Search } from 'lucide-react';
import { apiRequest, downloadLeadsExcel } from '../lib/api';
import { LeadTypeTag, SourceBadge, StatusTag } from '../components/Badges';

const SOURCES = ['', 'Facebook', 'Instagram', 'WhatsApp', 'Manual'];
const TYPES = ['', 'Hot', 'Warm', 'Cold'];
const STATUSES = ['', 'New', 'Contacted', 'Follow-up', 'Visited', 'Booked', 'Lost'];

export default function LeadsPage() {
  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [filters, setFilters] = useState({
    source: '',
    type: '',
    status: '',
    from: '',
    to: '',
    search: '',
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchLeads = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
      qs.set('page', String(page));
      qs.set('limit', '20');

      const res = await apiRequest(`/api/leads?${qs.toString()}`);
      setLeads(res.data || []);
      setPagination(res.pagination || { total: 0, page: 1, limit: 20, totalPages: 1 });
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchLeads();
    const timer = setInterval(fetchLeads, 10000);
    return () => clearInterval(timer);
  }, [fetchLeads]);

  function updateFilter(key, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    setPage(1);
    setFilters({ source: '', type: '', status: '', from: '', to: '', search: '' });
  }

  async function handleExport() {
    setExporting(true);
    try {
      await downloadLeadsExcel(filters);
    } catch (err) {
      setError(err.message || 'Excel export failed');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold typing-heading">
            &gt; LEAD_PIPELINE // MONITOR
          </h1>
          <p className="text-xs text-[#0b9a2b] mt-0.5">
            Total matching records: {pagination.total} | Auto-refresh: 10s
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-2 text-xs border border-[#00ff41]/70 hover:bg-[#00ff41]/15 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? '[EXPORTING...]' : 'Download Excel'}</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs bg-[#00ff41] text-black font-bold hover:bg-[#33ff66] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="terminal-card-dim p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 text-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-[#0b9a2b] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Search name, phone, campaign..."
            className="w-full pl-8 pr-2.5 py-2 terminal-input"
          />
        </div>

        <select
          value={filters.source}
          onChange={(e) => updateFilter('source', e.target.value)}
          className="px-2.5 py-2 terminal-input"
        >
          <option value="">All Sources</option>
          {SOURCES.filter(Boolean).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={filters.type}
          onChange={(e) => updateFilter('type', e.target.value)}
          className="px-2.5 py-2 terminal-input"
        >
          <option value="">All Types</option>
          {TYPES.filter(Boolean).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="px-2.5 py-2 terminal-input"
        >
          <option value="">All Statuses</option>
          {STATUSES.filter(Boolean).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.from}
          onChange={(e) => updateFilter('from', e.target.value)}
          className="px-2.5 py-2 terminal-input"
          title="From Date"
        />

        <div className="flex gap-2">
          <input
            type="date"
            value={filters.to}
            onChange={(e) => updateFilter('to', e.target.value)}
            className="w-full px-2.5 py-2 terminal-input"
            title="To Date"
          />
          <button
            onClick={resetFilters}
            className="px-2.5 py-2 border border-[#0b9a2b] text-[#0b9a2b] hover:text-[#00ff41] hover:border-[#00ff41] cursor-pointer"
            title="Reset filters"
          >
            CLR
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
          [ERROR] {error}
        </div>
      )}

      {/* Leads Table */}
      <div className="terminal-card overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#0b9a2b] bg-black/80 text-[#0b9a2b]">
              <th className="py-3 px-3">SOURCE</th>
              <th className="py-3 px-3">NAME</th>
              <th className="py-3 px-3">PHONE</th>
              <th className="py-3 px-3">LEAD TYPE</th>
              <th className="py-3 px-3">STATUS</th>
              <th className="py-3 px-3">REMARK</th>
              <th className="py-3 px-3">CREATED</th>
              <th className="py-3 px-3 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {loading && leads.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#0b9a2b]">
                  &gt; SCANNING_LEADS_DATABASE...
                </td>
              </tr>
            ) : leads.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-[#0b9a2b]">
                  [0 RECORDS FOUND] Adjust filters or add a lead.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const digits = String(lead.phone || '').replace(/\D/g, '');
                return (
                  <tr
                    key={lead.id}
                    className="border-b border-[#0b9a2b]/25 hover:bg-[#00ff41]/5 transition-colors"
                  >
                    <td className="py-3 px-3 whitespace-nowrap">
                      <SourceBadge source={lead.source} />
                    </td>
                    <td className="py-3 px-3 font-medium whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Link to={`/leads/${lead.id}`} className="hover:underline text-[#00ff41]">
                          {lead.name}
                        </Link>
                        {lead.status === 'New' && (
                          <span className="px-1.5 py-0.5 text-[10px] bg-[#00ff41] text-black font-bold">
                            NEW
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[#0b9a2b]">{lead.phone}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <LeadTypeTag type={lead.lead_type} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusTag status={lead.status} />
                    </td>
                    <td className="py-3 px-3 max-w-xs truncate text-[#0b9a2b]" title={lead.remark || ''}>
                      {lead.remark || '—'}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-[#0b9a2b]">
                      {new Date(lead.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={`tel:${lead.phone}`}
                          className="p-1.5 border border-[#0b9a2b] text-[#00ff41] hover:border-[#00ff41] hover:bg-[#00ff41]/15"
                          title="Click to Call"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={`https://wa.me/${digits}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 border border-[#0b9a2b] text-[#00ff41] hover:border-[#00ff41] hover:bg-[#00ff41]/15"
                          title="Click to WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <Link
                          to={`/leads/${lead.id}`}
                          className="p-1.5 border border-[#0b9a2b] text-[#00ff41] hover:border-[#00ff41] hover:bg-[#00ff41]/15"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[#0b9a2b]">
        <span>
          PAGE {pagination.page} / {pagination.totalPages}
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 border border-[#0b9a2b] disabled:opacity-40 hover:border-[#00ff41] hover:text-[#00ff41] cursor-pointer"
          >
            [PREV]
          </button>
          <button
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 border border-[#0b9a2b] disabled:opacity-40 hover:border-[#00ff41] hover:text-[#00ff41] cursor-pointer"
          >
            [NEXT]
          </button>
        </div>
      </div>

      {showAddModal && (
        <AddLeadModal
          onClose={() => setShowAddModal(false)}
          onCreated={() => {
            setShowAddModal(false);
            fetchLeads();
          }}
        />
      )}
    </div>
  );
}

function AddLeadModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    lead_type: 'Warm',
    campaign_name: '',
    remark: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onCreated();
    } catch (err) {
      setError(err.message || 'Failed to add lead');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md terminal-card p-6 bg-black">
        <div className="flex items-center justify-between border-b border-[#0b9a2b] pb-2 mb-4">
          <h2 className="text-sm font-bold">&gt; INSERT_MANUAL_LEAD</h2>
          <button onClick={onClose} className="text-[#ff003c] hover:opacity-80 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-2.5 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
            [ERROR] {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-[#0b9a2b] mb-1">NAME *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="Customer full name"
            />
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">PHONE *</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="+91 98765 43210"
            />
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">EMAIL</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="customer@example.com"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[#0b9a2b] mb-1">LEAD TYPE</label>
              <select
                value={form.lead_type}
                onChange={(e) => setForm({ ...form, lead_type: e.target.value })}
                className="w-full px-3 py-2 terminal-input"
              >
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
              </select>
            </div>
            <div>
              <label className="block text-[#0b9a2b] mb-1">CAMPAIGN / WALK-IN</label>
              <input
                value={form.campaign_name}
                onChange={(e) => setForm({ ...form, campaign_name: e.target.value })}
                className="w-full px-3 py-2 terminal-input"
                placeholder="Showroom Walk-in"
              />
            </div>
          </div>
          <div>
            <label className="block text-[#0b9a2b] mb-1">REMARK</label>
            <textarea
              rows={2}
              value={form.remark}
              onChange={(e) => setForm({ ...form, remark: e.target.value })}
              className="w-full px-3 py-2 terminal-input"
              placeholder="Vehicle model interest..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 border border-[#0b9a2b] text-[#0b9a2b] cursor-pointer"
            >
              [CANCEL]
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#00ff41] text-black font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? '[SAVING...]' : '[COMMIT_LEAD]'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
