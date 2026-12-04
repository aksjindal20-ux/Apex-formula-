import type { ControlSettings, LiveInputState } from '../data/types';

export class InputManager {
  private heldKeys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private prevGamepadButtons: boolean[] = [];
  private hidDeviceName: string | null = null;
  private hidSteering: number | null = null;
  private lastRumbleMs = 0;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;

  constructor() {
    this.boundKeyDown = (e: KeyboardEvent) => {
      // Do not hijack typing inside inputs/textareas
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!this.heldKeys.has(e.code)) {
        this.justPressedKeys.add(e.code);
      }
      this.heldKeys.add(e.code);
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      this.heldKeys.delete(e.code);
    };

    this.boundBlur = () => {
      this.clearAll();
    };

    this.boundVisibility = () => {
      if (document.hidden) this.clearAll();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibility);
  }

  public clearAll(): void {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibility);
  }

  public async requestWebHidWheel(): Promise<{ connected: boolean; name: string }> {
    const nav = navigator as Navigator & {
      hid?: {
        requestDevice: (opts: { filters: Array<{ usagePage?: number; usage?: number }> }) => Promise<
          Array<{ productName?: string; open: () => Promise<void>; addEventListener: (ev: string, fn: (e: unknown) => void) => void }>
        >;
      };
    };
    if (!nav.hid) {
      return { connected: false, name: 'WebHID not supported in this browser (Gamepad API active)' };
    }
    try {
      const devices = await nav.hid.requestDevice({
        filters: [
          { usagePage: 0x01, usage: 0x04 }, // Joystick / Wheel
          { usagePage: 0x01, usage: 0x05 }, // Gamepad
        ],
      });
      if (devices.length > 0) {
        const dev = devices[0];
        await dev.open();
        this.hidDeviceName = dev.productName || 'USB Racing Wheel (HID)';
        dev.addEventListener('inputreport', (evt: unknown) => {
          const report = evt as { data?: DataView };
          if (report.data && report.data.byteLength >= 2) {
            const raw = report.data.getUint16(0, true);
            this.hidSteering = (raw / 65535) * 2 - 1;
          }
        });
        return { connected: true, name: this.hidDeviceName };
      }
      return { connected: false, name: 'No wheel selected' };
    } catch {
      return { connected: false, name: 'HID pairing cancelled' };
    }
  }

  public triggerHaptics(intensity: number, durationMs: number, settings: ControlSettings): void {
    if (settings.vibrationStrength <= 0.01 || intensity < 0.05) return;
    const now = performance.now();
    if (now - this.lastRumbleMs < 65) return;
    this.lastRumbleMs = now;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const actuator = (pad as Gamepad & {
        vibrationActuator?: { playEffect?: (type: string, params: Record<string, number>) => Promise<void> };
      }).vibrationActuator;
      if (actuator?.playEffect) {
        const mag = Math.min(1, intensity * settings.vibrationStrength);
        actuator
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs,
            weakMagnitude: mag * 0.65,
            strongMagnitude: mag,
          })
          .catch(() => {});
      }
    }
  }

  public poll(settings: ControlSettings, consumeEdges = true): LiveInputState {
    const b = settings.bindings;

    // Keyboard inputs (support both primary binding and Arrow key fallbacks)
    const keyThrottle = this.heldKeys.has(b.throttle) || this.heldKeys.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.heldKeys.has(b.brake) || this.heldKeys.has('ArrowDown') ? 1 : 0;
    const keyLeft = this.heldKeys.has(b.steerLeft) || this.heldKeys.has('ArrowLeft') ? 1 : 0;
    const keyRight = this.heldKeys.has(b.steerRight) || this.heldKeys.has('ArrowRight') ? 1 : 0;

    let steering = keyRight - keyLeft;
    let throttle = keyThrottle;
    let brake = keyBrake;
    let clutch = 0;

    let gearUpPressed = this.justPressedKeys.has(b.shiftUp);
    let gearDownPressed = this.justPressedKeys.has(b.shiftDown);
    let drsPressed = this.justPressedKeys.has(b.drs);
    let ersPressed = this.justPressedKeys.has(b.ers);
    let cameraPressed = this.justPressedKeys.has(b.camera);
    let pitRequestPressed = this.justPressedKeys.has(b.pitRequest);
    let pitLimiterPressed = this.justPressedKeys.has(b.pitLimiter);
    let lookBackHeld = this.heldKeys.has(b.lookBack);
    let pausePressed = this.justPressedKeys.has(b.pause) || this.justPressedKeys.has('KeyP');

    let gamepadConnected = false;
    let activeDeviceName = this.hidDeviceName ?? 'Keyboard (WASD / Arrows)';

    // Poll standard Gamepad API (Xbox, PlayStation, Logitech G29/G920/G923, Thrustmaster)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find((p): p is Gamepad => p !== null && p.connected);
    if (pad) {
      gamepadConnected = true;
      activeDeviceName = pad.id || 'USB Gamepad / Wheel';

      // Axis 0 = steering
      const rawAxisSteer = pad.axes[0] ?? 0;
      const calibratedSteer = applyDeadzoneAndCurve(
        rawAxisSteer,
        settings.steeringDeadzone,
        settings.steeringSaturation,
        settings.steeringSensitivity
      );
      if (Math.abs(calibratedSteer) > 0.001) {
        steering = calibratedSteer;
      }

      // Standard gamepad triggers: button 7 = R2/RT throttle, button 6 = L2/LT brake
      // Racing wheel pedals often map to axes[2] & axes[3] or buttons[7] & buttons[6]
      const rtVal = pad.buttons[7]?.value ?? 0;
      const ltVal = pad.buttons[6]?.value ?? 0;
      const wheelAccelAxis = pad.axes.length > 2 ? Math.max(0, (1 - (pad.axes[2] ?? 1)) * 0.5) : 0;
      const wheelBrakeAxis = pad.axes.length > 3 ? Math.max(0, (1 - (pad.axes[3] ?? 1)) * 0.5) : 0;

      const padThrottle = Math.max(rtVal, pad.id.toLowerCase().includes('wheel') ? wheelAccelAxis : 0);
      const padBrake = Math.max(ltVal, pad.id.toLowerCase().includes('wheel') ? wheelBrakeAxis : 0);
      const padClutch = pad.axes.length > 4 ? Math.max(0, (1 - (pad.axes[4] ?? 1)) * 0.5) : 0;

      if (padThrottle > 0.02) {
        throttle = Math.min(1, Math.pow(padThrottle, 1 / Math.max(0.25, settings.throttleSensitivity)));
      }
      if (padBrake > 0.02) {
        brake = Math.min(1, Math.pow(padBrake, 1 / Math.max(0.25, settings.brakeSensitivity)));
      }
      clutch = padClutch;

      const isJustPressed = (btnIdx: number): boolean => {
        const now = Boolean(pad.buttons[btnIdx]?.pressed);
        const prev = Boolean(this.prevGamepadButtons[btnIdx]);
        return now && !prev;
      };

      // Paddle shifters: RB (5) / LB (4) or A (0) / X (2)
      if (isJustPressed(5)) gearUpPressed = true;
      if (isJustPressed(4)) gearDownPressed = true;
      if (isJustPressed(3)) drsPressed = true; // Y / Triangle
      if (isJustPressed(1)) ersPressed = true; // B / Circle
      if (isJustPressed(2)) cameraPressed = true; // X / Square
      if (isJustPressed(0)) pitRequestPressed = true; // A / Cross
      if (isJustPressed(9)) pausePressed = true; // Start / Options
      if (pad.buttons[10]?.pressed) lookBackHeld = true;

      if (consumeEdges) {
        this.prevGamepadButtons = pad.buttons.map((btn) => btn.pressed);
      }
    }

    if (this.hidSteering !== null && Math.abs(this.hidSteering) > 0.01) {
      steering = applyDeadzoneAndCurve(
        this.hidSteering,
        settings.steeringDeadzone,
        settings.steeringSaturation,
        settings.steeringSensitivity
      );
    }

    if (consumeEdges) {
      this.justPressedKeys.clear();
    }

    return {
      steering: Math.max(-1, Math.min(1, steering)),
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      clutch,
      gearUpPressed,
      gearDownPressed,
      drsPressed,
      ersPressed,
      cameraPressed,
      pitRequestPressed,
      pitLimiterPressed,
      lookBackHeld,
      pausePressed,
      activeDeviceName,
      gamepadConnected,
      hidConnected: this.hidDeviceName !== null,
    };
  }
}

export function applyDeadzoneAndCurve(
  raw: number,
  deadzone: number,
  saturation: number,
  sensitivity: number
): number {
  const abs = Math.abs(raw);
  if (abs <= deadzone) return 0;
  const span = Math.max(0.1, saturation - deadzone);
  const norm = Math.min(1, (abs - deadzone) / span);
  const curved = Math.pow(norm, 1 / Math.max(0.35, sensitivity));
  return Math.sign(raw) * curved;
}
