import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { BarChart3, TrendingUp, Clock, ShieldCheck, AlertTriangle, Users, ArrowLeft } from 'lucide-react';
import { Incident, NetworkMetrics, POPNode } from '../types/telecom';

interface AnalyticsViewProps {
  metrics: NetworkMetrics;
  popNodes: POPNode[];
  incidents: Incident[];
  onNavigateTab?: (tab: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ metrics, popNodes, incidents, onNavigateTab }) => {
  const resolvedIncidents = incidents.filter((inc) => inc.resolvedAt);

  // Incident distribution by category, derived from live incident data
  const categoryBuckets = new Map<string, { count: number; totalMttr: number; resolved: number }>();
  incidents.forEach((inc) => {
    const bucket = categoryBuckets.get(inc.category) || { count: 0, totalMttr: 0, resolved: 0 };
    bucket.count += 1;
    if (inc.resolvedAt) {
      const durationMs = new Date(inc.resolvedAt).getTime() - new Date(inc.detectedAt).getTime();
      if (Number.isFinite(durationMs) && durationMs >= 0) {
        bucket.totalMttr += durationMs / 60000;
        bucket.resolved += 1;
      }
    }
    categoryBuckets.set(inc.category, bucket);
  });

  const incidentCategoryData = Array.from(categoryBuckets.entries()).map(([category, bucket]) => ({
    category,
    count: bucket.count,
    avgMttrMin: bucket.resolved > 0 ? Math.round(bucket.totalMttr / bucket.resolved) : 0,
  }));

  const topCategory = [...incidentCategoryData].sort((a, b) => b.count - a.count)[0];
  const topCategoryShare =
    topCategory && incidents.length > 0 ? Math.round((topCategory.count / incidents.length) * 100) : 0;

  // MTTR daily trend, computed from resolved incidents only
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const trendBuckets = new Map<string, { totalMttr: number; count: number }>();
  resolvedIncidents.forEach((inc) => {
    if (!inc.resolvedAt) return;
    const resolvedDate = new Date(inc.resolvedAt);
    if (Number.isNaN(resolvedDate.getTime())) return;
    const durationMs = resolvedDate.getTime() - new Date(inc.detectedAt).getTime();
    if (!Number.isFinite(durationMs) || durationMs < 0) return;
    const day = dayLabels[resolvedDate.getDay()];
    const bucket = trendBuckets.get(day) || { totalMttr: 0, count: 0 };
    bucket.totalMttr += durationMs / 60000;
    bucket.count += 1;
    trendBuckets.set(day, bucket);
  });

  const mttrTrendData = dayLabels
    .filter((day) => trendBuckets.has(day))
    .map((day) => {
      const bucket = trendBuckets.get(day)!;
      return {
        day,
        mttrMinutes: Math.round(bucket.totalMttr / bucket.count),
        incidents: bucket.count,
      };
    });

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const totalIncidents30d = incidents.filter((inc) => {
    const detected = new Date(inc.detectedAt).getTime();
    return Number.isFinite(detected) && detected >= thirtyDaysAgo;
  }).length;

  const resolutionRate = incidents.length > 0 ? (resolvedIncidents.length / incidents.length) * 100 : 0;

  const popNodeImpactData = popNodes.map((node) => ({
    name: node.code,
    subscribers: node.connectedSubscribers,
    status: node.status,
  }));

  const COLORS = ['#f43f5e', '#f59e0b', '#06b6d4', '#10b981', '#8b5cf6'];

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
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Telecom Operational Analytics & SLA Reports</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Historical incident trends, Mean Time to Resolve (MTTR), SLA compliance, and root cause distributions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1.5 bg-slate-100/90 border border-slate-200/80 rounded-xl text-xs text-slate-700 font-mono shadow-2xs">
            SLA Compliance: <strong className="text-emerald-600 font-bold">{metrics.networkSlaPercent}%</strong>
          </span>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-300">
          <span className="text-xs text-slate-500 font-medium block mb-1">Total Incidents (30d)</span>
          <div className="text-2xl font-bold text-slate-900">{totalIncidents30d}</div>
          <span className="text-[11px] text-emerald-600 flex items-center gap-1 mt-1 font-semibold">
            <TrendingUp className="w-3 h-3" /> Sur les 30 derniers jours
          </span>
        </div>

        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-300">
          <span className="text-xs text-slate-500 font-medium block mb-1">Mean Time to Resolve (MTTR)</span>
          <div className="text-2xl font-bold text-blue-600">{metrics.averageMttrMinutes.toFixed(1)} <span className="text-xs text-slate-500 font-normal">mins</span></div>
          <span className="text-[11px] text-blue-600 mt-1 block font-semibold">Target: &lt; 60 mins</span>
        </div>

        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-300">
          <span className="text-xs text-slate-500 font-medium block mb-1">Top Root Cause</span>
          <div className="text-lg font-bold text-amber-800">{topCategory?.category ?? '—'}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">{topCategory ? `${topCategoryShare}% of total events` : 'Aucun incident enregistré'}</span>
        </div>

        <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-300">
          <span className="text-xs text-slate-500 font-medium block mb-1">Taux de résolution</span>
          <div className="text-2xl font-bold text-emerald-600">{resolutionRate.toFixed(1)}%</div>
          <span className="text-[11px] text-slate-500 mt-1 block">{resolvedIncidents.length}/{incidents.length} incidents résolus</span>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Incident Root Cause Categories */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Incidents by Category & Frequency
          </h3>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incidentCategoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '12px', color: '#0f172a' }}
                />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} name="Incident Count" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: MTTR Weekly Trend */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            Mean Time To Resolve (MTTR) Daily Trend (Minutes)
          </h3>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mttrTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', fontSize: '12px', color: '#0f172a' }}
                />
                <Line type="monotone" dataKey="mttrMinutes" stroke="#10b981" strokeWidth={2} name="MTTR (mins)" dot={{ fill: '#10b981', r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
