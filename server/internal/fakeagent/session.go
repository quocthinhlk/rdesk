package fakeagent

import (
	"context"
	"errors"
	"fmt"
	"sync"

	"github.com/pion/ice/v4"
	"github.com/pion/webrtc/v4"
	"google.golang.org/protobuf/proto"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

// session is one remote-control session: a PeerConnection with a video track and the six
// DataChannels of CLAUDE.md §6.
type session struct {
	a      *Agent
	id     string
	pc     *webrtc.PeerConnection
	ctx    context.Context
	cancel context.CancelFunc

	mu         sync.Mutex
	remoteSet  bool
	pendingICE []webrtc.ICECandidateInit
	connected  bool
	ended      bool
	channels   map[string]*webrtc.DataChannel
	xfers      *transfers
}

// dataChannels is the fixed set, in creation order (docs/PROTOCOL.md 2.5).
var dataChannels = []struct {
	label     string
	ordered   bool
	retransmi *uint16
}{
	{"input-motion", false, new(uint16)},
	{"input", true, nil},
	{"cursor", false, new(uint16)},
	{"clipboard", true, nil},
	{"file", true, nil},
	{"control", true, nil},
}

func (a *Agent) onSessionRequest(ctx context.Context, req *rdeskv1.SessionRequest) {
	a.mu.Lock()
	busy := a.sess != nil
	a.mu.Unlock()
	if busy {
		a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionReject{SessionReject: &rdeskv1.SessionReject{
			SessionId: req.SessionId, Reason: rdeskv1.SessionRejectReason_SESSION_REJECT_REASON_BUSY}}})
		return
	}
	s, err := a.newSession(ctx, req)
	if err != nil {
		a.log.ErrorContext(ctx, "session setup failed", "session_id", req.SessionId, "error", err)
		a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionReject{SessionReject: &rdeskv1.SessionReject{
			SessionId: req.SessionId, Reason: rdeskv1.SessionRejectReason_SESSION_REJECT_REASON_ERROR}}})
		return
	}
	a.mu.Lock()
	a.sess = s
	a.mu.Unlock()
	a.ev.add("session", "requested", map[string]any{"session_id": req.SessionId, "ice_servers": len(req.IceServers)})
	a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionAccept{SessionAccept: &rdeskv1.SessionAccept{SessionId: req.SessionId}}})
	if err := s.offer(); err != nil {
		a.log.ErrorContext(ctx, "offer failed", "session_id", req.SessionId, "error", err)
		a.closeSession(rdeskv1.SessionEndReason_SESSION_END_REASON_ERROR, true)
	}
}

// newAPI builds a WebRTC API that offers H.264 only and also gathers loopback candidates, so two
// peers on one machine (the integration tests) can connect.
func newAPI() (*webrtc.API, error) {
	m := &webrtc.MediaEngine{}
	if err := m.RegisterCodec(webrtc.RTPCodecParameters{
		RTPCodecCapability: webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeH264, ClockRate: 90000, SDPFmtpLine: h264Fmtp},
		PayloadType:        102,
	}, webrtc.RTPCodecTypeVideo); err != nil {
		return nil, fmt.Errorf("register H.264: %w", err)
	}
	var se webrtc.SettingEngine
	se.SetIncludeLoopbackCandidate(true)
	se.SetICEMulticastDNSMode(ice.MulticastDNSModeDisabled)
	return webrtc.NewAPI(webrtc.WithMediaEngine(m), webrtc.WithSettingEngine(se)), nil
}

func (a *Agent) newSession(ctx context.Context, req *rdeskv1.SessionRequest) (*session, error) {
	api, err := newAPI()
	if err != nil {
		return nil, err
	}
	cfg := webrtc.Configuration{}
	for _, s := range req.IceServers {
		cfg.ICEServers = append(cfg.ICEServers, webrtc.ICEServer{URLs: s.Urls, Username: s.Username, Credential: s.Credential})
	}
	pc, err := api.NewPeerConnection(cfg)
	if err != nil {
		return nil, fmt.Errorf("new peer connection: %w", err)
	}
	sctx, cancel := context.WithCancel(context.WithoutCancel(ctx))
	s := &session{a: a, id: req.SessionId, pc: pc, ctx: sctx, cancel: cancel, channels: map[string]*webrtc.DataChannel{}}
	s.xfers = newTransfers(sctx, a.files, a.log)

	track, err := webrtc.NewTrackLocalStaticSample(webrtc.RTPCodecCapability{
		MimeType: webrtc.MimeTypeH264, ClockRate: 90000, SDPFmtpLine: h264Fmtp}, "video", "rdesk")
	if err != nil {
		cancel()
		_ = pc.Close()
		return nil, fmt.Errorf("new track: %w", err)
	}
	sender, err := pc.AddTrack(track)
	if err != nil {
		cancel()
		_ = pc.Close()
		return nil, fmt.Errorf("add track: %w", err)
	}
	go func() { // RTCP must be read or the interceptors stall
		buf := make([]byte, 1500)
		for {
			if _, _, err := sender.Read(buf); err != nil {
				return
			}
		}
	}()
	go func() {
		if err := playPattern(sctx, track); err != nil {
			a.log.WarnContext(sctx, "video stopped", "error", err)
		}
	}()

	for _, d := range dataChannels {
		ordered := d.ordered
		dc, err := pc.CreateDataChannel(d.label, &webrtc.DataChannelInit{Ordered: &ordered, MaxRetransmits: d.retransmi})
		if err != nil {
			cancel()
			_ = pc.Close()
			return nil, fmt.Errorf("create data channel %s: %w", d.label, err)
		}
		s.channels[d.label] = dc
		s.wire(dc) //nolint:contextcheck // pion calls the handlers without a context
	}

	pc.OnICECandidate(func(c *webrtc.ICECandidate) {
		if c == nil {
			return
		}
		init := c.ToJSON()
		sig := &rdeskv1.IceCandidate{Candidate: init.Candidate}
		if init.SDPMid != nil {
			sig.SdpMid = *init.SDPMid
		}
		if init.SDPMLineIndex != nil {
			sig.SdpMlineIndex = uint32(*init.SDPMLineIndex)
		}
		a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Signal{Signal: &rdeskv1.Signal{
			SessionId: s.id, Payload: &rdeskv1.Signal_Candidate{Candidate: sig}}}})
	})
	pc.OnConnectionStateChange(s.onState)
	return s, nil
}

// offer creates the SDP offer and sends it.
func (s *session) offer() error {
	o, err := s.pc.CreateOffer(nil)
	if err != nil {
		return fmt.Errorf("create offer: %w", err)
	}
	if err := s.pc.SetLocalDescription(o); err != nil {
		return fmt.Errorf("set local description: %w", err)
	}
	s.a.log.Debug("sending offer", "session_id", s.id, "sdp_bytes", len(o.SDP)) // the SDP itself is never logged above debug
	s.a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Signal{Signal: &rdeskv1.Signal{
		SessionId: s.id, Payload: &rdeskv1.Signal_Offer{Offer: &rdeskv1.SdpOffer{Sdp: o.SDP}}}}})
	return nil
}

// onSignal applies the viewer's answer or candidate, or restarts ICE.
func (a *Agent) onSignal(sig *rdeskv1.Signal) {
	a.mu.Lock()
	s := a.sess
	a.mu.Unlock()
	if s == nil || s.id != sig.SessionId {
		return
	}
	switch p := sig.Payload.(type) {
	case *rdeskv1.Signal_Answer:
		if err := s.pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeAnswer, SDP: p.Answer.Sdp}); err != nil {
			a.log.Warn("bad answer", "error", err)
			return
		}
		s.mu.Lock()
		s.remoteSet = true
		pending := s.pendingICE
		s.pendingICE = nil
		s.mu.Unlock()
		for _, c := range pending {
			_ = s.pc.AddICECandidate(c)
		}
	case *rdeskv1.Signal_Candidate:
		mid, idx := p.Candidate.SdpMid, uint16(p.Candidate.SdpMlineIndex) //nolint:gosec // an SDP m-line index is tiny
		init := webrtc.ICECandidateInit{Candidate: p.Candidate.Candidate, SDPMid: &mid, SDPMLineIndex: &idx}
		s.mu.Lock()
		ready := s.remoteSet
		if !ready {
			s.pendingICE = append(s.pendingICE, init)
		}
		s.mu.Unlock()
		if ready {
			_ = s.pc.AddICECandidate(init)
		}
	case *rdeskv1.Signal_IceRestartRequest:
		o, err := s.pc.CreateOffer(&webrtc.OfferOptions{ICERestart: true})
		if err == nil {
			err = s.pc.SetLocalDescription(o)
		}
		if err != nil {
			a.log.Warn("ICE restart failed", "error", err)
			return
		}
		s.mu.Lock()
		s.remoteSet = false
		s.mu.Unlock()
		a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_Signal{Signal: &rdeskv1.Signal{
			SessionId: s.id, Payload: &rdeskv1.Signal_Offer{Offer: &rdeskv1.SdpOffer{Sdp: o.SDP}}}}})
	}
}

func (s *session) onState(st webrtc.PeerConnectionState) {
	s.a.ev.add("session", "pc_"+st.String(), map[string]any{"session_id": s.id})
	switch st {
	case webrtc.PeerConnectionStateConnected:
		s.mu.Lock()
		first := !s.connected
		s.connected = true
		s.mu.Unlock()
		if first {
			s.a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionConnected{SessionConnected: &rdeskv1.SessionConnected{
				SessionId: s.id, ConnectionType: s.connectionType()}}})
		}
	case webrtc.PeerConnectionStateFailed:
		// The viewer left or ICE failed; tell the server, which ends the session.
		go s.a.closeSession(rdeskv1.SessionEndReason_SESSION_END_REASON_ERROR, true)
	}
}

// connectionType reports how the media travels, from the selected candidate pair.
func (s *session) connectionType() rdeskv1.ConnectionType {
	sctp := s.pc.SCTP()
	if sctp == nil || sctp.Transport() == nil || sctp.Transport().ICETransport() == nil {
		return rdeskv1.ConnectionType_CONNECTION_TYPE_P2P
	}
	pair, err := sctp.Transport().ICETransport().GetSelectedCandidatePair()
	if err != nil || pair == nil {
		return rdeskv1.ConnectionType_CONNECTION_TYPE_P2P
	}
	if pair.Local.Typ == webrtc.ICECandidateTypeRelay || pair.Remote.Typ == webrtc.ICECandidateTypeRelay {
		if pair.Local.Protocol == webrtc.ICEProtocolTCP {
			return rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_TCP
		}
		return rdeskv1.ConnectionType_CONNECTION_TYPE_RELAY_UDP
	}
	return rdeskv1.ConnectionType_CONNECTION_TYPE_P2P
}

// closeSession tears the current session down. notify sends SessionEnd to the server.
func (a *Agent) closeSession(reason rdeskv1.SessionEndReason, notify bool) {
	a.mu.Lock()
	s := a.sess
	a.sess = nil
	a.mu.Unlock()
	if s == nil {
		return
	}
	s.mu.Lock()
	already := s.ended
	s.ended = true
	s.mu.Unlock()
	if already {
		return
	}
	s.cancel()
	s.xfers.closeAll()
	_ = s.pc.Close()
	a.ev.add("session", "closed", map[string]any{"session_id": s.id, "reason": reason.String()})
	if notify {
		a.send(&rdeskv1.AgentFrame{Payload: &rdeskv1.AgentFrame_SessionEnd{SessionEnd: &rdeskv1.SessionEnd{SessionId: s.id, Reason: reason}}})
	}
}

// sessionID returns the id of the current session, or "".
func (a *Agent) sessionID() string {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.sess == nil {
		return ""
	}
	return a.sess.id
}

// sendOn marshals m and sends it on the named channel.
func (s *session) sendOn(label string, m proto.Message) error {
	dc := s.channels[label]
	if dc == nil || dc.ReadyState() != webrtc.DataChannelStateOpen {
		return errors.New("channel " + label + " is not open")
	}
	b, err := proto.Marshal(m)
	if err != nil {
		return fmt.Errorf("marshal: %w", err)
	}
	if len(b) > maxDCMessage {
		return errors.New("message over 64 KiB")
	}
	return dc.Send(b) //nolint:wrapcheck // callers only test for nil
}

const maxDCMessage = 64 << 10
