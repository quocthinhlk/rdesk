'use strict';

const PINGS = 30;
const PING_TIMEOUT_MS = 3000;
const SETTLE_MS = 8000;
const SAMPLE_MS = 15000;

const PRESETS = [
  { id: '1920@30', maxSide: 1920, fps: 30, bitrateKbps: 8000 },
  { id: '1920@60', maxSide: 1920, fps: 60, bitrateKbps: 12000 },
  { id: 'native@30', maxSide: 0, fps: 30, bitrateKbps: 15000 },
  { id: 'native@60', maxSide: 0, fps: 60, bitrateKbps: 20000 },
  { id: '1280@30', maxSide: 1280, fps: 30, bitrateKbps: 4000 },
  { id: '1280@60', maxSide: 1280, fps: 60, bitrateKbps: 6000 },
];
const BENCH_IDS = ['1920@30', '1920@60', 'native@30'];

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round = (v, digits = 1) => (Number.isFinite(v) ? Number(v.toFixed(digits)) : null);
const setStatus = (text) => { $('status').textContent = text; };

const video = $('video');
let session = null;
let samples = [];      // one entry per second
let agentStats = null; // latest report from the Mac
const events = [];     // state changes and frame stalls, for the Lock Screen notes
const runs = [];

for (const p of PRESETS) $('preset').add(new Option(`${p.id}, tối đa ${p.bitrateKbps / 1000} Mbps`, p.id));

function logEvent(text) {
  events.push({ at: new Date().toISOString(), text });
  updateReport();
}

function iceConfig(creds, route) {
  const host = creds.turnDomain;
  const urls = {
    udp: `turn:${host}:3478?transport=udp`,
    tcp: `turn:${host}:3478?transport=tcp`,
    tls: `turns:${host}:5349?transport=tcp`,
    tls443: `turns:${host}:443?transport=tcp`,
  };
  const auth = { username: creds.username, credential: creds.credential };
  if (route !== 'auto') {
    return { iceServers: [{ urls: urls[route], ...auth }], iceTransportPolicy: 'relay' };
  }
  const turn = [urls.udp, urls.tcp, urls.tls];
  if (creds.tls443Enabled) turn.push(urls.tls443);
  return { iceServers: [{ urls: `stun:${host}:3478` }, { urls: turn, ...auth }] };
}

class Session {
  constructor(ws, rtcConfig) {
    this.ws = ws;
    this.rtcConfig = rtcConfig;
    this.pc = null;
    this.control = null;
    // Signaling messages are handled strictly in order.
    this.queue = Promise.resolve();
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      this.queue = this.queue.then(() => this.handle(msg)).catch((err) => setStatus(`Lỗi: ${err.message}`));
    };
    ws.onclose = (e) => {
      logEvent(`signaling closed ${e.code}`);
      if (session === this) setStatus(`Mất kết nối signaling (${e.code}).`);
    };
  }

  async handle(msg) {
    if (msg.type === 'peer-joined') setStatus('Mac đã vào phòng, đang chờ offer…');
    if (msg.type === 'peer-left') setStatus('Mac đã rời phòng.');
    if (msg.type === 'offer') {
      this.reset();
      const pc = this.createPeer();
      await pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      this.signal({ type: 'answer', sdp: pc.localDescription.sdp });
    }
    if (msg.type === 'candidate' && this.pc) {
      await this.pc.addIceCandidate({ candidate: msg.candidate, sdpMid: msg.sdpMid, sdpMLineIndex: msg.sdpMLineIndex });
    }
  }

  createPeer() {
    const pc = new RTCPeerConnection(this.rtcConfig);
    this.pc = pc;
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) return;
      this.signal({ type: 'candidate', candidate: candidate.candidate, sdpMid: candidate.sdpMid, sdpMLineIndex: candidate.sdpMLineIndex });
    };
    pc.onconnectionstatechange = () => {
      logEvent(`connection ${pc.connectionState}`);
      setStatus(`Kết nối: ${pc.connectionState}`);
    };
    pc.ontrack = ({ track, receiver }) => {
      if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 0;
      video.srcObject = new MediaStream([track]);
    };
    pc.ondatachannel = ({ channel }) => {
      if (channel.label !== 'control') return;
      this.control = channel;
      channel.onopen = () => setControls(true);
      channel.onclose = () => setControls(false);
      channel.onmessage = (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'stats') agentStats = msg;
        if (msg.type === 'event') logEvent(`mac: ${msg.text}`);
      };
      if (channel.readyState === 'open') setControls(true);
    };
    return pc;
  }

  signal(msg) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  send(msg) {
    if (this.control?.readyState !== 'open') throw new Error('kênh control chưa mở');
    this.control.send(JSON.stringify(msg));
  }

  reset() {
    this.pc?.close();
    this.pc = null;
    this.control = null;
    agentStats = null;
    prev = null;
    setControls(false);
  }

  close() {
    this.reset();
    this.ws.close();
  }
}

function setControls(on) {
  for (const id of ['apply', 'latency', 'bench']) $(id).disabled = !on;
}

// --- statistics ------------------------------------------------------------

let prev = null;
let stalled = false;

async function collectStats() {
  const pc = session?.pc;
  if (!pc || pc.connectionState !== 'connected') return;
  const report = await pc.getStats();
  if (session?.pc !== pc) return;
  const all = [...report.values()];
  const inbound = all.find((s) => s.type === 'inbound-rtp' && s.kind === 'video');
  const transport = all.find((s) => s.type === 'transport');
  const pair = transport && report.get(transport.selectedCandidatePairId);
  if (!inbound || !pair) return;

  const last = prev?.id === inbound.id ? prev : null;
  prev = inbound;
  if (!last) return;
  const delta = (key) => (inbound[key] ?? 0) - (last[key] ?? 0);
  const seconds = (inbound.timestamp - last.timestamp) / 1000;
  const frames = delta('framesDecoded');
  const perFrameMs = (key, count) => (count > 0 ? (delta(key) / count) * 1000 : null);
  const local = report.get(pair.localCandidateId);
  const remote = report.get(pair.remoteCandidateId);
  const relay = local?.candidateType === 'relay' ? ` (${local.relayProtocol ?? local.protocol})` : '';

  const s = {
    t: performance.now(),
    fps: round(frames / seconds),
    mbps: round((delta('bytesReceived') * 8) / seconds / 1e6, 2),
    rttMs: round(pair.currentRoundTripTime * 1000),
    packetsLost: delta('packetsLost'),
    packetsReceived: delta('packetsReceived'),
    framesDropped: delta('framesDropped'),
    decodeMs: round(perFrameMs('totalDecodeTime', frames), 2),
    jitterBufferMs: round(perFrameMs('jitterBufferDelay', delta('jitterBufferEmittedCount')), 1),
    size: `${inbound.frameWidth ?? 0}x${inbound.frameHeight ?? 0}`,
    codec: report.get(inbound.codecId)?.mimeType ?? null,
    decoder: inbound.decoderImplementation ?? null,
    pair: `${local?.candidateType}${relay} ↔ ${remote?.candidateType}`,
    agent: agentStats,
  };
  samples.push(s);
  if (samples.length > 600) samples.shift();

  if ((frames === 0) !== stalled) {
    stalled = frames === 0;
    logEvent(stalled ? 'no frames decoded' : 'frames resumed');
  }
  showStats(s);
}

function showStats(s) {
  const a = s.agent ?? {};
  const rows = {
    'Khung hình': `${s.size}, ${s.fps} fps, ${s.codec}`,
    'Bitrate': `${s.mbps} Mbps`,
    'RTT': `${s.rttMs} ms`,
    'Mất gói / bỏ khung (1 giây)': `${s.packetsLost} / ${s.framesDropped}`,
    'Decode': `${s.decodeMs} ms (${s.decoder})`,
    'Jitter buffer': `${s.jitterBufferMs} ms`,
    'Đường truyền': s.pair,
    'Mac: cấu hình': a.preset ?? '',
    'Mac: encoder': a.encoder ? `${a.encoder}, ${a.encodeMs} ms/khung, giới hạn bởi: ${a.limitation}` : '',
    'Mac: capture': a.captureFps == null ? '' : `${a.captureFps} fps`,
    'Mac: CPU / RAM app': a.cpuPercent == null ? '' : `${a.cpuPercent}% / ${a.memoryMB} MB`,
  };
  $('stats').replaceChildren(...Object.entries(rows).map(([name, value]) => {
    const tr = document.createElement('tr');
    tr.insertCell().textContent = name;
    tr.insertCell().textContent = value;
    return tr;
  }));
}

// --- click-to-photon --------------------------------------------------------

const canvas = document.createElement('canvas');
canvas.width = canvas.height = 4;
const ctx2d = canvas.getContext('2d', { willReadFrequently: true });

// True when the probe square is magenta.
function probeIsLit(probe) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  ctx2d.drawImage(video, probe.x * w - 4, probe.y * h - 4, 8, 8, 0, 0, 4, 4);
  const { data } = ctx2d.getImageData(0, 0, 4, 4);
  const avg = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) avg[c] += data[i + c] / 16;
  return avg[0] > 140 && avg[2] > 140 && avg[1] < 110;
}

// Resolves once a frame in the wanted state has been handed to the compositor and sampled.
// `seen` includes the sampling time, so it overstates rather than understates latency.
// metadata.expectedDisplayTime is not usable: with a zero playout delay Chrome reports values
// that can even precede the ping.
function waitForProbe(probe, lit) {
  return new Promise((resolve, reject) => {
    let handle;
    const timer = setTimeout(() => {
      video.cancelVideoFrameCallback(handle);
      reject(new Error('không thấy ô vuông đổi màu'));
    }, PING_TIMEOUT_MS);
    const onFrame = (_, metadata) => {
      if (probeIsLit(probe) === lit) {
        clearTimeout(timer);
        resolve({ seen: performance.now(), received: metadata.receiveTime });
      } else {
        handle = video.requestVideoFrameCallback(onFrame);
      }
    };
    handle = video.requestVideoFrameCallback(onFrame);
  });
}

async function measureLatency() {
  if (!('requestVideoFrameCallback' in video)) throw new Error('trình duyệt không hỗ trợ requestVideoFrameCallback');
  const probe = agentStats?.probe;
  if (!probe) throw new Error('chưa nhận được vị trí ô vuông từ Mac');
  const times = [];
  const received = [];
  let missed = 0;
  for (let i = 0; i < PINGS; i++) {
    setStatus(`Đang đo click-to-photon ${i + 1}/${PINGS}. Giữ tab này ở phía trước.`);
    const lit = waitForProbe(probe, true);
    const sent = performance.now();
    session.send({ type: 'ping', id: i });
    try {
      const frame = await lit;
      times.push(frame.seen - sent);
      if (frame.received) received.push(frame.received - sent);
      await waitForProbe(probe, false);
    } catch {
      missed++;
    }
    // Random gap so that pings do not lock onto the capture cadence.
    await sleep(200 + Math.random() * 100);
  }
  const pick = (list, p) => {
    const sorted = list.toSorted((a, b) => a - b);
    return sorted.length ? round(sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]) : null;
  };
  return {
    count: times.length, missed, minMs: pick(times, 0), p50Ms: pick(times, 0.5), p95Ms: pick(times, 0.95),
    // Ping to last packet of the frame: everything except the browser's own share.
    receivedP50Ms: pick(received, 0.5),
  };
}

function summarize(list) {
  const avg = (f, digits) => round(mean(list.map(f).filter((v) => v != null)), digits);
  const last = list.at(-1);
  if (!last) return null;
  const received = list.reduce((n, s) => n + s.packetsReceived, 0);
  const lost = list.reduce((n, s) => n + s.packetsLost, 0);
  return {
    seconds: list.length,
    size: last.size, codec: last.codec, decoder: last.decoder, pair: last.pair, encoder: last.agent?.encoder,
    fps: avg((s) => s.fps), mbps: avg((s) => s.mbps, 2), rttMs: avg((s) => s.rttMs),
    lossPercent: round((100 * lost) / Math.max(1, received + lost), 2),
    decodeMs: avg((s) => s.decodeMs, 2), jitterBufferMs: avg((s) => s.jitterBufferMs),
    captureFps: avg((s) => s.agent?.captureFps), encodeMs: avg((s) => s.agent?.encodeMs, 2),
    agentCpuPercent: avg((s) => s.agent?.cpuPercent), agentMemoryMB: avg((s) => s.agent?.memoryMB, 0),
  };
}

async function runOnce(latencyOnly) {
  const started = performance.now();
  if (!latencyOnly) {
    setStatus(`Đang lấy số liệu ${SAMPLE_MS / 1000} giây…`);
    await sleep(SAMPLE_MS);
  }
  const window = latencyOnly ? samples.slice(-5) : samples.filter((s) => s.t >= started);
  const summary = summarize(window);
  const latency = await measureLatency();
  const run = { at: new Date().toISOString(), preset: agentStats?.preset ?? null, route: $('route').value, latency, ...summary };
  runs.push(run);
  const row = $('runs').insertRow();
  for (const text of [
    run.preset, run.pair, `${latency.minMs} / ${latency.p50Ms} / ${latency.p95Ms} ms (${latency.count}/${PINGS})`,
    run.fps, run.mbps, `${run.rttMs} ms`, `${run.agentCpuPercent}%`, `${run.agentMemoryMB} MB`,
  ]) row.insertCell().textContent = text ?? '';
  updateReport();
}

function applyPreset(id) {
  session.send({ type: 'config', ...PRESETS.find((p) => p.id === id) });
  logEvent(`apply ${id}`);
}

async function runBench() {
  for (const id of BENCH_IDS) {
    applyPreset(id);
    setStatus(`Đã chuyển sang ${id}, chờ ổn định…`);
    await sleep(SETTLE_MS);
    if (agentStats?.preset !== id) throw new Error(`Mac chưa chuyển sang ${id}`);
    await runOnce(false);
  }
}

async function guarded(task) {
  setControls(false);
  try {
    await task();
    setStatus('Đo xong.');
  } catch (err) {
    setStatus(`Lỗi: ${err.message}`);
  } finally {
    setControls(session?.control?.readyState === 'open');
  }
}

function updateReport() {
  $('json').value = JSON.stringify({
    location: $('location').value, userAgent: navigator.userAgent,
    screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, runs, events,
  }, null, 2);
}

// --- wiring -----------------------------------------------------------------

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  session?.close();
  session = null;
  try {
    const key = encodeURIComponent($('key').value);
    const res = await fetch(`/creds?key=${key}`);
    if (!res.ok) throw new Error(res.status === 403 ? 'SPIKE_KEY không đúng' : `HTTP ${res.status}`);
    const creds = await res.json();
    const route = $('route').value;
    if (route === 'tls443' && !creds.tls443Enabled) throw new Error('server chưa bật TURNS 443');
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${scheme}://${location.host}/signal?role=viewer&room=${encodeURIComponent($('room').value)}&key=${key}`);
    session = new Session(ws, iceConfig(creds, route));
    setStatus('Đang chờ Mac…');
  } catch (err) {
    setStatus(`Lỗi: ${err.message}`);
  }
});
$('controls').addEventListener('submit', (e) => e.preventDefault());
$('apply').addEventListener('click', () => {
  try { applyPreset($('preset').value); } catch (err) { setStatus(`Lỗi: ${err.message}`); }
});
$('latency').addEventListener('click', () => guarded(() => runOnce(true)));
$('bench').addEventListener('click', () => guarded(runBench));
$('location').addEventListener('change', updateReport);
$('copy').addEventListener('click', async () => {
  updateReport();
  try {
    await navigator.clipboard.writeText($('json').value);
    setStatus('Đã copy.');
  } catch {
    $('json').select();
    setStatus('Không copy tự động được. Nhấn Ctrl+C để copy phần đã chọn.');
  }
});
document.addEventListener('visibilitychange', () => logEvent(`tab ${document.visibilityState}`));
setInterval(() => collectStats().catch(() => {}), 1000);
