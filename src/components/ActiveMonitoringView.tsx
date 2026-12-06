import React, { useState } from 'react';
import {
  Radio,
  Search,
  Filter,
  Activity,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Wifi,
  RefreshCw,
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
  Zap,
  ShieldAlert
} from 'lucide-react';
import { Customer, VisualStatus, POPNode } from '../types/telecom';

interface ActiveMonitoringViewProps {
  customers: Customer[];
  popNodes: POPNode[];
  onTriggerDiagnostic: (customerId: string) => void;
  onSelectIncident: (incidentId: string) => void;
}

export const ActiveMonitoringView: React.FC<ActiveMonitoringViewProps> = ({
  customers,
  popNodes,
  onTriggerDiagnostic,
  onSelectIncident
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [nodeFilter, setNodeFilter] = useState<string>('all');
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);

  const filteredCustomers = customers.filter((cust) => {
    const matchesSearch =
      cust.accountNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cust.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cust.phoneNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cust.cpeSerialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cust.address.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || cust.status === statusFilter;
    const matchesNode = nodeFilter === 'all' || cust.popNodeId === nodeFilter;

    return matchesSearch && matchesStatus && matchesNode;
  });

  const handleRunDiagnostic = (customerId: string) => {
    setDiagnosingId(customerId);
    setTimeout(() => {
      onTriggerDiagnostic(customerId);
      setDiagnosingId(null);
    }, 600);
  };

  const getStatusBadge = (status: VisualStatus) => {
    switch (status) {
      case 'healthy':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            🟢 Healthy
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-50 text-yellow-800 border border-yellow-200">
            <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
            🟡 Warning
          </span>
        );
      case 'possible_issue':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
            🟠 Possible Incident
          </span>
        );
      case 'confirmed_incident':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-ping"></span>
            🔴 Confirmed Incident
          </span>
        );
    }
  };

  const counts = {
    healthy: customers.filter((c) => c.status === 'healthy').length,
    warning: customers.filter((c) => c.status === 'warning').length,
    possible_issue: customers.filter((c) => c.status === 'possible_issue').length,
    confirmed_incident: customers.filter((c) => c.status === 'confirmed_incident').length,
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Status Filter Pills */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-blue-600 animate-pulse" />
            <h2 className="text-base font-bold text-slate-900">Live Customer Monitoring Matrix</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time optical power (dBm), ping latency, and CPE status across all subscriber lines.
          </p>
        </div>

        {/* Visual Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-blue-50 text-blue-700 border border-blue-200/80'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({customers.length})
          </button>
          <button
            onClick={() => setStatusFilter('healthy')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === 'healthy'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 hover:text-emerald-700'
            }`}
          >
            🟢 Healthy ({counts.healthy})
          </button>
          <button
            onClick={() => setStatusFilter('warning')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === 'warning'
                ? 'bg-yellow-50 text-yellow-800 border border-yellow-200'
                : 'bg-slate-100 text-slate-600 hover:text-yellow-800'
            }`}
          >
            🟡 Warning ({counts.warning})
          </button>
          <button
            onClick={() => setStatusFilter('possible_issue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === 'possible_issue'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-slate-100 text-slate-600 hover:text-amber-800'
            }`}
          >
            🟠 Possible ({counts.possible_issue})
          </button>
          <button
            onClick={() => setStatusFilter('confirmed_incident')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              statusFilter === 'confirmed_incident'
                ? 'bg-red-50 text-red-700 border border-red-200'
                : 'bg-slate-100 text-slate-600 hover:text-red-700'
            }`}
          >
            🔴 Outage ({counts.confirmed_incident})
          </button>
        </div>
      </div>

      {/* Search and Node Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by account #, customer name, ONT serial number, or phone..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={nodeFilter}
            onChange={(e) => setNodeFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
          >
            <option value="all">All Central Offices / POP Nodes</option>
            {popNodes.map((node) => (
              <option key={node.id} value={node.id}>
                {node.code} - {node.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Customers Monitoring Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-600 uppercase font-mono text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Subscriber & Account</th>
                <th className="py-3 px-4">Address & Node</th>
                <th className="py-3 px-4">CPE ONT Model / Serial</th>
                <th className="py-3 px-4">Optical RX Level</th>
                <th className="py-3 px-4">Ping / Loss</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                    No subscriber records matching current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => {
                  const isDegraded = cust.status === 'warning' || cust.status === 'possible_issue';
                  const isOutage = cust.status === 'confirmed_incident';

                  return (
                    <tr
                      key={cust.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isOutage
                          ? 'bg-red-50/40'
                          : isDegraded
                          ? 'bg-amber-50/40'
                          : ''
                      }`}
                    >
                      {/* Visual Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(cust.status)}
                      </td>

                      {/* Subscriber Name & Plan */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{cust.fullName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-blue-600 font-semibold">{cust.accountNumber}</span>
                          <span>•</span>
                          <span className="text-slate-500">{cust.planType}</span>
                        </div>
                      </td>

                      {/* Address & Node */}
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800 line-clamp-1">{cust.address}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {cust.popNodeCode}
                        </div>
                      </td>

                      {/* CPE Serial */}
                      <td className="py-3.5 px-4 font-mono">
                        <div className="text-slate-800">{cust.cpeSerialNumber}</div>
                        <div className="text-[10px] text-slate-500">{cust.cpeModel}</div>
                      </td>

                      {/* Optical Power Level */}
                      <td className="py-3.5 px-4 font-mono">
                        <div
                          className={`font-bold ${
                            cust.lastOpticalPowerDbm < -30
                              ? 'text-red-600'
                              : cust.lastOpticalPowerDbm < -25
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {cust.lastOpticalPowerDbm} dBm
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {cust.lastOpticalPowerDbm < -30 ? 'LOS / Severed' : cust.lastOpticalPowerDbm < -25 ? 'High Loss' : 'Normal'}
                        </div>
                      </td>

                      {/* Ping / Packet Loss */}
                      <td className="py-3.5 px-4 font-mono">
                        <div className="text-slate-800">
                          {cust.lastPingMs === 0 ? 'Timeout' : `${cust.lastPingMs} ms`}
                        </div>
                        <div
                          className={`text-[10px] ${
                            cust.packetLossPercentage > 0 ? 'text-red-600 font-bold' : 'text-slate-500'
                          }`}
                        >
                          {cust.packetLossPercentage}% Loss
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleRunDiagnostic(cust.id)}
                            disabled={diagnosingId === cust.id}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-medium border border-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                            title="Run instant ping & optical power diagnostic test"
                          >
                            <RefreshCw className={`w-3 h-3 text-blue-600 ${diagnosingId === cust.id ? 'animate-spin' : ''}`} />
                            Test Ping
                          </button>

                          {cust.activeIncidentId && (
                            <button
                              onClick={() => onSelectIncident(cust.activeIncidentId!)}
                              className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded text-xs font-semibold border border-red-200 flex items-center gap-1 cursor-pointer"
                            >
                              View Incident <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
