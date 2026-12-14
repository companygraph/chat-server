import type { Host, Title } from "./host.mjs";
import type { Model } from "./model.mjs";
import type { Meter, ReaderMeter } from "./meter.mjs";
import type { Choice } from "./models.mjs";
import type { Signals } from "./errors.mjs";
import type { verdictCheck } from "./verdict.mjs";
export type Cite = {
    id: string;
    title: string;
    type: string | null;
    url: string | null;
};
export type SuccessPath = {
    ways: {
        end: string;
        steps: string[];
    }[];
    elements?: string[];
};
export type Transition = {
    aggregate: string;
    from: string | null;
    to: string;
    command: string | null;
};
export type Step = {
    step: string;
    actor: string;
    action: string;
};
export type Extension = {
    step: string;
    condition: string;
    handling: string;
};
export type PathRow = {
    from: string;
    to: string;
    when?: string | null;
};
export type PathAsk = {
    step: string;
    question: string;
};
export type PathEnd = {
    id?: string | null;
    name: string;
};
export type PathMessage = {
    from: PathEnd;
    to: PathEnd;
    name?: string | null;
};
export type Diagram = {
    shape: string;
    title: string | null;
    mermaid: string;
    nodes: {
        node: string;
        id: string;
        title: string;
        type?: string;
        lane?: string | null;
    }[];
    omitted: number;
    links: {
        from: string;
        to: string;
        label: string;
    }[];
    everyType?: {
        via: string;
        to: string;
        multiplicity: string;
    }[];
    core?: string | null;
    unit?: string;
    units?: {
        unit: string;
        types: number;
    }[];
    transitions?: Transition[];
    steps?: Step[];
    extensions?: Extension[];
    actor?: string;
    path?: PathRow[];
    asks?: PathAsk[];
    splits?: string[];
    joins?: string[];
    messages?: PathMessage[];
    xml?: string;
    elements?: {
        element: string;
        id: string;
    }[];
    success?: SuccessPath;
    edges?: number;
};
export declare const NAME_CAP = 300;
/**
 * @param {any} data
 * @param {Title[]} [out]
 * @returns {Title[]}
 */
export declare function namesIn(data: any, out?: Title[]): Title[];
/** @param {{ isError?: boolean; data?: any }} r */
export declare function foundNothing(r: {
    isError?: boolean;
    data?: any;
}): boolean;
/**
 * @param {string} name
 * @param {{ isError?: boolean; data?: any } | null | undefined} r
 * @returns {Diagram | null}
 */
export declare function diagramOf(name: string, r: {
    isError?: boolean;
    data?: any;
} | null | undefined): Diagram | null;
/**
 * The entities a question rests on, read off get_entity's answer: each `Rests on` reference
 * once, in the answer's order. Empty for anything that is no question, for a question mastered
 * on its own page, for fetch, which carries no references, and for a refusal.
 * @param {string} name
 * @param {{ isError?: boolean; data?: any } | null | undefined} r
 * @returns {{ id: string; title: string; type: string | null }[]}
 */
export declare function restsOf(name: string, r: {
    isError?: boolean;
    data?: any;
} | null | undefined): {
    id: string;
    title: string;
    type: string | null;
}[];
/** @param {{ id: string; title: string; type: string | null }[]} rests */
export declare const restsNote: (rests: {
    id: string;
    title: string;
    type: string | null;
}[]) => string;
/** @param {Diagram} d */
export declare const diagramNote: (d: Diagram) => string;
/**
 * @param {Host} host
 * @param {any} data
 * @returns {Promise<Title[]>}
 */
export declare function namesPastTheCap(host: Host, data: any): Promise<Title[]>;
/**
 * @param {string} name
 * @param {Record<string, unknown>} input
 */
export declare const withFile: (name: string, input: Record<string, unknown>) => Record<string, unknown>;
export declare const NO_STEPS_NOTE = "This model describes no steps of any flow. Say in one sentence that the model does not describe those steps yet, never what this tool answered or why, then answer the question in words from the page of what was asked about, read through get_entity and cited, as you would with no picture.";
/**
 * @param {string} name
 * @param {Record<string, unknown> | null | undefined} input
 * @param {{ isError?: boolean; data?: any }} r
 */
export declare const noFlowPack: (name: string, input: Record<string, unknown> | null | undefined, r: {
    isError?: boolean;
    data?: any;
}) => boolean;
/** @param {string} text */
export declare function withoutFile(text: string): string;
export declare const MESSAGE_DEADLINE_MS = 870000;
/**
 * @param {{ host: Host; model: Model; meter: Meter; questionCap?: number; verdict?: ReturnType<typeof verdictCheck> | null; today?: () => string; now?: () => number }} services
 * @param {{ messages: unknown; lang?: string | null | undefined; signal?: AbortSignal | undefined; choice?: Choice; reader?: ReaderMeter | null }} request
 * @param {(event: string, data: unknown) => void} emit
 * @returns {Promise<Signals & { spent: number }>}
 */
export declare function answer({ host, model, meter, questionCap, verdict, today, now }: {
    host: Host;
    model: Model;
    meter: Meter;
    questionCap?: number;
    verdict?: ReturnType<typeof verdictCheck> | null;
    today?: () => string;
    now?: () => number;
}, { messages, lang, signal, choice, reader }: {
    messages: unknown;
    lang?: string | null | undefined;
    signal?: AbortSignal | undefined;
    choice?: Choice;
    reader?: ReaderMeter | null;
}, emit: (event: string, data: unknown) => void): Promise<Signals & {
    spent: number;
}>;
