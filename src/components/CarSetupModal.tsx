import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { CarSetup, TeamSpecs, TireCompound } from '../data/types';
import { computeSetupSummary, TIRE_COMPOUND_SPECS } from '../sim/physics';
import { DEFAULT_SETUP } from '../data/storage';

interface CarSetupModalProps {
  setup: CarSetup;
  teamSpecs: TeamSpecs;
  onChange: (next: CarSetup) => void;
  onClose: () => void;
}

const PRESETS: Array<{ label: string; values: Partial<CarSetup> }> = [
  {
    label: 'Low Drag (Monza)',
    values: { frontWing: 12, rearWing: 10, frontSuspension: 5, rearSuspension: 5, rideHeight: 24, brakeBias: 57 },
  },
  {
    label: 'Balanced GP',
    values: { frontWing: 28, rearWing: 26, frontSuspension: 6, rearSuspension: 6, rideHeight: 30, brakeBias: 56 },
  },
  {
    label: 'High Downforce',
    values: { frontWing: 46, rearWing: 44, frontSuspension: 8, rearSuspension: 7, rideHeight: 34, brakeBias: 54 },
  },
  {
    label: 'Wet Track',
    values: { frontWing: 44, rearWing: 46, onThrottleDiff: 52, frontSuspension: 4, rearSuspension: 4, rideHeight: 38, tireCompound: 'wet' },
  },
];

export const CarSetupModal: React.FC<CarSetupModalProps> = ({
  setup,
  teamSpecs,
  onChange,
  onClose,
}) => {
  const summary = computeSetupSummary(setup, teamSpecs);

  const sliderRow = (
    label: string,
    value: number,
    min: number,
    max: number,
    unit: string,
    onVal: (v: number) => void
  ) => (
    <label className="block">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-num text-white font-semibold">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onVal(Number(e.target.value))}
        className="w-full accent-red-600 cursor-pointer"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/72 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#0C1018] border border-white/15 rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl uppercase tracking-wide text-white">
              Vehicle Engineering &amp; Car Setup
            </h2>
            <p className="text-xs text-slate-400">
              Every parameter feeds directly into aerodynamic downforce, tire load, differential &amp; braking physics
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange(DEFAULT_SETUP)}
              className="px-3 py-1.5 text-xs bg-white/5 hover:bg-white/10 text-slate-300 rounded flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close car setup"
              className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Presets Bar + Live Simulation Impact Strip */}
        <div className="px-6 py-3 bg-[#111622] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange({ ...setup, ...p.values })}
                className="px-3 py-1.5 text-xs font-medium bg-[#182032] hover:bg-red-600 text-slate-200 hover:text-white rounded transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-num">
            <span>
              VMAX <strong className="text-white">{summary.topSpeedKmh} km/h</strong>
            </span>
            <span>
              CORNER <strong className="text-emerald-400">{summary.corneringRating}</strong>
            </span>
            <span>
              BALANCE <strong className="text-amber-300">{summary.balanceLabel}</strong>
            </span>
          </div>
        </div>

        {/* Sliders Grid */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Aerodynamics */}
          <section className="space-y-3 p-4 rounded bg-[#111622] border border-white/8">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
              Aerodynamics
            </h3>
            {sliderRow('Front Wing Aero', setup.frontWing, 1, 50, '', (v) => onChange({ ...setup, frontWing: v }))}
            {sliderRow('Rear Wing Aero', setup.rearWing, 1, 50, '', (v) => onChange({ ...setup, rearWing: v }))}
            {sliderRow('Ground-Effect Ride Height', setup.rideHeight, 20, 45, ' mm', (v) =>
              onChange({ ...setup, rideHeight: v })
            )}
          </section>

          {/* Transmission & Differential */}
          <section className="space-y-3 p-4 rounded bg-[#111622] border border-white/8">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
              Transmission &amp; Brakes
            </h3>
            {sliderRow('On-Throttle Differential', setup.onThrottleDiff, 50, 100, '%', (v) =>
              onChange({ ...setup, onThrottleDiff: v })
            )}
            {sliderRow('Off-Throttle Differential', setup.offThrottleDiff, 50, 100, '%', (v) =>
              onChange({ ...setup, offThrottleDiff: v })
            )}
            {sliderRow('Brake Pressure', setup.brakePressure, 70, 100, '%', (v) =>
              onChange({ ...setup, brakePressure: v })
            )}
            {sliderRow('Front Brake Bias', setup.brakeBias, 50, 70, '%', (v) =>
              onChange({ ...setup, brakeBias: v })
            )}
          </section>

          {/* Suspension */}
          <section className="space-y-3 p-4 rounded bg-[#111622] border border-white/8">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
              Suspension Geometry
            </h3>
            {sliderRow('Front Suspension Stiffness', setup.frontSuspension, 1, 11, '', (v) =>
              onChange({ ...setup, frontSuspension: v })
            )}
            {sliderRow('Rear Suspension Stiffness', setup.rearSuspension, 1, 11, '', (v) =>
              onChange({ ...setup, rearSuspension: v })
            )}
          </section>

          {/* Tires & Fuel Strategy */}
          <section className="space-y-3 p-4 rounded bg-[#111622] border border-white/8">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
              Starting Tires &amp; Fuel
            </h3>
            <div className="grid grid-cols-5 gap-1.5">
              {(['soft', 'medium', 'hard', 'inter', 'wet'] as TireCompound[]).map((c) => {
                const spec = TIRE_COMPOUND_SPECS[c];
                const active = setup.tireCompound === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChange({ ...setup, tireCompound: c })}
                    className={`py-2 px-1 rounded border text-center cursor-pointer transition-colors ${
                      active ? 'bg-white/15 border-white' : 'bg-[#0C1018] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <span className="block font-display font-bold text-sm" style={{ color: spec.color }}>
                      {spec.short}
                    </span>
                    <span className="block text-[10px] text-slate-400 capitalize">{c}</span>
                  </button>
                );
              })}
            </div>
            {sliderRow('Fuel Load', setup.fuelLoadKg, 10, 110, ' kg', (v) => onChange({ ...setup, fuelLoadKg: v }))}
            <div className="text-[11px] font-mono-num text-slate-400 flex justify-between">
              <span>Est. Tire Life Rating: {summary.tireLifeRating}/100</span>
              <span>Braking Rating: {summary.brakingRating}/100</span>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end bg-[#090C13]">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
          >
            Apply Setup
          </button>
        </div>
      </div>
    </div>
  );
};
