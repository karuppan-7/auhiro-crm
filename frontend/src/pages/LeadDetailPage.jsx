import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Phone, Save, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { LeadTypeTag, SourceBadge, StatusTag } from '../components/Badges';

const LEAD_TYPES = ['Hot', 'Warm', 'Cold'];
const STATUSES = ['New', 'Contacted', 'Follow-up', 'Visited', 'Booked', 'Lost'];

export default function LeadDetailPage() {
  const { id } = useParams();
  const [lead, setLead] = useState(null);
  const [notes, setNotes] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [editForm, setEditForm] = useState({
    lead_type: 'Warm',
    status: 'New',
    remark: '',
  });
  const [saving, setSaving] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const fetchDetail = useCallback(async () => {
    try {
      const res = await apiRequest(`/api/leads/${id}`);
      setLead(res.lead);
      setNotes(res.notes || []);
      setHistory(res.status_history || []);
      setEditForm({
        lead_type: res.lead.lead_type,
        status: res.lead.status,
        remark: res.lead.remark || '',
      });
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load lead details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setError('');
    try {
      await apiRequest(`/api/leads/${id}`, {
        method: 'PUT',
        body: JSON.stringify(editForm),
      });
      setSuccessMsg('Lead updated successfully.');
      await fetchDetail();
    } catch (err) {
      setError(err.message || 'Failed to update lead');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setAddingNote(true);
    setError('');
    try {
      await apiRequest(`/api/leads/${id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note_text: noteText.trim() }),
      });
      setNoteText('');
      await fetchDetail();
    } catch (err) {
      setError(err.message || 'Failed to add note');
    } finally {
      setAddingNote(false);
    }
  }

  if (loading) {
    return (
      <div className="terminal-card p-6 text-sm">
        &gt; LOADING_LEAD_RECORD... <span className="cursor-blink" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="terminal-card p-6 space-y-4">
        <p className="text-[#ff003c] text-sm">[ERROR] {error || 'Lead not found'}</p>
        <Link to="/leads" className="inline-flex items-center gap-1.5 text-xs underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Leads
        </Link>
      </div>
    );
  }

  const digits = String(lead.phone || '').replace(/\D/g, '');

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/leads"
            className="p-2 border border-[#0b9a2b] text-[#00ff41] hover:border-[#00ff41]"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold flex flex-wrap items-center gap-2">
              <span>&gt; {lead.name}</span>
              <LeadTypeTag type={lead.lead_type} />
              <StatusTag status={lead.status} />
            </h1>
            <p className="text-xs text-[#0b9a2b] mt-0.5">ID: {lead.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <a
            href={`tel:${lead.phone}`}
            className="flex items-center gap-1.5 px-3 py-2 border border-[#00ff41]/70 hover:bg-[#00ff41]/15"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>[CALL]</span>
          </a>
          <a
            href={`https://wa.me/${digits}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff41] text-black font-bold hover:bg-[#33ff66]"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>[WHATSAPP]</span>
          </a>
        </div>
      </div>

      {error && (
        <div className="p-3 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
          [ERROR] {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 border border-[#00ff41] bg-[#00ff41]/10 text-[#00ff41] text-xs">
          [OK] {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Metadata + Inline Edit */}
        <div className="lg:col-span-1 space-y-6">
          <div className="terminal-card p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold border-b border-[#0b9a2b]/50 pb-2">
              &gt; LEAD_METADATA
            </h2>
            <FieldRow label="SOURCE" value={<SourceBadge source={lead.source} />} />
            <FieldRow label="PHONE" value={lead.phone} />
            <FieldRow label="EMAIL" value={lead.email || '—'} />
            <FieldRow label="CAMPAIGN" value={lead.campaign_name || '—'} />
            <FieldRow label="AD_NAME" value={lead.ad_name || '—'} />
            <FieldRow label="FORM_NAME" value={lead.form_name || '—'} />
            <FieldRow label="ASSIGNED_TO" value={lead.assigned_to_name || 'Unassigned'} />
            <FieldRow label="CREATED_AT" value={new Date(lead.created_at).toLocaleString()} />
            <FieldRow label="UPDATED_AT" value={new Date(lead.updated_at).toLocaleString()} />
          </div>

          <form onSubmit={handleSave} className="terminal-card p-5 space-y-4 text-xs">
            <h2 className="text-sm font-bold border-b border-[#0b9a2b]/50 pb-2">
              &gt; UPDATE_STATUS
            </h2>

            <div>
              <label className="block text-[#0b9a2b] mb-1">LEAD_TYPE</label>
              <select
                value={editForm.lead_type}
                onChange={(e) => setEditForm({ ...editForm, lead_type: e.target.value })}
                className="w-full px-3 py-2 terminal-input"
              >
                {LEAD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#0b9a2b] mb-1">STATUS</label>
              <select
                value={editForm.status}
                onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                className="w-full px-3 py-2 terminal-input"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#0b9a2b] mb-1">REMARK</label>
              <textarea
                rows={3}
                value={editForm.remark}
                onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                className="w-full px-3 py-2 terminal-input"
                placeholder="Latest call summary..."
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 bg-[#00ff41] text-black font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? '[SAVING...]' : '[SAVE_CHANGES]'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Notes Timeline + Status History */}
        <div className="lg:col-span-2 space-y-6">
          {/* Add Note + Notes Timeline */}
          <div className="terminal-card p-5 space-y-4">
            <h2 className="text-sm font-bold border-b border-[#0b9a2b]/50 pb-2">
              &gt; NOTES_TIMELINE
            </h2>

            <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2 text-xs">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log call outcome, test-drive feedback, or next step..."
                className="flex-1 px-3 py-2.5 terminal-input"
              />
              <button
                type="submit"
                disabled={addingNote || !noteText.trim()}
                className="px-4 py-2.5 bg-[#00ff41] text-black font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{addingNote ? '[ADDING...]' : 'Add note'}</span>
              </button>
            </form>

            <div className="space-y-3 text-xs">
              {notes.length === 0 ? (
                <p className="text-[#0b9a2b]">No notes recorded yet.</p>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="p-3 border border-[#0b9a2b]/40 bg-black/70">
                    <div className="flex items-center justify-between text-[11px] text-[#0b9a2b] mb-1">
                      <span>[{n.added_by_name || 'SYSTEM'}]</span>
                      <span>{new Date(n.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-[#00ff41] whitespace-pre-wrap">{n.note_text}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Status History */}
          <div className="terminal-card p-5 space-y-3">
            <h2 className="text-sm font-bold border-b border-[#0b9a2b]/50 pb-2">
              &gt; STATUS_AUDIT_LOG
            </h2>
            <div className="space-y-2 text-xs">
              {history.length === 0 ? (
                <p className="text-[#0b9a2b]">No status transitions logged.</p>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 border border-[#0b9a2b]/30 bg-black/60"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#0b9a2b]">
                        {h.old_status ? `[${h.old_status.toUpperCase()}]` : '[INIT]'}
                      </span>
                      <span>-&gt;</span>
                      <StatusTag status={h.new_status} />
                    </div>
                    <div className="text-[11px] text-[#0b9a2b]">
                      by {h.changed_by_name || 'SYSTEM'} @{' '}
                      {new Date(h.changed_at).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[#0b9a2b]/20 pb-1.5">
      <span className="text-[#0b9a2b]">{label}</span>
      <span className="text-right break-all">{value}</span>
    </div>
  );
}
