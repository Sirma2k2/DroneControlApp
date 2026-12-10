/**
 * DroneLink: talks MAVLink to the ArduCopter flight controller over any byte transport
 * (Bluetooth in the app, TCP in tests). Handles the GCS heartbeat, telemetry streams,
 * acknowledged commands with retries, pre-flight checks, arming, radio-takeover detection,
 * guided "go to" and missions.
 *
 * Behaviour proven on the real drone (ArduCopter 4.7.1, Oct 2026) via the Python ground station:
 *   - arming is retried for ~30 s ("Need Position Estimate" clears by itself), mode restored on failure
 *   - home moves to the arming spot, so HOME_POSITION is fetched again after arming
 *   - before the first GPS fix the FC reports 0,0: treated as "no position"
 *   - if the flight mode changes to one the app did not command (pilot's mode switch or a failsafe),
 *     the app stops sending flight commands for the rest of the flight
 *
 * Usage (React Native):
 *   const link = new DroneLink(await connectBluetooth(MAC));
 *   link.on('telemetry', (t) => setState({ ...t }));
 *   link.on('override', ({ mode }) => alert(`Radio has control (${mode})`));
 *   link.start();
 *   await link.setServo(6, 1900);
 */
import { encode, MavMessage, MavParser, Fields } from '../mavlink/codec';
import {
  MAV_AUTOPILOT, MAV_CMD, MAV_FRAME, MAV_MISSION_RESULT, MAV_MODE_FLAG, MAV_RESULT, MAV_TYPE,
  MAV_SYS_STATUS_SENSOR, COPTER_MODE,
} from '../mavlink/definitions';

/** Anything that moves bytes. connectBluetooth() returns one; tests use a TCP socket. */
export interface Transport {
  write(bytes: Uint8Array): Promise<unknown> | void;
  /** Register the receive callback; returns an unsubscribe function. */
  onData(cb: (bytes: Uint8Array) => void): () => void;
  close?(): Promise<unknown> | void;
}

export type ModeName = keyof typeof COPTER_MODE;

export interface Telemetry {
  connected: boolean;              // heartbeat seen within the last 3 s
  lastHeartbeat: number;           // ms timestamp
  armed: boolean;
  mode: ModeName | string;
  battery: { voltage: number; current: number | null; remaining: number | null };
  gps: { fixType: number; satellites: number; hdop: number | null };
  position: {                      // GLOBAL_POSITION_INT, the fused (EKF) position; null until GPS fix
    lat: number; lon: number;      // degrees
    altRel: number;                // metres above home
    altMsl: number;                // metres above sea level
    heading: number | null;        // degrees 0..360
    groundspeed: number;           // m/s
  } | null;
  home: { lat: number; lon: number; altMsl: number } | null;
  servos: number[];                // SERVO_OUTPUT_RAW servo1..servo16, PWM microseconds
  rc: number[];                    // RC_CHANNELS chan1..chan18 PWM (what the pilot's radio sends)
  rcHealthy: boolean | null;       // RC receiver present and healthy (SYS_STATUS)
  prearmOk: boolean | null;        // FC's own pre-arm checks pass *for the current mode* (SYS_STATUS)
  overridden: boolean;             // pilot/failsafe changed mode during this flight: app is hands-off
  mission: { current: number; total: number; lastReached: number | null };
  linkQuality: { frames: number; crcErrors: number };
}

export interface MissionItem {
  command: number;                 // MAV_CMD.*
  frame?: number;                  // default MAV_FRAME.GLOBAL_RELATIVE_ALT_INT
  params?: [number, number, number, number];
  lat?: number; lon?: number;      // degrees (sent as degE7)
  alt?: number;                    // metres (relative to home with the default frame)
}

type Listener = (payload: any) => void;
type EventName = 'telemetry' | 'connection' | 'statustext' | 'message' | 'missionReached' | 'override';

export interface DroneLinkOptions {
  sysid?: number;                  // our id; must equal MAV_GCS_SYSID on the FC (default 255)
  compid?: number;                 // 190 = MAV_COMP_ID_MISSIONPLANNER
  streams?: Record<string, number>; // message name -> Hz
}

const MSG_ID: Record<string, number> = {
  SYS_STATUS: 1, GPS_RAW_INT: 24, GLOBAL_POSITION_INT: 33, SERVO_OUTPUT_RAW: 36,
  MISSION_CURRENT: 42, RC_CHANNELS: 65, VFR_HUD: 74, HOME_POSITION: 242,
};

// Default telemetry budget: ~350 bytes/s, well inside a 9600-baud link (~960 bytes/s).
const DEFAULT_STREAMS = {
  GLOBAL_POSITION_INT: 2, SYS_STATUS: 1, GPS_RAW_INT: 1, VFR_HUD: 1, MISSION_CURRENT: 1, SERVO_OUTPUT_RAW: 0.5,
  RC_CHANNELS: 1,
};

const MODE_BY_NUMBER: Record<number, string> =
  Object.fromEntries(Object.entries(COPTER_MODE).map(([k, v]) => [v, k]));

/** Modes a pilot can safely be handed control in (used by preflight() to check the mode switch). */
export const SAFE_TAKEOVER_MODES = ['STABILIZE', 'ALT_HOLD', 'LOITER', 'POSHOLD', 'RTL', 'LAND', 'BRAKE', 'SMART_RTL'];

export class CommandError extends Error {
  constructor(public command: number, public result: number | 'TIMEOUT') {
    super(`Command ${command} failed: ${result === 'TIMEOUT' ? 'no COMMAND_ACK' :
      Object.keys(MAV_RESULT).find((k) => (MAV_RESULT as any)[k] === result) ?? result}`);
  }
}

/** Thrown by flight commands after the pilot (or a failsafe) has taken over. */
export class OverrideError extends Error {
  constructor(mode: string) { super(`Radio/failsafe has control (mode ${mode}); the app sends no flight commands`); }
}

export class ArmError extends Error {
  constructor(public reasons: string[]) { super(`Arming refused: ${reasons.join('; ') || 'no reason given'}`); }
}

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371000, toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad, dLon = (lon2 - lon1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

export interface PreflightResult {
  ok: boolean;                     // true = nothing blocks take-off
  problems: string[];              // blocking: do not take off
  warnings: string[];              // show to the user, not blocking
  info: {
    switchModes: string[];         // FLTMODE1..6 names
    switchPosition: number | null; // 1..6, where the mode switch is now
    takeoverModes: string[];       // safe modes the pilot can flip to
    rtlAltM: number | null;
    distanceM: number | null;      // drone -> target
  };
}

export class DroneLink {
  readonly telemetry: Telemetry = {
    connected: false, lastHeartbeat: 0, armed: false, mode: 'UNKNOWN',
    battery: { voltage: 0, current: null, remaining: null },
    gps: { fixType: 0, satellites: 0, hdop: null }, position: null, home: null, servos: [], rc: [],
    rcHealthy: null, prearmOk: null, overridden: false,
    mission: { current: 0, total: 0, lastReached: null }, linkQuality: { frames: 0, crcErrors: 0 },
  };
  target = { sysid: 1, compid: 1 };

  private parser = new MavParser();
  private seq = 0;
  private listeners = new Map<EventName, Set<Listener>>();
  private timers: ReturnType<typeof setInterval>[] = [];
  private unsubscribe: (() => void) | null = null;
  private streamsRequested = false;
  private commandChain: Promise<unknown> = Promise.resolve();
  private waiters: { match: (m: MavMessage) => boolean; resolve: (m: MavMessage) => void }[] = [];
  private opts: Required<DroneLinkOptions>;
  private commandedModes = new Set<string>();     // modes this app asked for during the current flight
  private texts: { t: number; text: string }[] = [];
  private lastHomeRequest = 0;

  constructor(private transport: Transport, opts: DroneLinkOptions = {}) {
    this.opts = { sysid: 255, compid: 190, streams: DEFAULT_STREAMS, ...opts };
  }

  // ------------------------------------------------------------------ lifecycle
  start(): void {
    this.unsubscribe = this.transport.onData((bytes) => this.receive(bytes));
    this.sendHeartbeat();
    this.timers.push(setInterval(() => this.sendHeartbeat(), 1000));
    this.timers.push(setInterval(() => this.checkLink(), 500));
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.unsubscribe?.();
    await this.transport.close?.();
  }

  on(event: EventName, cb: Listener): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(cb);
    return () => this.listeners.get(event)!.delete(cb);
  }

  private emit(event: EventName, payload: unknown) {
    this.listeners.get(event)?.forEach((cb) => cb(payload));
  }

  // ------------------------------------------------------------------ send / receive
  send(name: string, fields: Fields): void {
    const frame = encode(name, fields, this.seq, this.opts.sysid, this.opts.compid);
    this.seq = (this.seq + 1) & 0xff;
    void this.transport.write(frame);
  }

  private sendHeartbeat() {
    this.send('HEARTBEAT', {
      type: MAV_TYPE.GCS, autopilot: MAV_AUTOPILOT.INVALID, base_mode: 0, custom_mode: 0,
      system_status: 0, mavlink_version: 3,
    });
  }

  /** Fire-and-forget MAV_CMD_REQUEST_MESSAGE (no ack wait, so it never blocks the command queue). */
  requestMessage(msgId: number): void {
    this.send('COMMAND_LONG', {
      target_system: this.target.sysid, target_component: this.target.compid,
      command: MAV_CMD.REQUEST_MESSAGE, param1: msgId,
    });
  }

  private checkLink() {
    // HOME_POSITION is sent once on request, only exists after the first GPS fix, and MOVES when the
    // drone arms. Keep asking every 3 s while we don't have it (home is cleared on arming).
    if (this.telemetry.connected && !this.telemetry.home && Date.now() - this.lastHomeRequest > 3000) {
      this.lastHomeRequest = Date.now();
      this.requestMessage(MSG_ID.HOME_POSITION);
    }
    const alive = Date.now() - this.telemetry.lastHeartbeat < 3000;
    if (alive !== this.telemetry.connected) {
      this.telemetry.connected = alive;
      if (!alive) this.streamsRequested = false;   // re-request after a reconnect / FC reboot
      this.emit('connection', alive);
      this.emit('telemetry', this.telemetry);
    }
  }

  private receive(bytes: Uint8Array) {
    for (const msg of this.parser.push(bytes)) {
      this.handle(msg);
      this.emit('message', msg);
      this.waiters = this.waiters.filter((w) => (w.match(msg) ? (w.resolve(msg), false) : true));
    }
    this.telemetry.linkQuality = { frames: this.parser.stats.frames, crcErrors: this.parser.stats.crcErrors };
  }

  private handle(msg: MavMessage) {
    const f = msg.fields as Record<string, any>;
    const t = this.telemetry;
    switch (msg.name) {
      case 'HEARTBEAT': {
        if (f.autopilot !== MAV_AUTOPILOT.ARDUPILOTMEGA) return; // ignore other GCSs, gimbals, ...
        this.target = { sysid: msg.sysid, compid: msg.compid };
        t.lastHeartbeat = Date.now();
        const wasArmed = t.armed;
        t.armed = (f.base_mode & MAV_MODE_FLAG.SAFETY_ARMED) !== 0;
        t.mode = MODE_BY_NUMBER[f.custom_mode] ?? `MODE_${f.custom_mode}`;
        if (!wasArmed && t.armed) t.home = null;          // ArduCopter moves home to the arming spot
        if (wasArmed && !t.armed) {                       // landed: next flight starts fresh
          t.overridden = false;
          this.commandedModes.clear();
        }
        // Radio takeover / failsafe: armed, the app has been flying, and the mode is not one it asked for.
        if (t.armed && !t.overridden && this.commandedModes.size > 0 && !this.commandedModes.has(t.mode)) {
          t.overridden = true;
          this.emit('override', { mode: t.mode });
        }
        if (!t.connected) this.checkLink();
        if (!this.streamsRequested) { this.streamsRequested = true; void this.requestStreams(); }
        break;
      }
      case 'SYS_STATUS': {
        t.battery = {
          voltage: f.voltage_battery / 1000,                                   // mV -> V
          current: f.current_battery >= 0 ? f.current_battery / 100 : null,    // cA -> A, -1 = unknown
          remaining: f.battery_remaining >= 0 ? f.battery_remaining : null,    // %, -1 = unknown
        };
        const rc = MAV_SYS_STATUS_SENSOR.RC_RECEIVER, pre = MAV_SYS_STATUS_SENSOR.PREARM_CHECK;
        if (f.onboard_control_sensors_present & rc) t.rcHealthy = (f.onboard_control_sensors_health & rc) !== 0;
        if (f.onboard_control_sensors_present & pre) t.prearmOk = (f.onboard_control_sensors_health & pre) !== 0;
        break;
      }
      case 'GPS_RAW_INT':
        t.gps = { fixType: f.fix_type, satellites: f.satellites_visible, hdop: f.eph !== 65535 ? f.eph / 100 : null };
        break;
      case 'GLOBAL_POSITION_INT':
        // Before the first GPS fix ArduPilot reports lat=lon=0. That is "no position", not the Gulf of Guinea.
        t.position = f.lat === 0 && f.lon === 0 ? null : {
          lat: f.lat / 1e7, lon: f.lon / 1e7, altRel: f.relative_alt / 1000, altMsl: f.alt / 1000,
          heading: f.hdg !== 65535 ? f.hdg / 100 : null,
          groundspeed: Math.hypot(f.vx, f.vy) / 100,                           // cm/s -> m/s
        };
        break;
      case 'HOME_POSITION':
        if (f.latitude !== 0 || f.longitude !== 0) {
          t.home = { lat: f.latitude / 1e7, lon: f.longitude / 1e7, altMsl: f.altitude / 1000 };
        }
        break;
      case 'SERVO_OUTPUT_RAW':
        if (f.port === 0) t.servos = Array.from({ length: 16 }, (_, i) => f[`servo${i + 1}_raw`]);
        break;
      case 'RC_CHANNELS':
        t.rc = Array.from({ length: 18 }, (_, i) => f[`chan${i + 1}_raw`]);
        break;
      case 'MISSION_CURRENT':
        t.mission = { ...t.mission, current: f.seq, total: f.total };
        break;
      case 'MISSION_ITEM_REACHED':
        t.mission = { ...t.mission, lastReached: f.seq };
        this.emit('missionReached', f.seq);
        break;
      case 'STATUSTEXT':
        this.texts.push({ t: Date.now(), text: f.text });
        if (this.texts.length > 200) this.texts.splice(0, 100);
        this.emit('statustext', { severity: f.severity, text: f.text });
        return;
      default:
        return;
    }
    this.emit('telemetry', t);
  }

  /** Resolve with the next message matching `match`, or null after `ms`. */
  waitFor(match: (m: MavMessage) => boolean, ms: number): Promise<MavMessage | null> {
    return new Promise((resolve) => {
      const w = { match, resolve: (m: MavMessage) => { clearTimeout(timer); resolve(m); } };
      const timer = setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); resolve(null); }, ms);
      this.waiters.push(w);
    });
  }

  /** FC messages (STATUSTEXT) received since `sinceMs`, e.g. the "Arm: ..." reasons for a refusal. */
  messagesSince(sinceMs: number, contains?: string): string[] {
    return this.texts.filter((x) => x.t >= sinceMs && (!contains || x.text.includes(contains))).map((x) => x.text);
  }

  // ------------------------------------------------------------------ commands
  /** Flight commands go through here: refused once the pilot has taken over. */
  private guard() {
    if (this.telemetry.overridden) throw new OverrideError(this.telemetry.mode);
  }

  /**
   * COMMAND_LONG with retries until COMMAND_ACK. Commands are serialised (one in flight at a
   * time) so acks can't be confused. Rejects with CommandError unless the result is ACCEPTED.
   */
  command(cmd: number, p: number[] = [], opts: { retries?: number; timeoutMs?: number } = {}): Promise<void> {
    const run = async () => {
      const params = [...p, 0, 0, 0, 0, 0, 0, 0].slice(0, 7);
      for (let attempt = 0; attempt <= (opts.retries ?? 3); attempt++) {
        const ack = this.waitFor((m) => m.name === 'COMMAND_ACK' && m.fields.command === cmd, opts.timeoutMs ?? 1500);
        this.send('COMMAND_LONG', {
          target_system: this.target.sysid, target_component: this.target.compid, command: cmd,
          confirmation: attempt,
          param1: params[0], param2: params[1], param3: params[2], param4: params[3],
          param5: params[4], param6: params[5], param7: params[6],
        });
        const m = await ack;
        if (!m) continue;
        const result = m.fields.result as number;
        if (result === MAV_RESULT.IN_PROGRESS) continue;
        if (result !== MAV_RESULT.ACCEPTED) throw new CommandError(cmd, result);
        return;
      }
      throw new CommandError(cmd, 'TIMEOUT');
    };
    const p2 = this.commandChain.then(run, run);
    this.commandChain = p2.catch(() => undefined);
    return p2;
  }

  /** COMMAND_INT: like command() but carries lat/lon as exact integers (degE7). */
  commandInt(cmd: number, frame: number, p: [number, number, number, number], lat: number, lon: number, alt: number,
             opts: { retries?: number; timeoutMs?: number } = {}): Promise<void> {
    const run = async () => {
      for (let attempt = 0; attempt <= (opts.retries ?? 3); attempt++) {
        const ack = this.waitFor((m) => m.name === 'COMMAND_ACK' && m.fields.command === cmd, opts.timeoutMs ?? 1500);
        this.send('COMMAND_INT', {
          target_system: this.target.sysid, target_component: this.target.compid, command: cmd, frame,
          param1: p[0], param2: p[1], param3: p[2], param4: p[3],
          x: Math.round(lat * 1e7), y: Math.round(lon * 1e7), z: alt, current: 0, autocontinue: 0,
        });
        const m = await ack;
        if (!m) continue;
        const result = m.fields.result as number;
        if (result === MAV_RESULT.IN_PROGRESS) continue;
        if (result !== MAV_RESULT.ACCEPTED) throw new CommandError(cmd, result);
        return;
      }
      throw new CommandError(cmd, 'TIMEOUT');
    };
    const p2 = this.commandChain.then(run, run);
    this.commandChain = p2.catch(() => undefined);
    return p2;
  }

  /** Ask for each telemetry message at a fixed rate (resets on FC reboot; we redo it on reconnect). */
  async requestStreams(streams = this.opts.streams): Promise<void> {
    for (const [name, hz] of Object.entries(streams)) {
      const interval = hz > 0 ? Math.round(1e6 / hz) : -1;           // -1 = stop sending
      await this.command(MAV_CMD.SET_MESSAGE_INTERVAL, [MSG_ID[name], interval]).catch(() => undefined);
    }
    this.requestMessage(MSG_ID.HOME_POSITION);
  }

  /** Read one parameter (null if the FC doesn't have it, e.g. renamed in a newer firmware). */
  async readParam(name: string, tries = 3): Promise<number | null> {
    for (let i = 0; i < tries; i++) {
      const reply = this.waitFor((m) => m.name === 'PARAM_VALUE' && m.fields.param_id === name, 1500);
      this.send('PARAM_REQUEST_READ', {
        target_system: this.target.sysid, target_component: this.target.compid, param_id: name, param_index: -1,
      });
      const m = await reply;
      if (m) return m.fields.param_value as number;
    }
    return null;
  }

  // ------------------------------------------------------------------ pre-flight
  /**
   * The checks the Python ground station runs before every take-off (all passed on the real drone).
   * Read-only: never changes parameters. `target` is the drop point; `maxDistM` the refusal radius.
   */
  async preflight(target: { lat: number; lon: number } | null, o: { maxDistM?: number; minBatteryPct?: number; servo?: number } = {}): Promise<PreflightResult> {
    const maxDist = o.maxDistM ?? 150, minBatt = o.minBatteryPct ?? 50, servo = o.servo ?? 6;
    const problems: string[] = [], warnings: string[] = [];
    const t = this.telemetry;
    const p: Record<string, number | null> = {};
    for (const n of ['FLTMODE_CH', 'FLTMODE1', 'FLTMODE2', 'FLTMODE3', 'FLTMODE4', 'FLTMODE5', 'FLTMODE6',
                     'FS_THR_ENABLE', 'FS_GCS_ENABLE', 'FS_OPTIONS', `SERVO${servo}_FUNCTION`]) {
      p[n] = await this.readParam(n);
    }
    // ArduCopter 4.7 renamed RTL_ALT (cm) to RTL_ALT_M (m): informational only, never blocking.
    let rtlAltM = await this.readParam('RTL_ALT_M', 2);
    if (rtlAltM === null) { const cm = await this.readParam('RTL_ALT', 2); rtlAltM = cm === null ? null : cm / 100; }
    const missing = Object.entries(p).filter(([, v]) => v === null).map(([k]) => k);
    if (missing.length) problems.push(`Could not read parameters ${missing.join(', ')} (weak link?)`);

    // Radio authority: a mode switch with at least one safe mode, and a healthy receiver.
    const switchModes = [1, 2, 3, 4, 5, 6].map((i) => MODE_BY_NUMBER[p[`FLTMODE${i}`] ?? -1] ?? '?');
    const takeoverModes = [...new Set(switchModes.filter((m) => SAFE_TAKEOVER_MODES.includes(m)))];
    let switchPosition: number | null = null;
    const ch = p.FLTMODE_CH ?? 0;
    if (!ch) problems.push('FLTMODE_CH = 0: no flight-mode switch, so the pilot could not take over.');
    if (!takeoverModes.length) problems.push('No mode-switch position is a safe manual mode (LOITER, ALT_HOLD, STABILIZE, RTL, LAND...).');
    if (switchModes.includes('AUTO')) {
      warnings.push(`AUTO is on the mode switch (positions ${switchModes.map((m, i) => m === 'AUTO' ? i + 1 : 0).filter(Boolean).join(', ')}): ` +
        'passing through it during a manual flight starts the loaded mission. Replace it with LOITER/RTL.');
    }
    if (!t.rcHealthy) problems.push('RC receiver not healthy: the radio must be on and bound so the pilot can take over.');
    if (ch && t.rc[ch - 1]) {
      const pwm = t.rc[ch - 1];
      switchPosition = pwm <= 1230 ? 1 : pwm <= 1360 ? 2 : pwm <= 1490 ? 3 : pwm <= 1620 ? 4 : pwm <= 1749 ? 5 : 6;
    }
    // Failsafes (reported, never changed).
    if (p.FS_THR_ENABLE === 0) problems.push('FS_THR_ENABLE = 0: radio failsafe is off.');
    if (p.FS_GCS_ENABLE === 0) warnings.push('FS_GCS_ENABLE = 0: if the app link drops, the drone carries on with the mission.');
    else if (p.FS_GCS_ENABLE && p.FS_OPTIONS !== null && !((p.FS_OPTIONS as number) & 2)) {
      warnings.push('FS_GCS_ENABLE on without FS_OPTIONS bit 1 (add 2): a 5 s Bluetooth dropout aborts the mission to RTL.');
    }
    if (p[`SERVO${servo}_FUNCTION`] !== null && p[`SERVO${servo}_FUNCTION`] !== 0) {
      problems.push(`SERVO${servo}_FUNCTION must be 0 for the release servo.`);
    }
    // Position, home, distance.
    if (t.gps.fixType < 3) problems.push(`No 3D GPS fix (fix type ${t.gps.fixType}, ${t.gps.satellites} satellites).`);
    else if (t.gps.satellites < 6) problems.push(`Only ${t.gps.satellites} GPS satellites (need 6+).`);
    if (!t.position) problems.push('No position estimate yet.');
    let dist: number | null = null;
    if (t.position && target) {
      dist = distanceM(t.position.lat, t.position.lon, target.lat, target.lon);
      if (dist > maxDist) problems.push(`Drop point is ${dist.toFixed(0)} m away; the limit is ${maxDist} m.`);
    }
    // Battery and the FC's own pre-arm state (for the CURRENT mode; GUIDED may still need position).
    if (!t.battery.voltage) problems.push('No battery voltage reported.');
    if (t.battery.remaining !== null && t.battery.remaining < minBatt) {
      problems.push(`Battery at ${t.battery.remaining}%, below the ${minBatt}% minimum.`);
    }
    if (t.prearmOk === false) {
      const why = [...new Set(this.messagesSince(Date.now() - 60000, 'PreArm'))];
      problems.push('Flight controller pre-arm checks failing' + (why.length ? `: ${why.join('; ')}` : '.'));
    }
    return { ok: problems.length === 0, problems, warnings, info: { switchModes, switchPosition, takeoverModes, rtlAltM, distanceM: dist } };
  }

  // ------------------------------------------------------------------ high-level actions
  /** Set a servo output PWM (µs). The output's SERVOn_FUNCTION must be 0 (Disabled). Allowed even after a takeover. */
  setServo(channel: number, pwm: number) { return this.command(MAV_CMD.DO_SET_SERVO, [channel, pwm]); }

  setMode(mode: ModeName) {
    this.guard();
    this.commandedModes.add(mode);
    return this.command(MAV_CMD.DO_SET_MODE, [MAV_MODE_FLAG.CUSTOM_MODE_ENABLED, COPTER_MODE[mode]]);
  }

  /** Single arm attempt. force=true skips pre-arm checks (2989): never in the field. */
  arm(force = false) { this.guard(); return this.command(MAV_CMD.COMPONENT_ARM_DISARM, [1, force ? 2989 : 0]); }
  disarm(force = false) { this.guard(); return this.command(MAV_CMD.COMPONENT_ARM_DISARM, [0, force ? 21196 : 0]); }

  /**
   * What worked on the real drone: switch to GUIDED, then retry arming for up to `timeoutMs`
   * (typically "Need Position Estimate" for 10-30 s after GPS lock), reporting each refusal's reason.
   * If it never arms, the original mode is restored and ArmError carries the FC's reasons.
   */
  async armForFlight(o: { timeoutMs?: number; onRetry?: (reasons: string[]) => void } = {}): Promise<void> {
    const original = this.telemetry.mode;
    await this.setMode('GUIDED');
    await new Promise((r) => setTimeout(r, 1000));
    const start = Date.now();
    let reasons: string[] = [];
    while (Date.now() - start < (o.timeoutMs ?? 30000)) {
      const t0 = Date.now();
      try {
        await this.command(MAV_CMD.COMPONENT_ARM_DISARM, [1, 0], { retries: 1, timeoutMs: 4000 });
        return;                                         // armed (home will refresh automatically)
      } catch (e) {
        if (e instanceof OverrideError) throw e;
        await new Promise((r) => setTimeout(r, 500));
        reasons = [...new Set(this.messagesSince(t0 - 500, 'Arm'))];
        o.onRetry?.(reasons);
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
    if (original in COPTER_MODE && original !== 'GUIDED') await this.setMode(original as ModeName).catch(() => undefined);
    this.commandedModes.clear();
    throw new ArmError(reasons);
  }

  /** Must be in GUIDED and armed. Climbs to `altRel` metres above home. */
  takeoff(altRel: number) { this.guard(); this.commandedModes.add('GUIDED'); return this.command(MAV_CMD.NAV_TAKEOFF, [0, 0, 0, 0, 0, 0, altRel]); }

  /**
   * Fly to a coordinate and hold there (GUIDED). Uses MAV_CMD_DO_REPOSITION, which is acked and
   * (with flag bit 0 set) switches the vehicle into GUIDED itself. altRel = metres above home.
   */
  goTo(lat: number, lon: number, altRel: number, groundspeed = -1) {
    this.guard();
    this.commandedModes.add('GUIDED');
    return this.commandInt(MAV_CMD.DO_REPOSITION, MAV_FRAME.GLOBAL_RELATIVE_ALT_INT,
      [groundspeed, 1 /* MAV_DO_REPOSITION_FLAGS_CHANGE_MODE */, 0, NaN /* keep yaw */], lat, lon, altRel);
  }

  setSpeed(metresPerSecond: number) {
    this.guard();
    return this.command(MAV_CMD.DO_CHANGE_SPEED, [1 /* groundspeed */, metresPerSecond, -1]);
  }

  /** Move the return/RTL point, e.g. to the phone's location on the shore. altMsl in metres. */
  async setHome(lat: number, lon: number, altMsl: number) {
    this.guard();
    await this.commandInt(MAV_CMD.DO_SET_HOME, MAV_FRAME.GLOBAL_INT, [0, 0, 0, 0], lat, lon, altMsl);
    this.telemetry.home = null;            // forces a fresh HOME_POSITION request (see checkLink)
  }

  returnToLaunch() { return this.setMode('RTL'); }
  land() { return this.setMode('LAND'); }

  /** Switches to AUTO and starts the uploaded mission (vehicle must be armed). */
  startMission() { this.guard(); this.commandedModes.add('AUTO'); return this.command(MAV_CMD.MISSION_START, [0, 0]); }

  // ------------------------------------------------------------------ missions
  /**
   * Upload a mission using the MAVLink mission protocol:
   *   app: MISSION_COUNT(n) -> FC: MISSION_REQUEST_INT(0) -> app: MISSION_ITEM_INT(0) -> ... -> FC: MISSION_ACK
   * ArduPilot treats item 0 as HOME and overwrites it, so `items` should NOT include home;
   * this method inserts a placeholder at seq 0 for you.
   */
  async uploadMission(items: MissionItem[], onProgress?: (sent: number, total: number) => void): Promise<void> {
    this.guard();
    // ArduPilot varaa seq 0:n kotipisteelle, joten ensimmäinen suoritettava komento on seq 1.
    const all: MissionItem[] = [{ command: MAV_CMD.NAV_WAYPOINT, frame: MAV_FRAME.GLOBAL_INT, lat: 0, lon: 0, alt: 0 }, ...items];
    const total = all.length;
    const isRequest = (m: MavMessage) =>
      (m.name === 'MISSION_REQUEST_INT' || m.name === 'MISSION_REQUEST' || m.name === 'MISSION_ACK') &&
      m.sysid === this.target.sysid;

    let next: MavMessage | null = null;
    for (let attempt = 0; attempt < 5 && !next; attempt++) {
      const wait = this.waitFor(isRequest, 1500);
      this.send('MISSION_COUNT', { target_system: this.target.sysid, target_component: this.target.compid, count: total, mission_type: 0 });
      next = await wait;
    }
    if (!next) throw new Error('Mission upload: flight controller never requested items');

    let lastProgress = -1;
    let idle = 0;
    while (true) {
      if (next && next.name === 'MISSION_ACK') {
        const type = next.fields.type as number;
        if (type === MAV_MISSION_RESULT.ACCEPTED) { onProgress?.(total, total); return; }
        throw new Error(`Mission rejected: ${Object.keys(MAV_MISSION_RESULT).find((k) => (MAV_MISSION_RESULT as any)[k] === type)}`);
      }
      if (next) {
        idle = 0;
        const seq = next.fields.seq as number;
        if (seq >= total) throw new Error(`Mission upload: FC asked for item ${seq} of ${total}`);
        if (seq > lastProgress) { lastProgress = seq; onProgress?.(seq, total); }
        const wait = this.waitFor(isRequest, 1500);
        this.sendMissionItem(seq, all[seq]);
        next = await wait;
      } else {
        // FC went quiet: our item was probably lost. It re-requests by itself, so just wait a bit.
        if (++idle > 4) throw new Error('Mission upload timed out');
        next = await this.waitFor(isRequest, 1500);
      }
    }
  }

  private sendMissionItem(seq: number, it: MissionItem) {
    const p = it.params ?? [0, 0, 0, 0];
    this.send('MISSION_ITEM_INT', {
      target_system: this.target.sysid, target_component: this.target.compid, seq,
      frame: it.frame ?? MAV_FRAME.GLOBAL_RELATIVE_ALT_INT, command: it.command,
      current: 0, autocontinue: 1, param1: p[0], param2: p[1], param3: p[2], param4: p[3],
      x: Math.round((it.lat ?? 0) * 1e7), y: Math.round((it.lon ?? 0) * 1e7), z: it.alt ?? 0, mission_type: 0,
    });
  }

  async clearMission(): Promise<void> {
    this.guard();
    for (let attempt = 0; attempt < 3; attempt++) {
      const ack = this.waitFor((m) => m.name === 'MISSION_ACK', 1500);
      this.send('MISSION_CLEAR_ALL', { target_system: this.target.sysid, target_component: this.target.compid, mission_type: 0 });
      if (await ack) return;
    }
    throw new Error('Mission clear: no MISSION_ACK');
  }
}

// ------------------------------------------------------------------ mission builder
export interface BaitRun {
  takeoffAlt: number;                                  // metres above home (the arming spot)
  speed?: number;                                      // m/s cruise (DO_CHANGE_SPEED); omit = WP_SPD
  drop: { lat: number; lon: number; alt?: number };    // alt defaults to takeoffAlt
  servo?: { channel: number; openPwm: number; closedPwm: number };  // default 6, 1900, 1100
  holdSeconds?: number;                                // hover over the drop point after releasing (default 3)
  returnHome?: boolean;                                // default true
}

/**
 * The exact mission layout flown on the real drone (laptop ground station, 9 Oct 2026):
 *   1 NAV_TAKEOFF -> 2 DO_CHANGE_SPEED -> 3 NAV_WAYPOINT (drop point) -> 4 DO_SET_SERVO open
 *   -> 5 NAV_LOITER_TIME (hover) -> 6 DO_SET_SERVO close -> 7 NAV_RETURN_TO_LAUNCH (lands, disarms)
 * DO_ items run when the preceding NAV item completes, so the release fires on arrival.
 */
export function buildBaitMission(run: BaitRun): MissionItem[] {
  const alt = run.drop.alt ?? run.takeoffAlt;
  const s = run.servo ?? { channel: 6, openPwm: 1300, closedPwm: 800 };
  // Nämä ovat suoritettavat tehtävävaiheet; uploadMission() lisää alkuun kotipisteen paikkamerkin (seq 0).
  // Nouse määritettyyn lentokorkeuteen.
  const items: MissionItem[] = [{ command: MAV_CMD.NAV_TAKEOFF, alt: run.takeoffAlt }];
  // Aseta matkanopeus, jos se on määritetty.
  if (run.speed) items.push({ command: MAV_CMD.DO_CHANGE_SPEED, frame: MAV_FRAME.MISSION, params: [1, run.speed, -1, 0] });
  // Lennä valittuun pudotuspisteeseen.
  items.push({ command: MAV_CMD.NAV_WAYPOINT, params: [1, 0, 0, 0], lat: run.drop.lat, lon: run.drop.lon, alt });
  // Avaa pudotusservo, kun pudotuspiste saavutetaan.
  items.push({ command: MAV_CMD.DO_SET_SERVO, frame: MAV_FRAME.MISSION, params: [s.channel, s.openPwm, 0, 0] });
  // Leiju pudotuspisteen yllä oletuksena kolme sekuntia.
  items.push({ command: MAV_CMD.NAV_LOITER_TIME, params: [run.holdSeconds ?? 3, 0, 0, 0], lat: run.drop.lat, lon: run.drop.lon, alt });
  // Sulje pudotusservo leijunnan jälkeen.
  items.push({ command: MAV_CMD.DO_SET_SERVO, frame: MAV_FRAME.MISSION, params: [s.channel, s.closedPwm, 0, 0] });
  // Palaa lähtöpaikkaan, ellei paluuta ole poistettu käytöstä asetuksissa.
  if (run.returnHome !== false) items.push({ command: MAV_CMD.NAV_RETURN_TO_LAUNCH, frame: MAV_FRAME.MISSION });
  return items;
}

/** @deprecated kept for older code: multi-waypoint variant without the hover/close steps. */
export interface FishingRun {
  takeoffAlt: number;
  waypoints: { lat: number; lon: number; alt: number; holdSeconds?: number; releaseServo?: { channel: number; pwm: number } }[];
  returnHome?: boolean;
}
export function buildFishingMission(run: FishingRun): MissionItem[] {
  const items: MissionItem[] = [{ command: MAV_CMD.NAV_TAKEOFF, alt: run.takeoffAlt }];
  for (const wp of run.waypoints) {
    items.push({ command: MAV_CMD.NAV_WAYPOINT, params: [wp.holdSeconds ?? 0, 0, 0, 0], lat: wp.lat, lon: wp.lon, alt: wp.alt });
    if (wp.releaseServo) {
      items.push({ command: MAV_CMD.DO_SET_SERVO, frame: MAV_FRAME.MISSION, params: [wp.releaseServo.channel, wp.releaseServo.pwm, 0, 0] });
    }
  }
  if (run.returnHome !== false) items.push({ command: MAV_CMD.NAV_RETURN_TO_LAUNCH, frame: MAV_FRAME.MISSION });
  return items;
}

/**
 * The whole bait-drop flow exactly as the field-proven Python ground station runs it:
 * pre-flight checks -> mission upload -> user confirmation -> GUIDED + arm (with retries) -> start.
 * Afterwards just watch telemetry / 'missionReached' / 'override'. Throws on any blocking problem.
 */
export async function runBaitDrop(link: DroneLink, run: BaitRun, o: {
  confirm: (summary: { distanceM: number; warnings: string[] }) => Promise<boolean>;
  log?: (msg: string) => void; maxDistM?: number; minBatteryPct?: number;
}): Promise<void> {
  const log = o.log ?? (() => undefined);
  const pf = await link.preflight(run.drop, { maxDistM: o.maxDistM, minBatteryPct: o.minBatteryPct, servo: run.servo?.channel ?? 6 });
  pf.warnings.forEach((w) => log(`WARNING: ${w}`));
  if (!pf.ok) throw new Error(`Not taking off: ${pf.problems.join(' | ')}`);
  log(`Checks passed. Drop point ${pf.info.distanceM?.toFixed(0)} m away; take over with: ${pf.info.takeoverModes.join(', ')}`);
  await link.uploadMission(buildBaitMission(run));
  log('Mission uploaded.');
  if (!(await o.confirm({ distanceM: pf.info.distanceM ?? 0, warnings: pf.warnings }))) throw new Error('Cancelled by user.');
  await link.armForFlight({ onRetry: (r) => log(`Arming blocked: ${r.join('; ') || 'no reason given'}. Retrying...`) });
  log('Armed.');
  await link.startMission();
  log('Mission started.');
}
