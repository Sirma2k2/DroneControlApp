/**
 * Minimal MAVLink v2 encoder/decoder. Pure TypeScript: no Node Buffer/streams, so it runs
 * unchanged in React Native (Hermes). Message layouts come from definitions.ts, which is
 * generated from pymavlink so field order, sizes and CRC_EXTRA are guaranteed correct.
 *
 * Wire format (MAVLink 2):
 *   0xFD | len | incompat | compat | seq | sysid | compid | msgid(3, LE) | payload(len) | crc(2, LE) [| signature(13)]
 * Payload is little-endian, fields in wire order, trailing zero bytes truncated.
 * CRC = CRC-16/MCRF4XX over bytes [1 .. end of payload] followed by the message's CRC_EXTRA byte.
 */
import { MESSAGES, MessageDef, FieldType } from './definitions';

export type Fields = Record<string, number | string | number[]>;

export interface MavMessage {
  name: string;
  id: number;
  sysid: number;
  compid: number;
  seq: number;
  fields: Fields;
}

const STX_V2 = 0xfd;
const HEADER_LEN = 10;
const SIGNATURE_LEN = 13;

const BY_ID = new Map<number, MessageDef>();
const BY_NAME = new Map<string, MessageDef>();
for (const m of MESSAGES) {
  BY_ID.set(m.id, m);
  BY_NAME.set(m.name, m);
}

const SIZE: Record<FieldType, number> = {
  uint8: 1, int8: 1, char: 1, uint16: 2, int16: 2, uint32: 4, int32: 4,
  float: 4, uint64: 8, int64: 8, double: 8,
};

function payloadLength(def: MessageDef): number {
  return def.fields.reduce((n, [, t, len]) => n + SIZE[t] * Math.max(1, len), 0);
}

// ---------------------------------------------------------------- CRC
function crcAccumulate(byte: number, crc: number): number {
  let tmp = byte ^ (crc & 0xff);
  tmp = (tmp ^ (tmp << 4)) & 0xff;
  return ((crc >> 8) ^ (tmp << 8) ^ (tmp << 3) ^ (tmp >> 4)) & 0xffff;
}

function crcCalculate(buf: Uint8Array, start: number, end: number, crcExtra: number): number {
  let crc = 0xffff;
  for (let i = start; i < end; i++) crc = crcAccumulate(buf[i], crc);
  return crcAccumulate(crcExtra, crc);
}

// ---------------------------------------------------------------- scalar read/write
function writeScalar(v: DataView, off: number, t: FieldType, value: number): void {
  switch (t) {
    case 'uint8': case 'char': v.setUint8(off, value); break;
    case 'int8': v.setInt8(off, value); break;
    case 'uint16': v.setUint16(off, value, true); break;
    case 'int16': v.setInt16(off, value, true); break;
    case 'uint32': v.setUint32(off, value >>> 0, true); break;
    case 'int32': v.setInt32(off, value, true); break;
    case 'float': v.setFloat32(off, value, true); break;
    case 'double': v.setFloat64(off, value, true); break;
    case 'uint64': case 'int64': {
      // No BigInt needed: split into two 32-bit halves (exact up to 2^53).
      const lo = value % 0x100000000;
      const hi = Math.floor(value / 0x100000000);
      v.setUint32(off, lo >>> 0, true);
      v.setUint32(off + 4, hi >>> 0, true);
      break;
    }
  }
}

function readScalar(v: DataView, off: number, t: FieldType): number {
  switch (t) {
    case 'uint8': case 'char': return v.getUint8(off);
    case 'int8': return v.getInt8(off);
    case 'uint16': return v.getUint16(off, true);
    case 'int16': return v.getInt16(off, true);
    case 'uint32': return v.getUint32(off, true);
    case 'int32': return v.getInt32(off, true);
    case 'float': return v.getFloat32(off, true);
    case 'double': return v.getFloat64(off, true);
    case 'uint64': return v.getUint32(off + 4, true) * 0x100000000 + v.getUint32(off, true);
    case 'int64': return v.getInt32(off + 4, true) * 0x100000000 + v.getUint32(off, true);
  }
}

// ---------------------------------------------------------------- encode
/** Build one MAVLink 2 frame. Missing fields default to 0 / ''. */
export function encode(name: string, fields: Fields, seq: number, sysid: number, compid: number): Uint8Array {
  const def = BY_NAME.get(name);
  if (!def) throw new Error(`MAVLink message ${name} not in definitions.ts`);

  const full = new Uint8Array(payloadLength(def));
  const view = new DataView(full.buffer);
  let off = 0;
  for (const [fname, t, len] of def.fields) {
    const value = fields[fname];
    if (t === 'char' && len > 0) {
      const s = typeof value === 'string' ? value : '';
      for (let i = 0; i < len && i < s.length; i++) full[off + i] = s.charCodeAt(i) & 0xff;
      off += len;
    } else if (len > 0) {
      const arr = Array.isArray(value) ? value : [];
      for (let i = 0; i < len; i++) { writeScalar(view, off, t, Number(arr[i] ?? 0)); off += SIZE[t]; }
    } else {
      writeScalar(view, off, t, Number(value ?? 0));
      off += SIZE[t];
    }
  }

  // MAVLink 2 payload truncation: drop trailing zero bytes (keep at least 1 byte).
  let plen = full.length;
  while (plen > 1 && full[plen - 1] === 0) plen--;

  const frame = new Uint8Array(HEADER_LEN + plen + 2);
  frame[0] = STX_V2;
  frame[1] = plen;
  frame[2] = 0; // incompat flags (no signing)
  frame[3] = 0; // compat flags
  frame[4] = seq & 0xff;
  frame[5] = sysid;
  frame[6] = compid;
  frame[7] = def.id & 0xff;
  frame[8] = (def.id >> 8) & 0xff;
  frame[9] = (def.id >> 16) & 0xff;
  frame.set(full.subarray(0, plen), HEADER_LEN);
  const crc = crcCalculate(frame, 1, HEADER_LEN + plen, def.crcExtra);
  frame[HEADER_LEN + plen] = crc & 0xff;
  frame[HEADER_LEN + plen + 1] = crc >> 8;
  return frame;
}

// ---------------------------------------------------------------- decode
function decodePayload(def: MessageDef, payload: Uint8Array): Fields {
  const full = new Uint8Array(payloadLength(def)); // zero-pad truncated payloads
  full.set(payload.subarray(0, Math.min(payload.length, full.length)));
  const view = new DataView(full.buffer);
  const out: Fields = {};
  let off = 0;
  for (const [fname, t, len] of def.fields) {
    if (t === 'char' && len > 0) {
      let s = '';
      for (let i = 0; i < len && full[off + i] !== 0; i++) s += String.fromCharCode(full[off + i]);
      out[fname] = s;
      off += len;
    } else if (len > 0) {
      const arr: number[] = [];
      for (let i = 0; i < len; i++) { arr.push(readScalar(view, off, t)); off += SIZE[t]; }
      out[fname] = arr;
    } else {
      out[fname] = readScalar(view, off, t);
      off += SIZE[t];
    }
  }
  return out;
}

/**
 * Stream parser: feed it whatever chunks the Bluetooth link delivers (they can split or join
 * frames arbitrarily) and it returns every complete, CRC-valid message.
 * Messages not listed in definitions.ts are skipped silently.
 */
export class MavParser {
  private buf = new Uint8Array(0);
  public stats = { frames: 0, crcErrors: 0, unknown: 0 };

  push(chunk: Uint8Array): MavMessage[] {
    const joined = new Uint8Array(this.buf.length + chunk.length);
    joined.set(this.buf);
    joined.set(chunk, this.buf.length);
    let b = joined;
    const out: MavMessage[] = [];

    let i = 0;
    while (true) {
      while (i < b.length && b[i] !== STX_V2) i++;          // resync on start byte
      if (b.length - i < HEADER_LEN) break;                 // need more data for header
      const plen = b[i + 1];
      const signed = (b[i + 2] & 0x01) !== 0;
      const total = HEADER_LEN + plen + 2 + (signed ? SIGNATURE_LEN : 0);
      if (b.length - i < total) break;                      // need more data for body

      const msgid = b[i + 7] | (b[i + 8] << 8) | (b[i + 9] << 16);
      const def = BY_ID.get(msgid);
      if (!def) {
        // Message we don't decode (or a false 0xFD in noise). Without its CRC_EXTRA we can't tell
        // which, so never jump a whole "frame" (that could swallow real messages): step one byte
        // and resync. A real unknown frame then just gets scanned past.
        this.stats.unknown++;
        i += 1;
        continue;
      }
      const crc = crcCalculate(b, i + 1, i + HEADER_LEN + plen, def.crcExtra);
      const rxCrc = b[i + HEADER_LEN + plen] | (b[i + HEADER_LEN + plen + 1] << 8);
      if (crc !== rxCrc) {                                  // corrupt or false start byte
        this.stats.crcErrors++;
        i += 1;
        continue;
      }
      this.stats.frames++;
      out.push({
        name: def.name, id: msgid, seq: b[i + 4], sysid: b[i + 5], compid: b[i + 6],
        fields: decodePayload(def, b.subarray(i + HEADER_LEN, i + HEADER_LEN + plen)),
      });
      i += total;
    }
    this.buf = b.slice(i);
    if (this.buf.length > 4096) this.buf = this.buf.slice(-280); // never grow unbounded on noise
    return out;
  }
}
