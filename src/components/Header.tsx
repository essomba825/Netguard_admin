import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Users,
  MessageSquare,
  Radio,
  Code2,
  MapPin,
  Menu,
  X,
  ArrowLeft,
  Sparkles,
  Bot,
  LogOut,
  UserCircle2,
  Megaphone,
  CreditCard
} from 'lucide-react';
import { NetworkMetrics } from '../types/telecom';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  metrics: NetworkMetrics;
  onOpenSimulateModal: () => void;
  onOpenManualUpdateModal?: () => void;
  unreadAlertsCount: number;
  currentUser?: any;
  onLogout?: () => void;
  incompleteCustomersCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  metrics,
  onOpenManualUpdateModal,
  currentUser,
  onLogout,
  incompleteCustomersCount = 0
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'map', label: 'Carte', icon: MapPin },
    { id: 'investigation', label: 'Incidents', icon: AlertTriangle, badge: metrics.activeIncidentsCount },
    { id: 'customers', label: 'Clients', icon: UserCircle2, incomplete: incompleteCustomersCount },
    { id: 'technicians', label: 'Équipes', icon: Users },
    { id: 'communication', label: 'Messages', icon: MessageSquare },
    { id: 'announcements', label: 'Annonces', icon: Megaphone },
    { id: 'payments', label: 'Facturation', icon: CreditCard },
    { id: 'copilot', label: 'Gemini', icon: Bot },
    { id: 'gateway-sms', label: 'SMS Gateway', icon: Radio },
    { id: 'django-models', label: 'API', icon: Code2 },
  ];

  const handleTabClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 text-slate-800 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div
          onClick={() => handleTabClick('map')}
          className="flex items-center gap-3 cursor-pointer group shrink-0"
        >
          <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-sky-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm sm:text-base tracking-tight text-slate-900 leading-none">
              NetGuard <span className="text-sky-600 font-semibold">NOC</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5 hidden sm:block">
              Supervision & Interventions
            </p>
          </div>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isMapReturn = item.id === 'map' && activeTab !== 'map';
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isMapReturn ? (
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-600" />
                ) : (
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sky-600' : 'text-slate-400'}`} />
                )}
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                    {item.badge}
                  </span>
                )}
                {item.incomplete !== undefined && item.incomplete !== 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                    {item.incomplete}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenManualUpdateModal && (
            <button
              onClick={onOpenManualUpdateModal}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition-colors cursor-pointer"
              title="Mettre à jour un incident manuellement"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Mise à jour</span>
            </button>
          )}

          {currentUser && (
            <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-800 block leading-tight">
                  {currentUser.full_name || currentUser.email}
                </span>
                <span className="text-[10px] text-slate-400 block leading-none">
                  {currentUser.role}
                </span>
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Se déconnecter"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge !== 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                    {item.badge}
                  </span>
                )}
                {item.incomplete !== undefined && item.incomplete !== 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                    {item.incomplete}
                  </span>
                )}
              </button>
            );
          })}

          {currentUser && (
            <div className="border-t border-slate-100 pt-3 mt-2 px-2 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  {currentUser.full_name}
                </span>
                <span className="text-[11px] text-slate-400">{currentUser.role}</span>
              </div>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="flex items-center gap-1.5 text-xs text-rose-600 font-semibold hover:bg-rose-50 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Déconnexion</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
};
