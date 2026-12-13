# A flow is drawn, the chat server's part — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The chat asks for a flow step by step where a visitor asks for one, words what the picture shows from what the server lists, and hands the flow's file through to the widget, without the file ever reaching the model.

**Architecture:** Three places in two files. `DIAGRAM_RULE` in `lib/prompt.mjs` tells the model when the shape is `steps`. In `lib/loop.mjs`, `diagramOf` keeps the new fields of the server's answer, `diagramNote` gains a branch that words them, and the `diagram` event carries the file and its elements on. The chat adds `file: true` to the call itself, so the model neither asks for the file nor sees it.

**Tech Stack:** Node 22+, `node:test`, a real MCP server in-process over the meta-model's example with a scripted model, as the suite has it.

**Spec:** `companygraph/meta-model`, `docs/superpowers/specs/2026-12-12-a-flow-is-drawn-design.md`, "The name in code" and "Part 4: the chat server words it". The contract it reads is "Part 2" there, as built by the MCP server's plan `docs/superpowers/plans/2026-12-13-a-flow-is-drawn.md` in `companygraph/mcp-server`.

## Global Constraints

- The mark of the notation stands in no identifier, no test name, no string of the prompt or a note and no commit message. The shape is `steps`; the fields are `xml` and `elements`.
- The model states only what the note lists, as for every picture. The note's new branch is English, as every note is; the answer's language follows the visitor's.
- The flow's file never enters the model's context or the answer check's evidence: neither the note nor any text handed to the model holds `xml`.
- `Step`, `steps` and `stepOf` in `lib/loop.mjs` are the scenario's and stay so. What this plan adds is named for the path: `path`, `asks`, `splits`, `joins`, `messages`.
- `test/portability.test.mjs` refuses a name of an entity of the example in `lib/` and `bin/`, comments included. Once the fixture holds the flow pack that includes its steps' and step kinds' names: name none in a comment or a string.
- A change of the rule's wording changes `types/lib/prompt.d.mts`: `npm run build`, and commit what it wrote; `npm run build:check` holds it.
- A note that asks what a prompt rule forbids gets its exception named in the rule and pinned by a test. This plan's note asks nothing the rule forbids; if the build finds it must, the rule names it and a test pins it.
- Commits: `--author "Implementer <implementer@companygraph.io>"`, a subject that is a sentence in plain words, a prose body, one line beginning `Verified:` naming what ran and passed, then `Process: Delivery`, `Phase: Implement`, `Track: Code` and `Co-Authored-By` with no blank line between them. This plan's own commit is the Planner's, `Phase: Plan`, `Track: Prose`.
- `export PATH=/opt/homebrew/bin:$PATH` before any command. Before each commit: `npm test`, `npm run typecheck`, `npm run build:check`, `sh conventions/conventions-format`, `sh conventions/conventions-check`.
- Nothing is merged, tagged, released or re-pinned without the owner's word. No deployment moves in this plan.

## Review Focus

1. A visitor who asks how a process runs as a whole must still get `process`, one who asks how a use case runs `scenario`, and one who asks for the sequence of an aggregate `flow`; only a flow by its name or a phase step by step is `steps`. Pinned in Task 2 by the rule's words and measured in Task 5.
2. Where `steps` refuses a phase because no flow realizes it, the model must answer in words as it does today and draw nothing. Pinned in Task 2.
3. A flow whose path has more rows than a note holds must say how many it left out, never state a row the note does not list. Pinned in Task 3.
4. A message to or from an outside party has an end with no id: the note must name the party by its words and the answer must not call it a step. Pinned in Task 3.
5. An older host, which has no `steps`, refuses the shape, and an older widget ignores `xml`: neither may break an answer. Pinned in Task 4.

---

## Repositories and worktrees

| Worktree | Branch |
| --- | --- |
| `~/git/companygraph/chat-server-takes-the-server` | `takes-the-server`, Task 1 |
| `~/git/companygraph/chat-server-a-flow-is-drawn` | `a-flow-is-drawn`, Tasks 2 to 5, cut from `main` once Task 1 is merged |

Each runs `sh conventions/conventions-sync sync` and `npm ci` once before its first test. The local clone's `test/fixtures` is older than the pin and proves nothing.

---

### Task 1: The chat takes the MCP server that draws a flow

The suite runs a real server in-process, so `steps` can be tested only once the pinned server has it. This task waits for the MCP server's release with the shape; until `npm view @companygraph/mcp-server version` gives it, stop and say so.

**Files:** `package.json` and `package-lock.json` (the development dependency `@companygraph/mcp-server`, exact), `test/helpers.mjs` (`EXAMPLE_PACKS` gains `"flow"`), and whatever the suite then asks of existing tests.

- [ ] **Step 1:** Move the pin with `npm install --save-dev --save-exact @companygraph/mcp-server@<that release>`; `npm test` fetches the meta-model at the tag that server pins.
- [ ] **Step 2:** Add `"flow"` to `EXAMPLE_PACKS`, as commit `d05f302` added the requirements pack. Run the suite. A test that counts the example's types or entities, or the portability test over names the pack brings, may fail: change the count to what the example now holds, and where a name of the pack stands in `lib/` or `bin/`, reword the comment or string that holds it. Say each change in the commit.
- [ ] **Step 3:** The commands of the Global Constraints. Commit, subject `Take the MCP server that draws a flow step by step`. Push, `gh pr create`, stop for the owner's word.

---

### Task 2: The rule says when a flow is drawn

**Files:** `lib/prompt.mjs` (`DIAGRAM_RULE`), `types/lib/prompt.d.mts` (built), `test/prompt.test.mjs`, `docs/design/prompt.md` where it describes the rule.

**The words.** The list of shapes ends `… usecase, scenario, requirements or steps`. After the sentence on the sequence or the lifecycle of a context or an aggregate, one sentence is added:

> One who asks to see a flow by its name, or how a phase runs step by step, is shown shape steps alone, with the flow's or the phase's id; a process as a whole stays shape process, how a use case runs stays shape scenario, and the sequence of a context or an aggregate stays shape flow, so the type of what is asked about says which; where steps refuses, the answer says in one sentence that the model does not describe those steps yet and goes on in words.

The rule's opening does not change, so `test/design.test.mjs` holds as it is.

- [ ] **Step 1: Failing tests** in `test/prompt.test.mjs`: the list of shapes as above, replacing the pinned list at line 204; the new sentence, whole; and that the three older sentences it stands beside, the process's opening, the scenario's and the sequence's, are unchanged.
- [ ] **Step 2:** They fail on the list and on the missing sentence.
- [ ] **Step 3:** Change the rule; `npm run build`; make `docs/design/prompt.md` say that the rule tells four pictures of a running thing apart by the type asked about.
- [ ] **Step 4:** The commands of the Global Constraints.
- [ ] **Step 5:** Commit, subject `The chat is told when a flow is drawn step by step`.

---

### Task 3: The note words a flow

**Files:** `lib/loop.mjs` (`Diagram` typedef, `diagramOf`, `diagramNote`), `test/loop.test.mjs`.

**Interfaces:**

- Consumes, from the server's answer for `steps`: `nodes` with `lane` on a step, `path: { from, to, when }[]`, `asks: { step, question }[]`, `splits: string[]`, `joins: string[]`, `messages: { from: { id, name }, to: { id, name }, name }[]`, every id an entity's and an end's `id` null for an outside party.
- Produces: `diagramOf` keeps the five fields for `shape === "steps"` alone, each entry held to its form as `transitions` and the scenario's `steps` are, and a `steps` answer with nodes is a picture. `diagramNote` writes for it:

```js
// who: one for each step that has a lane, in the nodes' order
`${step} is done by ${lane}`
// path: one for each row, by the steps' titles; the question is the asking step's
`${from} leads to ${to}`
`${from} leads to ${to} where the answer to "${question}" is ${when}`
// splits and joins
`after ${step} every path is taken at once`
`${step} waits for every step that leads to it`
// messages; an end with no id is named by its words
`${from} sends a message to ${to}`
`${from} sends "${name}" to ${to}`
```

They are the note's `relations`, each as `{ says }`, in that order and under the note's existing cap, with `relationsOmitted` where the cap cuts, as the lifecycle's are. The note's `nodes` carry `lane` beside `title` and `type` for this shape. One key `steps` explains the picture, in the form of the process's: each node is a step of the flow or another flow it exchanges messages with; a step is done by the lane named; a relation with an answer is taken only on that answer; the picture reads left to right, a diamond stands where the path splits or comes together and decides nothing, and a dashed line is a message; state who does a step only as `is done by` says it, and never that a lane owns a step. A step whose id is no node of the picture is named by its id's node where there is one and left out of the relation where there is none.

- [ ] **Step 1: Failing tests** in `test/loop.test.mjs`, over the example's flow that has a question and a message, through the in-process host as the process's test runs: `the note of a flow says who does each step, what follows what and on which answer, and which message goes where` (the relations, whole, written by hand from the example's pages); `a split and a join are said of their steps` and `an outside party is named by its words` (hand-written answers injected by replacing `host.call`, as the suite does at lines 992 and 1155); `a path longer than the note holds says how many relations it left out`; `the other shapes' notes are what they were` (the process's and the scenario's notes over the example, byte for byte against the suite's present expectations).
- [ ] **Step 2:** They fail on a note with the generic relations and no `steps` key.
- [ ] **Step 3:** Build it.
- [ ] **Step 4:** The focused tests, then the commands of the Global Constraints.
- [ ] **Step 5:** Commit, subject `The chat words a flow from its path, its questions and its messages`.

---

### Task 4: The chat asks for the file and hands it on

**Files:** `lib/loop.mjs` (where the tool call's arguments are passed to the host, `diagramOf`, the `diagram` event), `test/loop.test.mjs`, `docs/INTERFACE.md` (the `diagram` event).

- The call: where the model calls `diagram` with `shape: "steps"`, the chat sends `file: true` with it, whatever the model wrote for `file`; every other call goes to the host as the model wrote it.
- `diagramOf` keeps `xml`, a string, and `elements`, entries of `{ element, id }` with both strings, for `steps` alone.
- The event: `xml` and `elements` go to the widget with what goes today; `path`, `asks`, `splits`, `joins` and `messages` are the note's and are left out of the event, as `transitions` and the scenario's `steps` are. The line that builds the event is pinned by a test as text: change the two together.
- The model: what it is given for a `steps` call is the note, and where an answer is no picture, the host's text with `xml` taken out.

- [ ] **Step 1: Failing tests:** `the chat asks for a flow's file itself` (the host receives `file: true` for `steps` where the scripted model sent none, and receives no `file` for `process`); `the diagram event of a flow carries its file and its elements, and none of the note's fields` (the event's keys, exactly); `the model is never given a flow's file` (neither the tool result the model reads nor the check's evidence holds `<?xml` or the key `xml`, for a picture and for a `steps` answer made no picture by an injected answer without nodes); `a host that does not know steps refuses and the answer goes on in words` (an injected `invalid_argument`: no `diagram` event, the model is given the host's sentence); `an answer without a file is a picture still` (a `steps` answer with no `xml`: the event has no `xml` key and the Mermaid source as today).
- [ ] **Step 2:** They fail on the argument, the missing keys and the fields that reach the event.
- [ ] **Step 3:** Build it; `docs/INTERFACE.md` says what the event carries for a flow and that a widget that does not know the two fields draws the Mermaid source.
- [ ] **Step 4:** The focused tests, then the commands of the Global Constraints.
- [ ] **Step 5:** Commit, subject `A flow's file goes to the widget and never to the model`.

---

### Task 5: Measured, then the pull request

The change to the prompt is measured by hand, as prompt changes are here: a local MCP host over the meta-model's example from the pinned server, a control chat from the last tag and a chat from this branch, each started with the provider's key from `~/.config/chat-local.env`, and a throwaway script outside the repository that asks and prints the shape drawn, the note's relations and the answer. The recipe is Task 4 of `docs/superpowers/plans/2026-09-27-an-answer-can-show-a-diagram.md`.

- [ ] **Step 1:** If the machine has no working key for the model provider, stop here: push the branch, open the pull request as a draft whose description says in its first paragraph that the prompt is not measured and why, and tell the owner. Do not write a measurement that did not run.
- [ ] **Step 2:** Ask each of these five times, in English and in German, on the control and on the branch: a flow by its name; how a phase that a flow realizes runs step by step; and as controls, how the process as a whole runs, and the sequence of an aggregate's commands and events on a host that has the software pack. Then once each: how a phase no flow realizes runs.
- [ ] **Step 3:** Read every answer. Record for each question and language how many of five drew the right shape, how many stated a relation the note does not list, and how many named a lane as an owner. The controls draw what they draw on the control chat.
- [ ] **Step 4:** Stop every server by the PID it was started with. Push, `gh pr create` with the counts in the description and in the last commit's `Verified:` line, and stop. The release, the four deployments and their order after the sites have the widget are the owner's.
