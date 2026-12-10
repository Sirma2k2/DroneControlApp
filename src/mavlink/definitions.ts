// AUTO-GENERATED from pymavlink (ardupilotmega dialect) by tools/gen_mavlink_ts.py. Do not edit.
// Field order below is WIRE order (sorted by type size, extensions last).

export type FieldType = 'uint8'|'int8'|'uint16'|'int16'|'uint32'|'int32'|'uint64'|'int64'|'float'|'double'|'char';
/** [name, type, arrayLength] ; arrayLength 0 = scalar, 'char' with length = fixed-size string */
export type Field = [string, FieldType, number];
export interface MessageDef { id: number; name: string; crcExtra: number; fields: Field[] }

export const MESSAGES: MessageDef[] = [
  { id: 0, name: 'HEARTBEAT', crcExtra: 50, fields: [['custom_mode', 'uint32', 0], ['type', 'uint8', 0], ['autopilot', 'uint8', 0], ['base_mode', 'uint8', 0], ['system_status', 'uint8', 0], ['mavlink_version', 'uint8', 0]] },
  { id: 1, name: 'SYS_STATUS', crcExtra: 124, fields: [['onboard_control_sensors_present', 'uint32', 0], ['onboard_control_sensors_enabled', 'uint32', 0], ['onboard_control_sensors_health', 'uint32', 0], ['load', 'uint16', 0], ['voltage_battery', 'uint16', 0], ['current_battery', 'int16', 0], ['drop_rate_comm', 'uint16', 0], ['errors_comm', 'uint16', 0], ['errors_count1', 'uint16', 0], ['errors_count2', 'uint16', 0], ['errors_count3', 'uint16', 0], ['errors_count4', 'uint16', 0], ['battery_remaining', 'int8', 0], ['onboard_control_sensors_present_extended', 'uint32', 0], ['onboard_control_sensors_enabled_extended', 'uint32', 0], ['onboard_control_sensors_health_extended', 'uint32', 0]] },
  { id: 24, name: 'GPS_RAW_INT', crcExtra: 24, fields: [['time_usec', 'uint64', 0], ['lat', 'int32', 0], ['lon', 'int32', 0], ['alt', 'int32', 0], ['eph', 'uint16', 0], ['epv', 'uint16', 0], ['vel', 'uint16', 0], ['cog', 'uint16', 0], ['fix_type', 'uint8', 0], ['satellites_visible', 'uint8', 0], ['alt_ellipsoid', 'int32', 0], ['h_acc', 'uint32', 0], ['v_acc', 'uint32', 0], ['vel_acc', 'uint32', 0], ['hdg_acc', 'uint32', 0], ['yaw', 'uint16', 0]] },
  { id: 30, name: 'ATTITUDE', crcExtra: 39, fields: [['time_boot_ms', 'uint32', 0], ['roll', 'float', 0], ['pitch', 'float', 0], ['yaw', 'float', 0], ['rollspeed', 'float', 0], ['pitchspeed', 'float', 0], ['yawspeed', 'float', 0]] },
  { id: 33, name: 'GLOBAL_POSITION_INT', crcExtra: 104, fields: [['time_boot_ms', 'uint32', 0], ['lat', 'int32', 0], ['lon', 'int32', 0], ['alt', 'int32', 0], ['relative_alt', 'int32', 0], ['vx', 'int16', 0], ['vy', 'int16', 0], ['vz', 'int16', 0], ['hdg', 'uint16', 0]] },
  { id: 36, name: 'SERVO_OUTPUT_RAW', crcExtra: 222, fields: [['time_usec', 'uint32', 0], ['servo1_raw', 'uint16', 0], ['servo2_raw', 'uint16', 0], ['servo3_raw', 'uint16', 0], ['servo4_raw', 'uint16', 0], ['servo5_raw', 'uint16', 0], ['servo6_raw', 'uint16', 0], ['servo7_raw', 'uint16', 0], ['servo8_raw', 'uint16', 0], ['port', 'uint8', 0], ['servo9_raw', 'uint16', 0], ['servo10_raw', 'uint16', 0], ['servo11_raw', 'uint16', 0], ['servo12_raw', 'uint16', 0], ['servo13_raw', 'uint16', 0], ['servo14_raw', 'uint16', 0], ['servo15_raw', 'uint16', 0], ['servo16_raw', 'uint16', 0]] },
  { id: 40, name: 'MISSION_REQUEST', crcExtra: 230, fields: [['seq', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 42, name: 'MISSION_CURRENT', crcExtra: 28, fields: [['seq', 'uint16', 0], ['total', 'uint16', 0], ['mission_state', 'uint8', 0], ['mission_mode', 'uint8', 0]] },
  { id: 44, name: 'MISSION_COUNT', crcExtra: 221, fields: [['count', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 45, name: 'MISSION_CLEAR_ALL', crcExtra: 232, fields: [['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 46, name: 'MISSION_ITEM_REACHED', crcExtra: 11, fields: [['seq', 'uint16', 0]] },
  { id: 47, name: 'MISSION_ACK', crcExtra: 153, fields: [['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['type', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 51, name: 'MISSION_REQUEST_INT', crcExtra: 196, fields: [['seq', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 73, name: 'MISSION_ITEM_INT', crcExtra: 38, fields: [['param1', 'float', 0], ['param2', 'float', 0], ['param3', 'float', 0], ['param4', 'float', 0], ['x', 'int32', 0], ['y', 'int32', 0], ['z', 'float', 0], ['seq', 'uint16', 0], ['command', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['frame', 'uint8', 0], ['current', 'uint8', 0], ['autocontinue', 'uint8', 0], ['mission_type', 'uint8', 0]] },
  { id: 74, name: 'VFR_HUD', crcExtra: 20, fields: [['airspeed', 'float', 0], ['groundspeed', 'float', 0], ['alt', 'float', 0], ['climb', 'float', 0], ['heading', 'int16', 0], ['throttle', 'uint16', 0]] },
  { id: 75, name: 'COMMAND_INT', crcExtra: 158, fields: [['param1', 'float', 0], ['param2', 'float', 0], ['param3', 'float', 0], ['param4', 'float', 0], ['x', 'int32', 0], ['y', 'int32', 0], ['z', 'float', 0], ['command', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['frame', 'uint8', 0], ['current', 'uint8', 0], ['autocontinue', 'uint8', 0]] },
  { id: 76, name: 'COMMAND_LONG', crcExtra: 152, fields: [['param1', 'float', 0], ['param2', 'float', 0], ['param3', 'float', 0], ['param4', 'float', 0], ['param5', 'float', 0], ['param6', 'float', 0], ['param7', 'float', 0], ['command', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['confirmation', 'uint8', 0]] },
  { id: 77, name: 'COMMAND_ACK', crcExtra: 143, fields: [['command', 'uint16', 0], ['result', 'uint8', 0], ['progress', 'uint8', 0], ['result_param2', 'int32', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0]] },
  { id: 86, name: 'SET_POSITION_TARGET_GLOBAL_INT', crcExtra: 5, fields: [['time_boot_ms', 'uint32', 0], ['lat_int', 'int32', 0], ['lon_int', 'int32', 0], ['alt', 'float', 0], ['vx', 'float', 0], ['vy', 'float', 0], ['vz', 'float', 0], ['afx', 'float', 0], ['afy', 'float', 0], ['afz', 'float', 0], ['yaw', 'float', 0], ['yaw_rate', 'float', 0], ['type_mask', 'uint16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['coordinate_frame', 'uint8', 0]] },
  { id: 242, name: 'HOME_POSITION', crcExtra: 104, fields: [['latitude', 'int32', 0], ['longitude', 'int32', 0], ['altitude', 'int32', 0], ['x', 'float', 0], ['y', 'float', 0], ['z', 'float', 0], ['q', 'float', 4], ['approach_x', 'float', 0], ['approach_y', 'float', 0], ['approach_z', 'float', 0], ['time_usec', 'uint64', 0]] },
  { id: 253, name: 'STATUSTEXT', crcExtra: 83, fields: [['severity', 'uint8', 0], ['text', 'char', 50], ['id', 'uint16', 0], ['chunk_seq', 'uint8', 0]] },
  { id: 147, name: 'BATTERY_STATUS', crcExtra: 154, fields: [['current_consumed', 'int32', 0], ['energy_consumed', 'int32', 0], ['temperature', 'int16', 0], ['voltages', 'uint16', 10], ['current_battery', 'int16', 0], ['id', 'uint8', 0], ['battery_function', 'uint8', 0], ['type', 'uint8', 0], ['battery_remaining', 'int8', 0], ['time_remaining', 'int32', 0], ['charge_state', 'uint8', 0], ['voltages_ext', 'uint16', 4], ['mode', 'uint8', 0], ['fault_bitmask', 'uint32', 0]] },
  { id: 20, name: 'PARAM_REQUEST_READ', crcExtra: 214, fields: [['param_index', 'int16', 0], ['target_system', 'uint8', 0], ['target_component', 'uint8', 0], ['param_id', 'char', 16]] },
  { id: 22, name: 'PARAM_VALUE', crcExtra: 220, fields: [['param_value', 'float', 0], ['param_count', 'uint16', 0], ['param_index', 'uint16', 0], ['param_id', 'char', 16], ['param_type', 'uint8', 0]] },
  { id: 65, name: 'RC_CHANNELS', crcExtra: 118, fields: [['time_boot_ms', 'uint32', 0], ['chan1_raw', 'uint16', 0], ['chan2_raw', 'uint16', 0], ['chan3_raw', 'uint16', 0], ['chan4_raw', 'uint16', 0], ['chan5_raw', 'uint16', 0], ['chan6_raw', 'uint16', 0], ['chan7_raw', 'uint16', 0], ['chan8_raw', 'uint16', 0], ['chan9_raw', 'uint16', 0], ['chan10_raw', 'uint16', 0], ['chan11_raw', 'uint16', 0], ['chan12_raw', 'uint16', 0], ['chan13_raw', 'uint16', 0], ['chan14_raw', 'uint16', 0], ['chan15_raw', 'uint16', 0], ['chan16_raw', 'uint16', 0], ['chan17_raw', 'uint16', 0], ['chan18_raw', 'uint16', 0], ['chancount', 'uint8', 0], ['rssi', 'uint8', 0]] },
];

export const MAV_CMD = {
  NAV_WAYPOINT: 16,
  NAV_LOITER_TIME: 19,
  NAV_RETURN_TO_LAUNCH: 20,
  NAV_LAND: 21,
  NAV_TAKEOFF: 22,
  DO_SET_MODE: 176,
  DO_CHANGE_SPEED: 178,
  DO_SET_HOME: 179,
  DO_SET_SERVO: 183,
  DO_REPOSITION: 192,
  PREFLIGHT_REBOOT_SHUTDOWN: 246,
  MISSION_START: 300,
  COMPONENT_ARM_DISARM: 400,
  SET_MESSAGE_INTERVAL: 511,
  REQUEST_MESSAGE: 512,
} as const;

export const MAV_FRAME = {
  GLOBAL: 0,
  MISSION: 2,
  GLOBAL_RELATIVE_ALT: 3,
  GLOBAL_INT: 5,
  GLOBAL_RELATIVE_ALT_INT: 6,
} as const;

export const MAV_RESULT = {
  ACCEPTED: 0,
  TEMPORARILY_REJECTED: 1,
  DENIED: 2,
  UNSUPPORTED: 3,
  FAILED: 4,
  IN_PROGRESS: 5,
  COMMAND_LONG_ONLY: 7,
  COMMAND_INT_ONLY: 8,
} as const;

export const MAV_MISSION_RESULT = {
  ACCEPTED: 0,
  ERROR: 1,
  UNSUPPORTED_FRAME: 2,
  UNSUPPORTED: 3,
  NO_SPACE: 4,
  INVALID: 5,
  INVALID_PARAM1: 6,
  INVALID_PARAM2: 7,
  INVALID_PARAM3: 8,
  INVALID_PARAM4: 9,
  INVALID_PARAM5_X: 10,
  INVALID_PARAM6_Y: 11,
  INVALID_PARAM7: 12,
  INVALID_SEQUENCE: 13,
  DENIED: 14,
  OPERATION_CANCELLED: 15,
} as const;

export const GPS_FIX_TYPE = {
  NO_GPS: 0,
  NO_FIX: 1,
  '2D_FIX': 2,
  '3D_FIX': 3,
  DGPS: 4,
  RTK_FLOAT: 5,
  RTK_FIXED: 6,
  STATIC: 7,
  PPP: 8,
} as const;

export const MAV_SEVERITY = {
  EMERGENCY: 0,
  ALERT: 1,
  CRITICAL: 2,
  ERROR: 3,
  WARNING: 4,
  NOTICE: 5,
  INFO: 6,
  DEBUG: 7,
} as const;

export const MAV_TYPE = {
  QUADROTOR: 2,
  GCS: 6,
} as const;

export const MAV_AUTOPILOT = {
  ARDUPILOTMEGA: 3,
  INVALID: 8,
} as const;

export const MAV_MODE_FLAG = {
  CUSTOM_MODE_ENABLED: 1,
  SAFETY_ARMED: 128,
} as const;

export const MAV_MISSION_TYPE = {
  MISSION: 0,
} as const;

export const MAV_SYS_STATUS_SENSOR = {
  RC_RECEIVER: 65536,
  PREARM_CHECK: 268435456,
} as const;

/** ArduCopter flight modes (HEARTBEAT.custom_mode / DO_SET_MODE param2) */
export const COPTER_MODE = {
  STABILIZE: 0,
  ACRO: 1,
  ALT_HOLD: 2,
  AUTO: 3,
  GUIDED: 4,
  LOITER: 5,
  RTL: 6,
  CIRCLE: 7,
  POSITION: 8,
  LAND: 9,
  OF_LOITER: 10,
  DRIFT: 11,
  SPORT: 13,
  FLIP: 14,
  AUTOTUNE: 15,
  POSHOLD: 16,
  BRAKE: 17,
  THROW: 18,
  AVOID_ADSB: 19,
  GUIDED_NOGPS: 20,
  SMART_RTL: 21,
  FLOWHOLD: 22,
  FOLLOW: 23,
  ZIGZAG: 24,
  SYSTEMID: 25,
  AUTOROTATE: 26,
  AUTO_RTL: 27,
  TURTLE: 28,
  RATE_ACRO: 29,
} as const;
