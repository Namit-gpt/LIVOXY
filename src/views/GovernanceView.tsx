import React, {useMemo, useState} from 'react';
import {motion} from 'motion/react';
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCheck2,
  Play,
  Scale,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {useLivoxy} from '../store/LivoxyContext';
import {runLiveInvariantAudit} from '../engines/intelligenceEngine';
import {
  FLUTTER_NATIVE_MODULES,
  GOVERNANCE_DOCS,
  RELEASE_ARTIFACTS,
  RELEASE_MANIFEST_SUMMARY,
} from '../data/governanceDocs';

type GovTab = 'manifest' | 'invariants' | 'legal' | 'flutter';

export const GovernanceView: React.FC = () => {
  const {data, preferences, backendHealth, toggleLegalChecklistStatus, pushToast} = useLivoxy();
  const [tab, setTab] = useState<GovTab>('manifest');
  const [domainFilter, setDomainFilter] = useState<'All' | 'Data' | 'Security' | 'Intelligence' | 'Runtime'>('All');
  const [auditTick, setAuditTick] = useState(0);
  const [selectedDocId, setSelectedDocId] = useState(GOVERNANCE_DOCS[0].id);
  const [selectedModuleId, setSelectedModuleId] = useState(FLUTTER_NATIVE_MODULES[0].id);

  const invariantResults = useMemo(
    () => runLiveInvariantAudit(data, preferences.dailyCapacityMinutes, backendHealth.online),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, preferences.dailyCapacityMinutes, backendHealth.online, auditTick],
  );

  const filteredInvariants = useMemo(
    () =>
      domainFilter === 'All'
        ? invariantResults
        : invariantResults.filter((i) => i.domain === domainFilter),
    [invariantResults, domainFilter],
  );

  const passedCount = invariantResults.filter((i) => i.passed).length;
  const activeDoc = GOVERNANCE_DOCS.find((d) => d.id === selectedDocId) ?? GOVERNANCE_DOCS[0];
  const activeModule =
    FLUTTER_NATIVE_MODULES.find((m) => m.id === selectedModuleId) ?? FLUTTER_NATIVE_MODULES[0];

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({title: `${label} copied`, tone: 'success'});
    } catch {
      pushToast({title: 'Clipboard unavailable', tone: 'warning'});
    }
  };

  const downloadDartFile = (fileName: string, content: string) => {
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({title: `Downloaded ${fileName}`, detail: 'Ready for D:\\LIFE_OS', tone: 'success'});
  };

  const tabs: Array<{id: GovTab; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'manifest', label: 'Release Manifest', icon: FileCheck2},
    {id: 'invariants', label: `25 Invariants (${passedCount}/25)`, icon: ShieldCheck},
    {id: 'legal', label: 'Legal & Compliance', icon: Scale},
    {id: 'flutter', label: 'Flutter / Dart Pack', icon: Code2},
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Governance, Certification & Native Pack
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          LIVOXY {RELEASE_MANIFEST_SUMMARY.version} dual-platform verification, executable 25-invariant audit, legal readiness, and drop-in Flutter/Dart production modules.
        </p>
      </div>

      {/* Tab Strip with Spring Layout Indicator */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="governance-tab-bg"
                  transition={{type: 'spring', stiffness: 420, damping: 32}}
                  className="absolute inset-0 rounded-xl bg-[var(--accent)]"
                />
              )}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: RELEASE MANIFEST */}
      {tab === 'manifest' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="livoxy-surface rounded-2xl p-4">
              <p className="text-xs text-[var(--text-muted)]">Certified Tests</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--success)]">
                {RELEASE_MANIFEST_SUMMARY.testsPassed.toLocaleString()} / {RELEASE_MANIFEST_SUMMARY.testsExecuted.toLocaleString()}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">0 failed · 0 analyzer issues</p>
            </div>
            <div className="livoxy-surface rounded-2xl p-4">
              <p className="text-xs text-[var(--text-muted)]">Schema Contract</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">V17</p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">V1–V17 sequential verified</p>
            </div>
            <div className="livoxy-surface rounded-2xl p-4">
              <p className="text-xs text-[var(--text-muted)]">AI Eval Suite</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
                {RELEASE_MANIFEST_SUMMARY.aiEvalCases} cases
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">D-3 R4 & I15/I17 gated</p>
            </div>
            <div className="livoxy-surface rounded-2xl p-4">
              <p className="text-xs text-[var(--text-muted)]">Responsive Matrix</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-[var(--text-primary)]">33 / 33</p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">0 layout overflows</p>
            </div>
          </div>

          <div className="livoxy-surface divide-y divide-[var(--border-hairline)] rounded-2xl">
            {RELEASE_ARTIFACTS.map((art) => (
              <div key={art.canonicalName} className="p-4 sm:p-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-medium text-[var(--accent)]">
                      {art.platform} · {art.status}
                    </p>
                    <h3 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                      {art.canonicalName}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{art.notes}</p>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-xs text-[var(--text-muted)]">
                    {art.sizeBytes}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] px-3 py-2">
                  <code className="truncate font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                    SHA-256: {art.sha256}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(art.sha256, 'SHA-256 checksum')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--bg-surface)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="livoxy-surface rounded-2xl p-4 text-xs text-[var(--text-secondary)]">
            <p className="font-semibold text-[var(--text-primary)]">Android Upload Signer Certificate</p>
            <p className="mt-1 font-mono-tabular">{RELEASE_MANIFEST_SUMMARY.androidSignerDn}</p>
            <p className="mt-1 font-mono-tabular text-[var(--text-muted)]">
              SHA-256: {RELEASE_MANIFEST_SUMMARY.androidSignerSha256}
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE 25 INVARIANTS */}
      {tab === 'invariants' && (
        <div className="space-y-4">
          <div className="livoxy-surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'Data', 'Security', 'Intelligence', 'Runtime'] as const).map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setDomainFilter(dom)}
                  className={`min-h-9 rounded-lg px-3 text-xs font-medium ${
                    domainFilter === dom
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setAuditTick((t) => t + 1);
                pushToast({
                  title: `Live Audit Complete: ${passedCount}/25 Passed`,
                  detail: 'Executed live checks against canonical local state',
                  tone: passedCount === 25 ? 'success' : 'warning',
                });
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
            >
              <Play className="h-3.5 w-3.5" />
              Run Live Audit
            </button>
          </div>

          <div className="livoxy-surface divide-y divide-[var(--border-hairline)] rounded-2xl">
            {filteredInvariants.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {inv.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                    )}
                    <span className="font-mono-tabular text-xs font-bold text-[var(--accent)]">
                      {inv.id}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {inv.name}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">· {inv.domain}</span>
                  </div>
                  <p className="mt-1 pl-6 text-xs text-[var(--text-secondary)]">{inv.evidence}</p>
                </div>
                <span
                  className={`shrink-0 pl-6 sm:pl-0 text-xs font-semibold ${
                    inv.passed ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {inv.passed ? 'PASS' : 'FAIL'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LEGAL & COMPLIANCE */}
      {tab === 'legal' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="livoxy-surface rounded-2xl p-4 lg:col-span-5">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Pre-Launch Legal Action Checklist
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Click any status to cycle PENDING → READY → COMPLETED → OPTIONAL.
            </p>
            <div className="mt-3 divide-y divide-[var(--border-hairline)]">
              {data.legalChecklist.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.actionItem}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.category} · {item.owner} · {item.reference}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleLegalChecklistStatus(item.id)}
                    className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold transition-colors ${
                      item.status === 'COMPLETED'
                        ? 'border-[var(--success)]/40 text-[var(--success)]'
                        : item.status === 'READY'
                          ? 'border-[var(--accent-border)] text-[var(--accent)]'
                          : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.status}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="livoxy-surface rounded-2xl p-5 lg:col-span-7">
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] pb-3">
              {GOVERNANCE_DOCS.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`min-h-9 rounded-lg px-3 text-xs font-medium ${
                    activeDoc.id === doc.id
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  {doc.title}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-[var(--accent)]">{activeDoc.status}</p>
              <h3 className="mt-1 text-lg font-bold text-[var(--text-primary)]">
                {activeDoc.title}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{activeDoc.summary}</p>

              <div className="mt-4 space-y-4">
                {activeDoc.sections.map((sec) => (
                  <div key={sec.heading}>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      {sec.heading}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {sec.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FLUTTER / DART NATIVE CONTINUATION PACK */}
      {tab === 'flutter' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {FLUTTER_NATIVE_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedModuleId(mod.id)}
                className={`min-h-10 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  activeModule.id === mod.id
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {mod.fileName}
              </button>
            ))}
          </div>

          <div className="livoxy-surface overflow-hidden rounded-2xl">
            <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono-tabular text-xs font-semibold text-[var(--accent)]">
                  D:\LIFE_OS\{activeModule.targetPath.replace(/\//g, '\\')}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{activeModule.purpose}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(activeModule.dartCode, activeModule.fileName)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Dart
                </button>
                <button
                  type="button"
                  onClick={() => downloadDartFile(activeModule.fileName, activeModule.dartCode)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .dart
                </button>
              </div>
            </div>

            <pre className="max-h-[520px] overflow-auto bg-[var(--bg-subtle)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]">
              <code>{activeModule.dartCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
