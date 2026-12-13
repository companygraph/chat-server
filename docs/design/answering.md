# Answering

A message is answered by a model that may only ask the MCP host's tools, so every claim in the answer comes from what a tool returned, and the page links each entity the answer read to where it is mastered. Everything that can refuse a message does so before the model is asked, so a refusal costs nothing.

```mermaid
sequenceDiagram
  autonumber
  participant Page as Page (chat.js)
  participant Route as Route (http.mjs)
  participant Answer as Loop (loop.mjs)
  participant Model as Model (Claude)
  participant Host as MCP host
  participant Judge as Judge (verdict.mjs)
  participant Log as Kept questions
  Page->>Route: POST /chat, messages and lang
  Route->>Route: Host, Origin, header, size, shape, the address's hour
  alt refused at the door
    Route-->>Page: refusal as JSON, with retryAt where it lifts
  else accepted
    Route->>Answer: answer(messages, lang)
    Answer->>Host: the model's types and questions
    Answer->>Answer: system prompt (prompt.md)
    loop each round, at most MAX_ROUNDS
      Answer->>Answer: meter reserves the call
      Answer->>Model: system, tools, conversation
      Model-->>Answer: text, held until the round ends
      Answer->>Answer: meter settles what the call cost
      opt the round calls no tool
        Answer-->>Page: text, the answer
      end
      opt the model calls tools
        Answer->>Host: each call, a list sized to a page
        Host-->>Answer: the tool's answer, cut to size
        Answer-->>Page: cite, names, diagram
        Answer->>Answer: naming note after the tool answers
      end
    end
    Note over Answer,Model: the last request forbids a call and says to answer from what came back
    opt the deployment checks its answers
      Answer->>Judge: text, entities returned, their evidence
      Judge-->>Page: verdict, each claim and its standing
    end
    Answer-->>Page: done: provenance, spent, day left, the answer's language
  end
  Route->>Log: the question, its language, what the loop saw
```

## The steps

**At the door** (`lib/http.mjs`). A POST is refused, in this order, for a Host the deployment did not name, an Origin it did not name, a missing `X-Chat` header, a body over the cap, a body that is not the shape, and an address over its hour. A refusal before the stream is JSON with a code, and a limit that lifts by itself names the moment in `retryAt`. The caps are in `lib/shape.mjs`, and the codes in the [interface](../INTERFACE.md).

**Before the first call** (`lib/loop.mjs`, `answer()`). The shape is checked again and the conversation cut to its window (`lib/shape.mjs`). The host's types and questions are read, cached per commit (`lib/host.mjs`), and the system prompt is built as [The prompt](prompt.md) shows. Every call reserves its estimate from the meter and settles at once against what it cost (`lib/meter.mjs`), so a spent day or month refuses the next call and never one already made.

**A round.** The model is sent the system prompt, the host's tools and the conversation, and its text is held until the round ends: sent where the round calls no tool, since that text is the answer, and never where it calls one, since that text is the model saying what it will do. Each tool it calls goes to the host, a list with a page that arrives whole (`pageSized()` in `lib/shape.mjs`), and the answer is cut to the size `truncate()` allows before the model reads it. One entity answered is a `cite`, every entity a list named is a `names` event, and a picture the host drew is a `diagram` event the page draws while the model reads only a note of it. The chat sets `file` on a `diagram` call itself (`withFile()`): true for a flow drawn step by step, whose file goes to the page, and left out for every other shape; a flow's answer that is no picture reaches the model with its file taken out (`withoutFile()`). Where a model that takes no flow pack refuses a flow drawn step by step, as a type no schema declares, the model reads instead that the model does not describe those steps yet, to say in one sentence before it answers in words (`noFlowPack()`); every other refusal it reads as the host gave it. After the tool answers the model reads the naming note (`nameNote()` in `lib/prompt.mjs`), the last thing before it writes.

**The last request** forbids a tool call and says to answer from what the tools returned (`FINAL_NOTE` in `lib/model.mjs`). A silence is asked once more as the last request; an answer the output limit cut is not a silence, and `done` says `cut`.

**After the text.** Where the deployment checks its answers, the judge reads each claim against the tool answers that carried the entities it names (`lib/verdict.mjs`), within its own budget, and sends `verdict` before `done`; a check that could not run sends nothing. `done` names the commit the answer was read at, what the message cost, what is left of the day, and the language the answer is written in, read from its words.

**What is kept.** Once the visitor has the answer or the refusal, one line goes to the log: the question as sent, its language, and what the loop saw, the entities cited, the calls, the empty ones and the rounds (`keep()` in `lib/http.mjs`). No address and no word of the answer.
