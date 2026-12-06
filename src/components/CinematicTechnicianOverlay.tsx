import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Truck,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  X,
  Navigation,
  ShieldAlert,
  Zap,
  Radio,
  Clock,
  Wrench,
  UserCheck
} from 'lucide-react';

export type CinematicEventType = 'dispatched' | 'arrived' | 'busy';

export interface CinematicEventData {
  type: CinematicEventType;
  technicianName: string;
  technicianAvatarUrl?: string;
  vehicle?: string;
  incidentNumber?: string;
  incidentTitle?: string;
  location?: string;
  timeEstimate?: string;
}

interface CinematicTechnicianOverlayProps {
  event: CinematicEventData | null;
  onClose: () => void;
  onViewIncident?: (incidentNumber: string) => void;
}

// Browser Web Audio API sound generator for cinematic feedback
const playCinematicSound = (type: CinematicEventType) => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (type === 'dispatched') {
      // Futuristic ascending chime
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === 'arrived') {
      // Target lock double chime
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(783.99, now + 0.15); // G5
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === 'busy') {
      // Tactical warning double buzz
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.setValueAtTime(140, now + 0.15);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  } catch (e) {
    // Audio silently fails if browser blocks autoplay
  }
};

export const CinematicTechnicianOverlay: React.FC<CinematicTechnicianOverlayProps> = ({
  event,
  onClose,
  onViewIncident
}) => {
  useEffect(() => {
    if (event) {
      playCinematicSound(event.type);

      // Auto dismiss after 6 seconds
      const timer = setTimeout(() => {
        onClose();
      }, 6500);

      return () => clearTimeout(timer);
    }
  }, [event]);

  if (!event) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md transition-all duration-300">
        {/* Modal Container */}
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative max-w-md w-full rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200/90 p-6 figma-modal-shadow text-slate-900 overflow-hidden"
        >
          {/* Top Status Bar with Glow */}
          <div
            className={`absolute top-0 left-0 right-0 h-1.5 ${
              event.type === 'dispatched'
                ? 'bg-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.6)]'
                : event.type === 'arrived'
                ? 'bg-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                : 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.6)]'
            }`}
          />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* EVENT TYPE 1: DISPATCHED */}
          {event.type === 'dispatched' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                    Ordre de Mission Transmis
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Technicien Déployé en Intervention
                  </h3>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Technicien :</span>
                  <div className="flex items-center gap-2">
                    <img
                      src={event.technicianAvatarUrl || '/avatar.png'}
                      alt={event.technicianName}
                      onError={(e) => { (e.target as HTMLImageElement).src = '/avatar.png'; }}
                      className="w-6 h-6 rounded-full object-cover border border-slate-300 shrink-0"
                    />
                    <strong className="text-slate-900 font-semibold">{event.technicianName}</strong>
                  </div>
                </div>

                {event.vehicle && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Véhicule :</span>
                    <span className="font-semibold text-slate-800">{event.vehicle}</span>
                  </div>
                )}

                {event.incidentNumber && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Code Incident :</span>
                    <strong className="text-blue-700 font-semibold">{event.incidentNumber}</strong>
                  </div>
                )}

                {event.location && (
                  <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200">
                    <span>Secteur Cible :</span>
                    <span className="text-slate-900 font-medium">{event.location}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span className="flex items-center gap-1.5 text-blue-600 font-medium">
                  <Navigation className="w-3.5 h-3.5" />
                  Navigation GPS active
                </span>
                <span className="font-medium text-slate-700">
                  {event.timeEstimate || 'Arrivée estimée ~15 mins'}
                </span>
              </div>
            </div>
          )}

          {/* EVENT TYPE 2: ARRIVED */}
          {event.type === 'arrived' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                    Point d'Intervention Atteint
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Arrivée Sur Site Confirmée
                  </h3>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Technicien sur place :</span>
                  <div className="flex items-center gap-2">
                    <img
                      src={event.technicianAvatarUrl || '/avatar.png'}
                      alt={event.technicianName}
                      onError={(e) => { (e.target as HTMLImageElement).src = '/avatar.png'; }}
                      className="w-6 h-6 rounded-full object-cover border border-slate-300 shrink-0"
                    />
                    <strong className="text-emerald-700 font-semibold">{event.technicianName}</strong>
                  </div>
                </div>

                {event.location && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Point Géographique :</span>
                    <span className="font-semibold text-slate-800">{event.location}</span>
                  </div>
                )}

                {event.incidentNumber && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>N° Incident :</span>
                    <strong className="text-slate-900 font-semibold">{event.incidentNumber}</strong>
                  </div>
                )}
              </div>

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Intervention physique et tests réflectométriques en cours.</span>
              </div>
            </div>
          )}

          {/* EVENT TYPE 3: ALREADY BUSY */}
          {event.type === 'busy' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    Unité Indisponible
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Technicien Déjà Engagé
                  </h3>
                </div>
              </div>

              <p className="text-xs text-slate-600">
                Ce technicien est actuellement en cours d'intervention sur une autre mission active et ne peut pas être réaffecté immédiatement.
              </p>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Technicien :</span>
                  <strong className="text-slate-900 font-semibold">{event.technicianName}</strong>
                </div>

                <div className="flex justify-between items-center text-slate-600">
                  <span>Statut :</span>
                  <span className="font-bold text-amber-700">EN MISSION ACTIVE</span>
                </div>

                {event.incidentNumber && (
                  <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-200">
                    <span>Mission en cours :</span>
                    <strong className="text-slate-900">{event.incidentNumber}</strong>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {event.incidentNumber && onViewIncident && (
                  <button
                    onClick={() => {
                      onViewIncident(event.incidentNumber!);
                      onClose();
                    }}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Voir sa Mission
                  </button>
                )}

                <button
                  onClick={onClose}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200 transition-colors cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
