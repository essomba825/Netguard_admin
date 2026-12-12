export type VisualStatus = 'healthy' | 'warning' | 'possible_issue' | 'confirmed_incident';

export type IncidentStage =
  | 'NO_SIGNAL_DETECTED'
  | 'POSSIBLE_ISSUE_DETECTED'
  | 'DIAGNOSTIC_RECEIVED'
  | 'INCIDENT_CONFIRMED'
  | 'TECHNICIAN_ASSIGNED'
  | 'INTERVENTION_IN_PROGRESS'
  | 'RESOLVED';

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';

export type IncidentCategory =
  | 'FIBER_CUT'
  | 'EQUIPMENT_FAILURE'
  | 'POWER_OUTAGE'
  | 'CONFIGURATION_ERROR'
  | 'OPTICAL_ATTENUATION'
  | 'CUSTOMER_PREMISE';

export type TechnicianStatus =
  | 'available'
  | 'assigned'
  | 'traveling'
  | 'on_site'
  | 'busy'
  | 'offline';

export interface POPNode {
  id: string;
  code: string;
  name: string;
  type: 'CORE' | 'CO' | 'OLT' | 'FDH' | 'TOWER';
  status: 'OPERATIONAL' | 'DEGRADED' | 'CRITICAL' | 'MAINTENANCE';
  connectedSubscribers: number;
  capacityGbps: number;
  latitude: number;
  longitude: number;
  address: string;
}

export interface DiagnosticReport {
  id: string;
  customerId: string;
  incidentId?: string;
  opticalRxDbm: number;
  opticalTxDbm: number;
  pingLatencyMs: number;
  packetLossPercent: number;
  snrDb: number;
  cpeOnline: boolean;
  errorCode?: string;
  tracerouteFailingHop?: string;
  timestamp: string;
}

export interface Customer {
  id: string;
  accountNumber: string;
  fullName: string;
  phoneNumber: string;
  email: string;
  address: string;
  popNodeId: string;
  popNodeCode: string;
  popNodeName?: string;
  cpeSerialNumber: string;
  cpeModel: string;
  planType: string;
  status: VisualStatus;
  latitude: number;
  longitude: number;
  lastPingMs: number;
  lastOpticalPowerDbm: number;
  packetLossPercentage: number;
  isOnline?: boolean;
  lastSeenAt?: string | null;
  activeIncidentId?: string;
  activeIncidentNumber?: string | null;
  /** Administrative fields still missing or using placeholder values. */
  missingFields?: string[];
  updatedAt: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  stage: IncidentStage;
  title: string;
  description: string;
  author: string; // "System Telemetry", "AI Inspector", "Operator NOC-01", "Tech Alex"
}

/**
 * One shared conversation entry between the NOC and the field technician.
 * Stored in assignment.field_diagnostic_data.nocMessages and merged by id.
 */
export interface NOCMessage {
  id: string;
  sender: 'TECH' | 'NOC_DISPATCHER' | 'SYSTEM';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface Incident {
  id: string;
  incidentNumber: string;
  title: string;
  description: string;
  severity: IncidentSeverity;
  category: IncidentCategory;
  stage: IncidentStage;
  popNodeId?: string;
  popNodeCode?: string;
  regionName: string;
  affectedCustomersCount: number;
  affectedCustomerIds: string[];
  probableCause: string;
  aiConfidenceScore: number;
  isGroupedMaster: boolean;
  groupedReportsCount: number;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  assignmentId?: string;
  assignmentStatus?: string;
  detectedAt: string;
  confirmedAt?: string;
  resolvedAt?: string;
  timeline: TimelineEvent[];
  internalNotes: string[];
  /** Shared NOC <-> field conversation for the active assignment. */
  nocMessages: NOCMessage[];
  diagnosticInfoSummary?: string;
}

export interface Technician {
  id: string;
  name: string;
  avatarUrl?: string;
  phoneNumber: string;
  email: string;
  status: TechnicianStatus;
  assignedVehicle: string;
  skills: string[];
  currentLatitude: number;
  currentLongitude: number;
  /** Null when the technician never sent a real GPS fix. */
  locationAccuracy?: number | null;
  locationUpdatedAt?: string | null;
  assignedRegion: string;
  completedInterventions: number;
  activeIncidentId?: string;
  activeIncidentNumber?: string;
}

export interface Intervention {
  id: string;
  incidentId: string;
  incidentNumber: string;
  technicianId: string;
  technicianName: string;
  status: 'dispatched' | 'en_route' | 'in_progress' | 'completed' | 'cancelled';
  dispatchNotes: string;
  fieldResolutionNotes?: string;
  estimatedArrival?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface CustomerNotification {
  id: string;
  incidentId: string;
  customerName?: string;
  channel: 'SMS' | 'WhatsApp' | 'Email' | 'App Push';
  recipientContact: string;
  messageBody: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed';
  sentAt: string;
}

export type AnnouncementAudience = 'ALL' | 'B2B' | 'B2C' | 'POP';
export type AnnouncementSeverity = 'INFO' | 'PROMOTION' | 'REMINDER' | 'MAINTENANCE' | 'WARNING' | 'CRITICAL';
export type AnnouncementStatus = 'draft' | 'published' | 'archived';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  severity: AnnouncementSeverity;
  severityLabel?: string;
  audience: AnnouncementAudience;
  audienceLabel?: string;
  targetPopId?: string;
  targetPopCode?: string;
  targetPopName?: string;
  status: AnnouncementStatus;
  statusLabel?: string;
  publishAt: string;
  expiresAt?: string;
  createdByName?: string;
  isActive?: boolean;
}

export interface NetworkMetrics {
  totalSubscribers: number;
  healthyCount: number;
  warningCount: number;
  possibleCount: number;
  confirmedCount: number;
  activeIncidentsCount: number;
  availableTechniciansCount: number;
  ongoingInterventionsCount: number;
  averageMttrMinutes: number;
  networkSlaPercent: number;
}

export interface AutoGroupResult {
  clusterId: string;
  title: string;
  region: string;
  affectedCount: number;
  confidenceScore: number;
  probableRootCause: string;
  suggestedAction: string;
  reportIds: string[];
}
