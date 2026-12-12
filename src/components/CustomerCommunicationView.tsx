import React, { useState, useMemo } from 'react';
import {
  MessageSquare,
  MessageCircle,
  Mail,
  Bell,
  Send,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Radio,
  Users,
  Search,
  Check,
  Building2,
  User,
  ShieldAlert,
  Wrench,
  Smartphone,
  Link2,
  Layers,
  Cpu,
  RefreshCw,
  Zap,
  Filter,
  Info,
  ArrowLeft
} from 'lucide-react';
import { Incident, CustomerNotification, Customer } from '../types/telecom';
import { NetGuardAdminApi } from '../utils/netguardApi';

interface CustomerCommunicationViewProps {
  incidents: Incident[];
  notifications: CustomerNotification[];
  customers: Customer[];
  onNavigateTab?: (tab: string) => void;
  onSendBroadcast: (
    incidentId: string,
    channel: 'SMS' | 'WhatsApp' | 'Email' | 'App Push',
    message: string,
    audience: 'ALL' | 'B2B' | 'B2C'
  ) => Promise<void>;
}

export const CustomerCommunicationView: React.FC<CustomerCommunicationViewProps> = ({
  incidents,
  notifications,
  customers,
  onSendBroadcast,
  onNavigateTab
}) => {
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(incidents[0]?.id || '');
  const [viewMode, setViewMode] = useState<'per_incident' | 'correlated_clusters'>('per_incident');
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [targetAudience, setTargetAudience] = useState<'all' | 'b2b' | 'b2c'>('all');
  const [channel, setChannel] = useState<'SMS' | 'WhatsApp' | 'Email' | 'App Push'>('SMS');
  const [messageText, setMessageText] = useState<string>('');
  const [draftingAi, setDraftingAi] = useState(false);
  const [aiDraftError, setAiDraftError] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastError, setBroadcastError] = useState('');

  // Active selected incident
  const activeIncident = useMemo(() => {
    return incidents.find((i) => i.id === selectedIncidentId) || incidents[0];
  }, [incidents, selectedIncidentId]);
  const affectedCustomers = useMemo(
    () => customers.filter((customer) => customer.activeIncidentId === activeIncident?.id),
    [customers, activeIncident]
  );

  // Filtered incidents list
  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const matchesSearch =
        inc.incidentNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        inc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        inc.regionName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (inc.popNodeCode && inc.popNodeCode.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesSeverity =
        severityFilter === 'all' ||
        (severityFilter === 'critical' && (inc.severity === 'critical' || inc.severity === 'high')) ||
        (severityFilter === 'in_progress' && (inc.stage === 'INTERVENTION_IN_PROGRESS' || inc.stage === 'TECHNICIAN_ASSIGNED'));

      return matchesSearch && matchesSeverity;
    });
  }, [incidents, searchQuery, severityFilter]);

  // Group notifications strictly by Incident ID
  const notificationsByIncident = useMemo(() => {
    const map = new Map<string, CustomerNotification[]>();
    incidents.forEach((inc) => {
      map.set(inc.id, []);
    });
    notifications.forEach((notif) => {
      const list = map.get(notif.incidentId) || [];
      list.push(notif);
      map.set(notif.incidentId, list);
    });
    return map;
  }, [incidents, notifications]);

  // Active incident notifications
  const activeIncidentNotifications = useMemo(() => {
    if (!activeIncident) return [];
    return notificationsByIncident.get(activeIncident.id) || [];
  }, [activeIncident, notificationsByIncident]);

  // Automatic Correlation Engine: Group incidents by region / POP node cluster
  const correlatedClusters = useMemo(() => {
    const clusters: Array<{
      id: string;
      regionName: string;
      nodeCodes: string[];
      incidents: Incident[];
      totalImpacted: number;
      correlationReason: string;
    }> = [];

    // Group by the real region name reported by the backend
    const regionMap = new Map<string, Incident[]>();
    incidents.forEach((inc) => {
      const key = inc.regionName || 'Zone non renseignée';
      const list = regionMap.get(key) || [];
      list.push(inc);
      regionMap.set(key, list);
    });

    regionMap.forEach((incList, regionKey) => {
      const nodes = Array.from(new Set(incList.map((i) => i.popNodeCode || 'POP-UNKNOWN')));
      const totalImpacted = incList.reduce((sum, i) => sum + i.affectedCustomersCount, 0);

      clusters.push({
        id: `cluster-${regionKey.toLowerCase().replace(/\s+/g, '-')}`,
        regionName: regionKey,
        nodeCodes: nodes,
        incidents: incList,
        totalImpacted,
        correlationReason: incList.length > 1
          ? `Corrélation spatiale & interconnexion POP (${nodes.join(', ')}) — ${incList.length} pannes simultanées sur le même tronçon`
          : `Incident isolé sur la zone ${regionKey}`
      });
    });

    return clusters;
  }, [incidents]);

  // Calculate segment numbers for active incident
  const totalImpacted = affectedCustomers.length;
  const b2bCount = affectedCustomers.filter((customer) => customer.planType === 'ENTERPRISE').length;
  const b2cCount = affectedCustomers.filter((customer) => customer.planType !== 'ENTERPRISE').length;

  const currentAudienceCount =
    targetAudience === 'all' ? totalImpacted : targetAudience === 'b2b' ? b2bCount : b2cCount;
  const audienceValue = targetAudience === 'all' ? 'ALL' : targetAudience === 'b2b' ? 'B2B' : 'B2C';

  // Helper to format category labels in French
  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'FIBER_CUT':
        return 'Coupure Câble Fibre';
      case 'EQUIPMENT_FAILURE':
        return 'Panne Équipement / OLT';
      case 'POWER_OUTAGE':
        return 'Défaut Alimentation / GE';
      case 'OPTICAL_ATTENUATION':
        return 'Atténuation Signal';
      default:
        return 'Incident Réseau';
    }
  };

  // Helper for stage formatting
  const getStageBadge = (stage: string) => {
    switch (stage) {
      case 'INTERVENTION_IN_PROGRESS':
        return <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold text-[10px] border border-blue-200">Intervention Terrain</span>;
      case 'TECHNICIAN_ASSIGNED':
        return <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold text-[10px] border border-amber-200">Technicien En Route</span>;
      case 'INCIDENT_CONFIRMED':
        return <span className="px-2 py-0.5 bg-red-100 text-red-800 rounded font-semibold text-[10px] border border-red-200">Incident Confirmé</span>;
      case 'RESOLVED':
        return <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold text-[10px] border border-emerald-200">Rétabli</span>;
      default:
        return <span className="px-2 py-0.5 bg-slate-100 text-slate-800 rounded font-semibold text-[10px] border border-slate-200">Diagnostic</span>;
    }
  };

  // Channel helper configuration
  const channelConfig = {
    SMS: { label: 'SMS', icon: Smartphone, activeBg: 'bg-blue-600 text-white border-blue-600', iconColor: 'text-blue-600', previewBg: 'bg-blue-600/20 text-blue-100 border-blue-500/30' },
    WhatsApp: { label: 'WhatsApp', icon: MessageCircle, activeBg: 'bg-emerald-600 text-white border-emerald-600', iconColor: 'text-emerald-600', previewBg: 'bg-emerald-600/20 text-emerald-100 border-emerald-500/30' },
    Email: { label: 'Email', icon: Mail, activeBg: 'bg-indigo-600 text-white border-indigo-600', iconColor: 'text-indigo-600', previewBg: 'bg-indigo-600/20 text-indigo-100 border-indigo-500/30' },
    'App Push': { label: 'App Push', icon: Bell, activeBg: 'bg-amber-600 text-white border-amber-600', iconColor: 'text-amber-600', previewBg: 'bg-amber-600/20 text-amber-100 border-amber-500/30' },
  };

  // Apply predefined scenario template with active incident context
  const applyScenarioTemplate = (scenarioType: 'initial' | 'update' | 'restored' | 'maintenance') => {
    if (!activeIncident) return;

    const num = activeIncident.incidentNumber;
    const region = activeIncident.regionName || 'votre zone';

    switch (scenarioType) {
      case 'initial':
        setMessageText(
          `Avis NetGuard [${num}] : Un problème de connexion est signalé dans le secteur ${region}. Les vérifications sont en cours. Nous communiquerons une mise à jour dès que les informations seront confirmées.`
        );
        break;
      case 'update':
        setMessageText(
          `Mise à jour NetGuard [${num}] : Le suivi du problème dans le secteur ${region} se poursuit. Aucune heure de rétablissement n'est confirmée pour le moment. Merci de votre patience.`
        );
        break;
      case 'restored':
        setMessageText(['RESOLVED', 'CLOSED'].includes(activeIncident.stage)
          ? `Avis NetGuard [${num}] : L'incident réseau du secteur ${region} est marqué comme résolu. Si votre connexion ne fonctionne toujours pas, signalez-le à votre opérateur.`
          : `Mise à jour NetGuard [${num}] : Le rétablissement du service dans le secteur ${region} est en cours de vérification. Nous confirmerons la résolution après les contrôles.`
        );
        break;
      case 'maintenance':
        setMessageText(
          `Avis NetGuard [Maintenance] : Une opération réseau est à planifier dans le secteur ${region}. Ajoutez la date, les horaires et les perturbations prévues après confirmation avant de diffuser cet avis.`
        );
        break;
    }
  };

  const handleAiDraft = async () => {
    if (!activeIncident) return;
    setDraftingAi(true);
    setAiDraftError('');
    try {
      const channelMap = {
        SMS: 'SMS',
        WhatsApp: 'WHATSAPP',
        Email: 'EMAIL',
        'App Push': 'APP_PUSH'
      } as const;
      const response = await NetGuardAdminApi.draftNotification({
        incidentTitle: activeIncident.title,
        incidentNumber: activeIncident.incidentNumber,
        stage: activeIncident.stage,
        region: activeIncident.regionName,
        etaMinutes: 45,
        channel: channelMap[channel]
      });
      setMessageText(response.draft);
    } catch (error) {
      setAiDraftError(error instanceof Error ? error.message : 'Gemini ne peut pas rédiger ce message.');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncidentId || !messageText.trim() || sendingBroadcast) return;

    setSendingBroadcast(true);
    setSentSuccess(false);
    setBroadcastError('');
    try {
      await onSendBroadcast(
        selectedIncidentId,
        channel,
        messageText.trim(),
        audienceValue
      );
      setSentSuccess(true);
      setTimeout(() => setSentSuccess(false), 5000);
    } catch (error) {
      setBroadcastError(error instanceof Error ? error.message : 'La diffusion a échoué.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  // Broadcast to all correlated incidents in a cluster
  const handleCorrelatedClusterBroadcast = async (clusterIncidents: Incident[]) => {
    if (!messageText.trim() || sendingBroadcast) return;
    setSendingBroadcast(true);
    setSentSuccess(false);
    setBroadcastError('');
    try {
      await Promise.all(clusterIncidents.map((inc) =>
        onSendBroadcast(
          inc.id,
          channel,
          messageText.trim(),
          audienceValue
        )
      ));
      setSentSuccess(true);
      setTimeout(() => setSentSuccess(false), 5000);
    } catch (error) {
      setBroadcastError(error instanceof Error ? error.message : 'La diffusion du groupe a échoué.');
    } finally {
      setSendingBroadcast(false);
    }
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

      {/* Header Banner */}
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-3.5 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 sm:p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">Communication Abonnés & Messages par Panne</h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              Gestion des messages regroupés par incident, diffusion multi-canal (SMS / WhatsApp / Email / Push) et corrélation spatiale.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <div className="px-2.5 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200/80 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 sm:gap-2">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <Radio className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">Passerelle Multi-Canal Active</span>
          </div>

          <div className="px-2.5 py-1.5 bg-indigo-50 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">Corrélation IA Opérationnelle</span>
          </div>
        </div>
      </div>

      {sentSuccess && (
        <div role="status" className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>Demande de diffusion enregistrée. Consultez l’historique pour suivre le statut de livraison.</span>
        </div>
      )}
      {broadcastError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
          Échec de la diffusion : {broadcastError}
        </div>
      )}
      {aiDraftError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          Génération du message indisponible : {aiDraftError}
        </div>
      )}

      {/* Mode Switcher Tabs & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-100 p-1.5 sm:p-2 rounded-xl border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('per_incident')}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center sm:justify-start gap-2 ${
              viewMode === 'per_incident'
                ? 'bg-white text-blue-600 shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="truncate">Regroupement par Panne</span>
            <span className="ml-auto sm:ml-1 px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[10px] shrink-0">
              {incidents.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('correlated_clusters')}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center sm:justify-start gap-2 ${
              viewMode === 'correlated_clusters'
                ? 'bg-white text-indigo-600 shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Link2 className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="truncate">Pannes Corrélées & Globale</span>
            <span className="ml-auto sm:ml-1 px-1.5 py-0.5 bg-indigo-100 text-indigo-800 rounded-full text-[10px] shrink-0">
              {correlatedClusters.length}
            </span>
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrer N° incident, zone, POP..."
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setSeverityFilter('all')}
              className={`flex-1 sm:flex-initial px-3 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                severityFilter === 'all' ? 'bg-slate-900 text-white font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tous
            </button>
            <button
              type="button"
              onClick={() => setSeverityFilter('critical')}
              className={`flex-1 sm:flex-initial px-3 py-1 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                severityFilter === 'critical' ? 'bg-red-600 text-white font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Critique
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW MODE 1: REGROUPEMENT PAR PANNE (INDIVIDUEL & MESSAGES ASSOCIÉS)        */}
      {/* ========================================================================= */}
      {viewMode === 'per_incident' && (
        <div className="space-y-6">
          {/* SECTION 1: SELECTION DE LA PANNE AVEC NBRE DE MESSAGES REGROUPÉS */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs shadow-xs">1</span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Pannes Réseau & Historique des Messages par Panne
                  </h3>
                  <p className="text-xs text-slate-500">Chaque panne regroupe ses propres communications et diffusions d'avis</p>
                </div>
              </div>

              <div className="text-xs text-slate-500">
                Sélectionnez une panne ci-dessous pour voir ses messages ou diffuser un nouvel avis.
              </div>
            </div>

            {/* Incidents Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredIncidents.map((inc) => {
                const isSelected = inc.id === (activeIncident?.id || '');
                const incidentNotifs = notificationsByIncident.get(inc.id) || [];
                const lastNotif = incidentNotifs[incidentNotifs.length - 1];

                // Check if this incident has correlation with others
                const isCorrelated = incidents.some(other => other.id !== inc.id && other.popNodeCode === inc.popNodeCode);

                return (
                  <div
                    key={inc.id}
                    onClick={() => {
                      setSelectedIncidentId(inc.id);
                      setMessageText('');
                    }}
                    className={`p-4 rounded-xl border transition-all cursor-pointer relative flex flex-col justify-between ${
                      isSelected
                        ? 'bg-blue-50/70 border-blue-600 shadow-sm ring-2 ring-blue-600/20'
                        : 'bg-slate-50/60 hover:bg-slate-100/80 border-slate-200'
                    }`}
                  >
                    <div>
                      {/* Top Bar inside card */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                          }`}>
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs">
                            {inc.incidentNumber}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          {isCorrelated && (
                            <span className="px-1.5 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-bold rounded flex items-center gap-1 border border-indigo-200" title="Panne corrélée avec d'autres équipements de la même zone">
                              <Link2 className="w-3 h-3 text-indigo-600" />
                              <span>Corrélée</span>
                            </span>
                          )}

                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            inc.severity === 'critical'
                              ? 'bg-red-100 text-red-800 border border-red-200'
                              : inc.severity === 'high'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-slate-200 text-slate-800'
                          }`}>
                            {inc.severity}
                          </span>
                        </div>
                      </div>

                      <h4 className="text-xs font-bold text-slate-900 line-clamp-2 mb-2 leading-snug">
                        {inc.title}
                      </h4>

                      <div className="space-y-1.5 text-[11px] text-slate-600 mb-3">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Type de panne :</span>
                          <strong className="text-slate-800 font-medium">{getCategoryLabel(inc.category)}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Nœud / OLT :</span>
                          <span className="font-mono font-bold text-blue-700">{inc.popNodeCode || 'N/A'}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Statut :</span>
                          {getStageBadge(inc.stage)}
                        </div>
                      </div>
                    </div>

                    {/* Footer of card showing message count for THIS outage */}
                    <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1 text-slate-700 font-bold">
                        <Users className="w-3.5 h-3.5 text-blue-600" />
                        <span>{inc.affectedCustomersCount} abonnés</span>
                      </span>

                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                        incidentNotifs.length > 0
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-200 text-slate-600'
                      }`}>
                        <MessageSquare className="w-3 h-3" />
                        <span>{incidentNotifs.length} message(s)</span>
                      </span>
                    </div>

                    {/* Last message snippet if exists */}
                    {lastNotif && (
                      <div className="mt-2 pt-2 border-t border-slate-200/60 text-[10px] text-slate-500 truncate">
                        <span className="font-semibold text-slate-700">Dernier envoi ({lastNotif.channel}) :</span> "{lastNotif.messageBody}"
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* DOSSIER DE LA PANNE SÉLECTIONNÉE */}
            {activeIncident && (
              <div className="relative bg-slate-950 text-slate-100 rounded-2xl p-5 sm:p-6 border border-slate-800/90 shadow-xl shadow-slate-950/40 overflow-hidden space-y-5 mt-4 transition-all duration-300">
                {/* Decorative Top Accent Glow */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-amber-500 opacity-90"></div>

                {/* Header Section */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-3 bg-amber-500/10 border border-amber-500/25 text-amber-400 rounded-xl shrink-0 shadow-xs">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-blue-400 bg-blue-950/80 border border-blue-800/80 px-2.5 py-0.5 rounded-md tracking-wide shadow-2xs">
                          {activeIncident.incidentNumber}
                        </span>
                        <h4 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                          {activeIncident.title}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>Secteur : <strong className="text-slate-200 font-semibold">{activeIncident.regionName}</strong></span>
                        <span className="text-slate-600">•</span>
                        <span>OLT / Nœud : <strong className="text-blue-300 font-mono font-bold">{activeIncident.popNodeCode}</strong></span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-center">
                    <span className="inline-flex items-center gap-1.5 text-xs bg-slate-900 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-xl shadow-2xs">
                      <Wrench className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Technicien :</span>
                      <strong className="text-emerald-400 font-semibold">{activeIncident.assignedTechnicianName || 'Équipe de garde'}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs bg-blue-950/70 border border-blue-800/70 text-blue-200 px-3 py-1.5 rounded-xl font-bold shadow-2xs">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>{activeIncidentNotifications.length} message(s) enregistré(s)</span>
                    </span>
                  </div>
                </div>

                {/* Grid details: 3 Columns */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* 1. Diagnostic */}
                  <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800/90 shadow-inner space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-2">
                        <Cpu className="w-3.5 h-3.5 text-blue-400" />
                        <span>Diagnostic & Cause Probable</span>
                      </div>
                      <p className="text-slate-200 font-medium leading-relaxed">
                        {activeIncident.probableCause}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-800/60 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">Score Confiance IA</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold font-mono text-[11px]">
                        <Sparkles className="w-3 h-3 text-emerald-400" />
                        {(activeIncident.aiConfidenceScore * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  {/* 2. Impact Client & Segmentation */}
                  <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800/90 shadow-inner space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-2">
                        <Users className="w-3.5 h-3.5 text-amber-400" />
                        <span>Impact Client & Segmentation</span>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                          <span className="flex items-center gap-1.5 text-slate-300 text-xs">
                            <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>Abonnés B2B Entreprises :</span>
                          </span>
                          <strong className="text-amber-300 font-extrabold text-xs">{b2bCount} comptes</strong>
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800/60">
                          <span className="flex items-center gap-1.5 text-slate-300 text-xs">
                            <User className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span>Abonnés Résidentiels B2C :</span>
                          </span>
                          <strong className="text-blue-300 font-extrabold text-xs">{b2cCount} foyers</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. Recommandation FAI */}
                  <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800/90 shadow-inner space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-2">
                        <Zap className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Recommandation FAI</span>
                      </div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">
                        Diffuser un <span className="inline-block px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">SMS direct</span> aux abonnés B2C et un <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">message WhatsApp</span> d'assistance aux comptes B2B touchés par cette panne.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2 & 3: COMPOSITEUR + HISTORIQUE SPÉCIFIQUE À CETTE PANNE */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Form Composer (2 Cols) */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs shadow-xs">2</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Send className="w-4 h-4 text-blue-600" />
                      Rédiger & Diffuser un Message pour [{activeIncident?.incidentNumber}]
                    </h3>
                    <p className="text-xs text-slate-500">Personnalisez le message pour cette panne ou utilisez un modèle</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAiDraft}
                  disabled={draftingAi}
                  className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  <Sparkles className={`w-3.5 h-3.5 text-amber-600 ${draftingAi ? 'animate-spin' : ''}`} />
                  <span>{draftingAi ? 'Rédaction IA...' : 'Générer avec l\'IA'}</span>
                </button>
              </div>

              {/* Preset Scenario Buttons */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Modèles d'Avis Pré-définis pour cet Incident ({activeIncident?.incidentNumber}) :
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => applyScenarioTemplate('initial')}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all cursor-pointer hover:border-slate-300"
                  >
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Avis de Panne</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Notification initiale</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyScenarioTemplate('update')}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all cursor-pointer hover:border-slate-300"
                  >
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>Suivi Terrain</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Intervention avec ETR</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyScenarioTemplate('restored')}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all cursor-pointer hover:border-slate-300"
                  >
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Rétablissement</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Fin d'incident</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyScenarioTemplate('maintenance')}
                    className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition-all cursor-pointer hover:border-slate-300"
                  >
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Maintenance</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">Avis de travaux</p>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSend} className="space-y-4">
                {/* Target Audience Segmentation */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Targeting / Cible des Abonnés :
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setTargetAudience('all')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        targetAudience === 'all'
                          ? 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-2xs font-semibold ring-1 ring-blue-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>Tous les abonnés du secteur</span>
                        <span className="px-1.5 py-0.5 bg-blue-200 text-blue-900 rounded text-[10px] font-mono">{totalImpacted}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block mt-1">Couverture globale de la zone</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetAudience('b2b')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        targetAudience === 'b2b'
                          ? 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-2xs font-semibold ring-1 ring-blue-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-amber-600" />
                          Entreprises B2B
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded text-[10px] font-mono">{b2bCount}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block mt-1">Comptes avec engagement SLA</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetAudience('b2c')}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        targetAudience === 'b2c'
                          ? 'bg-blue-50/80 border-blue-600 text-blue-950 shadow-2xs font-semibold ring-1 ring-blue-600'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-600" />
                          Résidentiels B2C
                        </span>
                        <span className="px-1.5 py-0.5 bg-slate-200 text-slate-800 rounded text-[10px] font-mono">{b2cCount}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block mt-1">Abonnés grand public</span>
                    </button>
                  </div>
                </div>

                {/* Channels with representative icons */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Canal de Transmission :
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['SMS', 'WhatsApp', 'Email', 'App Push'] as const).map((chKey) => {
                      const cfg = channelConfig[chKey];
                      const Icon = cfg.icon;
                      const isSelected = channel === chKey;
                      return (
                        <button
                          key={chKey}
                          type="button"
                          onClick={() => setChannel(chKey)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border flex items-center justify-center gap-2 ${
                            isSelected
                              ? `${cfg.activeBg} shadow-2xs font-bold`
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-white' : cfg.iconColor}`} />
                          <span>{cfg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Message Area */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Texte du Message :
                  </label>

                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    rows={4}
                    required
                    placeholder="Saisissez le texte d'information aux abonnés ou choisissez un modèle rapide..."
                    className="w-full p-3.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 leading-relaxed shadow-2xs font-sans"
                  />

                  <div className="text-[11px] text-slate-500 flex items-center justify-between mt-1.5">
                    <span>Destinataires visés : <strong className="text-slate-900 font-bold">{currentAudienceCount} abonnés</strong></span>
                    <span>Longueur : <strong className="text-slate-900 font-bold">{messageText.length}</strong> caractères {channel === 'SMS' && `(~${Math.ceil(messageText.length / 160)} SMS)`}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!messageText.trim() || currentAudienceCount === 0 || sendingBroadcast}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {sendingBroadcast
                      ? 'Envoi en cours…'
                      : currentAudienceCount === 0
                        ? 'Aucun client affecté dans cette cible'
                        : `Lancer la Diffusion pour CETTE Panne (${currentAudienceCount} Abonnés Ciblés)`}
                  </span>
                </button>
              </form>
            </div>

            {/* Right Column: Smartphone Mockup + Dedicated Incident Message History */}
            <div className="space-y-6">
              {/* Smartphone Mockup */}
              <div className="bg-slate-900 text-white border border-slate-800 rounded-xl p-4 shadow-md space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-300">
                    <Smartphone className="w-4 h-4 text-blue-400" />
                    <span>Aperçu Réception Abonné</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1.5">
                    {channel === 'SMS' && <Smartphone className="w-3 h-3 text-blue-400" />}
                    {channel === 'WhatsApp' && <MessageCircle className="w-3 h-3 text-emerald-400" />}
                    {channel === 'Email' && <Mail className="w-3 h-3 text-indigo-400" />}
                    {channel === 'App Push' && <Bell className="w-3 h-3 text-amber-400" />}
                    <span>Canal : {channel}</span>
                  </span>
                </div>

                {/* Mobile Frame Simulation */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pb-1 border-b border-slate-900">
                    <span>Service Info FAI ({activeIncident?.incidentNumber})</span>
                    <span>Aujourd'hui</span>
                  </div>

                  <div className={`${channelConfig[channel].previewBg} p-3 rounded-lg text-xs leading-relaxed font-sans min-h-[90px]`}>
                    {messageText.trim() ? (
                      messageText
                    ) : (
                      <span className="text-slate-500 italic">
                        Le message apparaîtra ici en temps réel pendant la saisie...
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* MESSAGES DE CETTE PANNE UNUNIQUEMENT */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-blue-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Messages de la Panne [{activeIncident?.incidentNumber}]
                    </h3>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full border border-blue-200">
                    {activeIncidentNotifications.length} envoi(s)
                  </span>
                </div>

                {activeIncidentNotifications.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                    <MessageSquare className="w-6 h-6 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-700">Aucun message envoyé pour cette panne</p>
                    <p className="text-[11px] text-slate-400">Utilisez le formulaire ci-contre pour rédiger et diffuser le premier avis d'incident aux abonnés.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {activeIncidentNotifications.map((notif) => {
                      const cfg = channelConfig[notif.channel];
                      const Icon = cfg ? cfg.icon : Smartphone;
                      return (
                        <div
                          key={notif.id}
                          className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 bg-slate-200 text-slate-800 font-mono font-bold text-[10px] rounded flex items-center gap-1.5">
                              <Icon className={`w-3.5 h-3.5 ${cfg ? cfg.iconColor : 'text-blue-600'}`} />
                              <span>{notif.channel}</span>
                            </span>
                            <span className="text-emerald-700 font-mono text-[10px] uppercase font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Délivré
                            </span>
                          </div>

                          <p className="text-slate-700 text-[11px] leading-relaxed italic bg-white p-2.5 rounded-lg border border-slate-200/60">
                            "{notif.messageBody}"
                          </p>

                          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200">
                            <span>Destinataire : {notif.recipientContact}</span>
                            <span>{new Date(notif.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW MODE 2: CORRÉLATION & INCIDENTS GLOBAUX (CLUSTER DE PANNES)          */}
      {/* ========================================================================= */}
      {viewMode === 'correlated_clusters' && (
        <div className="space-y-6">
          <div className="bg-indigo-900 text-white rounded-xl p-5 border border-indigo-800 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-400/30">
                  <Zap className="w-5 h-5 text-indigo-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Moteur de Corrélation & Pannes Globales</h3>
                  <p className="text-xs text-indigo-200 mt-0.5">
                    L'IA regroupe automatiquement les pannes partageant la même zone géographique, la même artère fibre ou le même OLT central.
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 bg-indigo-800/80 text-indigo-200 text-xs font-mono font-bold rounded-lg border border-indigo-700">
                {correlatedClusters.length} Cluster(s) Identifié(s)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {correlatedClusters.map((cluster) => {
              const totalClusterNotifs = cluster.incidents.reduce((sum, inc) => {
                return sum + (notificationsByIncident.get(inc.id)?.length || 0);
              }, 0);

              return (
                <div
                  key={cluster.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4 hover:border-indigo-300 transition-all"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 font-bold text-xs rounded border border-indigo-200">
                          Region {cluster.regionName}
                        </span>
                        <span className="text-xs font-mono text-slate-500 font-bold">
                          {cluster.incidents.length} panne(s) corrélée(s)
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-2">
                        Pannes Corrélées sur le secteur {cluster.regionName}
                      </h4>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-blue-600 block">
                        {cluster.totalImpacted} abonnés
                      </span>
                      <span className="text-[10px] text-slate-500">au total dans le cluster</span>
                    </div>
                  </div>

                  {/* Correlation explanation */}
                  <div className="p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-lg text-xs text-indigo-900 flex items-start gap-2">
                    <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold">Analyse Corrélation IA : </strong>
                      <span>{cluster.correlationReason}</span>
                    </div>
                  </div>

                  {/* Incident items in cluster */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                      Incidents Inclus dans cette Corrélation :
                    </span>
                    {cluster.incidents.map((inc) => {
                      const incNotifs = notificationsByIncident.get(inc.id) || [];
                      return (
                        <div
                          key={inc.id}
                          className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900">{inc.incidentNumber}</span>
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 bg-slate-200 text-slate-800 rounded">
                                {inc.severity}
                              </span>
                            </div>
                            <p className="text-slate-600 font-medium text-[11px] mt-0.5 truncate max-w-[280px]">
                              {inc.title}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-slate-900 font-bold block">{inc.affectedCustomersCount} abonnés</span>
                            <span className="text-[10px] text-blue-600 font-semibold">{incNotifs.length} msg(s)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Global Cluster Broadcast Button */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-medium">
                      {totalClusterNotifs} message(s) diffusés au total
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIncidentId(cluster.incidents[0].id);
                        setViewMode('per_incident');
                      }}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Gérer & Diffuser sur ce Cluster</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
