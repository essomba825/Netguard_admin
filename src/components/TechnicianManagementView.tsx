import React, { useState } from 'react';
import {
  Wrench,
  Phone,
  Mail,
  MapPin,
  CheckCircle2,
  Clock,
  Send,
  AlertTriangle,
  UserCheck,
  Truck,
  Shield,
  ChevronRight,
  Sparkles,
  Radio,
  Users,
  ArrowLeft
} from 'lucide-react';
import { Technician, TechnicianStatus, Incident } from '../types/telecom';

interface TechnicianManagementViewProps {
  technicians: Technician[];
  incidents: Incident[];
  onAssignTechnician: (incidentId: string, techId: string) => void;
  onUpdateTechStatus: (techId: string, status: TechnicianStatus) => void;
  onSelectIncident: (incidentId: string) => void;
  onTriggerCinematicDemo?: (type: 'dispatched' | 'arrived' | 'busy') => void;
  onNavigateTab?: (tab: string) => void;
}

export const TechnicianManagementView: React.FC<TechnicianManagementViewProps> = ({
  technicians,
  incidents,
  onAssignTechnician,
  onUpdateTechStatus,
  onSelectIncident,
  onNavigateTab
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedTechForAssign, setSelectedTechForAssign] = useState<Technician | null>(null);
  const [assignIncidentId, setAssignIncidentId] = useState<string>('');

  const activeIncidentsList = incidents.filter((i) => i.stage !== 'RESOLVED');

  const filteredTechs = technicians.filter((tech) => {
    if (filterStatus === 'all') return true;
    return tech.status === filterStatus;
  });

  const getStatusBadge = (status: TechnicianStatus) => {
    switch (status) {
      case 'available':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            Disponible
          </span>
        );
      case 'assigned':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-2 h-2 rounded-full bg-blue-600"></span>
            Assigné
          </span>
        );
      case 'traveling':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            En déplacement
          </span>
        );
      case 'on_site':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
            <span className="w-2 h-2 rounded-full bg-cyan-600"></span>
            Sur site
          </span>
        );
      case 'busy':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            <span className="w-2 h-2 rounded-full bg-red-600"></span>
            Occupé
          </span>
        );
      case 'offline':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-slate-400"></span>
            Hors ligne
          </span>
        );
    }
  };

  const handleConfirmAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTechForAssign || !assignIncidentId) return;
    onAssignTechnician(assignIncidentId, selectedTechForAssign.id);
    setSelectedTechForAssign(null);
    setAssignIncidentId('');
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
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Gestion & Affectation des Techniciens Terrain</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Coordination des équipes d'intervention, des techniciens fibre/soudure et des spécialistes énergie.
            </p>
          </div>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            Tous ({technicians.length})
          </button>
          <button
            onClick={() => setFilterStatus('available')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterStatus === 'available'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-emerald-700 hover:bg-slate-200'
            }`}
          >
            Disponibles ({technicians.filter((t) => t.status === 'available').length})
          </button>
          <button
            onClick={() => setFilterStatus('on_site')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterStatus === 'on_site'
                ? 'bg-cyan-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-cyan-800 hover:bg-slate-200'
            }`}
          >
            Sur site ({technicians.filter((t) => t.status === 'on_site').length})
          </button>
        </div>
      </div>

      {/* Technicians Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredTechs.map((tech) => (
          <div
            key={tech.id}
            className="bg-white/90 backdrop-blur-md border border-slate-200/80 hover:border-blue-400/50 rounded-2xl p-5 shadow-sm hover:shadow-xl hover:shadow-blue-500/10 hover:-translate-y-1 flex flex-col justify-between space-y-4 transition-all duration-300 group"
          >
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-slate-200/90 group-hover:border-blue-500/80 bg-slate-100 shrink-0 shadow-md group-hover:shadow-blue-500/20 transition-all duration-300">
                    <img
                      src={tech.avatarUrl || '/avatar.png'}
                      alt={tech.name}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/avatar.png';
                      }}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-blue-600 transition-colors">{tech.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="font-medium text-slate-700 truncate">{tech.assignedVehicle}</span>
                    </p>
                  </div>
                </div>
                {getStatusBadge(tech.status)}
              </div>

              {/* Contact & Location info */}
              <div className="text-xs text-slate-700 space-y-1.5 bg-slate-50/80 p-3 rounded-lg border border-slate-200/80">
                <div className="flex items-center gap-2">
                  <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="font-mono text-slate-800">{tech.phoneNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                  <span>Secteur : <strong className="text-slate-800">{tech.assignedRegion}</strong></span>
                </div>
              </div>

              {/* Skills Tags */}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Compétences Techniques
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {tech.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-0.5 bg-slate-100 text-slate-700 text-[11px] rounded-md border border-slate-200/80 font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Active Incident Assignment */}
              {tech.activeIncidentNumber && (
                <div className="p-3 bg-amber-50/90 border border-amber-200/90 rounded-lg text-xs space-y-1">
                  <span className="text-amber-900 font-semibold block">Incident Assigné :</span>
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="font-mono text-slate-900 font-bold bg-amber-100/80 px-2 py-0.5 rounded text-amber-950 border border-amber-200">
                      {tech.activeIncidentNumber}
                    </span>
                    {tech.activeIncidentId && (
                      <button
                        onClick={() => onSelectIncident(tech.activeIncidentId!)}
                        className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-xs font-semibold cursor-pointer"
                      >
                        Consulter <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              <select
                value={tech.status}
                onChange={(e) => onUpdateTechStatus(tech.id, e.target.value as TechnicianStatus)}
                className="w-full sm:w-auto px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
              >
                <option value="available">Rendre disponible</option>
                <option value="traveling">En déplacement</option>
                <option value="on_site">Placer sur site</option>
                <option value="busy">Déclarer occupé</option>
                <option value="offline">Mettre hors ligne</option>
              </select>

              <button
                onClick={() => setSelectedTechForAssign(tech)}
                className="w-full sm:w-auto px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Send className="w-3 h-3" />
                <span>Affecter / Dépêcher</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Assign Technician Modal */}
      {selectedTechForAssign && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-blue-600" />
              Affecter un Technicien à un Incident
            </h3>

            <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
              <img
                src={selectedTechForAssign.avatarUrl || '/avatar.png'}
                alt={selectedTechForAssign.name}
                onError={(e) => { (e.target as HTMLImageElement).src = '/avatar.png'; }}
                className="w-10 h-10 rounded-full object-cover border border-slate-300 shrink-0"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">{selectedTechForAssign.name}</p>
                <p className="text-[11px] text-slate-500">{selectedTechForAssign.assignedVehicle}</p>
              </div>
            </div>

            <form onSubmit={handleConfirmAssignment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sélectionner l'incident actif :
                </label>
                <select
                  value={assignIncidentId}
                  onChange={(e) => setAssignIncidentId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
                >
                  <option value="">-- Choisir un incident --</option>
                  {activeIncidentsList.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.incidentNumber} : {inc.title.substring(0, 45)}... ({inc.affectedCustomersCount} abonnés)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTechForAssign(null)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!assignIncidentId}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-xs rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Confirmer l'affectation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
