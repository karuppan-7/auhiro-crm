import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, TrendingUp } from 'lucide-react';
import { apiRequest } from '../lib/api';

const SOURCE_ORDER = ['Facebook', 'Instagram', 'WhatsApp', 'Manual'];
const STATUS_COLORS = {
  New: '#00ff41',
  Contacted: '#0b9a2b',
  'Follow-up': '#ffb000',
  Visited: '#52ff7a',
  Booked: '#00ffd5',
  Lost: '#ff003c',
};

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      const data = await apiRequest('/api/stats');
      setStats(data);
      setLastUpdated(new Date());
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const timer = setInterval(fetchStats, 10000);
    return () => clearInterval(timer);
  }, [fetchStats]);

  if (loading && !stats) {
    return (
      <div className="terminal-card p-6 text-sm">
        &gt; INITIALIZING_TELEMETRY... <span className="cursor-blink" />
      </div>
    );
  }

  const sourceMap = Object.fromEntries((stats?.bySource || []).map((s) => [s.source, s.count]));
  const maxSourceCount = Math.max(1, ...SOURCE_ORDER.map((s) => sourceMap[s] || 0));

  const statusList = stats?.byStatus || [];
  const totalForDonut = Math.max(
    1,
    statusList.reduce((acc, item) => acc + item.count, 0)
  );

  // Build SVG donut segments
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold typing-heading">
            &gt; SYSTEM_DASHBOARD // AUHIRO_MOTORS
          </h1>
          <p className="text-xs text-[#0b9a2b] mt-1">
            Real-time dealership lead telemetry {lastUpdated ? `| Last sync: ${lastUpdated.toLocaleTimeString()}` : ''}
          </p>
        </div>
        <button
          onClick={fetchStats}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#00ff41]/70 hover:bg-[#00ff41]/15 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>[SYNC_NOW]</span>
        </button>
      </div>

      {error && (
        <div className="p-3 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
          [ALERT] {error}
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="TOTAL_LEADS" value={stats?.total ?? 0} tag="[ALL]" />
        <StatCard label="TODAY" value={stats?.today ?? 0} tag="[24H]" />
        <StatCard label="THIS_WEEK" value={stats?.thisWeek ?? 0} tag="[7D]" />
        <StatCard label="BOOKED" value={stats?.booked ?? 0} tag="[WON]" highlight />
        <div className="col-span-2 lg:col-span-1 terminal-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#0b9a2b]">
            <span>CONVERSION_RATE</span>
            <TrendingUp className="w-4 h-4 text-[#00ff41]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[#00ff41] mt-2">
            {stats?.conversionRate ?? 0}%
          </div>
          <div className="text-[11px] text-[#0b9a2b] mt-1">BOOKED / TOTAL</div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Leads by Source */}
        <div className="terminal-card p-5">
          <div className="flex items-center justify-between border-b border-[#0b9a2b]/50 pb-2 mb-4">
            <h2 className="text-sm font-bold">&gt; LEADS_BY_SOURCE</h2>
            <span className="text-xs text-[#0b9a2b]">[BAR_DISTRIBUTION]</span>
          </div>

          <div className="space-y-4">
            {SOURCE_ORDER.map((source) => {
              const count = sourceMap[source] || 0;
              const pct = Math.round((count / maxSourceCount) * 100);
              return (
                <div key={source} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>[{source.toUpperCase()}]</span>
                    <span className="font-bold">{count}</span>
                  </div>
                  <div className="w-full h-5 bg-black border border-[#0b9a2b]/60 p-0.5">
                    <div
                      className="h-full bg-[#00ff41] transition-all duration-300"
                      style={{ width: `${count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Donut Chart: Leads by Status */}
        <div className="terminal-card p-5">
          <div className="flex items-center justify-between border-b border-[#0b9a2b]/50 pb-2 mb-4">
            <h2 className="text-sm font-bold">&gt; LEADS_BY_STATUS</h2>
            <span className="text-xs text-[#0b9a2b]">[DONUT_MATRIX]</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                <circle
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="transparent"
                  stroke="#0b9a2b"
                  strokeOpacity="0.2"
                  strokeWidth="18"
                />
                {statusList.map((item) => {
                  const fraction = item.count / totalForDonut;
                  const dash = fraction * circumference;
                  const offset = cumulativeOffset;
                  cumulativeOffset += dash;
                  const color = STATUS_COLORS[item.status] || '#00ff41';
                  return (
                    <circle
                      key={item.status}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="transparent"
                      stroke={color}
                      strokeWidth="18"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold">{stats?.total ?? 0}</span>
                <span className="text-[10px] text-[#0b9a2b]">TOTAL</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              {statusList.length === 0 ? (
                <p className="text-[#0b9a2b]">No lead data recorded yet.</p>
              ) : (
                statusList.map((item) => {
                  const color = STATUS_COLORS[item.status] || '#00ff41';
                  const pct = ((item.count / totalForDonut) * 100).toFixed(1);
                  return (
                    <div key={item.status} className="flex items-center justify-between border-b border-[#0b9a2b]/20 pb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block w-2.5 h-2.5"
                          style={{ backgroundColor: color }}
                        />
                        <span>[{item.status.toUpperCase()}]</span>
                      </div>
                      <span>
                        {item.count} <span className="text-[#0b9a2b]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, tag, highlight = false }) {
  return (
    <div className={`terminal-card p-4 flex flex-col justify-between ${highlight ? 'border-[#00ff41]' : ''}`}>
      <div className="flex items-center justify-between text-xs text-[#0b9a2b]">
        <span>{label}</span>
        <span className="text-[#00ff41]">{tag}</span>
      </div>
      <div className="text-2xl sm:text-3xl font-bold mt-2">{value}</div>
    </div>
  );
}
