import React, { useEffect, useState } from 'react';
import { Code2, Copy, Check, Download, Server, Database, Shield, ArrowLeft } from 'lucide-react';

interface DjangoModelsViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const DjangoModelsView: React.FC<DjangoModelsViewProps> = ({ onNavigateTab }) => {
  const [code, setCode] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/django-models')
      .then((res) => res.json())
      .then((data) => {
        if (data.code) {
          setCode(data.code);
        }
      })
      .catch((err) => console.error('Failed to load models.py:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'models.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Breadcrumb Navigation Return */}
      {onNavigateTab && (
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-slate-200/90 text-slate-700 hover:text-blue-600 hover:border-blue-300 text-xs font-semibold shadow-2xs hover:shadow-md transition-all cursor-pointer group"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-blue-500 group-hover:-translate-x-0.5 transition-transform" />
            <span>Retour à la Carte SIG Réseau</span>
          </button>
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Django Backend Architecture (`models.py`)</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Production ORM schema mapping POP Nodes, Subscribers, Incidents, Telemetry Diagnostics, Field Technicians, Interventions, and Multi-channel Notifications.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-blue-600" />}
            {copied ? 'Copied to Clipboard!' : 'Copy models.py'}
          </button>

          <button
            onClick={handleDownload}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download models.py
          </button>
        </div>
      </div>

      {/* Model Entities Legend Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs font-mono">
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-blue-600 block">POPNode</strong>
          <span className="text-[10px] text-slate-500">Central Offices</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-emerald-600 block">Customer</strong>
          <span className="text-[10px] text-slate-500">CPE Subscribers</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-red-600 block">Incident</strong>
          <span className="text-[10px] text-slate-500">Lifecycle Outages</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-amber-800 block">Technician</strong>
          <span className="text-[10px] text-slate-500">Field Engineers</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-purple-600 block">Intervention</strong>
          <span className="text-[10px] text-slate-500">Dispatch Tasks</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-blue-600 block">DiagnosticReport</strong>
          <span className="text-[10px] text-slate-500">Optical Telemetry</span>
        </div>
        <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 shadow-2xs">
          <strong className="text-emerald-600 block">CustomerNotif</strong>
          <span className="text-[10px] text-slate-500">SMS / WhatsApp</span>
        </div>
      </div>

      {/* Code Display Area */}
      <div className="bg-slate-900 border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="bg-slate-800/80 px-4 py-2 border-b border-slate-700 flex items-center justify-between text-xs text-slate-300 font-mono">
          <span>/models.py</span>
          <span>Python 3.11 / Django 4.2+ ORM</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs font-mono">
            Loading Django ORM models schema...
          </div>
        ) : (
          <pre className="p-5 text-xs text-slate-100 font-mono leading-relaxed overflow-x-auto selection:bg-blue-500 selection:text-white">
            <code>{code}</code>
          </pre>
        )}
      </div>
    </div>
  );
};
