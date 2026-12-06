import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldAlert,
  Zap,
  Send,
  Users,
  Server,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  Smartphone,
  Check,
  Wrench,
  Clock,
  ArrowLeft,
  Activity,
  MapPin,
  Search,
  Truck,
  FileText,
  CheckCircle,
  BarChart3,
  Gauge,
  Radio,
  Building2,
  RefreshCw,
  WifiOff,
  Signal,
  ArrowRight,
  CircleDot,
  HardDrive,
  Cable,
  MessageSquare,
  UserCircle2,
  History,
  ChevronDown,
  Filter,
  MoreHorizontal,
  Phone
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid
} from 'recharts';
import { Incident, IncidentStage, Technician, Customer, POPNode, NetworkMetrics } from '../types/telecom';

interface IncidentInvestigationViewProps {
  incidents: Incident[];
  selectedIncidentId: string;
  onSelectIncident: (id: string) => void;
  technicians: Technician[];
  customers: Customer[];
  popNodes: POPNode[];
  metrics: NetworkMetrics;
  onUpdateStage: (incidentId: string, newStage: IncidentStage) => void;
  onUpdateStatus: (
    incidentId: string,
    status: 'CONFIRMED' | 'EN_ROUTE' | 'ON_SITE' | 'IN_PROGRESS' | 'RESOLVED',
    note?: string
  ) => void;
  onAssignTechnician: (incidentId: string, techId: string) => void;
  onAddNote: (incidentId: string, note: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenManualUpdateModal?: () => void;
}

type WorkbenchTab = 'otdr' | 'ai_root' | 'pipeline' | 'subscribers' | 'tech_notes';
type MainMode = 'diagnostic' | 'pop_supervision' | 'otdr_lab';

const severityConfig = {
  critical: { color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-200', dot: 'bg-red-500', label: 'CRITIQUE' },
  high: { color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500', label: 'HAUTE' },
  medium: { color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', dot: 'bg-blue-500', label: 'MOYENNE' },
  low: { color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200', dot: 'bg-slate-400', label: 'FAIBLE' },
};

const stageMeta: Record<IncidentStage, { label: string; icon: React.ReactNode }> = {
  NO_SIGNAL_DETECTED: { label: 'Signal Interrompu', icon: <WifiOff className="w-3.5 h-3.5" /> },
  POSSIBLE_ISSUE_DETECTED: { label: 'Détection Télémesure', icon: <Activity className="w-3.5 h-3.5" /> },
  DIAGNOSTIC_RECEIVED: { label: 'Diagnostic Réceptionné', icon: <FileText className="w-3.5 h-3.5" /> },
  INCIDENT_CONFIRMED: { label: 'Incident Confirmé', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
  TECHNICIAN_ASSIGNED: { label: 'Technicien Affecté', icon: <UserCircle2 className="w-3.5 h-3.5" /> },
  INTERVENTION_IN_PROGRESS: { label: 'Intervention en Cours', icon: <Wrench className="w-3.5 h-3.5" /> },
  RESOLVED: { label: 'Résolu', icon: <CheckCircle className="w-3.5 h-3.5" /> },
};

interface OtdrPoint {
  km: number;
  dbm: number;
  label: string;
}

// No fabricated OTDR trace: the chart is populated only from real acquisitions.
const otdrData: OtdrPoint[] = [];

export const IncidentInvestigationView: React.FC<IncidentInvestigationViewProps> = ({
  incidents,
  selectedIncidentId,
  onSelectIncident,
  technicians,
  customers,
  popNodes,
  metrics,
  onUpdateStage,
  onUpdateStatus,
  onAssignTechnician,
  onAddNote,
  onNavigateTab,
  onOpenManualUpdateModal,
}) => {
  const [mainMode, setMainMode] = useState<MainMode>('diagnostic');
  const [activeWorkbenchTab, setActiveWorkbenchTab] = useState<WorkbenchTab>('otdr');
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'critical' | 'high' | 'medium' | 'low'>('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  const [runningAiDiagnosis, setRunningAiDiagnosis] = useState(false);
  const [aiDiagnosisResult, setAiDiagnosisResult] = useState<{
    rootCauseAnalysis?: string;
    estimatedRepairMinutes?: number;
    recommendedTechnicianSkills?: string[];
    confidenceScore?: number;
  } | null>(null);
  const [directSmsText, setDirectSmsText] = useState('');
  const [newNoteText, setNewNoteText] = useState('');

  const activeIncident = useMemo(
    () => incidents.find((inc) => inc.id === selectedIncidentId) || incidents[0],
    [incidents, selectedIncidentId]
  );
  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || customers[0],
    [customers, selectedCustomerId]
  );

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        inc.incidentNumber.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.popNodeCode?.toLowerCase().includes(q) ||
        inc.regionName.toLowerCase().includes(q);
      const matchesSeverity = severityFilter === 'ALL' || inc.severity === severityFilter;
      return matchesSearch && matchesSeverity;
    });
  }, [incidents, searchQuery, severityFilter]);

  const currentStageIndex = activeIncident
    ? Object.keys(stageMeta).indexOf(activeIncident.stage)
    : 0;

  const handleRunAiDiagnosis = async () => {
    if (!activeIncident || runningAiDiagnosis) return;
    setRunningAiDiagnosis(true);
    setAiDiagnosisResult(null);
    try {
      const response = await fetch('/api/ai/analyze-incident', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeIncident.title,
          description: activeIncident.description,
          category: activeIncident.category,
          opticalDbm: activeCustomer?.lastOpticalPowerDbm ?? 0,
          pingMs: activeCustomer?.lastPingMs ?? 0,
          packetLoss: activeCustomer?.packetLossPercentage ?? 0,
          affectedCount: activeIncident.affectedCustomersCount,
          popNodeCode: activeIncident.popNodeCode,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setAiDiagnosisResult(data);
      setActiveWorkbenchTab('ai_root');
    } catch (err) {
      console.error('AI diagnosis failed:', err);
      // Pas de simulation : on laisse l'utilisateur voir l'erreur via l'état
    } finally {
      setRunningAiDiagnosis(false);
    }
  };

  const handleSendDirectSms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!directSmsText.trim() || !activeIncident) return;
    // Action réelle uniquement — pas de setTimeout factice
    onAddNote(activeIncident.id, `[SMS → ${activeCustomer?.fullName}] ${directSmsText.trim()}`);
    setDirectSmsText('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim() || !activeIncident) return;
    onAddNote(activeIncident.id, newNoteText.trim());
    setNewNoteText('');
  };

  // Field status shortcuts: same endpoint as the technician app.
  const statusActions: {
    status: 'CONFIRMED' | 'EN_ROUTE' | 'ON_SITE' | 'IN_PROGRESS' | 'RESOLVED';
    label: string;
    icon: React.ReactNode;
    tone: string;
  }[] = [
    { status: 'CONFIRMED', label: 'Confirmer', icon: <AlertTriangle className="w-3.5 h-3.5" />, tone: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
    { status: 'EN_ROUTE', label: 'En route', icon: <Truck className="w-3.5 h-3.5" />, tone: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100' },
    { status: 'ON_SITE', label: 'Sur site', icon: <MapPin className="w-3.5 h-3.5" />, tone: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100' },
    { status: 'IN_PROGRESS', label: 'Réparation', icon: <Wrench className="w-3.5 h-3.5" />, tone: 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100' },
    { status: 'RESOLVED', label: 'Résolue', icon: <CheckCircle className="w-3.5 h-3.5" />, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' },
  ];

  const assignmentStatusMatches = (incident: Incident, status: string) => {
    if (status === 'CONFIRMED') return incident.stage === 'INCIDENT_CONFIRMED';
    if (status === 'EN_ROUTE') return incident.assignmentStatus === 'EN_ROUTE';
    if (status === 'ON_SITE') return incident.assignmentStatus === 'ON_SITE';
    if (status === 'IN_PROGRESS') return incident.assignmentStatus === 'IN_PROGRESS';
    return incident.stage === 'RESOLVED';
  };

  const stagesList = Object.entries(stageMeta) as [IncidentStage, { label: string; icon: React.ReactNode }][];

  // ─── Sub-components ─────────────────────────────────────────────────────

  const KpiCard = ({
    icon: Icon,
    label,
    value,
    sub,
    tone = 'slate',
  }: {
    icon: any;
    label: string;
    value: string;
    sub?: string;
    tone?: 'slate' | 'emerald' | 'amber' | 'blue' | 'red';
  }) => {
    const toneMap = {
      slate: 'text-slate-300 bg-slate-900/80 border-slate-800/90 hover:border-slate-700',
      emerald: 'text-emerald-400 bg-emerald-950/30 border-emerald-500/25 hover:border-emerald-500/40',
      amber: 'text-amber-400 bg-amber-950/30 border-amber-500/25 hover:border-amber-500/40',
      blue: 'text-blue-400 bg-blue-950/30 border-blue-500/25 hover:border-blue-500/40',
      red: 'text-red-400 bg-red-950/30 border-red-500/25 hover:border-red-500/40',
    };
    return (
      <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs shadow-2xs transition-all ${toneMap[tone]}`}>
        <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75 truncate">{label}</div>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xs font-bold font-mono text-slate-100">{value}</span>
            {sub && <span className="text-[10px] opacity-70 truncate font-normal">{sub}</span>}
          </div>
        </div>
      </div>
    );
  };

  const SectionTitle = ({ children, icon: Icon }: { children: React.ReactNode; icon?: any }) => (
    <div className="flex items-center gap-2 mb-4">
      {Icon && <Icon className="w-4 h-4 text-slate-400" />}
      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">{children}</h3>
    </div>
  );

  // ─── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* ===== HEADER NOC ================================================= */}
      <header className="bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-3 pb-4 space-y-3">
          {/* Breadcrumb Navigation Return */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 hover:bg-blue-600/90 text-slate-300 hover:text-white border border-slate-800 hover:border-blue-500/50 text-[11px] font-semibold transition-all cursor-pointer shadow-2xs group"
              title="Retour à la Carte SIG Réseau"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-blue-400 group-hover:text-white transition-transform group-hover:-translate-x-0.5" />
              <span>Retour à la Carte SIG Réseau</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-600 shadow-lg shadow-blue-900/30 shrink-0">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-lg font-bold tracking-tight">Poste de Diagnostic NOC</h1>
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Opérationnel
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Supervision réseau, télémétrie optique et gestion des équipes terrain
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800">
              {[
                { key: 'diagnostic' as MainMode, label: 'Diagnostic', icon: Activity },
                { key: 'pop_supervision' as MainMode, label: 'Supervision POP', icon: Server },
                { key: 'otdr_lab' as MainMode, label: 'Réflectométrie', icon: BarChart3 },
              ].map((m) => (
                <button
                  key={m.key}
                  onClick={() => setMainMode(m.key)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    mainMode === m.key
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* KPI Bar */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 grid grid-cols-2 md:grid-cols-4 gap-2">
            <KpiCard icon={Gauge} label="SLA Réseau" value={`${metrics.networkSlaPercent}%`} tone="emerald" />
            <KpiCard icon={AlertTriangle} label="Pannes Actives" value={`${metrics.activeIncidentsCount}`} sub="Incidents en cours" tone="amber" />
            <KpiCard icon={Truck} label="Interventions" value={`${metrics.ongoingInterventionsCount}`} sub="Techniciens dépêchés" tone="blue" />
            <KpiCard icon={Clock} label="MTTR Cible" value={`${metrics.averageMttrMinutes} min`} tone="slate" />
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* MODE 1: DIAGNOSTIC                                                */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {mainMode === 'diagnostic' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* ── LEFT: Incident Queue ───────────────────────────────────── */}
            <aside className="xl:col-span-4 space-y-4">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-blue-600" />
                    <h2 className="text-sm font-bold text-slate-900">File des Incidents</h2>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    {filteredIncidents.length}
                  </span>
                </div>

                <div className="p-3 space-y-3 border-b border-slate-100 bg-slate-50/50">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Rechercher N°, POP, région..."
                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['ALL', 'critical', 'high', 'medium', 'low'] as const).map((sev) => (
                      <button
                        key={sev}
                        onClick={() => setSeverityFilter(sev)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer ${
                          severityFilter === sev
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-500 border border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {sev === 'ALL' ? 'Tous' : sev.charAt(0).toUpperCase() + sev.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-[700px] overflow-y-auto">
                  {filteredIncidents.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs">
                      Aucun incident ne correspond aux critères.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredIncidents.map((inc) => {
                        const isSelected = inc.id === activeIncident?.id;
                        const cfg = severityConfig[inc.severity] || severityConfig.low;
                        return (
                          <button
                            key={inc.id}
                            onClick={() => onSelectIncident(inc.id)}
                            className={`w-full text-left p-4 transition-all cursor-pointer relative group ${
                              isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-1 self-stretch rounded-full ${isSelected ? 'bg-blue-600' : cfg.dot} shrink-0`} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="font-mono text-[11px] font-bold text-slate-700">{inc.incidentNumber}</span>
                                  <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
                                    {cfg.label}
                                  </span>
                                </div>
                                <h3 className="font-semibold text-slate-900 text-xs truncate pr-4">{inc.title}</h3>
                                <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{inc.description}</p>
                                <div className="flex items-center justify-between mt-2">
                                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    {inc.popNodeCode || inc.regionName}
                                  </span>
                                  <span className="text-[11px] font-semibold text-red-600 flex items-center gap-1">
                                    <Users className="w-3 h-3" />
                                    {inc.affectedCustomersCount}
                                  </span>
                                </div>
                              </div>
                              <ChevronRight className={`w-4 h-4 shrink-0 transition-opacity ${isSelected ? 'text-blue-600 opacity-100' : 'opacity-0 group-hover:opacity-40 text-slate-400'}`} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </aside>

            {/* ── RIGHT: Workspace ───────────────────────────────────────── */}
            <section className="xl:col-span-8 space-y-4">
              {activeIncident && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
                  {/* Incident Header */}
                  <div className="px-6 py-5 border-b border-slate-100">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {activeIncident.incidentNumber}
                          </span>
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                            severityConfig[activeIncident.severity].bg
                          } ${severityConfig[activeIncident.severity].color} ${
                            severityConfig[activeIncident.severity].border
                          }`}>
                            {severityConfig[activeIncident.severity].label}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            POP {activeIncident.popNodeCode} · {activeIncident.regionName}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-slate-900 leading-tight">{activeIncident.title}</h2>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{activeIncident.description}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {onOpenManualUpdateModal && (
                          <button
                            onClick={onOpenManualUpdateModal}
                            className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-2 transition-all cursor-pointer"
                            title="Mettre à jour le statut manuellement (copie-coller WhatsApp ou capture d'écran)"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Mise à jour WhatsApp / Image</span>
                          </button>
                        )}
                        <button
                          onClick={handleRunAiDiagnosis}
                          disabled={runningAiDiagnosis}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-2 shadow-sm"
                        >
                          <Sparkles className={`w-3.5 h-3.5 ${runningAiDiagnosis ? 'animate-spin' : ''}`} />
                          {runningAiDiagnosis ? 'Analyse...' : 'Diagnostic IA'}
                        </button>
                        <button
                          onClick={() => onNavigateTab('communication')}
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-2"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Alerte
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="px-6 border-b border-slate-100">
                    <div className="flex items-center gap-1 -mb-px overflow-x-auto">
                      {[
                        { id: 'otdr' as WorkbenchTab, label: 'Télémesure OTDR', icon: BarChart3 },
                        { id: 'ai_root' as WorkbenchTab, label: 'Analyse IA', icon: Sparkles, badge: aiDiagnosisResult ? 1 : 0 },
                        { id: 'pipeline' as WorkbenchTab, label: 'Cycle de vie', icon: Activity },
                        { id: 'subscribers' as WorkbenchTab, label: `Abonnés (${activeIncident.affectedCustomersCount})`, icon: Users },
                        { id: 'tech_notes' as WorkbenchTab, label: 'Journal NOC', icon: FileText },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveWorkbenchTab(tab.id)}
                          className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                            activeWorkbenchTab === tab.id
                              ? 'border-blue-600 text-blue-700'
                              : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <tab.icon className="w-3.5 h-3.5" />
                          {tab.label}
                          {tab.badge ? (
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tab Content */}
                  <div className="px-6 py-6 bg-slate-50/30">
                    <AnimatePresence mode="wait">
                      {/* ── OTDR ─────────────────────────────────────────── */}
                      {activeWorkbenchTab === 'otdr' && (
                        <motion.div
                          key="otdr"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-4"
                        >
                          <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Cable className="w-4 h-4 text-blue-400" />
                                <span className="text-xs font-bold text-slate-200">Réflectométrie OTDR — 1550 nm</span>
                              </div>
                              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                Télémétrie Active
                              </span>
                            </div>
                            <div className="p-4 h-72 relative">
                              {otdrData.length === 0 && (
                                <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                                  Aucune mesure OTDR disponible pour cet incident.
                                </div>
                              )}
                              <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={otdrData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                                  <defs>
                                    <linearGradient id="otdrGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.02} />
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                  <XAxis dataKey="km" stroke="#475569" tick={{ fontSize: 11, fill: '#64748b' }} unit=" km" />
                                  <YAxis stroke="#475569" tick={{ fontSize: 11, fill: '#64748b' }} domain={[-50, -10]} unit=" dBm" />
                                  <Tooltip
                                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#e2e8f0', borderRadius: '8px', fontSize: '11px' }}
                                    formatter={(val: any) => [`${val} dBm`, 'Puissance']}
                                    labelFormatter={(label: any) => `Distance : ${label} km`}
                                  />
                                  <Area type="monotone" dataKey="dbm" stroke="#60a5fa" strokeWidth={2} fill="url(#otdrGrad)" dot={{ r: 3, fill: '#60a5fa', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#fff', stroke: '#60a5fa', strokeWidth: 2 }} />
                                </AreaChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            {[
                              { label: 'Niveau Rx', value: activeCustomer ? `${activeCustomer.lastOpticalPowerDbm} dBm` : '—', status: 'Télémétrie CPE', tone: 'text-red-600' },
                              { label: 'Latence Ping', value: activeCustomer ? `${activeCustomer.lastPingMs} ms` : '—', status: 'Télémétrie CPE', tone: 'text-amber-600' },
                              { label: 'Perte de paquets', value: activeCustomer ? `${activeCustomer.packetLossPercentage}%` : '—', status: 'Télémétrie CPE', tone: 'text-emerald-600' },
                              { label: 'Statut Abonné', value: activeCustomer ? activeCustomer.status : '—', status: 'Dernière remontée', tone: 'text-red-600' },
                            ].map((m) => (
                              <div key={m.label} className="bg-white p-3 rounded-xl border border-slate-200">
                                <div className="text-[11px] text-slate-500 mb-1">{m.label}</div>
                                <div className={`text-sm font-mono font-bold ${m.tone}`}>{m.value}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{m.status}</div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* ── AI Root ──────────────────────────────────────── */}
                      {activeWorkbenchTab === 'ai_root' && (
                        <motion.div
                          key="ai_root"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                        >
                          {aiDiagnosisResult ? (
                            <div className="max-w-3xl">
                              <div className="bg-white rounded-xl border border-amber-200 shadow-sm overflow-hidden">
                                <div className="px-5 py-4 border-b border-amber-100 bg-amber-50/30 flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <div className="p-2 bg-amber-500 rounded-lg">
                                      <Sparkles className="w-4 h-4 text-white" />
                                    </div>
                                    <div>
                                      <h3 className="text-sm font-bold text-slate-900">Rapport d'analyse IA</h3>
                                      <p className="text-[11px] text-slate-500">Moteur de corrélation NOC</p>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <div className="text-lg font-bold font-mono text-amber-700">
                                      {aiDiagnosisResult.confidenceScore ?? '—'}%
                                    </div>
                                    <div className="text-[10px] text-slate-500 uppercase font-bold">Confiance</div>
                                  </div>
                                </div>
                                <div className="p-5 space-y-4">
                                  <div>
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Diagnostic</div>
                                    <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                                      {aiDiagnosisResult.rootCauseAnalysis}
                                    </p>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">MTTR Estimé</div>
                                      <div className="text-sm font-mono font-bold text-slate-900">
                                        {aiDiagnosisResult.estimatedRepairMinutes} minutes
                                      </div>
                                    </div>
                                    <div>
                                      <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Compétences requises</div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {aiDiagnosisResult.recommendedTechnicianSkills?.map((skill, i) => (
                                          <span key={i} className="px-2 py-1 bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-md border border-slate-200">
                                            {skill}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="pt-2 flex justify-end border-t border-slate-100">
                                    <button
                                      onClick={() => {
                                        if (aiDiagnosisResult.rootCauseAnalysis) {
                                          onAddNote(activeIncident.id, `[IA] ${aiDiagnosisResult.rootCauseAnalysis}`);
                                          setActiveWorkbenchTab('tech_notes');
                                        }
                                      }}
                                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-2"
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      Transférer au journal
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center py-16 text-center">
                              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                                <Sparkles className="w-5 h-5 text-slate-400" />
                              </div>
                              <h3 className="text-sm font-bold text-slate-800">Aucune analyse disponible</h3>
                              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                                Lancez l'analyse IA pour corréler les données de télémétrie et déterminer la cause racine.
                              </p>
                              <button
                                onClick={handleRunAiDiagnosis}
                                disabled={runningAiDiagnosis}
                                className="mt-4 px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                              >
                                {runningAiDiagnosis ? 'Analyse en cours...' : 'Lancer l\'analyse'}
                              </button>
                            </div>
                          )}
                        </motion.div>
                      )}

                      {/* ── Pipeline ─────────────────────────────────────── */}
                      {activeWorkbenchTab === 'pipeline' && (
                        <motion.div
                          key="pipeline"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <SectionTitle icon={Activity}>Progression du traitement</SectionTitle>
                            <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                              {stageMeta[activeIncident.stage]?.label ?? activeIncident.stage}
                            </span>
                          </div>

                          <div className="relative">
                            {/* Connector line */}
                            <div className="absolute top-5 left-0 right-0 h-0.5 bg-slate-200 hidden lg:block" />
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 relative">
                              {stagesList.map(([key, meta], idx) => {
                                const isPast = idx < currentStageIndex;
                                const isCurrent = idx === currentStageIndex;
                                const isFuture = idx > currentStageIndex;
                                return (
                                  <button
                                    key={key}
                                    onClick={() => onUpdateStage(activeIncident.id, key)}
                                    className={`relative flex flex-col items-center text-center p-3 rounded-xl border transition-all cursor-pointer group ${
                                      isCurrent
                                        ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-900/10'
                                        : isPast
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                                        : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                                    }`}
                                  >
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 border-2 ${
                                      isCurrent
                                        ? 'bg-white border-white text-blue-600'
                                        : isPast
                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                        : 'bg-white border-slate-300 text-slate-400 group-hover:border-slate-400'
                                    }`}>
                                      {isPast ? <Check className="w-4 h-4" /> : meta.icon}
                                    </div>
                                    <span className="text-[10px] font-bold leading-tight">{meta.label}</span>
                                    {isCurrent && (
                                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-blue-400 rounded-full animate-ping" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {/* ── Subscribers ──────────────────────────────────── */}
                      {activeWorkbenchTab === 'subscribers' && (
                        <motion.div
                          key="subscribers"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-4"
                        >
                          <div className="flex items-center justify-between">
                            <SectionTitle icon={Users}>Abonnés impactés</SectionTitle>
                            <select
                              value={selectedCustomerId}
                              onChange={(e) => setSelectedCustomerId(e.target.value)}
                              className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 font-semibold focus:outline-none focus:border-blue-500"
                            >
                              {customers.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.accountNumber} — {c.fullName}
                                </option>
                              ))}
                            </select>
                          </div>

                          {activeCustomer && (
                            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                              <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
                                    <UserCircle2 className="w-5 h-5 text-slate-500" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                        {activeCustomer.accountNumber}
                                      </span>
                                      <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                        {activeCustomer.planType}
                                      </span>
                                    </div>
                                    <h4 className="font-bold text-slate-900 text-sm mt-0.5">{activeCustomer.fullName}</h4>
                                    <p className="text-[11px] text-slate-500">{activeCustomer.address}</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-[10px] text-slate-500">CPE Serial</div>
                                  <div className="text-xs font-mono font-semibold text-slate-700">{activeCustomer.cpeSerialNumber}</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
                                {[
                                  { label: 'Puissance Rx', value: `${activeCustomer.lastOpticalPowerDbm} dBm`, alert: true },
                                  { label: 'Ping', value: 'Timeout', alert: true },
                                  { label: 'Perte paquets', value: `${activeCustomer.packetLossPercentage}%`, alert: true },
                                ].map((m) => (
                                  <div key={m.label} className="px-4 py-3 text-center">
                                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{m.label}</div>
                                    <div className={`text-sm font-mono font-bold mt-1 ${m.alert ? 'text-red-600' : 'text-slate-900'}`}>
                                      {m.value}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="p-5 bg-slate-50/50">
                                <form onSubmit={handleSendDirectSms} className="flex gap-2">
                                  <div className="flex-1 relative">
                                    <Smartphone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                                    <input
                                      type="text"
                                      value={directSmsText}
                                      onChange={(e) => setDirectSmsText(e.target.value)}
                                      placeholder="Message SMS à l'abonné..."
                                      className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                                    />
                                  </div>
                                  <button
                                    type="submit"
                                    disabled={!directSmsText.trim()}
                                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    SMS
                                  </button>
                                </form>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}

                      {/* ── Tech Notes ───────────────────────────────────── */}
                      {activeWorkbenchTab === 'tech_notes' && (
                        <motion.div
                          key="tech_notes"
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.15 }}
                          className="space-y-4"
                        >
                          {/* Assignment */}
                          <div className="bg-white rounded-xl border border-slate-200 p-5">
                            <SectionTitle icon={Wrench}>Affectation terrain</SectionTitle>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              <select
                                value={activeIncident.assignedTechnicianId || ''}
                                onChange={(e) => onAssignTechnician(activeIncident.id, e.target.value)}
                                className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                              >
                                <option value="">— Sélectionner un technicien —</option>
                                {technicians.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name} · {t.status} · {t.assignedVehicle}
                                  </option>
                                ))}
                              </select>
                              {activeIncident.assignedTechnicianName && (() => {
                                const assignedTech = technicians.find((t) => t.id === activeIncident.assignedTechnicianId);
                                const avatarSrc = assignedTech?.avatarUrl || '/avatar.png';
                                return (
                                  <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg">
                                    <img
                                      src={avatarSrc}
                                      alt={activeIncident.assignedTechnicianName}
                                      onError={(e) => { (e.target as HTMLImageElement).src = '/avatar.png'; }}
                                      className="w-7 h-7 rounded-full object-cover border border-blue-300 shrink-0"
                                    />
                                    <div className="flex flex-col">
                                      <span className="text-[10px] text-blue-600 font-semibold uppercase tracking-wider">Technicien Assigné</span>
                                      <span className="text-xs font-bold text-blue-900">{activeIncident.assignedTechnicianName}</span>
                                      {activeIncident.assignmentStatus && (
                                        <span className="text-[10px] font-mono text-blue-700">
                                          Terrain: {activeIncident.assignmentStatus}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>

                          {/* Field status — same actions as the technician app */}
                          <div className="bg-white rounded-xl border border-slate-200 p-5">
                            <SectionTitle icon={Activity}>État de la panne</SectionTitle>
                            <div className="flex flex-wrap gap-2">
                              {statusActions.map((action) => {
                                const isActive = assignmentStatusMatches(activeIncident, action.status);
                                return (
                                  <button
                                    key={action.status}
                                    type="button"
                                    onClick={() => onUpdateStatus(activeIncident.id, action.status)}
                                    className={`min-h-[40px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                      isActive
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : action.tone
                                    }`}
                                  >
                                    {action.icon}
                                    <span>{action.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="mt-3 text-[11px] text-slate-500">
                              Chaque changement est synchronisé avec le technicien et tracé dans la conversation.
                            </p>
                          </div>

                          {/* Shared NOC <-> field conversation */}
                          <div className="bg-white rounded-xl border border-slate-200 p-5">
                            <SectionTitle icon={MessageSquare}>Conversation terrain</SectionTitle>
                            <div className="space-y-2 max-h-72 overflow-y-auto mb-4 pr-1">
                              {activeIncident.nocMessages.length === 0 ? (
                                <div className="text-center py-8 text-slate-400 text-xs">
                                  Aucun message. Écrivez une consigne au technicien ci-dessous.
                                </div>
                              ) : (
                                activeIncident.nocMessages.map((msg) => {
                                  const isTech = msg.sender === 'TECH';
                                  const isSystem = msg.sender === 'SYSTEM';
                                  if (isSystem) {
                                    return (
                                      <div key={msg.id} className="text-center my-1">
                                        <span className="inline-block px-3 py-1 bg-slate-100 text-slate-600 text-[11px] rounded-full border border-slate-200">
                                          {msg.text}
                                        </span>
                                      </div>
                                    );
                                  }
                                  return (
                                    <div key={msg.id} className={`flex flex-col ${isTech ? 'items-start' : 'items-end'}`}>
                                      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 mb-1">
                                        <span>{msg.senderName}</span>
                                        <span>&bull;</span>
                                        <span>
                                          {new Date(msg.timestamp).toLocaleTimeString('fr-FR', {
                                            hour: '2-digit',
                                            minute: '2-digit'
                                          })}
                                        </span>
                                      </div>
                                      <div
                                        className={`max-w-[85%] p-3 rounded-xl text-xs leading-relaxed ${
                                          isTech
                                            ? 'bg-slate-100 text-slate-900 border border-slate-200 rounded-tl-none'
                                            : 'bg-blue-600 text-white rounded-tr-none'
                                        }`}
                                      >
                                        <p>{msg.text}</p>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                            <form onSubmit={handleAddNote} className="flex gap-2">
                              <input
                                type="text"
                                value={newNoteText}
                                onChange={(e) => setNewNoteText(e.target.value)}
                                placeholder="Écrire au technicien..."
                                className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                              >
                                Envoyer
                              </button>
                            </form>
                          </div>

                          {/* Notes Journal */}
                          <div className="bg-white rounded-xl border border-slate-200 p-5">
                            <SectionTitle icon={History}>Journal d'intervention</SectionTitle>
                            <div className="space-y-2 max-h-64 overflow-y-auto mb-4 pr-1">
                              {activeIncident.internalNotes.length === 0 ? (
                                <div className="text-center py-8 text-slate-400 text-xs italic">
                                  Aucune note dans le journal.
                                </div>
                              ) : (
                                activeIncident.internalNotes.map((note, idx) => (
                                  <div key={idx} className="flex gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                    <p className="text-xs text-slate-700 leading-relaxed font-sans">{note}</p>
                                  </div>
                                ))
                              )}
                            </div>
                            <form onSubmit={handleAddNote} className="flex gap-2">
                              <input
                                type="text"
                                value={newNoteText}
                                onChange={(e) => setNewNoteText(e.target.value)}
                                placeholder="Ajouter une consigne ou observation..."
                                className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                              />
                              <button
                                type="submit"
                                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                              >
                                Ajouter
                              </button>
                            </form>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* MODE 2: POP SUPERVISION                                           */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {mainMode === 'pop_supervision' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Supervision des POP</h2>
                <p className="text-xs text-slate-500 mt-0.5">État des centraux optiques et charge réseau</p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600 bg-white px-3 py-1 rounded-lg border border-slate-200">
                {popNodes.length} nœuds
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {popNodes.map((pop) => {
                const popIncidents = incidents.filter((i) => i.popNodeId === pop.id && i.stage !== 'RESOLVED');
                const isDegraded = pop.status === 'DEGRADED' || pop.status === 'CRITICAL';
                return (
                  <div
                    key={pop.id}
                    className={`group bg-white rounded-xl border transition-all hover:shadow-md ${
                      isDegraded ? 'border-amber-300 shadow-amber-100' : 'border-slate-200'
                    }`}
                  >
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${isDegraded ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                          <span className="font-mono text-xs font-bold text-slate-700">{pop.code}</span>
                        </div>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          isDegraded ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {pop.status}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-sm mb-1">{pop.name}</h3>
                      <p className="text-[11px] text-slate-500 mb-4 line-clamp-2">{pop.address}</p>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-50">
                          <span className="text-slate-500">Abonnés</span>
                          <span className="font-mono font-semibold text-slate-900">{pop.connectedSubscribers.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-50">
                          <span className="text-slate-500">Capacité</span>
                          <span className="font-mono font-semibold text-slate-900">{pop.capacityGbps} Gbps</span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-500">Incidents</span>
                          <span className={`font-mono font-semibold ${popIncidents.length > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {popIncidents.length}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 rounded-b-xl">
                      <button
                        onClick={() => {
                          const inc = incidents.find((i) => i.popNodeId === pop.id);
                          if (inc) onSelectIncident(inc.id);
                          setMainMode('diagnostic');
                        }}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        Examiner
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* MODE 3: OTDR LAB                                                  */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {mainMode === 'otdr_lab' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 rounded-lg border border-blue-500/20">
                    <BarChart3 className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Analyseur OTDR — Ligne Fibre</h2>
                    <p className="text-xs text-slate-500">Laser 1310/1550 nm · Résolution 1 m</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 self-start sm:self-auto">
                  {otdrData.length > 0 ? '● Acquisition Active' : '○ Aucune acquisition'}
                </span>
              </div>

              <div className="p-6">
                <div className="h-80 w-full bg-slate-900 rounded-xl border border-slate-800 p-4 relative">
                  {otdrData.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
                      Aucune acquisition OTDR disponible. Lancez une mesure depuis le terrain.
                    </div>
                  )}
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={otdrData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="otdrLabGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="km" stroke="#475569" tick={{ fontSize: 11, fill: '#64748b' }} unit=" km" />
                      <YAxis stroke="#475569" tick={{ fontSize: 11, fill: '#64748b' }} domain={[-50, -10]} unit=" dBm" />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#020617', borderColor: '#1e293b', color: '#e2e8f0', borderRadius: '8px', fontSize: '11px' }}
                      />
                      <Area type="monotone" dataKey="dbm" stroke="#34d399" strokeWidth={2.5} fill="url(#otdrLabGrad)" dot={false} activeDot={{ r: 4, fill: '#34d399', stroke: '#fff', strokeWidth: 2 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                  {[
                    { label: 'Longueur d\'onde', value: '1550 nm' },
                    { label: 'Impulsion', value: '10 ns' },
                    { label: 'Plage dynamique', value: '32 dB' },
                    { label: 'Temps moyennage', value: '15 s' },
                  ].map((p) => (
                    <div key={p.label} className="bg-slate-900/50 border border-slate-800 rounded-lg p-3">
                      <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">{p.label}</div>
                      <div className="text-sm font-mono font-bold text-slate-200 mt-1">{p.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
};