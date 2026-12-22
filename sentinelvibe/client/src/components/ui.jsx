export function SeverityBadge({ severity }) {
  const sev = String(severity || 'INFORMATIONAL').toUpperCase();
  const styles = {
    CRITICAL: 'bg-[#DC2626]/15 text-[#F87171] border-[#DC2626]/40',
    HIGH: 'bg-[#EA580C]/15 text-[#FB923C] border-[#EA580C]/40',
    MEDIUM: 'bg-[#D97706]/15 text-[#FBBF24] border-[#D97706]/40',
    LOW: 'bg-[#2563EB]/15 text-[#60A5FA] border-[#2563EB]/40',
    INFORMATIONAL: 'bg-[#27272A] text-[#A1A1AA] border-[#3F3F46]',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono-data uppercase tracking-wider border rounded ${styles[sev] || styles.INFORMATIONAL}`}>
      {sev}
    </span>
  );
}

export function StatusBadge({ status }) {
  const st = String(status || 'UNKNOWN').toUpperCase();
  const styles = {
    COMPLETED: 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/40',
    VERIFIED: 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/40',
    RUNNING: 'bg-[#2563EB]/15 text-[#60A5FA] border-[#2563EB]/40',
    VALIDATING: 'bg-[#2563EB]/15 text-[#60A5FA] border-[#2563EB]/40',
    ANALYZING: 'bg-[#D97706]/15 text-[#FBBF24] border-[#D97706]/40',
    QUEUED: 'bg-[#27272A] text-[#FAFAFA] border-[#3F3F46]',
    PENDING: 'bg-[#D97706]/15 text-[#FBBF24] border-[#D97706]/40',
    FAILED: 'bg-[#DC2626]/15 text-[#F87171] border-[#DC2626]/40',
    REVOKED: 'bg-[#DC2626]/15 text-[#F87171] border-[#DC2626]/40',
    EXPIRED: 'bg-[#EA580C]/15 text-[#FB923C] border-[#EA580C]/40',
    CANCELLED: 'bg-[#27272A] text-[#A1A1AA] border-[#3F3F46]',
    UNVERIFIED: 'bg-[#27272A] text-[#A1A1AA] border-[#3F3F46]',
    OPEN: 'bg-[#EA580C]/15 text-[#FB923C] border-[#EA580C]/40',
    DISPUTED: 'bg-[#D97706]/15 text-[#FBBF24] border-[#D97706]/40',
    FALSE_POSITIVE: 'bg-[#27272A] text-[#A1A1AA] border-[#3F3F46]',
    RESOLVED: 'bg-[#16A34A]/15 text-[#4ADE80] border-[#16A34A]/40',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono-data uppercase tracking-wider border rounded ${styles[st] || styles.UNVERIFIED}`}>
      {st.replaceAll('_', ' ')}
    </span>
  );
}

export function Panel({ className = '', children }) {
  return (
    <div className={`bg-[#18181B] border border-[#27272A] rounded-md ${className}`}>
      {children}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center py-16 text-sm text-[#A1A1AA] font-mono-data">
      <span className="inline-block w-2 h-2 rounded-full bg-[#2563EB] animate-pulse mr-3" />
      {label}
    </div>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className="bg-[#DC2626]/10 border border-[#DC2626]/40 text-[#FCA5A5] text-sm px-4 py-3 rounded-md">
      {message}
    </div>
  );
}

export function SuccessBanner({ message }) {
  if (!message) return null;
  return (
    <div role="status" className="bg-[#16A34A]/10 border border-[#16A34A]/40 text-[#86EFAC] text-sm px-4 py-3 rounded-md">
      {message}
    </div>
  );
}
