// The model and what a request to it looks like. The table of models, efforts and price weights
// lives in models.mjs, so that the request and the meter read the same figures; a deployment
// does not choose the model, and a request takes the reader's choice or today's default.
//
// Two providers answer the same request: Vertex AI in the deployment's own project, or the
// Anthropic API direct, with a key or with the service's own identity traded for a short-lived
// token. Both speak the same Messages surface, so one `turn` covers every client; only how the
// client is built differs.
//
// Two marks carry the cache. The system text is one, and it covers the tools with it, since a
// request renders tools, then system, then messages, and a mark caches everything up to itself.
// The other is the last block of the last message, because the prefix up to the newest block is
// exactly what the next round and the next message of a conversation resend: mark the tail and
// each round pays the cache-hit price for every round before it.
import Anthropic from "@anthropic-ai/sdk";
import { oidcFederationProvider } from "@anthropic-ai/sdk/lib/credentials/oidc-federation";
import { WorkloadIdentityError } from "@anthropic-ai/sdk/lib/credentials/types";
import { DEFAULT_MODEL, DEFAULT_CHOICE, MODELS, outputLimit } from "./models.mjs";
import { ChatError } from "./errors.mjs";
import { ANTHROPIC_API, TOKEN_TIMEOUT_MS } from "./credential.mjs";

/**
 * @import { Config, Federation } from "./config.mjs"
 * @import { IdentityTokenSource } from "./platform.mjs"
 */

/**
 * The request one turn sends: the Messages surface's own streaming parameters.
 * @typedef {Anthropic.MessageStreamParams} Request
 */
/**
 * The part of a client a turn uses, which the Anthropic SDK's client and the Vertex one share.
 * @typedef {{ messages: { stream: (request: Request, options: { signal?: AbortSignal | undefined; timeout?: number }) => { on: ((event: "text", listener: (delta: string) => void) => unknown) & ((event: "streamEvent", listener: () => void) => unknown); finalMessage: () => Promise<Anthropic.Message> } } }} MessagesClient
 */
/**
 * What a turn is given beside the request: the reader's signal, how long the call may run,
 * `whole` where that time bounds the whole call and not only its headers, and `onStart`, called
 * once when the provider's stream begins, which is when the call has reached the model.
 * @typedef {{ signal?: AbortSignal | undefined; timeoutMs?: number | undefined; whole?: boolean | undefined; onStart?: (() => void) | undefined }} TurnOptions
 */
/**
 * What the loop needs of a model: who it is, who answers for it and with what credential, and `turn`.
 * @typedef {{ name: string; provider: string; credential: string; turn: (request: Request, onText: (delta: string) => void, options?: TurnOptions) => Promise<Anthropic.Message> }} Model
 */

export const MODEL = DEFAULT_MODEL;
export const WEIGHTS = MODELS[DEFAULT_MODEL].weights;

const ephemeral = /** @type {{ type: "ephemeral" }} */ ({ type: "ephemeral" });

// The caller's conversation is the loop's own array, and it is read again on the next round, so
// the mark is written on copies: a new list, a new last message, a new last block.
/** @param {Anthropic.MessageParam[]} messages */
function markTail(messages) {
  if (messages.length === 0) return messages;
  const last = messages[messages.length - 1];
  const content = /** @type {Anthropic.MessageParam["content"]} */ (typeof last.content === "string"
    ? [{ type: "text", text: last.content, cache_control: ephemeral }]
    : last.content.map((b, i) => (i === last.content.length - 1 ? { ...b, cache_control: ephemeral } : b)));
  return [...messages.slice(0, -1), { ...last, content }];
}

// The last request forbids a tool call, and says so. Told only by tool_choice, a model that
// still meant to call one answers with nothing, a message of no blocks and one output token,
// and the visitor reads no answer at all. So the final request adds this sentence after the
// last tool's answer, and the model writes from what it has.
//
// The note alone is not enough: with the tools still listed, the same request answered with
// nothing about half the time on a replay (4 of 8), and the same request again, which is what
// the second ask was, answers the same way. So the second ask lists an empty set of tools and
// names no choice, leaving the model nothing it could still mean to call; on the same replay,
// 0 of 40 were silent, and each answer was whole. The list is empty rather than left out: a
// request with no `tools` at all was silent 2 of 24 times. It is the second ask and not the
// first because the tools stand before the system text in the cache, so a request without them
// writes the whole prefix anew, which a rare retry can afford and every message cannot.
export const FINAL_NOTE = "No further tool can be called in this message. Write the answer now from what the tools have answered, naming the entities it rests on, and where they did not say, say the model does not say.";

// On copies, like the mark: the loop reads its own array again on no round after the final one,
// but a caller's message is not this module's to rewrite.
/** @param {Anthropic.MessageParam[]} messages */
function withFinalNote(messages) {
  if (messages.length === 0) return messages;
  const last = messages[messages.length - 1];
  if (last.role !== "user") return messages;
  const content = typeof last.content === "string" ? [{ type: "text", text: last.content }] : last.content;
  return /** @type {Anthropic.MessageParam[]} */ ([...messages.slice(0, -1), { ...last, content: [...content, { type: "text", text: FINAL_NOTE }] }]);
}

// A thinking block is signed over everything before it, the tool list included, so the second
// ask, which lists none, may not send one back: Fable 5.2 refuses it with a 400 on every account,
// and Fable 5.1, Opus 5.5 and Sonnet 5.5 do on an account the check applies to, while the first
// final request, which lists the same tools, passes on each. Left out, the blocks cost nothing and
// the answer comes back whole, measured on all four and on Sonnet 5; the text and the calls stay,
// so the model still reads what it asked and what it was told. Opus 5.6 runs the check on every
// account too, by Anthropic's migration guide. On copies, like the note.
/** @param {Anthropic.MessageParam[]} messages */
function withoutThinking(messages) {
  return messages.map((m) => (m.role === "assistant" && Array.isArray(m.content)
    ? { ...m, content: m.content.filter((b) => b.type !== "thinking" && b.type !== "redacted_thinking") }
    : m));
}

/**
 * @param {{ system: string; tools: Anthropic.Tool[]; messages: Anthropic.MessageParam[]; final?: boolean; again?: boolean; choice?: import("./models.mjs").Choice }} turn
 *   `final` is the last request, which forbids a call; `again` is that request asked a second
 *   time after a silence, with an empty tool list.
 * @returns {Request}
 */
export function params({ system, tools, messages, final = false, again = false, choice = DEFAULT_CHOICE }) {
  /** @type {Request} */
  const r = {
    model: choice.model,
    max_tokens: outputLimit(choice.effort),
    output_config: { effort: choice.effort },
    system: [{ type: "text", text: system, cache_control: ephemeral }],
    messages: markTail(again ? withFinalNote(withoutThinking(messages)) : final ? withFinalNote(messages) : messages),
  };
  r.tools = again ? [] : tools;
  if (final && !again) r.tool_choice = { type: "none" };
  return r;
}

// A 429 is the project's quota for the minute, which is the fence working rather than a defect,
// so the visitor gets the sentence that says to come back, and the moment one minute on, the
// quantum the quota is counted in; the SDK's error carries nothing more exact that this reads.
// Anything else is what it was.
/**
 * @param {unknown} err
 * @param {() => number} [now]
 */
export const asChatError = (err, now = Date.now) =>
  (/** @type {{ status?: number } | undefined} */ (err))?.status === 429 ? new ChatError("busy", "the model is busy; try again in a minute", { retryAt: now() + 60_000 }) : err;

// `turn` is the one thing the loop needs of a model: send a request, forward text as it comes,
// hand back the final message. A test's fake implements the same and nothing else.
//
// A call has reached the model once its stream begins, at the first event the provider sends,
// which for the Messages stream is `message_start`; `onStart` is told then, and once. A call the
// provider refused before that — a 429, a credential or its exchange, an HTTP error, a client
// that would not build — sent no event and began nothing, which is what lets the loop charge a
// reader's cut call and not a refused one.
//
// The SDK's own `timeout` arms only until the response's headers arrive, so a stream that has
// begun runs on past it, and a header timeout is retried. That is a visitor's ordinary call, as
// it was at v0.37.0. A call asked to be bound `whole` is ended at its time with a signal of its
// own beside the caller's, which the caller's still reads as its own. A call cut so is `busy`
// with the moment one minute on: no code says that a call ran out of time, the model did not
// answer within what the message could give it, and asking again is what helps. A reader who
// left is the caller's abort, as before, never this.
//
// The client is built on the first turn and kept, not at start: the Vertex SDK is loaded only
// then, and its constructor begins resolving Google's credentials, which a process that never
// answers a message — a test run, a build — has none of. A build that failed is forgotten, so
// the next turn tries again rather than repeat one failure for the life of the process.
/**
 * @param {string} provider
 * @param {string} credential
 * @param {() => MessagesClient | Promise<MessagesClient>} build
 * @param {{ inference_geo?: "global" | "us" }} [extra] what every request of this model carries beside the turn's own
 * @returns {Model}
 */
function over(provider, credential, build, extra = {}) {
  /** @type {Promise<MessagesClient> | undefined} */
  let client;
  return {
    name: MODEL,
    provider,
    credential,
    /**
     * @param {Request} request
     * @param {(delta: string) => void} onText
     * @param {TurnOptions} [options]
     */
    async turn(request, onText, { signal, timeoutMs, whole = false, onStart } = {}) {
      const timer = whole && timeoutMs !== undefined ? AbortSignal.timeout(timeoutMs) : undefined;
      const bound = timer && signal ? AbortSignal.any([signal, timer]) : (timer ?? signal);
      try {
        client ??= Promise.resolve().then(build).catch((err) => { client = undefined; throw err; });
        const c = await client;
        const stream = c.messages.stream({ ...request, ...extra }, timeoutMs === undefined ? { signal: bound } : { signal: bound, timeout: timeoutMs });
        stream.on("text", (delta) => onText(delta));
        let begun = false;
        if (onStart) stream.on("streamEvent", () => { if (!begun) { begun = true; onStart(); } });
        return await stream.finalMessage();
      } catch (err) {
        if (timer?.aborted && !signal?.aborted) throw new ChatError("busy", "the model did not answer in time; try again in a minute", { retryAt: Date.now() + 60_000 });
        throw asChatError(err);
      }
    },
  };
}

/** @param {() => MessagesClient | Promise<MessagesClient>} build */
export const overForTest = (build) => over("test", "none", build);

/** @param {{ project: string | null; region: string | null }} where */
export const vertexModel = ({ project, region }) =>
  over("vertex", "google", async () => {
    const { AnthropicVertex } = await import("@anthropic-ai/vertex-sdk");
    return new AnthropicVertex({ projectId: project, region, maxRetries: 1, timeout: 60_000 });
  });

// The fault of a credential, this module's own or the SDK's about the exchange, on the error or
// the one it wraps; null for any other, whose message may repeat the request.
/**
 * @param {unknown} err
 * @returns {(Error & { statusCode?: number }) | null}
 */
export const credentialFault = (err) => (/** @type {(Error & { statusCode?: number }) | undefined} */ ([err, (/** @type {{ cause?: unknown } | undefined} */ (err))?.cause].find((e) => (/** @type {Error | undefined} */ (e))?.name === "CredentialError" || e instanceof WorkloadIdentityError))) ?? null;

// The Anthropic API direct: the same Messages surface and the same model id, with a key, or with
// the service's identity traded through workload identity federation for a token that lives
// minutes, which the SDK's own cache refreshes before it lapses. The key and the auth token are
// stated as null on the federated client, since the SDK otherwise reads a key from the
// environment and a key outranks every other credential. The key is the design's documented
// swap for a project whose Vertex quota is not granted, and either way the Console workspace's
// spend limit is the hard monthly stop. The identity token comes from the platform the service
// runs on, chosen by CHAT_IDENTITY and handed in, so this module names no cloud.
/**
// A region, where one is given, rides on every request as `inference_geo`; none given, the
// request names none and the Console workspace's default decides.
/**
 * @param {{ apiKey?: string | undefined; federation?: Federation; identityToken?: ((fetchFn: typeof globalThis.fetch, options: { timeoutMs: number }) => () => Promise<string>) | undefined; fetch?: typeof globalThis.fetch; tokenTimeoutMs?: number; inferenceGeo?: "global" | "us" | null }} options
 */
export const anthropicModel = ({ apiKey, federation, identityToken, fetch: fetchFn = globalThis.fetch, tokenTimeoutMs = TOKEN_TIMEOUT_MS, inferenceGeo = null }) => {
  if (!apiKey && !identityToken) throw new Error("a federated model needs an identity token source");
  const extra = inferenceGeo ? { inference_geo: inferenceGeo } : {};
  return apiKey
    ? over("anthropic", "key", () => new Anthropic({ apiKey, maxRetries: 1, timeout: 60_000 }), extra)
    : over("anthropic", "federation", () => new Anthropic({
      apiKey: null,
      authToken: null,
      credentials: oidcFederationProvider({
        identityTokenProvider: (/** @type {NonNullable<typeof identityToken>} */ (identityToken))(fetchFn, { timeoutMs: tokenTimeoutMs }),
        federationRuleId: (/** @type {Federation} */ (federation)).ruleId,
        organizationId: (/** @type {Federation} */ (federation)).organizationId,
        serviceAccountId: (/** @type {Federation} */ (federation)).serviceAccountId,
        workspaceId: (/** @type {Federation} */ (federation)).workspaceId ?? undefined,
        baseURL: ANTHROPIC_API,
        fetch: (url, init = {}) => fetchFn(url, { ...init, signal: init.signal ?? AbortSignal.timeout(tokenTimeoutMs) }),
      }),
      fetch: fetchFn,
      maxRetries: 1,
      timeout: 60_000,
    }), extra);
};

/**
 * @param {Config} config
 * @param {{ identityToken?: ((fetchFn: typeof globalThis.fetch, options: { timeoutMs: number }) => () => Promise<string>) | undefined; fetch?: typeof globalThis.fetch }} [options]
 */
export const modelFor = (config, { identityToken, fetch } = {}) =>
  config.anthropicKey ? anthropicModel({ apiKey: config.anthropicKey, inferenceGeo: config.inferenceGeo })
    : config.anthropicFederation ? anthropicModel({ federation: config.anthropicFederation, identityToken, inferenceGeo: config.inferenceGeo, ...(fetch ? { fetch } : {}) })
      : vertexModel({ project: config.project, region: config.region });
