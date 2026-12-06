import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Layers, Users, Wrench, AlertTriangle, Radio, X, RefreshCw, Compass, CheckCircle2, Globe } from 'lucide-react';
import { Customer, Incident, POPNode, Technician } from '../types/telecom';

interface GeographicMapViewProps {
  customers: Customer[];
  incidents: Incident[];
  popNodes: POPNode[];
  technicians: Technician[];
  onSelectIncident: (incidentId: string) => void;
}

/**
 * Free tile providers — none of these require an API key.
 * The operator can switch basemaps from the toolbar.
 */
const TILE_PROVIDERS = [
  {
    id: 'osm',
    name: 'OpenStreetMap (rues & lieux)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: 'abc',
    maxZoom: 19,
  },
  {
    id: 'carto-voyager',
    name: 'CARTO Voyager (rues & lieux)',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'carto-light',
    name: 'CARTO Clair (épuré)',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'carto-dark',
    name: 'CARTO Sombre',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'esri-imagery',
    name: 'Esri Satellite (imagerie + lieux)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    subdomains: 'abc',
    maxZoom: 19,
  },
  {
    id: 'opentopo',
    name: 'OpenTopoMap (relief & lieux)',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    subdomains: 'abc',
    maxZoom: 17,
  },
] as const;

type TileProviderId = (typeof TILE_PROVIDERS)[number]['id'];

export const GeographicMapView: React.FC<GeographicMapViewProps> = ({
  customers,
  incidents,
  popNodes,
  technicians,
  onSelectIncident
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelsLayerRef = useRef<L.TileLayer | null>(null);
  const hasFittedRef = useRef(false);

  const [tileProviderId, setTileProviderId] = useState<TileProviderId>('esri-imagery');
  const [showLegend, setShowLegend] = useState(false);
  const [showCustomers, setShowCustomers] = useState(true);
  const [showIncidents, setShowIncidents] = useState(true);
  const [showPopNodes, setShowPopNodes] = useState(true);
  const [showTechnicians, setShowTechnicians] = useState(true);

  const activeIncidentsCount = incidents.filter((i) => i.stage !== 'RESOLVED').length;

  // Collect every point currently rendered so we can frame the network.
  const collectVisiblePoints = (): [number, number][] => {
    const pts: [number, number][] = [];
    if (showPopNodes) popNodes.forEach((n) => pts.push([n.latitude, n.longitude]));
    if (showCustomers) customers.forEach((c) => pts.push([c.latitude, c.longitude]));
    if (showTechnicians) technicians.forEach((t) => pts.push([t.currentLatitude, t.currentLongitude]));
    if (showIncidents) {
      incidents.forEach((inc) => {
        if (inc.stage === 'RESOLVED') return;
        const pop = popNodes.find((p) => p.id === inc.popNodeId);
        if (pop) pts.push([pop.latitude, pop.longitude]);
      });
    }
    return pts;
  };

  const handleResetView = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pts = collectVisiblePoints();
    if (pts.length > 0) {
      map.fitBounds(L.latLngBounds(pts).pad(0.2), { maxZoom: 15 });
    } else {
      map.setView([3.8667, 11.5167], 13);
    }
  };

  // Esri imagery has no street/place names baked in, so overlay its free
  // boundaries-and-places reference layer on top of the satellite tiles.
  const applyLabelsOverlay = (map: L.Map, providerId: TileProviderId) => {
    if (labelsLayerRef.current) {
      map.removeLayer(labelsLayerRef.current);
      labelsLayerRef.current = null;
    }
    if (providerId === 'esri-imagery') {
      labelsLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Labels &copy; Esri',
          maxZoom: 19,
        }
      ).addTo(map);
    }
  };

  // Switch the basemap whenever the operator picks another free provider.
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const provider = TILE_PROVIDERS.find((p) => p.id === tileProviderId) || TILE_PROVIDERS[0];
    const layer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: provider.subdomains,
      maxZoom: provider.maxZoom,
    }).addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
    applyLabelsOverlay(map, tileProviderId);
  }, [tileProviderId]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [3.8667, 11.5167],
        zoom: 13,
        zoomControl: true,
      });

      const initialProvider = TILE_PROVIDERS.find((p) => p.id === tileProviderId) || TILE_PROVIDERS[0];
      tileLayerRef.current = L.tileLayer(initialProvider.url, {
        attribution: initialProvider.attribution,
        subdomains: initialProvider.subdomains,
        maxZoom: initialProvider.maxZoom,
      }).addTo(map);
      applyLabelsOverlay(map, tileProviderId);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;
    map.invalidateSize();

    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    if (showPopNodes) {
      popNodes.forEach((node) => {
        const isCritical = node.status === 'CRITICAL';
        const isDegraded = node.status === 'DEGRADED';
        const color = isCritical ? '#f43f5e' : isDegraded ? '#f59e0b' : '#10b981';

        const nodeIcon = L.divIcon({
          className: 'pop-node-marker',
          html: `<div style="background-color: ${color}; width: 26px; height: 26px; border-radius: 8px; border: 2px solid #ffffff; box-shadow: 0 4px 12px ${color}80; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 10px; color: #ffffff;">POP</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        });

        const marker = L.marker([node.latitude, node.longitude], { icon: nodeIcon }).addTo(map);
        marker.bindPopup(`
          <div style="font-family: system-ui, sans-serif; font-size: 12px; color: #f8fafc; padding: 2px;">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
              <span style="background: #2563eb; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px;">NŒUD CENTRAL</span>
              <strong style="font-size: 13px; color: #ffffff;">${node.code}</strong>
            </div>
            <div style="font-size: 12px; color: #cbd5e1; font-weight: 600;">${node.name}</div>
            <div style="margin-top: 8px; font-size: 11px; display: flex; justify-content: space-between; gap: 12px; border-t: 1px solid #334155; pt: 6px;">
              <span style="color: #94a3b8;">Statut OLT:</span>
              <strong style="color: ${color}; font-weight: 700;">${node.status}</strong>
            </div>
            <div style="font-size: 11px; display: flex; justify-content: space-between; gap: 12px; margin-top: 2px;">
              <span style="color: #94a3b8;">Abonnés reliés:</span>
              <strong style="color: #ffffff;">${node.connectedSubscribers.toLocaleString()}</strong>
            </div>
          </div>
        `);
      });
    }

    if (showIncidents) {
      incidents.forEach((inc) => {
        if (inc.stage === 'RESOLVED') return;

        const pop = popNodes.find((p) => p.id === inc.popNodeId) || popNodes[1];
        if (!pop) return;

        const color = inc.severity === 'critical' ? '#f43f5e' : '#f59e0b';

        const circle = L.circle([pop.latitude + 0.002, pop.longitude + 0.002], {
          color: color,
          fillColor: color,
          fillOpacity: 0.22,
          weight: 2,
          radius: 800 + (inc.affectedCustomersCount * 1.5),
        }).addTo(map);

        circle.bindPopup(`
          <div style="font-family: system-ui, sans-serif; font-size: 12px; color: #f8fafc; padding: 2px;">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
              <span style="background: ${color}; color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 4px;">PERTE SIGNAL FIBRE</span>
              <strong style="font-size: 11px; color: #38bdf8; font-family: monospace;">${inc.incidentNumber}</strong>
            </div>
            <div style="font-size: 12px; font-weight: 700; color: #ffffff; margin-bottom: 6px; line-height: 1.3;">${inc.title}</div>
            <div style="font-size: 11px; color: #cbd5e1; margin-bottom: 4px;">Abonnés impactés: <strong style="color: #f59e0b;">${inc.affectedCustomersCount}</strong></div>
            <div style="font-size: 11px; color: #94a3b8;">Technicien: <strong style="color: #38bdf8;">${inc.assignedTechnicianName || 'Équipe de garde'}</strong></div>
          </div>
        `);
      });
    }

    if (showCustomers) {
      customers.forEach((cust) => {
        let color = '#10b981';
        if (cust.status === 'warning') color = '#f59e0b';
        if (cust.status === 'possible_issue') color = '#fb923c';
        if (cust.status === 'confirmed_incident') color = '#f43f5e';

        const custIcon = L.divIcon({
          className: 'cust-marker',
          html: `<div style="background-color: ${color}; width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid #0f172a; box-shadow: 0 0 8px ${color};"></div>`,
          iconSize: [10, 10],
          iconAnchor: [5, 5]
        });

        const marker = L.marker([cust.latitude, cust.longitude], { icon: custIcon }).addTo(map);
        marker.bindPopup(`
          <div style="font-family: system-ui, sans-serif; font-size: 12px; color: #f8fafc; padding: 2px;">
            <div style="font-size: 12px; font-weight: 700; color: #ffffff;">${cust.fullName}</div>
            <div style="font-size: 11px; color: #94a3b8; margin-bottom: 6px;">${cust.address} (${cust.accountNumber})</div>
            <div style="font-size: 11px; display: flex; justify-content: space-between; border-t: 1px solid #334155; pt: 4px;">
              <span style="color: #cbd5e1;">Puissance CPE:</span>
              <strong style="color: ${color}; font-family: monospace;">${cust.lastOpticalPowerDbm} dBm</strong>
            </div>
          </div>
        `);
      });
    }

    if (showTechnicians) {
      technicians.forEach((tech) => {
        const isBusy = tech.status === 'on_site' || tech.status === 'traveling';
        const color = isBusy ? '#06b6d4' : '#a855f7';

        const techIcon = L.divIcon({
          className: 'tech-marker',
          html: `<div style="background-color: ${color}; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #ffffff; box-shadow: 0 0 12px ${color}; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: bold; color: #ffffff;">⚙</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });

        const avatarImg = tech.avatarUrl || '/avatar.png';
        const marker = L.marker([tech.currentLatitude, tech.currentLongitude], { icon: techIcon }).addTo(map);
        marker.bindPopup(`
          <div style="font-family: system-ui, sans-serif; font-size: 12px; color: #f8fafc; display: flex; align-items: center; gap: 10px; padding: 2px;">
            <img src="${avatarImg}" onerror="this.src='/avatar.png'" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 2px solid #38bdf8; shrink: 0;" />
            <div>
              <strong style="font-size: 13px; font-weight: 700; color: #ffffff;">${tech.name}</strong><br/>
              <span style="color: #94a3b8; font-size: 11px;">${tech.assignedVehicle}</span><br/>
              <span style="font-size: 11px;">Statut : <strong style="color: ${color};">${tech.status.toUpperCase()}</strong></span><br/>
              <span style="color: #cbd5e1; font-size: 11px;">Tél: ${tech.phoneNumber}</span>
            </div>
          </div>
        `);
      });
    }

    // Frame the network on first data load (and once after reset).
    if (!hasFittedRef.current) {
      const pts = collectVisiblePoints();
      if (pts.length > 0) {
        map.fitBounds(L.latLngBounds(pts).pad(0.2), { maxZoom: 15 });
        hasFittedRef.current = true;
      }
    }
  }, [customers, incidents, popNodes, technicians, showCustomers, showIncidents, showPopNodes, showTechnicians]);

  return (
    <div className="space-y-4">
      {/* Header Controls Bar */}
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Carte SIG Réseau Télécom</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Supervision géographique Leaflet : abonnés, nœuds POP, zones de panne et techniciens sur le terrain.
            </p>
          </div>
        </div>

        {/* Filter Toggle Buttons Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Basemap Provider Selector (free providers, no API key) */}
          <label className="flex items-center gap-1.5 bg-white text-slate-700 border border-slate-200/90 rounded-xl px-2 py-1 font-semibold shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-sky-600" />
            <span className="hidden sm:inline">Fond de carte</span>
            <select
              value={tileProviderId}
              onChange={(e) => setTileProviderId(e.target.value as TileProviderId)}
              className="bg-transparent text-slate-800 font-semibold text-xs py-0.5 pr-1 focus:outline-none cursor-pointer"
              title="Choisir un fournisseur de carte gratuit"
            >
              {TILE_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <span className="text-slate-200 hidden sm:inline">|</span>

          {/* Legend Toggle */}
          <button
            type="button"
            onClick={() => setShowLegend(!showLegend)}
            className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs ${
              showLegend
                ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200/90'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span>Légende</span>
          </button>

          <span className="text-slate-200 hidden sm:inline">|</span>

          {/* Incidents Toggle */}
          <button
            type="button"
            onClick={() => setShowIncidents(!showIncidents)}
            className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs ${
              showIncidents
                ? 'bg-red-50 text-red-700 border-red-200 shadow-red-100'
                : 'bg-slate-50 text-slate-400 border-slate-200/70 line-through opacity-70'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
            <span>Pannes</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-red-200/80 text-red-800">
              {activeIncidentsCount}
            </span>
          </button>

          {/* Centraux POP Toggle */}
          <button
            type="button"
            onClick={() => setShowPopNodes(!showPopNodes)}
            className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs ${
              showPopNodes
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-emerald-100'
                : 'bg-slate-50 text-slate-400 border-slate-200/70 line-through opacity-70'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-emerald-600" />
            <span>Centraux (POP)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-200/80 text-emerald-800">
              {popNodes.length}
            </span>
          </button>

          {/* Technicians Toggle */}
          <button
            type="button"
            onClick={() => setShowTechnicians(!showTechnicians)}
            className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs ${
              showTechnicians
                ? 'bg-blue-50 text-blue-700 border-blue-200 shadow-blue-100'
                : 'bg-slate-50 text-slate-400 border-slate-200/70 line-through opacity-70'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 text-blue-600" />
            <span>Techniciens</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-blue-200/80 text-blue-800">
              {technicians.length}
            </span>
          </button>

          {/* Abonnés Toggle */}
          <button
            type="button"
            onClick={() => setShowCustomers(!showCustomers)}
            className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer border shadow-2xs ${
              showCustomers
                ? 'bg-purple-50 text-purple-700 border-purple-200 shadow-purple-100'
                : 'bg-slate-50 text-slate-400 border-slate-200/70 line-through opacity-70'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-purple-600" />
            <span>Abonnés</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-purple-200/80 text-purple-800">
              {customers.length}
            </span>
          </button>
        </div>
      </div>

      {/* Map Container with Overlays */}
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl overflow-hidden shadow-lg shadow-slate-900/5 relative">
        {/* Top-Right Floating Live Status Indicator */}
        <div className="absolute top-4 right-4 z-20 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-slate-800 text-slate-200 text-xs font-mono shadow-md">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-semibold text-slate-100">Supervision SIG Active</span>
          <span className="text-slate-500">•</span>
          <span className="text-emerald-400 font-bold">Réseau supervisé</span>
        </div>

        {/* Bottom-Right Center Map Button */}
        <button
          type="button"
          onClick={handleResetView}
          className="absolute bottom-4 right-4 z-20 bg-white/95 hover:bg-white text-slate-700 border border-slate-200/90 rounded-xl p-2.5 text-xs font-semibold shadow-md hover:shadow-lg backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer hover:-translate-y-0.5 active:scale-95 group"
          title="Centrer la carte sur la zone réseau"
        >
          <Compass className="w-4 h-4 text-blue-600 group-hover:rotate-45 transition-transform" />
          <span className="hidden sm:inline">Centrer Réseau</span>
        </button>

        {/* Leaflet Map Canvas */}
        <div ref={mapContainerRef} className="w-full h-[600px] z-10" />

        {/* Légende SIG Panel Overlay */}
        {showLegend ? (
          <div className="absolute bottom-4 left-4 z-20 bg-slate-950/90 text-slate-100 border border-slate-800/90 rounded-2xl p-4 text-xs space-y-3 backdrop-blur-md shadow-2xl shadow-slate-950/50 max-w-xs transition-all duration-300">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-2">
              <div className="font-extrabold text-white text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-400" />
                <span>Légende SIG Réseau</span>
              </div>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
                title="Masquer la Légende SIG"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-md bg-emerald-500 inline-block shadow-xs border border-emerald-300 shrink-0"></span>
                <span className="font-medium text-slate-200">Central Optique / Nœud POP</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full bg-red-500/80 border border-red-400 inline-block shadow-xs shrink-0"></span>
                <span className="font-medium text-slate-200">Périmètre d'Incident / Perte Signal</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-500 inline-block shadow-xs shrink-0"></span>
                <span className="font-medium text-slate-200">Dégradation Signal Optique</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 inline-block shadow-xs border border-white shrink-0"></span>
                <span className="font-medium text-slate-200">Véhicle Technicien Intervenant</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block shrink-0"></span>
                <span className="font-medium text-slate-300 text-[11px]">Abonné Actif (Signal OK)</span>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowLegend(true)}
            className="absolute bottom-4 left-4 z-20 bg-slate-950/90 hover:bg-slate-900 text-white border border-slate-800/90 rounded-xl px-4 py-2.5 text-xs font-bold shadow-xl backdrop-blur-md flex items-center gap-2 transition-all cursor-pointer hover:-translate-y-0.5 active:scale-95 group"
            title="Afficher la Légende SIG"
          >
            <Layers className="w-4 h-4 text-blue-400 group-hover:rotate-12 transition-transform" />
            <span>Afficher la Légende</span>
          </button>
        )}
      </div>
    </div>
  );
};

