import conformance from "@omote-social/lexicon/conformance/resolve.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { MAX_RECORDS, loadChain, readProfileRecord, resolveProfile } from "../resolve";

const BSKY = "app.bsky.actor.profile";
const BASE = "social.omote.actor.profile";
const GRAIN = "social.grain.actor.profile";

const records = (entries: Record<string, unknown>) => new Map(Object.entries(entries));

const bluesky = {
  displayName: "Drake",
  description: "Design engineer.",
  website: "https://saeris.gg",
};

/** The rules themselves live in the conformance cases, which any implementation can run. Each says why it matters. */
describe("the conformance cases", () => {
  it.each(
    conformance.cases.map((one) => [`§${one.section} ${one.name}: ${one.why}`, one] as const),
  )("%s", async (_, { collection, records: held, expect: expected, ...options }) => {
    const stored = records(held);

    expect(resolveProfile(stored, collection, options)).toEqual(expected);

    // Fetching as it goes must find the same records as holding them all.
    const loaded = await loadChain(collection, async (name) => stored.get(name), options);
    expect(resolveProfile(loaded, collection, options)).toEqual(expected);
    expect(loaded.size).toBeLessThanOrEqual(MAX_RECORDS);
  });
});

describe("reading one record", () => {
  it("tells a record that doesn't say what it builds on from one that says nothing", () => {
    expect(readProfileRecord({}).extends).toBeUndefined();
    expect(readProfileRecord({ extends: [] }).extends).toEqual([]);
  });

  it("survives anything that isn't a record, since someone else wrote it", () => {
    for (const value of [undefined, null, "text", 7, []]) {
      expect(readProfileRecord(value)).toEqual({
        fields: {},
        hides: [],
        extends: undefined,
        labels: [],
      });
    }
  });
});

describe("loading a chain", () => {
  it("reads only what the chain reaches, with bases at the same depth together", async () => {
    const stored = records({
      [BSKY]: bluesky,
      [BASE]: { extends: [BSKY] },
      [GRAIN]: { extends: [BASE, BSKY] },
      "sh.tangled.actor.profile": { displayName: "unrelated" },
    });
    const asked: string[][] = [];
    let batch: string[] = [];
    const load = async (collection: string) => {
      batch.push(collection);
      await Promise.resolve();
      if (batch.length > 0) {
        asked.push(batch);
        batch = [];
      }
      return stored.get(collection);
    };

    const loaded = await loadChain(GRAIN, load);

    expect([...loaded.keys()].sort()).toEqual([BSKY, BASE, GRAIN].sort());
    expect(asked).toEqual([[GRAIN], [BASE, BSKY]]);
    expect(resolveProfile(loaded, GRAIN)).toEqual(resolveProfile(stored, GRAIN));
  });

  it("follows the app's default when its record is missing", async () => {
    const stored = records({ [BSKY]: bluesky });

    const loaded = await loadChain(GRAIN, async (collection) => stored.get(collection));

    expect([...loaded.keys()]).toEqual([BSKY]);
  });
});
