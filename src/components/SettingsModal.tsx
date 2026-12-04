import React, { useEffect, useState } from 'react';
import { X, Monitor, Gamepad2, Eye, Volume2, Usb } from 'lucide-react';
import type {
  CameraMode,
  GraphicsPreset,
  KeyBindings,
  LiveInputState,
  UserSettings,
} from '../data/types';
import { getGraphicsForPreset } from '../data/storage';
import { CAMERA_MODES } from '../engine/RaceEngine';

interface SettingsModalProps {
  settings: UserSettings;
  liveInput: LiveInputState | null;
  fps: number;
  isSoftwareGl: boolean;
  onChange: (next: UserSettings) => void;
  onRequestWebHid: () => Promise<{ connected: boolean; name: string }>;
  onClose: () => void;
}

const BINDING_LABELS: Array<{ key: keyof KeyBindings; label: string }> = [
  { key: 'throttle', label: 'Throttle / Accelerator' },
  { key: 'brake', label: 'Brake / Reverse' },
  { key: 'steerLeft', label: 'Steer Left' },
  { key: 'steerRight', label: 'Steer Right' },
  { key: 'shiftUp', label: 'Shift Up (Paddle +)' },
  { key: 'shiftDown', label: 'Shift Down (Paddle -)' },
  { key: 'drs', label: 'Activate DRS' },
  { key: 'ers', label: 'Cycle ERS Mode' },
  { key: 'camera', label: 'Cycle Camera View' },
  { key: 'pitRequest', label: 'Request Pit Stop' },
  { key: 'pitLimiter', label: 'Pit Speed Limiter' },
  { key: 'lookBack', label: 'Look Rear' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  liveInput,
  fps,
  isSoftwareGl,
  onChange,
  onRequestWebHid,
  onClose,
}) => {
  const [tab, setTab] = useState<'graphics' | 'controls' | 'hud' | 'audio'>('controls');
  const [listeningBinding, setListeningBinding] = useState<keyof KeyBindings | null>(null);
  const [hidStatus, setHidStatus] = useState<string>('');

  useEffect(() => {
    if (!listeningBinding) return;
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onChange({
        ...settings,
        controls: {
          ...settings.controls,
          bindings: {
            ...settings.controls.bindings,
            [listeningBinding]: e.code,
          },
        },
      });
      setListeningBinding(null);
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [listeningBinding, settings, onChange]);

  const setGraphicsField = <K extends keyof UserSettings['graphics']>(
    key: K,
    val: UserSettings['graphics'][K]
  ) => {
    onChange({
      ...settings,
      graphics: {
        ...settings.graphics,
        preset: 'custom',
        [key]: val,
      },
    });
  };

  const applyPreset = (preset: Exclude<GraphicsPreset, 'custom'>) => {
    onChange({
      ...settings,
      graphics: getGraphicsForPreset(preset),
    });
  };

  const handlePairWheel = async () => {
    const res = await onRequestWebHid();
    setHidStatus(res.name);
  };

  const steerPct = Math.round(((liveInput?.steering ?? 0) + 1) * 50);
  const throttlePct = Math.round((liveInput?.throttle ?? 0) * 100);
  const brakePct = Math.round((liveInput?.brake ?? 0) * 100);
  const clutchPct = Math.round((liveInput?.clutch ?? 0) * 100);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/74 p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#0C1018] border border-white/15 rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <h2 className="font-display font-bold text-lg uppercase tracking-wide text-white truncate">
            Settings &amp; Hardware Calibration
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex bg-[#141A26] p-1 rounded gap-1 text-xs">
              {(
                [
                  ['controls', 'Wheel & Controls', <Gamepad2 key="c" className="w-3.5 h-3.5" />],
                  ['graphics', 'Graphics', <Monitor key="g" className="w-3.5 h-3.5" />],
                  ['hud', 'Camera & HUD', <Eye key="h" className="w-3.5 h-3.5" />],
                  ['audio', 'Audio & Assists', <Volume2 key="a" className="w-3.5 h-3.5" />],
                ] as const
              ).map(([id, label, icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    tab === id ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {icon}
                  <span className="hidden md:inline">{label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {tab === 'controls' && (
            <>
              {/* Live Wheel & Pedal Calibration Readout */}
              <div className="p-4 rounded bg-[#111624] border border-white/12 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
                      Live Wheel, Pedal &amp; Controller Telemetry
                    </h3>
                    <div className="text-xs text-slate-300 font-mono-num mt-0.5">
                      Active Input: <strong className="text-white">{liveInput?.activeDeviceName ?? 'Keyboard (WASD / Arrows)'}</strong>
                      {hidStatus ? ` · ${hidStatus}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handlePairWheel}
                    className="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Usb className="w-3.5 h-3.5" />
                    <span>Pair USB Wheel (WebHID)</span>
                  </button>
                </div>

                {/* Live Gauges: Steering, Throttle, Brake, Clutch, Transmission */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 font-mono-num text-xs">
                  <div className="p-3 rounded bg-[#0A0E16] border border-white/10">
                    <div className="flex justify-between text-slate-400 mb-1.5">
                      <span>STEERING</span>
                      <span className="text-white">{Math.round((liveInput?.steering ?? 0) * 100)}%</span>
                    </div>
                    <div className="relative h-2.5 bg-slate-800 rounded overflow-hidden">
                      <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/40" />
                      <div
                        className="absolute top-0 bottom-0 w-3 -ml-1.5 bg-sky-400 rounded"
                        style={{ left: `${steerPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0A0E16] border border-white/10">
                    <div className="flex justify-between text-slate-400 mb-1.5">
                      <span>ACCELERATOR</span>
                      <span className="text-emerald-400">{throttlePct}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-800 rounded overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: `${throttlePct}%` }} />
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0A0E16] border border-white/10">
                    <div className="flex justify-between text-slate-400 mb-1.5">
                      <span>BRAKE</span>
                      <span className="text-red-400">{brakePct}%</span>
                    </div>
                    <div className="h-2.5 bg-slate-800 rounded overflow-hidden">
                      <div className="h-full bg-red-500" style={{ width: `${brakePct}%` }} />
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#0A0E16] border border-white/10">
                    <div className="flex justify-between text-slate-400 mb-1.5">
                      <span>CLUTCH / GEAR</span>
                      <span className="text-amber-300">{clutchPct}% · {settings.controls.transmission.toUpperCase()}</span>
                    </div>
                    <div className="h-2.5 bg-slate-800 rounded overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${clutchPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Calibration Sliders & Transmission */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                  <div className="text-xs font-semibold text-white uppercase tracking-wider font-display">
                    Calibration &amp; Force Feedback
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">Transmission Mode</span>
                    <div className="flex gap-1">
                      {(['auto', 'manual'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            onChange({ ...settings, controls: { ...settings.controls, transmission: m } })
                          }
                          className={`px-3 py-1 rounded uppercase font-semibold cursor-pointer ${
                            settings.controls.transmission === m
                              ? 'bg-red-600 text-white'
                              : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(
                    [
                      ['Steering Deadzone', 'steeringDeadzone', 0, 0.25, 0.01, '%', 100],
                      ['Steering Saturation', 'steeringSaturation', 0.5, 1.0, 0.02, '%', 100],
                      ['Steering Sensitivity', 'steeringSensitivity', 0.5, 2.0, 0.05, 'x', 1],
                      ['Throttle Sensitivity', 'throttleSensitivity', 0.5, 2.0, 0.05, 'x', 1],
                      ['Brake Sensitivity', 'brakeSensitivity', 0.5, 2.0, 0.05, 'x', 1],
                      ['Controller Vibration', 'vibrationStrength', 0, 1.0, 0.05, '%', 100],
                      ['Wheel FFB Gain (Bridge)', 'ffbGain', 0, 1.0, 0.05, '%', 100],
                    ] as const
                  ).map(([label, key, min, max, step, unit, mult]) => (
                    <label key={key} className="block">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300">{label}</span>
                        <span className="font-mono-num text-white">
                          {mult === 100
                            ? `${Math.round(settings.controls[key] * 100)}${unit}`
                            : `${settings.controls[key].toFixed(2)}${unit}`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={settings.controls[key]}
                        onChange={(e) =>
                          onChange({
                            ...settings,
                            controls: { ...settings.controls, [key]: Number(e.target.value) },
                          })
                        }
                        className="w-full accent-red-600 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                {/* Key & Paddle Remapping */}
                <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-white uppercase tracking-wider font-display mb-2">
                    Button &amp; Key Remapping
                  </div>
                  <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                    {BINDING_LABELS.map((item) => {
                      const isListening = listeningBinding === item.key;
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded bg-[#0A0E16] border border-white/8"
                        >
                          <span className="text-slate-300">{item.label}</span>
                          <button
                            type="button"
                            onClick={() => setListeningBinding(isListening ? null : item.key)}
                            className={`px-2.5 py-1 rounded font-mono-num text-[11px] cursor-pointer ${
                              isListening
                                ? 'bg-amber-500 text-slate-950 font-bold'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {isListening ? 'Press any key...' : settings.controls.bindings[item.key]}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              {/* Preset Selector + Performance Readout */}
              <div className="p-4 rounded bg-[#111624] border border-white/12 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['ultra', 'high', 'medium', 'low'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`px-4 py-1.5 rounded text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        settings.graphics.preset === p
                          ? 'bg-red-600 text-white'
                          : 'bg-[#192132] text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  {settings.graphics.preset === 'custom' && (
                    <span className="px-3 py-1.5 text-xs font-mono-num text-amber-300">Custom Profile Active</span>
                  )}
                </div>
                <div className="text-xs font-mono-num text-slate-300 flex items-center gap-3">
                  <span>
                    Live Rate: <strong className="text-emerald-400">{fps} FPS</strong>
                  </span>
                  <span>
                    Renderer: <strong className="text-white">{isSoftwareGl ? 'WebGL2 Software' : 'WebGL2 Hardware'}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300">Render Scale</span>
                      <span className="font-mono-num text-white">{Math.round(settings.graphics.renderScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.5}
                      step={0.05}
                      value={settings.graphics.renderScale}
                      onChange={(e) => setGraphicsField('renderScale', Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">FPS Limit</span>
                    <select
                      value={settings.graphics.fpsLimit}
                      onChange={(e) => setGraphicsField('fpsLimit', Number(e.target.value) as 30 | 60 | 120 | 0)}
                      className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white font-mono-num"
                    >
                      <option value={30}>30 FPS</option>
                      <option value={60}>60 FPS</option>
                      <option value={120}>120 FPS</option>
                      <option value={0}>Unlimited</option>
                    </select>
                  </label>

                  {(
                    [
                      ['Shadows', 'shadows', ['off', 'low', 'medium', 'high']],
                      ['Reflections', 'reflections', ['low', 'medium', 'high']],
                      ['Texture Quality', 'textureQuality', ['low', 'medium', 'high']],
                      ['Particle Quality', 'particleQuality', ['low', 'medium', 'high']],
                      ['Crowd Density', 'crowdDensity', ['off', 'low', 'medium', 'high']],
                      ['Mirror Quality', 'mirrorQuality', ['off', 'low', 'high']],
                    ] as const
                  ).map(([label, key, opts]) => (
                    <label key={key} className="flex items-center justify-between">
                      <span className="text-slate-300">{label}</span>
                      <select
                        value={settings.graphics[key]}
                        onChange={(e) => setGraphicsField(key, e.target.value as never)}
                        className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white capitalize"
                      >
                        {opts.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-2.5">
                  <label className="flex items-center justify-between">
                    <span className="text-slate-300">Anisotropic Filtering</span>
                    <select
                      value={settings.graphics.anisotropicFiltering}
                      onChange={(e) => setGraphicsField('anisotropicFiltering', Number(e.target.value) as 1 | 4 | 8 | 16)}
                      className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white font-mono-num"
                    >
                      <option value={1}>1x</option>
                      <option value={4}>4x</option>
                      <option value={8}>8x</option>
                      <option value={16}>16x</option>
                    </select>
                  </label>
                  {(
                    [
                      ['Anti-Aliasing (MSAA)', 'antialiasing'],
                      ['Ambient Occlusion', 'ambientOcclusion'],
                      ['Motion Blur', 'motionBlur'],
                      ['HDR Bloom', 'bloom'],
                      ['Depth of Field', 'depthOfField'],
                      ['Weather Rain & Spray Effects', 'weatherEffects'],
                      ['Ray-Tracing Style PBR Reflections', 'rayTracedReflections'],
                    ] as const
                  ).map(([label, key]) => (
                    <label key={key} className="flex items-center justify-between py-1 cursor-pointer">
                      <span className="text-slate-300">{label}</span>
                      <input
                        type="checkbox"
                        checked={settings.graphics[key]}
                        onChange={(e) => setGraphicsField(key, e.target.checked)}
                        className="w-4 h-4 accent-red-600"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'hud' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                <div className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
                  Camera Rig Settings
                </div>
                <label className="flex items-center justify-between">
                  <span className="text-slate-300">Default Camera Angle</span>
                  <select
                    value={settings.hud.defaultCamera}
                    onChange={(e) =>
                      onChange({ ...settings, hud: { ...settings.hud, defaultCamera: e.target.value as CameraMode } })
                    }
                    className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white capitalize"
                  >
                    {CAMERA_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-300">Field of View (FOV)</span>
                    <span className="font-mono-num text-white">{settings.hud.cameraFov}°</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={90}
                    value={settings.hud.cameraFov}
                    onChange={(e) => onChange({ ...settings, hud: { ...settings.hud, cameraFov: Number(e.target.value) } })}
                    className="w-full accent-red-600 cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-300">Camera Shake &amp; Kerb Vibration</span>
                    <span className="font-mono-num text-white">{Math.round(settings.hud.cameraShake * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.hud.cameraShake}
                    onChange={(e) => onChange({ ...settings, hud: { ...settings.hud, cameraShake: Number(e.target.value) } })}
                    className="w-full accent-red-600 cursor-pointer"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-300">Cockpit G-Force Head Movement</span>
                    <span className="font-mono-num text-white">{Math.round(settings.hud.headMovement * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.hud.headMovement}
                    onChange={(e) => onChange({ ...settings, hud: { ...settings.hud, headMovement: Number(e.target.value) } })}
                    className="w-full accent-red-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-2.5">
                <div className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
                  HUD Element Visibility &amp; Layout
                </div>
                {(
                  [
                    ['Master HUD Visible', 'visible'],
                    ['Broadcast Position Tower', 'showTower'],
                    ['Circuit Minimap & Weather', 'showMinimap'],
                    ['Speed, RPM, Gear & ERS Cluster', 'showTelemetry'],
                    ['Tire Temps, Wear & Fuel', 'showTires'],
                    ['Car Aero & Chassis Damage', 'showDamage'],
                    ['Race Engineer Radio Feed', 'showRadio'],
                    ['Throttle & Brake Telemetry Bars', 'showInputs'],
                    ['Compact Minimal Layout', 'compactMode'],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="flex items-center justify-between py-1 cursor-pointer">
                    <span className="text-slate-300">{label}</span>
                    <input
                      type="checkbox"
                      checked={settings.hud[key]}
                      onChange={(e) => onChange({ ...settings, hud: { ...settings.hud, [key]: e.target.checked } })}
                      className="w-4 h-4 accent-red-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                <div className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
                  Procedural Motorsport Audio Mix
                </div>
                {(
                  [
                    ['Master Volume', 'master'],
                    ['V6 Hybrid Engine & Turbo', 'engine'],
                    ['Tire Squeal & Lockups', 'tires'],
                    ['Wind, Rain & Trackside Ambience', 'ambience'],
                    ['Start Lights & Pit Radio', 'radio'],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="block">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-num text-white">{Math.round(settings.audio[key] * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.audio[key]}
                      onChange={(e) =>
                        onChange({ ...settings, audio: { ...settings.audio, [key]: Number(e.target.value) } })
                      }
                      className="w-full accent-red-600 cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                <div className="font-display font-bold text-sm uppercase tracking-wider text-red-400">
                  Driving Assists &amp; Simulation Rules
                </div>
                <label className="flex items-center justify-between">
                  <span className="text-slate-300">Traction Control</span>
                  <select
                    value={settings.controls.tractionControl}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        controls: { ...settings.controls, tractionControl: e.target.value as 'off' | 'medium' | 'full' },
                      })
                    }
                    className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white capitalize"
                  >
                    <option value="off">Off (Simulation)</option>
                    <option value="medium">Medium</option>
                    <option value="full">Full</option>
                  </select>
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-300">Anti-Lock Brakes (ABS)</span>
                  <input
                    type="checkbox"
                    checked={settings.controls.abs}
                    onChange={(e) =>
                      onChange({ ...settings, controls: { ...settings.controls, abs: e.target.checked } })
                    }
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-300">Dynamic Racing Line Guide</span>
                  <input
                    type="checkbox"
                    checked={settings.controls.racingLine}
                    onChange={(e) =>
                      onChange({ ...settings, controls: { ...settings.controls, racingLine: e.target.checked } })
                    }
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-300">Steering Assist</span>
                  <input
                    type="checkbox"
                    checked={settings.controls.steeringAssist}
                    onChange={(e) =>
                      onChange({ ...settings, controls: { ...settings.controls, steeringAssist: e.target.checked } })
                    }
                    className="w-4 h-4 accent-red-600"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-300">Structural Damage Model</span>
                  <select
                    value={settings.damageModel}
                    onChange={(e) =>
                      onChange({ ...settings, damageModel: e.target.value as 'off' | 'reduced' | 'simulation' })
                    }
                    className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white capitalize"
                  >
                    <option value="off">Off</option>
                    <option value="reduced">Reduced</option>
                    <option value="simulation">Simulation</option>
                  </select>
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-300">Track Limits Rules</span>
                  <select
                    value={settings.rulesStrictness}
                    onChange={(e) =>
                      onChange({ ...settings, rulesStrictness: e.target.value as 'relaxed' | 'standard' | 'strict' })
                    }
                    className="px-2.5 py-1.5 bg-[#0A0E16] border border-white/15 rounded text-white capitalize"
                  >
                    <option value="relaxed">Relaxed</option>
                    <option value="standard">Standard</option>
                    <option value="strict">Strict</option>
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 bg-[#090C13] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer"
          >
            Save &amp; Apply Settings
          </button>
        </div>
      </div>
    </div>
  );
};
