import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Radio, RefreshCw, Smartphone } from 'lucide-react';
import { NetGuardAdminApi } from '../utils/netguardApi';

interface GatewaySmsLog {
  message_id: string;
  gateway_device_name: string;
  recipient_phone: string;
  message_body: string;
  carrier_status: 'sent' | 'failed';
  sent_at: string;
}

export const GatewaySmsLogsView: React.FC = () => {
  const [messages, setMessages] = useState<GatewaySmsLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const logs = await NetGuardAdminApi.getGatewaySentSMS();
      setMessages(logs);
      setError(null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de charger les journaux SMS.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-sky-100 bg-sky-50 p-2.5 text-sky-700">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">SMS NetGuard synchronisés</h2>
            <p className="mt-1 text-sm text-slate-500">
              Journaux envoyés par la passerelle à Django. Un SMS sortant est journalisé ici, il ne crée pas automatiquement une panne.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={isLoading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Journaux indisponibles</p>
            <p className="mt-1">{error}</p>
            <p className="mt-1">Le nouvel endpoint de consultation doit être déployé sur Django pour afficher ces SMS.</p>
          </div>
        </div>
      )}

      {!error && !isLoading && messages.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Smartphone className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-3 font-semibold text-slate-900">Aucun SMS synchronisé trouvé</h3>
          <p className="mt-1 text-sm text-slate-500">
            La passerelle n’a pas encore enregistré de SMS sortant reconnu dans Django.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {messages.map((message) => (
          <article key={message.message_id} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">{message.recipient_phone}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {message.gateway_device_name} · {new Date(message.sent_at).toLocaleString()}
                </p>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                message.carrier_status === 'sent'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}>
                {message.carrier_status === 'sent' ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}
                {message.carrier_status === 'sent' ? 'Envoyé par opérateur' : 'Échec opérateur'}
              </span>
            </div>
            <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              {message.message_body}
            </p>
          </article>
        ))}
      </div>

      {isLoading && messages.length === 0 && !error && (
        <p className="py-8 text-center text-sm text-slate-500">Chargement des journaux SMS…</p>
      )}
    </section>
  );
};
