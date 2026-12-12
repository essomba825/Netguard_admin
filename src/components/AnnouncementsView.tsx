import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  Plus,
  Send,
  Pencil,
  Trash2,
  Archive,
  Smartphone,
  Info,
  Wrench,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Users,
  MapPin,
  Building2,
  User,
  CheckCircle2,
  Radio,
  X,
  Filter,
  Search,
  Calendar,
  Save,
  Tag,
  BellRing
} from 'lucide-react';
import {
  Announcement,
  AnnouncementAudience,
  AnnouncementSeverity,
  AnnouncementStatus,
  POPNode
} from '../types/telecom';

interface AnnouncementsViewProps {
  announcements: Announcement[];
  popNodes: POPNode[];
  onCreateAnnouncement: (payload: any) => Promise<void>;
  onUpdateAnnouncement: (id: string, payload: any) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  currentUser?: any;
}

interface AnnouncementFormState {
  title: string;
  body: string;
  severity: AnnouncementSeverity;
  audience: AnnouncementAudience;
  targetPopId: string;
  status: AnnouncementStatus;
  publishAt: string;
  expiresAt: string;
}

const EMPTY_FORM: AnnouncementFormState = {
  title: '',
  body: '',
  severity: 'INFO',
  audience: 'ALL',
  targetPopId: '',
  status: 'published',
  publishAt: '',
  expiresAt: ''
};

const severityConfig: Record<
  AnnouncementSeverity,
  { label: string; badge: string; dot: string; icon: React.ElementType; preview: string }
> = {
  INFO: {
    label: 'Information',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
    icon: Info,
    preview: 'border-sky-500 bg-sky-50'
  },
  PROMOTION: {
    label: 'Promotion',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
    icon: Tag,
    preview: 'border-emerald-500 bg-emerald-50'
  },
  REMINDER: {
    label: 'Rappel',
    badge: 'bg-orange-100 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
    icon: BellRing,
    preview: 'border-orange-500 bg-orange-50'
  },
  MAINTENANCE: {
    label: 'Maintenance',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-500',
    icon: Wrench,
    preview: 'border-indigo-500 bg-indigo-50'
  },
  WARNING: {
    label: 'Avertissement',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    icon: AlertTriangle,
    preview: 'border-amber-500 bg-amber-50'
  },
  CRITICAL: {
    label: 'Critique',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
    icon: ShieldAlert,
    preview: 'border-rose-500 bg-rose-50'
  }
};

const audienceConfig: Record<AnnouncementAudience, { label: string; icon: React.ElementType }> = {
  ALL: { label: 'Tous les abonnés', icon: Users },
  B2B: { label: 'Entreprises B2B', icon: Building2 },
  B2C: { label: 'Résidentiels B2C', icon: User },
  POP: { label: 'Abonnés d’un POP', icon: MapPin }
};

const statusConfig: Record<AnnouncementStatus, { label: string; badge: string }> = {
  draft: { label: 'Brouillon', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  published: { label: 'Publiée', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  archived: { label: 'Archivée', badge: 'bg-slate-200 text-slate-500 border-slate-300' }
};

function toLocalInputValue(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  announcements,
  popNodes,
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement
}) => {
  const [form, setForm] = useState<AnnouncementFormState>({
    ...EMPTY_FORM,
    publishAt: toLocalInputValue(new Date().toISOString())
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AnnouncementStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | AnnouncementSeverity>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, publishAt: toLocalInputValue(new Date().toISOString()) });
    setEditingId(null);
    setError('');
  };

  const filteredAnnouncements = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return announcements.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesSeverity = severityFilter === 'all' || item.severity === severityFilter;
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.body.toLowerCase().includes(query) ||
        (item.targetPopCode || '').toLowerCase().includes(query);
      return matchesStatus && matchesSeverity && matchesQuery;
    });
  }, [announcements, statusFilter, severityFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      total: announcements.length,
      published: announcements.filter((item) => item.status === 'published').length,
      drafts: announcements.filter((item) => item.status === 'draft').length,
      archived: announcements.filter((item) => item.status === 'archived').length
    }),
    [announcements]
  );

  const startEdit = (announcement: Announcement) => {
    setEditingId(announcement.id);
    setError('');
    setNotice('');
    setForm({
      title: announcement.title,
      body: announcement.body,
      severity: announcement.severity,
      audience: announcement.audience,
      targetPopId: announcement.targetPopId || '',
      status: announcement.status,
      publishAt: toLocalInputValue(announcement.publishAt),
      expiresAt: toLocalInputValue(announcement.expiresAt)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildPayload = () => ({
    title: form.title.trim(),
    body: form.body.trim(),
    severity: form.severity,
    audience: form.audience,
    target_pop: form.audience === 'POP' && form.targetPopId ? form.targetPopId : null,
    status: form.status,
    publish_at: form.publishAt ? new Date(form.publishAt).toISOString() : new Date().toISOString(),
    expires_at: form.expiresAt ? new Date(form.expiresAt).toISOString() : null
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    setNotice('');

    if (!form.title.trim() || !form.body.trim()) {
      setError('Le titre et le contenu de l’annonce sont obligatoires.');
      return;
    }
    if (form.audience === 'POP' && !form.targetPopId) {
      setError('Sélectionnez le POP destinataire de cette annonce.');
      return;
    }
    if (form.expiresAt && form.publishAt && new Date(form.expiresAt) <= new Date(form.publishAt)) {
      setError('La date d’expiration doit être postérieure à la publication.');
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload();
      if (editingId) {
        await onUpdateAnnouncement(editingId, payload);
        setNotice('Annonce mise à jour.');
      } else {
        await onCreateAnnouncement(payload);
        setNotice('Annonce enregistrée et diffusée selon son statut.');
      }
      resetForm();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible d’enregistrer l’annonce.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (announcement: Announcement, status: AnnouncementStatus) => {
    setBusyId(announcement.id);
    setError('');
    setNotice('');
    try {
      await onUpdateAnnouncement(announcement.id, { status });
      setNotice(
        status === 'published'
          ? 'Annonce publiée vers l’application NetGuard.'
          : status === 'archived'
          ? 'Annonce archivée : elle n’est plus diffusée.'
          : 'Annonce remise en brouillon.'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de changer le statut.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (announcement: Announcement) => {
    if (!window.confirm(`Supprimer définitivement « ${announcement.title} » ?`)) return;
    setBusyId(announcement.id);
    setError('');
    setNotice('');
    try {
      await onDeleteAnnouncement(announcement.id);
      if (editingId === announcement.id) resetForm();
      setNotice('Annonce supprimée.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de supprimer l’annonce.');
    } finally {
      setBusyId(null);
    }
  };

  const previewSeverity = severityConfig[form.severity];
  const PreviewIcon = previewSeverity.icon;
  const selectedPop = popNodes.find((pop) => pop.id === form.targetPopId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-sky-600" />
            Annonces abonnés
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Rédigez un message et diffusez-le dans l’application Android NetGuard. Les abonnés
            voient l’annonce dans l’app et reçoivent une notification système à sa publication.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatPill label="Total" value={counts.total} tone="slate" />
          <StatPill label="Publiées" value={counts.published} tone="emerald" />
          <StatPill label="Brouillons" value={counts.drafts} tone="amber" />
          <StatPill label="Archivées" value={counts.archived} tone="slate" />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Composer */}
        <section className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              {editingId ? <Pencil className="w-4 h-4 text-amber-600" /> : <Plus className="w-4 h-4 text-sky-600" />}
              {editingId ? 'Modifier l’annonce' : 'Nouvelle annonce'}
            </h3>
            {editingId && (
              <button
                onClick={resetForm}
                className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Annuler
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Titre</label>
              <input
                type="text"
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex : Maintenance fibre optique à Yaoundé Centre"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Message</label>
              <textarea
                value={form.body}
                rows={4}
                onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                placeholder="Décrivez l’information, l’impact et les horaires utiles pour les abonnés…"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-200 resize-y"
              />
              <p className="text-[11px] text-slate-400 mt-1">{form.body.length} caractères</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Type d’annonce</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(severityConfig) as AnnouncementSeverity[]).map((key) => {
                    const config = severityConfig[key];
                    const Icon = config.icon;
                    const active = form.severity === key;
                    return (
                      <button
                        type="button"
                        key={key}
                        onClick={() => setForm((prev) => ({ ...prev, severity: key }))}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {config.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Statut</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, status: e.target.value as AnnouncementStatus }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-200"
                >
                  <option value="draft">Brouillon (non diffusé)</option>
                  <option value="published">Publiée (diffusée)</option>
                  <option value="archived">Archivée</option>
                </select>

                <label className="block text-xs font-semibold text-slate-700 mt-3 mb-1.5">
                  Diffusion
                </label>
                <select
                  value={form.audience}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      audience: e.target.value as AnnouncementAudience,
                      targetPopId: e.target.value === 'POP' ? prev.targetPopId : ''
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-200"
                >
                  {(Object.keys(audienceConfig) as AnnouncementAudience[]).map((key) => (
                    <option key={key} value={key}>
                      {audienceConfig[key].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {form.audience === 'POP' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  POP destinataire
                </label>
                <select
                  value={form.targetPopId}
                  onChange={(e) => setForm((prev) => ({ ...prev, targetPopId: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-200"
                >
                  <option value="">— Sélectionner un POP —</option>
                  {popNodes.map((pop) => (
                    <option key={pop.id} value={pop.id}>
                      {pop.code} — {pop.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Publication
                </label>
                <input
                  type="datetime-local"
                  value={form.publishAt}
                  onChange={(e) => setForm((prev) => ({ ...prev, publishAt: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Expiration (optionnel)
                </label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm((prev) => ({ ...prev, expiresAt: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Annuler
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {editingId ? <Save className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                {saving ? 'Enregistrement…' : editingId ? 'Enregistrer' : 'Créer l’annonce'}
              </button>
            </div>
          </form>
        </section>

        {/* Mobile preview */}
        <section className="lg:col-span-2">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-slate-500">
              <Smartphone className="w-3.5 h-3.5" />
              Aperçu application NetGuard
            </div>
            <div className="mx-auto w-full max-w-[320px] rounded-[2rem] border-8 border-slate-900 bg-slate-100 shadow-xl overflow-hidden">
              <div className="bg-slate-900 text-slate-100 px-4 py-2 flex items-center justify-between text-[10px]">
                <span>9:41</span>
                <span className="flex items-center gap-1">
                  <Radio className="w-3 h-3" /> NetGuard
                </span>
              </div>
              <div className="bg-gradient-to-b from-sky-600 to-sky-700 px-4 pt-4 pb-6 text-white">
                <p className="text-[10px] uppercase tracking-wide text-sky-100">Annonces réseau</p>
                <p className="text-sm font-bold mt-0.5">Votre opérateur vous informe</p>
              </div>
              <div className="px-3 -mt-4 pb-4 space-y-2 min-h-[280px]">
                <div
                  className={`rounded-xl border-l-4 bg-white shadow-sm px-3 py-2.5 ${
                    form.title || form.body ? previewSeverity.preview : 'border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <PreviewIcon className="w-4 h-4 mt-0.5 text-slate-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 break-words">
                        {form.title || 'Titre de l’annonce'}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-1 whitespace-pre-line break-words">
                        {form.body || 'Le contenu de votre annonce apparaîtra ici, tel que les abonnés le verront dans l’application.'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9px] text-slate-500">
                        <span className="inline-flex items-center gap-0.5">
                          {React.createElement(audienceConfig[form.audience].icon, {
                            className: 'w-2.5 h-2.5'
                          })}
                          {audienceConfig[form.audience].label}
                        </span>
                        {form.audience === 'POP' && selectedPop && (
                          <span>• {selectedPop.code}</span>
                        )}
                        <span>• {severityConfig[form.severity].label}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-white/70 border border-dashed border-slate-300 px-3 py-2 text-center">
                  <p className="text-[10px] text-slate-400">
                    Les annonces publiées s’affichent aussi en notification système.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* List */}
      <section className="bg-white border border-slate-200 rounded-2xl shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-slate-400" />
            Annonces ({filteredAnnouncements.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher…"
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white focus:outline-none"
              >
                <option value="all">Tous les statuts</option>
                <option value="draft">Brouillons</option>
                <option value="published">Publiées</option>
                <option value="archived">Archivées</option>
              </select>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as any)}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white focus:outline-none"
              >
                <option value="all">Tous les types</option>
                <option value="INFO">Information</option>
                <option value="PROMOTION">Promotion</option>
                <option value="REMINDER">Rappel</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="WARNING">Avertissement</option>
                <option value="CRITICAL">Critique</option>
              </select>
            </div>
          </div>
        </div>

        {filteredAnnouncements.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Megaphone className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-700">Aucune annonce</p>
            <p className="text-xs text-slate-400 mt-1">
              Créez votre première annonce pour informer les abonnés depuis l’application.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredAnnouncements.map((announcement) => {
              const severity = severityConfig[announcement.severity];
              const audience = audienceConfig[announcement.audience];
              const status = statusConfig[announcement.status];
              const SeverityIcon = severity.icon;
              const AudienceIcon = audience.icon;
              const isBusy = busyId === announcement.id;
              return (
                <li key={announcement.id} className="px-5 py-4 hover:bg-slate-50/60">
                  <div className="flex flex-col lg:flex-row lg:items-start gap-3 lg:gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${severity.badge}`}
                        >
                          <SeverityIcon className="w-3 h-3" />
                          {severity.label}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.badge}`}
                        >
                          {status.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          <AudienceIcon className="w-3 h-3" />
                          {audience.label}
                          {announcement.audience === 'POP' && announcement.targetPopCode
                            ? ` · ${announcement.targetPopCode}`
                            : ''}
                        </span>
                        {announcement.isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            En diffusion
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 break-words">
                        {announcement.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 whitespace-pre-line break-words">
                        {announcement.body}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Publication : {formatDate(announcement.publishAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Expiration : {formatDate(announcement.expiresAt)}
                        </span>
                        {announcement.createdByName && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {announcement.createdByName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 lg:justify-end shrink-0">
                      {announcement.status !== 'published' && (
                        <button
                          onClick={() => handleStatusChange(announcement, 'published')}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          Publier
                        </button>
                      )}
                      {announcement.status !== 'draft' && (
                        <button
                          onClick={() => handleStatusChange(announcement, 'draft')}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Brouillon
                        </button>
                      )}
                      {announcement.status !== 'archived' && (
                        <button
                          onClick={() => handleStatusChange(announcement, 'archived')}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                          Archiver
                        </button>
                      )}
                      <button
                        onClick={() => startEdit(announcement)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Modifier
                      </button>
                      <button
                        onClick={() => handleDelete(announcement)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Supprimer
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

const StatPill: React.FC<{ label: string; value: number; tone: 'slate' | 'emerald' | 'amber' }> = ({
  label,
  value,
  tone
}) => {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200'
  } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${tones[tone]}`}>
      <span className="opacity-70">{label}</span>
      <span className="font-bold">{value}</span>
    </span>
  );
};

export default AnnouncementsView;
