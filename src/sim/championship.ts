import { CIRCUITS } from '../data/circuits';
import { DRIVERS, getTeamById, TEAMS } from '../data/teams';
import type { CareerSave, GameMode, RaceFlag, RaceResultEntry } from '../data/types';

export const GP_POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const SPRINT_POINTS_TABLE = [8, 7, 6, 5, 4, 3, 2, 1];

export function awardRacePoints(results: RaceResultEntry[], mode: GameMode): RaceResultEntry[] {
  const table = mode === 'sprint' ? SPRINT_POINTS_TABLE : GP_POINTS_TABLE;
  const fastestEligible = results
    .filter((r) => !r.dnf && r.bestLapMs > 0)
    .sort((a, b) => a.bestLapMs - b.bestLapMs)[0];

  return results.map((entry, idx) => {
    const pos = idx + 1;
    const basePts = !entry.dnf && pos <= table.length ? table[pos - 1] : 0;
    const isFastest = fastestEligible !== undefined && fastestEligible.driverId === entry.driverId;
    const flBonus = mode !== 'sprint' && isFastest && pos <= 10 && !entry.dnf ? 1 : 0;
    return {
      ...entry,
      position: pos,
      points: basePts + flBonus,
      fastestLap: isFastest,
    };
  });
}

export function applyRaceToCareer(
  career: CareerSave,
  circuitId: string,
  results: RaceResultEntry[],
  mode: GameMode,
  qualifyingPos?: number
): CareerSave {
  const scored = awardRacePoints(results, mode);
  const nextDriverStandings = { ...career.driverStandings };
  const nextConstructorStandings = { ...career.constructorStandings };

  for (const r of scored) {
    const key = r.isPlayer ? 'player' : r.driverId;
    nextDriverStandings[key] = (nextDriverStandings[key] ?? 0) + r.points;
    nextConstructorStandings[r.teamId] = (nextConstructorStandings[r.teamId] ?? 0) + r.points;
  }

  const playerEntry = scored.find((r) => r.isPlayer);
  const circuit = CIRCUITS.find((c) => c.id === circuitId);
  const roundIdx = career.roundResults.findIndex((rr) => rr.circuitId === circuitId);

  const nextRoundResults = career.roundResults.map((rr, i) => {
    if (i !== roundIdx) return rr;
    return {
      ...rr,
      completed: true,
      qualifyingPos: qualifyingPos ?? rr.qualifyingPos ?? (playerEntry?.position ?? 10),
      racePos: playerEntry?.position ?? 20,
      pointsScored: playerEntry?.points ?? 0,
      fastestLapMs: playerEntry?.bestLapMs ?? 0,
    };
  });

  const nextStats = { ...career.stats };
  if (playerEntry) {
    nextStats.racesCompleted += 1;
    if (playerEntry.position === 1) nextStats.wins += 1;
    if (playerEntry.position <= 3) nextStats.podiums += 1;
    if ((qualifyingPos ?? 0) === 1) nextStats.poles += 1;
    if (playerEntry.fastestLap) nextStats.fastestLaps += 1;
    nextStats.careerPoints += playerEntry.points;
    nextStats.totalDistanceKm += (circuit?.lengthKm ?? 5) * playerEntry.lapsCompleted;
  }

  const nextRound = Math.min(CIRCUITS.length - 1, career.currentRound + 1);
  const repGain = playerEntry ? Math.max(1, 22 - playerEntry.position) : 2;

  return {
    ...career,
    currentRound: nextRound,
    reputation: Math.min(100, career.reputation + repGain),
    driverStandings: nextDriverStandings,
    constructorStandings: nextConstructorStandings,
    roundResults: nextRoundResults,
    stats: nextStats,
  };
}

export interface StandingRow {
  id: string;
  name: string;
  shortCode: string;
  teamName: string;
  teamColor: string;
  points: number;
  isPlayer: boolean;
}

export function getSortedDriverStandings(career: CareerSave): StandingRow[] {
  const rows: StandingRow[] = DRIVERS.map((d) => {
    const team = getTeamById(d.teamId);
    return {
      id: d.id,
      name: d.name,
      shortCode: d.shortCode,
      teamName: team.shortName,
      teamColor: team.primaryColor,
      points: career.driverStandings[d.id] ?? 0,
      isPlayer: false,
    };
  });

  const playerTeam = getTeamById(career.teamId);
  // Replace second driver on player's team in standings view or list player alongside
  rows.push({
    id: 'player',
    name: career.driverName,
    shortCode: career.driverCode,
    teamName: playerTeam.shortName,
    teamColor: playerTeam.primaryColor,
    points: career.driverStandings['player'] ?? 0,
    isPlayer: true,
  });

  return rows.sort((a, b) => b.points - a.points || (a.isPlayer ? -1 : 1));
}

export function getSortedConstructorStandings(career: CareerSave): Array<{
  teamId: string;
  name: string;
  color: string;
  points: number;
  isPlayerTeam: boolean;
}> {
  return TEAMS.map((t) => ({
    teamId: t.id,
    name: t.name,
    color: t.primaryColor,
    points: career.constructorStandings[t.id] ?? 0,
    isPlayerTeam: t.id === career.teamId,
  })).sort((a, b) => b.points - a.points);
}

export function evaluateTrackLimitsPenalty(
  warnings: number,
  strictness: 'relaxed' | 'standard' | 'strict'
): { addPenaltySec: number; message: string | null } {
  const threshold = strictness === 'strict' ? 2 : strictness === 'standard' ? 3 : 5;
  if (warnings === threshold) {
    return {
      addPenaltySec: 0,
      message: 'Black & white flag for track limits. One more corner cut will incur a 5-second penalty.',
    };
  }
  if (warnings > threshold) {
    return {
      addPenaltySec: 5,
      message: '5-second time penalty awarded for repeated track limits violations.',
    };
  }
  return {
    addPenaltySec: 0,
    message: `Track limits warning (${warnings}/${threshold}). Keep all four wheels inside the white lines.`,
  };
}

export function evaluateRaceFlagForIncident(
  incidentSeverity: number,
  activeFlag: RaceFlag
): { flag: RaceFlag; durationSec: number; radio: string } | null {
  if (activeFlag === 'checkered' || activeFlag === 'red') return null;
  if (incidentSeverity > 0.85) {
    return {
      flag: 'sc',
      durationSec: 18,
      radio: 'Safety Car deployed! Hold delta speed and consider boxing for fresh tires.',
    };
  }
  if (incidentSeverity > 0.62) {
    return {
      flag: 'vsc',
      durationSec: 12,
      radio: 'Virtual Safety Car! Reduce speed immediately to respect the VSC delta.',
    };
  }
  if (incidentSeverity > 0.42) {
    return {
      flag: 'yellow',
      durationSec: 7,
      radio: 'Yellow flag in sector ahead — no overtaking until clear.',
    };
  }
  return null;
}

export function formatLapTime(ms: number): string {
  if (!ms || ms <= 0 || !Number.isFinite(ms)) return '--:--.---';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const millis = Math.floor(ms % 1000);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
