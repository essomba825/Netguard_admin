import React from 'react';
import {
  AlertTriangle,
  Users,
  CheckCircle2,
  Clock,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Zap,
  Server,
  MessageSquare,
  Wrench
} from 'lucide-react';
import { Incident, POPNode, Customer, Technician, NetworkMetrics } from '../types/telecom';

interface DashboardViewProps {
  metrics: NetworkMetrics;
  incidents: Incident[];
  popNodes: POPNode[];
  customers: Customer[];
  technicians: Technician[];
  onSelectIncident: (incidentId: string) => void;
  onNavigateTab: (tab: string) => void;
  onOpenSimulateModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  incidents,
  popNodes,
  technicians,
  onSelectIncident,
  onNavigateTab,
  onOpenSimulateModal
}) => {
  const activeIncidents = incidents.filter(inc => inc.stage !== 'RESOLVED');
  const criticalIncidents = activeIncidents.filter(inc => inc.severity === 'critical' || inc.severity === 'high');

  const getSeverityBadge = (severity: Incident['severity']) => {
    switch (severity) {
      case 'critical':
        return <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">Critique</span>;
      case 'high':
        return <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">Élevée</span>;
      case 'medium':
        return <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-yellow-50 text-yellow-800 border border-yellow-200">Moyenne</span>;
      default:
        return <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">Faible</span>;
    }
  };

  const getStageBadge = (stage: Incident['stage']) => {
    switch (stage) {
      case 'INTERVENTION_IN_PROGRESS':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">En cours</span>;
      case 'TECHNICIAN_ASSIGNED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">Technicien assigné</span>;
      case 'INCIDENT_CONFIRMED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">Panne confirmée</span>;
      case 'DIAGNOSTIC_RECEIVED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">Diagnostic reçu</span>;
      case 'RESOLVED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">Résolu</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">{stage}</span>;
    }
  };

  return (
    <div className="space-y-8">
      {/* KPI Row — 4 clean, breathable cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Disponibilité réseau</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{metrics.networkSlaPercent}%</div>
          <p className="text-xs text-slate-400">
            {metrics.networkSlaPercent >= 99.9 ? 'Objectif 99,9 % atteint' : 'Objectif : 99,9 %'}
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('investigation')}
          className="bg-white border border-slate-200/80 hover:border-amber-300 rounded-2xl p-5 space-y-2 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Incidents actifs</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{activeIncidents.length}</div>
          <p className="text-xs text-slate-400">
            {criticalIncidents.length} prioritaire{criticalIncidents.length > 1 ? 's' : ''}
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('monitoring')}
          className="bg-white border border-slate-200/80 hover:border-rose-300 rounded-2xl p-5 space-y-2 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Clients touchés</span>
            <Users className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{metrics.confirmedCount}</div>
          <p className="text-xs text-slate-400">
            {metrics.totalSubscribers > 0
              ? `${((metrics.confirmedCount / metrics.totalSubscribers) * 100).toFixed(1)} % des abonnés`
              : 'Aucun abonné'}
          </p>
        </div>

        <div
          onClick={() => onNavigateTab('technicians')}
          className="bg-white border border-slate-200/80 hover:border-sky-300 rounded-2xl p-5 space-y-2 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Techniciens</span>
            <Wrench className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {metrics.availableTechniciansCount}
            <span className="text-sm font-normal text-slate-400"> / {technicians.length}</span>
          </div>
          <p className="text-xs text-slate-400">
            {metrics.ongoingInterventionsCount} en intervention
          </p>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Incidents Stream */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Incidents en cours ({activeIncidents.length})
            </h2>
            <button
              onClick={() => onNavigateTab('investigation')}
              className="text-xs text-sky-600 hover:text-sky-700 flex items-center gap-1 cursor-pointer font-semibold"
            >
              <span>Tout voir</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeIncidents.length === 0 ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900">Aucun incident actif</h3>
              <p className="text-sm text-slate-500">
                L'ensemble des lignes et points d'accès fonctionne normalement.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeIncidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => onSelectIncident(inc.id)}
                  className="bg-white border border-slate-200/80 hover:border-sky-300 rounded-2xl p-5 cursor-pointer transition-all space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-slate-500">{inc.incidentNumber}</span>
                        {getSeverityBadge(inc.severity)}
                        {getStageBadge(inc.stage)}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">{inc.title}</h3>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectIncident(inc.id);
                      }}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Ouvrir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {inc.description && (
                    <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed">
                      {inc.description}
                    </p>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
                    <div className="flex items-center gap-4 flex-wrap">
                      <span>Point réseau : <strong className="text-slate-800">{inc.popNodeCode || 'N/A'}</strong></span>
                      <span>Clients : <strong className="text-rose-600">{inc.affectedCustomersCount}</strong></span>
                      <span>Technicien : <strong className="text-slate-800">{inc.assignedTechnicianName || 'Non assigné'}</strong></span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(inc.detectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Network Points & Actions */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm font-bold text-slate-900">Points réseau</h3>
              </div>
              <span className="text-xs text-slate-400">{popNodes.length} nœuds</span>
            </div>

            <div className="space-y-2.5">
              {popNodes.map((node) => {
                const isCritical = node.status === 'CRITICAL';
                const isDegraded = node.status === 'DEGRADED';
                return (
                  <div
                    key={node.id}
                    className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                      isCritical
                        ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                        : isDegraded
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-slate-50/80 border-slate-200/70 text-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isCritical ? 'bg-rose-600' : isDegraded ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        />
                        {node.code}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{node.name}</p>
                    </div>

                    <div className="text-right">
                      <div className="font-semibold text-slate-800">
                        {node.connectedSubscribers.toLocaleString()} clients
                      </div>
                      <span
                        className={`text-[10px] font-semibold ${
                          isCritical ? 'text-rose-700' : isDegraded ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {isCritical ? 'Critique' : isDegraded ? 'Dégradé' : 'Normal'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500">Actions rapides</h3>

            <div className="space-y-2">
              <button
                onClick={onOpenSimulateModal}
                className="w-full py-2.5 px-3.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-xl flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Simuler un incident
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => onNavigateTab('communication')}
                className="w-full py-2.5 px-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium rounded-xl flex items-center justify-between transition-colors cursor-pointer border border-slate-200/80"
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-sky-600" />
                  Informer les abonnés
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                onClick={() => onNavigateTab('map')}
                className="w-full py-2.5 px-3.5 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-medium rounded-xl flex items-center justify-between transition-colors cursor-pointer border border-slate-200/80"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-600" />
                  Carte des incidents
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
