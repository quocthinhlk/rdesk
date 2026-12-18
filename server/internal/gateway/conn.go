package gateway

import (
	"context"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/coder/websocket"
	"google.golang.org/protobuf/proto"

	"github.com/quocthinhlk/rdesk/server/internal/platform/clock"
	"github.com/quocthinhlk/rdesk/server/internal/platform/ratelimit"
	"github.com/quocthinhlk/rdesk/server/internal/platform/wsx"
)

// writeTimeout bounds one write to a peer. It is real time: it guards the network, not the logic.
const writeTimeout = 10 * time.Second

type outItem struct {
	data []byte
	// closing makes the writer close the connection with code once everything before it is written.
	closing bool
	code    websocket.StatusCode
	reason  string
}

// conn is one WebSocket with the discipline every connection needs: a single reader (the handler
// goroutine), a single writer goroutine fed by a bounded queue, and a deadline-free read that the
// gateway's sweeper ends by cancelling the context. A peer that cannot keep up fills the queue and
// is disconnected instead of stalling the server.
type conn struct {
	ws       *websocket.Conn
	clock    clock.Clock
	log      *slog.Logger
	endpoint string
	onClose  func(code websocket.StatusCode) // metrics, may be nil

	ctx    context.Context
	cancel context.CancelFunc
	send   chan outItem
	done   chan struct{} // closed when the writer has finished

	msgID    atomic.Uint64
	lastRecv atomic.Int64 // clock.Now().UnixNano() of the last frame from the peer
	limiter  ratelimit.Limiter

	closeOnce sync.Once
	closing   atomic.Bool
}

// newConn starts the writer. queue is the capacity of the send queue.
func newConn(parent context.Context, ws *websocket.Conn, clk clock.Clock, log *slog.Logger, endpoint string,
	queue int, lim ratelimit.Limiter, onClose func(websocket.StatusCode)) *conn {
	ctx, cancel := context.WithCancel(parent)
	c := &conn{
		ws: ws, clock: clk, log: log, endpoint: endpoint, onClose: onClose, ctx: ctx, cancel: cancel,
		send: make(chan outItem, queue), done: make(chan struct{}), limiter: lim,
	}
	c.lastRecv.Store(clk.Now().UnixNano())
	go c.writeLoop() //nolint:contextcheck // the writer outlives the request on purpose
	return c
}

func (c *conn) writeLoop() {
	defer close(c.done)
	for {
		select {
		case <-c.ctx.Done():
			_ = c.ws.CloseNow()
			return
		case it := <-c.send:
			if it.closing {
				if c.onClose != nil {
					c.onClose(it.code)
				}
				_ = c.ws.Close(it.code, it.reason) // waits up to 5 s for the peer's close frame
				c.cancel()
				return
			}
			ctx, cancel := context.WithTimeout(c.ctx, writeTimeout)
			err := c.ws.Write(ctx, websocket.MessageBinary, it.data)
			cancel()
			if err != nil {
				c.cancel()
				_ = c.ws.CloseNow()
				return
			}
		}
	}
}

// finish ends the connection once the handler is done. A close that was requested is given time
// to complete its handshake first, so the peer reads the close code instead of a dropped socket.
func (c *conn) finish() {
	if c.closing.Load() {
		select {
		case <-c.done:
			return
		case <-time.After(6 * time.Second):
		}
	}
	c.cancel()
	<-c.done
}

// Send queues a frame. When the queue is full the peer is too slow: the connection is dropped and
// Send reports false.
func (c *conn) Send(b []byte) bool {
	if c.closing.Load() {
		return false
	}
	select {
	case c.send <- outItem{data: b}:
		return true
	default:
		c.log.Warn("send queue full; dropping connection", "endpoint", c.endpoint)
		c.cancel()
		return false
	}
}

// CloseWith writes what is queued, then closes with code. It never blocks.
func (c *conn) CloseWith(code websocket.StatusCode, reason string) {
	c.closeOnce.Do(func() {
		c.closing.Store(true)
		select {
		case c.send <- outItem{closing: true, code: code, reason: reason}:
		default:
			if c.onClose != nil {
				c.onClose(code)
			}
			c.cancel() // the queue is full: no time for goodbyes
		}
	})
}

// readFrame returns the next binary frame. It fails when the connection ends, the peer closes, or
// the peer sends faster than the rate limit allows.
func (c *conn) readFrame() ([]byte, error) {
	typ, data, err := c.ws.Read(c.ctx)
	if err != nil {
		return nil, err //nolint:wrapcheck // the caller only ends the connection
	}
	c.lastRecv.Store(c.clock.Now().UnixNano())
	if typ != websocket.MessageBinary {
		c.CloseWith(wsx.CloseBadRequest, "binary frames only")
		return nil, errBadFrame
	}
	if ok, _ := c.limiter.Allow(""); !ok {
		c.CloseWith(wsx.CloseRateLimited, "rate limit")
		return nil, errRateLimited
	}
	return data, nil
}

// silentFor is how long the peer has been quiet, by the gateway's clock.
func (c *conn) silentFor() time.Duration {
	return c.clock.Now().Sub(time.Unix(0, c.lastRecv.Load()))
}

func (c *conn) nextMsgID() uint64 { return c.msgID.Add(1) }

// marshal encodes a frame message.
func marshal(m proto.Message) []byte {
	b, err := proto.Marshal(m)
	if err != nil {
		return nil // cannot happen for our own messages
	}
	return b
}
