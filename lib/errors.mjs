// Every refusal this service makes, as a code beside a sentence: the code for the widget, which
// turns it into a sentence in the visitor's language, the sentence for a reader of the raw
// answer. A refusal costs no tokens by construction — it is made before the model is asked.
export const CODES = /** @type {const} */ ({
  bad_request: 400,
  too_long: 400,
  foreign: 403,
  busy: 429,
  over_day: 429,
  over_month: 429,
  host_down: 502,
  closed: 503,
  not_granted: 403,
  signed_out: 401,
  over_user_month: 429,
  declined: 422,
});

/** @typedef {keyof typeof CODES} RefusalKind */
/** @typedef {{ cited: string[]; calls: number; empty: number; rounds: number; claims?: number; unsupported?: number }} Signals */

// A refusal for a limit that lifts by itself names the moment it lifts, because the widget
// would otherwise guess it, and guessed wrong for the bucket's hour. The moment is kept as the
// ISO time the body will carry, so the error says what the client reads.
export class ChatError extends Error {
  /**
   * @param {RefusalKind} code
   * @param {string} message
   * @param {{ retryAt?: number | string | Date | undefined }} [options]
   */
  constructor(code, message, { retryAt } = {}) {
    if (!Object.hasOwn(CODES, code)) throw new Error(`unknown code ${code}`);
    super(message);
    this.code = code;
    this.status = CODES[code];
    if (retryAt !== undefined) this.retryAt = new Date(retryAt).toISOString();
  }
}

/** @param {ChatError} err */
export const refusal = (err) => ({ error: { code: err.code, message: err.message, ...(err.retryAt ? { retryAt: err.retryAt } : {}) } });

// What a fault may say of itself in the log. A message is never among it: the provider's and the
// runtime's can repeat what was sent in, and so what the visitor wrote. What is left are words the
// code chose, held to the form such a word has, so that a sentence that lands in one of these
// fields is dropped rather than logged.
const WORD = /^[\w.-]{1,64}$/;
/** @param {unknown} v */
const word = (v) => (typeof v === "string" && WORD.test(v) ? v : null);
// A code is a word, or a number where the MCP client gives one.
/** @param {unknown} v */
const codeOf = (v) => (Number.isInteger(v) ? v : word(v));

// The Anthropic SDK names none of its errors, so each of them reads `Error`; the class says which
// one it is.
/** @param {unknown} err */
const nameOf = (err) => {
  const name = word((/** @type {{ name?: unknown } | undefined} */ (err))?.name);
  return name === "Error" ? word((/** @type {object} */ (err)).constructor?.name) ?? name : name;
};

// The first line of this package a stack passed, as `lib/model.mjs:184`. The rest of the stack is
// left out, because its head is the message.
const ROOT = new URL("..", import.meta.url).href;
/** @param {unknown} err */
const lineOf = (err) => {
  const stack = (/** @type {{ stack?: unknown } | undefined} */ (err))?.stack;
  for (const frame of typeof stack === "string" ? stack.split("\n") : []) {
    const from = frame.indexOf(ROOT);
    const hit = from < 0 ? null : /^(?:lib|bin)\/[\w-]+\.mjs:\d+/.exec(frame.slice(from + ROOT.length));
    if (hit) return hit[0];
  }
  return null;
};

// A dropped connection says why only in its causes, `terminated` over the socket's own code, and
// three links reach the socket. The cap also ends a chain that turns on itself.
const CAUSES = 3;
/** @param {unknown} err */
export const faultFields = (err) => {
  const cause = [];
  for (let c = (/** @type {{ cause?: unknown } | undefined} */ (err))?.cause; c && cause.length < CAUSES; c = (/** @type {{ cause?: unknown }} */ (c)).cause) {
    cause.push({ name: nameOf(c), code: codeOf((/** @type {{ code?: unknown }} */ (c)).code) });
  }
  const { code, type, requestID } = /** @type {{ code?: unknown; type?: unknown; requestID?: unknown }} */ (err ?? {});
  return { name: nameOf(err), code: codeOf(code), type: word(type), request: word(requestID), cause, at: lineOf(err) };
};
