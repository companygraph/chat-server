# A flow shows its success path — the chat server's part

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A flow's `success` reaches the widget with the picture, its ways reach the model in words as the path does, and the file's ids on the path never reach the model.

**Architecture:** `diagramOf` in `lib/loop.mjs` keeps only the fields it lists for a `steps` picture, so it learns `success`. The picture's event to the widget is the picture less the fields only the note reads, so `success` goes to the widget whole. `diagramNote` states each way in one line beside the path's. `withoutFile`, which shapes the host's text for an answer that is no picture, takes `success.elements` out with `xml` and `elements`. The prompt does not change.

**Tech Stack:** Node ESM, `node:test`, `@companygraph/mcp-server` as a development dependency the tests run a real host over.

**Spec:** companygraph/meta-model `docs/superpowers/specs/2026-12-14-a-flow-shows-its-success-path-design.md`, sections “The answer” and “The order”; the server's answer as companygraph/mcp-server 0.81.0 declares it.

## Global Constraints

- The development pin is `"@companygraph/mcp-server": "0.81.0"` in `package.json`, resolved by `npm install`, never `--prefer-offline`; 0.81.0 takes meta-model 0.104.0, whose example marks its three good ends.
- The field as the host answers it: `success: { ways: { end: string, steps: string[] }[], elements?: string[] }`; `ways` on every `steps` answer, `elements` only with the file.
- `diagramOf` keeps `success` only on a `steps` picture, `ways` whose `end` is a string and whose `steps` are strings, and `elements` only where it keeps the file (`xml` a string).
- The model never reads a file id: not through the note, not through `withoutFile`.
- `DIAGRAM_RULE` and every other prompt text stay as they are (the design's call: the model reads the ways as it reads the path).
- Commits: `--author "Implementer <implementer@companygraph.io>"`, trailers `Process: Delivery`, `Phase: Implement`, `Track: Code`, then `Co-Authored-By`; messages in the git register of `conventions/WRITING.md`, ending `Verified: …`.

## Review Focus

- A host answer whose `success` is malformed (no `ways`, a way without `end`, `steps` not strings): the picture is still drawn and `success` is left out or filtered, never passed half-checked. Test in Task 2.
- A steps answer without the file: the widget's event carries `success.ways` and no `elements`. Test in Task 2.
- A way whose end or a step the picture holds no node for: the note leaves that step out, as `pathOf` leaves out a row naming no node, and says nothing it cannot name. Test in Task 2.
- A diagram answer that is no picture but carries `success.elements` in its text: `withoutFile` takes them out and keeps `ways`. Test in Task 2.

---

### Task 1: The host the tests run is 0.81.0

**Files:**

- Modify: `package.json:73`, `package-lock.json`
- Possibly modify: test expectations over the example that move with meta-model 0.104.0

**Interfaces:**

- Produces: a test host whose `steps` answers carry `success`.

- [ ] **Step 1: Move the pin** with `npm install @companygraph/mcp-server@0.81.0 --save-dev --save-exact`, and read `packages["node_modules/@companygraph/mcp-server"].version` in `package-lock.json` — expected: `0.81.0`.
- [ ] **Step 2: Run** `npm test` (its `pretest` fetches the fixtures) — expected: PASS, or failures only where an expectation counted the example's answer; each such expectation moves with a one-line reason in the commit body, and none is a refusal of `success`, since `diagramOf` drops a field it does not list.
- [ ] **Step 3: Commit** — subject `The tests run a host that draws success paths`.

### Task 2: Success reaches the widget and the note

**Files:**

- Modify: `lib/loop.mjs:76-92` (the `Diagram` typedef and its comment), `:175-220` (`diagramOf`), `:409-428` (`pathOf` in `diagramNote`), `:609-620` (`withoutFile`)
- Test: `test/loop.test.mjs`

**Interfaces:**

- Consumes: the host's `success` as in Global Constraints.
- Produces: the widget's `diagram` event for a `steps` picture carries `success: { ways: { end: string, steps: string[] }[], elements?: string[] }`; the design plan's widget reads `success.elements` from it.

- [ ] **Step 1: Write the failing tests** in `test/loop.test.mjs`, beside the flow tests at line 1237, over the real host:
  - `a flow's success path reaches the widget with its file, and the model in words without it`: ask `diagram` `{ shape: "steps", id: "flows/build-a-change" }` (the chat adds `file: true`); the one `diagram` event has `success.ways` of length 1, its `end` the id of Change handed to release, and `success.elements` non-empty, each occurring in the event's `xml`; the note's `steps` holds exactly one line that starts `the success path to Change handed to release runs` and names, in order, the seven steps' titles; the note's JSON contains none of `success.elements`.
  - `diagramOf keeps a well-formed success and nothing else`: a hand-made host answer with `success: { ways: [{ end: "a", steps: ["s", 1] }, { steps: [] }], elements: ["x"] }` and no `xml` gives `success: { ways: [{ end: "a", steps: ["s"] }] }`; with `xml` it also keeps `elements: ["x"]`; with `success` absent or not an object, the picture has no `success`; a `process` answer carrying `success` keeps none.
  - `a way naming a step the picture does not hold leaves that step out of its line`: a hand-made answer whose way names an id with no node — the line names only the titles it holds, and a way whose end has no node gives no line.
  - `withoutFile takes the path's file ids out and keeps its ways`: `withoutFile(JSON.stringify({ shape: "steps", success: { ways: [{ end: "a", steps: ["a"] }], elements: ["Step_a"] }, xml: "<x/>" }))` parses to an object with `success: { ways: [...] }` and neither `xml` nor `success.elements`.
- [ ] **Step 2: Run** `node --test test/loop.test.mjs` — expected: the new cases FAIL.
- [ ] **Step 3: Implement** in `lib/loop.mjs`: the typedef gains `success?: { ways: { end: string; steps: string[] }[]; elements?: string[] }` and the comment above it one sentence; `diagramOf` reads `success` on a `steps` picture with the file's rule; `pathOf` adds, after the messages, for each way whose end has a title, `the success path to ${end} runs through ${titles}` with `titles` the titles of its steps the picture holds, joined `", "` and `" and "` as the note joins a list elsewhere, the end last; `withoutFile` also takes `success.elements` out where `success` is an object, and its test for whether to touch the text reads `success` too. The line in `answer` that builds the widget's event stays as it is, so `success` goes to the widget whole.
- [ ] **Step 4: Run** `npm test` — expected: PASS; `npx tsc --noEmit` where the repository runs it, and `sh conventions/conventions-check && sh conventions/conventions-format` — expected: clean.
- [ ] **Step 5: Measure by hand** with the provider key read through a fresh `zsh -ic` (never printed): run the local chat over the example host and ask “Show me the flow Build a change”; the answer names the success path in the words of the note's line or not at all, and says nothing of a file id. Record the answer's first lines in the PR body; where no key works, the PR is a draft that says “not measured”.
- [ ] **Step 6: Commit** — subject `A flow's success path reaches the widget and the model's note`.

After Task 2 the branch is pushed, a pull request opened and the work stops for the owner's merge word; the chat server's release (a minor, its number the owner's) waits for the widget, as the flow's own release did, so the deployments move once for both.
