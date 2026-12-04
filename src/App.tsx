/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CIRCUITS, getCircuitById } from './data/circuits';
import { DRIVERS, getDriverById, getTeamById, TEAMS } from './data/teams';
import {
  loadCareer,
  loadLapRecords,
  loadLivery,
  loadSettings,
  loadSetup,
  saveCareer,
  saveLapRecord,
  saveLivery,
  saveSettings,
  saveSetup,
} from './data/storage';
import type {
  ActiveMenuModal,
  CameraMode,
  CareerSave,
  CarSetup,
  GameMode,
  GameScreen,
  LiveInputState,
  LiveryCustomization,
  RaceConfig,
  RaceHudSnapshot,
  RaceResultEntry,
  TireCompound,
  UserSettings,
} from './data/types';
import { applyRaceToCareer } from './sim/championship';
import { RaceEngine } from './engine/RaceEngine';
import { TitleMenu } from './components/TitleMenu';
import { RacingHud } from './components/RacingHud';
import { GarageModal } from './components/GarageModal';
import { CarSetupModal } from './components/CarSetupModal';
import { RaceConfigModal } from './components/RaceConfigModal';
import { CareerModal } from './components/CareerModal';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal, ReplayDock, ResultsModal } from './components/PauseAndResultsModal';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [screen, setScreen] = useState<GameScreen>('title');
  const [activeModal, setActiveModal] = useState<ActiveMenuModal>(null);

  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [setup, setSetup] = useState<CarSetup>(() => loadSetup());
  const [livery, setLivery] = useState<LiveryCustomization>(() => loadLivery());
  const [career, setCareer] = useState<CareerSave>(() => loadCareer());
  const [lapRecords, setLapRecords] = useState<Record<string, number>>(() => loadLapRecords());

  const [raceConfig, setRaceConfig] = useState<RaceConfig>(() => ({
    mode: 'grand-prix',
    circuitId: CIRCUITS[0].id,
    laps: CIRCUITS[0].defaultLaps,
    weather: CIRCUITS[0].defaultWeather,
    timeOfDay: CIRCUITS[0].defaultTimeOfDay,
    aiCount: 19,
    aiDifficulty: loadSettings().aiDifficulty,
    playerDriverId: DRIVERS[2].id, // Charles Laurent / Rosso Corsa default hero car
    playerTeamId: TEAMS[0].id,
    startingGridPos: 6,
    rulesEnabled: true,
  }));

  const [hud, setHud] = useState<RaceHudSnapshot | null>(null);
  const [liveInput, setLiveInput] = useState<LiveInputState | null>(null);
  const [minimapPoints, setMinimapPoints] = useState<Array<{ x: number; z: number; inDrs: boolean }>>([]);
  const [results, setResults] = useState<RaceResultEntry[]>([]);
  const [replayState, setReplayState] = useState<{
    playing: boolean;
    speed: number;
    progress: number;
    camera: CameraMode;
  }>({ playing: true, speed: 1, progress: 0, camera: 'broadcast' });
  const [replayReturnScreen, setReplayReturnScreen] = useState<'paused' | 'results'>('paused');

  // Keep latest state accessible to engine callbacks without tearing down WebGL
  const raceConfigRef = useRef(raceConfig);
  raceConfigRef.current = raceConfig;
  const careerRef = useRef(career);
  careerRef.current = career;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const activeModalRef = useRef(activeModal);
  activeModalRef.current = activeModal;

  // Mirror game state machine onto document.body.dataset.state
  useEffect(() => {
    const mapped = screen === 'results' ? 'gameover' : screen;
    document.body.dataset.state = mapped;
  }, [screen]);

  const startRaceWithConfig = useCallback((cfg: RaceConfig) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setRaceConfig(cfg);
    setActiveModal(null);
    setScreen('playing');
    document.body.dataset.state = 'playing';
    engine.setShowcaseMode('title');
    engine.loadRaceSession(cfg, true);
    engine.setScreenMode('playing');
    setMinimapPoints(engine.getMinimapGeometry());
  }, []);

  // Mount WebGL2 Three.js RaceEngine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let engine: RaceEngine;
    try {
      engine = new RaceEngine(
        mountEl,
        raceConfigRef.current,
        settings,
        setup,
        livery,
        {
          onHudUpdate: (snapshot) => {
            setHud(snapshot);
          },
          onRaceFinished: (finalResults, bestLapMs) => {
            setResults(finalResults);
            setScreen('results');
            document.body.dataset.state = 'gameover';
            const cfg = raceConfigRef.current;
            if (bestLapMs > 0) {
              setLapRecords(saveLapRecord(cfg.circuitId, bestLapMs));
            }
            if (cfg.mode === 'career' || cfg.mode === 'championship' || cfg.mode === 'grand-prix') {
              const updatedCareer = applyRaceToCareer(
                careerRef.current,
                cfg.circuitId,
                finalResults,
                cfg.mode,
                cfg.startingGridPos
              );
              setCareer(updatedCareer);
              saveCareer(updatedCareer);
            }
          },
          onPauseRequested: () => {
            if (screenRef.current === 'playing') {
              setScreen('paused');
              engine.setScreenMode('paused');
            }
          },
          onLiveInput: (inp) => {
            if (activeModalRef.current === 'settings') {
              setLiveInput(inp);
            }
          },
        }
      );
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL2 renderer unavailable on this hardware.');
      return;
    }

    engineRef.current = engine;
    setMinimapPoints(engine.getMinimapGeometry());

    // Support ?autostart=1 to jump straight into active racing with AI field
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const autoCfg: RaceConfig = {
        ...raceConfigRef.current,
        mode: 'practice',
        aiCount: 19,
        startingGridPos: 6,
      };
      setRaceConfig(autoCfg);
      setScreen('playing');
      document.body.dataset.state = 'playing';
      engine.loadRaceSession(autoCfg, true);
      engine.setScreenMode('playing', false);
      setMinimapPoints(engine.getMinimapGeometry());
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount once intentionally; updates flow via imperative engine methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll replay progress bar smoothly while in replay mode
  useEffect(() => {
    if (screen !== 'replay') return;
    const id = window.setInterval(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const st = eng.getReplayProgress();
      setReplayState((prev) => ({
        ...prev,
        playing: st.playing,
        speed: st.speed,
        progress: st.total > 0 ? st.current / st.total : 0,
      }));
    }, 100);
    return () => window.clearInterval(id);
  }, [screen]);

  // Global keyboard shortcuts for Title Start (Enter/Space), Escape modal close/resume, and Mute (M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyM') {
        setSettings((prev) => {
          const next = { ...prev, audio: { ...prev.audio, muted: !prev.audio.muted } };
          saveSettings(next);
          engineRef.current?.updateSettings(next);
          return next;
        });
        return;
      }

      if (screenRef.current === 'title' && activeModalRef.current === null) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startRaceWithConfig(raceConfigRef.current);
        }
      } else if (e.code === 'Escape') {
        if (activeModalRef.current !== null) {
          setActiveModal(null);
          engineRef.current?.setShowcaseMode('title');
        } else if (screenRef.current === 'paused') {
          setScreen('playing');
          engineRef.current?.setScreenMode('playing');
        } else if (screenRef.current === 'replay') {
          setScreen(replayReturnScreen);
          engineRef.current?.setScreenMode(replayReturnScreen);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startRaceWithConfig, replayReturnScreen]);

  // Sync handlers
  const handleSettingsChange = useCallback((next: UserSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleSetupChange = useCallback((next: CarSetup) => {
    setSetup(next);
    saveSetup(next);
    engineRef.current?.updateSetup(next);
  }, []);

  const handleLiveryChange = useCallback(
    (next: LiveryCustomization) => {
      setLivery(next);
      saveLivery(next);
      engineRef.current?.updateLiveryAndTeam(next, raceConfigRef.current.playerTeamId, raceConfigRef.current.playerDriverId);
    },
    []
  );

  const handleSelectTeamAndDriver = useCallback(
    (teamId: string, driverId: string) => {
      setRaceConfig((prev) => ({ ...prev, playerTeamId: teamId, playerDriverId: driverId }));
      engineRef.current?.updateLiveryAndTeam(livery, teamId, driverId);
    },
    [livery]
  );

  const handleRaceConfigChange = useCallback((next: RaceConfig) => {
    setRaceConfig(next);
    const engine = engineRef.current;
    if (engine && screenRef.current === 'title') {
      if (next.circuitId !== raceConfigRef.current.circuitId) {
        engine.loadRaceSession(next, false);
        setMinimapPoints(engine.getMinimapGeometry());
      } else {
        engine.applyWeatherAndLighting(next.weather, next.timeOfDay);
      }
    }
  }, []);

  const handleOpenModal = useCallback((modal: ActiveMenuModal) => {
    setActiveModal(modal);
    engineRef.current?.setShowcaseMode(modal === 'garage' ? 'garage' : 'title');
  }, []);

  const handleCloseModal = useCallback(() => {
    setActiveModal(null);
    engineRef.current?.setShowcaseMode('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, audio: { ...prev.audio, muted: !prev.audio.muted } };
      saveSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleStartCareerSession = useCallback(
    (circuitId: string, mode: GameMode, gridPos: number) => {
      const c = getCircuitById(circuitId);
      const team = getTeamById(career.teamId);
      const drv = DRIVERS.find((d) => d.teamId === team.id) ?? DRIVERS[0];
      const nextCfg: RaceConfig = {
        mode,
        circuitId: c.id,
        laps: mode === 'sprint' ? 3 : mode === 'qualifying' ? 2 : c.defaultLaps,
        weather: c.defaultWeather,
        timeOfDay: c.defaultTimeOfDay,
        aiCount: mode === 'practice' ? 9 : 19,
        aiDifficulty: settings.aiDifficulty,
        playerDriverId: drv.id,
        playerTeamId: team.id,
        startingGridPos: gridPos,
        rulesEnabled: true,
      };
      startRaceWithConfig(nextCfg);
    },
    [career.teamId, settings.aiDifficulty, startRaceWithConfig]
  );

  const handleEnterReplay = useCallback((returnTo: 'paused' | 'results') => {
    setReplayReturnScreen(returnTo);
    setScreen('replay');
    engineRef.current?.setCameraMode('broadcast');
    engineRef.current?.setScreenMode('replay');
    setReplayState({ playing: true, speed: 1, progress: 0, camera: 'broadcast' });
  }, []);

  const activeCircuit = useMemo(() => getCircuitById(raceConfig.circuitId), [raceConfig.circuitId]);
  const activeTeam = useMemo(() => getTeamById(raceConfig.playerTeamId), [raceConfig.playerTeamId]);
  const activeDriver = useMemo(() => getDriverById(raceConfig.playerDriverId), [raceConfig.playerDriverId]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090B10]">
      {/* Isolated Full-Bleed WebGL2 Canvas Mount (never re-rendered by HUD state changes) */}
      <div
        ref={canvasMountRef}
        data-testid="race-canvas"
        className="fixed inset-0 z-0 w-full h-full"
      />

      {/* Graceful Hardware Fallback if WebGL2 fails */}
      {webglError && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090B10] p-6">
          <div className="max-w-md p-6 rounded-lg bg-[#121724] border border-red-500/40 text-center space-y-3">
            <h1 className="font-display font-bold text-xl text-white">3D Renderer Unavailable</h1>
            <p className="text-sm text-slate-300">{webglError}</p>
            <p className="text-xs text-slate-400">
              Enable hardware acceleration in your browser settings to run the WebGL2 3D Formula Simulator.
            </p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {screen === 'title' && activeModal === null && !webglError && (
        <TitleMenu
          config={raceConfig}
          circuit={activeCircuit}
          team={activeTeam}
          driver={activeDriver}
          career={career}
          muted={settings.audio.muted}
          onQuickStart={() => startRaceWithConfig(raceConfig)}
          onOpenModal={handleOpenModal}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {/* ACTIVE RACING HUD */}
      {screen === 'playing' && hud && (
        <RacingHud
          hud={hud}
          hudSettings={settings.hud}
          minimapPoints={minimapPoints}
          muted={settings.audio.muted}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onToggleMute={handleToggleMute}
          onPause={() => {
            setScreen('paused');
            engineRef.current?.setScreenMode('paused');
          }}
          onSelectPitCompound={(compound: TireCompound, toggleRequest: boolean) => {
            engineRef.current?.setPlayerPitStrategy(compound, toggleRequest);
          }}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'paused' && activeModal === null && (
        <PauseModal
          hud={hud}
          onResume={() => {
            setScreen('playing');
            engineRef.current?.setScreenMode('playing');
          }}
          onRestart={() => startRaceWithConfig(raceConfig)}
          onOpenSetup={() => setActiveModal('setup')}
          onOpenSettings={() => setActiveModal('settings')}
          onEnterReplay={() => handleEnterReplay('paused')}
          onExitToMenu={() => {
            setScreen('title');
            setActiveModal(null);
            engineRef.current?.setScreenMode('title');
            engineRef.current?.loadRaceSession(raceConfig, false);
          }}
        />
      )}

      {/* REPLAY & BROADCAST DOCK */}
      {screen === 'replay' && (
        <ReplayDock
          playing={replayState.playing}
          speed={replayState.speed}
          progress={replayState.progress}
          cameraMode={replayState.camera}
          onTogglePlay={() => {
            const next = !replayState.playing;
            setReplayState((p) => ({ ...p, playing: next }));
            engineRef.current?.setReplayControls({ playing: next });
          }}
          onSetSpeed={(s) => {
            setReplayState((p) => ({ ...p, speed: s }));
            engineRef.current?.setReplayControls({ speed: s });
          }}
          onScrub={(pos) => {
            setReplayState((p) => ({ ...p, progress: pos }));
            engineRef.current?.setReplayControls({ normalizedPos: pos });
          }}
          onSetCamera={(cam) => {
            setReplayState((p) => ({ ...p, camera: cam }));
            engineRef.current?.setCameraMode(cam);
          }}
          onExit={() => {
            setScreen(replayReturnScreen);
            engineRef.current?.setScreenMode(replayReturnScreen);
          }}
        />
      )}

      {/* POST-RACE PODIUM & RESULTS MODAL */}
      {screen === 'results' && (
        <ResultsModal
          circuitName={activeCircuit.grandPrixName}
          results={results}
          onPlayAgain={() => startRaceWithConfig(raceConfig)}
          onWatchReplay={() => handleEnterReplay('results')}
          onReturnToMenu={() => {
            setScreen('title');
            setActiveModal(null);
            engineRef.current?.setScreenMode('title');
            engineRef.current?.loadRaceSession(raceConfig, false);
          }}
        />
      )}

      {/* INTERACTIVE MENU MODALS (Garage, Car Setup, Race Config, Career, Settings) */}
      {activeModal === 'garage' && (
        <GarageModal
          selectedTeamId={raceConfig.playerTeamId}
          selectedDriverId={raceConfig.playerDriverId}
          livery={livery}
          onSelectTeamAndDriver={handleSelectTeamAndDriver}
          onUpdateLivery={handleLiveryChange}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'setup' && (
        <CarSetupModal
          setup={setup}
          teamSpecs={activeTeam.specs}
          onChange={handleSetupChange}
          onClose={handleCloseModal}
        />
      )}

      {(activeModal === 'race-config' || activeModal === 'multiplayer') && (
        <RaceConfigModal
          initialTab={activeModal === 'multiplayer' ? 'multiplayer' : 'race'}
          config={raceConfig}
          lapRecords={lapRecords}
          onChangeConfig={handleRaceConfigChange}
          onStartRace={startRaceWithConfig}
          onClose={handleCloseModal}
        />
      )}

      {(activeModal === 'career' || activeModal === 'profile') && (
        <CareerModal
          initialView={activeModal === 'profile' ? 'profile' : 'career'}
          career={career}
          lapRecords={lapRecords}
          onUpdateCareer={(next) => {
            setCareer(next);
            saveCareer(next);
          }}
          onStartCareerSession={handleStartCareerSession}
          onClose={handleCloseModal}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          liveInput={liveInput}
          fps={hud?.fps ?? 60}
          isSoftwareGl={engineRef.current?.isSoftwareGl ?? false}
          onChange={handleSettingsChange}
          onRequestWebHid={async () =>
            engineRef.current
              ? engineRef.current.input.requestWebHidWheel()
              : { connected: false, name: 'Engine not ready' }
          }
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
