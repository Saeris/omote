---
title: Adopt Omote in your app
description: Let your app's profile record build on the account's other profiles, and write it in a way other editors can rely on.
sidebar:
  order: 1
---

Adopting Omote lets your app's profile build on the profiles a person already has, instead of starting blank or copying values that drift. It takes two optional fields in your lexicon and a few rules for writing the record.

You can also take it in steps. [Show profiles in your app](/docs/guides/resolve/) first, which needs no change to your lexicon or your records. Come back here when you want people to choose what they inherit.

## Add `extends` and `hides` to your lexicon

`extends` names the profiles a record builds on. `hides` names the shared fields it leaves empty on purpose. Add both to your profile record's lexicon, and copy them exactly: their names and types are what other readers look for, and their limits can't change later.

```json title="lexicons/com/example/actor/profile.json" ins={11-20}
{
  "lexicon": 1,
  "id": "com.example.actor.profile",
  "defs": {
    "main": {
      "type": "record",
      "key": "literal:self",
      "record": {
        "type": "object",
        "properties": {
          "extends": {
            "type": "array",
            "maxLength": 8,
            "items": { "type": "string", "format": "nsid" }
          },
          "hides": {
            "type": "array",
            "maxLength": 32,
            "items": { "type": "string", "maxLength": 128 }
          },
          "displayName": { "type": "string", "maxGraphemes": 64, "maxLength": 640 }
        }
      }
    }
  }
}
```

A new optional field is a backward-compatible change under [Lexicon's rules](https://atproto.com/specs/lexicon#lexicon-evolution), so existing records stay valid.

:::caution
The same rules say that size and length limits can never be added, removed or changed once a lexicon is in use, and that a required field can't become optional. Choose the limits of a new lexicon with that in mind. A field your lexicon requires is always set in your record, so it can't be inherited.
:::

If your app has no profile lexicon yet, copy [`social.omote.actor.profile`](/docs/reference/lexicons/) into your own namespace, change its `id`, and choose its limits and fields.

## Keep your existing records working

A record saved before you adopted Omote has no `extends`. Read alone, it builds on nothing.

If your app used to fall back to another profile, such as Bluesky's, name it in `impliedExtends` when you resolve your own records:

```ts
await getProfile(actor, "com.example.actor.profile", {
  impliedExtends: ["app.bsky.actor.profile"],
});
```

If your app never fell back, leave it out. Don't start showing inherited values to people who haven't chosen them.

## Read and write the record

Show the resolved profile rather than your record alone: see [Show profiles in your app](/docs/guides/resolve/).

When your app saves the record, follow these rules. They are requirements, not suggestions: other apps and editors write the same records, and rely on yours following them. They come from the [specification](https://github.com/Saeris/omote/blob/main/docs/spec.md#9-writing-records).

- **Keep what you don't understand.** Read the record, change the fields you edit, and write everything else back as it was, `extends` and unknown names in `hides` included. Never rebuild the record from your own fields alone.
- **Write your default down.** When you create someone's record for the first time, write the `extends` your app had been assuming, usually `["app.bsky.actor.profile", "social.omote.actor.profile"]`. The record then says what your app did.
- **Never save an inherited value.** A form can show one, but writing it makes a copy that no longer follows its source. Write only what the person set, and list what they hid in `hides`.
- **Write `[]` when the record builds on nothing.** An empty `extends` says so; a missing one doesn't.
- **Offer "Change it here" and "Change it everywhere".** "Here" writes your app's own record. "Everywhere" writes the shared profile, `social.omote.actor.profile`, and so reaches every app whose chain includes it. Write the shared profile only when the person chooses "everywhere" for that change.
- **Never write another app's record**, Bluesky's included.

## Help editors find your app

Both are optional. Without a published lexicon, the Omote editor shows your app's profile read-only; without a declaration, it names your app by its collection.

- **Publish your lexicon** through [lexicon resolution](https://atproto.com/specs/lexicon#lexicon-publication-and-resolution): a `_lexicon` DNS record naming your DID, and a `com.atproto.lexicon.schema` record in that DID's repository. Editors read it to learn which fields your record has, their limits and image formats, which are required, and whether your record takes `extends` and `hides`.
- **Declare your app** with a [`community.lexicon.app.profile`](https://lexicon.garden/lexicon/did:plc:mtr7qrqtcyseedx3jyr5o7db/community.lexicon.app.profile) record from the same DID. List your profile collection under `lexicons.produces` and in `accountIndicators`, so editors can show your app by name and icon.
