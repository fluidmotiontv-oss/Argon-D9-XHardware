import React, { useEffect, useState } from 'react';
import { RefreshCw, Save, ShieldCheck, AlertTriangle, Terminal } from 'lucide-react';
import type { DiagnosticsReport, RepoManifest } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface ArchitectureConsoleProps {
  manifest: RepoManifest | null;
  isOnline: boolean;
  swStatus: string;
  offlineQueueCount: number;
  onManifestSaved: (updated: RepoManifest) => void;
  onSyncOfflineQueue: () => void;
}

export const ArchitectureConsole: React.FC<ArchitectureConsoleProps> = ({
  manifest,
  isOnline,
  swStatus,
  offlineQueueCount,
  onManifestSaved,
  onSyncOfflineQueue,
}) => {
  const [diagnostics, setDiagnostics] = useState<DiagnosticsReport | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  const [collectionInput, setCollectionInput] = useState(manifest?.activeCollectionId ?? '');
  const [latencyInput, setLatencyInput] = useState(
    String(manifest?.syncTargetLatencyMs ?? 45)
  );
  const [savingManifest, setSavingManifest] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (manifest) {
      setCollectionInput(manifest.activeCollectionId);
      setLatencyInput(String(manifest.syncTargetLatencyMs));
    }
  }, [manifest]);

  const runDiagnostics = async () => {
    setLoadingDiag(true);
    setDiagError(null);
    try {
      const res = await fetch('/api/system/diagnostics');
      if (!res.ok) throw new Error('Diagnostics endpoint returned an error.');
      const data = (await res.json()) as DiagnosticsReport;
      setDiagnostics(data);
    } catch (err) {
      setDiagError(
        err instanceof Error
          ? err.message
          : 'Unable to reach /api/system/diagnostics while offline.'
      );
    } finally {
      setLoadingDiag(false);
    }
  };

  useEffect(() => {
    if (isOnline) {
      runDiagnostics();
    }
  }, [isOnline]);

  const handleSaveManifest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManifest(true);
    setSaveFeedback(null);
    try {
      const res = await fetch('/api/system/manifest', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeCollectionId: collectionInput.trim(),
          syncTargetLatencyMs: Number(latencyInput),
        }),
      });
      if (!res.ok) throw new Error('Failed to write _repo/manifest.json');
      const updated = (await res.json()) as RepoManifest;
      onManifestSaved(updated);
      setSaveFeedback('Persisted to _repo/manifest.json');
      runDiagnostics();
    } catch (err) {
      setSaveFeedback(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingManifest(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Drift Prevention Protocol · Source of Truth: _repo/manifest.json
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Sovereign Stack & Synchronization Console
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PWAInstallButton variant="secondary" />
          <button
            type="button"
            onClick={runDiagnostics}
            disabled={loadingDiag || !isOnline}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loadingDiag ? 'animate-spin' : ''}`} />
            {loadingDiag ? 'Inspecting Ports...' : 'Run Port & Process Check'}
          </button>
        </div>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Collection ID</p>
          <p className="mt-1.5 text-sm font-mono font-medium text-slate-900 truncate">
            {manifest?.activeCollectionId ?? '4f061c81-0f25-45fe-b4dd-b7582e057462'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">PWA Worker State</p>
          <p className="mt-1.5 text-sm font-mono font-medium text-slate-900">{swStatus}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Network Synchronization</p>
          <p className="mt-1.5 text-sm font-mono font-medium text-slate-900">
            {isOnline ? 'Online · Direct Gateway' : 'Offline · Cached Mode'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500">Offline Order Queue</p>
            <p className="mt-1.5 text-sm font-mono font-medium text-slate-900 tabular-nums">
              {offlineQueueCount} pending
            </p>
          </div>
          {offlineQueueCount > 0 && isOnline && (
            <button
              type="button"
              onClick={onSyncOfflineQueue}
              className="min-h-[40px] px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Sync Now
            </button>
          )}
        </div>
      </div>

      {/* Port Alignment Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Core Stack Port & Socket Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Comparing live container TCP listeners against gemini.md & _repo/manifest.json rules
            </p>
          </div>
          {diagnostics && (
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Checked {new Date(diagnostics.checkedAt).toLocaleTimeString()} · Node{' '}
              {diagnostics.nodeVersion}
            </span>
          )}
        </div>

        {diagError ? (
          <div className="p-6 text-sm text-amber-800 bg-amber-50">{diagError}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Service</th>
                  <th className="py-3 px-4">Target Port</th>
                  <th className="py-3 px-4">Protocol</th>
                  <th className="py-3 px-4">Socket Observation</th>
                  <th className="py-3 px-6 text-right">Drift State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {(diagnostics?.portMatrix ??
                  manifest?.stackPorts.map((s) => ({
                    port: s.port,
                    service: s.service,
                    expectedProtocol: s.protocol,
                    listening: false,
                    processHint: 'Pending inspection',
                    driftState: 'Standby / Unbound' as const,
                  })) ??
                  []
                ).map((row) => (
                  <tr key={`${row.port}-${row.service}`} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6 font-medium text-slate-900">{row.service}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-800 tabular-nums">
                      :{row.port}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {row.expectedProtocol}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 font-mono">
                      {row.processHint}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          row.driftState === 'Aligned' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {row.driftState === 'Aligned' ? (
                          <ShieldCheck className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        {row.driftState}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Split: Source of Truth Editor + Live Maintenance Command Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveManifest}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Configuration Source of Truth
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Updates persist directly to <span className="font-mono">_repo/manifest.json</span>.
            </p>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Active Collection UUID</span>
            <input
              type="text"
              required
              value={collectionInput}
              onChange={(e) => setCollectionInput(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">
              PWA Sync Latency Target (ms)
            </span>
            <input
              type="number"
              min={5}
              max={5000}
              required
              value={latencyInput}
              onChange={(e) => setLatencyInput(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] px-3 rounded-lg border border-slate-300 font-mono text-sm tabular-nums text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </label>

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-xs font-mono text-slate-500">{saveFeedback ?? ''}</span>
            <button
              type="submit"
              disabled={savingManifest || !isOnline}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:bg-slate-400 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              Save Configuration
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 bg-slate-950 text-slate-100 rounded-xl p-6 space-y-5 border border-slate-800">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-blue-400" />
              <h2 className="text-sm font-semibold">Quick Maintenance Inspection Output</h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {diagnostics?.platform ?? 'linux'}
            </span>
          </div>

          <div>
            <p className="text-xs font-mono text-slate-400 mb-1.5">
              $ {diagnostics?.commandOutputs.portsCommand ?? 'lsof -iTCP -sTCP:LISTEN -n -P'}
            </p>
            <pre className="p-3.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-40 leading-relaxed">
              {diagnostics?.commandOutputs.portsRaw ?? 'Run Port & Process Check to inspect live listeners.'}
            </pre>
          </div>

          <div>
            <p className="text-xs font-mono text-slate-400 mb-1.5">
              $ {diagnostics?.commandOutputs.processesCommand ?? "ps aux | grep -E 'python|node'"}
            </p>
            <pre className="p-3.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 overflow-x-auto max-h-40 leading-relaxed">
              {diagnostics?.commandOutputs.processesRaw ?? 'Awaiting process table sample.'}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
};
