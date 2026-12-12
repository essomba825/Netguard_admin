import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  X,
  XCircle
} from 'lucide-react';
import { NetGuardAdminApi } from '../utils/netguardApi';

const money = (value: number) => `${Number(value || 0).toLocaleString('fr-FR')} FCFA`;

export const PaymentsView: React.FC = () => {
  const [plans, setPlans] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [activeSection, setActiveSection] = useState<'pending' | 'invoices' | 'plans'>('pending');
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanCode, setNewPlanCode] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [planId, setPlanId] = useState('');
  const [periodLabel, setPeriodLabel] = useState('Abonnement Internet');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentToConfirm, setPaymentToConfirm] = useState<any | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [planData, customerData, invoiceData, paymentData] = await Promise.all([
        NetGuardAdminApi.getBillingPlans(),
        NetGuardAdminApi.getCustomers(),
        NetGuardAdminApi.getInvoices(),
        NetGuardAdminApi.getPayments()
      ]);
      setPlans(planData);
      setCustomers(customerData);
      setInvoices(invoiceData);
      setPayments(paymentData);
      setPriceDrafts(Object.fromEntries(planData.map((plan: any) => [plan.id, String(plan.monthly_price_fcfa)])));
    } catch (e: any) {
      setError(e?.message || 'Impossible de charger la facturation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const pendingPayments = useMemo(() => payments.filter((payment) => payment.status === 'PENDING'), [payments]);
  const totalOutstanding = useMemo(
    () => invoices.filter((invoice) => invoice.status !== 'PAID').reduce((sum, invoice) => sum + Number(invoice.remaining_amount || 0), 0),
    [invoices]
  );
  const totalConfirmed = useMemo(
    () => payments.filter((payment) => payment.status === 'CONFIRMED').reduce((sum, payment) => sum + Number(payment.amount_fcfa || 0), 0),
    [payments]
  );

  const selectPlan = (id: string) => {
    setPlanId(id);
    const plan = plans.find((item) => String(item.id) === id);
    if (plan) setAmount(String(plan.monthly_price_fcfa || ''));
  };

  const selectCustomer = (id: string) => {
    setCustomerId(id);
    const customer = customers.find((item) => String(item.id) === id);
    const plan = plans.find((item) => item.code === customer?.plan_type);
    if (plan) selectPlan(String(plan.id));
  };

  const savePlanPrice = async (plan: any) => {
    setSaving(true);
    setError('');
    try {
      await NetGuardAdminApi.updateBillingPlan(plan.id, {
        monthly_price_fcfa: Number(priceDrafts[plan.id] || 0)
      });
      setNotice(`Prix de « ${plan.name} » mis à jour pour les prochaines factures.`);
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de modifier ce forfait.');
    } finally {
      setSaving(false);
    }
  };

  const createPlan = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const generatedCode = newPlanName.trim().toUpperCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      const code = (newPlanCode.trim() || generatedCode).toUpperCase();
      if (!newPlanName.trim() || !code || !newPlanPrice || Number(newPlanPrice) <= 0) {
        throw new Error('Nom, code et prix mensuel supérieur à zéro sont obligatoires.');
      }
      await NetGuardAdminApi.createBillingPlan({
        name: newPlanName.trim(),
        code,
        monthly_price_fcfa: Number(newPlanPrice),
        is_active: true
      });
      setNotice(`Forfait « ${newPlanName.trim()} » ajouté.`);
      setShowPlanForm(false);
      setNewPlanName('');
      setNewPlanCode('');
      setNewPlanPrice('');
      setActiveSection('plans');
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de créer ce forfait.');
    } finally {
      setSaving(false);
    }
  };

  const createInvoice = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      if (!customerId || !amount || Number(amount) <= 0 || !dueDate) {
        throw new Error('Client, montant et date d’échéance sont obligatoires.');
      }
      await NetGuardAdminApi.createInvoice({
        customer: customerId,
        plan: planId || null,
        period_label: periodLabel,
        amount_fcfa: Number(amount),
        due_date: dueDate
      });
      setNotice('Facture créée. Elle est maintenant visible dans NetGuard mobile.');
      setShowInvoiceForm(false);
      setActiveSection('invoices');
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de créer la facture.');
    } finally {
      setSaving(false);
    }
  };

  const generateMonthly = async () => {
    setSaving(true);
    setError('');
    try {
      const result = await NetGuardAdminApi.generateMonthlyInvoices();
      setNotice(result.created > 0
        ? `${result.created} facture(s) mensuelle(s) créée(s), sans doublon.`
        : 'Toutes les factures du mois existent déjà.');
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de générer les factures du mois.');
    } finally {
      setSaving(false);
    }
  };

  const openConfirmation = (payment: any) => {
    setTransactionId(payment.transaction_id || '');
    setPaymentToConfirm(payment);
  };

  const confirm = async () => {
    if (!paymentToConfirm) return;
    setSaving(true);
    setError('');
    try {
      await NetGuardAdminApi.confirmPayment(paymentToConfirm.id, transactionId);
      setNotice(`Paiement ${paymentToConfirm.reference} confirmé. La facture est recalculée.`);
      setPaymentToConfirm(null);
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de confirmer ce paiement.');
    } finally {
      setSaving(false);
    }
  };

  const reject = async (payment: any) => {
    if (!window.confirm(`Rejeter le paiement ${payment.reference} ?`)) return;
    setSaving(true);
    setError('');
    try {
      await NetGuardAdminApi.rejectPayment(payment.id, 'Rejeté depuis le NOC');
      setNotice(`Paiement ${payment.reference} rejeté.`);
      await loadAll();
    } catch (e: any) {
      setError(e?.message || 'Impossible de rejeter ce paiement.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" /> Facturation
          </h2>
          <p className="text-sm text-slate-500 mt-1">Les paiements à vérifier d’abord, le reste ensuite.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadAll} className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50" title="Actualiser">
            <RefreshCw className="w-4 h-4" />
          </button>
          <button onClick={() => setShowInvoiceForm(true)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800">
            <Plus className="w-4 h-4" /> Nouvelle facture
          </button>
        </div>
      </div>

      {error && <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><AlertCircle className="w-4 h-4 mt-0.5" />{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

      <div className="grid sm:grid-cols-3 gap-3">
        <SummaryCard label="À vérifier" value={String(pendingPayments.length)} detail="paiements en attente" tone="amber" />
        <SummaryCard label="Reste à encaisser" value={money(totalOutstanding)} detail="toutes factures ouvertes" tone="slate" />
        <SummaryCard label="Confirmé" value={money(totalConfirmed)} detail="paiements validés" tone="emerald" />
      </div>

      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {([
          ['pending', `À vérifier (${pendingPayments.length})`],
          ['invoices', 'Factures'],
          ['plans', 'Forfaits & tarifs']
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveSection(id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${activeSection === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <div className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Chargement…</div>}

      {activeSection === 'pending' && (
        <section className="space-y-3">
          {pendingPayments.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="font-semibold text-emerald-900">Aucun paiement à vérifier</p>
              <p className="text-xs text-emerald-700 mt-1">Les nouvelles demandes des clients apparaîtront ici.</p>
            </div>
          ) : pendingPayments.map((payment) => (
            <article key={payment.id} className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">{payment.customer_name}</h3>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">En vérification</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{payment.invoice_number} · {payment.operator_label} · {payment.phone_number}</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">{payment.reference}</p>
                </div>
                <p className="text-2xl font-bold text-slate-900">{money(payment.amount_fcfa)}</p>
                <div className="flex gap-2">
                  <button onClick={() => openConfirmation(payment)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700">
                    <Check className="w-4 h-4" /> Confirmer
                  </button>
                  <button onClick={() => reject(payment)} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50">
                    <XCircle className="w-4 h-4" /> Rejeter
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {activeSection === 'invoices' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Cycle mensuel</h3>
              <p className="text-xs text-slate-500 mt-1">Crée la première facture à l’inscription et une seule par client et par mois.</p>
            </div>
            <button onClick={generateMonthly} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              <Plus className="w-4 h-4" /> Générer les factures du mois
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
          {invoices.map((invoice) => {
            const paidRatio = invoice.amount_fcfa > 0 ? Math.min(100, Math.round((invoice.confirmed_amount / invoice.amount_fcfa) * 100)) : 0;
            return (
              <article key={invoice.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{invoice.period_label}</h3>
                    <p className="text-xs text-slate-500 mt-1">{invoice.customer_name}</p>
                    <p className="text-[11px] font-mono text-slate-400 mt-1">{invoice.invoice_number}</p>
                  </div>
                  <StatusBadge status={invoice.status} label={invoice.status_label} />
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className="text-2xl font-bold text-slate-900">{money(invoice.remaining_amount)}</p>
                  <p className="text-xs text-slate-400">sur {money(invoice.amount_fcfa)}</p>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 mt-3 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${paidRatio}%` }} /></div>
                <p className="text-xs text-slate-500 mt-3">Échéance : {invoice.due_date}</p>
                {invoice.reminder_message && <p className="text-xs text-amber-700 mt-2">{invoice.reminder_message}</p>}
              </article>
            );
          })}
          {invoices.length === 0 && <p className="text-sm text-slate-500">Aucune facture. Utilisez « Nouvelle facture » pour commencer.</p>}
          </div>
        </section>
      )}

      {activeSection === 'plans' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3">
            <p className="text-xs text-sky-800">Le prix modifié s’applique aux prochaines factures. Les factures déjà créées ne changent pas.</p>
            <button onClick={() => setShowPlanForm(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-3 py-2 text-xs font-bold text-white hover:bg-sky-800">
              <Plus className="w-4 h-4" /> Ajouter un forfait
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {plans.map((plan) => (
              <article key={plan.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold text-slate-900">{plan.name}</h3>
                <p className="text-xs text-slate-400 mt-1">{plan.code}</p>
                <div className="flex gap-2 mt-4">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min="0"
                      value={priceDrafts[plan.id] ?? ''}
                      onChange={(e) => setPriceDrafts((old) => ({ ...old, [plan.id]: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">FCFA/mois</span>
                  </div>
                  <button onClick={() => savePlanPrice(plan)} disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                    <Save className="w-4 h-4" /> Enregistrer
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {showPlanForm && (
        <Modal title="Ajouter un forfait" onClose={() => setShowPlanForm(false)}>
          <form onSubmit={createPlan} className="space-y-4">
            <Field label="Nom du forfait">
              <input autoFocus required value={newPlanName} onChange={(e) => setNewPlanName(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="Ex : Fibre Famille 200 Mbps" />
            </Field>
            <Field label="Code unique (automatique si vide)">
              <input value={newPlanCode} onChange={(e) => setNewPlanCode(e.target.value.toUpperCase())} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono" placeholder="FIBER_FAMILY_200" />
            </Field>
            <Field label="Prix mensuel (FCFA)">
              <input required type="number" min="1" value={newPlanPrice} onChange={(e) => setNewPlanPrice(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="15000" />
            </Field>
            <button disabled={saving} className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {saving ? 'Ajout…' : 'Ajouter le forfait'}
            </button>
          </form>
        </Modal>
      )}

      {showInvoiceForm && (
        <Modal title="Nouvelle facture" onClose={() => setShowInvoiceForm(false)}>
          <form onSubmit={createInvoice} className="space-y-4">
            <Field label="Client">
              <select required value={customerId} onChange={(e) => selectCustomer(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                <option value="">Sélectionner un client…</option>
                {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.full_name} — {customer.account_number}</option>)}
              </select>
            </Field>
            <Field label="Forfait">
              <select value={planId} onChange={(e) => selectPlan(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm">
                <option value="">Aucun forfait — montant libre</option>
                {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {money(plan.monthly_price_fcfa)}</option>)}
              </select>
            </Field>
            <Field label="Libellé de la période">
              <input required value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="Ex : Abonnement Janvier 2027" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Montant (FCFA)">
                <input required type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
              </Field>
              <Field label="Échéance">
                <input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
              </Field>
            </div>
            <button disabled={saving} className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {saving ? 'Création…' : 'Créer la facture'}
            </button>
          </form>
        </Modal>
      )}

      {paymentToConfirm && (
        <Modal title="Confirmer le paiement" onClose={() => setPaymentToConfirm(null)}>
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <p className="font-bold text-slate-900">{money(paymentToConfirm.amount_fcfa)} · {paymentToConfirm.operator_label}</p>
            <p className="text-xs text-slate-500 mt-1">{paymentToConfirm.customer_name} · {paymentToConfirm.phone_number}</p>
            <p className="text-xs font-mono text-slate-400 mt-1">{paymentToConfirm.reference}</p>
          </div>
          <div className="mt-4">
            <Field label="Identifiant de transaction (recommandé)">
              <input autoFocus value={transactionId} onChange={(e) => setTransactionId(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm" placeholder="Ex : MP241215…" />
            </Field>
          </div>
          <p className="text-xs text-slate-500 mt-3">Confirmez uniquement après avoir vérifié la transaction chez l’opérateur.</p>
          <button onClick={confirm} disabled={saving} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
            {saving ? 'Confirmation…' : 'Confirmer définitivement'}
          </button>
        </Modal>
      )}
    </div>
  );
};

const SummaryCard: React.FC<{ label: string; value: string; detail: string; tone: 'amber' | 'slate' | 'emerald' }> = ({ label, value, detail, tone }) => {
  const tones = {
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
    slate: 'border-slate-200 bg-white text-slate-900',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-900'
  };
  return <div className={`rounded-2xl border p-4 ${tones[tone]}`}><p className="text-xs font-semibold opacity-70">{label}</p><p className="text-xl font-bold mt-1">{value}</p><p className="text-[11px] opacity-60 mt-1">{detail}</p></div>;
};

const StatusBadge: React.FC<{ status: string; label: string }> = ({ status, label }) => {
  const classes = status === 'PAID' ? 'bg-emerald-100 text-emerald-800' : status === 'PENDING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700';
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${classes}`}>{label}</span>;
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="block"><span className="block text-xs font-semibold text-slate-600 mb-1.5">{label}</span>{children}</label>
);

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-bold text-slate-900 flex items-center gap-2"><FileText className="w-4 h-4 text-slate-400" />{title}</h3>
        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"><X className="w-4 h-4" /></button>
      </div>
      {children}
    </div>
  </div>
);

export default PaymentsView;
