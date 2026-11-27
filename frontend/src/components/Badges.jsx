import { Globe, Instagram, MessageCircle, Terminal } from 'lucide-react';

export function SourceBadge({ source }) {
  const config = {
    Facebook: { icon: Globe, label: 'FB', cls: 'border-[#00ff41]/70 text-[#00ff41]' },
    Instagram: { icon: Instagram, label: 'IG', cls: 'border-[#ffb000]/70 text-[#ffb000]' },
    WhatsApp: { icon: MessageCircle, label: 'WA', cls: 'border-[#00ff41] text-[#00ff41]' },
    Manual: { icon: Terminal, label: 'MAN', cls: 'border-[#0b9a2b] text-[#0b9a2b]' },
  };

  const item = config[source] || config.Manual;
  const Icon = item.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs border bg-black/70 ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>[{source?.toUpperCase() || 'UNKNOWN'}]</span>
    </span>
  );
}

export function LeadTypeTag({ type }) {
  const styles = {
    Hot: 'text-[#ff003c] border-[#ff003c]/80 bg-[#ff003c]/10',
    Warm: 'text-[#ffb000] border-[#ffb000]/80 bg-[#ffb000]/10',
    Cold: 'text-[#0b9a2b] border-[#0b9a2b]/80 bg-[#0b9a2b]/10',
  };

  return (
    <span className={`inline-block px-1.5 py-0.5 text-xs border font-semibold ${styles[type] || styles.Warm}`}>
      [{String(type || 'WARM').toUpperCase()}]
    </span>
  );
}

export function StatusTag({ status }) {
  const styles = {
    New: 'text-[#00ff41] border-[#00ff41] bg-[#00ff41]/15',
    Contacted: 'text-[#00ff41] border-[#0b9a2b] bg-black',
    'Follow-up': 'text-[#ffb000] border-[#ffb000]/80 bg-[#ffb000]/10',
    Visited: 'text-[#00ff41] border-[#00ff41]/70 bg-[#0b9a2b]/20',
    Booked: 'text-black border-[#00ff41] bg-[#00ff41] font-bold',
    Lost: 'text-[#ff003c] border-[#ff003c]/80 bg-[#ff003c]/10',
  };

  return (
    <span className={`inline-block px-1.5 py-0.5 text-xs border ${styles[status] || styles.New}`}>
      [{String(status || 'NEW').toUpperCase()}]
    </span>
  );
}
