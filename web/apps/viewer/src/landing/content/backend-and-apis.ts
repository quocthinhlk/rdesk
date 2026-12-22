import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'backend-and-apis',
  modules: [
    // Module 1: HTTP
    {
      lessons: [
        {
          title: 'Requests and responses',
          minutes: 20,
          summary:
            'HTTP is a conversation made of plain text: a client sends a request, a server sends back a response. Learn to read both, line by line.',
          body: [
            {
              kind: 'p',
              text: 'Every time a browser opens a page or a phone app saves something, two programs talk to each other over **HTTP**. The client asks, the server answers, and the connection is free for the next question. Once you can read that exchange, most backend work stops feeling like magic. In this course you will build a small **notes API**, so keep that picture in mind: one program stores notes, other programs ask it for them.',
            },
            { kind: 'h', text: 'The shape of a request' },
            {
              kind: 'p',
              text: 'A request is a few lines of text. Here is what curl sends when you ask GitHub for a public user profile:',
            },
            {
              kind: 'code',
              lang: 'http',
              code: `GET /users/octocat HTTP/1.1
Host: api.github.com
User-Agent: curl/8.7.1
Accept: application/json
`,
              caption: 'A request: request line, headers, then an empty line.',
            },
            {
              kind: 'list',
              items: [
                'The **request line** holds the method (`GET`), the path (`/users/octocat`) and the protocol version.',
                'Each **header** is a `Name: value` pair that adds context: which host you mean, what formats you accept, who you are.',
                'An **empty line** ends the headers. Requests that send data, such as `POST`, put a **body** after it.',
              ],
            },
            { kind: 'h', text: 'The shape of a response' },
            {
              kind: 'p',
              text: 'The response has the same layout. The first line is the **status line** with a number that says how things went. Headers follow, then an empty line, then the body.',
            },
            {
              kind: 'code',
              lang: 'http',
              code: `HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Cache-Control: public, max-age=60

{
  "login": "octocat",
  "type": "User"
}
`,
              caption: 'A response, shortened. The real body has many more fields.',
            },
            {
              kind: 'p',
              text: 'The body can be anything: HTML, an image, JSON. The `Content-Type` header tells the client how to read it. Newer versions of HTTP (HTTP/2 and HTTP/3) send the same information in a compact binary form, but the ideas are identical: method, path, headers, status, body.',
            },
            { kind: 'h', text: 'From a URL to a request' },
            {
              kind: 'p',
              text: 'Before any of that text is sent, the client takes the URL apart. Each piece has a job:',
            },
            {
              kind: 'table',
              head: ['Part', 'In `https://api.github.com:443/users/octocat?tab=repos`', 'Used for'],
              rows: [
                ['Scheme', '`https`', 'Which protocol to speak, and whether to encrypt'],
                ['Host', '`api.github.com`', 'Looked up in DNS to find the server, then sent in the `Host` header'],
                ['Port', '`443`', 'Which door on the server; usually left out because 443 is the HTTPS default'],
                ['Path', '`/users/octocat`', 'Which resource you want, sent in the request line'],
                ['Query', '`?tab=repos`', 'Extra options, also sent in the request line'],
              ],
            },
            {
              kind: 'p',
              text: "The client then asks DNS for the server's IP address, opens a connection to it, and for `https` sets up TLS encryption so nobody in between can read or change the messages. Only then does it send the request. You rarely deal with these steps directly, but when something fails before any status code appears, one of them is usually the cause: a typo in the host, a closed port, or an expired certificate.",
            },
            {
              kind: 'p',
              text: 'HTTP is also **stateless**: the server does not remember earlier requests by itself. Anything it needs to know, such as who you are, must travel in each request, usually in a header or a cookie. You will rely on this when you add sign-in at the end of the course.',
            },
            { kind: 'h', text: 'Headers you will meet every day' },
            {
              kind: 'table',
              head: ['Header', 'Sent by', 'What it does'],
              rows: [
                ['`Host`', 'Client', 'Names the site, so one server can host many domains'],
                ['`Accept`', 'Client', 'Lists the formats the client can read'],
                ['`Content-Type`', 'Both', 'Says what format the body is in'],
                ['`Authorization`', 'Client', 'Carries credentials such as a token'],
                [
                  '`Set-Cookie` / `Cookie`',
                  'Server / Client',
                  'Stores a small value in the browser and sends it back later',
                ],
                ['`Cache-Control`', 'Both', 'Says whether and for how long a response may be reused'],
              ],
            },
            { kind: 'h', text: 'Watching a real exchange with curl' },
            {
              kind: 'p',
              text: 'curl is a command-line HTTP client that ships with macOS, most Linux systems and recent Windows. It is the fastest way to poke at an API without writing code.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Print only the body
curl -s https://api.github.com/users/octocat

# Print the status line and headers too
curl -i https://api.github.com/users/octocat

# Show everything: lines starting with > were sent, < were received
curl -v https://api.github.com/users/octocat`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'In `curl -v` output, lines starting with `*` are curl talking about the connection (DNS, TLS). Skip them at first and focus on the `>` and `<` lines.',
            },
            {
              kind: 'p',
              text: 'When you want the full reference for any header or status, the [MDN HTTP docs](https://developer.mozilla.org/en-US/docs/Web/HTTP) are the place to look.',
            },
          ],
          takeaways: [
            'A request is a method, a path, headers and an optional body.',
            'A response is a status code, headers and an optional body.',
            '`Content-Type` tells the other side how to read the body.',
            '`curl -i` and `curl -v` let you see the whole exchange.',
          ],
          exercise: {
            title: 'Read a real HTTP exchange',
            steps: [
              'Run `curl --version` to check that curl is installed.',
              'Run `curl -i https://api.github.com/users/octocat` and find the status line and the `Content-Type` header.',
              'Run the same request with `-v` and copy the request lines (those starting with `>`) into a text file called `http-notes.txt`.',
              'Ask for a user that does not exist, such as `/users/this-user-should-not-exist-12345`, and write down the status code you get.',
              'In `http-notes.txt`, label each part of one request and one response: request line, headers, body, status line.',
            ],
          },
          quiz: [
            {
              question: 'What separates the headers from the body in an HTTP message?',
              options: ['A semicolon', 'An empty line', 'The `Content-Length` header', 'A closing `</body>` tag'],
              answer: 1,
              explain: 'Headers end at the first empty line; everything after it is the body.',
            },
            {
              question: 'Which header tells the receiver what format the body is in?',
              options: ['`Accept`', '`Host`', '`Cache-Control`', '`Content-Type`'],
              answer: 3,
              explain:
                '`Content-Type` describes the body that is being sent. `Accept` only says what the client would like to receive.',
            },
          ],
        },
        {
          title: 'Methods and status codes',
          minutes: 20,
          summary:
            'The method says what you want to do; the status code says how it went. Together they make an API predictable.',
          body: [
            {
              kind: 'p',
              text: 'Two small words carry most of the meaning in HTTP: the **method** at the start of a request and the **status code** at the start of a response. If you pick them well, people can guess how your API behaves before they read any documentation.',
            },
            { kind: 'h', text: 'The methods you need' },
            {
              kind: 'table',
              head: ['Method', 'Typical use', 'Safe', 'Idempotent'],
              rows: [
                ['`GET`', 'Read a resource or a list', 'Yes', 'Yes'],
                ['`POST`', 'Create something new, or trigger an action', 'No', 'No'],
                ['`PUT`', 'Replace a resource with the body you send', 'No', 'Yes'],
                ['`PATCH`', 'Change some fields of a resource', 'No', 'Not guaranteed'],
                ['`DELETE`', 'Remove a resource', 'No', 'Yes'],
              ],
            },
            {
              kind: 'list',
              items: [
                '**Safe** means the request should not change anything on the server. Browsers, caches and crawlers rely on `GET` being safe.',
                '**Idempotent** means sending the same request twice leaves the server in the same state as sending it once. Deleting note 7 twice still leaves note 7 deleted.',
                'Idempotency matters because networks fail. A client can safely retry an idempotent request after a timeout; retrying a `POST` may create a duplicate.',
              ],
            },
            { kind: 'h', text: 'Status codes by family' },
            {
              kind: 'p',
              text: 'Status codes are three-digit numbers grouped by their first digit. Clients often look only at that first digit, so getting the family right matters more than picking the perfect number.',
            },
            {
              kind: 'table',
              head: ['Family', 'Meaning', 'Common codes'],
              rows: [
                ['1xx', 'Informational', 'Rare in APIs'],
                ['2xx', 'Success', '`200 OK`, `201 Created`, `204 No Content`'],
                ['3xx', 'Go somewhere else', '`301 Moved Permanently`, `304 Not Modified`'],
                ['4xx', 'The client made a mistake', '`400`, `401`, `403`, `404`, `409`, `422`, `429`'],
                ['5xx', 'The server failed', '`500 Internal Server Error`, `503 Service Unavailable`'],
              ],
            },
            { kind: 'h', text: 'Headers that travel with status codes' },
            {
              kind: 'p',
              text: 'Some status codes are only half a message without a header next to them. Good clients look for these, so add them when you send the code:',
            },
            {
              kind: 'list',
              items: [
                '`201 Created` and `3xx` redirects come with `Location`, the URL of the new or moved resource.',
                '`405 Method Not Allowed` comes with `Allow`, listing the methods that do work on that path.',
                '`401 Unauthorized` should come with `WWW-Authenticate`, saying how to sign in.',
                '`429 Too Many Requests` and `503 Service Unavailable` may come with `Retry-After`, telling the client how many seconds to wait.',
              ],
            },
            {
              kind: 'p',
              text: 'Think about who reads your status codes. A mobile app decides whether to show "Try again" or "Fix this field". A load balancer decides whether a server is healthy. A cache decides whether to store a response. Each makes that choice from the number alone, long before anyone reads the body.',
            },
            { kind: 'h', text: 'Choosing the right code' },
            {
              kind: 'list',
              items: [
                '`201 Created` after a `POST` that made a note, ideally with a `Location` header pointing at it.',
                '`204 No Content` after a successful `DELETE` with nothing to return.',
                '`400 Bad Request` when the body is not valid JSON; `422 Unprocessable Content` when the JSON is fine but a field is wrong (an empty title).',
                '`401 Unauthorized` means "I do not know who you are" (not signed in). `403 Forbidden` means "I know who you are, and you may not do this".',
                '`404 Not Found` when the note does not exist, `409 Conflict` when the request clashes with the current state (an email already taken).',
                '`500` is for bugs and outages. Never use it for bad input, because it tells the client that retrying later might help.',
              ],
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Print only the status code of a response
curl -s -o /dev/null -w '%{http_code}\\n' https://api.github.com/users/octocat

# Send other methods with -X (these target the notes API you will build)
curl -i -X DELETE http://localhost:8080/notes/7
curl -i -X PATCH http://localhost:8080/notes/7 \\
  -H 'Content-Type: application/json' \\
  -d '{"title":"Buy oat milk"}'`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never return `200 OK` with an error message inside the body. Monitoring, caches and client libraries all trust the status code, so a hidden error looks like a success to them.',
            },
          ],
          takeaways: [
            'Use `GET` to read, `POST` to create, `PUT`/`PATCH` to change and `DELETE` to remove.',
            '`GET` must be safe; `PUT` and `DELETE` should be idempotent so they can be retried.',
            '4xx means the client should change the request; 5xx means the server failed.',
            '`401` is "not signed in", `403` is "signed in but not allowed".',
          ],
          exercise: {
            title: 'Collect status codes from a public API',
            steps: [
              "Use `curl -s -o /dev/null -w '%{http_code}\\n'` on `https://api.github.com/users/octocat` and note the code.",
              'Request a user that does not exist and note the code.',
              'Send `curl -i -X DELETE https://api.github.com/users/octocat` without signing in and note the code and the message in the body.',
              'For each result, write one sentence in `http-notes.txt` explaining why the server chose that code.',
              'Sketch the methods and paths a notes API would need to list, read, create, change and delete notes.',
            ],
          },
          quiz: [
            {
              question: 'A client sends a valid JSON body, but the `title` field is empty. Which response fits best?',
              options: [
                '`500 Internal Server Error`',
                '`422 Unprocessable Content`',
                '`200 OK` with an error message',
                '`301 Moved Permanently`',
              ],
              answer: 1,
              explain:
                'The JSON parsed fine but a field broke a rule, which is exactly what 422 describes. A 500 would wrongly blame the server.',
            },
            {
              question: 'Which method is idempotent?',
              options: ['`DELETE`', '`POST`', 'Neither', 'Both'],
              answer: 0,
              explain:
                'Deleting the same resource twice leaves the same state as deleting it once. Two identical `POST` requests can create two records.',
            },
          ],
        },
        {
          title: 'JSON APIs and REST',
          minutes: 25,
          summary:
            'Most web APIs send JSON and organize their URLs around resources. Learn the conventions and design the notes API you will build.',
          body: [
            {
              kind: 'p',
              text: 'An API is a promise: "send me this, and I will send you that". **JSON** is the usual format for the data, and **REST** is a style for arranging URLs and methods so the promise is easy to guess. You do not need to follow REST strictly, but its habits make APIs pleasant to use.',
            },
            { kind: 'h', text: 'JSON in five minutes' },
            {
              kind: 'p',
              text: 'JSON has six kinds of values: objects (`{}`), arrays (`[]`), strings in double quotes, numbers, `true`/`false`, and `null`. Keys are always double-quoted strings. There are no comments and no trailing commas.',
            },
            {
              kind: 'code',
              lang: 'json',
              code: `{
  "id": 7,
  "title": "Buy milk",
  "body": "2 liters, the green one",
  "done": false,
  "tags": ["shopping", "home"],
  "due": null
}`,
              caption: 'One note as JSON.',
            },
            { kind: 'h', text: 'Resources and URLs' },
            {
              kind: 'p',
              text: 'REST treats your data as **resources** with addresses. A collection lives at a plural noun (`/notes`) and one item lives under it (`/notes/7`). The method, not the URL, says what to do, so you never need paths like `/getNote` or `/deleteNote`.',
            },
            {
              kind: 'table',
              head: ['Request', 'Action', 'Success response'],
              rows: [
                ['`GET /notes`', 'List notes', '`200` with a JSON array'],
                ['`POST /notes`', 'Create a note', '`201` with the new note'],
                ['`GET /notes/{id}`', 'Read one note', '`200` with the note, or `404`'],
                ['`PATCH /notes/{id}`', 'Change some fields', '`200` with the updated note'],
                ['`DELETE /notes/{id}`', 'Delete a note', '`204` with no body'],
              ],
            },
            {
              kind: 'list',
              items: [
                'Use query strings to filter or page a list: `GET /notes?tag=home&limit=20`.',
                "Nest only when the parent is part of the meaning: `GET /users/42/notes` for one user's notes.",
                'Put a version in the path (`/v1/notes`) or plan another way to change the API without breaking old clients.',
              ],
            },
            { kind: 'h', text: 'Lists, paging and filtering' },
            {
              kind: 'p',
              text: 'A list endpoint that returns every note works for ten notes and breaks at a hundred thousand. Design paging in from the start, even if you only have a few rows today. Two common styles:',
            },
            {
              kind: 'list',
              items: [
                '**Offset paging**: `GET /notes?limit=20&offset=40`. Easy to build, but slow on large tables and it can skip or repeat items when rows are added between pages.',
                '**Cursor paging**: `GET /notes?limit=20&after=8812`. The client passes the last ID it saw, and the server returns the next items after it. Stable and fast, which is why many large APIs use it.',
              ],
            },
            {
              kind: 'code',
              lang: 'json',
              code: `{
  "items": [
    { "id": 8813, "title": "Call Sam", "body": "" },
    { "id": 8814, "title": "Book dentist", "body": "Before Friday" }
  ],
  "next_after": 8814
}`,
              caption: 'Wrapping the array in an object leaves room to add fields such as the next cursor later.',
            },
            {
              kind: 'p',
              text: 'Keep names consistent across the whole API: pick `snake_case` or `camelCase` for keys, one date format (ISO 8601, such as `"2026-01-15T09:30:00Z"`), and one way to spell IDs. Clients copy your patterns, so a little care here saves everyone time.',
            },
            { kind: 'h', text: 'Sending JSON with curl' },
            {
              kind: 'code',
              lang: 'bash',
              code: `curl -i -X POST http://localhost:8080/notes \\
  -H 'Content-Type: application/json' \\
  -d '{"title":"Buy milk","body":"2 liters"}'`,
            },
            {
              kind: 'code',
              lang: 'http',
              code: `HTTP/1.1 201 Created
Content-Type: application/json
Location: /notes/8

{"id":8,"title":"Buy milk","body":"2 liters"}`,
              caption: 'What a well-behaved API answers.',
            },
            { kind: 'h', text: 'Errors are part of the design' },
            {
              kind: 'p',
              text: 'Decide early how errors look, and use the same shape everywhere. A widely used standard is **problem details** (RFC 9457), served with `Content-Type: application/problem+json`:',
            },
            {
              kind: 'code',
              lang: 'json',
              code: `{
  "title": "Invalid note",
  "status": 422,
  "errors": { "title": "is required" }
}`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Pipe responses into `jq` (a small JSON tool you can install with your package manager) to pretty-print them: `curl -s https://api.github.com/users/octocat | jq .login`.',
            },
          ],
          takeaways: [
            'JSON keys and strings use double quotes; there are no comments or trailing commas.',
            'Name resources with nouns (`/notes`, `/notes/7`) and let the method carry the action.',
            'Return the status code that matches the outcome, and the created object after a `POST`.',
            'Pick one error format and use it for every error.',
          ],
          exercise: {
            title: 'Explore a public API with curl (module project)',
            steps: [
              'List the public repositories of a user: `curl -s https://api.github.com/users/octocat/repos`.',
              'Use `jq` (or your eyes) to find the `name` and `html_url` of the first repository.',
              'Read one repository with `GET /repos/{owner}/{repo}` and note which fields are objects, arrays, strings, numbers and booleans.',
              'Trigger two different errors (a missing resource, and a `DELETE` you are not allowed to make) and record the status codes and body shapes.',
              'Write a one-page design for your notes API: the table of requests and responses, one sample note and one sample error.',
            ],
          },
          quiz: [
            {
              question: 'Which URL fits REST conventions for deleting note 12?',
              options: ['`POST /deleteNote?id=12`', '`GET /notes/12/delete`', '`DELETE /notes/12`'],
              answer: 2,
              explain: 'The URL names the resource and the `DELETE` method says what to do with it.',
            },
            {
              question: 'Which of these is valid JSON?',
              options: [
                "`{'title': 'Buy milk'}`",
                '`{"title": "Buy milk"}`',
                '`{title: "Buy milk",}`',
                '`{"title": "Buy milk" // todo}`',
              ],
              answer: 1,
              explain: 'JSON needs double-quoted keys and strings, and allows neither trailing commas nor comments.',
            },
          ],
        },
      ],
    },

    // Module 2: A server in Go
    {
      lessons: [
        {
          title: 'Go basics',
          minutes: 30,
          summary:
            'Just enough Go to write a web server: modules, types, structs, slices, maps, functions and error values.',
          body: [
            {
              kind: 'p',
              text: 'Go is a small, compiled language that is popular for servers because it is fast, has a strong standard library for HTTP and JSON, and builds into a single file you can copy to a machine. You will use only the standard library for the notes API. Install Go from the official site, then check it with `go version`; the routing in the next lesson needs **Go 1.22 or newer**.',
            },
            { kind: 'h', text: 'A project and a first program' },
            {
              kind: 'code',
              lang: 'bash',
              code: `mkdir notes-api && cd notes-api
go mod init example.com/notes-api   # creates go.mod
go run .                            # compiles and runs the package in this folder`,
            },
            {
              kind: 'p',
              text: 'Every Go file starts with a `package` line. The program starts in `func main()` inside `package main`. Imports list the packages you use, and the compiler refuses to build if you import something you do not use.',
            },
            { kind: 'h', text: 'Types, structs, slices and maps' },
            {
              kind: 'code',
              lang: 'go',
              code: `package main

import (
	"errors"
	"fmt"
	"strings"
)

// Note groups related fields into one type.
type Note struct {
	ID    int
	Title string
	Body  string
}

// newNote returns a value and an error, a pattern you will see everywhere in Go.
func newNote(id int, title, body string) (Note, error) {
	title = strings.TrimSpace(title)
	if title == "" {
		return Note{}, errors.New("title is required")
	}
	return Note{ID: id, Title: title, Body: body}, nil
}

func main() {
	titles := []string{"Buy milk", "   ", "Call Sam"} // a slice
	notes := map[int]Note{}                           // a map from ID to Note

	for i, t := range titles {
		n, err := newNote(i+1, t, "")
		if err != nil {
			fmt.Println("skipped:", err)
			continue
		}
		notes[n.ID] = n
	}

	fmt.Println(len(notes), "notes")
	fmt.Println(notes[1].Title)
}`,
              caption: 'main.go: prints "skipped: title is required", "2 notes" and "Buy milk".',
            },
            {
              kind: 'list',
              items: [
                '`x := value` declares a variable and infers its type. Use `var x int` when you want the zero value.',
                'Every type has a **zero value**: `0`, `""`, `false`, or `nil` for maps, slices and pointers. `Note{}` is a note with all fields zeroed.',
                'A **slice** (`[]string`) is a growable list; add with `append`. A **map** (`map[int]Note`) looks values up by key. Map iteration order is random on purpose.',
                'Names that start with a capital letter (`Note`, `Title`) are **exported**, which means other packages, including `encoding/json`, can see them.',
              ],
            },
            { kind: 'h', text: 'Errors are values' },
            {
              kind: 'p',
              text: 'Go has no exceptions for normal failures. A function that can fail returns an `error` as its last result, and the caller checks it right away with `if err != nil`. It looks repetitive at first, but you always see where things can go wrong.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `n, err := strconv.Atoi("42x")
if err != nil {
	return fmt.Errorf("parse note id: %w", err) // wrap with context, keep the cause
}`,
            },
            { kind: 'h', text: 'Control flow and defer' },
            {
              kind: 'p',
              text: 'Go has one loop keyword, `for`, which covers every kind of loop. `if` and `switch` need no parentheses, and `switch` cases do not fall through. `defer` schedules a call to run when the surrounding function returns, which is how Go makes sure files are closed and locks are released, even on an early return.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `for i := 0; i < 3; i++ { /* counted loop */ }
for len(queue) > 0 { /* while-style loop */ }
for _, n := range notes { /* over a slice or map */ }

switch {
case len(title) == 0:
	fmt.Println("empty")
case len(title) > 200:
	fmt.Println("too long")
default:
	fmt.Println("ok")
}

f, err := os.Open("notes.txt")
if err != nil {
	return err
}
defer f.Close() // runs when the function returns`,
            },
            { kind: 'h', text: 'Methods and pointers' },
            {
              kind: 'code',
              lang: 'go',
              code: `type Counter struct{ n int }

// A pointer receiver (*Counter) lets the method change the value it is called on.
func (c *Counter) Inc() { c.n++ }

func main() {
	var c Counter
	c.Inc()
	c.Inc()
	fmt.Println(c.n) // 2
}`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Run `gofmt -w .` (or let your editor do it on save). Go code has one standard layout, so you never argue about formatting. [A Tour of Go](https://go.dev/tour/) is the best place to practise the language in your browser.',
            },
          ],
          takeaways: [
            '`go mod init` starts a project and `go run .` runs it.',
            'Structs group fields; slices are lists; maps look up by key.',
            'Functions that can fail return an `error` last, and you check it immediately.',
            'Capitalised names are exported and visible to other packages.',
          ],
          exercise: {
            title: 'Model notes in plain Go',
            steps: [
              'Create the `notes-api` folder and run `go mod init example.com/notes-api`.',
              'Type in the `main.go` program above and run it with `go run .`.',
              'Add a `Done bool` field to `Note` and a function `markDone(notes map[int]Note, id int) error` that returns an error when the ID is missing.',
              'Call `markDone` for an existing and a missing ID, and print the results.',
              'Run `gofmt -l .` and make sure it prints nothing.',
            ],
          },
          quiz: [
            {
              question: 'What is the zero value of a `string` in Go?',
              options: ['`nil`', '`""` (the empty string)', '`"0"`', 'It has no zero value'],
              answer: 1,
              explain: 'Every Go type has a zero value; for strings it is the empty string.',
            },
            {
              question: 'Why must struct fields start with a capital letter to appear in JSON output?',
              options: [
                'JSON keys must be capitalised',
                'Go only compiles capitalised fields',
                '`encoding/json` lives in another package and can only see exported fields',
              ],
              answer: 2,
              explain:
                'Lowercase names are private to their package, so the json package cannot read them. Struct tags can still rename the JSON key.',
            },
          ],
        },
        {
          title: 'Handlers and routing',
          minutes: 30,
          summary:
            'Use `net/http` to route requests by method and path, read path values, and answer with JSON. You will have a working in-memory notes API by the end.',
          body: [
            {
              kind: 'p',
              text: 'A web server in Go is a set of **handlers**: functions that receive the request and write the response. A **router** (Go calls it a `ServeMux`) picks which handler runs for each request. Since Go 1.22 the standard router understands methods and path variables, so you do not need a third-party framework.',
            },
            { kind: 'h', text: 'A handler and a route' },
            {
              kind: 'code',
              lang: 'go',
              code: `mux := http.NewServeMux()

mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
	w.Write([]byte("ok"))
})

log.Fatal(http.ListenAndServe(":8080", mux))`,
            },
            {
              kind: 'list',
              items: [
                '`w http.ResponseWriter` is where you write headers, the status and the body.',
                '`r *http.Request` holds the method, URL, headers and body of the request.',
                'The pattern `"GET /notes/{id}"` matches only `GET` (and `HEAD`) on that path. `r.PathValue("id")` returns the text in the `{id}` slot.',
                'If the path matches but the method does not, the mux answers `405 Method Not Allowed` for you.',
              ],
            },
            { kind: 'h', text: 'How patterns match' },
            {
              kind: 'table',
              head: ['Pattern', 'Matches', 'Does not match'],
              rows: [
                ['`GET /notes`', '`GET /notes`', '`GET /notes/7`, `POST /notes`'],
                ['`GET /notes/{id}`', '`GET /notes/7`, `GET /notes/abc`', '`GET /notes/7/tags`'],
                [
                  '`/static/`',
                  'Any method on `/static/` and everything below it',
                  '`/static` without the slash (it redirects)',
                ],
                ['`GET /{$}`', 'Only `GET /`', '`GET /anything-else`'],
              ],
            },
            {
              kind: 'p',
              text: 'When two patterns match the same request, the **more specific** one wins, so `GET /notes/new` beats `GET /notes/{id}` for the path `/notes/new`. Wildcards match one path segment; `{id}` will happily match `abc`, which is why the handler must still check that the value is a number. A trailing `/` in a pattern matches a whole subtree, so be careful with `"/"` on its own: it catches every request no other pattern handled.',
            },
            { kind: 'h', text: 'A store that is safe to share' },
            {
              kind: 'p',
              text: 'The server handles requests concurrently, so two handlers may touch the notes map at the same moment. A `sync.Mutex` makes them take turns.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `type Note struct {
	ID    int    \`json:"id"\`
	Title string \`json:"title"\`
	Body  string \`json:"body"\`
}

type Store struct {
	mu     sync.Mutex
	nextID int
	notes  map[int]Note
}

func NewStore() *Store {
	return &Store{nextID: 1, notes: map[int]Note{}}
}

func (s *Store) Add(title, body string) Note {
	s.mu.Lock()
	defer s.mu.Unlock()
	n := Note{ID: s.nextID, Title: title, Body: body}
	s.notes[n.ID] = n
	s.nextID++
	return n
}

func (s *Store) Get(id int) (Note, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	n, ok := s.notes[id]
	return n, ok
}

func (s *Store) List() []Note {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]Note, 0, len(s.notes))
	for _, n := range s.notes {
		out = append(out, n)
	}
	slices.SortFunc(out, func(a, b Note) int { return a.ID - b.ID })
	return out
}`,
              caption: 'store.go. The struct tags rename fields in JSON: `ID` becomes `"id"`.',
            },
            { kind: 'h', text: 'The handlers' },
            {
              kind: 'code',
              lang: 'go',
              code: `func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func newServer(store *Store) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /notes", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, store.List())
	})

	mux.HandleFunc("GET /notes/{id}", func(w http.ResponseWriter, r *http.Request) {
		id, err := strconv.Atoi(r.PathValue("id"))
		if err != nil {
			http.Error(w, "id must be a number", http.StatusBadRequest)
			return
		}
		n, ok := store.Get(id)
		if !ok {
			http.NotFound(w, r)
			return
		}
		writeJSON(w, http.StatusOK, n)
	})

	mux.HandleFunc("POST /notes", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Title string \`json:"title"\`
			Body  string \`json:"body"\`
		}
		if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
			http.Error(w, "body must be JSON", http.StatusBadRequest)
			return
		}
		n := store.Add(in.Title, in.Body)
		w.Header().Set("Location", fmt.Sprintf("/notes/%d", n.ID))
		writeJSON(w, http.StatusCreated, n)
	})

	return mux
}

func main() {
	log.Println("listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", newServer(NewStore())))
}`,
              caption:
                'main.go. Imports: encoding/json, fmt, log, net/http, slices, strconv and sync (across both files).',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Set headers **before** calling `WriteHeader` or writing the body. Once the status line is sent, later header changes are silently ignored.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `go run .
# in a second terminal:
curl -i -X POST localhost:8080/notes -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
curl -s localhost:8080/notes
curl -i localhost:8080/notes/99`,
            },
          ],
          takeaways: [
            'A handler is a function of `(http.ResponseWriter, *http.Request)`.',
            'Go 1.22+ patterns like `"GET /notes/{id}"` route by method and path; read slots with `r.PathValue`.',
            'Protect shared data with a `sync.Mutex`, because requests run concurrently.',
            'Set headers first, then the status, then write the body.',
          ],
          exercise: {
            title: 'Grow the in-memory notes API',
            steps: [
              'Put the store and handlers into your `notes-api` project and run it with `go run .`.',
              'Create three notes with curl and list them.',
              'Add `Delete(id int) bool` to the store and a `DELETE /notes/{id}` route that answers `204` or `404`.',
              'Add `PATCH /notes/{id}` that changes the title and body and returns the updated note.',
              'Call each route with curl and check every status code with `-i`.',
            ],
          },
          quiz: [
            {
              question: 'How do you read the `{id}` part of the pattern `"GET /notes/{id}"` inside the handler?',
              options: ['`r.URL.Query().Get("id")`', '`r.PathValue("id")`', '`r.Header.Get("id")`', '`mux.Var("id")`'],
              answer: 1,
              explain: '`PathValue` returns the text matched by a named wildcard in the route pattern.',
            },
            {
              question: 'Why does the store use a `sync.Mutex`?',
              options: [
                'Go maps are not safe for concurrent writes, and handlers run at the same time',
                'It makes the map faster',
                'JSON encoding requires it',
              ],
              answer: 0,
              explain:
                'The HTTP server runs each request in its own goroutine. Without the lock, concurrent map access can crash the program.',
            },
          ],
        },
        {
          title: 'Validation and errors',
          minutes: 25,
          summary:
            'Never trust input. Limit what you read, check every field, and answer with clear, consistent error responses.',
          body: [
            {
              kind: 'p',
              text: 'Your notes API currently accepts anything: an empty title, a 50 MB body, a field called `titel` that it quietly ignores. Real clients make mistakes and some send garbage on purpose. Validation turns those cases into clear 4xx responses instead of bad data or crashes.',
            },
            { kind: 'h', text: 'Read the body carefully' },
            {
              kind: 'code',
              lang: 'go',
              code: `func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // at most 1 MiB
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields() // "titel" becomes an error, not a silent no-op
	return dec.Decode(dst)
}`,
            },
            { kind: 'h', text: 'Check every field' },
            {
              kind: 'p',
              text: 'Keep the rules next to the input type, and collect all problems at once so the client can fix them in one go.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `type noteInput struct {
	Title string \`json:"title"\`
	Body  string \`json:"body"\`
}

func (in *noteInput) validate() map[string]string {
	errs := map[string]string{}
	in.Title = strings.TrimSpace(in.Title)
	switch {
	case in.Title == "":
		errs["title"] = "is required"
	case utf8.RuneCountInString(in.Title) > 200:
		errs["title"] = "must be at most 200 characters"
	}
	if utf8.RuneCountInString(in.Body) > 10000 {
		errs["body"] = "must be at most 10000 characters"
	}
	return errs
}`,
              caption: '`utf8.RuneCountInString` counts characters, not bytes, so "café" has length 4.',
            },
            { kind: 'h', text: 'One error shape for the whole API' },
            {
              kind: 'code',
              lang: 'go',
              code: `type problem struct {
	Title  string            \`json:"title"\`
	Status int               \`json:"status"\`
	Detail string            \`json:"detail,omitempty"\`
	Errors map[string]string \`json:"errors,omitempty"\`
}

func writeProblem(w http.ResponseWriter, p problem) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(p.Status)
	json.NewEncoder(w).Encode(p)
}

func (h *handlers) createNote(w http.ResponseWriter, r *http.Request) {
	var in noteInput
	if err := decodeJSON(w, r, &in); err != nil {
		writeProblem(w, problem{Title: "Invalid JSON", Status: http.StatusBadRequest, Detail: err.Error()})
		return
	}
	if errs := in.validate(); len(errs) > 0 {
		writeProblem(w, problem{Title: "Invalid note", Status: http.StatusUnprocessableEntity, Errors: errs})
		return
	}
	n := h.store.Add(in.Title, in.Body)
	w.Header().Set("Location", fmt.Sprintf("/notes/%d", n.ID))
	writeJSON(w, http.StatusCreated, n)
}`,
            },
            {
              kind: 'p',
              text: 'Here `handlers` is a small struct holding the store (`type handlers struct{ store *Store }`), and you register the method with `mux.HandleFunc("POST /notes", h.createNote)`. Methods keep each handler short and testable.',
            },
            { kind: 'h', text: 'Poke at the edges' },
            {
              kind: 'p',
              text: 'Validation code is only as good as the cases you try. Send the requests a careless or hostile client would send and read each answer:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Empty title -> 422 with errors.title
curl -i -X POST localhost:8080/notes -H 'Content-Type: application/json' -d '{"title":"  "}'

# Broken JSON -> 400
curl -i -X POST localhost:8080/notes -H 'Content-Type: application/json' -d '{"title":'

# Typo in a field name -> 400 (unknown field "titel")
curl -i -X POST localhost:8080/notes -H 'Content-Type: application/json' -d '{"titel":"Buy milk"}'

# A body over 1 MiB -> 400 (the decoder stops reading at the limit)
{ printf '{"title":"'; head -c 2000000 /dev/zero | tr '\\0' 'a'; printf '"}'; } |
  curl -i -X POST localhost:8080/notes \\
  -H 'Content-Type: application/json' --data-binary @-`,
            },
            {
              kind: 'p',
              text: 'Also decide what you **normalise** rather than reject. Trimming spaces around a title is friendly; silently cutting a long title in half is not. Whatever you choose, apply the same rules in `POST` and `PATCH`, ideally by calling the same `validate` method from both.',
            },
            { kind: 'h', text: 'Expected errors and unexpected ones' },
            {
              kind: 'list',
              items: [
                '**Expected** errors come from the client: bad JSON, a missing note, a rule broken. Answer with a 4xx and a helpful message.',
                '**Unexpected** errors are bugs or outages: the database is down, a file is missing. Log the details on the server and answer with a plain `500` that reveals nothing internal.',
                'Never echo stack traces, SQL or file paths to the client. They help attackers more than users.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Validate on the server even if the web form already validates. Anyone can call your API with curl and skip the form entirely.',
            },
          ],
          takeaways: [
            'Limit the body size with `http.MaxBytesReader` before decoding.',
            'Reject unknown fields and check every rule, collecting all problems at once.',
            'Use one error shape (such as problem details) for every error.',
            'Show clients what they can fix; keep internal details in your logs.',
          ],
          exercise: {
            title: 'Finish the in-memory notes API (module project)',
            steps: [
              'Add `decodeJSON`, `noteInput.validate` and `writeProblem` to your project.',
              'Use them in `POST /notes` and `PATCH /notes/{id}`, and return problem details for bad IDs and missing notes too.',
              'Send an empty title, a 201-character title, invalid JSON and an unknown field with curl, and check each status code and body.',
              'Add a `GET /health` route that returns `ok`, for later use in deployment.',
              'Write a short `README.md` listing every route, its body and its possible status codes.',
            ],
          },
          quiz: [
            {
              question: 'What does `dec.DisallowUnknownFields()` change?',
              options: [
                'It removes unknown fields from the output',
                'It makes decoding fail when the JSON has a field the struct does not have',
                'It lowercases all field names',
              ],
              answer: 1,
              explain:
                'By default Go ignores extra fields. With this option a typo like `titel` becomes a clear error.',
            },
            {
              question: 'The database is unreachable while creating a note. What should the client receive?',
              options: [
                'A `400` with the database error message',
                'A `200` with an empty note',
                'A `422` listing the fields',
                'A generic `500`, while the details go to the server log',
              ],
              answer: 3,
              explain:
                "It is not the client's fault, so it is a 5xx. Internal details belong in the logs, not in the response.",
            },
          ],
        },
      ],
    },

    // Module 3: Databases
    {
      lessons: [
        {
          title: 'Tables and relations',
          minutes: 25,
          summary:
            'A relational database stores data in tables that point at each other. Design the tables for users and notes in PostgreSQL.',
          body: [
            {
              kind: 'p',
              text: 'An in-memory map forgets everything when the server stops. A database keeps data on disk, lets many servers share it, and enforces rules even when your code has a bug. **PostgreSQL** is a free, reliable relational database used by companies of every size, and it is what you will use here.',
            },
            { kind: 'h', text: 'Run PostgreSQL locally' },
            {
              kind: 'p',
              text: 'The simplest way is Docker. If you prefer, install PostgreSQL with your package manager instead; the SQL is the same.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `docker run --name notes-db -e POSTGRES_PASSWORD=dev -p 5432:5432 -d postgres:17

# Open an interactive SQL shell inside the container
docker exec -it notes-db psql -U postgres`,
            },
            { kind: 'h', text: 'Tables, columns and keys' },
            {
              kind: 'p',
              text: 'A **table** is like a spreadsheet with strict rules: every **column** has a type, and every **row** is one record. A **primary key** identifies each row. A **foreign key** is a column that points at a row in another table, which is how tables relate.',
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `CREATE TABLE users (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email      text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notes (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    body       text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);`,
            },
            {
              kind: 'list',
              items: [
                '`GENERATED ALWAYS AS IDENTITY` makes PostgreSQL pick the next ID for you.',
                '`NOT NULL`, `UNIQUE` and `CHECK` are **constraints**: the database refuses rows that break them, even if your code forgets to check.',
                "`REFERENCES users (id)` is the foreign key. You cannot insert a note for a user that does not exist, and `ON DELETE CASCADE` removes a user's notes along with the user.",
              ],
            },
            {
              kind: 'table',
              head: ['Type', 'Use it for'],
              rows: [
                ['`bigint`', 'IDs and counts'],
                ['`text`', 'Strings of any length'],
                ['`boolean`', 'Yes/no flags'],
                ['`timestamptz`', 'Moments in time (stored in UTC)'],
                ['`numeric`', 'Money and other exact decimals'],
                ['`jsonb`', 'Flexible JSON data you rarely query by field'],
              ],
            },
            { kind: 'h', text: 'Store each fact once' },
            {
              kind: 'p',
              text: "A good schema keeps every fact in exactly one place. If each note row also held the author's email, changing an email would mean updating every note, and missing one would leave your data contradicting itself. Instead, notes store only `user_id`, and you **join** to `users` when you need the email. This idea is called **normalisation**.",
            },
            {
              kind: 'p',
              text: 'Ask two questions about every column: "Does this describe the thing in this row, and only this thing?" and "If it changes, how many rows must I update?" If the answer to the second is "more than one", it probably belongs in its own table.',
            },
            { kind: 'h', text: 'Kinds of relations' },
            {
              kind: 'list',
              items: [
                '**One-to-many**: one user has many notes. Put the foreign key (`user_id`) on the "many" side.',
                '**Many-to-many**: a note has many tags and a tag is on many notes. Add a **join table** with two foreign keys.',
                '**One-to-one**: rare; usually just extra columns on the same table.',
              ],
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `CREATE TABLE tags (
    id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE
);

CREATE TABLE note_tags (
    note_id bigint NOT NULL REFERENCES notes (id) ON DELETE CASCADE,
    tag_id  bigint NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
    PRIMARY KEY (note_id, tag_id)
);`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'In `psql`, `\\dt` lists tables and `\\d notes` describes one. The [PostgreSQL tutorial](https://www.postgresql.org/docs/current/tutorial.html) walks through these basics with more examples.',
            },
          ],
          takeaways: [
            'Tables have typed columns; each row is one record with a primary key.',
            'Foreign keys link tables and stop orphaned rows.',
            'Constraints protect your data even when application code has bugs.',
            'One-to-many uses a foreign key; many-to-many uses a join table.',
          ],
          exercise: {
            title: 'Design the notes schema',
            steps: [
              'Start PostgreSQL with Docker and open `psql`.',
              'Create the `users`, `notes`, `tags` and `note_tags` tables.',
              'Insert one user and two notes for that user with `INSERT INTO`.',
              'Try to insert a note with an empty title and one for a user ID that does not exist; read both error messages.',
              'Save your `CREATE TABLE` statements in a file called `schema.sql` in your project.',
            ],
          },
          quiz: [
            {
              question: 'Where does the foreign key go in a one-to-many relation between users and notes?',
              options: ['A `note_id` column on `users`', 'A `user_id` column on `notes`', 'In a third table only'],
              answer: 1,
              explain: "Each note belongs to one user, so each note row stores that user's ID.",
            },
            {
              question: 'Why put a `CHECK` constraint in the database if the API already validates titles?',
              options: [
                'It makes queries faster',
                'PostgreSQL requires it for text columns',
                'It protects the data from any code path or tool that skips the API checks',
              ],
              answer: 2,
              explain:
                'Scripts, other services and future bugs can all write to the database. Constraints are the last line of defence.',
            },
          ],
        },
        {
          title: 'SQL queries',
          minutes: 30,
          summary:
            'Insert, read, update and delete rows with SQL, join tables, and run queries safely from Go with `database/sql`.',
          body: [
            {
              kind: 'p',
              text: 'SQL is the language you use to talk to the database. Four statements cover most of the work: `INSERT`, `SELECT`, `UPDATE` and `DELETE`. Practise them in `psql` first, then call them from Go.',
            },
            { kind: 'h', text: 'The four basic statements' },
            {
              kind: 'code',
              lang: 'sql',
              code: `-- Create, and get the new row back
INSERT INTO notes (user_id, title, body)
VALUES (1, 'Buy milk', '2 liters')
RETURNING id, created_at;

-- Read: filter, sort and limit
SELECT id, title
FROM notes
WHERE user_id = 1
ORDER BY created_at DESC
LIMIT 20;

-- Change
UPDATE notes SET title = 'Buy oat milk' WHERE id = 1 AND user_id = 1;

-- Remove
DELETE FROM notes WHERE id = 1 AND user_id = 1;`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'An `UPDATE` or `DELETE` without `WHERE` touches **every** row. Write the `WHERE` clause first, and test it with a `SELECT` before you change anything.',
            },
            { kind: 'h', text: 'Transactions' },
            {
              kind: 'p',
              text: 'Sometimes several statements must succeed or fail together: create a note **and** attach its tags. Wrap them in a **transaction**. If anything fails before `COMMIT`, a `ROLLBACK` undoes every statement in it, so nobody ever sees half a change.',
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `BEGIN;
INSERT INTO notes (user_id, title) VALUES (1, 'Plan trip') RETURNING id;   -- say it returns 9
INSERT INTO note_tags (note_id, tag_id) VALUES (9, 2), (9, 5);
COMMIT;`,
            },
            { kind: 'h', text: 'Joining and counting' },
            {
              kind: 'code',
              lang: 'sql',
              code: `-- Notes with their author's email
SELECT n.id, n.title, u.email
FROM notes n
JOIN users u ON u.id = n.user_id;

-- How many notes each user has (users with none show 0)
SELECT u.email, count(n.id) AS note_count
FROM users u
LEFT JOIN notes n ON n.user_id = u.id
GROUP BY u.email
ORDER BY note_count DESC;

-- Make "notes of one user, newest first" fast
CREATE INDEX notes_user_created_idx ON notes (user_id, created_at DESC);`,
            },
            {
              kind: 'p',
              text: '`JOIN` keeps only rows that match on both sides; `LEFT JOIN` keeps every row from the left table and fills missing values with `NULL`. An **index** is a sorted lookup structure that lets PostgreSQL find rows without reading the whole table; add one for the filters you use most.',
            },
            { kind: 'h', text: 'SQL from Go' },
            {
              kind: 'p',
              text: "Go's `database/sql` package defines the interface and a driver connects it to PostgreSQL. The pgx driver is a common choice: run `go get github.com/jackc/pgx/v5`.",
            },
            {
              kind: 'code',
              lang: 'go',
              code: `import (
	"context"
	"database/sql"
	"errors"

	_ "github.com/jackc/pgx/v5/stdlib" // registers the "pgx" driver
)

var ErrNotFound = errors.New("not found")

type PGStore struct{ db *sql.DB }

func (s *PGStore) Get(ctx context.Context, userID, id int64) (Note, error) {
	var n Note
	err := s.db.QueryRowContext(ctx,
		"SELECT id, title, body FROM notes WHERE id = $1 AND user_id = $2",
		id, userID,
	).Scan(&n.ID, &n.Title, &n.Body)
	if errors.Is(err, sql.ErrNoRows) {
		return Note{}, ErrNotFound
	}
	return n, err
}

func (s *PGStore) Add(ctx context.Context, userID int64, title, body string) (Note, error) {
	n := Note{Title: title, Body: body}
	err := s.db.QueryRowContext(ctx,
		"INSERT INTO notes (user_id, title, body) VALUES ($1, $2, $3) RETURNING id",
		userID, title, body,
	).Scan(&n.ID)
	return n, err
}`,
              caption: 'Open the pool once in main: `db, err := sql.Open("pgx", os.Getenv("DATABASE_URL"))`.',
            },
            {
              kind: 'list',
              items: [
                "`$1`, `$2` are **placeholders**. The driver sends the values separately from the SQL text, so a title like `'; DROP TABLE notes; --` is stored as plain text.",
                'Never build SQL by gluing strings together with user input. That is how **SQL injection** happens.',
                'Pass `r.Context()` from the handler, so a query stops if the client goes away.',
                'For several rows use `QueryContext`, loop with `rows.Next()`, `Scan` each row, then check `rows.Err()` and `defer rows.Close()`.',
              ],
            },
          ],
          takeaways: [
            '`INSERT ... RETURNING` gives you the new ID in one round trip.',
            'Always scope `UPDATE` and `DELETE` with `WHERE`, including the owner.',
            '`JOIN` combines related tables; indexes make common filters fast.',
            'Use `$1`-style placeholders, never string concatenation, for values.',
          ],
          exercise: {
            title: 'Query notes from Go',
            steps: [
              'In `psql`, practise each of the four statements on your `notes` table.',
              'Write the `LEFT JOIN` count query and check that a user without notes shows `0`.',
              'Add pgx to your project and open a `*sql.DB` from `DATABASE_URL` in `main`, calling `db.PingContext` to fail fast if it is wrong.',
              'Implement `PGStore.Get`, `Add` and a `List` method that loops over `rows`.',
              'Export `DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres` and test the methods from a tiny `main` before wiring them to handlers.',
            ],
          },
          quiz: [
            {
              question: 'Which query is safe from SQL injection?',
              options: [
                '`db.QueryContext(ctx, "SELECT * FROM notes WHERE title = \'" + title + "\'")`',
                '`db.QueryContext(ctx, fmt.Sprintf("SELECT * FROM notes WHERE title = \'%s\'", title))`',
                '`db.QueryContext(ctx, "SELECT * FROM notes WHERE title = $1", title)`',
              ],
              answer: 2,
              explain:
                'With a placeholder the value travels separately from the SQL, so it can never change the meaning of the statement.',
            },
            {
              question: 'What does `LEFT JOIN` do that `JOIN` does not?',
              options: [
                'It keeps rows from the left table even when there is no match on the right',
                'It sorts the result from left to right',
                'It only works on the first column',
                'It deletes unmatched rows',
              ],
              answer: 0,
              explain: "Unmatched rows from the left table appear with `NULL` in the right table's columns.",
            },
          ],
        },
        {
          title: 'Migrations',
          minutes: 25,
          summary:
            'Change your database schema with numbered, versioned files so every copy of the database ends up the same.',
          body: [
            {
              kind: 'p',
              text: 'Your schema will change: a new column, a new index, a renamed table. If you type those changes into `psql` by hand, your laptop, your test database and production slowly drift apart. **Migrations** fix this: each change is a file, files run in order, and the database remembers which ones it already ran.',
            },
            { kind: 'h', text: 'How migration tools work' },
            {
              kind: 'list',
              items: [
                'Each migration has an **up** part (apply the change) and usually a **down** part (undo it).',
                'Files are numbered or timestamped, so they always run in the same order.',
                'The tool keeps a small table in the database listing which migrations have run, and runs only the new ones.',
                'The migration files live in Git next to your code, so a code change and the schema it needs travel together.',
              ],
            },
            { kind: 'h', text: 'Migrations with goose' },
            {
              kind: 'p',
              text: 'goose is a popular, simple tool for Go projects that uses plain SQL files. Install it and create your first migration:',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `go install github.com/pressly/goose/v3/cmd/goose@latest

mkdir -p migrations
goose -dir migrations create create_notes sql   # makes a timestamped .sql file`,
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `-- +goose Up
CREATE TABLE users (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email      text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notes (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    body       text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

-- +goose Down
DROP TABLE notes;
DROP TABLE users;`,
              caption: 'migrations/20260101120000_create_notes.sql (your timestamp will differ).',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `export DATABASE_URL='postgres://postgres:dev@localhost:5432/postgres'

goose -dir migrations postgres "$DATABASE_URL" status   # what has run, what is pending
goose -dir migrations postgres "$DATABASE_URL" up       # apply everything pending
goose -dir migrations postgres "$DATABASE_URL" down     # undo the latest one`,
            },
            { kind: 'h', text: 'When migrations run' },
            {
              kind: 'p',
              text: 'goose records what it applied in a table called `goose_db_version`; look inside it with `SELECT * FROM goose_db_version;`. That table is the reason running `up` twice is harmless: the second run finds nothing new.',
            },
            {
              kind: 'p',
              text: 'In a deploy, run the migrations **before** starting the new version of your code, because the new code expects the new schema. That means the old version, still running for a moment, must also cope with the new schema. Adding a column or a table is safe for old code. Renaming or dropping a column is not, so split it across releases: add the new column and write to both, switch reads to the new one, and drop the old column in a later release.',
            },
            { kind: 'h', text: 'Rules that keep you out of trouble' },
            {
              kind: 'list',
              items: [
                '**Never edit a migration that has already run** anywhere else. Write a new one that makes the next change.',
                'Keep each migration small and focused, such as "add updated_at to notes".',
                'Test the down part locally: run `up`, `down`, `up` again.',
                'Change in safe steps when data already exists. To add a required column: add it as nullable, fill it in, then add `NOT NULL` in a later migration.',
              ],
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `-- +goose Up
ALTER TABLE notes ADD COLUMN updated_at timestamptz;
UPDATE notes SET updated_at = created_at;
ALTER TABLE notes ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE notes ALTER COLUMN updated_at SET DEFAULT now();

-- +goose Down
ALTER TABLE notes DROP COLUMN updated_at;`,
              caption: 'A second migration that adds a column to a table that already has rows.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A down migration that drops a table also drops its data. Running `down` against production is almost never what you want; fix forward with a new migration instead.',
            },
          ],
          takeaways: [
            'Every schema change is a versioned file in Git.',
            'The tool records which migrations ran and applies only new ones, in order.',
            'Never edit an applied migration; add a new one.',
            'Change existing tables in small, safe steps.',
          ],
          exercise: {
            title: 'Move the notes API to PostgreSQL (module project)',
            steps: [
              'Install goose and turn your `schema.sql` into a first migration; run `goose ... up` against a fresh database.',
              'Add a second migration for `updated_at`, then check `goose ... status`.',
              'Replace the in-memory store in your handlers with `PGStore`, passing `r.Context()` into every query.',
              'Until sign-in exists, create one user by hand and use its ID for every request.',
              'Restart the server and confirm with curl that notes survive the restart.',
            ],
          },
          quiz: [
            {
              question: 'A migration already ran on production and has a typo in a column name. What should you do?',
              options: [
                'Edit the old migration file and run it again',
                'Write a new migration that renames the column',
                'Fix it by hand in `psql` on production',
              ],
              answer: 1,
              explain:
                'Other databases already ran the old file. A new migration keeps every copy consistent and leaves a record in Git.',
            },
            {
              question: 'How does a migration tool know which files to run?',
              options: [
                'It runs every file every time',
                'It compares file sizes',
                'It asks you on each run',
                'It stores the versions it has applied in a table in the database',
              ],
              answer: 3,
              explain: 'goose and similar tools keep a version table and only run files that are not in it yet.',
            },
          ],
        },
      ],
    },

    // Module 4: Production
    {
      lessons: [
        {
          title: 'Passwords and sessions',
          minutes: 30,
          summary:
            'Store passwords with a slow, salted hash, keep users signed in with random session tokens, and set cookies the safe way.',
          body: [
            {
              kind: 'p',
              text: 'Sign-in is where small mistakes hurt the most. If your database leaks, the passwords inside should be useless to the attacker. If someone steals a cookie, it should expire and be revocable. This lesson adds both to the notes API.',
            },
            { kind: 'h', text: 'Hashing passwords' },
            {
              kind: 'p',
              text: 'Never store a password as plain text, and never use a fast hash like SHA-256 on its own: attackers can try billions of guesses quickly. Use an algorithm built for passwords, which is deliberately slow and adds a random **salt** to every hash. **bcrypt** and **Argon2id** are both good choices; Go has both in `golang.org/x/crypto`.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `import "golang.org/x/crypto/bcrypt"

func hashPassword(pw string) (string, error) {
	if len(pw) < 12 || len(pw) > 72 { // bcrypt only accepts up to 72 bytes
		return "", errors.New("password must be 12 to 72 bytes long")
	}
	h, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(h), err
}

func checkPassword(hash, pw string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw)) == nil
}`,
              caption: 'Run `go get golang.org/x/crypto/bcrypt`. The salt is stored inside the hash string.',
            },
            { kind: 'h', text: 'Sessions' },
            {
              kind: 'p',
              text: 'After a correct password, the server creates a **session**: a long random token that the browser sends back on every request. Store only a SHA-256 hash of the token in the database. A random 32-byte token is impossible to guess, so a fast hash is fine here, and a database leak does not reveal live tokens.',
            },
            {
              kind: 'code',
              lang: 'sql',
              code: `ALTER TABLE users ADD COLUMN password_hash text NOT NULL;

CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY,
    user_id    bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);`,
              caption:
                'Two more migrations. The first only works while `users` is empty; otherwise add it in safe steps.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `func newSessionToken() (string, []byte, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil { // crypto/rand, never math/rand
		return "", nil, err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	sum := sha256.Sum256([]byte(token))
	return token, sum[:], nil
}

func setSessionCookie(w http.ResponseWriter, token string, expires time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		Expires:  expires,
		HttpOnly: true,                 // JavaScript cannot read it
		Secure:   true,                 // only sent over HTTPS
		SameSite: http.SameSiteLaxMode, // not sent on most cross-site requests
	})
}`,
            },
            { kind: 'h', text: 'Who is calling? A middleware' },
            {
              kind: 'p',
              text: 'A **middleware** wraps a handler and runs before it. This one turns the cookie into a user ID and stores it in the request context, so every notes handler can read it with `userID(r.Context())` and filter its queries by owner.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `type ctxKey struct{}

func (s *PGStore) requireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie("session")
		if err != nil {
			http.Error(w, "sign in first", http.StatusUnauthorized)
			return
		}
		sum := sha256.Sum256([]byte(c.Value))
		var uid int64
		err = s.db.QueryRowContext(r.Context(),
			"SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > now()",
			sum[:],
		).Scan(&uid)
		if err != nil {
			http.Error(w, "sign in first", http.StatusUnauthorized)
			return
		}
		ctx := context.WithValue(r.Context(), ctxKey{}, uid)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func userID(ctx context.Context) int64 {
	id, _ := ctx.Value(ctxKey{}).(int64)
	return id
}`,
              caption:
                'Wrap routes like `mux.Handle("GET /notes", store.requireUser(http.HandlerFunc(h.listNotes)))`. In real code, log database errors other than `sql.ErrNoRows` and answer 500 for them.',
            },
            { kind: 'h', text: 'The sign-in flow' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '`POST /signup` validates the email and password, hashes the password and inserts the user. Answer `409` if the email is taken.',
                '`POST /login` loads the user by email and calls `checkPassword`. On failure, answer `401` with the same message whether the email or the password was wrong.',
                'On success, create a token, insert its hash with an expiry (for example 30 days), and set the cookie.',
                'A middleware reads the cookie, hashes it, looks up a session that has not expired, and puts the user ID in the request context. Without one, it answers `401`.',
                '`POST /logout` deletes the session row and clears the cookie.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never log passwords, tokens or cookies, and never put them in URLs. Limit login attempts per account and per IP address, so nobody can guess passwords at full speed.',
            },
          ],
          takeaways: [
            'Hash passwords with bcrypt or Argon2id, never with a plain fast hash.',
            'Sessions are random tokens; store only their hash, with an expiry.',
            'Cookies should be `HttpOnly`, `Secure` and `SameSite`.',
            'Give the same error for a wrong email and a wrong password.',
          ],
          exercise: {
            title: 'Add sign-in to the notes API',
            steps: [
              'Write migrations for `password_hash` and the `sessions` table.',
              'Implement `POST /signup`, `POST /login` and `POST /logout` with the helpers above.',
              'Write a `requireUser` middleware and wrap all `/notes` routes with it, using the signed-in user ID in every query.',
              'Test with curl using a cookie jar: `curl -c jar.txt -b jar.txt ...`. While testing over plain `http://localhost`, set `Secure` from a config flag.',
              'Check in `psql` that `password_hash` starts with `$2` and that `sessions` holds no plain tokens.',
            ],
          },
          quiz: [
            {
              question: 'Why not store passwords as SHA-256 hashes?',
              options: [
                'SHA-256 is too fast, so leaked hashes can be guessed at huge speed',
                'SHA-256 output is too long for a database column',
                'SHA-256 cannot hash non-English text',
              ],
              answer: 0,
              explain:
                'Password hashes such as bcrypt and Argon2id are slow and salted on purpose, which makes guessing expensive.',
            },
            {
              question: 'What does the `HttpOnly` flag on a cookie do?',
              options: [
                'It sends the cookie only over HTTP, not HTTPS',
                'It deletes the cookie when the tab closes',
                'It stops JavaScript in the page from reading the cookie',
                'It encrypts the cookie value',
              ],
              answer: 2,
              explain:
                '`HttpOnly` keeps the cookie away from scripts, which limits the damage of a cross-site scripting bug. `Secure` is the flag that requires HTTPS.',
            },
          ],
        },
        {
          title: 'Testing',
          minutes: 25,
          summary:
            "Write fast unit tests for your rules and handler tests that call the API without a network, using only Go's standard library.",
          body: [
            {
              kind: 'p',
              text: 'Tests let you change code without fear. Go has testing built in: put tests in files ending in `_test.go`, write functions that start with `Test`, and run `go test`. For an API, two kinds of tests give the most value: **unit tests** for pure rules like validation, and **handler tests** that send real HTTP requests to your router in memory.',
            },
            { kind: 'h', text: 'Table-driven unit tests' },
            {
              kind: 'code',
              lang: 'go',
              code: `package main

import (
	"strings"
	"testing"
)

func TestNoteInputValidate(t *testing.T) {
	tests := []struct {
		name  string
		in    noteInput
		field string // the field we expect an error on, "" for none
	}{
		{"valid", noteInput{Title: "Buy milk"}, ""},
		{"blank title", noteInput{Title: "   "}, "title"},
		{"long title", noteInput{Title: strings.Repeat("a", 201)}, "title"},
		{"long body", noteInput{Title: "ok", Body: strings.Repeat("b", 10001)}, "body"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			errs := tt.in.validate()
			if tt.field == "" && len(errs) > 0 {
				t.Fatalf("want no errors, got %v", errs)
			}
			if tt.field != "" && errs[tt.field] == "" {
				t.Fatalf("want an error on %q, got %v", tt.field, errs)
			}
		})
	}
}`,
              caption: 'validate_test.go. Adding a case is one line.',
            },
            { kind: 'h', text: 'Handler tests with httptest' },
            {
              kind: 'p',
              text: 'Because `newServer` returns an `http.Handler`, a test can call `ServeHTTP` directly with a fake request and a recorder. No port, no network, and it runs in milliseconds.',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `func TestCreateNote(t *testing.T) {
	srv := newServer(NewStore())

	req := httptest.NewRequest(http.MethodPost, "/notes", strings.NewReader(\`{"title":"Buy milk"}\`))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()

	srv.ServeHTTP(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, want %d; body: %s", rec.Code, http.StatusCreated, rec.Body)
	}
	var got Note
	if err := json.NewDecoder(rec.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	if got.ID == 0 || got.Title != "Buy milk" {
		t.Errorf("unexpected note: %+v", got)
	}
}`,
              caption: 'Imports: encoding/json, net/http, net/http/httptest, strings, testing.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `go test ./...                         # all packages
go test -run TestCreateNote -v ./...  # one test, with output
go test -race ./...                   # also detect data races
go test -cover ./...                  # show how much code the tests run`,
            },
            { kind: 'h', text: 'Testing against a real database' },
            {
              kind: 'code',
              lang: 'go',
              code: `func openTestDB(t *testing.T) *sql.DB {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping database tests")
	}
	db, err := sql.Open("pgx", url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if _, err := db.Exec("TRUNCATE notes, users RESTART IDENTITY CASCADE"); err != nil {
		t.Fatal(err)
	}
	return db
}

func TestOwnerOnly(t *testing.T) {
	db := openTestDB(t)
	s := &PGStore{db: db}
	ctx := context.Background()

	var alice, bob int64
	db.QueryRow("INSERT INTO users (email) VALUES ('alice@example.com') RETURNING id").Scan(&alice)
	db.QueryRow("INSERT INTO users (email) VALUES ('bob@example.com') RETURNING id").Scan(&bob)

	n, err := s.Add(ctx, alice, "Secret plan", "")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Get(ctx, bob, n.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("bob read alice's note: err = %v", err)
	}
}`,
              caption:
                'Run with `TEST_DATABASE_URL=postgres://postgres:dev@localhost:5432/notes_test go test ./...`. If your users table already requires `password_hash`, insert one in the test too.',
            },
            {
              kind: 'list',
              items: [
                'Use a real PostgreSQL for store tests, not a fake. SQL mistakes only show up against the real thing.',
                'Use a separate database (for example `notes_test`), run migrations at the start, and clean tables between tests with `TRUNCATE notes, users RESTART IDENTITY CASCADE`.',
                'Read its address from an environment variable and call `t.Skip` when it is not set, so `go test` still works on a laptop without Docker.',
                'Test behavior you care about: "a user cannot read another user\'s note" is worth more than "the function returns a struct".',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'When you find a bug, first write a test that fails because of it, then fix the code. The test stops the bug from coming back.',
            },
          ],
          takeaways: [
            'Tests live in `_test.go` files and run with `go test ./...`.',
            'Table-driven tests make it cheap to add cases.',
            '`httptest` lets you test handlers in memory, without a network.',
            'Run with `-race` to catch concurrency bugs.',
          ],
          exercise: {
            title: 'Cover the notes API with tests',
            steps: [
              'Add `TestNoteInputValidate` and run it with `go test -v ./...`.',
              'Add handler tests for `GET /notes/{id}` with a missing ID (`404`) and a non-numeric ID (`400`).',
              'Write a store test against a `notes_test` database that skips when `TEST_DATABASE_URL` is empty.',
              "Add a test proving that user A gets `404` when reading user B's note.",
              'Run `go test -race -cover ./...` and make every test pass.',
            ],
          },
          quiz: [
            {
              question: 'What does `httptest.NewRecorder()` give you?',
              options: [
                'A real server listening on a random port',
                'An `http.ResponseWriter` that stores the status, headers and body so you can check them',
                'A recording of network traffic',
              ],
              answer: 1,
              explain:
                'The recorder captures what the handler writes, and you inspect `rec.Code` and `rec.Body` afterwards.',
            },
            {
              question: 'Which flag makes `go test` look for data races?',
              options: ['`-v`', '`-cover`', '`-run`', '`-race`'],
              answer: 3,
              explain: '`-race` enables the race detector, which reports unsynchronised access to shared memory.',
            },
          ],
        },
        {
          title: 'Logging and deployment',
          minutes: 30,
          summary:
            'Log every request as structured JSON, shut down gracefully, and run the API on a Linux server behind HTTPS.',
          body: [
            {
              kind: 'p',
              text: 'On your laptop you watch the terminal. In production nobody is watching, so the service must explain itself through logs, restart itself when it crashes, and stop cleanly when you deploy a new version. This lesson gets the notes API there.',
            },
            { kind: 'h', text: 'Structured logs with slog' },
            {
              kind: 'p',
              text: 'Go\'s `log/slog` writes logs as key-value pairs. In JSON form, tools can search and count them ("all requests slower than 500 ms").',
            },
            {
              kind: 'code',
              lang: 'go',
              code: `type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (r *statusRecorder) WriteHeader(code int) {
	r.status = code
	r.ResponseWriter.WriteHeader(code)
}

func logRequests(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		logger.Info("request",
			"method", r.Method,
			"path", r.URL.Path,
			"status", rec.status,
			"duration_ms", time.Since(start).Milliseconds(),
		)
	})
}`,
            },
            {
              kind: 'code',
              lang: 'json',
              code: `{"time":"2026-01-15T09:30:12.123Z","level":"INFO","msg":"request","method":"POST","path":"/notes","status":201,"duration_ms":4}`,
              caption: 'One log line per request.',
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Log the method, path and status. Do not log request bodies, raw query strings, or headers like `Cookie` and `Authorization`. Logs are copied to many places and kept for a long time.',
            },
            { kind: 'h', text: 'Configuration and graceful shutdown' },
            {
              kind: 'code',
              lang: 'go',
              code: `func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = ":8080"
	}
	srv := &http.Server{
		Addr:              addr,
		Handler:           logRequests(logger, newServer(NewStore())),
		ReadHeaderTimeout: 5 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	go func() {
		logger.Info("listening", "addr", addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server failed", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done() // wait for Ctrl+C or SIGTERM
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown", "err", err)
	}
}`,
              caption:
                'Read settings such as `ADDR` and `DATABASE_URL` from the environment, so the same binary runs everywhere.',
            },
            {
              kind: 'p',
              text: '`Shutdown` stops accepting new connections and waits for requests in flight to finish, so a deploy does not cut anyone off mid-request.',
            },
            { kind: 'h', text: 'Log levels and health checks' },
            {
              kind: 'list',
              items: [
                '`Debug` for detail you only want while hunting a bug, `Info` for normal events, `Warn` for odd but handled situations, `Error` for failures someone should look at.',
                'Log an error once, where you handle it, with enough context to act on: `logger.Error("create note", "user_id", uid, "err", err)`.',
                'Expose `GET /health` that answers `200` when the server can reach the database (call `db.PingContext`) and `503` when it cannot. Load balancers and uptime monitors call it every few seconds.',
              ],
            },
            {
              kind: 'p',
              text: 'Keep secrets out of your logs and your code alike. The database password belongs in an environment file on the server, not in Git. If a secret ever lands in a commit, change it, because the old value stays in history.',
            },
            { kind: 'h', text: 'Ship it to a Linux server' },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Build a Linux binary on your laptop (use GOARCH=arm64 for ARM servers)
GOOS=linux GOARCH=amd64 go build -o notes-api .

# Copy it and the migrations to the server
scp notes-api you@your-server:/tmp/
scp -r migrations you@your-server:/tmp/

# On the server
sudo mkdir -p /opt/notes && sudo mv /tmp/notes-api /tmp/migrations /opt/notes/
sudo systemctl enable --now notes-api
journalctl -u notes-api -f   # follow the logs`,
            },
            {
              kind: 'code',
              lang: 'text',
              code: `[Unit]
Description=Notes API
After=network.target

[Service]
ExecStart=/opt/notes/notes-api
EnvironmentFile=/etc/notes/env
User=notes
Restart=on-failure

[Install]
WantedBy=multi-user.target`,
              caption:
                '/etc/systemd/system/notes-api.service. Create the `notes` user first, and keep secrets in /etc/notes/env, readable only by root and that user.',
            },
            {
              kind: 'p',
              text: 'Finally, put a reverse proxy in front for HTTPS. Caddy gets certificates automatically; its whole config can be `notes.example.com { reverse_proxy localhost:8080 }`. Point your domain at the server, open ports 80 and 443 in the firewall, and keep 8080 closed to the outside.',
            },
            {
              kind: 'p',
              text: 'To ship a new version later, repeat the same steps: build, copy the binary, run any new migrations, then `sudo systemctl restart notes-api`. systemd sends `SIGTERM`, your graceful shutdown lets requests finish, and the new binary starts. Once that routine feels boring, it is a good candidate for a script or a CI job.',
            },
          ],
          takeaways: [
            'Log one structured line per request, and never log secrets.',
            'Read configuration from environment variables.',
            'Handle `SIGTERM` and call `Shutdown` so deploys do not drop requests.',
            'Run the binary under systemd and serve it through an HTTPS reverse proxy.',
          ],
          exercise: {
            title: 'A deployed API with sign-in (module project)',
            steps: [
              'Add the logging middleware and graceful shutdown, and check the JSON logs locally.',
              'Rent a small Linux server, install PostgreSQL on it, create a database and run your migrations with goose.',
              'Build the binary for Linux, copy it over and run it as a systemd service with `DATABASE_URL` in an environment file.',
              'Put Caddy in front with your domain so the API is served over HTTPS, and set the cookie `Secure` flag on.',
              'From your laptop, sign up, log in and create notes with curl over HTTPS, then watch the requests appear in `journalctl`.',
            ],
          },
          quiz: [
            {
              question: 'What does `srv.Shutdown(ctx)` do?',
              options: [
                'Kills the process immediately',
                'Stops accepting new connections and waits for active requests to finish',
                'Restarts the server with new code',
              ],
              answer: 1,
              explain: 'Graceful shutdown lets requests in flight complete, up to the deadline in the context.',
            },
            {
              question: 'Which of these is safe to include in a request log line?',
              options: [
                'The `Authorization` header',
                'The request body of `POST /login`',
                'The method, path, status and duration',
                'The session cookie',
              ],
              answer: 2,
              explain: 'Method, path, status and timing help you debug without exposing credentials or personal data.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
