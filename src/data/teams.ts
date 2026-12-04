import type { DriverInfo, TeamInfo } from './types';

export const TEAMS: TeamInfo[] = [
  {
    id: 'apex-red',
    name: 'Scuderia Rosso Corsa',
    shortName: 'Rosso Corsa',
    country: 'Italy',
    base: 'Maranello, Italy',
    powerUnit: 'RC-066 Hybrid',
    primaryColor: '#DC1E28',
    secondaryColor: '#14171F',
    accentColor: '#FACC15',
    finish: 'gloss',
    sponsorText: 'VELOCE',
    description: 'High-efficiency power unit paired with blistering straight-line traction and aggressive front-end bite.',
    specs: { power: 97, aero: 94, chassis: 93, reliability: 92 },
  },
  {
    id: 'cobalt-racing',
    name: 'Cobalt Aero Racing',
    shortName: 'Cobalt Aero',
    country: 'Austria',
    base: 'Milton, UK',
    powerUnit: 'CA-V6 Turbo',
    primaryColor: '#1B2A59',
    secondaryColor: '#0E152B',
    accentColor: '#EF4444',
    finish: 'matte',
    sponsorText: 'VOLTAIC',
    description: 'Class-leading ground-effect downforce and razor-sharp high-speed cornering stability.',
    specs: { power: 96, aero: 99, chassis: 96, reliability: 95 },
  },
  {
    id: 'silver-arrow',
    name: 'Stuttgart Silver Works',
    shortName: 'Silver Works',
    country: 'Germany',
    base: 'Brackley, UK',
    powerUnit: 'SW-EQ Power+',
    primaryColor: '#1E242B',
    secondaryColor: '#94A3B8',
    accentColor: '#14B8A6',
    finish: 'metallic',
    sponsorText: 'KINETIX',
    description: 'Bulletproof reliability, balanced tire preservation, and supreme wet-weather predictability.',
    specs: { power: 95, aero: 93, chassis: 95, reliability: 98 },
  },
  {
    id: 'papaya-gp',
    name: 'Woking Papaya GP',
    shortName: 'Papaya GP',
    country: 'United Kingdom',
    base: 'Woking, UK',
    powerUnit: 'SW-EQ Power+',
    primaryColor: '#F97316',
    secondaryColor: '#111827',
    accentColor: '#38BDF8',
    finish: 'gloss',
    sponsorText: 'STRATOS',
    description: 'Explosive medium-speed corner rotation with rapid tire warm-up and crisp DRS efficiency.',
    specs: { power: 95, aero: 97, chassis: 96, reliability: 94 },
  },
  {
    id: 'emerald-gt',
    name: 'British Emerald Racing',
    shortName: 'Emerald GT',
    country: 'United Kingdom',
    base: 'Silverstone, UK',
    powerUnit: 'SW-EQ Power+',
    primaryColor: '#065F46',
    secondaryColor: '#0B1D19',
    accentColor: '#A3E635',
    finish: 'metallic',
    sponsorText: 'AETHER',
    description: 'Mechanical traction specialist excelling on bumpy street circuits and heavy braking zones.',
    specs: { power: 92, aero: 90, chassis: 91, reliability: 93 },
  },
  {
    id: 'alpine-bleu',
    name: 'Ecurie Bleu France',
    shortName: 'Bleu France',
    country: 'France',
    base: 'Enstone, UK',
    powerUnit: 'BF-E26',
    primaryColor: '#1D4ED8',
    secondaryColor: '#0F172A',
    accentColor: '#F472B6',
    finish: 'gloss',
    sponsorText: 'LUMIERE',
    description: 'Agile lightweight chassis engineered for rapid directional changes in technical chicanes.',
    specs: { power: 88, aero: 89, chassis: 90, reliability: 89 },
  },
  {
    id: 'toro-bianco',
    name: 'Faenza Toro Squadra',
    shortName: 'Toro Squadra',
    country: 'Italy',
    base: 'Faenza, Italy',
    powerUnit: 'CA-V6 Turbo',
    primaryColor: '#2563EB',
    secondaryColor: '#F8FAFC',
    accentColor: '#DC2626',
    finish: 'gloss',
    sponsorText: 'PULSE',
    description: 'Punchy acceleration out of slow hairpins with daring late-braking stability.',
    specs: { power: 91, aero: 87, chassis: 88, reliability: 90 },
  },
  {
    id: 'grove-heritage',
    name: 'Grove Heritage Motorsport',
    shortName: 'Grove GP',
    country: 'United Kingdom',
    base: 'Grove, UK',
    powerUnit: 'SW-EQ Power+',
    primaryColor: '#0284C7',
    secondaryColor: '#0A192F',
    accentColor: '#F59E0B',
    finish: 'metallic',
    sponsorText: 'NEXA',
    description: 'Ultra-low drag bodywork built to dominate power circuits and slipstream battles.',
    specs: { power: 93, aero: 84, chassis: 86, reliability: 91 },
  },
  {
    id: 'hinwil-neon',
    name: 'Helvetia Carbon Racing',
    shortName: 'Helvetia',
    country: 'Switzerland',
    base: 'Hinwil, Switzerland',
    powerUnit: 'RC-066 Hybrid',
    primaryColor: '#16A34A',
    secondaryColor: '#111318',
    accentColor: '#4ADE80',
    finish: 'matte',
    sponsorText: 'CHRONO',
    description: 'Precision Swiss wind-tunnel aerodynamics tuned for clean air consistency.',
    specs: { power: 89, aero: 85, chassis: 85, reliability: 88 },
  },
  {
    id: 'american-apex',
    name: 'Carolina Track Dynamics',
    shortName: 'Track Dyn',
    country: 'United States',
    base: 'Kannapolis, USA',
    powerUnit: 'RC-066 Hybrid',
    primaryColor: '#E2E8F0',
    secondaryColor: '#18181B',
    accentColor: '#EF4444',
    finish: 'gloss',
    sponsorText: 'FORGE',
    description: 'Strong straight-line punch and rugged suspension built for aggressive kerb riding.',
    specs: { power: 90, aero: 84, chassis: 85, reliability: 87 },
  },
];

export const DRIVERS: DriverInfo[] = [
  // Cobalt Aero Racing
  { id: 'm-vander', name: 'Maximus Vander', shortCode: 'VAN', number: 1, teamId: 'cobalt-racing', country: 'NED', helmetPrimary: '#1E3A8A', helmetAccent: '#F59E0B', skill: 98, aggression: 0.9, wetSkill: 98, consistency: 0.97 },
  { id: 's-cortez', name: 'Sergio Cortez', shortCode: 'COR', number: 11, teamId: 'cobalt-racing', country: 'MEX', helmetPrimary: '#0EA5E9', helmetAccent: '#FACC15', skill: 91, aggression: 0.72, wetSkill: 88, consistency: 0.88 },
  // Scuderia Rosso Corsa
  { id: 'c-laurent', name: 'Charles Laurent', shortCode: 'LAU', number: 16, teamId: 'apex-red', country: 'MON', helmetPrimary: '#DC2626', helmetAccent: '#FFFFFF', skill: 96, aggression: 0.84, wetSkill: 92, consistency: 0.93 },
  { id: 'l-moretti', name: 'Luca Moretti', shortCode: 'MOR', number: 55, teamId: 'apex-red', country: 'ITA', helmetPrimary: '#EF4444', helmetAccent: '#FDE047', skill: 94, aggression: 0.76, wetSkill: 91, consistency: 0.95 },
  // Woking Papaya GP
  { id: 'l-bennett', name: 'Landon Bennett', shortCode: 'BEN', number: 4, teamId: 'papaya-gp', country: 'GBR', helmetPrimary: '#F97316', helmetAccent: '#A3E635', skill: 96, aggression: 0.82, wetSkill: 94, consistency: 0.94 },
  { id: 'o-vance', name: 'Oscar Vance', shortCode: 'VNC', number: 81, teamId: 'papaya-gp', country: 'AUS', helmetPrimary: '#FB923C', helmetAccent: '#0284C7', skill: 94, aggression: 0.78, wetSkill: 92, consistency: 0.95 },
  // Stuttgart Silver Works
  { id: 'g-sterling', name: 'George Sterling', shortCode: 'STE', number: 63, teamId: 'silver-arrow', country: 'GBR', helmetPrimary: '#14B8A6', helmetAccent: '#0F172A', skill: 94, aggression: 0.8, wetSkill: 93, consistency: 0.93 },
  { id: 'k-albrecht', name: 'Kimi Albrecht', shortCode: 'ALB', number: 12, teamId: 'silver-arrow', country: 'GER', helmetPrimary: '#38BDF8', helmetAccent: '#E2E8F0', skill: 92, aggression: 0.83, wetSkill: 90, consistency: 0.9 },
  // British Emerald Racing
  { id: 'f-navarro', name: 'Fernando Navarro', shortCode: 'NAV', number: 14, teamId: 'emerald-gt', country: 'ESP', helmetPrimary: '#2563EB', helmetAccent: '#FACC15', skill: 94, aggression: 0.88, wetSkill: 96, consistency: 0.96 },
  { id: 'l-harper', name: 'Lance Harper', shortCode: 'HAR', number: 18, teamId: 'emerald-gt', country: 'CAN', helmetPrimary: '#059669', helmetAccent: '#FFFFFF', skill: 85, aggression: 0.7, wetSkill: 87, consistency: 0.84 },
  // Ecurie Bleu France
  { id: 'p-delacroix', name: 'Pierre Delacroix', shortCode: 'DEL', number: 10, teamId: 'alpine-bleu', country: 'FRA', helmetPrimary: '#1D4ED8', helmetAccent: '#F472B6', skill: 89, aggression: 0.76, wetSkill: 89, consistency: 0.9 },
  { id: 'e-marchand', name: 'Esteban Marchand', shortCode: 'MAR', number: 31, teamId: 'alpine-bleu', country: 'FRA', helmetPrimary: '#EF4444', helmetAccent: '#1E293B', skill: 88, aggression: 0.85, wetSkill: 90, consistency: 0.89 },
  // Faenza Toro Squadra
  { id: 'y-takahashi', name: 'Yuki Takahashi', shortCode: 'TAK', number: 22, teamId: 'toro-bianco', country: 'JPN', helmetPrimary: '#FFFFFF', helmetAccent: '#DC2626', skill: 88, aggression: 0.86, wetSkill: 87, consistency: 0.87 },
  { id: 'l-callahan', name: 'Liam Callahan', shortCode: 'CAL', number: 30, teamId: 'toro-bianco', country: 'NZL', helmetPrimary: '#0F172A', helmetAccent: '#EC4899', skill: 87, aggression: 0.82, wetSkill: 86, consistency: 0.88 },
  // Grove Heritage Motorsport
  { id: 'a-sriprapha', name: 'Alex Sriprapha', shortCode: 'SRI', number: 23, teamId: 'grove-heritage', country: 'THA', helmetPrimary: '#0284C7', helmetAccent: '#F59E0B', skill: 90, aggression: 0.74, wetSkill: 89, consistency: 0.92 },
  { id: 'f-mendoza', name: 'Franco Mendoza', shortCode: 'MEN', number: 43, teamId: 'grove-heritage', country: 'ARG', helmetPrimary: '#38BDF8', helmetAccent: '#FACC15', skill: 86, aggression: 0.8, wetSkill: 85, consistency: 0.86 },
  // Helvetia Carbon Racing
  { id: 'n-keller', name: 'Nico Keller', shortCode: 'KEL', number: 27, teamId: 'hinwil-neon', country: 'GER', helmetPrimary: '#16A34A', helmetAccent: '#0F172A', skill: 89, aggression: 0.75, wetSkill: 90, consistency: 0.92 },
  { id: 'g-silva', name: 'Gabriel Silva', shortCode: 'SIL', number: 5, teamId: 'hinwil-neon', country: 'BRA', helmetPrimary: '#FACC15', helmetAccent: '#16A34A', skill: 85, aggression: 0.78, wetSkill: 88, consistency: 0.86 },
  // Carolina Track Dynamics
  { id: 'o-brooks', name: 'Oliver Brooks', shortCode: 'BRO', number: 87, teamId: 'american-apex', country: 'GBR', helmetPrimary: '#DC2626', helmetAccent: '#E2E8F0', skill: 87, aggression: 0.79, wetSkill: 86, consistency: 0.88 },
  { id: 'k-lindholm', name: 'Kevin Lindholm', shortCode: 'LIN', number: 20, teamId: 'american-apex', country: 'DEN', helmetPrimary: '#B91C1C', helmetAccent: '#FFFFFF', skill: 86, aggression: 0.9, wetSkill: 87, consistency: 0.85 },
];

export function getTeamById(id: string): TeamInfo {
  return TEAMS.find((t) => t.id === id) ?? TEAMS[0];
}

export function getDriverById(id: string): DriverInfo {
  return DRIVERS.find((d) => d.id === id) ?? DRIVERS[0];
}

export function getDriversForTeam(teamId: string): DriverInfo[] {
  return DRIVERS.filter((d) => d.teamId === teamId);
}
