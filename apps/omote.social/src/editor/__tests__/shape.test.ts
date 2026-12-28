import baseLexicon from "@omote-social/lexicon/lexicons/social/omote/actor/profile.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { accepts, readProfileShape } from "../shape";

const lexicon = (record: Record<string, unknown>) => ({
  lexicon: 1,
  id: "com.example.actor.profile",
  defs: { main: { type: "record", key: "literal:self", record: { type: "object", ...record } } },
});

const image = { type: "blob", accept: ["image/png", "image/jpeg"], maxSize: 1_000_000 };

describe("reading an app's profile lexicon", () => {
  it("finds the shared fields it declares, with its own limits", () => {
    // Shaped like npmx's published lexicon, which requires a name.
    const shape = readProfileShape(
      lexicon({
        required: ["displayName"],
        properties: {
          displayName: { type: "string", maxGraphemes: 64, maxLength: 640 },
          description: { type: "string", maxGraphemes: 256 },
          avatar: image,
        },
      }),
    );

    expect(shape?.fields.displayName).toEqual({
      kind: "text",
      maxGraphemes: 64,
      maxLength: 640,
      required: true,
      canHide: false,
    });
    expect(shape?.fields.avatar).toMatchObject({ kind: "image", maxSize: 1_000_000 });
    expect(Object.keys(shape?.fields ?? {})).toEqual(["displayName", "description", "avatar"]);
  });

  it("leaves out a shared name with another type, which omote must not write", () => {
    const shape = readProfileShape(lexicon({ properties: { website: { type: "array" } } }));

    expect(shape?.fields).toEqual({});
  });

  it("knows a lexicon that adopted extends from one that didn't", () => {
    expect(readProfileShape(baseLexicon)?.extends).toBe(true);
    expect(readProfileShape(lexicon({ properties: {} }))?.extends).toBe(false);
  });

  it("offers hiding only where the lexicon has hides, since another app would go on showing the field", () => {
    const description = { type: "string" };

    expect(readProfileShape(baseLexicon)?.fields.description?.canHide).toBe(true);
    expect(
      readProfileShape(lexicon({ properties: { description } }))?.fields.description?.canHide,
    ).toBe(false);
  });

  it("never offers to hide a field the app requires, since the record would then be invalid", () => {
    const shape = readProfileShape(
      lexicon({
        required: ["displayName"],
        properties: { hides: { type: "array" }, displayName: { type: "string" } },
      }),
    );

    expect(shape?.fields.displayName?.canHide).toBe(false);
  });

  it("refuses what isn't a record lexicon", () => {
    expect(readProfileShape({ defs: { main: { type: "query" } } })).toBeUndefined();
    expect(readProfileShape("nonsense")).toBeUndefined();
  });
});

describe("an image's type", () => {
  it("is checked against the record's own formats, wildcards included", () => {
    const rule = { kind: "image", required: false, canHide: false } as const;

    expect(accepts({ ...rule, accept: ["image/png", "image/jpeg"] }, "image/webp")).toBe(false);
    expect(accepts({ ...rule, accept: ["image/*"] }, "image/webp")).toBe(true);
    expect(accepts(rule, "image/webp")).toBe(true);
  });
});
