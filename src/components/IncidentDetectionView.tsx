import React, { useState } from 'react';
import {
  Zap,
  Sparkles,
  Layers,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Radio,
  FileSpreadsheet,
  Check,
  RotateCw,
  Cpu,
  Info
} from 'lucide-react';
import { AutoGroupResult, Incident } from '../types/telecom';

interface IncidentDetectionViewProps {
  groupedClusters: AutoGroupResult[];
  onConfirmCluster: (cluster: AutoGroupResult) => void;
  existingIncidents: Incident[];
  onSelectIncident: (incidentId: string) => void;
}

export const IncidentDetectionView: React.FC<IncidentDetectionViewProps> = ({
  groupedClusters,
  onConfirmCluster,
  existingIncidents,
  onSelectIncident
}) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);

  const handleRunGroupingEngine = () => {
    setAnalyzing(true);
    setTimeout(() => {
      setAnalyzing(false);
    }, 1200);
  };

  const handleConfirm = (cluster: AutoGroupResult) => {
    setConfirmedIds((prev) => [...prev, cluster.clusterId]);
    onConfirmCluster(cluster);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-5 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Intelligent Incident Classification & Correlation
            </h2>
            <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs font-mono font-bold rounded">
              AI Powered Engine
            </span>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Automated correlation engine analyzes incoming customer app telemetry, CPE optical loss spikes, and dying gasp alarms to group correlated issues and determine the scale of the outage.
          </p>
        </div>

        <button
          onClick={handleRunGroupingEngine}
          disabled={analyzing}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-xs flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
          {analyzing ? 'Re-analyzing Telemetry Stream...' : 'Run Correlator Scan'}
        </button>
      </div>

      {/* Scale Classification Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Isolated Customer Issue */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Level 1</span>
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">Isolated Customer Issue</h3>
          <p className="text-xs text-slate-600">
            Single subscriber CPE offline or high attenuation. Typically local drop cable, home router or power plug disconnect.
          </p>
          <div className="text-xs font-mono text-blue-600 font-semibold pt-1">
            Standard Dispatch / Self-Help
          </div>
        </div>

        {/* Card 2: Neighborhood / Regional Outage */}
        <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Level 2</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse"></span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">Neighborhood / Regional Outage</h3>
          <p className="text-xs text-slate-600">
            5 to 50 subscribers in close geographic proximity reporting simultaneous loss. Splitter, cabinet or localized branch cable cut.
          </p>
          <div className="text-xs font-mono text-amber-800 font-semibold pt-1">
            Auto-Grouped Master Incident
          </div>
        </div>

        {/* Card 3: Large-Scale Network Incident */}
        <div className="bg-red-50/50 border border-red-200 rounded-xl p-4 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-700 uppercase tracking-wider">Level 3</span>
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping"></span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">Large-Scale Network Incident</h3>
          <p className="text-xs text-slate-600">
            50+ subscribers across multiple PON ports or Central Offices. Core fiber trunk cut, OLT power outage, or backbone routing failure.
          </p>
          <div className="text-xs font-mono text-red-700 font-semibold pt-1">
            Priority Field Splicing & Bulk SMS
          </div>
        </div>
      </div>

      {/* Suggested Auto-Group Clusters requiring NOC operator approval */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Correlated Incoming Telemetry Clusters ({groupedClusters.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            AI Confidence Threshold: &gt; 80%
          </span>
        </div>

        <div className="space-y-4">
          {groupedClusters.map((cluster) => {
            const isConfirmed = confirmedIds.includes(cluster.clusterId);

            return (
              <div
                key={cluster.clusterId}
                className={`bg-white border rounded-xl p-5 shadow-2xs transition-all ${
                  isConfirmed
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 hover:border-blue-300'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold font-mono text-blue-600">
                        {cluster.clusterId.toUpperCase()}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {(cluster.confidenceScore * 100).toFixed(0)}% AI Match Confidence
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {cluster.affectedCount} Subscriber Reports Aggregated
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900">{cluster.title}</h4>
                    <p className="text-xs text-slate-600 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-600" />
                      <span>{cluster.region}</span>
                    </p>

                    <div className="mt-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <strong className="text-amber-800">Inferred Root Cause:</strong> {cluster.probableRootCause}
                    </div>
                  </div>

                  <div className="flex flex-col items-start md:items-end justify-between gap-3">
                    {isConfirmed ? (
                      <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-600" />
                        Confirmed & Master Incident Created
                      </span>
                    ) : (
                      <button
                        onClick={() => handleConfirm(cluster)}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Sparkles className="w-4 h-4" />
                        Confirm & Create Master Incident
                      </button>
                    )}

                    <span className="text-[11px] text-slate-500">
                      Suggested Action: {cluster.suggestedAction}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
