import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { ActiveMonitoringView } from './components/ActiveMonitoringView';
import { IncidentDetectionView } from './components/IncidentDetectionView';
import { IncidentInvestigationView } from './components/IncidentInvestigationView';
import { GeographicMapView } from './components/GeographicMapView';
import { CustomersListView } from './components/CustomersListView';
import { TechnicianManagementView } from './components/TechnicianManagementView';
import { CustomerCommunicationView } from './components/CustomerCommunicationView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { PaymentsView } from './components/PaymentsView';
import { NocCopilotView } from './components/NocCopilotView';
import { GatewaySmsLogsView } from './components/GatewaySmsLogsView';
import { AnalyticsView } from './components/AnalyticsView';
import { DjangoModelsView } from './components/DjangoModelsView';
import { SimulateOutageModal } from './components/SimulateOutageModal';
import { ManualStatusUpdateModal } from './components/ManualStatusUpdateModal';
import { CinematicTechnicianOverlay, CinematicEventData } from './components/CinematicTechnicianOverlay';
import { getBaseUrl, NetGuardAdminApi } from './utils/netguardApi';
import { LoginView } from './components/LoginView';
import { getOutageScenario } from './data/outageScenarios';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';

import {
  Customer,
  Incident,
  IncidentStage,
  NetworkMetrics,
  CustomerNotification,
  Announcement,
  POPNode,
  Technician,
  TechnicianStatus,
  NOCMessage,
  AutoGroupResult
} from './types/telecom';

/**
 * Neutral, empty network metrics used until the backend reports real values.
 * No mock/demo numbers are injected into the initial application state.
 */
const EMPTY_METRICS: NetworkMetrics = {
  totalSubscribers: 0,
  healthyCount: 0,
  warningCount: 0,
  possibleCount: 0,
  confirmedCount: 0,
  activeIncidentsCount: 0,
  availableTechniciansCount: 0,
  ongoingInterventionsCount: 0,
  averageMttrMinutes: 0,
  networkSlaPercent: 0
};

/**
 * Keep only well-formed conversation entries coming from the assignment.
 * The backend already merges NOC and field messages by id.
 */
function normalizeNocMessages(raw: any): NOCMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && typeof m === 'object' && m.id && m.text)
    .map((m) => ({
      id: String(m.id),
      sender:
        m.sender === 'TECH' || m.sender === 'NOC_DISPATCHER' || m.sender === 'SYSTEM'
          ? m.sender
          : 'SYSTEM',
      senderName: String(m.senderName || 'NetGuard'),
      text: String(m.text),
      timestamp: String(m.timestamp || new Date().toISOString())
    }));
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [isAuthInitializing, setIsAuthInitializing] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('map');

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [popNodes, setPopNodes] = useState<POPNode[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [metrics, setMetrics] = useState<NetworkMetrics>(EMPTY_METRICS);
  const [groupedClusters, setGroupedClusters] = useState<AutoGroupResult[]>([]);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState<boolean>(false);
  const [isManualUpdateModalOpen, setIsManualUpdateModalOpen] = useState<boolean>(false);
  const [cinematicEvent, setCinematicEvent] = useState<CinematicEventData | null>(null);
  const [customerIncompleteFocus, setCustomerIncompleteFocus] = useState<number>(0);
  const [showClientReminder, setShowClientReminder] = useState<boolean>(false);
  const [reminderHovered, setReminderHovered] = useState<boolean>(false);
  const reminderShownRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    if (!NetGuardAdminApi.getAuthToken()) {
      NetGuardAdminApi.clearSession();
      setIsAuthInitializing(false);
      return () => {
        active = false;
      };
    }

    NetGuardAdminApi.getAuthenticatedUser()
      .then((user) => {
        if (!['OPERATOR', 'ADMIN'].includes(user.role)) {
          throw new Error('Ce compte n’a pas accès à l’interface NOC.');
        }
        if (active) setCurrentUser(user);
      })
      .catch((error) => {
        if (!active) return;
        console.warn('Saved NOC session is invalid; login is required.', error);
        NetGuardAdminApi.clearSession();
        setCurrentUser(null);
      })
      .finally(() => {
        if (active) setIsAuthInitializing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    NetGuardAdminApi.logout();
    setCurrentUser(null);
  };

  const fetchDashboardData = async () => {
    try {
      const [incidentsData, customersData, popNodesData, techniciansData, overviewMetrics, notificationsData, assignmentsData, announcementsData] = await Promise.all([
        NetGuardAdminApi.getIncidents(),
        NetGuardAdminApi.getCustomers(),
        NetGuardAdminApi.getPopNodes(),
        NetGuardAdminApi.getTechnicians(),
        NetGuardAdminApi.getOverview(),
        NetGuardAdminApi.getNotifications().catch(() => []),
        NetGuardAdminApi.getAssignments().catch(() => []),
        NetGuardAdminApi.getAnnouncements().catch(() => [])
      ]);

      const assignmentsByIncident = new Map<string, any>();
      (assignmentsData || []).forEach((a: any) => {
        if (a.incident && !assignmentsByIncident.has(a.incident)) {
          assignmentsByIncident.set(a.incident, a);
        }
      });

      const mappedIncidents = incidentsData.map((inc: any) => {
        const activeAssignment = assignmentsByIncident.get(inc.id);
        return ({
        id: inc.id,
        incidentNumber: inc.incident_number,
        title: inc.title,
        description: inc.description || '',
        severity: inc.severity,
        category: inc.category,
        stage: inc.stage,
        popNodeId: inc.pop_node,
        popNodeCode: inc.pop_node_code || '',
        regionName: inc.region_name || '',
        affectedCustomersCount: inc.affected_customers_count || 0,
        affectedCustomerIds: inc.affected_customer_ids || [],
        probableCause: inc.probable_cause || '',
        aiConfidenceScore: inc.ai_confidence_score || 0,
        isGroupedMaster: inc.is_grouped_master || false,
        groupedReportsCount: inc.grouped_reports_count || 0,
        assignedTechnicianId: activeAssignment?.technician || inc.assigned_technician || undefined,
        assignedTechnicianName:
          inc.assigned_technician_name || activeAssignment?.technician_name || undefined,
        assignmentId: activeAssignment?.id || undefined,
        assignmentStatus: activeAssignment?.status || undefined,
        detectedAt: inc.detected_at,
        confirmedAt: inc.confirmed_at || undefined,
        resolvedAt: inc.resolved_at || undefined,
        timeline: (inc.timeline || []).map((t: any) => ({
          id: t.id,
          timestamp: t.timestamp,
          stage: t.stage,
          title: t.title,
          description: t.description,
          author: t.author
        })),
        internalNotes: inc.internal_notes || [],
        nocMessages: normalizeNocMessages(
          activeAssignment?.field_diagnostic_data?.nocMessages
        )
        });
      });

      const mappedCustomers = customersData.map((c: any) => ({
        id: c.id,
        accountNumber: c.account_number,
        fullName: c.full_name,
        phoneNumber: c.phone_number,
        email: c.email,
        address: c.address,
        popNodeId: c.pop_node,
        popNodeCode: c.pop_node_code || '',
        popNodeName: c.pop_node_name || '',
        cpeSerialNumber: c.cpe_serial_number,
        cpeModel: c.cpe_model,
        planType: c.plan_type,
        status: c.status,
        latitude: c.latitude,
        longitude: c.longitude,
        lastPingMs: c.last_ping_ms ?? 0,
        lastOpticalPowerDbm: c.last_optical_power_dbm ?? 0,
        packetLossPercentage: c.packet_loss_percentage ?? 0,
        isOnline: c.is_online ?? false,
        lastSeenAt: c.last_seen_at || null,
        activeIncidentId: c.active_incident || undefined,
        activeIncidentNumber: c.active_incident_number || null,
        missingFields: Array.isArray(c.missing_fields) ? c.missing_fields : [],
        updatedAt: c.updated_at
      }));

      const mappedPopNodes = popNodesData.map((p: any) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        type: p.node_type,
        status: p.status,
        connectedSubscribers: p.connected_subscribers_count || 0,
        capacityGbps: p.capacity_gbps ?? 0,
        latitude: p.latitude,
        longitude: p.longitude,
        address: p.address || ''
      }));

      const mappedTechnicians = techniciansData.map((t: any) => ({
        id: t.id,
        name: t.name,
        avatarUrl: t.avatarUrl || '/avatar.png',
        phoneNumber: t.phone_number || '',
        email: t.email || '',
        status: t.status,
        assignedVehicle: t.assigned_vehicle || '',
        skills: t.skills || [],
        currentLatitude: t.current_latitude || 0,
        currentLongitude: t.current_longitude || 0,
        locationAccuracy: t.location_accuracy ?? null,
        locationUpdatedAt: t.location_updated_at || null,
        assignedRegion: t.assigned_region || '',
        completedInterventions: t.completed_interventions_count || 0,
        activeIncidentId: t.active_incident || undefined,
        activeIncidentNumber: t.active_incident_number || undefined
      }));

      const mappedNotifications = notificationsData.map((n: any) => ({
        id: n.id,
        incidentId: n.incident,
        customerName: n.customer_name || 'Abonné',
        channel: n.channel,
        recipientContact: n.recipient_contact,
        messageBody: n.message_body,
        status: n.status,
        sentAt: n.sent_at
      }));

      const mappedAnnouncements: Announcement[] = (announcementsData || []).map((a: any) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        severity: a.severity,
        severityLabel: a.severity_label,
        audience: a.audience,
        audienceLabel: a.audience_label,
        targetPopId: a.target_pop || undefined,
        targetPopCode: a.target_pop_code || undefined,
        targetPopName: a.target_pop_name || undefined,
        status: a.status,
        statusLabel: a.status_label,
        publishAt: a.publish_at,
        expiresAt: a.expires_at || undefined,
        createdByName: a.created_by_name || undefined,
        isActive: a.is_active
      }));

      setIncidents(mappedIncidents);
      setCustomers(mappedCustomers);
      setPopNodes(mappedPopNodes);
      setTechnicians(mappedTechnicians);
      setMetrics(overviewMetrics);
      setNotifications(mappedNotifications);
      setAnnouncements(mappedAnnouncements);

      if (mappedIncidents.length > 0 && !selectedIncidentId) {
        setSelectedIncidentId(mappedIncidents[0].id);
      }
    } catch (e) {
      console.error('Failed to load real dashboard data', e);
    }
  };

  useEffect(() => {
    if (!currentUser) return;
    fetchDashboardData();

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource(`${getBaseUrl()}/api/v1/monitoring/events/stream/`);
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'TELEMETRY_TICK') {
            fetchDashboardData();
          }
        } catch (err) {
          console.error('Error parsing SSE telemetry tick', err);
        }
      };
    } catch (err) {
      console.warn('Failed to construct EventSource', err);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [currentUser]);

  // Handle manual update from Gemini AI WhatsApp/Screenshot Modal
  const handleIncidentUpdated = (updatedIncident: Incident, newNotification?: CustomerNotification) => {
    setIncidents((prev) =>
      prev.map((inc) => (inc.id === updatedIncident.id ? updatedIncident : inc))
    );
    if (newNotification) {
      setNotifications((prev) => [newNotification, ...prev]);
    }
  };

  // Navigate to Investigation tab for a specific incident
  const handleSelectIncident = (incidentId: string) => {
    setSelectedIncidentId(incidentId);
    setActiveTab('investigation');
  };

  // Trigger cinematic technician overlay using real dispatch data
  const handleTriggerCinematicDemo = (type: 'dispatched' | 'arrived' | 'busy') => {
    const tech = technicians[0];
    if (!tech) return;

    const incident =
      incidents.find((i) => i.id === tech.activeIncidentId) ||
      incidents.find((i) => i.assignedTechnicianId === tech.id) ||
      incidents[0];

    setCinematicEvent({
      type,
      technicianName: tech.name,
      technicianAvatarUrl: tech.avatarUrl || '/avatar.png',
      vehicle: tech.assignedVehicle,
      incidentNumber: incident?.incidentNumber || tech.activeIncidentNumber || '',
      location: incident?.regionName || tech.assignedRegion || '',
      timeEstimate: type === 'arrived' ? 'Technicien sur site' : 'Déplacement GPS actif'
    });
  };

  // Update Incident Stage lifecycle
  const handleUpdateStage = async (incidentId: string, newStage: IncidentStage) => {
    try {
      await NetGuardAdminApi.updateIncidentStage(incidentId, newStage);
      await fetchDashboardData();
    } catch (e) {
      console.error('Failed to update stage on backend', e);
    }
  };

  /**
   * Single status entry point shared with the technician app: the incident,
   * the assignment, the technician and the chat stay aligned.
   */
  const handleUpdateIncidentStatus = async (
    incidentId: string,
    status: 'CONFIRMED' | 'EN_ROUTE' | 'ON_SITE' | 'IN_PROGRESS' | 'RESOLVED',
    note?: string
  ) => {
    try {
      await NetGuardAdminApi.updateIncidentStatus(incidentId, status, note);
      await fetchDashboardData();
    } catch (e) {
      console.error('Failed to update incident status on backend', e);
    }
  };

  // Assign Technician to Incident
  const handleAssignTechnician = async (incidentId: string, techId: string) => {
    const tech = technicians.find((t) => t.id === techId);
    const incident = incidents.find((i) => i.id === incidentId);

    if (!tech || !incident) return;

    if ((tech.status === 'busy' || tech.status === 'traveling' || tech.status === 'on_site') && tech.activeIncidentId && tech.activeIncidentId !== incidentId) {
      setCinematicEvent({
        type: 'busy',
        technicianName: tech.name,
        vehicle: tech.assignedVehicle,
        incidentNumber: tech.activeIncidentNumber || 'INC-2026-ENGAGED'
      });
      return;
    }

    try {
      await NetGuardAdminApi.assignTechnician(incident.id, tech.id, 'Dispatché depuis la plateforme NOC');
      await fetchDashboardData();

      setCinematicEvent({
        type: 'dispatched',
        technicianName: tech.name,
        technicianAvatarUrl: tech.avatarUrl || '/avatar.png',
        vehicle: tech.assignedVehicle,
        incidentNumber: incident.incidentNumber,
        location: incident.regionName || 'Zone Optique Intervenante',
        timeEstimate: 'Déplacement GPS actif ~15 mins'
      });
    } catch (e) {
      console.error('Failed to assign technician on backend', e);
    }
  };

  // Add Internal Operator Note
  const handleAddNote = async (incidentId: string, noteText: string) => {
    try {
      await NetGuardAdminApi.addIncidentNote(incidentId, noteText);
      await fetchDashboardData();
    } catch (e) {
      console.error('Failed to add note on backend', e);
    }
  };

  // Soft update of a customer administrative record (POP, CPE, offer, contact)
  const handleUpdateCustomer = async (customerId: string, payload: any) => {
    await NetGuardAdminApi.updateCustomer(customerId, payload);
    await fetchDashboardData();
  };

  // Refresh CPE telemetry from the backend (no fabricated local values)
  const handleTriggerDiagnostic = async (customerId: string) => {
    console.info(`Diagnostic demandé pour l'abonné ${customerId} — relecture de la télémétrie backend.`);
    await fetchDashboardData();
  };

  // Confirm Cluster -> Create Master Incident
  const handleConfirmCluster = async (cluster: AutoGroupResult) => {
    try {
      const payload = {
        title: cluster.title,
        description: `Aggregated from ${cluster.affectedCount} incoming customer telemetry reports in ${cluster.region}.`,
        severity: 'high',
        category: 'FIBER_CUT',
        stage: 'INCIDENT_CONFIRMED',
        region_name: cluster.region,
        affected_customers_count: cluster.affectedCount,
        probable_cause: cluster.probableRootCause,
        ai_confidence_score: cluster.confidenceScore,
        is_grouped_master: true,
        grouped_reports_count: cluster.affectedCount,
        internal_notes: ['Created via AI Correlation Engine. High probability of fiber trunk cut.']
      };
      await NetGuardAdminApi.createIncident(payload);
      await fetchDashboardData();
    } catch (e) {
      console.error('Failed to promote cluster on backend', e);
    }
  };

  // Dispatch Multi-Channel Broadcast
  const handleSendBroadcast = async (
    incidentId: string,
    channel: 'SMS' | 'WhatsApp' | 'Email' | 'App Push',
    message: string,
    audience: 'ALL' | 'B2B' | 'B2C'
  ) => {
    const channelMap = {
      SMS: 'SMS',
      WhatsApp: 'WHATSAPP',
      Email: 'EMAIL',
      'App Push': 'APP_PUSH'
    } as const;
    await NetGuardAdminApi.sendBroadcast({
      incident_id: incidentId,
      channel: channelMap[channel],
      message,
      audience
    });
    void fetchDashboardData();
  };

  // Announcements published from the NOC toward the NetGuard customer app
  const handleCreateAnnouncement = async (payload: any) => {
    await NetGuardAdminApi.createAnnouncement(payload);
    await fetchDashboardData();
  };

  const handleUpdateAnnouncement = async (announcementId: string, payload: any) => {
    await NetGuardAdminApi.updateAnnouncement(announcementId, payload);
    await fetchDashboardData();
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    await NetGuardAdminApi.deleteAnnouncement(announcementId);
    await fetchDashboardData();
  };

  // Update Technician Status
  const handleUpdateTechStatus = async (techId: string, status: TechnicianStatus) => {
    try {
      await NetGuardAdminApi.request(`technicians/${techId}/status/`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      await fetchDashboardData();

      const tech = technicians.find((t) => t.id === techId);
      if (tech) {
        if (status === 'on_site') {
          setCinematicEvent({
            type: 'arrived',
            technicianName: tech.name,
            technicianAvatarUrl: tech.avatarUrl || '/avatar.png',
            vehicle: tech.assignedVehicle,
            location: tech.assignedRegion || 'Nœud Optique Raccordé',
            incidentNumber: tech.activeIncidentNumber || 'INC-2026-SITE'
          });
        }
      }
    } catch (e) {
      console.error('Failed to update tech status on backend', e);
    }
  };

  // Trigger Outage Simulation Scenario
  const handleTriggerOutageScenario = async (scenarioId: string) => {
    const scenario = getOutageScenario(scenarioId);
    if (!scenario) return;

    try {
      await NetGuardAdminApi.createIncident(scenario.payload);
      await fetchDashboardData();
      setActiveTab('investigation');
    } catch (e) {
      console.error('Failed to trigger simulation on backend', e);
    }
  };

  const incompleteCustomers = useMemo(
    () => customers.filter((c) => (c.missingFields?.length ?? 0) > 0),
    [customers]
  );

  const canShowClientReminder =
    !!currentUser && ['ADMIN', 'OPERATOR'].includes(currentUser.role);

  // Show the reminder again on each new connection.
  useEffect(() => {
    reminderShownRef.current = false;
    setShowClientReminder(false);
    setReminderHovered(false);
  }, [currentUser]);

  // Wait for the customer data, then reveal the toast after a short delay.
  useEffect(() => {
    if (!canShowClientReminder || reminderShownRef.current) return;
    if (incompleteCustomers.length === 0) return;

    const timer = setTimeout(() => {
      reminderShownRef.current = true;
      setShowClientReminder(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, [canShowClientReminder, incompleteCustomers.length]);

  // Auto-dismiss after a few seconds, paused while the pointer is over it.
  useEffect(() => {
    if (!showClientReminder || reminderHovered) return;
    const timer = setTimeout(() => setShowClientReminder(false), 9000);
    return () => clearTimeout(timer);
  }, [showClientReminder, reminderHovered]);

  const openIncompleteCustomers = () => {
    setCustomerIncompleteFocus((value) => value + 1);
    setActiveTab('customers');
    setShowClientReminder(false);
  };

  if (isAuthInitializing) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300" role="status">
        Vérification de votre compte Django…
      </main>
    );
  }

  if (!currentUser) {
    return <LoginView onLoginSuccess={(u) => setCurrentUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-blue-500 selection:text-white">
      {/* Navbar & Global Status Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        metrics={metrics}
        onOpenSimulateModal={() => setIsSimulateModalOpen(true)}
        onOpenManualUpdateModal={() => setIsManualUpdateModalOpen(true)}
        unreadAlertsCount={incidents.filter((i) => i.stage !== 'RESOLVED').length}
        currentUser={currentUser}
        onLogout={handleLogout}
        incompleteCustomersCount={incompleteCustomers.length}
      />

      {/* Main Content Body */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'dashboard' && (
          <DashboardView
            metrics={metrics}
            incidents={incidents}
            popNodes={popNodes}
            customers={customers}
            technicians={technicians}
            onSelectIncident={handleSelectIncident}
            onNavigateTab={setActiveTab}
            onOpenSimulateModal={() => setIsSimulateModalOpen(true)}
          />
        )}

        {activeTab === 'monitoring' && (
          <ActiveMonitoringView
            customers={customers}
            popNodes={popNodes}
            onTriggerDiagnostic={handleTriggerDiagnostic}
            onSelectIncident={handleSelectIncident}
          />
        )}

        {activeTab === 'detection' && (
          <IncidentDetectionView
            groupedClusters={groupedClusters}
            onConfirmCluster={handleConfirmCluster}
            existingIncidents={incidents}
            onSelectIncident={handleSelectIncident}
          />
        )}

        {activeTab === 'investigation' && (
          <IncidentInvestigationView
            incidents={incidents}
            selectedIncidentId={selectedIncidentId}
            onSelectIncident={setSelectedIncidentId}
            technicians={technicians}
            customers={customers}
            popNodes={popNodes}
            metrics={metrics}
            onUpdateStage={handleUpdateStage}
            onUpdateStatus={handleUpdateIncidentStatus}
            onAssignTechnician={handleAssignTechnician}
            onAddNote={handleAddNote}
            onNavigateTab={setActiveTab}
            onTriggerCinematicDemo={handleTriggerCinematicDemo}
            onOpenManualUpdateModal={() => setIsManualUpdateModalOpen(true)}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersListView
            customers={customers}
            popNodes={popNodes}
            incompleteFocusKey={customerIncompleteFocus}
            onUpdateCustomer={handleUpdateCustomer}
            onSelectIncident={handleSelectIncident}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'map' && (
          <GeographicMapView
            customers={customers}
            incidents={incidents}
            popNodes={popNodes}
            technicians={technicians}
            onSelectIncident={handleSelectIncident}
          />
        )}

        {activeTab === 'technicians' && (
          <TechnicianManagementView
            technicians={technicians}
            incidents={incidents}
            onAssignTechnician={handleAssignTechnician}
            onUpdateTechStatus={handleUpdateTechStatus}
            onSelectIncident={handleSelectIncident}
            onTriggerCinematicDemo={handleTriggerCinematicDemo}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'communication' && (
          <CustomerCommunicationView
            incidents={incidents}
            notifications={notifications}
            customers={customers}
            onSendBroadcast={handleSendBroadcast}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'payments' && <PaymentsView />}

        {activeTab === 'announcements' && (
          <AnnouncementsView
            announcements={announcements}
            popNodes={popNodes}
            onCreateAnnouncement={handleCreateAnnouncement}
            onUpdateAnnouncement={handleUpdateAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            currentUser={currentUser}
          />
        )}

        {activeTab === 'copilot' && <NocCopilotView />}

        {activeTab === 'gateway-sms' && <GatewaySmsLogsView />}

        {activeTab === 'analytics' && (
          <AnalyticsView metrics={metrics} popNodes={popNodes} incidents={incidents} onNavigateTab={setActiveTab} />
        )}

        {activeTab === 'django-models' && <DjangoModelsView onNavigateTab={setActiveTab} />}
      </main>

      {/* Footer */}
      <footer className="bg-white/90 border-t border-slate-200/80 py-4 px-6 text-xs text-slate-400">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium text-slate-600">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>NetGuard NOC — Supervision & Interventions</span>
          </div>
          <div>Suivi réseau en temps réel</div>
        </div>
      </footer>

      {/* Soft admin reminder — appears after load, auto-hides */}
      {canShowClientReminder &&
        incompleteCustomers.length > 0 &&
        activeTab !== 'customers' && (
          <div
            className={`fixed inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 z-50 sm:w-[390px] transition-all duration-500 ease-out ${
              showClientReminder
                ? 'translate-y-0 opacity-100'
                : 'translate-y-6 opacity-0 pointer-events-none'
            }`}
            aria-hidden={!showClientReminder}
            onMouseEnter={() => setReminderHovered(true)}
            onMouseLeave={() => setReminderHovered(false)}
          >
            <div
              role="status"
              aria-live="polite"
              className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-2xl shadow-slate-900/15"
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500" />
              <button
                type="button"
                onClick={() => setShowClientReminder(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Masquer le rappel"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              <div className="p-4 pt-5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/70 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0 pr-6">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        Fiches clients à compléter
                      </p>
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {incompleteCustomers.length}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500 mt-1">
                      Certaines fiches n’ont pas encore de POP, de CPE réel ou d’offre
                      confirmée. Un complément rapide fiabilise les interventions.
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClientReminder(false)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Plus tard
                  </button>
                  <button
                    type="button"
                    onClick={openIncompleteCustomers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                  >
                    Compléter
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {showClientReminder && (
                <div className="h-0.5 w-full bg-amber-100">
                  <div
                    className="h-full w-full origin-left bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ animation: 'reminder-progress 9s linear forwards' }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

      {/* Outage Simulation Modal */}
      <SimulateOutageModal
        isOpen={isSimulateModalOpen}
        onClose={() => setIsSimulateModalOpen(false)}
        onTriggerOutage={handleTriggerOutageScenario}
      />

      {/* Fallback Manual Incident Status Update Modal (Gemini AI + Django API Proxy) */}
      <ManualStatusUpdateModal
        isOpen={isManualUpdateModalOpen}
        onClose={() => setIsManualUpdateModalOpen(false)}
        incidents={incidents}
        selectedIncidentId={selectedIncidentId}
        onIncidentUpdated={handleIncidentUpdated}
      />

      {/* Cinematic Technician Event Overlay */}
      <CinematicTechnicianOverlay
        event={cinematicEvent}
        onClose={() => setCinematicEvent(null)}
        onViewIncident={handleSelectIncident}
      />
    </div>
  );
}
