import React, { useState } from 'react';
import { X, Check, Palette, Shield, RotateCw } from 'lucide-react';
import { DRIVERS, getDriversForTeam, TEAMS } from '../data/teams';
import type { LiveryCustomization, TeamInfo } from '../data/types';

interface GarageModalProps {
  selectedTeamId: string;
  selectedDriverId: string;
  livery: LiveryCustomization;
  onSelectTeamAndDriver: (teamId: string, driverId: string) => void;
  onUpdateLivery: (next: LiveryCustomization) => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  selectedTeamId,
  selectedDriverId,
  livery,
  onSelectTeamAndDriver,
  onUpdateLivery,
  onClose,
}) => {
  const [tab, setTab] = useState<'teams' | 'livery'>('teams');
  const activeTeam: TeamInfo = TEAMS.find((t) => t.id === selectedTeamId) ?? TEAMS[0];
  const teamDrivers = getDriversForTeam(activeTeam.id);

  const handleSelectTeam = (team: TeamInfo) => {
    const firstDriver = getDriversForTeam(team.id)[0] ?? DRIVERS[0];
    onSelectTeamAndDriver(team.id, firstDriver.id);
    if (!livery.useCustomLivery) {
      onUpdateLivery({
        ...livery,
        primaryColor: team.primaryColor,
        secondaryColor: team.secondaryColor,
        accentColor: team.accentColor,
        finish: team.finish,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex">
      {/* Left Docked Panel leaving right 55%+ open so the live 3D car turntable is completely visible and draggable */}
      <div className="pointer-events-auto w-full max-w-[490px] h-full bg-[#0B0E16]/95 border-r border-white/12 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-xl tracking-wide text-white uppercase">
              Garage &amp; Livery Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              10 Constructors · 20 Drivers · Drag 3D viewport to inspect car
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close garage"
            className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-6 pt-3 pb-2 flex gap-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('teams')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 ${
              tab === 'teams' ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Teams &amp; Drivers</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('livery')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1.5 ${
              tab === 'livery' ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Custom Livery</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {tab === 'teams' ? (
            <>
              {/* Active Team Spec Summary */}
              <div className="p-4 rounded bg-[#121724] border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-lg text-white">{activeTeam.name}</h3>
                    <div className="text-xs text-slate-400">
                      {activeTeam.base} · {activeTeam.powerUnit}
                    </div>
                  </div>
                  <div
                    className="w-8 h-8 rounded border border-white/20 shrink-0"
                    style={{ backgroundColor: activeTeam.primaryColor }}
                  />
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">{activeTeam.description}</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3 font-mono-num text-xs">
                  {(
                    [
                      ['Power Unit', activeTeam.specs.power],
                      ['Aerodynamics', activeTeam.specs.aero],
                      ['Chassis', activeTeam.specs.chassis],
                      ['Reliability', activeTeam.specs.reliability],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label}>
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>{label}</span>
                        <span className="text-slate-100 font-semibold">{val}</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${val}%`, backgroundColor: activeTeam.primaryColor }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Driver Lineup Selector for Active Team */}
                <div className="mt-4 pt-3 border-t border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-num mb-2">
                    Select Driver Seat
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {teamDrivers.map((d) => {
                      const active = d.id === selectedDriverId;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onSelectTeamAndDriver(activeTeam.id, d.id)}
                          className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-red-600/20 border-red-500 text-white'
                              : 'bg-[#0C1018] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono-num text-xs">
                            <span className="font-bold">#{d.number}</span>
                            <span className="text-slate-400">OVR {d.skill}</span>
                          </div>
                          <div className="text-xs font-semibold mt-0.5 truncate">{d.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* All 10 Teams Grid */}
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-mono-num">
                  Championship Constructors (10)
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {TEAMS.map((t) => {
                    const selected = t.id === activeTeam.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTeam(t)}
                        className={`flex items-center justify-between px-3 py-2.5 rounded border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white/10 border-red-500 text-white'
                            : 'bg-[#111520] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-3 h-7 rounded-xs shrink-0"
                            style={{ backgroundColor: t.primaryColor }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{t.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono-num">
                              PWR {t.specs.power} · AERO {t.specs.aero} · {t.country}
                            </div>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-red-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <label className="flex items-center justify-between p-3.5 rounded bg-[#121724] border border-white/10 cursor-pointer">
                <div>
                  <span className="block text-sm font-semibold text-white">Enable Custom Livery Override</span>
                  <span className="block text-xs text-slate-400">
                    Override constructor paintwork with your custom design
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={livery.useCustomLivery}
                  onChange={(e) => onUpdateLivery({ ...livery, useCustomLivery: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="p-3 rounded bg-[#121724] border border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Primary Paint</span>
                  <input
                    type="color"
                    value={livery.primaryColor}
                    onChange={(e) =>
                      onUpdateLivery({ ...livery, useCustomLivery: true, primaryColor: e.target.value })
                    }
                    className="w-9 h-7 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="p-3 rounded bg-[#121724] border border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Secondary Body</span>
                  <input
                    type="color"
                    value={livery.secondaryColor}
                    onChange={(e) =>
                      onUpdateLivery({ ...livery, useCustomLivery: true, secondaryColor: e.target.value })
                    }
                    className="w-9 h-7 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="p-3 rounded bg-[#121724] border border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Aero Accent</span>
                  <input
                    type="color"
                    value={livery.accentColor}
                    onChange={(e) =>
                      onUpdateLivery({ ...livery, useCustomLivery: true, accentColor: e.target.value })
                    }
                    className="w-9 h-7 bg-transparent border-0 cursor-pointer"
                  />
                </label>
                <label className="p-3 rounded bg-[#121724] border border-white/10 flex items-center justify-between">
                  <span className="text-xs text-slate-300">Helmet Shell</span>
                  <input
                    type="color"
                    value={livery.helmetColor}
                    onChange={(e) =>
                      onUpdateLivery({ ...livery, useCustomLivery: true, helmetColor: e.target.value })
                    }
                    className="w-9 h-7 bg-transparent border-0 cursor-pointer"
                  />
                </label>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-2">Paint Clearcoat Finish</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['gloss', 'matte', 'metallic'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => onUpdateLivery({ ...livery, useCustomLivery: true, finish: f })}
                      className={`py-2 rounded text-xs font-semibold capitalize border cursor-pointer ${
                        livery.finish === f
                          ? 'bg-red-600 border-red-400 text-white'
                          : 'bg-[#121724] border-white/10 text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-slate-400">Racing Number</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={livery.driverNumber}
                    onChange={(e) =>
                      onUpdateLivery({ ...livery, driverNumber: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })
                    }
                    className="mt-1 w-full px-3 py-2 bg-[#121724] border border-white/15 rounded text-sm font-mono-num text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-400">Sponsor Identity</span>
                  <input
                    type="text"
                    maxLength={14}
                    value={livery.customSponsor}
                    onChange={(e) => onUpdateLivery({ ...livery, customSponsor: e.target.value.toUpperCase() })}
                    className="mt-1 w-full px-3 py-2 bg-[#121724] border border-white/15 rounded text-sm font-mono-num text-white"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 flex items-center justify-between bg-[#090C13]">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <RotateCw className="w-3.5 h-3.5" />
            Live 3D Preview Active
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
          >
            Confirm Car
          </button>
        </div>
      </div>
    </div>
  );
};
