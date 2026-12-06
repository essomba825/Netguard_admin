from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils import timezone
import uuid

class POPNode(models.Model):
    """
    Point of Presence (POP) / Central Office / OLT / Distribution Hub
    """
    class NodeType(models.TextChoices):
        CORE_DATACENTER = 'CORE', _('Core Datacenter')
        CENTRAL_OFFICE = 'CO', _('Central Office')
        OLT_SUBSTATION = 'OLT', _('OLT Substation')
        FIBER_DISTRIBUTION_HUB = 'FDH', _('Fiber Distribution Hub (FDH)')
        TOWER_CELL_SITE = 'TOWER', _('Cell Site / Tower')

    class NodeStatus(models.TextChoices):
        OPERATIONAL = 'OPERATIONAL', _('Operational')
        DEGRADED = 'DEGRADED', _('Degraded')
        CRITICAL = 'CRITICAL', _('Critical Outage')
        MAINTENANCE = 'MAINTENANCE', _('Scheduled Maintenance')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150, help_text=_("e.g. POP-NORTH-01 (Northgate Hub)"))
    node_type = models.CharField(max_length=20, choices=NodeType.choices, default=NodeType.OLT_SUBSTATION)
    status = models.CharField(max_length=20, choices=NodeStatus.choices, default=NodeStatus.OPERATIONAL)
    code = models.CharField(max_length=50, unique=True, help_text=_("Unique identifier code"))
    
    capacity_gbps = models.DecimalField(max_digits=8, decimal_places=2, default=10.0)
    connected_subscribers_count = models.IntegerField(default=0)
    
    latitude = models.FloatField()
    longitude = models.FloatField()
    address = models.TextField(blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.code} - {self.name} ({self.get_status_display()})"


class Customer(models.Model):
    """
    Subscribers / Customer Premise Equipment (CPE) Accounts
    """
    class VisualStatus(models.TextChoices):
        HEALTHY = 'HEALTHY', _('🟢 Healthy')
        WARNING = 'WARNING', _('🟡 Warning')
        POSSIBLE_ISSUE = 'POSSIBLE_ISSUE', _('🟠 Possible Incident')
        CONFIRMED_INCIDENT = 'CONFIRMED_INCIDENT', _('🔴 Confirmed Incident')

    class PlanType(models.TextChoices):
        FIBER_100M = 'FIBER_100', _('Fiber 100Mbps')
        FIBER_500M = 'FIBER_500', _('Fiber 500Mbps')
        FIBER_1G = 'FIBER_1G', _('Fiber 1Gbps Ultra')
        ENTERPRISE = 'ENTERPRISE', _('Enterprise Dedicated Fiber')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    account_number = models.CharField(max_length=50, unique=True)
    full_name = models.CharField(max_length=200)
    phone_number = models.CharField(max_length=30)
    email = models.EmailField(blank=True, null=True)
    address = models.TextField()
    
    pop_node = models.ForeignKey(POPNode, on_delete=models.SET_NULL, null=True, related_name='customers')
    cpe_serial_number = models.CharField(max_length=100, unique=True, help_text=_("ONT / Modem Serial Number"))
    cpe_model = models.CharField(max_length=100, default="Huawei HG8245H / Nokia G-140W-C")
    
    plan_type = models.CharField(max_length=30, choices=PlanType.choices, default=PlanType.FIBER_500M)
    status = models.CharField(max_length=25, choices=VisualStatus.choices, default=VisualStatus.HEALTHY)
    
    latitude = models.FloatField()
    longitude = models.FloatField()
    
    last_ping_ms = models.FloatField(default=12.5)
    last_optical_power_dbm = models.FloatField(default=-19.5, help_text=_("Optical RX Power in dBm (-27 to -12 normal)"))
    packet_loss_percentage = models.FloatField(default=0.0)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.account_number} - {self.full_name} ({self.get_status_display()})"


class Incident(models.Model):
    """
    Network Incident Record tracking operational scale and lifecycle
    """
    class Severity(models.TextChoices):
        LOW = 'LOW', _('Low (Isolated)')
        MEDIUM = 'MEDIUM', _('Medium (Neighborhood)')
        HIGH = 'HIGH', _('High (Regional)')
        CRITICAL = 'CRITICAL', _('Critical (Major Trunk / Core Cut)')

    class Category(models.TextChoices):
        FIBER_CUT = 'FIBER_CUT', _('Fiber Cable Cut / Physical Damage')
        EQUIPMENT_FAILURE = 'EQUIPMENT_FAILURE', _('OLT / Switch Hardware Failure')
        POWER_OUTAGE = 'POWER_OUTAGE', _('Power Grid Outage at Node')
        CONFIGURATION_ERROR = 'CONFIG_ERROR', _('BGP / VLAN Configuration Issue')
        OPTICAL_ATTENUATION = 'OPTICAL_ATTENUATION', _('High Optical Fiber Attenuation')
        CUSTOMER_PREMISE = 'CUSTOMER_PREMISE', _('Customer Router / Wiring Issue')

    class Stage(models.TextChoices):
        NO_SIGNAL = 'NO_SIGNAL_DETECTED', _('No Signal Detected')
        POSSIBLE_ISSUE = 'POSSIBLE_ISSUE_DETECTED', _('Possible Issue Detected')
        DIAGNOSTIC_RECEIVED = 'DIAGNOSTIC_RECEIVED', _('Diagnostic Received')
        CONFIRMED = 'INCIDENT_CONFIRMED', _('Incident Confirmed')
        TECH_ASSIGNED = 'TECHNICIAN_ASSIGNED', _('Technician Assigned')
        IN_PROGRESS = 'INTERVENTION_IN_PROGRESS', _('Intervention In Progress')
        RESOLVED = 'RESOLVED', _('Resolved')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident_number = models.CharField(max_length=30, unique=True, help_text=_("e.g. INC-2026-08041"))
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    
    severity = models.CharField(max_length=20, choices=Severity.choices, default=Severity.MEDIUM)
    category = models.CharField(max_length=30, choices=Category.choices, default=Category.FIBER_CUT)
    stage = models.CharField(max_length=35, choices=Stage.choices, default=Stage.POSSIBLE_ISSUE)
    
    pop_node = models.ForeignKey(POPNode, on_delete=models.SET_NULL, null=True, blank=True, related_name='incidents')
    region_name = models.CharField(max_length=100, default="North Metropolitan Zone")
    
    affected_customers_count = models.IntegerField(default=1)
    probable_cause = models.TextField(blank=True, help_text=_("AI/Rule inferred root cause"))
    ai_confidence_score = models.FloatField(default=0.85, help_text=_("0.0 to 1.0 confidence level"))
    
    is_grouped_master = models.BooleanField(default=False, help_text=_("True if this groups multiple telemetry reports"))
    grouped_reports_count = models.IntegerField(default=1)
    
    detected_at = models.DateTimeField(default=timezone.now)
    confirmed_at = models.DateTimeField(blank=True, null=True)
    resolved_at = models.DateTimeField(blank=True, null=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-detected_at']

    def __str__(self):
        return f"{self.incident_number}: {self.title} [{self.get_stage_display()}]"


class Technician(models.Model):
    """
    Field Technicians & Operators
    """
    class TechStatus(models.TextChoices):
        AVAILABLE = 'AVAILABLE', _('Available')
        ASSIGNED = 'ASSIGNED', _('Assigned')
        TRAVELING = 'TRAVELING', _('Traveling')
        ON_SITE = 'ON_SITE', _('On Site')
        BUSY = 'BUSY', _('Busy')
        OFFLINE = 'OFFLINE', _('Offline')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    phone_number = models.CharField(max_length=30)
    email = models.EmailField(blank=True, null=True)
    
    status = models.CharField(max_length=20, choices=TechStatus.choices, default=TechStatus.AVAILABLE)
    assigned_vehicle = models.CharField(max_length=50, default="ISP Van #12")
    skills = models.CharField(max_length=255, help_text=_("Comma separated skills e.g. Fiber Splicing, OLT Config"))
    
    current_latitude = models.FloatField(default=0.0)
    current_longitude = models.FloatField(default=0.0)
    assigned_region = models.CharField(max_length=100, default="North Sector")
    
    completed_interventions_count = models.IntegerField(default=0)

    def __str__(self):
        return f"{self.name} ({self.get_status_display()})"


class Intervention(models.Model):
    """
    Intervention task dispatching technician to resolve an incident
    """
    class InterventionStatus(models.TextChoices):
        DISPATCHED = 'DISPATCHED', _('Dispatched')
        EN_ROUTE = 'EN_ROUTE', _('En Route')
        IN_PROGRESS = 'IN_PROGRESS', _('In Progress')
        COMPLETED = 'COMPLETED', _('Completed')
        CANCELLED = 'CANCELLED', _('Cancelled')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(Incident, on_delete=models.CASCADE, related_name='interventions')
    technician = models.ForeignKey(Technician, on_delete=models.CASCADE, related_name='interventions')
    
    status = models.CharField(max_length=20, choices=InterventionStatus.choices, default=InterventionStatus.DISPATCHED)
    dispatch_notes = models.TextField(blank=True)
    field_resolution_notes = models.TextField(blank=True)
    
    estimated_arrival = models.DateTimeField(blank=True, null=True)
    started_at = models.DateTimeField(blank=True, null=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Intervention #{self.id} for {self.incident.incident_number} by {self.technician.name}"


class DiagnosticReport(models.Model):
    """
    Individual CPE telemetry / ping / optical diagnostic report
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='diagnostics')
    incident = models.ForeignKey(Incident, on_delete=models.SET_NULL, null=True, blank=True, related_name='diagnostics')
    
    optical_rx_dbm = models.FloatField(help_text=_("Optical Receive Power"))
    optical_tx_dbm = models.FloatField(default=2.1, help_text=_("Optical Transmit Power"))
    ping_latency_ms = models.FloatField()
    packet_loss_percent = models.FloatField()
    snr_db = models.FloatField(default=32.0, help_text=_("Signal-to-Noise Ratio"))
    
    cpe_online = models.BooleanField(default=True)
    error_code = models.CharField(max_length=100, blank=True, null=True, help_text=_("e.g. LOS, Dying Gasp, High Attenuation"))
    traceroute_failing_hop = models.CharField(max_length=150, blank=True, null=True)
    
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-timestamp']


class CustomerNotification(models.Model):
    """
    Direct communication & broadcasts sent to affected customers
    """
    class Channel(models.TextChoices):
        SMS = 'SMS', _('SMS Message')
        WHATSAPP = 'WHATSAPP', _('WhatsApp Business')
        EMAIL = 'EMAIL', _('Email Alert')
        APP_PUSH = 'APP_PUSH', _('ISP Mobile App Push')

    class DeliveryStatus(models.TextChoices):
        QUEUED = 'QUEUED', _('Queued')
        SENT = 'SENT', _('Sent')
        DELIVERED = 'DELIVERED', _('Delivered')
        FAILED = 'FAILED', _('Failed')

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(Incident, on_delete=models.CASCADE, related_name='notifications')
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, null=True, blank=True, related_name='notifications')
    
    channel = models.CharField(max_length=15, choices=Channel.choices, default=Channel.SMS)
    recipient_contact = models.CharField(max_length=100)
    message_body = models.TextField()
    
    status = models.CharField(max_length=20, choices=DeliveryStatus.choices, default=DeliveryStatus.SENT)
    sent_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"{self.get_channel_display()} to {self.recipient_contact} ({self.status})"


class FallbackManualStatusUpdate(models.Model):
    """
    Fallback manual status update when SMS gateway / automated telemetry fails.
    Allows administrators to copy-paste WhatsApp chats or upload field screenshots,
    which are parsed by Gemini AI and synced to Django models.
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    incident = models.ForeignKey(Incident, on_delete=models.CASCADE, related_name='fallback_manual_updates')
    
    source_type = models.CharField(max_length=30, default="WHATSAPP_CHAT_OR_SCREENSHOT")
    pasted_chat_text = models.TextField(blank=True, null=True)
    uploaded_image_url = models.TextField(blank=True, null=True, help_text=_("Base64 or URL of field screenshot"))
    
    extracted_stage = models.CharField(max_length=35, blank=True, null=True)
    extracted_notes = models.TextField(blank=True, null=True)
    technician_name = models.CharField(max_length=150, blank=True, null=True)
    eta_minutes = models.IntegerField(blank=True, null=True)
    ai_confidence = models.FloatField(default=0.90)
    suggested_broadcast_text = models.TextField(blank=True, null=True)
    
    updated_by_admin = models.CharField(max_length=150, default="Admin NOC")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Fallback Update for {self.incident.incident_number} by {self.updated_by_admin}"


class TelemetryLog(models.Model):
    """
    Continuous telemetry snapshots for network analytics & trend tracking
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    pop_node = models.ForeignKey(POPNode, on_delete=models.CASCADE, related_name='telemetry_logs')
    
    active_subscribers = models.IntegerField()
    offline_subscribers = models.IntegerField()
    avg_latency_ms = models.FloatField()
    avg_optical_dbm = models.FloatField()
    packet_loss_rate = models.FloatField()
    
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-timestamp']
