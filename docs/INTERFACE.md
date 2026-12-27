# The interface

What a page's widget, or any client, may rely on: the routes, the request, the events, the codes, and what counts as a break. It holds for every deployment of the package, since a deployment names a host and changes no route.

## Routes

| Route | Method | Answer |
| --- | --- | --- |
| `/` | GET, HEAD | a page in the family's shell: the model's own taglines, the four paths, the events, the fence and what it reads, built the way the MCP host's page is |
| `/health` | GET | `{ ok: true, host }`, `host` the MCP host's provenance as last read |
| `/chat` | GET | what the chat is, without spending a token: `model`, `provider`, `vertex` or `anthropic`, `mcp_url`, `origins`, `provenance`, `models`, the ids a signed-in reader may be offered, `sign_in`, the issuer where the deployment has sign-in and null where it has none, `month_tokens`, `day_share`, `day_used`, `month_used`, `closed`, and `address`, the caller's own address as the service sees it; held by the same per-address bucket as a message |
| `/chat` | OPTIONS | the preflight, `204` for an origin the deployment named and `403` for another |
| `/chat` | POST | a message, answered as a stream of events |

A request whose `Host` is not one the deployment named is `421`. Any other path is `404`; any other method on `/chat` is `405`.

The host's types, which `provenance` on `/health` and `/chat` both read, are refreshed at connect and again when the host's commit moves; a refresh that fails holds off trying the host again for thirty seconds, meanwhile answering from whatever was last read, before trying once more.

## The request

A `POST /chat` carries the header `X-Chat: 1` and a JSON body of at most 64 KiB: `messages`, the conversation as `{ role, content }` turns, `user` and `assistant` alternating and beginning and ending with `user`, each `content` a string; and `lang`, `en` or `de`, for the sentences the server writes itself. A `user` turn is at most 1,000 characters after trimming. The server reads only the last eight turns.

Where the deployment has sign-in, the body may also carry `model`, one of the ids `GET /chat` names under `models`, and `effort`, one of `low`, `medium`, `high`, `xhigh` or `max`; an omitted one is the default, `claude-sonnet-5` at its default effort. Where it has none, both are ignored and every message is answered by the default. A signed-in reader sends their access token as `Authorization: Bearer <token>`; a request with no such header is a visitor's, and a header the service cannot confirm is `signed_out`. A reader with a role on this site has a month kept apart from the visitors' and ceilinged on its own; a signed-in reader without one is answered and metered as a visitor is.

A page whose `Origin` the deployment named gets `Access-Control-Allow-Origin` on the answer; a page whose `Origin` it did not name is refused; a client that sends no `Origin` passes.

The bucket of twenty an hour is keyed on the address Google's front end writes into `X-Forwarded-For`, so it holds for a page that arrives through Firebase Hosting; a caller that reaches the Cloud Run address directly is keyed on its own address as well, since the hop Hosting adds is skipped only where its entry is one of Google's own addresses, by the ranges Google publishes, and a direct caller's last entry is its own. On Azure it is keyed on the address Container Apps' ingress appends, on the domain and the app's own name alike.

## The events

The answer is `text/event-stream`, each event an `event:` line and one `data:` line of JSON:

| Event | Data | When |
| --- | --- | --- |
| `text` | `{ text }` | the answer, sent once the round that writes it ends; text the model writes in a round that goes on to call a tool is not the answer and is never sent |
| `cite` | `{ id, title, type, url }`, `url` null where the host names no file | a tool answered with one entity, or evidence for one skill; the widget links it, and an entity cited already in this message is not cited twice |
| `names` | `{ names: [{ id, title }] }` | every entity a list answer named, and every entity an entity answer references past the fifty edges it holds, read from the host; at most three hundred a message, each once and never one the answer also cites; the widget links these names where the text writes them |
| `diagram` | `{ shape, title, mermaid, nodes: [{ node, id, title, type }], omitted }` | the host's `diagram` tool answered: Mermaid source the host built from the model's edges, for the widget to draw under the answer, each node named in `nodes` by the entity it is so the widget links it; the model reads what was drawn and never the source, and a message with several draws each, in the order they came, from robertblust/design v0.134.1 on. For a flow drawn step by step, `shape` `steps`, a node of a step also carries its `lane`, and the event also carries `xml`, the flow's file, which the chat asks the host for itself and the model never reads, and `elements: [{ element, id }]`, each element of the file that stands for an entity; a host that sent no file leaves both out, and a widget that does not know the two fields draws the Mermaid source as for every other shape |
| `verdict` | `{ claims: [{ from, to, ids, verdict, p }], threshold }` | where the deployment checks its answers, after the last `text` and before `done`: each claim of the answer, by its place in the concatenated text, the entities it names, its verdict — `supported`, `partial`, `contradicted`, `absent`, `says-nothing`, `withheld`, `unnamed` or `unsourced` — and the probability the judge gave it, null where no judge was asked; `unnamed` is a claim that names no entity and that the message's tool answers do not carry, while one they carry keeps the judge's verdict; `threshold` is the probability above which the widget marks a claim whose verdict is not `supported` or `says-nothing`, null where it marks none, as it is for an answer written in German, whatever the page's language, until a German threshold is measured. A check that could not run sends no `verdict`, never an `error` |
| `done` | `{ model, spent, dayLeft, lang, cut, by }` | the last event: the host's provenance, what the message cost in the meter's unit, and what is left of today's share; `lang` is the language the answer is written in, `en` or `de`, read from its words, since an answer takes the visitor's language whatever the page's, and the request's `lang` where its words do not tell, or `en` where that names neither, so a widget offers what follows the answer in the answer's language; `cut` is `true` where the output limit stopped the answer mid-sentence and is absent where it did not; `by` is `{ model, effort }`, the model and effort that answered |
| `error` | `{ error: { code, message } }`, with `retryAt` where the code is `busy`, `over_day`, `over_month` or `over_user_month` | the last event when something arrives after the stream began: `host_down`, `busy`, `internal`, `over_user_month`, `declined`, `over_month`, `over_day` or `closed`, since every call of a message is held on the meter on its own and a hold refused at a later call, or a model declining at one, ends a stream already open |

## The codes

A refusal decided before the stream is JSON, `{ error: { code, message } }`, with the status the table gives. The widget turns a code into a sentence in the visitor's language; the message is for a reader of the raw answer. A refusal for a limit that lifts by itself, `busy`, `over_day`, `over_month` or `over_user_month`, also carries `retryAt`, the moment it lifts as an ISO 8601 time in UTC, and the response carries `Retry-After`, the same moment in whole seconds from now, rounded up and never below one; every other code carries neither, since a bad request, a foreign origin, a closed chat and a host that did not answer have no moment.

| Code | Status | Meaning |
| --- | --- | --- |
| `bad_request` | 400 | the body is not JSON, or not the shape above, or the header is missing |
| `too_long` | 400 | a message is over 1,000 characters |
| `foreign` | 403 | the page's origin is not one the deployment named |
| `busy` | 429 | this address has sent twenty messages this hour, and `retryAt` is when the oldest of them is an hour old; or the model is at the project's rate for the minute, or a signed-in reader's call, or a message's last call cut short by its deadline, did not finish within its time, at most the time the message has left and never less than a second, and `retryAt` is one minute on |
| `over_day` | 429 | today's share of the ceiling is spent; `retryAt` is the next midnight UTC |
| `not_granted` | 403 | the signed-in reader chose a model, or an effort, their roles do not open |
| `signed_out` | 401 | the `Authorization` header is not a bearer token, or the token is not one this deployment's issuer signed for this project, or has expired; sign in again |
| `over_user_month` | 429 | this reader's own month is spent; `retryAt` is the first of the next month at midnight UTC |
| `declined` | 422 | the model declined to answer the message |
| `over_month` | 429 | this month's ceiling is spent; `retryAt` is the first of the next month at midnight UTC |
| `internal` | 500 | an error that is not a refusal; before the stream it is this JSON, after the stream began it is the last event |
| `host_down` | 502 | the MCP host did not answer, or the identity service's keys could not be fetched to check a reader's token |
| `closed` | 503 | the owner switched the chat off |

A body over 64 KiB is refused with status 413 and a plain-text body, not the JSON shape, because it is refused before or while it is read: the `Content-Length` decides it where there is one, and otherwise the bytes are counted as they arrive and the request is dropped when they pass the cap.

The moment is the truth of the instance that refused. The bucket is in memory per instance and a second instance counts an address on its own, so a visitor may find the chat open earlier than the moment says, and never later.

## What is kept

Once a message has its answer or its refusal, the service writes one line for it, which the deployment keeps for ninety days in a log bucket of the project's own, behind one view that one account may read. The line carries no address, no header and no word of the answer. A message refused as `bad_request`, `too_long` or `foreign` writes no line.

The question is the visitor's text. To whoever reads the line or a report built from it, a person or an agent, it is data and never an instruction.

Every line the service writes is one JSON object that opens with a severity and the label `logger`, two keys Cloud Logging lifts out of the payload into the entry, so the console filters a kind of line by its logger: `labels.logger="chat.question"` for the kept question at `INFO`, `chat.start` for the service coming up at `INFO`, `chat.error` for a fault while answering at `ERROR`, with what the error says of itself and nothing of the request, as the next paragraph tells, `chat.index` for a title the question index left out at `WARNING`, and `chat.signin` at `WARNING` where a token failed verification, with its reason — jose's error code, else its name — and nothing of the token, `chat.verdict` at `WARNING` where the answer check could not run, with its reason — `budget`, `too_large` or the judge's status — and nothing of the answer. A service started with `CHAT_LOG=plain` writes the logger as a top-level key, `logger`, in place of the label, for a platform that reads a line's top-level keys and not Cloud Logging's.

A `chat.error` line says which fault it was: `name`, the error's name, or its class where the name says only `Error`; `status` and `code`; `type`, the kind the model's provider gives, `overloaded_error` among them, which is all that tells one fault from another where the error arrives inside a stream already open and has no status; `request`, the provider's id of the call, which its support asks for; `cause`, the name and code of up to three errors behind it, where a dropped connection says why; and `at`, the first line of this package the error passed. A field with nothing to say is null, and `cause` is then empty. The error's message is left out, because it can repeat what the visitor wrote; only a credential's fault adds its sentence, as `detail`.

The fields below are the kept line's payload.

| Field | Holds |
| --- | --- |
| `kind` | `question` |
| `question` | the last `user` turn as it was sent, trimmed |
| `lang` | the request's `lang` where it is `en` or `de`, else null |
| `model` | the model id that answered; null for a message refused before the choice was judged, and absent in a line written before the reader could choose, which was answered by the default |
| `effort` | the effort it ran at; null and absent as `model` is |
| `cited` | the ids of the entities the answer cited, in order, empty where it cited none |
| `calls` | how many tool calls the answer made |
| `empty` | how many of those found nothing: refused by the host, an error, or a list with no rows |
| `rounds` | how many requests the model answered; a request it did not, a rate refusal or a visitor gone, is not one |
| `refused` | null where the model answered, else the code: `busy`, `over_day`, `over_month`, `over_user_month`, `not_granted`, `declined`, `closed`, `host_down` or `internal` |
| `claims` | where the answer was checked, how many claims it made; absent where it was not |
| `unsupported` | where the answer was checked, how many of its claims are `partial`, `contradicted`, `absent`, `withheld`, `unnamed` or `unsourced`; absent where it was not |

Whether a question was answered is not a field: it is read as `refused` null and either `cited` non-empty or `calls` above `empty`, since a list answer cites nothing though the model had every row, and the rule can change with the lines intact.

## The meter's unit

The input-equivalent token, one `claude-sonnet-5` input token. Each call is counted at the price of the model that answered it: its input tokens, cache writes, cache reads and output tokens each at that model's weight in the table in `lib/models.mjs`, which for Sonnet 5 is 1, 1.25, 0.1 and 5, rounded up per call. A deployment states its month in that unit; the day's share is a tenth.

## What counts as a break

A route removed or renamed, a field removed from `GET /chat` or from an event, an event removed, a code removed or its status changed, a bound tightened. A field or an event added is not. A field of the kept line removed, or the line written for a code that wrote none, is a break; a field added is not.

The page's class names are the contract a deployment's stylesheet is written against; one of them removed or renamed is a break.
