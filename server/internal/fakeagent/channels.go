package fakeagent

import (
	"math"
	"time"

	"github.com/pion/webrtc/v4"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

// wire attaches the behavior of one DataChannel.
func (s *session) wire(dc *webrtc.DataChannel) {
	a := s.a
	label := dc.Label()
	dc.OnOpen(func() {
		a.ev.add("session", "channel_open", map[string]any{"label": label})
		switch label {
		case "cursor":
			go s.runCursor()
		case "control":
			s.sendStatus()
			go s.runStats()
		}
	})
	dc.OnClose(func() { a.ev.add("session", "channel_close", map[string]any{"label": label}) })
	dc.OnMessage(func(msg webrtc.DataChannelMessage) {
		if len(msg.Data) > maxDCMessage {
			a.log.Warn("dropping an oversized DataChannel message", "label", label, "bytes", len(msg.Data))
			return
		}
		switch label {
		case "input", "input-motion":
			s.onInput(label, msg.Data)
		case "clipboard":
			s.onClipboard(msg.Data)
		case "file":
			var m rdeskv1.FileMessage
			if proto.Unmarshal(msg.Data, &m) == nil {
				s.xfers.handle(func(out *rdeskv1.FileMessage) {
					if err := s.sendOn("file", out); err != nil {
						a.log.Debug("file reply not sent", "error", err)
					}
				}, &m)
			}
		case "control":
			s.onControl(msg.Data)
		}
	})
}

// onInput records an input event. The log is for tests only; nothing here reaches slog.
func (s *session) onInput(label string, data []byte) {
	var e rdeskv1.InputEvent
	if proto.Unmarshal(data, &e) != nil {
		return
	}
	s.a.ev.add("input", label, &e)
}

func (s *session) onClipboard(data []byte) {
	var m rdeskv1.ClipboardMessage
	if proto.Unmarshal(data, &m) != nil {
		return
	}
	if u := m.GetUpdate(); u != nil {
		s.a.statusMu.Lock()
		s.a.clipboard = u
		s.a.statusMu.Unlock()
		s.a.ev.add("clipboard", "received", map[string]any{"seq": u.Seq, "items": len(u.Items)})
		_ = s.sendOn("clipboard", &rdeskv1.ClipboardMessage{Payload: &rdeskv1.ClipboardMessage_Ack{Ack: &rdeskv1.ClipboardAck{Seq: u.Seq}}})
	}
	if ack := m.GetAck(); ack != nil {
		s.a.ev.add("clipboard", "ack", map[string]any{"seq": ack.Seq})
	}
}

func (s *session) onControl(data []byte) {
	var m rdeskv1.ControlMessage
	if proto.Unmarshal(data, &m) != nil {
		return
	}
	a := s.a
	switch p := m.Payload.(type) {
	case *rdeskv1.ControlMessage_Ping:
		_ = s.sendOn("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_Pong{Pong: &rdeskv1.Pong{TsMs: p.Ping.TsMs}}})
	case *rdeskv1.ControlMessage_SetQuality:
		a.statusMu.Lock()
		a.quality = p.SetQuality
		a.statusMu.Unlock()
		a.ev.add("control", "set_quality", p.SetQuality)
	case *rdeskv1.ControlMessage_ResizeHint:
		a.statusMu.Lock()
		a.resize = p.ResizeHint
		a.statusMu.Unlock()
		a.ev.add("control", "resize_hint", p.ResizeHint)
	case *rdeskv1.ControlMessage_SpecialAction:
		a.ev.add("control", "special_action", p.SpecialAction)
	case *rdeskv1.ControlMessage_ActionRequest:
		a.ev.add("control", "action_request", map[string]any{"request_id": p.ActionRequest.RequestId, "action": p.ActionRequest.Action})
		_ = s.sendOn("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_ActionResult{ActionResult: &rdeskv1.ActionResult{
			RequestId: p.ActionRequest.RequestId, Ok: true, PayloadJson: "{}"}}})
	}
}

// runCursor moves a simulated cursor in a circle around the middle of the screen, 30 times a second.
func (s *session) runCursor() {
	t := time.NewTicker(time.Second / 30)
	defer t.Stop()
	var angle float64
	for {
		select {
		case <-s.ctx.Done():
			return
		case <-t.C:
			angle += 0.1
			err := s.sendOn("cursor", &rdeskv1.CursorState{
				X: float32(0.5 + 0.25*math.Cos(angle)), Y: float32(0.5 + 0.25*math.Sin(angle)), Visible: true, ShapeId: 1})
			if err != nil && s.channels["cursor"].ReadyState() != webrtc.DataChannelStateOpen {
				return
			}
		}
	}
}

// runStats reports fixed statistics every two seconds.
func (s *session) runStats() {
	t := time.NewTicker(2 * time.Second)
	defer t.Stop()
	for {
		select {
		case <-s.ctx.Done():
			return
		case <-t.C:
			_ = s.sendOn("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_StatsReport{StatsReport: &rdeskv1.StatsReport{
				CaptureFps: frameRate, EncodeMsAvg: 2, TargetBitrateKbps: 1200, Width: videoWidth, Height: videoHeight}}})
		}
	}
}

// sendStatus pushes the current AgentStatus on the control channel.
func (s *session) sendStatus() {
	s.a.statusMu.Lock()
	st := proto.Clone(s.a.status).(*rdeskv1.AgentStatus) //nolint:forcetypeassert // Clone keeps the type
	s.a.statusMu.Unlock()
	_ = s.sendOn("control", &rdeskv1.ControlMessage{Payload: &rdeskv1.ControlMessage_AgentStatus{AgentStatus: st}})
}

// setStatus stores a new AgentStatus and sends it to the viewer when a session is open.
func (a *Agent) setStatus(st *rdeskv1.AgentStatus) {
	a.statusMu.Lock()
	a.status = st
	a.statusMu.Unlock()
	a.ev.add("control", "agent_status", st)
	a.mu.Lock()
	s := a.sess
	a.mu.Unlock()
	if s != nil {
		s.sendStatus()
	}
}

// pushClipboard sends a clipboard update from the agent side.
func (a *Agent) pushClipboard(items []*rdeskv1.ClipboardItem) error {
	a.mu.Lock()
	s := a.sess
	a.mu.Unlock()
	if s == nil {
		return errNoSession
	}
	seq := a.clipboardTx.Add(1)
	return s.sendOn("clipboard", &rdeskv1.ClipboardMessage{Payload: &rdeskv1.ClipboardMessage_Update{Update: &rdeskv1.ClipboardUpdate{
		Seq: seq, Origin: rdeskv1.ClipboardOrigin_CLIPBOARD_ORIGIN_AGENT, Items: items}}})
}
