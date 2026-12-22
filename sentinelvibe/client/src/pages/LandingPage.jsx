import { Link } from 'react-router-dom';
import { FileCheck2, Lock, ShieldCheck, Sparkles, Terminal } from 'lucide-react';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <header className="border-b border-[#27272A] bg-[#09090B]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
            <span className="font-semibold tracking-tight uppercase text-sm">SentinelVibe</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm text-[#A1A1AA] hover:text-[#FAFAFA] px-3 py-1.5">
              Sign in
            </Link>
            <Link
              to="/register"
              className="text-sm font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] px-4 py-1.5 rounded-md"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-mono-data border border-[#27272A] bg-[#18181B] text-[#A1A1AA] rounded mb-6">
            <Terminal className="w-3.5 h-3.5 text-[#16A34A]" />
            BUILD FAST. SHIP SECURELY.
          </div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight leading-tight">
            Evidence-backed security assessments for modern web apps.
          </h1>
          <p className="mt-5 text-lg text-[#A1A1AA] leading-relaxed">
            Deterministic HTTP, Cookie, CORS, TLS, exposure, and passive OWASP ZAP checks paired with
            optional Gemini remediation explanations — strict domain ownership verification required.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="px-5 py-2.5 text-sm font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md"
            >
              Create free account
            </Link>
            <Link
              to="/login"
              className="px-5 py-2.5 text-sm font-medium bg-[#18181B] border border-[#27272A] hover:bg-[#202023] rounded-md"
            >
              Open dashboard
            </Link>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: Lock,
              title: 'Authorized & SSRF-hardened',
              desc: 'DNS TXT or well-known HTTP ownership verification plus strict IPv4/IPv6 SSRF blocking, DNS pinning, and redirect validation.',
            },
            {
              icon: FileCheck2,
              title: 'Evidence-first reports',
              desc: 'Raw technical evidence is stored independently from AI interpretations. Export PDF or JSON reports with clear coverage disclosures.',
            },
            {
              icon: Sparkles,
              title: 'Opt-in AI fix prompts',
              desc: 'Redacted findings can be explained via server-side Gemini with copyable fix prompts. Works completely with AI turned off.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="p-5 bg-[#18181B] border border-[#27272A] rounded-md">
                <Icon className="w-5 h-5 text-[#16A34A] mb-3" />
                <h2 className="text-sm font-semibold">{card.title}</h2>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-16 p-4 border border-[#27272A] bg-[#18181B]/60 rounded-md text-xs text-[#A1A1AA] font-mono-data">
          LIMITATION NOTICE: SentinelVibe performs passive, authorized assessments only. A clean scan does not prove an application is completely secure. Do not scan targets you do not own or have explicit permission to assess.
        </div>
      </main>
    </div>
  );
}
