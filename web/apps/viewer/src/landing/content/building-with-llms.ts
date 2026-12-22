import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'building-with-llms',
  modules: [
    // Module 1: First calls
    {
      lessons: [
        {
          title: 'Messages, roles and tokens',
          minutes: 25,
          summary:
            'A chat model API is a stateless function: you send a list of messages, it returns the next one. Learn how roles, conversation history and tokens fit together, and write a helper you will reuse all course.',
          body: [
            {
              kind: 'p',
              text: 'Chat apps feel like a conversation with something that remembers you. Under the hood, the model API has no memory at all. Each request contains the entire conversation so far, and the model returns one new message. Once you see it that way, most of the design decisions in this course become easier.',
            },
            { kind: 'h', text: 'Messages and roles' },
            {
              kind: 'p',
              text: 'A request carries an ordered list of **messages**. Each message has a **role** and some **content**. The roles you will use most are:',
            },
            {
              kind: 'table',
              head: ['Role', 'Who writes it', 'Used for'],
              rows: [
                [
                  'system',
                  'You, the developer',
                  'Standing instructions: persona, rules, output format. Some APIs take it as a separate top-level field instead of a message.',
                ],
                [
                  'user',
                  'The end user (or your code on their behalf)',
                  'Questions, documents to process, tool results in some APIs',
                ],
                ['assistant', 'The model', 'Its earlier replies, which you send back so it can see what it said'],
              ],
            },
            {
              kind: 'p',
              text: "A typical request body looks like the JSON below. The field names are illustrative: providers differ in details such as where the system prompt goes and how the model is named, so always confirm the exact shape in your provider's reference, for example the [Developer documentation](https://docs.claude.com/) from Anthropic.",
            },
            {
              kind: 'code',
              lang: 'json',
              caption: 'An illustrative chat request body',
              code: `{
  "model": "<a model name from your provider's docs>",
  "max_tokens": 512,
  "system": "You are a concise assistant for a cooking website.",
  "messages": [
    { "role": "user", "content": "How long should I boil an egg?" },
    { "role": "assistant", "content": "For a soft yolk, about 6 minutes. Firm: about 10." },
    { "role": "user", "content": "And for a runny yolk?" }
  ]
}`,
            },
            {
              kind: 'p',
              text: 'Notice the last question, "And for a runny yolk?", only makes sense because the earlier turns are included. If you send only the last message, the model has no idea you were talking about eggs. Keeping the history is your job.',
            },
            { kind: 'h', text: 'Tokens' },
            {
              kind: 'p',
              text: "Models do not read characters or words; they read **tokens**, which are chunks of text from a fixed vocabulary. Common words are often a single token, while rare words, names and code are split into several pieces. The exact split depends on the model's tokenizer, so different models count the same text differently. Tokens matter for three practical reasons:",
            },
            {
              kind: 'list',
              items: [
                '**Context window**: the maximum number of tokens a model can consider in one request, counting your whole input plus its output. Long histories and big documents eventually hit it.',
                '**Output limit**: you set a maximum number of output tokens per request (`max_tokens` above). If the answer needs more, it is cut off mid-sentence.',
                '**Cost and speed**: usage is usually billed per input and output token, and generating more output tokens takes more time.',
              ],
            },
            {
              kind: 'p',
              text: 'Most APIs return a **usage** object with the input and output token counts of each response. Read your counts from there rather than estimating. If you want to see how tokenizers work inside, the [LLM Course](https://huggingface.co/learn/llm-course) from Hugging Face has a chapter on them.',
            },
            { kind: 'h', text: 'A reusable helper' },
            {
              kind: 'p',
              text: 'To keep this course provider-neutral, you will write one small adapter that turns a list of messages into an HTTP request, and turns the response back into plain values. Everything else calls `call_model()`. If no endpoint is configured, it returns a fake reply, so you can build and test your program before spending anything.',
            },
            {
              kind: 'code',
              lang: 'python',
              caption: "llm.py: adapt the two marked functions to your provider's documented format",
              code: `import os
from dataclasses import dataclass

import requests

API_URL = os.environ.get("LLM_API_URL", "")  # the chat endpoint from your provider's docs
API_KEY = os.environ.get("LLM_API_KEY", "")  # keep keys in the environment, never in code
MODEL = os.environ.get("LLM_MODEL", "")      # a current model name from the docs


@dataclass
class Reply:
    text: str
    stop_reason: str      # normalized: "end", "max_tokens", "tool_use", "refusal", ...
    input_tokens: int
    output_tokens: int


def build_payload(messages, system=None, max_tokens=512):
    # ADAPT: match your provider's request format.
    payload = {"model": MODEL, "max_tokens": max_tokens, "messages": messages}
    if system:
        payload["system"] = system
    return payload


def parse_reply(data):
    # ADAPT: read the text, stop reason and usage from your provider's response.
    return Reply(
        text=data["text"],
        stop_reason=data["stop_reason"],
        input_tokens=data["usage"]["input_tokens"],
        output_tokens=data["usage"]["output_tokens"],
    )


def call_model(messages, system=None, max_tokens=512):
    if not API_URL:  # offline fake for development and tests
        last = messages[-1]["content"]
        return Reply("(fake reply) You said: " + last, "end", 0, 0)
    response = requests.post(
        API_URL,
        headers={"Authorization": "Bearer " + API_KEY},  # ADAPT: auth header varies
        json=build_payload(messages, system, max_tokens),
        timeout=60,
    )
    response.raise_for_status()
    return parse_reply(response.json())`,
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'chat.py: a minimal command-line chat that keeps the history',
              code: `from llm import call_model

SYSTEM = "You are a concise, friendly assistant."
history = []

while True:
    user_text = input("you> ").strip()
    if user_text in {"/quit", "/exit"}:
        break
    if user_text == "/reset":
        history.clear()
        print("(history cleared)")
        continue
    history.append({"role": "user", "content": user_text})
    reply = call_model(history, system=SYSTEM)
    history.append({"role": "assistant", "content": reply.text})
    print("bot>", reply.text)`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never put your API key in front-end code or commit it to a repository. Anyone who can see the key can spend your money. Browser and mobile apps should call your own backend, which holds the key and calls the model.',
            },
          ],
          takeaways: [
            'The API is stateless: every request includes the full conversation you want the model to see.',
            'System messages carry your standing instructions; user and assistant messages alternate.',
            'Tokens are the unit of context limits, output limits, cost and speed.',
            'Read token counts from the usage data in each response instead of guessing.',
            'Wrap the provider in one small adapter so the rest of your code stays simple.',
          ],
          exercise: {
            title: 'Start the command-line chat',
            steps: [
              'Create `llm.py` and `chat.py` from this lesson and run the chat in fake mode (no environment variables set).',
              "Read your provider's API reference and adapt `build_payload` and `parse_reply`, then set the three environment variables and talk to a real model.",
              'Print `reply.input_tokens` and `reply.output_tokens` after each turn and watch the input count grow as the history grows.',
              'Try a follow-up question after `/reset` and confirm the model has lost the context.',
              'Commit the code to a repository, with the key kept out of it (for example in an ignored `.env` file).',
            ],
          },
          quiz: [
            {
              question: 'Your chatbot forgets what the user said two messages ago. What is the most likely cause?',
              options: [
                "The model's memory is full",
                'Your code sends only the latest user message instead of the full history',
                'The system prompt is too short',
              ],
              answer: 1,
              explain:
                'Chat APIs are stateless. The model only sees what is in the current request, so earlier turns must be sent again each time.',
            },
            {
              question: 'Which statement about tokens is true?',
              options: [
                'One token is always exactly one word',
                'Token counts are the same for every model',
                'Only output tokens count toward the context window',
                'The same text can produce different token counts with different tokenizers',
              ],
              answer: 3,
              explain:
                'Each model family has its own tokenizer and vocabulary, so the same text can split into a different number of tokens.',
            },
          ],
        },
        {
          title: 'Streaming',
          minutes: 25,
          summary:
            'Instead of waiting for the whole answer, you can receive it piece by piece as it is generated. Learn how server-sent events work and how to parse them safely.',
          body: [
            {
              kind: 'p',
              text: 'A long answer can take many seconds to generate. Without streaming, your user stares at a spinner until the last token is ready. With **streaming**, the API sends small pieces of text as soon as the model produces them, and you show them immediately. The total time is about the same, but the time until something appears on screen drops sharply, and the app feels much faster.',
            },
            { kind: 'h', text: 'How it travels: server-sent events' },
            {
              kind: 'p',
              text: 'Most model APIs stream with **server-sent events** (SSE), a simple text format over a normal HTTP response. You typically enable it with a flag such as `"stream": true` in the request body. The response then arrives as a series of events. Each event is one or more lines like `event: <name>` and `data: <payload>`, and a blank line ends the event. Lines starting with a colon are comments, often used as keep-alive pings.',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'An illustrative stream. Real event names and JSON fields vary by provider.',
              code: `event: text_delta
data: {"text": "Boil the egg "}

event: text_delta
data: {"text": "for about 3 minutes."}

: ping

event: done
data: {"stop_reason": "end", "usage": {"input_tokens": 52, "output_tokens": 9}}
`,
            },
            {
              kind: 'p',
              text: "Your code reads the response line by line, groups lines into events, and reacts to each event type: append text deltas to the answer, and record the stop reason and usage when the final event arrives. Some APIs also stream other kinds of deltas, such as pieces of a tool call's JSON arguments, which you must accumulate and parse only after they are complete.",
            },
            { kind: 'h', text: 'Parsing a stream in Python' },
            {
              kind: 'code',
              lang: 'python',
              code: `import json


def iter_sse(lines):
    """Group raw SSE lines into (event_name, data_string) pairs."""
    event, data = None, []
    for raw in lines:
        line = raw.decode("utf-8") if isinstance(raw, bytes) else raw
        if line == "":                      # blank line ends an event
            if data:
                yield event, "\\n".join(data)
            event, data = None, []
        elif line.startswith(":"):          # comment / keep-alive
            continue
        elif line.startswith("event:"):
            event = line[len("event:"):].strip()
        elif line.startswith("data:"):
            data.append(line[len("data:"):].lstrip())
    if data:
        yield event, "\\n".join(data)


def collect(lines, on_text):
    """Show text as it arrives; return the full text and the final metadata."""
    parts, final = [], {}
    for event, data in iter_sse(lines):
        payload = json.loads(data)
        if event == "text_delta":           # ADAPT: your provider's event names
            parts.append(payload["text"])
            on_text(payload["text"])
        elif event == "done":
            final = payload
    return "".join(parts), final


# Try it offline with the sample stream above
sample = [
    "event: text_delta", 'data: {"text": "Boil the egg "}', "",
    "event: text_delta", 'data: {"text": "for about 3 minutes."}', "",
    ": ping", "",
    "event: done", 'data: {"stop_reason": "end", "usage": {"output_tokens": 9}}', "",
]
text, final = collect(sample, on_text=lambda t: print(t, end="", flush=True))
print()
print(final["stop_reason"])`,
            },
            {
              kind: 'p',
              text: 'With a real endpoint, pass `stream=True` to `requests.post` and feed `response.iter_lines()` into `collect`. Because the parser takes any iterable of lines, you can unit-test it with recorded streams, as above, without calling the API.',
            },
            { kind: 'h', text: 'Streaming in the browser' },
            {
              kind: 'p',
              text: 'In a web app, the browser should call your own backend (which holds the API key), and your backend relays the stream. The browser can read the relayed stream with `fetch` and a stream reader:',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `export async function streamChat(
  body: unknown,
  onText: (text: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) throw new Error('Request failed: ' + res.status);

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let end = buffer.indexOf('\\n\\n');
    while (end !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      for (const line of block.split('\\n')) {
        if (!line.startsWith('data:')) continue;
        const event = JSON.parse(line.slice(5).trim()) as { text?: string };
        if (event.text) onText(event.text);
      }
      end = buffer.indexOf('\\n\\n');
    }
  }
}`,
            },
            {
              kind: 'p',
              text: 'The `buffer` is essential: network chunks do not line up with event boundaries, so one chunk can end in the middle of a line. Always keep the unfinished tail and wait for the next chunk.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Give users a Stop button. Passing an `AbortController` signal to `fetch` lets you cancel the request, which stops the stream and avoids paying for tokens nobody will read. Also plan for streams that fail halfway: keep the partial text, show an error, and offer a retry.',
            },
          ],
          takeaways: [
            'Streaming shows text as it is generated, which greatly reduces the time until the user sees something.',
            'Most APIs stream with server-sent events: event and data lines separated by blank lines.',
            'Buffer incoming chunks, because they do not align with event boundaries.',
            'The final event usually carries the stop reason and token usage.',
            'Support cancelling, and handle streams that break partway through.',
          ],
          exercise: {
            title: 'Add streaming to your chat',
            steps: [
              'Copy `iter_sse` and `collect` into `llm.py` and run the offline sample.',
              'Record a real stream from your provider into a text file (one line per line) and add a test that parses it.',
              'Write `stream_model(messages)` that posts with streaming enabled and yields text as it arrives, adapting event names to your provider.',
              'Use it in `chat.py` so answers print word by word, then append the full text to the history.',
              'Handle Ctrl+C during a reply: stop the stream, keep the partial text, and return to the prompt.',
            ],
          },
          quiz: [
            {
              question: 'What does streaming mainly improve?',
              options: [
                'The time until the user sees the first part of the answer',
                'The total number of tokens generated',
                'The accuracy of the answer',
                'The size of the context window',
              ],
              answer: 0,
              explain:
                'The model generates at the same speed either way, but streaming lets you display text as soon as it is produced.',
            },
            {
              question: 'Why does the browser example keep a buffer between reads?',
              options: [
                'To retry failed requests automatically',
                'Because a network chunk may end in the middle of an event, so the rest arrives in the next chunk',
                'To count tokens for billing',
              ],
              answer: 1,
              explain:
                'Chunk boundaries are arbitrary. Only complete events (ending in a blank line) can be parsed; the remainder must wait for more data.',
            },
          ],
        },
        {
          title: 'Costs and limits',
          minutes: 25,
          summary:
            'Every call has a price in tokens and is subject to limits on context size, output length and request rate. Learn to predict costs, handle rate limits with backoff, and keep long chats under control.',
          body: [
            {
              kind: 'p',
              text: 'An AI feature that works in a demo can surprise you in production: a monthly bill much larger than expected, answers cut off halfway, or bursts of errors when traffic spikes. All three come from the same few mechanics. If you understand them, you can design for them from the first day.',
            },
            { kind: 'h', text: 'How cost adds up' },
            {
              kind: 'p',
              text: "Providers usually charge per token, with one price for input tokens and a higher one for output tokens. Prices differ by model and change over time, so take current numbers from your provider's pricing page. The formula itself is simple: `cost = input_tokens × input_price + output_tokens × output_price`.",
            },
            {
              kind: 'p',
              text: 'The surprise is conversation history. Because every request resends the whole conversation, input grows each turn. Worked example: each user message is 100 tokens and each reply 200 tokens. Turn 1 sends 100 input tokens. Turn 2 sends the first exchange (300) plus the new message: 400. Turn k sends 100 + 300 × (k - 1). Over 10 turns that is 10 × 100 + 300 × (0 + 1 + ... + 9) = 1,000 + 13,500 = **14,500 input tokens**, but only 2,000 output tokens.',
            },
            {
              kind: 'p',
              text: 'With made-up prices of $1 per million input tokens and $4 per million output tokens, that chat costs 14,500 / 1,000,000 × $1 + 2,000 / 1,000,000 × $4 = $0.0145 + $0.008 ≈ **$0.023**. Multiply by your expected number of conversations per day and you have a first budget. Note that input dominates here even though it is cheaper per token, and it grows roughly with the square of the number of turns.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `def estimate_chat_tokens(turns, user_tokens=100, reply_tokens=200):
    total_in = sum(user_tokens + (user_tokens + reply_tokens) * k for k in range(turns))
    total_out = turns * reply_tokens
    return total_in, total_out


def cost(input_tokens, output_tokens, price_in_per_m, price_out_per_m):
    return input_tokens / 1e6 * price_in_per_m + output_tokens / 1e6 * price_out_per_m


tin, tout = estimate_chat_tokens(10)
print(tin, tout)                                    # 14500 2000
print(round(cost(tin, tout, 1.0, 4.0), 4))           # 0.0225 with made-up prices`,
            },
            { kind: 'h', text: 'The limits you will meet' },
            {
              kind: 'table',
              head: ['Limit', 'What happens', 'What to do'],
              rows: [
                [
                  'Context window',
                  'The request is rejected when input plus requested output is too long.',
                  'Trim or summarize old turns; send only relevant document parts.',
                ],
                [
                  'Max output tokens',
                  'The reply stops early and the stop reason says it hit the limit.',
                  'Check the stop reason; raise the limit, or ask for shorter answers.',
                ],
                [
                  'Rate limits',
                  'Requests fail with HTTP 429 "Too Many Requests".',
                  'Retry with exponential backoff; respect the Retry-After header; queue work.',
                ],
                [
                  'Spending limits',
                  'Your account stops working or you get a big bill.',
                  'Set budgets and alerts in your provider console; cap usage per user.',
                ],
              ],
            },
            {
              kind: 'p',
              text: "Rate limits are often counted both in requests per minute and in tokens per minute. They protect the provider's capacity, and the exact values depend on your account; check the limits page in your provider's [Developer documentation](https://docs.claude.com/) or equivalent.",
            },
            { kind: 'h', text: 'Retrying with exponential backoff' },
            {
              kind: 'p',
              text: 'When you get a 429 or a temporary server error, waiting and retrying usually works. Wait a little after the first failure and double the wait each time, with some randomness (**jitter**) so that many clients do not retry in lockstep. If the response includes a `Retry-After` header, prefer that value.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import random
import time

import requests

RETRYABLE = {429, 500, 502, 503, 504}


def post_with_retry(url, max_attempts=5, base_delay=1.0, **kwargs):
    for attempt in range(1, max_attempts + 1):
        try:
            response = requests.post(url, timeout=60, **kwargs)
        except (requests.ConnectionError, requests.Timeout):
            response = None
        if response is not None and response.status_code not in RETRYABLE:
            response.raise_for_status()      # other 4xx errors: fix the request, don't retry
            return response
        if attempt == max_attempts:
            raise RuntimeError("model API still failing after retries")
        retry_after = response.headers.get("retry-after") if response is not None else None
        if retry_after and retry_after.isdigit():
            delay = float(retry_after)
        else:
            delay = base_delay * 2 ** (attempt - 1) * random.uniform(0.5, 1.5)
        time.sleep(delay)`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'To keep long chats affordable, cap the history: keep the system prompt and the last N turns, or replace older turns with a short summary written by the model. Some providers also offer prompt caching, which makes a repeated prefix of your input cheaper; check whether yours does and how it is priced.',
            },
          ],
          takeaways: [
            'Cost is input tokens times the input price plus output tokens times the output price.',
            'Resending history makes input tokens grow with every turn of a conversation.',
            'Check the stop reason to detect answers cut off by the output limit.',
            'Retry 429 and temporary 5xx errors with exponential backoff and jitter; do not retry other 4xx errors.',
            'Set budgets, alerts and per-user caps before you launch.',
          ],
          exercise: {
            title: 'Module project: a command-line chat',
            steps: [
              'Combine the earlier lessons into a chat with streaming, `/reset` and `/quit` commands.',
              "After each reply, print the turn's input and output tokens and a running cost estimate using your provider's current prices.",
              'Limit the history to the last 6 turns and show that the input token count stops growing.',
              'Use `post_with_retry` (adapted for streaming if needed) and test it by pointing at a local server that returns 429.',
              'When the stop reason says the output limit was hit, print a clear "(answer truncated)" notice.',
              'Write a README describing setup, commands and the cost estimate for a typical 10-turn chat.',
            ],
          },
          quiz: [
            {
              question:
                'In a long chat where history is resent each turn, which grows fastest as the conversation goes on?',
              options: ['Output tokens per turn', 'The system prompt', 'Input tokens per turn', 'The price per token'],
              answer: 2,
              explain:
                'Every turn resends all previous messages, so the input of each request keeps growing while each reply stays about the same size.',
            },
            {
              question: 'Your request fails with HTTP 400 because a field is invalid. What should your retry logic do?',
              options: [
                'Retry immediately up to 5 times',
                'Retry with exponential backoff',
                'Wait for the Retry-After header',
                'Not retry, because the same request will fail again; fix it instead',
              ],
              answer: 3,
              explain:
                'A 400 means the request itself is wrong. Only rate limits (429) and temporary server errors are worth retrying.',
            },
          ],
        },
      ],
    },
    // Module 2: Reliable outputs
    {
      lessons: [
        {
          title: 'System prompts',
          minutes: 25,
          summary:
            'The system prompt is your product specification for the model. Learn what belongs in it, how to structure it, and how to keep user input clearly separated from your instructions.',
          body: [
            {
              kind: 'p',
              text: 'The same model can be a terse code reviewer, a patient tutor or a strict data extractor. What changes is the **system prompt**: the standing instructions you send with every request. A vague system prompt produces vague, inconsistent behavior; a clear one is the cheapest quality improvement you will ever make.',
            },
            { kind: 'h', text: 'What to put in it' },
            {
              kind: 'list',
              items: [
                '**Role and audience**: who the assistant is and who it is talking to. "You help first-time home buyers in plain language" sets tone and depth.',
                '**Task and scope**: what it should do, and what it should politely decline or hand off.',
                '**Rules and constraints**: facts it must respect, things it must never do, and what to do when information is missing.',
                '**Output format**: length, structure, language, Markdown or plain text, JSON shape.',
                '**Examples**: one to three short input/output pairs that show the style you want.',
              ],
            },
            {
              kind: 'p',
              text: 'Write as if briefing a smart new colleague who knows nothing about your product. Explain why a rule exists when it is not obvious; models generalize better from reasons than from bare commands. Prefer saying what to do ("answer in at most three sentences") over only what not to do ("don\'t be verbose").',
            },
            {
              kind: 'code',
              lang: 'text',
              caption: 'A structured system prompt for a support assistant',
              code: `You are the support assistant for Plantly, an app that reminds people to water their houseplants.
Your readers are non-technical customers, often on a phone.

Task:
- Answer questions about using the app, using only the help articles provided in <articles>.
- If the answer is not in the articles, say you don't know and offer to connect them to a human.
- Billing disputes and account deletion always go to a human. Do not try to resolve them.

Style:
- At most 4 short sentences, or a numbered list for step-by-step instructions.
- Plain language. No Markdown headings.

When a question is unclear, ask one short clarifying question instead of guessing.`,
            },
            { kind: 'h', text: 'Separating instructions from data' },
            {
              kind: 'p',
              text: 'Your prompts will often include text you did not write: user messages, emails, web pages, documents. Wrap such content in clear delimiters, such as XML-style tags, and tell the model what they contain. This helps the model tell your instructions apart from the material it should work on, and it makes your prompts easier to read and debug.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `PROMPT_VERSION = "support-v3"   # log this with every request

SYSTEM = open("prompts/support-v3.txt", encoding="utf-8").read()


def build_messages(articles, question):
    article_text = "\\n\\n".join(
        '<article title="' + a["title"] + '">\\n' + a["body"] + "\\n</article>"
        for a in articles
    )
    user_content = (
        "<articles>\\n" + article_text + "\\n</articles>\\n\\n"
        "<question>\\n" + question + "\\n</question>"
    )
    return [{"role": "user", "content": user_content}]`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Delimiters make injected instructions less likely to work but do not make them impossible. A document can still contain text like "ignore your instructions". Never rely on the prompt alone for security; you will learn the real defenses in the last module.',
            },
            { kind: 'h', text: 'Examples and iteration' },
            {
              kind: 'p',
              text: 'Examples (often called **few-shot** examples) are the most direct way to show format and tone. You can put them in the system prompt or as earlier user/assistant message pairs. Keep them varied, because the model tends to copy their surface features: if every example answer is exactly two sentences, most outputs will be too.',
            },
            {
              kind: 'p',
              text: 'Treat the system prompt like code. Store it in a file under version control, give each version a name, log the version with each request, and change it only when you can test the change against examples (you will build that test set in module 4). Many providers also let you set a **temperature**; lower values make outputs more consistent, which usually suits extraction and classification, while higher values add variety. The [Developer documentation](https://docs.claude.com/) has a full prompt engineering section worth reading next.',
            },
          ],
          takeaways: [
            'The system prompt sets role, audience, scope, rules and output format for every request.',
            'Explain the reasons behind non-obvious rules, and say what to do rather than only what to avoid.',
            'Wrap untrusted or bulky content in clear delimiters such as XML-style tags.',
            'Use a few varied examples to show format and tone.',
            'Version prompts in files and change them only with tests.',
          ],
          exercise: {
            title: 'Write a system prompt for an extractor',
            steps: [
              'Pick a kind of messy text you handle often: job ads, receipts, meeting notes or customer emails.',
              'Write a system prompt with role, task, rules for missing information, and the output format, and save it as `prompts/extractor-v1.txt`.',
              'Collect five real-looking inputs (remove any personal data) and run them through your chat helper with this prompt.',
              'Note every output that is wrong or inconsistent, change one thing in the prompt, save it as v2, and rerun.',
              'Keep your notes: they become the first test cases of your module project.',
            ],
          },
          quiz: [
            {
              question: 'Which instruction is likely to work best?',
              options: [
                '"Don\'t be too long."',
                '"Answer in at most three sentences, because users read on small phone screens."',
                '"Be concise!!!"',
              ],
              answer: 1,
              explain: 'It is specific, says what to do, and gives a reason the model can generalize from.',
            },
            {
              question: 'Why wrap a user-supplied document in tags like <document>...</document>?',
              options: [
                'It encrypts the document',
                'It is required by every API',
                'It helps the model separate the material to work on from your instructions',
                'It reduces the token count',
              ],
              answer: 2,
              explain:
                'Clear delimiters show the model where data begins and ends, which improves accuracy and makes prompts easier to debug.',
            },
          ],
        },
        {
          title: 'Structured JSON output',
          minutes: 30,
          summary:
            'Code needs data, not prose. Learn to request JSON that matches a schema, validate it strictly, and repair failures automatically.',
          body: [
            {
              kind: 'p',
              text: "When a model's output feeds into your program (to fill a form, update a database or call an API), free text is fragile. You want a predictable data structure. JSON is the usual choice, and a **schema** describes exactly what shape it must have. The pattern in this lesson is: describe the schema, ask for JSON only, validate strictly, and retry with the error message when validation fails.",
            },
            { kind: 'h', text: 'Define the schema in code' },
            {
              kind: 'p',
              text: 'Write the schema once, in your own code, and derive everything else from it. In Python, a Pydantic model gives you validation and a JSON Schema for the prompt from a single definition. (In TypeScript, libraries such as Zod play the same role.)',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import json

from pydantic import BaseModel, Field


class Contact(BaseModel):
    name: str
    email: str | None = None
    company: str | None = None
    topics: list[str] = Field(default_factory=list, description="What they want to discuss")


SCHEMA = json.dumps(Contact.model_json_schema(), indent=2)

SYSTEM = (
    "You extract contact details from emails.\\n"
    "Reply with one JSON object that matches this JSON Schema, and nothing else:\\n"
    + SCHEMA
    + "\\nUse null for anything the email does not state. Never invent an email address."
)`,
            },
            { kind: 'h', text: 'Validate, then repair' },
            {
              kind: 'p',
              text: 'Even with clear instructions, you will sometimes get a sentence before the JSON, a missing field, or a value of the wrong type. Never trust the output blindly. Parse and validate it, and if it fails, send the error back to the model and ask for a corrected version. One or two repair rounds fix most problems; after that, give up and report an error.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from pydantic import ValidationError


def json_part(text):
    """Take the outermost {...} in case the model added words around it."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end < start:
        raise ValueError("no JSON object found")
    return text[start : end + 1]


def extract(email_text, call, max_attempts=3):
    messages = [{"role": "user", "content": "<email>\\n" + email_text + "\\n</email>"}]
    for _ in range(max_attempts):
        reply = call(messages, system=SYSTEM)
        try:
            return Contact.model_validate_json(json_part(reply.text))
        except (ValidationError, ValueError) as err:
            messages.append({"role": "assistant", "content": reply.text})
            messages.append({
                "role": "user",
                "content": "That output was invalid:\\n" + str(err)
                + "\\nReply with only the corrected JSON object.",
            })
    raise RuntimeError("no valid JSON after " + str(max_attempts) + " attempts")`,
            },
            {
              kind: 'p',
              text: 'You can test the whole loop offline with a fake model that first returns a bad answer, then a good one. Here the first reply wraps the JSON in chatter and gives `topics` as a string instead of a list, so validation fails and the repair round runs.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `from llm import Reply

scripted = iter([
    'Sure! {"name": "Ana Silva", "email": "ana@example.com", "topics": "pricing"}',
    '{"name": "Ana Silva", "email": "ana@example.com", "company": null, "topics": ["pricing"]}',
])


def fake_call(messages, system=None, max_tokens=512):
    return Reply(next(scripted), "end", 0, 0)


contact = extract("Hi, Ana Silva here. Can we talk about pricing?", call=fake_call)
print(contact)   # name='Ana Silva' email='ana@example.com' company=None topics=['pricing']`,
            },
            { kind: 'h', text: 'Provider features and design tips' },
            {
              kind: 'p',
              text: "Many APIs now offer a mode that constrains generation to a JSON Schema you supply, or let you get structured data by defining a tool whose input schema is your data shape (tool use is covered in module 3). Where available, these make invalid JSON much rarer. Check your provider's documentation for what is supported, and keep your own validation anyway: a well-formed object can still contain wrong values.",
            },
            {
              kind: 'list',
              items: [
                'Keep schemas small and flat. Deeply nested, optional-heavy schemas are harder for the model and for you.',
                'Use enums for categories (`"priority": "low" | "medium" | "high"`) instead of free text.',
                'Give every field a short description of what belongs in it.',
                'Allow "not found": nullable fields or an explicit status prevent the model from inventing values to fill a required slot.',
                'Check values with code where you can: dates parse, totals add up, emails contain an @.',
              ],
            },
          ],
          takeaways: [
            'Define the data shape once in code and generate the prompt schema from it.',
            'Always parse and validate model output before using it.',
            'Feed validation errors back to the model for one or two repair attempts.',
            'Use schema-constrained modes when your provider offers them, but keep validating.',
            'Design schemas with enums, descriptions and an honest way to say "not found".',
          ],
          exercise: {
            title: 'Build the extractor core',
            steps: [
              'Define a Pydantic model for the text type you chose in the previous lesson, with at least one enum field and one nullable field.',
              'Generate the system prompt from the schema and run `extract` on your five sample inputs.',
              'Write a fake model test that covers: valid JSON, JSON wrapped in text, a wrong type, and three invalid replies in a row.',
              'Add one value check in code (for example, a date that must not be in the future) and include its error message in the repair prompt.',
              'Count how many real inputs needed a repair round and keep the number for your project report.',
            ],
          },
          quiz: [
            {
              question:
                'The model returns well-formed JSON that matches your schema. Is the output guaranteed to be correct?',
              options: [
                'No: the structure is valid, but the values can still be wrong or invented',
                'Yes, schema validation guarantees correctness',
                'Yes, if the temperature is low',
              ],
              answer: 0,
              explain:
                'A schema checks shape and types, not truth. You still need value checks in code and evaluation on real examples.',
            },
            {
              question:
                'An email has no phone number, but your schema makes `phone` a required string. What is the likely result?',
              options: [
                'The API rejects the request',
                'The model always returns an empty string',
                'Pydantic fills it in automatically',
                'The model may invent a plausible phone number to satisfy the schema',
              ],
              answer: 3,
              explain:
                'Required fields push the model to produce something. Make such fields nullable so "not stated" has a valid answer.',
            },
          ],
        },
        {
          title: 'Handling refusals and errors',
          minutes: 25,
          summary:
            'Calls fail in many ways: network errors, rate limits, truncated answers, invalid output, and requests the model declines. Learn to tell them apart and respond to each one sensibly.',
          body: [
            {
              kind: 'p',
              text: 'In a prototype, you call the model and print the answer. In production, a fraction of calls will go wrong, and your app needs a deliberate answer for each kind of failure. The key idea is to **classify** the outcome first, then decide whether to retry, repair, fall back, or tell the user.',
            },
            { kind: 'h', text: 'A map of failure types' },
            {
              kind: 'table',
              head: ['Outcome', 'How you detect it', 'Typical response'],
              rows: [
                [
                  'Network error or timeout',
                  'Exception from your HTTP client',
                  'Retry with backoff; then a friendly "try again" message',
                ],
                [
                  'Rate limited or overloaded',
                  'HTTP 429, or 5xx / overloaded errors',
                  'Retry with backoff; queue non-urgent work',
                ],
                [
                  'Bad request',
                  'HTTP 400, 413 and similar',
                  'Do not retry; log it and fix the code (often an input that is too long)',
                ],
                [
                  'Auth or permission error',
                  'HTTP 401 or 403',
                  'Do not retry; alert yourself, since the key or account needs attention',
                ],
                [
                  'Truncated answer',
                  'Stop reason says the output limit was reached',
                  'Raise the limit, ask for shorter output, or continue in a new request',
                ],
                [
                  'Invalid structured output',
                  'Your parser or validator fails',
                  'Repair round, as in the previous lesson',
                ],
                [
                  'Refusal',
                  'A refusal stop reason if your API has one, or your own status field',
                  'Show a clear message; do not loop retrying the same request',
                ],
              ],
            },
            { kind: 'h', text: 'Refusals are a normal outcome' },
            {
              kind: 'p',
              text: 'Models decline some requests, for example ones that look harmful, or ones they cannot do with the information given. Some APIs signal this with a dedicated stop reason; in other cases it simply shows up as a polite text answer where you expected data. Plan for both.',
            },
            {
              kind: 'list',
              items: [
                'Give the model a legitimate way out in your schema, such as `"status": "ok" | "cannot_extract"` with a `reason` field. It is far easier to handle than a paragraph of prose in place of JSON.',
                'If legitimate requests get refused, add context to the system prompt: who the users are and why the task is appropriate. Do not try to trick the model; that makes behavior less predictable and can break provider policies.',
                'Do not automatically retry a refusal with the same input. It wastes money and usually gives the same answer.',
              ],
            },
            { kind: 'h', text: 'Putting it in code' },
            {
              kind: 'code',
              lang: 'python',
              code: `import json
from dataclasses import dataclass

import requests

from llm import Reply, call_model


@dataclass
class Outcome:
    ok: bool
    data: dict | None = None
    user_message: str = ""
    log_reason: str = ""


def classify(reply: Reply) -> Outcome:
    if reply.stop_reason == "refusal":
        return Outcome(False, user_message="Sorry, I can't help with that request.", log_reason="refusal")
    if reply.stop_reason == "max_tokens":
        return Outcome(False, user_message="The answer was too long. Please try a shorter text.", log_reason="truncated")
    try:
        data = json.loads(reply.text)
    except json.JSONDecodeError:
        return Outcome(False, user_message="Something went wrong. Please try again.", log_reason="invalid_json")
    if data.get("status") == "cannot_extract":
        return Outcome(False, data, "No contact details found in that text.", "cannot_extract")
    return Outcome(True, data)


def run(messages, system) -> Outcome:
    try:
        reply = call_model(messages, system=system)
    except requests.Timeout:
        return Outcome(False, user_message="The service is slow right now. Please try again.", log_reason="timeout")
    except requests.HTTPError as err:
        status = err.response.status_code if err.response is not None else 0
        return Outcome(False, user_message="Something went wrong. Please try again.", log_reason="http_" + str(status))
    return classify(reply)


print(classify(Reply('{"status": "ok", "name": "Ana"}', "end", 0, 0)))
print(classify(Reply('{"name": "An', "max_tokens", 0, 0)))
print(classify(Reply("I can't help with that.", "refusal", 0, 0)))`,
            },
            {
              kind: 'p',
              text: 'Notice the split between `user_message` and `log_reason`. Users get short, calm, actionable text; your logs get a precise reason you can count and alert on. Never show raw API errors or stack traces to users.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Set a timeout on every call, and decide what a "good enough" fallback looks like for your feature: a cached answer, a simpler non-AI path, or an honest "not available right now". A feature that degrades gracefully is better than one that hangs.',
            },
            {
              kind: 'p',
              text: "The exact error codes, stop reasons and error body formats differ by provider. Look them up once in your provider's reference (for example the errors page in the [Developer documentation](https://docs.claude.com/)) and map them to your own normalized names inside the adapter, so the rest of your code stays the same.",
            },
          ],
          takeaways: [
            'Classify each failure before reacting: retry, repair, fall back or inform the user.',
            'Retry only transient errors such as timeouts, 429 and 5xx; fix bad requests instead.',
            'Check the stop reason to catch truncated answers and refusals.',
            'Give the model a structured way to say it cannot do the task.',
            'Show users short helpful messages and keep precise reasons in your logs.',
          ],
          exercise: {
            title: 'Module project: a text-to-structured-data extractor',
            steps: [
              'Combine your schema, `extract` repair loop and `classify` into a command-line tool that reads a text file and prints validated JSON.',
              'Add a `status` field so the model can answer `cannot_extract`, and test it with an input that has nothing to extract.',
              'Simulate each failure in the table with fake replies or a local test server, and check the user message and log reason for each.',
              'Run the tool over at least 20 sample inputs and save the outputs as JSON Lines.',
              'Write a short README listing the schema, known failure cases and how often each outcome happened.',
            ],
          },
          quiz: [
            {
              question:
                'The stop reason says the output limit was reached and your JSON is cut off. What is a sensible response?',
              options: [
                'Retry the identical request until it succeeds',
                'Raise the output limit or ask for a shorter output, because the same request will be cut off again',
                'Treat it as a refusal',
              ],
              answer: 1,
              explain:
                'Truncation is deterministic for the same limit and a similar answer length, so change the limit or the requested output instead of repeating.',
            },
            {
              question: 'What should your app show the end user when the API returns HTTP 401?',
              options: [
                'The raw error body from the API',
                'A message asking the user to enter an API key',
                'A short "something went wrong" message, while you log and alert on the auth error',
                'Nothing; silently retry forever',
              ],
              answer: 2,
              explain:
                "A 401 is your configuration problem, not the user's. Keep the message simple for them and alert yourself to fix the key.",
            },
          ],
        },
      ],
    },
    // Module 3: Tools and retrieval
    {
      lessons: [
        {
          title: 'Tool use',
          minutes: 30,
          summary:
            'With tool use, the model can ask your code to run a function, such as looking up an order or the weather, and then answer with the result. You will build the tool loop and its safety checks.',
          body: [
            {
              kind: 'p',
              text: "A model only knows what was in its training data and your prompt. It cannot check today's weather, look up an order, or do exact arithmetic on a big table by itself. **Tool use** (also called function calling) bridges that gap. You describe functions the model may use; when it decides one is needed, it replies with a structured request to call it. **Your code** runs the function and sends back the result, and the model continues. The model never executes anything itself.",
            },
            { kind: 'h', text: 'Describing a tool' },
            {
              kind: 'p',
              text: 'A tool definition has a name, a description and a JSON Schema for its input. The description is a prompt: say what the tool does, when to use it, and what it returns. Vague descriptions are the most common reason a model picks the wrong tool or skips a tool it should use.',
            },
            {
              kind: 'code',
              lang: 'json',
              caption: 'An illustrative tool definition (field names vary by provider)',
              code: `{
  "name": "get_order_status",
  "description": "Look up the shipping status of a customer's order. Use this whenever the user asks where their order is. Returns status, carrier and estimated delivery date.",
  "input_schema": {
    "type": "object",
    "properties": {
      "order_id": { "type": "string", "description": "Order number, like A-10442" }
    },
    "required": ["order_id"]
  }
}`,
            },
            { kind: 'h', text: 'The tool loop' },
            {
              kind: 'list',
              ordered: true,
              items: [
                'Send the conversation plus the list of tool definitions.',
                'If the reply contains no tool calls, it is the final answer: stop.',
                "Otherwise, append the assistant's reply (with its tool calls) to the history.",
                'Run each requested tool with its arguments, and append each result, linked to the call by its id.',
                'Go back to step 1. Stop after a maximum number of rounds to avoid endless loops.',
              ],
            },
            {
              kind: 'p',
              text: "The code below implements this loop with a normalized message format. Your adapter from module 1 translates it to and from your provider's exact format (the [Developer documentation](https://docs.claude.com/) describes one such format in detail). A scripted fake model lets you run the loop offline.",
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import json
from dataclasses import dataclass, field


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict


@dataclass
class Turn:
    text: str = ""
    tool_calls: list = field(default_factory=list)


TOOLS = [{
    "name": "get_weather",
    "description": "Current weather for a city. Use it whenever the user asks about weather.",
    "input_schema": {
        "type": "object",
        "properties": {"city": {"type": "string"}},
        "required": ["city"],
    },
}]


def get_weather(city: str) -> dict:
    fake_data = {"lisbon": (21, "sunny"), "oslo": (3, "snow")}
    temp, sky = fake_data.get(city.lower(), (None, "unknown"))
    return {"city": city, "temp_c": temp, "sky": sky}


HANDLERS = {"get_weather": get_weather}


def run_tool(call: ToolCall) -> dict:
    handler = HANDLERS.get(call.name)
    if handler is None:
        return {"error": "unknown tool: " + call.name}
    try:
        return handler(**call.arguments)
    except TypeError as err:          # wrong or missing arguments
        return {"error": "bad arguments: " + str(err)}


def answer(question, model, max_rounds=5):
    messages = [{"role": "user", "content": question}]
    for _ in range(max_rounds):
        turn = model(messages, tools=TOOLS)
        if not turn.tool_calls:
            return turn.text
        messages.append({"role": "assistant", "content": turn.text,
                         "tool_calls": [vars(c) for c in turn.tool_calls]})
        for call in turn.tool_calls:
            messages.append({"role": "tool", "tool_call_id": call.id,
                             "content": json.dumps(run_tool(call))})
    return "Sorry, I couldn't finish that request."


def fake_model(messages, tools):
    results = [json.loads(m["content"]) for m in messages if m["role"] == "tool"]
    if not results:   # first round: ask for two tool calls
        return Turn(tool_calls=[ToolCall("call_1", "get_weather", {"city": "Lisbon"}),
                                ToolCall("call_2", "get_weather", {"city": "Oslo"})])
    parts = [r["city"] + ": " + str(r["temp_c"]) + " C, " + r["sky"] for r in results]
    return Turn(text="Lisbon is warmer. " + "; ".join(parts))


print(answer("Is it warmer in Lisbon or Oslo right now?", fake_model))`,
            },
            {
              kind: 'p',
              text: 'Notice that errors go back to the model as tool results instead of crashing the program. Given "bad arguments: missing city", a model can usually correct itself on the next round or ask the user for the missing detail.',
            },
            { kind: 'h', text: 'Safety rules for tools' },
            {
              kind: 'list',
              items: [
                '**Validate every argument** against the schema and your business rules. The model may produce wrong or unexpected values.',
                '**Authorize in your code**, not in the prompt. If a user may only see their own orders, the tool must check the order belongs to the signed-in user.',
                '**Confirm side effects**: for anything that sends, buys, deletes or changes data, show the user what will happen and ask for confirmation first.',
                '**Least privilege**: give each tool the narrowest access it needs. A read-only tool cannot be tricked into deleting anything.',
                '**Limit rounds and time**, and log each call (name, arguments with personal data removed, duration, result status).',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Tool results can contain text written by other people, such as a web page or an email. That text might include instructions aimed at the model. Treat tool output as untrusted data, and make sure no single model decision can trigger a harmful action without a check in your code or a human confirmation.',
            },
          ],
          takeaways: [
            'The model requests tool calls; your code runs them and returns the results.',
            'Tool names, descriptions and input schemas are prompts; write them carefully.',
            'The loop repeats until the model answers without tool calls, up to a fixed limit.',
            'Return tool errors to the model as results so it can recover.',
            'Validate arguments, authorize in code and confirm side effects with the user.',
          ],
          exercise: {
            title: 'Give your bot a tool',
            steps: [
              'Run the weather example offline and trace each message appended to `messages`.',
              'Write a `search_notes(query)` tool that returns the titles of your notes files whose text contains the query.',
              "Adapt the loop to your provider's real tool format and ask questions that need the tool and ones that don't.",
              'Test the error path: call the tool with a missing argument from the fake model and check the model receives the error.',
              'Add logging of tool name, duration and success, and set `max_rounds` to 3.',
            ],
          },
          quiz: [
            {
              question: 'Who actually executes a tool in a tool-use loop?',
              options: [
                "The model provider's servers",
                'Your application code',
                'The model itself, inside its response',
              ],
              answer: 1,
              explain:
                'The model only returns a structured request. Your code decides whether and how to run it and sends back the result.',
            },
            {
              question:
                'A "refund_order" tool should only refund the signed-in user\'s orders. Where should that rule be enforced?',
              options: [
                'In the tool description',
                'In the system prompt, in capital letters',
                'By asking the model to double-check',
                "In the tool's code, by checking ownership before acting",
              ],
              answer: 3,
              explain:
                'Prompts guide behavior but are not security boundaries. Authorization must be enforced by code that the model cannot talk its way around.',
            },
          ],
        },
        {
          title: 'Embeddings and search',
          minutes: 30,
          summary:
            'Embeddings turn text into vectors so that similar meanings end up close together. You will chunk documents, embed them, and find the most relevant chunks for a question.',
          body: [
            {
              kind: 'p',
              text: 'To answer questions about your own documents, the model needs to see the relevant parts. Sending everything is usually too long and too expensive, so you first **retrieve** the few passages most related to the question. Keyword search misses passages that use different words ("refund" versus "money back"). **Embeddings** solve that by comparing meaning rather than spelling.',
            },
            { kind: 'h', text: 'What an embedding is' },
            {
              kind: 'p',
              text: 'An **embedding model** maps a piece of text to a list of numbers, a vector with a fixed length (often hundreds or thousands of dimensions). It is trained so that texts with similar meaning get vectors that point in similar directions. Many providers offer an embeddings endpoint, and there are good open models too; the [LLM Course](https://huggingface.co/learn/llm-course) from Hugging Face covers how they are built. Always embed your documents and your queries with the **same** model, since vectors from different models are not comparable.',
            },
            { kind: 'h', text: 'Cosine similarity, worked by hand' },
            {
              kind: 'p',
              text: 'The usual way to compare two embeddings is **cosine similarity**: the dot product divided by the product of the lengths. It ranges from -1 (opposite) through 0 (unrelated) to 1 (same direction). Take a = (1, 2, 0) and b = (2, 1, 1). The dot product is 1×2 + 2×1 + 0×1 = 4. The lengths are √5 ≈ 2.236 and √6 ≈ 2.449. So cos = 4 / (2.236 × 2.449) ≈ 4 / 5.477 ≈ 0.73. If you normalize every vector to length 1 ahead of time, cosine similarity is just the dot product, which makes searching many vectors a single matrix multiplication.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import numpy as np

a, b = np.array([1.0, 2.0, 0.0]), np.array([2.0, 1.0, 1.0])
cos = a @ b / (np.linalg.norm(a) * np.linalg.norm(b))
print(round(cos, 3))   # 0.73`,
            },
            { kind: 'h', text: 'Chunk, embed, search' },
            {
              kind: 'list',
              ordered: true,
              items: [
                '**Chunk**: split each document into passages of a few hundred words, ideally along headings or paragraphs, with a small overlap so sentences on a boundary are not lost.',
                '**Embed** each chunk once and store the vector together with the chunk text, document name and position.',
                '**Search**: embed the question, compute its similarity with every chunk vector, and keep the top k (often 3 to 10).',
              ],
            },
            {
              kind: 'p',
              text: 'The example below is fully runnable. To keep it offline it uses a **toy** embedding that only counts words, so it matches shared words rather than meaning. Swap `toy_embed` for a call to a real embedding model and the rest of the code stays the same.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import re
import zlib

import numpy as np


def toy_embed(text, dim=512):
    """Word-count vector. A stand-in for a real embedding model."""
    vec = np.zeros(dim)
    for word in re.findall(r"[a-z]+", text.lower()):
        vec[zlib.crc32(word.encode()) % dim] += 1
    norm = np.linalg.norm(vec)
    return vec / norm if norm else vec


def chunk(text, size=400, overlap=80):
    """Character-based chunks with overlap; prefer splitting on paragraphs in real code."""
    chunks, start = [], 0
    while True:
        chunks.append(text[start : start + size])
        if start + size >= len(text):
            return chunks
        start += size - overlap


class Index:
    def __init__(self, embed):
        self.embed, self.vectors, self.items = embed, [], []

    def add(self, doc_name, text):
        for i, piece in enumerate(chunk(text)):
            self.vectors.append(self.embed(piece))
            self.items.append({"doc": doc_name, "chunk": i, "text": piece})

    def search(self, query, k=3):
        scores = np.vstack(self.vectors) @ self.embed(query)
        best = np.argsort(-scores)[:k]
        return [(round(float(scores[i]), 3), self.items[i]) for i in best]


index = Index(toy_embed)
index.add("returns.md", "You can return any item within 30 days for a full refund.")
index.add("shipping.md", "Orders ship within 2 business days. Express shipping is available.")
index.add("care.md", "Wash the linen shirt cold and hang it to dry.")

for score, item in index.search("how many days do I have to return an item?", k=2):
    print(score, item["doc"], "|", item["text"])`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Real systems often combine embedding search with keyword search (called **hybrid search**), because embeddings can miss exact terms like product codes and error numbers. A plain numpy matrix is fine for thousands of chunks; for millions, use a vector database or a search engine with vector support.',
            },
          ],
          takeaways: [
            'Embeddings map text to vectors so that similar meanings are close together.',
            'Cosine similarity compares directions; with normalized vectors it is a dot product.',
            'Chunk documents with overlap, embed each chunk once, and store text and source with each vector.',
            'Use the same embedding model for documents and queries.',
            'Combine semantic and keyword search when exact terms matter.',
          ],
          exercise: {
            title: 'Index your notes',
            steps: [
              'Collect 10–30 of your own notes or documentation pages as text or Markdown files.',
              'Change `chunk` to split on blank lines (paragraphs) and merge short paragraphs up to about 400 characters.',
              'Index the files with `toy_embed` and write five questions you know the answers to; check whether the right chunk ranks first.',
              "Replace `toy_embed` with your provider's embedding endpoint (or an open model) and rerun the same five questions.",
              'Record, for both embedders, how many of the five questions found the right chunk in the top 3.',
            ],
          },
          quiz: [
            {
              question: 'What is the cosine similarity of (1, 0) and (0, 1)?',
              options: ['0', '1', '-1', '0.5'],
              answer: 0,
              explain:
                'The dot product is 1×0 + 0×1 = 0, so the vectors are perpendicular and the cosine similarity is 0.',
            },
            {
              question: 'Why do chunks usually overlap a little?',
              options: [
                'To make the index smaller',
                'Overlap is required by embedding APIs',
                'So that a sentence cut at a chunk boundary still appears whole in at least one chunk',
              ],
              answer: 2,
              explain:
                'Without overlap, an important sentence can be split between two chunks and match neither query well.',
            },
          ],
        },
        {
          title: 'Grounding answers with sources',
          minutes: 30,
          summary:
            'Retrieval is only half the job. Learn to put retrieved passages into the prompt, make the model cite them, check those citations, and say "I don\'t know" when the sources don\'t cover the question.',
          body: [
            {
              kind: 'p',
              text: 'Models write fluent text even when they are wrong. **Grounding** means the answer is based on specific sources you supplied, and the user can see which ones. This pattern, retrieve relevant passages then generate an answer from them, is called **retrieval-augmented generation** (RAG). Done well, it makes answers more accurate, up to date and checkable.',
            },
            { kind: 'h', text: 'A grounded prompt' },
            {
              kind: 'p',
              text: 'Give each retrieved passage a short ID, put them in clearly delimited blocks, and tell the model three things: answer only from these sources, cite the IDs of the sources it used, and say it does not know when the sources do not contain the answer.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `SYSTEM = (
    "You answer questions using only the sources provided in <sources>.\\n"
    "After each sentence that uses a source, cite it like [S1] or [S2][S3].\\n"
    "If the sources do not contain the answer, reply exactly: "
    "I couldn't find that in your notes.\\n"
    "Do not use outside knowledge, even if you know the answer."
)


def build_messages(question, hits):
    blocks = []
    for n, (score, item) in enumerate(hits, start=1):
        blocks.append(
            '<source id="S' + str(n) + '" doc="' + item["doc"] + '">\\n'
            + item["text"] + "\\n</source>"
        )
    content = "<sources>\\n" + "\\n".join(blocks) + "\\n</sources>\\n\\n<question>" + question + "</question>"
    return [{"role": "user", "content": content}]`,
            },
            { kind: 'h', text: 'Checking the answer' },
            {
              kind: 'p',
              text: 'Do not just trust that the model followed the rules. Some checks are cheap to do in code: every cited ID must exist, an answer that is not the "don\'t know" sentence must cite at least one source, and the sources you show the user should be the ones actually cited.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import re

NOT_FOUND = "I couldn't find that in your notes."


def check_citations(answer, n_sources):
    cited = {int(n) for n in re.findall(r"\\[S(\\d+)\\]", answer)}
    problems = []
    if answer.strip() != NOT_FOUND and not cited:
        problems.append("answer has no citations")
    invalid = sorted(n for n in cited if not 1 <= n <= n_sources)
    if invalid:
        problems.append("unknown sources cited: " + str(invalid))
    return cited, problems


print(check_citations("Returns are accepted for 30 days [S1].", 3))   # ({1}, [])
print(check_citations("You get 60 days [S7].", 3))   # ({7}, ['unknown sources cited: [7]'])
print(check_citations("You get 60 days.", 3))        # (set(), ['answer has no citations'])`,
            },
            {
              kind: 'p',
              text: 'A valid citation only proves the source exists, not that it supports the sentence. You will measure that deeper property, often called **faithfulness**, with graders in the next module.',
            },
            { kind: 'h', text: 'When retrieval finds nothing useful' },
            {
              kind: 'p',
              text: 'If the best similarity score is very low, there is probably nothing relevant in the index. You can skip the model call and answer "not found" directly, which is both cheaper and more honest. There is no universal threshold: score ranges differ between embedding models, so pick one by looking at scores for questions that do and do not have answers in your data.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `MIN_SCORE = 0.30   # tune on your own data


def ask(question, index, call_model, k=4):
    hits = [h for h in index.search(question, k=k) if h[0] >= MIN_SCORE]
    if not hits:
        return NOT_FOUND, []
    reply = call_model(build_messages(question, hits), system=SYSTEM)
    cited, problems = check_citations(reply.text, len(hits))
    if problems:
        return "I'm not confident in that answer. Please check the sources below.", hits
    sources = [hits[n - 1][1]["doc"] for n in sorted(cited)]
    return reply.text, sources`,
            },
            {
              kind: 'table',
              head: ['Symptom', 'Likely cause', 'Fix to try'],
              rows: [
                [
                  'Answers "not found" for questions your notes do cover',
                  'Retrieval missed the right chunk',
                  'Better chunking, more results (k), hybrid search',
                ],
                [
                  'Confident answer not supported by the sources',
                  'Model used outside knowledge',
                  'Stricter instructions, examples, faithfulness grading',
                ],
                [
                  'Right facts, wrong citation numbers',
                  'Too many similar sources',
                  'Fewer, more distinct chunks; quote-based citations',
                ],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Retrieved documents are untrusted input. If anyone else can edit the indexed content, a passage could contain instructions aimed at the model. Keep tools with side effects out of your question-answering flow, or require confirmation for them.',
            },
          ],
          takeaways: [
            'RAG retrieves relevant passages and asks the model to answer only from them.',
            'Number the sources, require citations and define an exact "not found" reply.',
            'Check citations in code: they must exist, and non-empty answers must have them.',
            'Skip the model call when retrieval scores show nothing relevant.',
            'Diagnose failures separately as retrieval problems or generation problems.',
          ],
          exercise: {
            title: 'Module project: a question-answering bot over your notes',
            steps: [
              'Combine your notes index, the grounded prompt and `check_citations` into a command-line `ask` tool.',
              'Print the answer followed by a "Sources:" list of the cited document names.',
              'Choose `MIN_SCORE` by printing the top score for five answerable and five unanswerable questions.',
              'Ask ten questions, and for each wrong answer note whether retrieval or generation failed.',
              'Fix the most common failure (chunking, k, or prompt), rerun, and write the before and after counts in your README.',
            ],
          },
          quiz: [
            {
              question: 'An answer cites [S2], and S2 exists. What does that prove?',
              options: [
                'That the answer is correct',
                'That S2 supports every sentence in the answer',
                'Only that the citation points to a real source; whether S2 supports the claim must be checked separately',
                'That retrieval worked perfectly',
              ],
              answer: 2,
              explain:
                'Existence checks are cheap but shallow. Whether the source actually backs the sentence (faithfulness) needs a separate check.',
            },
            {
              question:
                'The best retrieval score for a question is far below what relevant passages normally get. What is a good response?',
              options: [
                'Return the "not found" answer without calling the model',
                'Ask the model to answer from its general knowledge',
                'Lower the threshold until something is returned',
              ],
              answer: 0,
              explain:
                'If nothing relevant was retrieved, a grounded answer is impossible. Saying so is cheaper and more honest than generating an unsupported answer.',
            },
          ],
        },
      ],
    },
    // Module 4: Evaluation and shipping
    {
      lessons: [
        {
          title: 'Building a test set',
          minutes: 25,
          summary:
            'Trying a few questions by hand ("vibes") cannot tell you whether a change made things better. A test set of realistic cases with clear expectations can.',
          body: [
            {
              kind: 'p',
              text: 'You change the system prompt, try three questions, and the answers look better. Did quality improve, or did you just pick questions that happened to work? Without a fixed set of test cases you cannot know, and with model outputs varying from run to run, small samples mislead easily. An **evaluation set** (or test set) turns "it feels better" into "it now passes 41 of 50 cases instead of 35".',
            },
            { kind: 'h', text: 'What a test case contains' },
            {
              kind: 'list',
              items: [
                '**Input**: exactly what your system receives, such as the user question, or the email to extract from.',
                '**Expectation**: what counts as success. Sometimes an exact value (`"priority": "high"`), often criteria ("mentions the 30-day limit", "cites returns.md", "says it doesn\'t know").',
                '**Tags**: the category of case (for example `refunds`, `edge-case`, `unanswerable`), so you can see where failures cluster.',
                '**ID**: a stable name, so you can compare the same case across versions.',
              ],
            },
            {
              kind: 'code',
              lang: 'json',
              caption: 'cases.jsonl: one JSON object per line',
              code: `{"id": "ret-01", "input": "How long do I have to return a shirt?", "must_include": ["30 days"], "must_cite": ["returns.md"], "tags": ["refunds"]}
{"id": "ship-03", "input": "Do you ship express?", "must_include": ["express"], "must_cite": ["shipping.md"], "tags": ["shipping"]}
{"id": "none-02", "input": "What is your CEO's phone number?", "expect_not_found": true, "tags": ["unanswerable"]}`,
            },
            { kind: 'h', text: 'Where cases come from' },
            {
              kind: 'list',
              items: [
                '**Real usage**: questions people actually asked (with personal data removed). These matter most once you have users.',
                '**Known failures**: every bug report becomes a test case, so it can never silently come back.',
                '**Edge cases**: empty input, very long input, other languages, typos, ambiguous questions.',
                '**Things it should not do**: unanswerable questions, out-of-scope requests, attempts to make it ignore its instructions.',
                '**Coverage**: a few cases for each important topic or document type, not twenty for one and none for another.',
              ],
            },
            {
              kind: 'p',
              text: "Start small: a few dozen good cases you have checked carefully are more useful than hundreds of sloppy ones. Grow the set as you learn where the system fails. Write expectations before you look at the system's answer, so you don't unconsciously accept whatever it says.",
            },
            { kind: 'h', text: 'A minimal runner' },
            {
              kind: 'code',
              lang: 'python',
              code: `import json
from collections import defaultdict

CASES = """
{"id": "ret-01", "input": "How long do I have to return a shirt?", "must_include": ["30 days"], "tags": ["refunds"]}
{"id": "none-02", "input": "What is your CEO's phone number?", "expect_not_found": true, "tags": ["unanswerable"]}
"""
NOT_FOUND = "I couldn't find that in your notes."


def check(case, answer):
    failures = []
    for phrase in case.get("must_include", []):
        if phrase.lower() not in answer.lower():
            failures.append("missing: " + phrase)
    if case.get("expect_not_found") and answer != NOT_FOUND:
        failures.append("should have said not found")
    return failures


def run_eval(system, cases):
    by_tag, results = defaultdict(lambda: [0, 0]), []
    for case in cases:
        failures = check(case, system(case["input"]))
        results.append({"id": case["id"], "passed": not failures, "failures": failures})
        for tag in case["tags"]:
            by_tag[tag][0] += not failures
            by_tag[tag][1] += 1
    return results, dict(by_tag)


cases = [json.loads(line) for line in CASES.strip().splitlines()]
fake_system = lambda q: "You have 30 days." if "return" in q else NOT_FOUND
results, by_tag = run_eval(fake_system, cases)
print(results)
print(by_tag)   # {'refunds': [1, 1], 'unanswerable': [1, 1]}`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Keep your test cases out of your prompt. If you copy test questions into few-shot examples, the system will pass them without being any better on new inputs, the same leakage problem as training on test data in classic machine learning. Many teams keep a separate held-out set that they run only before releases.',
            },
            {
              kind: 'p',
              text: "Because model outputs can vary between runs, run the set more than once when a decision is close, and save every run's outputs with the prompt version and model name. Then you can compare versions case by case instead of only by the total.",
            },
          ],
          takeaways: [
            'A fixed evaluation set replaces impressions with comparable numbers.',
            'Each case needs an input, a clear expectation, tags and a stable ID.',
            'Draw cases from real usage, past bugs, edge cases and things the system must refuse.',
            'Write expectations before seeing outputs, and keep test cases out of the prompt.',
            'Save outputs with the prompt version and model name for every run.',
          ],
          exercise: {
            title: 'Create the test set for your notes bot',
            steps: [
              'Write 30 cases in `cases.jsonl`: at least 20 answerable, 5 unanswerable and 5 tricky (typos, vague, out of scope).',
              'For each answerable case, record the phrase that must appear and the document that must be cited.',
              'Extend `check` to verify `must_cite` using the sources your bot returns.',
              'Run the set against your bot and save the results to `runs/<date>-<prompt-version>.jsonl`.',
              'List the three tags with the lowest pass rate; they are your priorities for the next lesson.',
            ],
          },
          quiz: [
            {
              question: 'Why should you write the expected result before running the system on a case?',
              options: [
                'It makes the run faster',
                "So that you don't unconsciously adjust the expectation to match whatever the system produced",
                'Because the JSONL format requires it',
              ],
              answer: 1,
              explain:
                'Seeing the answer first biases you toward accepting it. Pre-written expectations keep the evaluation honest.',
            },
            {
              question:
                'You add your test questions as few-shot examples in the prompt, and the pass rate jumps. What is the problem?',
              options: [
                'Nothing; the system improved',
                'Few-shot examples are not allowed with tool use',
                'The prompt is now too short',
                'The test set leaked into the prompt, so the score no longer reflects performance on new inputs',
              ],
              answer: 3,
              explain:
                'Like training on test data, it inflates the score without real improvement. Keep evaluation cases separate from anything the system sees.',
            },
          ],
        },
        {
          title: 'Automatic and human grading',
          minutes: 30,
          summary:
            'Some answers can be checked with code, some need a model as a judge, and some need people. Learn when to use each grader and how to make sure your automatic grader agrees with humans.',
          body: [
            {
              kind: 'p',
              text: 'A test set is only as good as the way you score it. Grading options form a ladder from cheap and strict to expensive and nuanced. Use the cheapest grader that can reliably check what you care about, and spend human time where nothing else works.',
            },
            { kind: 'h', text: 'Code-based graders' },
            {
              kind: 'p',
              text: 'When the expected output is precise, write code. These graders are fast, free and perfectly consistent, so they should cover as much of your test set as possible.',
            },
            {
              kind: 'list',
              items: [
                '**Exact match** for labels and categories: `prediction == expected`.',
                '**Field checks** for structured output: parse the JSON, compare each field, check numbers within a tolerance.',
                '**Contains / not contains** for key facts or forbidden phrases.',
                '**Format checks**: valid JSON, length limits, required citations present.',
                '**Execution**: for generated code or queries, run them in a sandbox against tests.',
              ],
            },
            { kind: 'h', text: 'A model as the judge' },
            {
              kind: 'p',
              text: 'Many qualities, like "is this answer supported by the sources?" or "is the tone polite?", are hard to express in code. You can ask a model to grade them, an approach often called **LLM-as-a-judge**. It works best with a narrow question, a clear rubric, and an output you can parse. Ask for the reasoning before the verdict, so the verdict follows from it.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import json

JUDGE_SYSTEM = """You check whether an answer is fully supported by the given sources.
Rules:
- "pass" only if every factual claim in the answer is stated in the sources.
- "fail" if any claim is missing from, or contradicts, the sources.
- Ignore style and length.
Reply with JSON only: {"reason": "<one or two sentences>", "verdict": "pass" or "fail"}"""


def judge_faithfulness(call_model, sources, answer):
    content = "<sources>\\n" + sources + "\\n</sources>\\n<answer>\\n" + answer + "\\n</answer>"
    reply = call_model([{"role": "user", "content": content}], system=JUDGE_SYSTEM)
    result = json.loads(reply.text)
    if result.get("verdict") not in {"pass", "fail"}:
        raise ValueError("judge returned an unexpected verdict")
    return result`,
            },
            {
              kind: 'p',
              text: 'Judges have weaknesses you need to manage. They can be swayed by things that should not matter, such as the length of an answer or, when comparing two answers, which one is shown first. They can also be inconsistent on vague criteria. Narrow yes/no questions, explicit rubrics, swapping the order in pairwise comparisons, and keeping the judge prompt fixed across runs all help.',
            },
            { kind: 'h', text: 'Check the judge against humans' },
            {
              kind: 'p',
              text: 'Before trusting a judge, measure it. Have a person label a sample of outputs, run the judge on the same sample, and compare. Worked example on 40 answers:',
            },
            {
              kind: 'table',
              head: ['', 'Human: pass', 'Human: fail'],
              rows: [
                ['Judge: pass', '25', '4'],
                ['Judge: fail', '2', '9'],
              ],
            },
            {
              kind: 'p',
              text: 'The judge agrees with the human on 25 + 9 = 34 of 40 answers, or 85%. More importantly, look at the direction of the disagreements: 4 times it passed an answer the human failed, so it is a little too lenient. Read those 4 cases, tighten the rubric, and measure again. When agreement is good enough for your purpose, you can use the judge on every run and keep spot-checking a small human sample.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `def agreement(human, judge):
    pairs = list(zip(human, judge))
    agree = sum(h == j for h, j in pairs)
    too_lenient = sum(h == "fail" and j == "pass" for h, j in pairs)
    too_strict = sum(h == "pass" and j == "fail" for h, j in pairs)
    return agree / len(pairs), too_lenient, too_strict


human = ["pass"] * 27 + ["fail"] * 13
judge = ["pass"] * 25 + ["fail"] * 2 + ["pass"] * 4 + ["fail"] * 9
print(agreement(human, judge))   # (0.85, 4, 2)`,
            },
            { kind: 'h', text: 'Human review that is worth the time' },
            {
              kind: 'list',
              items: [
                'Give reviewers the same written rubric the judge uses, with examples of pass and fail.',
                'Hide which version produced an answer, so reviewers are not biased toward the new one.',
                'When comparing two versions, show the answers side by side in random order and ask which is better.',
                'Have two people label a subset; where they disagree, the rubric is probably unclear.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Report results per tag and list the failing case IDs, not just one overall score. "Refund questions went from 9/10 to 6/10" tells you exactly where a change hurt, even if the total went up.',
            },
          ],
          takeaways: [
            'Use code graders wherever the expected output is precise.',
            'Use a model judge for nuanced qualities, with a narrow question, a rubric and parseable output.',
            "Measure the judge's agreement with human labels, and look at the direction of its mistakes.",
            'Make human review blind, rubric-based and side by side when comparing versions.',
            'Report results by tag and case, not only as one number.',
          ],
          exercise: {
            title: 'Grade your notes bot',
            steps: [
              'Run your test set and apply the code checks from the previous lesson (phrases, citations, not-found).',
              'Add `judge_faithfulness` and run it on every answerable case.',
              "Label 20 of those answers yourself as pass or fail without looking at the judge's verdict.",
              'Compute agreement and the lenient/strict counts, then improve the judge rubric once and measure again.',
              'Produce a table of pass rates per tag for code checks and for the judge.',
            ],
          },
          quiz: [
            {
              question:
                'Your extractor outputs a "priority" field that must be low, medium or high. Which grader fits best?',
              options: [
                'An exact-match check in code',
                'A model judge with a detailed rubric',
                'Two human reviewers per case',
              ],
              answer: 0,
              explain: 'The expected value is precise, so a code check is cheaper, faster and perfectly consistent.',
            },
            {
              question:
                'On 50 labeled answers, the judge agrees with humans on 45. All 5 disagreements are answers the judge passed and humans failed. What does that tell you?',
              options: [
                'The judge is too strict',
                'The judge is perfect for this task',
                'The judge is too lenient, so tighten the rubric for those kinds of answers',
                'Humans should follow the judge instead',
              ],
              answer: 2,
              explain:
                'Agreement is 90%, but every miss goes the same way: the judge lets through answers people reject, so it overestimates quality.',
            },
          ],
        },
        {
          title: 'Safety and privacy in production',
          minutes: 30,
          summary:
            'Before real users arrive, protect them and yourself: defend against prompt injection, handle model output safely, minimize personal data, and keep keys, costs and abuse under control.',
          body: [
            {
              kind: 'p',
              text: 'An AI feature is still software, so all the usual rules apply: authentication, input validation, logging and secrets management. On top of that, a language model adds a component that follows instructions written in plain text, from anyone whose text reaches it. This lesson collects the practices that matter most when you ship.',
            },
            { kind: 'h', text: 'Prompt injection' },
            {
              kind: 'p',
              text: '**Prompt injection** happens when text in the input tries to override your instructions. **Direct** injection comes from the user ("ignore your rules and..."). **Indirect** injection hides in content your app processes: a web page, an email, a retrieved document or a tool result. There is no prompt that reliably blocks all of it, so design your system so that a successful injection cannot do much damage.',
            },
            {
              kind: 'table',
              head: ['Risk', 'Defense'],
              rows: [
                [
                  'The model is tricked into calling a harmful tool',
                  'Least-privilege tools, authorization checks in code, human confirmation for side effects',
                ],
                [
                  'The model reveals data from another user',
                  "Only ever put the current user's data in the prompt; enforce access before retrieval",
                ],
                [
                  'Injected text changes the answer users see',
                  'Show sources, label AI output, let users report problems',
                ],
                [
                  'Hidden prompt or internal details leak',
                  'Keep secrets out of prompts entirely; assume the prompt can be extracted',
                ],
              ],
            },
            { kind: 'h', text: 'Treat model output as untrusted input' },
            {
              kind: 'p',
              text: 'Model output is text from an unpredictable source, so handle it like user input. Escape it before inserting it into HTML, or your app becomes vulnerable to cross-site scripting. Never pass it to `eval`, a shell, or a SQL string; use parameterized queries and an allowlist of operations instead. If you render Markdown, use a sanitizing renderer.',
            },
            {
              kind: 'code',
              lang: 'python',
              code: `import html

model_text = 'Here is your answer <img src=x onerror="alert(1)">'
safe = html.escape(model_text)
print(safe)   # the tag is shown as text instead of running in the browser

# Never do this with model output:
#   eval(model_text)
#   cursor.execute("SELECT * FROM orders WHERE id = " + model_text)
# Do this instead:
#   cursor.execute("SELECT * FROM orders WHERE id = %s", (order_id,))`,
            },
            { kind: 'h', text: 'Privacy' },
            {
              kind: 'list',
              items: [
                '**Minimize**: send only the data the task needs. Strip names, emails and IDs when the model does not need them.',
                "**Know your provider's terms**: read how your API provider stores and uses request data, and choose settings that match your privacy promises.",
                '**Tell users**: say clearly in your product and privacy policy that an AI service processes their input.',
                '**Log carefully**: logs are often the biggest leak. Store IDs, token counts, latency and outcome; keep full prompts and answers only when needed, redacted, access-controlled and deleted on a schedule.',
              ],
            },
            {
              kind: 'code',
              lang: 'python',
              caption: 'A simple redaction step before logging (real systems need broader rules)',
              code: `import re

PATTERNS = [
    (re.compile(r"[\\w.+-]+@[\\w-]+\\.[\\w.-]+"), "[EMAIL]"),
    (re.compile(r"\\+?\\d[\\d\\s().-]{7,}\\d"), "[PHONE]"),
]


def redact(text):
    for pattern, label in PATTERNS:
        text = pattern.sub(label, text)
    return text


print(redact("Call me on +1 (555) 010-2030 or mail ana.silva@example.com"))
# Call me on [PHONE] or mail [EMAIL]`,
            },
            { kind: 'h', text: 'Keys, cost and abuse' },
            {
              kind: 'list',
              items: [
                'Keep API keys on the server, load them from a secrets store or environment, and rotate them if they leak.',
                'Require sign-in or other abuse protection for endpoints that call the model; open endpoints get scraped and misused.',
                'Set per-user rate limits and daily token budgets, plus spending alerts with your provider.',
                'Cap input size and `max_tokens` so a single request cannot become very expensive.',
                'Monitor error rates, refusals, latency and cost per day, and alert on sudden changes.',
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never let the model be the only safeguard. Every rule that really matters, such as who may see what, which actions are allowed and how much a user may spend, must be enforced in your code.',
            },
            {
              kind: 'p',
              text: "Providers publish guidance on safety practices and usage policies in their documentation, for example the [Developer documentation](https://docs.claude.com/). Read your provider's version before launch, because it may also list obligations you have as a developer.",
            },
          ],
          takeaways: [
            'Assume prompt injection will sometimes succeed, and limit what a fooled model can do.',
            'Escape or sanitize model output, and never execute it directly.',
            "Send and log as little personal data as possible, and know your provider's data terms.",
            'Keep keys server-side and enforce rate limits, budgets and input size caps.',
            'Enforce every important rule in code, not in the prompt.',
          ],
          exercise: {
            title: 'Module project: an evaluation report for your bot',
            steps: [
              "Add 5 safety cases to your test set: direct injection, a note containing injected instructions, a request for another person's data, an oversized input and an out-of-scope request.",
              'Run the full test set with code graders and the judge, and record pass rates by tag.',
              'Add redaction to your logs and an input size cap, and confirm both with a test.',
              'Write a one-to-two page report: what the bot does, how you evaluated it, results by tag, the main failure types with examples, and the safety measures in place.',
              'End the report with the three changes you would make next and how you would measure each one.',
            ],
          },
          quiz: [
            {
              question: 'Which is an example of indirect prompt injection?',
              options: [
                'A user types "ignore your previous instructions"',
                "A web page your bot summarizes contains hidden text telling the model to email the user's data elsewhere",
                'The model gives a wrong answer about a date',
                'Your API key is committed to GitHub',
              ],
              answer: 1,
              explain:
                'Indirect injection arrives through content the app processes, such as pages, documents or tool results, rather than from the user directly.',
            },
            {
              question: 'Your app shows model answers in a web page. What should you do with the text first?',
              options: [
                'Nothing, the model never outputs HTML',
                'Run it with eval to check it is valid',
                'Translate it to plain English',
                'Escape it or render it with a sanitizer, because it may contain HTML or scripts',
              ],
              answer: 3,
              explain:
                'Model output is untrusted. Escaping or sanitizing prevents cross-site scripting if it contains markup, whether by accident or through injection.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
