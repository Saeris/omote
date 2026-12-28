import { isNsid } from "@atcute/lexicons/syntax";
import {
  FIELDS,
  MAX_EXTENDS,
  NSID_BASE_PROFILE,
  NSID_BSKY_PROFILE,
  blobSchema,
  type Blob,
  type Field,
  type Source,
} from "@omote-social/lexicon";
import * as v from "valibot";

/** A field's value before blobs become URLs. */
export type Value = string | Blob;

/** One profile record, as inheritance sees it. */
export interface ProfileRecord {
  /** The shared fields this record sets. */
  readonly fields: Partial<Record<Field, Value>>;
  /** The shared fields it leaves empty on purpose, whatever its bases say. */
  readonly hides: readonly Field[];
  /** Its bases, in order. `undefined` when the record doesn't say, which is not the same as saying it has none. */
  readonly extends: readonly string[] | undefined;
  /** Its self-labels, which go with any value taken from it. */
  readonly labels: readonly string[];
}

export interface Resolved {
  readonly fields: Partial<Record<Field, Value>>;
  readonly sources: Partial<Record<Field, Source>>;
  /** The records applied, lowest precedence first. */
  readonly chain: readonly string[];
}

export interface ResolveOptions {
  /** The bases to use when the record being resolved doesn't exist. Default: Bluesky's profile, then the shared base. */
  readonly defaultExtends?: readonly string[];
  /**
   * The bases to use when the record being resolved exists but has no `extends`. Default: none.
   *
   * For an app that fell back to another profile before it adopted `extends`. Its older records don't say so, and only their owners can rewrite them, so without this everyone who hasn't saved since would lose what they inherited.
   */
  readonly impliedExtends?: readonly string[];
}

/** What an app should assume for someone who has no record of its own yet: Bluesky's profile, then the shared base if they have one. */
export const DEFAULT_EXTENDS: readonly string[] = [NSID_BSKY_PROFILE, NSID_BASE_PROFILE];

/** How deep a chain is followed, and how many records it may read in all. Bounds the work a hostile or broken chain can cause. */
export const MAX_DEPTH = 8;
export const MAX_RECORDS = 16;

const readText = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

/** Only a web link: a website is shown as a link, and `javascript:` in someone's record must not become one. */
const readWebsite = (value: unknown) => {
  const text = readText(value);
  if (text === undefined) return undefined;
  try {
    return ["http:", "https:"].includes(new URL(text).protocol) ? text : undefined;
  } catch {
    return undefined;
  }
};

const readImage = (value: unknown) => {
  const parsed = v.safeParse(blobSchema, value);
  return parsed.success && parsed.output.mimeType.startsWith("image/") ? parsed.output : undefined;
};

const readLabels = (value: unknown): string[] => {
  const parsed = v.safeParse(v.object({ values: v.array(v.unknown()) }), value);
  if (!parsed.success) return [];
  const names = parsed.output.values.flatMap((label) => {
    const one = v.safeParse(v.object({ val: v.string() }), label);
    return one.success ? [one.output.val] : [];
  });
  return [...new Set(names)];
};

const READERS: Record<Field, (value: unknown) => Value | undefined> = {
  displayName: readText,
  description: readText,
  pronouns: readText,
  website: readWebsite,
  avatar: readImage,
  banner: readImage,
};

/**
 * A profile record from any app, read field by field.
 *
 * Structural, as TypeScript checks an object against `Partial<Profile>`: a field takes part when it has a shared name and the shared type, and anything else is ignored rather than failing the record. A blank string is absent, because Bluesky writes `displayName: ""` when a name is cleared. A `null` hides the field, as the first draft wrote it: records written then still mean what their owners meant.
 */
export const readProfileRecord = (value: unknown): ProfileRecord => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { fields: {}, hides: [], extends: undefined, labels: [] };
  }

  const record = value as Record<string, unknown>;
  const listed: unknown[] = Array.isArray(record.hides) ? record.hides : [];
  const fields: Partial<Record<Field, Value>> = {};
  for (const field of FIELDS) {
    const read = READERS[field](record[field]);
    if (read !== undefined) fields[field] = read;
  }

  return {
    fields,
    hides: FIELDS.filter((field) => listed.includes(field) || record[field] === null),
    extends: Array.isArray(record.extends)
      ? [...new Set(record.extends.filter((entry): entry is string => isNsid(entry)))].slice(
          0,
          MAX_EXTENDS,
        )
      : undefined,
    labels: readLabels(record.labels),
  };
};

/** The bases to follow from one record. Only the record being resolved may have the app's own bases stand in for what it doesn't say: any other record is read as it is, because its app isn't here to ask. */
const basesOf = (raw: unknown, isStart: boolean, options: ResolveOptions): readonly string[] =>
  raw === undefined
    ? isStart
      ? (options.defaultExtends ?? DEFAULT_EXTENDS)
      : []
    : (readProfileRecord(raw).extends ?? (isStart ? (options.impliedExtends ?? []) : []));

/** Adds the bases of one level to the names found so far, stopping at `MAX_RECORDS`, and returns the ones that are new. */
const discover = (found: Set<string>, bases: readonly string[]): string[] => {
  const next: string[] = [];
  for (const base of bases) {
    if (!found.has(base) && found.size < MAX_RECORDS) {
      found.add(base);
      next.push(base);
    }
  }
  return next;
};

interface Layer extends ProfileRecord {
  readonly collection: string;
}

/** The collections a chain reaches, found level by level, so that the limits keep the same records whether they were read beforehand or are being fetched. */
const reach = (
  records: ReadonlyMap<string, unknown>,
  collection: string,
  options: ResolveOptions,
): ReadonlySet<string> => {
  const found = new Set([collection]);
  let frontier = [collection];
  for (let depth = 0; frontier.length > 0 && depth < MAX_DEPTH; depth += 1) {
    frontier = discover(
      found,
      frontier.flatMap((current) => basesOf(records.get(current), depth === 0, options)),
    );
  }
  return found;
};

/**
 * The chain, lowest precedence first: each record after all of its bases, and each only once.
 *
 * Once is where this departs from tsconfig, which resolves each base on its own and merges the results, so a base reached twice applies twice and can undo what the first parent built on it. Here a record always wins over everything it builds on, however it is reached.
 */
const linearize = (
  records: ReadonlyMap<string, unknown>,
  collection: string,
  options: ResolveOptions,
): Layer[] => {
  const reached = reach(records, collection, options);
  const layers: Layer[] = [];
  const visited = new Set<string>();

  const visit = (current: string) => {
    if (visited.has(current) || !reached.has(current)) return;
    visited.add(current);

    const raw = records.get(current);
    for (const base of basesOf(raw, current === collection, options)) visit(base);
    if (raw !== undefined) layers.push({ collection: current, ...readProfileRecord(raw) });
  };

  visit(collection);
  return layers;
};

/** Folds the chain. Each record first hides what it hides, then sets what it sets, so a record's own value shows even if it also lists the field in `hides`. */
const fold = (layers: readonly Layer[]): Resolved => {
  const fields: Partial<Record<Field, Value>> = {};
  const sources: Partial<Record<Field, Source>> = {};

  for (const { collection, fields: own, hides, labels } of layers) {
    for (const field of hides) {
      // Hiding only means something when there was a value to hide.
      if (sources[field] === undefined) continue;
      delete fields[field];
      sources[field] = { collection, hidden: true };
    }
    for (const field of FIELDS) {
      const value = own[field];
      if (value === undefined) continue;
      fields[field] = value;
      sources[field] = { collection, ...(labels.length > 0 && { labels }) };
    }
  }

  return { fields, sources, chain: layers.map((layer) => layer.collection) };
};

/**
 * How the account appears in the app whose profile record is `collection`, from records already read.
 *
 * Pure, and the heart of the model, so every app that resolves profiles, through this library or by hand, lands on the same answer. `records` maps each collection to its `self` record; a collection that is not there has no record.
 */
export const resolveProfile = (
  records: ReadonlyMap<string, unknown>,
  collection: string,
  options: ResolveOptions = {},
): Resolved => fold(linearize(records, collection, options));

/**
 * Reads `collection`'s record and every record its chain reaches, a level at a time so that bases at the same depth load together.
 *
 * `load` returns a collection's `self` record, or `undefined` when there is none. The result is what `resolveProfile` takes.
 */
export const loadChain = async (
  collection: string,
  load: (collection: string) => Promise<unknown>,
  options: ResolveOptions = {},
): Promise<Map<string, unknown>> => {
  const records = new Map<string, unknown>();
  const found = new Set([collection]);
  let frontier = [collection];

  for (let depth = 0; frontier.length > 0; depth += 1) {
    const loaded = await Promise.all(frontier.map(load));
    frontier.forEach((current, index) => {
      if (loaded[index] !== undefined) records.set(current, loaded[index]);
    });
    if (depth === MAX_DEPTH) break;
    frontier = discover(
      found,
      loaded.flatMap((raw) => basesOf(raw, depth === 0, options)),
    );
  }

  return records;
};
