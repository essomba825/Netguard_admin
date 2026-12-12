import React, { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Bot, CheckCircle2, LoaderCircle, Send, ShieldCheck, Sparkles, User } from 'lucide-react';
import { NetGuardAdminApi } from '../utils/netguardApi';

type CopilotPlan = {
  actionId: string | null;
  toolName: string | null;
  toolArguments: Record<string, unknown>;
  requiresConfirmation: boolean;
  reason: string;
  confidence: number;
  status?: 'executing' | 'executed' | 'failed';
  result?: unknown;
};

type CopilotMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  plan?: CopilotPlan;
};

const toolLabels: Record<string, string> = {
  list_open_incidents: 'Lister les incidents ouverts',
  get_incident: 'Consulter un incident',
  add_incident_note: 'Ajouter une note à un incident',
  update_incident_stage: 'Changer le statut d’un incident',
  list_long_outages: 'Lister les abonnés hors ligne depuis plus de 24 h'
};

export const NocCopilotView: React.FC = () => {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [executingId, setExecutingId] = useState<number | null>(null);
  const nextId = useRef(0);

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;

    const userMessageId = nextId.current++;
    const history = messages.map((entry) => ({
      role: entry.role,
      content:
        entry.plan?.status === 'executed'
          ? `${entry.text}\nRésultat: ${JSON.stringify(entry.plan.result)}`
          : entry.text
    }));
    setMessages((current) => [...current, { id: userMessageId, role: 'user', text: message }]);
    setDraft('');
    setSending(true);
    try {
      const response = await NetGuardAdminApi.planCopilotAction(message, history);
      const assistantMessageId = nextId.current++;
      setMessages((current) => [
        ...current,
        {
          id: assistantMessageId,
          role: 'assistant',
          text: response.assistantText || 'Gemini n’a pas fourni de réponse.',
          plan: response.toolName
            ? {
                actionId: response.actionId || null,
                toolName: response.toolName,
                toolArguments: response.toolArguments || {},
                requiresConfirmation: response.requiresConfirmation,
                reason: response.reason || '',
                confidence: response.confidence || 0
              }
            : undefined
        }
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: 'assistant',
          text: error instanceof Error ? error.message : 'Impossible de contacter Gemini.'
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const executePlan = async (messageId: number, actionId: string) => {
    setExecutingId(messageId);
    setMessages((current) =>
      current.map((message) =>
        message.id === messageId && message.plan
          ? { ...message, plan: { ...message.plan, status: 'executing' } }
          : message
      )
    );
    try {
      const response = await NetGuardAdminApi.executeCopilotAction(actionId);
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId && message.plan
            ? { ...message, plan: { ...message.plan, status: 'executed', result: response.result } }
            : message
        )
      );
    } catch (error) {
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId && message.plan
            ? {
                ...message,
                plan: {
                  ...message.plan,
                  status: 'failed',
                  result: error instanceof Error ? error.message : 'Échec de l’action.'
                }
              }
            : message
        )
      );
    } finally {
      setExecutingId(null);
    }
  };

  return (
    <section className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">Copilote Gemini</h2>
          <p className="text-sm text-slate-500">Assistant opérationnel du NOC NetGuard</p>
        </div>
        <span className="ml-auto rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          Gemini via backend
        </span>
      </header>

      <div className="min-h-[360px] space-y-4 p-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="mx-auto max-w-lg py-16 text-center">
            <Bot className="mx-auto h-10 w-10 text-indigo-300" />
            <h3 className="mt-4 font-semibold text-slate-800">Que veux-tu faire dans le NOC ?</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Demande une lecture des incidents, un suivi des abonnés hors ligne ou une proposition de mise à jour.
              Toute modification devra être approuvée avant exécution.
            </p>
          </div>
        )}

        {messages.map((message) => (
          <article key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                message.role === 'user' ? 'bg-slate-200 text-slate-700' : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              {message.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div
              className={`max-w-[85%] space-y-3 rounded-2xl px-4 py-3 text-sm leading-6 ${
                message.role === 'user'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-800'
              }`}
            >
              <p className="whitespace-pre-wrap">{message.text}</p>
              {message.plan && (
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-slate-700">
                  <p className="font-semibold text-indigo-900">
                    {toolLabels[message.plan.toolName || ''] || message.plan.toolName}
                  </p>
                  {message.plan.reason && <p className="mt-1 text-xs">{message.plan.reason}</p>}
                  {message.plan.status === 'executed' && (
                    <div className="mt-3 rounded-lg bg-white p-3">
                      <p className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Action terminée
                      </p>
                      <pre className="overflow-auto whitespace-pre-wrap text-xs">
                        {JSON.stringify(message.plan.result, null, 2)}
                      </pre>
                    </div>
                  )}
                  {message.plan.status === 'failed' && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-700">
                      <AlertCircle className="h-4 w-4" /> {String(message.plan.result)}
                    </p>
                  )}
                  {message.plan.actionId && !message.plan.status && (
                    <button
                      type="button"
                      onClick={() => executePlan(message.id, message.plan!.actionId!)}
                      disabled={executingId !== null}
                      className="mt-3 flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {executingId === message.id ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                      {message.plan.requiresConfirmation ? 'Approuver et exécuter' : 'Exécuter cette action'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        ))}
        {sending && (
          <p className="flex items-center gap-2 pl-11 text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" /> Gemini analyse ta demande…
          </p>
        )}
      </div>

      <form onSubmit={sendMessage} className="flex gap-3 border-t border-slate-100 bg-slate-50 p-4">
        <label className="sr-only" htmlFor="noc-copilot-message">Message au copilote</label>
        <input
          id="noc-copilot-message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ex. Liste les incidents ouverts"
          disabled={sending}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Envoyer</span>
        </button>
      </form>
      <p className="px-5 pb-4 text-xs text-slate-400">
        Les changements d’incident nécessitent toujours une approbation explicite.
      </p>
    </section>
  );
};
