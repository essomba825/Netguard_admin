import React, { useState } from 'react';
import { Zap, X, Sparkles } from 'lucide-react';
import { DEFAULT_OUTAGE_SCENARIO_ID, OUTAGE_SCENARIOS } from '../data/outageScenarios';

interface SimulateOutageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerOutage: (scenario: string) => void;
}

export const SimulateOutageModal: React.FC<SimulateOutageModalProps> = ({
  isOpen,
  onClose,
  onTriggerOutage
}) => {
  const [selectedScenario, setSelectedScenario] = useState<string>(DEFAULT_OUTAGE_SCENARIO_ID);

  if (!isOpen) return null;

  const scenarios = OUTAGE_SCENARIOS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onTriggerOutage(selectedScenario);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-5 shadow-xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">Simulate Live Network Incident</h3>
          </div>
          <p className="text-xs text-slate-600">
            Select a test incident scenario to evaluate automatic report grouping, AI root cause analysis, and field technician dispatch workflows.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            {scenarios.map((scen) => (
              <label
                key={scen.id}
                onClick={() => setSelectedScenario(scen.id)}
                className={`p-3.5 rounded-lg border text-xs block cursor-pointer transition-all ${
                  selectedScenario === scen.id
                    ? 'bg-amber-50 border-amber-300 text-slate-900 shadow-2xs font-medium'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900">{scen.title}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      scen.severity === 'Critical'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {scen.severity}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">{scen.description}</p>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs rounded-lg transition-colors cursor-pointer font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4" />
              Trigger Scenario Event
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
