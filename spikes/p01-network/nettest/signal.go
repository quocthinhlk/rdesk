package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"net/http"
	"regexp"
	"sync"
	"time"

	"github.com/coder/websocket"
)

const (
	signalReadLimit    = 64 * 1024
	signalWriteTimeout = 5 * time.Second
	signalPingInterval = 20 * time.Second
	signalQueueSize    = 64
	closeReplaced      = websocket.StatusCode(4409)
)

var (
	roomPattern = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)
	// otherRole doubles as the list of valid roles.
	otherRole = map[string]string{"agent": "viewer", "viewer": "agent"}
	relayable = map[string]bool{"offer": true, "answer": true, "candidate": true}

	msgPeerJoined = []byte(`{"type":"peer-joined"}`)
	msgPeerLeft   = []byte(`{"type":"peer-left"}`)
)

type peer struct {
	conn *websocket.Conn
	send chan []byte
}

// push never blocks: a peer that cannot keep up is disconnected.
func (p *peer) push(msg []byte) {
	select {
	case p.send <- msg:
	default:
		go p.conn.CloseNow()
	}
}

// hub pairs one agent with one viewer per room and forwards SDP and ICE between them.
type hub struct {
	mu    sync.Mutex
	rooms map[string]map[string]*peer
}

func newHub() *hub { return &hub{rooms: map[string]map[string]*peer{}} }

func (h *hub) join(room, role string, p *peer) {
	h.mu.Lock()
	defer h.mu.Unlock()
	peers := h.rooms[room]
	if peers == nil {
		peers = map[string]*peer{}
		h.rooms[room] = peers
	}
	if old := peers[role]; old != nil {
		go old.conn.Close(closeReplaced, "replaced")
	}
	peers[role] = p
	if other := peers[otherRole[role]]; other != nil {
		other.push(msgPeerJoined)
		p.push(msgPeerJoined)
	}
}

func (h *hub) leave(room, role string, p *peer) {
	h.mu.Lock()
	defer h.mu.Unlock()
	peers := h.rooms[room]
	if peers[role] != p {
		return // already replaced
	}
	delete(peers, role)
	if other := peers[otherRole[role]]; other != nil {
		other.push(msgPeerLeft)
	}
	if len(peers) == 0 {
		delete(h.rooms, room)
	}
}

func (h *hub) relay(room, role string, p *peer, msg []byte) {
	h.mu.Lock()
	defer h.mu.Unlock()
	peers := h.rooms[room]
	if other := peers[otherRole[role]]; peers[role] == p && other != nil {
		other.push(msg)
	}
}

func (h *hub) handler(spikeKey string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		room, role := q.Get("room"), q.Get("role")
		if subtle.ConstantTimeCompare([]byte(q.Get("key")), []byte(spikeKey)) != 1 {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		if !roomPattern.MatchString(room) || otherRole[role] == "" {
			http.Error(w, "bad room or role", http.StatusBadRequest)
			return
		}
		conn, err := websocket.Accept(w, r, nil)
		if err != nil {
			return
		}
		defer conn.CloseNow()
		conn.SetReadLimit(signalReadLimit)

		ctx, cancel := context.WithCancel(r.Context())
		defer cancel()
		p := &peer{conn: conn, send: make(chan []byte, signalQueueSize)}
		go p.writeLoop(ctx, cancel)
		h.join(room, role, p)
		defer h.leave(room, role, p)

		for {
			_, data, err := conn.Read(ctx)
			if err != nil {
				return
			}
			var head struct {
				Type string `json:"type"`
			}
			if json.Unmarshal(data, &head) != nil || !relayable[head.Type] {
				conn.Close(websocket.StatusCode(4400), "unsupported message")
				return
			}
			h.relay(room, role, p, data)
		}
	}
}

func (p *peer) writeLoop(ctx context.Context, cancel context.CancelFunc) {
	defer cancel()
	ticker := time.NewTicker(signalPingInterval)
	defer ticker.Stop()
	for {
		var send func(context.Context) error
		select {
		case <-ctx.Done():
			return
		case msg := <-p.send:
			send = func(ctx context.Context) error { return p.conn.Write(ctx, websocket.MessageText, msg) }
		case <-ticker.C:
			send = p.conn.Ping
		}
		wctx, done := context.WithTimeout(ctx, signalWriteTimeout)
		err := send(wctx)
		done()
		if err != nil {
			return
		}
	}
}
