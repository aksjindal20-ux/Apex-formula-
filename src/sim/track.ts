import type { CircuitInfo, TrackWaypoint } from '../data/types';

export interface TrackSample {
  t: number; // 0..1 normalized arc-length
  distance: number; // meters along track
  x: number;
  y: number;
  z: number;
  tx: number; // unit tangent (forward)
  ty: number;
  tz: number;
  rx: number; // unit right vector (horizontal)
  rz: number;
  curvature: number; // rad/m signed curvature (+ right, - left)
  width: number;
  optimalOffset: number; // lateral racing line offset in meters
}

export interface TrackProjection {
  t: number;
  distance: number;
  sample: TrackSample;
  lateralOffset: number; // signed distance from centerline (+ right, - left)
  surface: 'asphalt' | 'kerb' | 'runoff' | 'offtrack' | 'pit';
  inDrsZone: boolean;
  inDrsDetection: boolean;
  sector: 1 | 2 | 3;
}

export class TrackSpline {
  public readonly circuit: CircuitInfo;
  public readonly samples: TrackSample[];
  public readonly totalLength: number;
  public readonly sampleCount: number;

  constructor(circuit: CircuitInfo, sampleCount = 360) {
    this.circuit = circuit;
    this.sampleCount = sampleCount;
    const raw = sampleCatmullRomClosed(circuit.waypoints, sampleCount * 2);
    const uniform = resampleUniform(raw, sampleCount);
    this.totalLength = uniform.totalLength;
    this.samples = buildTrackSamples(uniform.points, circuit.trackWidth, this.totalLength);
  }

  public sampleAtT(t: number): TrackSample {
    const wrapped = ((t % 1) + 1) % 1;
    const idxFloat = wrapped * this.sampleCount;
    const i0 = Math.floor(idxFloat) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const f = idxFloat - Math.floor(idxFloat);
    const a = this.samples[i0];
    const b = this.samples[i1];

    const tx = a.tx + (b.tx - a.tx) * f;
    const ty = a.ty + (b.ty - a.ty) * f;
    const tz = a.tz + (b.tz - a.tz) * f;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ntx = tx / tLen;
    const nty = ty / tLen;
    const ntz = tz / tLen;
    const hLen = Math.hypot(ntx, ntz) || 1;
    const rx = -ntz / hLen;
    const rz = ntx / hLen;

    return {
      t: wrapped,
      distance: wrapped * this.totalLength,
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
      tx: ntx,
      ty: nty,
      tz: ntz,
      rx,
      rz,
      curvature: a.curvature + (b.curvature - a.curvature) * f,
      width: a.width + (b.width - a.width) * f,
      optimalOffset: a.optimalOffset + (b.optimalOffset - a.optimalOffset) * f,
    };
  }

  public projectPoint(x: number, z: number, hintT?: number): TrackProjection {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintT !== undefined) {
      const center = Math.floor((((hintT % 1) + 1) % 1) * this.sampleCount);
      const windowRadius = 26;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const i = ((center + offset) % this.sampleCount + this.sampleCount) % this.sampleCount;
        const s = this.samples[i];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    // Fallback global search if car is far from hint
    if (bestDistSq > 1600) {
      for (let i = 0; i < this.sampleCount; i++) {
        const s = this.samples[i];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const s = this.samples[bestIdx];
    const dx = x - s.x;
    const dz = z - s.z;
    const along = dx * s.tx + dz * s.tz;
    const refinedT = (((s.distance + along) / this.totalLength) % 1 + 1) % 1;
    const sample = this.sampleAtT(refinedT);
    const rdx = x - sample.x;
    const rdz = z - sample.z;
    const lateralOffset = rdx * sample.rx + rdz * sample.rz;
    const absLat = Math.abs(lateralOffset);
    const halfW = sample.width * 0.5;

    let surface: TrackProjection['surface'] = 'asphalt';
    const inPitRange = isTinWrapRange(refinedT, this.circuit.pitEntryT, this.circuit.pitExitT);
    const pitOffsetCenter = this.circuit.pitSide * (halfW + 7.5);
    if (inPitRange && Math.abs(lateralOffset - pitOffsetCenter) < 4.5) {
      surface = 'pit';
    } else if (absLat <= halfW) {
      surface = 'asphalt';
    } else if (absLat <= halfW + 1.8) {
      surface = 'kerb';
    } else if (absLat <= halfW + 7.5) {
      surface = 'runoff';
    } else {
      surface = 'offtrack';
    }

    let inDrsZone = false;
    let inDrsDetection = false;
    for (const zDef of this.circuit.drsZones) {
      if (isTinWrapRange(refinedT, zDef.startT, zDef.endT)) {
        inDrsZone = true;
      }
      const detDist = Math.abs(shortestWrappedDiff(refinedT, zDef.detectionT));
      if (detDist < 0.025) {
        inDrsDetection = true;
      }
    }

    const sector: 1 | 2 | 3 = refinedT < 1 / 3 ? 1 : refinedT < 2 / 3 ? 2 : 3;

    return {
      t: refinedT,
      distance: refinedT * this.totalLength,
      sample,
      lateralOffset,
      surface,
      inDrsZone,
      inDrsDetection,
      sector,
    };
  }

  public getGridSlot(gridPosition: number): { x: number; y: number; z: number; heading: number; t: number } {
    // Grid slot 1 is just behind start/finish line; staggered left/right every 8 meters
    const metersBehind = 12 + (gridPosition - 1) * 8.0;
    const t = (((1 - metersBehind / this.totalLength) % 1) + 1) % 1;
    const sample = this.sampleAtT(t);
    const lateral = (gridPosition % 2 === 1 ? -1 : 1) * (sample.width * 0.22);
    const x = sample.x + sample.rx * lateral;
    const z = sample.z + sample.rz * lateral;
    const heading = Math.atan2(sample.tx, sample.tz);
    return { x, y: sample.y, z, heading, t };
  }

  public getPitBoxPosition(teamIndex: number): { x: number; y: number; z: number; heading: number; t: number } {
    const t = (((0.985 + teamIndex * 0.004) % 1) + 1) % 1;
    const sample = this.sampleAtT(t);
    const lateral = this.circuit.pitSide * (sample.width * 0.5 + 7.5);
    return {
      x: sample.x + sample.rx * lateral,
      y: sample.y,
      z: sample.z + sample.rz * lateral,
      heading: Math.atan2(sample.tx, sample.tz),
      t,
    };
  }

  public getMinimapPoints(count = 120): Array<{ x: number; z: number; inDrs: boolean }> {
    const pts: Array<{ x: number; z: number; inDrs: boolean }> = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const s = this.sampleAtT(t);
      const inDrs = this.circuit.drsZones.some((z) => isTinWrapRange(t, z.startT, z.endT));
      pts.push({ x: s.x, z: s.z, inDrs });
    }
    return pts;
  }
}

export function isTinWrapRange(t: number, start: number, end: number): boolean {
  if (start <= end) {
    return t >= start && t <= end;
  }
  return t >= start || t <= end;
}

export function shortestWrappedDiff(a: number, b: number): number {
  let d = a - b;
  while (d > 0.5) d -= 1;
  while (d < -0.5) d += 1;
  return d;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleCatmullRomClosed(waypoints: TrackWaypoint[], totalSamples: number): Array<{ x: number; y: number; z: number }> {
  const n = waypoints.length;
  const out: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < totalSamples; i++) {
    const u = (i / totalSamples) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);
    const p0 = waypoints[(seg - 1 + n) % n];
    const p1 = waypoints[seg];
    const p2 = waypoints[(seg + 1) % n];
    const p3 = waypoints[(seg + 2) % n];
    out.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
    });
  }
  return out;
}

function resampleUniform(
  pts: Array<{ x: number; y: number; z: number }>,
  count: number
): { points: Array<{ x: number; y: number; z: number }>; totalLength: number } {
  const n = pts.length;
  const cumLen = new Float64Array(n + 1);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    total += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cumLen[i + 1] = total;
  }

  const out: Array<{ x: number; y: number; z: number }> = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const targetDist = (i / count) * total;
    while (cursor < n - 1 && cumLen[cursor + 1] < targetDist) {
      cursor++;
    }
    const segStart = cumLen[cursor];
    const segEnd = cumLen[cursor + 1];
    const f = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;
    const a = pts[cursor];
    const b = pts[(cursor + 1) % n];
    out.push({
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
    });
  }

  return { points: out, totalLength: total };
}

function buildTrackSamples(
  points: Array<{ x: number; y: number; z: number }>,
  width: number,
  totalLength: number
): TrackSample[] {
  const n = points.length;
  const ds = totalLength / n;
  const samples: TrackSample[] = [];

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tz = next.z - prev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ntx = tx / tLen;
    const nty = ty / tLen;
    const ntz = tz / tLen;
    const hLen = Math.hypot(ntx, ntz) || 1;
    const rx = -ntz / hLen;
    const rz = ntx / hLen;

    // Signed curvature from prev->curr vs curr->next heading change
    const v1x = curr.x - prev.x;
    const v1z = curr.z - prev.z;
    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const crossY = v1x * v2z - v1z * v2x;
    const dot = v1x * v2x + v1z * v2z;
    const angle = Math.atan2(crossY, dot);
    // In XZ plane with right = (-tz, tx), turning right gives positive curvature
    const curvature = angle / Math.max(ds, 0.1);

    samples.push({
      t: i / n,
      distance: (i / n) * totalLength,
      x: curr.x,
      y: curr.y,
      z: curr.z,
      tx: ntx,
      ty: nty,
      tz: ntz,
      rx,
      rz,
      curvature,
      width,
      optimalOffset: 0,
    });
  }

  // Smooth curvature & derive apex-hugging racing line offset
  for (let i = 0; i < n; i++) {
    let smoothK = 0;
    for (let k = -4; k <= 4; k++) {
      smoothK += samples[(i + k + n) % n].curvature;
    }
    smoothK /= 9;
    samples[i].curvature = smoothK;
    // Hug inside of corner proportionally to curvature
    const maxOffset = width * 0.34;
    samples[i].optimalOffset = Math.max(-maxOffset, Math.min(maxOffset, smoothK * 220));
  }

  return samples;
}
