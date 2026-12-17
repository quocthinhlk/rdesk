'use strict';

const GATHER_TIMEOUT_MS = 15000;
const WS_TIMEOUT_MS = 5000;
const PING_COUNT = 20;

const $ = (id) => document.getElementById(id);

// `want` is the candidate type that proves the path works; `relayProtocol` is
// how the browser reached the TURN server.
function buildConfigs(creds) {
  const host = creds.turnDomain;
  const turn = (url) => [{ urls: url, username: creds.username, credential: creds.credential }];
  return [
    { id: 'a', name: 'STUN UDP 3478', policy: 'all', want: 'srflx',
      iceServers: [{ urls: `stun:${host}:3478` }] },
    { id: 'b', name: 'TURN UDP 3478', policy: 'relay', want: 'relay', relayProtocol: 'udp',
      iceServers: turn(`turn:${host}:3478?transport=udp`) },
    { id: 'c', name: 'TURN TCP 3478', policy: 'relay', want: 'relay', relayProtocol: 'tcp',
      iceServers: turn(`turn:${host}:3478?transport=tcp`) },
    { id: 'd', name: 'TURNS TLS 5349', policy: 'relay', want: 'relay', relayProtocol: 'tls',
      iceServers: turn(`turns:${host}:5349?transport=tcp`) },
    { id: 'e', name: 'TURNS TLS 443', policy: 'relay', want: 'relay', relayProtocol: 'tls',
      iceServers: turn(`turns:${host}:443?transport=tcp`), skip: !creds.tls443Enabled },
  ];
}

async function testIce(config) {
  const base = { id: config.id, name: config.name };
  if (config.skip) return { ...base, result: 'SKIPPED' };

  const pc = new RTCPeerConnection({
    iceServers: config.iceServers,
    iceTransportPolicy: config.policy,
  });
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const candidates = [];
  const errors = new Set();

  try {
    const finished = new Promise((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), GATHER_TIMEOUT_MS);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState !== 'complete') return;
        clearTimeout(timer);
        resolve('complete');
      };
    });
    // Addresses are deliberately not recorded.
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate || !candidate.candidate) return;
      candidates.push({
        type: candidate.type,
        protocol: candidate.protocol,
        relayProtocol: candidate.relayProtocol ?? null,
        atMs: elapsed(),
      });
    };
    pc.onicecandidateerror = (e) => errors.add(`${e.errorCode} ${e.errorText}`.trim());

    pc.createDataChannel('probe');
    await pc.setLocalDescription(await pc.createOffer());
    const gathering = await finished;
    const gatherMs = elapsed();

    const match = candidates.find((c) => c.type === config.want
      && (!config.relayProtocol || !c.relayProtocol || c.relayProtocol === config.relayProtocol));
    return {
      ...base,
      result: match ? 'OK' : 'FAIL',
      candidateTypes: [...new Set(candidates.map((c) => c.type))],
      firstMatchMs: match ? match.atMs : null,
      gatherMs,
      gathering,
      candidates,
      errors: [...errors],
    };
  } catch (err) {
    return { ...base, result: 'FAIL', errors: [String(err)] };
  } finally {
    pc.close();
  }
}

function withTimeout(promise, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout`)), WS_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function testWebSocket() {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${scheme}://${location.host}/ws`);
  const samples = [];
  try {
    await withTimeout(new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = () => reject(new Error('connect failed'));
    }), 'connect');

    for (let i = 0; i < PING_COUNT; i++) {
      const reply = new Promise((resolve, reject) => {
        ws.onmessage = (e) => (e.data === String(i) ? resolve() : reject(new Error('bad echo')));
        ws.onclose = () => reject(new Error('closed'));
      });
      const sent = performance.now();
      ws.send(String(i));
      await withTimeout(reply, 'ping');
      samples.push(performance.now() - sent);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const sorted = samples.toSorted((x, y) => x - y);
    const percentile = (p) => Number(sorted[Math.ceil(p * sorted.length) - 1].toFixed(1));
    return { result: 'OK', count: sorted.length, minMs: percentile(1 / sorted.length),
      p50Ms: percentile(0.5), p95Ms: percentile(0.95) };
  } catch (err) {
    return { result: 'FAIL', count: samples.length, error: err.message };
  } finally {
    ws.close();
  }
}

function addRow(r) {
  const row = $('results').insertRow();
  const ms = (v) => (v == null ? '' : `${v} ms`);
  const cells = [
    `(${r.id}) ${r.name}`, r.result, (r.candidateTypes ?? []).join(', '), ms(r.firstMatchMs),
    r.gathering === 'timeout' ? `quá ${GATHER_TIMEOUT_MS / 1000} s` : ms(r.gatherMs),
    (r.errors ?? []).join('; '),
  ];
  for (const text of cells) row.insertCell().textContent = text;
  row.cells[1].className = { OK: 'ok', FAIL: 'fail' }[r.result] ?? '';
}

async function runAll() {
  $('results').replaceChildren();
  $('json').value = '';
  $('rtt').textContent = 'Chưa đo';

  $('status').textContent = 'Đang lấy credential…';
  const res = await fetch(`/creds?key=${encodeURIComponent($('key').value)}`);
  if (!res.ok) throw new Error(res.status === 403 ? 'SPIKE_KEY không đúng' : `HTTP ${res.status}`);
  const creds = await res.json();

  const report = {
    location: $('location').value,
    at: new Date().toISOString(),
    userAgent: navigator.userAgent,
    ice: [],
  };
  for (const config of buildConfigs(creds)) {
    $('status').textContent = `Đang thử (${config.id}) ${config.name}…`;
    const result = await testIce(config);
    report.ice.push(result);
    addRow(result);
  }

  $('status').textContent = 'Đang đo RTT qua WSS…';
  report.wss = await testWebSocket();
  const w = report.wss;
  $('rtt').textContent = w.result === 'OK'
    ? `min ${w.minMs} ms, p50 ${w.p50Ms} ms, p95 ${w.p95Ms} ms (${w.count} lần)`
    : `FAIL sau ${w.count} lần: ${w.error}`;

  $('json').value = JSON.stringify(report, null, 2);
  $('copy').disabled = false;
  $('status').textContent = 'Xong. Bấm Copy rồi dán JSON vào báo cáo.';
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('run').disabled = true;
  $('copy').disabled = true;
  try {
    await runAll();
  } catch (err) {
    $('status').textContent = `Lỗi: ${err.message}`;
  } finally {
    $('run').disabled = false;
  }
});

$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('json').value);
    $('status').textContent = 'Đã copy.';
  } catch {
    // Company policy may block the clipboard API; leave the text selected instead.
    $('json').select();
    $('status').textContent = 'Không copy tự động được. Nhấn Ctrl+C để copy phần đã chọn.';
  }
});
