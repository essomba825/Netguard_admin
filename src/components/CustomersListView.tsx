import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Users,
  Wifi,
  WifiOff,
  AlertTriangle,
  MapPin,
  Phone,
  Mail,
  Router,
  ChevronRight,
  X,
  Activity,
  Gauge,
  Cable,
  Clock,
  Building2,
  CheckCircle2,
  Pencil,
  Save,
  Loader2,
  AlertCircle,
  Info
} from 'lucide-react';
import { Customer, POPNode, VisualStatus } from '../types/telecom';

interface CustomersListViewProps {
  customers: Customer[];
  popNodes: POPNode[];
  incompleteFocusKey: number;
  onUpdateCustomer: (customerId: string, payload: any) => Promise<void>;
  onSelectIncident: (incidentId: string) => void;
  onNavigateTab: (tab: string) => void;
}

interface CustomerFormState {
  fullName: string;
  phoneNumber: string;
  email: string;
  address: string;
  popNodeId: string;
  cpeModel: string;
  cpeSerialNumber: string;
  planType: string;
}

const EMPTY_FORM: CustomerFormState = {
  fullName: '',
  phoneNumber: '',
  email: '',
  address: '',
  popNodeId: '',
  cpeModel: '',
  cpeSerialNumber: '',
  planType: 'FIBER_500'
};

const PLAN_OPTIONS = [
  { value: 'FIBER_100', label: 'Fibre 100 Mbps' },
  { value: 'FIBER_500', label: 'Fibre 500 Mbps' },
  { value: 'FIBER_1G', label: 'Fibre 1 Gbps Ultra' },
  { value: 'ENTERPRISE', label: 'Entreprise fibre dédiée' }
];

const STATUS_META: Record<
  VisualStatus,
  { label: string; dot: string; badge: string }
> = {
  healthy: {
    label: 'Bon état',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  warning: {
    label: 'Vigilance',
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  possible_issue: {
    label: 'Suspicion',
    dot: 'bg-orange-500',
    badge: 'bg-orange-50 text-orange-800 border-orange-200'
  },
  confirmed_incident: {
    label: 'Panne confirmée',
    dot: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 border-rose-200'
  }
};

const PLAN_LABELS: Record<string, string> = {
  FIBER_100: 'Fibre 100 Mbps',
  FIBER_500: 'Fibre 500 Mbps',
  FIBER_1G: 'Fibre 1 Gbps Ultra',
  ENTERPRISE: 'Entreprise fibre dédiée'
};

const formatDate = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const hasRealPosition = (customer: Customer) =>
  Number.isFinite(customer.latitude) &&
  Number.isFinite(customer.longitude) &&
  !(customer.latitude === 0 && customer.longitude === 0);

const missingFieldsOf = (customer: Customer) => customer.missingFields ?? [];
const isIncomplete = (customer: Customer) => missingFieldsOf(customer).length > 0;

const cpeDisplay = (customer: Customer) => {
  const model = (customer.cpeModel || '').trim();
  const serial = (customer.cpeSerialNumber || '').trim();
  if (!model && !serial) return '—';
  return `${model || 'Modèle inconnu'} · ${serial || 'N° série manquant'}`;
};

export const CustomersListView: React.FC<CustomersListViewProps> = ({
  customers,
  popNodes,
  incompleteFocusKey,
  onUpdateCustomer,
  onSelectIncident,
  onNavigateTab
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VisualStatus>('all');
  const [popFilter, setPopFilter] = useState('all');
  const [showIncompleteOnly, setShowIncompleteOnly] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const sortedPopNodes = useMemo(
    () => [...popNodes].sort((a, b) => a.code.localeCompare(b.code)),
    [popNodes]
  );

  // Keep the open detail panel in sync after a backend refresh.
  useEffect(() => {
    setSelected((prev) => {
      if (!prev) return prev;
      return customers.find((c) => c.id === prev.id) || prev;
    });
  }, [customers]);

  // Banner action: focus the list on incomplete records.
  useEffect(() => {
    if (incompleteFocusKey > 0) {
      setShowIncompleteOnly(true);
      setStatusFilter('all');
    }
  }, [incompleteFocusKey]);

  // Reset the edit state when another customer is opened.
  useEffect(() => {
    setIsEditing(false);
    setFormError(null);
    setSaveSuccess(false);
  }, [selected?.id]);

  const startEditing = (customer: Customer) => {
    setForm({
      fullName: customer.fullName || '',
      phoneNumber: customer.phoneNumber || '',
      email: customer.email || '',
      address: customer.address || '',
      popNodeId: customer.popNodeId || '',
      cpeModel: customer.cpeModel || '',
      cpeSerialNumber: customer.cpeSerialNumber || '',
      planType: customer.planType || 'FIBER_500'
    });
    setFormError(null);
    setSaveSuccess(false);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setFormError(null);
  };

  const updateForm = (patch: Partial<CustomerFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const saveCustomer = async () => {
    if (!selected) return;
    if (!form.fullName.trim() || !form.phoneNumber.trim() || !form.address.trim()) {
      setFormError('Le nom, le téléphone et l’adresse sont obligatoires.');
      return;
    }
    if (!form.cpeModel.trim()) {
      setFormError('Le modèle du CPE est obligatoire (ex. Nokia G-240W-A).');
      return;
    }
    if (!form.cpeSerialNumber.trim()) {
      setFormError('Le numéro de série du CPE est obligatoire.');
      return;
    }
    setSaving(true);
    setFormError(null);
    setSaveSuccess(false);
    try {
      await onUpdateCustomer(selected.id, {
        full_name: form.fullName.trim(),
        phone_number: form.phoneNumber.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        pop_node: form.popNodeId || null,
        cpe_model: form.cpeModel.trim(),
        cpe_serial_number: form.cpeSerialNumber.trim(),
        plan_type: form.planType
      });
      setIsEditing(false);
      setSaveSuccess(true);
    } catch (e: any) {
      setFormError(e?.message || 'Impossible de sauvegarder la fiche client.');
    } finally {
      setSaving(false);
    }
  };

  const statusCounts = useMemo(() => {
    const counts: Record<VisualStatus, number> = {
      healthy: 0,
      warning: 0,
      possible_issue: 0,
      confirmed_incident: 0
    };
    customers.forEach((c) => {
      if (counts[c.status] !== undefined) counts[c.status] += 1;
    });
    return counts;
  }, [customers]);

  const incompleteCount = useMemo(
    () => customers.filter(isIncomplete).length,
    [customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.accountNumber.toLowerCase().includes(q) ||
        c.phoneNumber.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.popNodeCode.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      const matchesPop = popFilter === 'all' || c.popNodeId === popFilter;
      const matchesIncomplete = !showIncompleteOnly || isIncomplete(c);
      return matchesSearch && matchesStatus && matchesPop && matchesIncomplete;
    });
  }, [customers, search, statusFilter, popFilter, showIncompleteOnly]);

  const onlineCount = customers.filter((c) => c.isOnline).length;
  const impactedCount = statusCounts.confirmed_incident;
  const offlineCount = customers.filter((c) => !c.isOnline).length;

  const handleOpenIncident = (customer: Customer) => {
    if (!customer.activeIncidentId) return;
    onSelectIncident(customer.activeIncidentId);
    onNavigateTab('investigation');
  };

  const selectedMissing = selected ? missingFieldsOf(selected) : [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            Clients & Abonnés
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Comptes abonnés enregistrés dans Django, rattachés à leur POP et à leur panne éventuelle.
          </p>
        </div>
        <div className="text-xs text-slate-500">
          {filtered.length} affiché{filtered.length > 1 ? 's' : ''} sur {customers.length}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <SummaryCard
          icon={<Users className="w-4 h-4" />}
          label="Abonnés"
          value={customers.length}
          tone="text-slate-900"
          iconTone="bg-slate-100 text-slate-600"
        />
        <SummaryCard
          icon={<Wifi className="w-4 h-4" />}
          label="En ligne"
          value={onlineCount}
          tone="text-emerald-700"
          iconTone="bg-emerald-50 text-emerald-600"
        />
        <SummaryCard
          icon={<AlertTriangle className="w-4 h-4" />}
          label="Pannes confirmées"
          value={impactedCount}
          tone="text-rose-700"
          iconTone="bg-rose-50 text-rose-600"
        />
        <SummaryCard
          icon={<WifiOff className="w-4 h-4" />}
          label="Hors ligne"
          value={offlineCount}
          tone="text-slate-700"
          iconTone="bg-slate-100 text-slate-500"
        />
        <SummaryCard
          icon={<AlertCircle className="w-4 h-4" />}
          label="Fiches à compléter"
          value={incompleteCount}
          tone={incompleteCount > 0 ? 'text-amber-700' : 'text-slate-700'}
          iconTone={
            incompleteCount > 0
              ? 'bg-amber-50 text-amber-600'
              : 'bg-slate-100 text-slate-500'
          }
        />
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un nom, un compte, un téléphone, un POP..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white transition-colors"
            />
          </div>
          <select
            value={popFilter}
            onChange={(e) => setPopFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-sky-500 cursor-pointer"
          >
            <option value="all">Tous les POP</option>
            {sortedPopNodes.map((pop) => (
              <option key={pop.id} value={pop.id}>
                {pop.code} — {pop.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={statusFilter === 'all' && !showIncompleteOnly}
            label={`Tous (${customers.length})`}
            onClick={() => {
              setStatusFilter('all');
              setShowIncompleteOnly(false);
            }}
          />
          <button
            type="button"
            onClick={() => setShowIncompleteOnly((value) => !value)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
              showIncompleteOnly
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertCircle className="w-3 h-3" />
            À compléter ({incompleteCount})
          </button>
          {(Object.keys(STATUS_META) as VisualStatus[]).map((status) => (
            <FilterChip
              key={status}
              active={statusFilter === status}
              label={`${STATUS_META[status].label} (${statusCounts[status]})`}
              dot={STATUS_META[status].dot}
              onClick={() => setStatusFilter(status)}
            />
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2.5 font-semibold">Client</th>
                <th className="px-4 py-2.5 font-semibold">Contact</th>
                <th className="px-4 py-2.5 font-semibold">POP</th>
                <th className="px-4 py-2.5 font-semibold">Offre</th>
                <th className="px-4 py-2.5 font-semibold">État</th>
                <th className="px-4 py-2.5 font-semibold">Panne</th>
                <th className="px-4 py-2.5 font-semibold text-right">&nbsp;</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((customer) => {
                const meta = STATUS_META[customer.status] || STATUS_META.healthy;
                return (
                  <tr
                    key={customer.id}
                    onClick={() => setSelected(customer)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[180px]">
                        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[11px] font-bold shrink-0">
                          {initials(customer.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                            <span className="truncate">{customer.fullName}</span>
                            {isIncomplete(customer) && (
                              <span
                                title={`À compléter : ${missingFieldsOf(customer).join(', ')}`}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700 shrink-0"
                              >
                                <AlertCircle className="w-2.5 h-2.5" />
                                {missingFieldsOf(customer).length}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {customer.accountNumber}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-700 whitespace-nowrap">{customer.phoneNumber}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                        {customer.email || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {customer.popNodeCode ? (
                        <>
                          <div className="text-xs font-semibold text-slate-700">{customer.popNodeCode}</div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[150px]">
                            {customer.popNodeName || '—'}
                          </div>
                        </>
                      ) : (
                        <span className="text-[11px] font-semibold text-amber-700 whitespace-nowrap">
                          À compléter
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-slate-600 whitespace-nowrap">
                        {PLAN_LABELS[customer.planType] || customer.planType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${meta.badge}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}></span>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {customer.activeIncidentNumber ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenIncident(customer);
                          }}
                          className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {customer.activeIncidentNumber}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Aucune</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <ChevronRight className="w-4 h-4 text-slate-300 inline" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <div className="py-12 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-600">Aucun abonné ne correspond aux filtres.</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Modifiez la recherche ou réinitialisez les filtres.
            </p>
          </div>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-slate-900/30"
            onClick={() => setSelected(null)}
          ></div>
          <aside className="relative w-full max-w-md h-full bg-white border-l border-slate-200 shadow-xl overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold shrink-0">
                    {initials(selected.fullName)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{selected.fullName}</h3>
                    <p className="text-[11px] text-slate-400 font-mono">{selected.accountNumber}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={() => startEditing(selected)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Modifier
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-5">
              <StatusRow customer={selected} />

              {saveSuccess && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-[11px] font-medium text-emerald-700">
                    Fiche client mise à jour.
                  </span>
                </div>
              )}

              {!isEditing && selectedMissing.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-800">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Fiche incomplète
                  </div>
                  <p className="text-[11px] text-amber-700/80 mt-1">
                    À compléter : {selectedMissing.join(', ')}.
                  </p>
                  <button
                    type="button"
                    onClick={() => startEditing(selected)}
                    className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-amber-200 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Compléter la fiche
                  </button>
                </div>
              )}

              {isEditing ? (
                <CustomerEditForm
                  form={form}
                  popNodes={sortedPopNodes}
                  missing={selectedMissing}
                  saving={saving}
                  error={formError}
                  onChange={updateForm}
                  onSave={saveCustomer}
                />
              ) : (
                <>
                  <DetailSection title="Contact">
                    <DetailRow icon={<Phone className="w-3.5 h-3.5" />} label="Téléphone" value={selected.phoneNumber} />
                    <DetailRow icon={<Mail className="w-3.5 h-3.5" />} label="Email" value={selected.email || '—'} />
                    <DetailRow icon={<MapPin className="w-3.5 h-3.5" />} label="Adresse" value={selected.address} />
                  </DetailSection>

                  <DetailSection title="Rattachement réseau">
                    <DetailRow
                      icon={<Building2 className="w-3.5 h-3.5" />}
                      label="POP"
                      value={
                        selected.popNodeCode
                          ? `${selected.popNodeCode} — ${selected.popNodeName || ''}`
                          : 'À compléter'
                      }
                      highlight={selectedMissing.includes('POP')}
                    />
                    <DetailRow
                      icon={<Router className="w-3.5 h-3.5" />}
                      label="CPE"
                      value={cpeDisplay(selected)}
                      highlight={selectedMissing.includes('CPE')}
                    />
                    <DetailRow
                      icon={<Cable className="w-3.5 h-3.5" />}
                      label="Offre"
                      value={PLAN_LABELS[selected.planType] || selected.planType || 'À compléter'}
                      highlight={selectedMissing.includes('Offre')}
                    />
                    <DetailRow
                      icon={<MapPin className="w-3.5 h-3.5" />}
                      label="Position"
                      value={
                        hasRealPosition(selected)
                          ? `${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}`
                          : 'Non renseignée'
                      }
                    />
                  </DetailSection>
                </>
              )}

              <DetailSection title="Télémétrie">
                <DetailRow
                  icon={<Wifi className="w-3.5 h-3.5" />}
                  label="Connexion"
                  value={selected.isOnline ? 'En ligne' : 'Hors ligne'}
                />
                <DetailRow
                  icon={<Gauge className="w-3.5 h-3.5" />}
                  label="Ping"
                  value={`${selected.lastPingMs ?? 0} ms`}
                />
                <DetailRow
                  icon={<Activity className="w-3.5 h-3.5" />}
                  label="Puissance optique"
                  value={`${selected.lastOpticalPowerDbm ?? 0} dBm`}
                />
                <DetailRow
                  icon={<AlertTriangle className="w-3.5 h-3.5" />}
                  label="Perte de paquets"
                  value={`${selected.packetLossPercentage ?? 0} %`}
                />
                <DetailRow
                  icon={<Clock className="w-3.5 h-3.5" />}
                  label="Dernier contact"
                  value={formatDate(selected.lastSeenAt)}
                />
              </DetailSection>

              <DetailSection title="Panne en cours">
                {selected.activeIncidentId ? (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                    <div className="flex items-center gap-2 text-rose-700 text-xs font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {selected.activeIncidentNumber || 'Incident actif'}
                    </div>
                    <p className="text-[11px] text-rose-600/80 mt-1">
                      Cet abonné est rattaché à une panne non résolue.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleOpenIncident(selected)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-700 px-2.5 py-1.5 rounded-md cursor-pointer"
                    >
                      Ouvrir l'incident
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-[11px] font-medium text-emerald-700">
                      Aucune panne active pour cet abonné.
                    </span>
                  </div>
                )}
              </DetailSection>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

const SummaryCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: string;
  iconTone: string;
}> = ({ icon, label, value, tone, iconTone }) => (
  <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center gap-3">
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${iconTone}`}>{icon}</div>
    <div>
      <div className={`text-lg font-bold leading-none ${tone}`}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-1">{label}</div>
    </div>
  </div>
);

const FilterChip: React.FC<{
  active: boolean;
  label: string;
  dot?: string;
  onClick: () => void;
}> = ({ active, label, dot, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
      active
        ? 'bg-slate-900 text-white border-slate-900'
        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
    }`}
  >
    {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`}></span>}
    {label}
  </button>
);

const DetailSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h4 className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold mb-2">{title}</h4>
    <div className="space-y-2">{children}</div>
  </section>
);

const DetailRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}> = ({ icon, label, value, highlight }) => (
  <div
    className={`flex items-start gap-2.5 ${
      highlight
        ? 'rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 -mx-2'
        : ''
    }`}
  >
    <div className={`mt-0.5 ${highlight ? 'text-amber-500' : 'text-slate-400'}`}>{icon}</div>
    <div className="min-w-0">
      <div className={`text-[10px] ${highlight ? 'text-amber-600 font-semibold' : 'text-slate-400'}`}>
        {label}
      </div>
      <div
        className={`text-xs break-words ${
          highlight ? 'text-amber-800 font-semibold' : 'text-slate-800'
        }`}
      >
        {value}
      </div>
    </div>
  </div>
);

const INPUT_CLASS =
  'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white transition-colors';

const FormField: React.FC<{
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}> = ({ label, required, hint, children }) => (
  <label className="block">
    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide font-semibold text-slate-500 mb-1">
      {label}
      {required && (
        <span className="text-amber-600 normal-case tracking-normal font-bold">
          · à compléter
        </span>
      )}
    </span>
    {children}
    {hint && (
      <span className="block text-[10px] leading-snug text-slate-400 mt-1">
        {hint}
      </span>
    )}
  </label>
);

const CustomerEditForm: React.FC<{
  form: CustomerFormState;
  popNodes: POPNode[];
  missing: string[];
  saving: boolean;
  error: string | null;
  onChange: (patch: Partial<CustomerFormState>) => void;
  onSave: () => void;
}> = ({ form, popNodes, missing, saving, error, onChange, onSave }) => (
  <section className="space-y-4">
    <div>
      <h4 className="text-[10px] uppercase tracking-wide text-slate-400 font-semibold">
        Mise à jour de la fiche
      </h4>
      <p className="text-[11px] text-slate-500 mt-1">
        Complétez le POP, le CPE et l’offre. Le contact et l’adresse restent modifiables.
      </p>
    </div>

    <div className="rounded-lg border border-sky-100 bg-sky-50/70 px-3 py-2.5">
      <div className="flex items-start gap-2">
        <Info className="w-3.5 h-3.5 text-sky-600 mt-0.5 shrink-0" />
        <div className="text-[11px] leading-relaxed text-sky-900/80 space-y-0.5">
          <p>
            <span className="font-semibold text-sky-900">POP</span> : central optique
            auquel l’abonné est raccordé.
          </p>
          <p>
            <span className="font-semibold text-sky-900">CPE</span> : modem / ONT
            installé chez le client.
          </p>
          <p>
            <span className="font-semibold text-sky-900">Offre</span> : formule
            commerciale souscrite.
          </p>
        </div>
      </div>
    </div>

    {error && (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2">
        <AlertCircle className="w-3.5 h-3.5 text-rose-600 mt-0.5 shrink-0" />
        <span className="text-[11px] font-medium text-rose-700">{error}</span>
      </div>
    )}

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <FormField
        label="POP"
        required={missing.includes('POP')}
        hint="Ex. POP-YDE-CENTRE — Central Optique Yaoundé Centre-Ville (OLT-01)"
      >
        <select
          value={form.popNodeId}
          onChange={(e) => onChange({ popNodeId: e.target.value })}
          className={INPUT_CLASS}
        >
          <option value="">— Aucun POP sélectionné —</option>
          {popNodes.map((pop) => (
            <option key={pop.id} value={pop.id}>
              {pop.code} — {pop.name}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        label="Offre"
        required={missing.includes('Offre')}
        hint="Ex. Entreprise fibre dédiée"
      >
        <select
          value={form.planType}
          onChange={(e) => onChange({ planType: e.target.value })}
          className={INPUT_CLASS}
        >
          {PLAN_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        label="Modèle CPE"
        required={missing.includes('CPE')}
        hint="Ex. Huawei HG8245H5"
      >
        <input
          type="text"
          value={form.cpeModel}
          onChange={(e) => onChange({ cpeModel: e.target.value })}
          placeholder="Ex. Huawei HG8245H5"
          className={INPUT_CLASS}
        />
      </FormField>

      <FormField
        label="N° série CPE"
        required={missing.includes('CPE')}
        hint="Ex. ONT-HW-99210"
      >
        <input
          type="text"
          value={form.cpeSerialNumber}
          onChange={(e) => onChange({ cpeSerialNumber: e.target.value })}
          placeholder="Ex. ONT-HW-99210"
          className={INPUT_CLASS}
        />
      </FormField>
    </div>

    <div className="space-y-2.5">
      <FormField label="Nom complet">
        <input
          type="text"
          value={form.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          className={INPUT_CLASS}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <FormField label="Téléphone">
          <input
            type="tel"
            value={form.phoneNumber}
            onChange={(e) => onChange({ phoneNumber: e.target.value })}
            className={INPUT_CLASS}
          />
        </FormField>
        <FormField label="Email">
          <input
            type="email"
            value={form.email}
            onChange={(e) => onChange({ email: e.target.value })}
            className={INPUT_CLASS}
          />
        </FormField>
      </div>

      <FormField label="Adresse">
        <textarea
          rows={2}
          value={form.address}
          onChange={(e) => onChange({ address: e.target.value })}
          className={INPUT_CLASS}
        />
      </FormField>
    </div>

    <div className="flex justify-end">
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-60 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors cursor-pointer"
      >
        {saving ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Save className="w-3.5 h-3.5" />
        )}
        {saving ? 'Enregistrement…' : 'Enregistrer la fiche'}
      </button>
    </div>
  </section>
);

const StatusRow: React.FC<{ customer: Customer }> = ({ customer }) => {
  const meta = STATUS_META[customer.status] || STATUS_META.healthy;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${meta.badge}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}></span>
        {meta.label}
      </span>
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
          customer.isOnline
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-slate-100 text-slate-600 border-slate-200'
        }`}
      >
        {customer.isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
        {customer.isOnline ? 'En ligne' : 'Hors ligne'}
      </span>
    </div>
  );
};
