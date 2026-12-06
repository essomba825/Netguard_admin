import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Upload,
  MessageSquare,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  Wrench,
  ShieldCheck,
  RefreshCw,
  Image as ImageIcon,
  Copy
} from 'lucide-react';
import { CustomerNotification, Incident, IncidentStage } from '../types/telecom';

interface ManualStatusUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  incidents: Incident[];
  selectedIncidentId?: string;
  onIncidentUpdated: (updatedIncident: Incident, newNotification?: CustomerNotification) => void;
}

export const ManualStatusUpdateModal: React.FC<ManualStatusUpdateModalProps> = ({
  isOpen,
  onClose,
  incidents,
  selectedIncidentId,
  onIncidentUpdated,
}) => {
  const activeIncidents = incidents.filter((i) => i.stage !== 'RESOLVED');
  const [currentIncidentId, setCurrentIncidentId] = useState<string>(
    selectedIncidentId || activeIncidents[0]?.id || incidents[0]?.id || ''
  );

  const [activeTab, setActiveTab] = useState<'text' | 'image'>('text');
  const [pastedText, setPastedText] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [djangoSyncSuccess, setDjangoSyncSuccess] = useState<boolean>(false);

  // Extracted AI State
  const [extractedResult, setExtractedResult] = useState<{
    extractedStage: IncidentStage;
    stageLabelFr: string;
    technicianName: string;
    etaMinutes: number;
    summaryNotes: string;
    rootCauseUpdate?: string;
    otdrDistanceMeters?: number | null;
    aiConfidence: number;
    suggestedBroadcastMessage: string;
    recommendedNocAction: string;
  } | null>(null);

  if (!isOpen) return null;

  const activeIncident = incidents.find((i) => i.id === currentIncidentId) || incidents[0];

  // Handle Image File Selection
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Run Gemini Extraction
  const handleAnalyzeWithGemini = async () => {
    if (!pastedText.trim() && !imagePreviewUrl) {
      setErrorMessage("Veuillez saisir/coller une discussion texte ou téléverser une capture d'écran.");
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    setExtractedResult(null);

    try {
      const response = await fetch('/api/ai/parse-field-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textReport: pastedText,
          imageBase64: imagePreviewUrl,
          mimeType: imageFile?.type || 'image/png',
          incidentNumber: activeIncident?.incidentNumber,
        }),
      });

      if (!response.ok) {
        throw new Error("Erreur lors de l'analyse avec Gemini.");
      }

      const data = await response.json();
      const etaMinutes = typeof data.etaMinutes === 'number' ? data.etaMinutes : 0;
      setExtractedResult({
        extractedStage: data.extractedStage || 'INTERVENTION_IN_PROGRESS',
        stageLabelFr: data.stageLabelFr || 'Intervention Technicienne en Cours',
        technicianName: data.technicianName || activeIncident?.assignedTechnicianName || '—',
        etaMinutes,
        summaryNotes: data.summaryNotes || '',
        rootCauseUpdate: data.rootCauseUpdate || activeIncident?.probableCause || '',
        otdrDistanceMeters: data.otdrDistanceMeters ?? null,
        aiConfidence: typeof data.aiConfidence === 'number' ? data.aiConfidence : 0,
        suggestedBroadcastMessage:
          data.suggestedBroadcastMessage ||
          `NetPulse Info [${activeIncident?.incidentNumber ?? ''}]: Nos techniciens sont en cours d'intervention.` +
            (etaMinutes > 0 ? ` Rétablissement estimé dans ${etaMinutes} minutes.` : ''),
        recommendedNocAction: data.recommendedNocAction || "Enregistrer la mise à jour et notifier les clients B2B/B2C.",
      });
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Échec de la communication avec le serveur Gemini.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Apply Changes & Sync to Django Backend
  const handleConfirmAndSyncDjango = async () => {
    if (!extractedResult || !activeIncident) return;

    setIsSyncing(true);
    setErrorMessage(null);

    try {
      // 1. Post to Django Proxy API
      const djangoRes = await fetch('/api/django/incidents/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          incidentNumber: activeIncident.incidentNumber,
          stage: extractedResult.extractedStage,
          technicianNotes: extractedResult.summaryNotes,
          etaMinutes: extractedResult.etaMinutes,
          updatedBy: 'Admin NOC (Fallback Gateway)',
          source: imagePreviewUrl ? 'SCREENSHOT_OCR_GEMINI' : 'WHATSAPP_PASTE_GEMINI',
        }),
      });

      if (!djangoRes.ok) {
        throw new Error('Échec de la synchronisation vers le serveur Django.');
      }

      // 2. Build local state update
      const nowFormatted = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

      const updatedIncident: Incident = {
        ...activeIncident,
        stage: extractedResult.extractedStage,
        assignedTechnicianName: extractedResult.technicianName || activeIncident.assignedTechnicianName,
        probableCause: extractedResult.rootCauseUpdate || activeIncident.probableCause,
        timeline: [
          {
            id: `timeline-manual-${Date.now()}`,
            timestamp: nowFormatted,
            stage: extractedResult.extractedStage,
            title: `Mise à jour manuelle : ${extractedResult.stageLabelFr}`,
            description: `${extractedResult.summaryNotes} (Extraction IA Gemini via ${
              imagePreviewUrl ? 'Capture WhatsApp' : 'Discussion texte'
            })`,
            author: 'Admin NOC (Saisie Fallback)',
          },
          ...activeIncident.timeline,
        ],
        internalNotes: [
          `[${nowFormatted}] [Fallback Gateway] ${extractedResult.summaryNotes}`,
          ...activeIncident.internalNotes,
        ],
      };

      // 3. Create broadcast notification
      const newNotification: CustomerNotification = {
        id: `notif-${Date.now()}`,
        incidentId: activeIncident.id,
        channel: 'WhatsApp',
        recipientContact: 'Diffusion Globale Abonnés Impactés',
        messageBody: extractedResult.suggestedBroadcastMessage,
        status: 'sent',
        sentAt: 'À l\'instant',
      };

      setDjangoSyncSuccess(true);
      setTimeout(() => {
        onIncidentUpdated(updatedIncident, newNotification);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'Erreur lors de la synchronisation Django.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl text-slate-100 overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-start justify-between gap-4 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  Mise à Jour Manuelle de Statut via IA Gemini
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Fallback Gateway SMS
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                En l'absence de retour du SMS Gateway, copiez un message WhatsApp ou téléversez une capture d'écran terrain. L'IA extrait le statut et synchronise le backend Django.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Incident Selector Bar */}
          <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 shrink-0">
              <Wrench className="w-4 h-4 text-blue-400" />
              <span>Incident Cible à Mettre à Jour :</span>
            </div>
            <select
              value={currentIncidentId}
              onChange={(e) => {
                setCurrentIncidentId(e.target.value);
                setExtractedResult(null);
              }}
              className="bg-slate-900 border border-slate-700 text-white text-xs font-mono font-bold rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer w-full sm:w-auto"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.incidentNumber} — {inc.title} [{inc.stage}]
                </option>
              ))}
            </select>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('text')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  activeTab === 'text'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                    : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Copier-Coller Discussion / SMS</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('image')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  activeTab === 'image'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                    : 'bg-slate-800/60 text-slate-400 border-slate-700 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Capture d'écran / Photo Terrain</span>
              </button>
            </div>
          </div>

          {/* Tab Content 1: Text Paste */}
          {activeTab === 'text' && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Collez ici la discussion WhatsApp, le SMS ou le rapport d'équipe :
              </label>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Exemple: Salut l'équipe, on est arrivés sur le lieu de la coupure. Soudure des 24 brins en cours, estimation de fin 35 min. Mesure OTDR validée..."
                rows={4}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none font-mono leading-relaxed"
              />
            </div>
          )}

          {/* Tab Content 2: Image / Screenshot Upload */}
          {activeTab === 'image' && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Téléversez une capture d'écran WhatsApp, photo d'écran OTDR ou bon d'intervention :
              </label>
              <div className="border-2 border-dashed border-slate-700 hover:border-blue-500 rounded-xl p-5 text-center bg-slate-950/50 transition-colors cursor-pointer relative">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="flex flex-col items-center justify-center space-y-2">
                  <Upload className="w-8 h-8 text-blue-400" />
                  <p className="text-xs text-slate-300 font-semibold">
                    Cliquez ou glissez-déposez l'image ici (PNG, JPG)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    L'IA Gemini va lire l'image par OCR et structurer le bilan
                  </p>
                </div>
              </div>

              {imagePreviewUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950 p-2 max-h-48 flex items-center justify-center">
                  <img
                    src={imagePreviewUrl}
                    alt="Aperçu capture"
                    className="max-h-44 object-contain rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreviewUrl(null);
                    }}
                    className="absolute top-3 right-3 bg-red-600 text-white p-1 rounded-full text-xs shadow-md cursor-pointer hover:bg-red-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 bg-red-950/60 border border-red-800/80 rounded-xl flex items-center gap-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Action Button: Run Gemini Extraction */}
          {!extractedResult && (
            <button
              type="button"
              onClick={handleAnalyzeWithGemini}
              disabled={isAnalyzing}
              className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-900/30 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Analyse Multimodale Gemini IA en Cours...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Extraire le Statut & Bilan avec Gemini IA</span>
                </>
              )}
            </button>
          )}

          {/* Extracted AI Result Card */}
          {extractedResult && (
            <div className="bg-slate-950 rounded-xl p-4 border border-blue-900/60 shadow-inner space-y-4 animate-in fade-in duration-300">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Résultat Extrait par Gemini IA
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Confiance : {(extractedResult.aiConfidence * 100).toFixed(0)}%
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
                    Nouveau Statut
                  </span>
                  <div className="font-bold text-blue-300">{extractedResult.stageLabelFr}</div>
                  <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                    [{extractedResult.extractedStage}]
                  </div>
                </div>

                <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
                    Technicien Identifié
                  </span>
                  <div className="font-bold text-emerald-400">{extractedResult.technicianName}</div>
                </div>

                <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">
                    Temps Restant (ETR)
                  </span>
                  <div className="font-mono font-bold text-amber-300 text-sm">
                    {extractedResult.etaMinutes} minutes
                  </div>
                </div>
              </div>

              {/* Summary Notes Editable */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                  Bilan & Faits Extraits :
                </label>
                <textarea
                  value={extractedResult.summaryNotes}
                  onChange={(e) =>
                    setExtractedResult({ ...extractedResult, summaryNotes: e.target.value })
                  }
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:border-blue-500 outline-none font-mono"
                />
              </div>

              {/* Broadcast Suggestion Editable */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block flex items-center justify-between">
                  <span>Message de Notification Proposé aux Abonnés :</span>
                  <span className="text-[10px] text-blue-400 font-normal">
                    Format SMS / WhatsApp
                  </span>
                </label>
                <textarea
                  value={extractedResult.suggestedBroadcastMessage}
                  onChange={(e) =>
                    setExtractedResult({
                      ...extractedResult,
                      suggestedBroadcastMessage: e.target.value,
                    })
                  }
                  rows={2}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 focus:border-blue-500 outline-none font-sans"
                />
              </div>

              {/* Success Notification */}
              {djangoSyncSuccess && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-700 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    Incident synchronisé avec succès vers le backend Django (/api/v1/incidents/status-update/) !
                  </span>
                </div>
              )}

              {/* Final Confirm Buttons */}
              {!djangoSyncSuccess && (
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setExtractedResult(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Recommencer
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmAndSyncDjango}
                    disabled={isSyncing}
                    className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-950/50 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSyncing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-white" />
                        <span>Synchronisation Django & FAI...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Appliquer & Synchroniser Backend Django</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
