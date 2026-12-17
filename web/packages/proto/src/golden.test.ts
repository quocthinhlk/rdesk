// Decodes the bytes written by server/test/contract (Go) and checks that protobuf-es reads and
// writes the same wire format.
import { fromBinary, toBinary } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';
import golden from '../../../../proto/testdata/golden.json' with { type: 'json' };
import { InputEventSchema, Modifier, PointerButtonType, QualityPreset, ServerFrameSchema } from './index.ts';

const bytes = (name: keyof typeof golden) => Uint8Array.from(atob(golden[name]), (c) => c.charCodeAt(0));

describe('golden messages from Go', () => {
  it('ServerFrame with SessionRequest', () => {
    const data = bytes('server_frame_session_request');
    const frame = fromBinary(ServerFrameSchema, data);
    expect(frame.version).toBe(1);
    expect(frame.msgId).toBe(7n);
    expect(frame.correlationId).toBe(3n);
    expect(frame.tsUnixMs).toBe(1_700_000_000_123n);
    if (frame.payload.case !== 'sessionRequest') throw new Error(`unexpected ${frame.payload.case}`);
    const request = frame.payload.value;
    expect(request.sessionId).toBe('0193b8e4-7c2a-7000-8000-000000000001');
    expect(request.iceServers[0]?.urls).toEqual([
      'stun:turn.example.com:3478',
      'turn:turn.example.com:3478?transport=udp',
    ]);
    expect(request.requestedPreset).toBe(QualityPreset.BALANCED);
    expect(toBinary(ServerFrameSchema, frame)).toEqual(data);
  });

  it('InputEvent with Key', () => {
    const data = bytes('input_event_key');
    const event = fromBinary(InputEventSchema, data);
    expect(event.seq).toBe(42n);
    if (event.event.case !== 'key') throw new Error(`unexpected ${event.event.case}`);
    expect(event.event.value).toMatchObject({ code: 'KeyA', key: 'A', down: true });
    expect(event.event.value.modifiers).toBe(Modifier.SHIFT | Modifier.META);
    expect(toBinary(InputEventSchema, event)).toEqual(data);
  });

  it('InputEvent with PointerButton', () => {
    const data = bytes('input_event_pointer_button');
    const event = fromBinary(InputEventSchema, data);
    if (event.event.case !== 'pointerButton') throw new Error(`unexpected ${event.event.case}`);
    expect(event.event.value).toMatchObject({ button: PointerButtonType.RIGHT, down: true, x: 0.25, y: 0.75 });
    expect(toBinary(InputEventSchema, event)).toEqual(data);
  });
});
