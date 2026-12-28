---
title: How profiles extend
description: Shared fields, the extends field, how a chain of records resolves, and how a record hides a field.
---

A profile in Omote is not one record but a chain of them. This page explains the parts of that chain and the rules for folding it into the profile an app shows.

## Profile records

A profile record describes how an account appears in one app. It lives in the account's repository at the record key `self`, in the app's own collection (for example, `app.bsky.actor.profile` or `social.grain.actor.profile`).

A record that names other records in `extends` builds on them. The records it names are its **bases**. A record with no `extends` is a **root**: it inherits nothing. Bluesky's profile is a root, and for most accounts it is the one everything else builds on.

## Shared fields

Bluesky's profile is the template. Its identity fields are the shared fields, with its names and types:

| Field         | Type           |
| ------------- | -------------- |
| `displayName` | string         |
| `description` | string         |
| `pronouns`    | string         |
| `website`     | string (`uri`) |
| `avatar`      | blob (image)   |
| `banner`      | blob (image)   |

A record takes part field by field, by name and type, the way TypeScript checks an object against `Partial<Profile>`:

- A field with a shared name and the shared type takes part. Every shared field is optional, so a record that has only a name and an avatar still takes part.
- A field with a shared name but a different type is ignored.
- A field with a different name never takes part, even if it means the same thing. Sifa's `about` is not a `description`.
- Limits are not part of the type. A record may allow a longer bio than Bluesky does, and values cross records whatever their limits. An app shortens a long value for display; it never saves a shortened copy.
- Self-labels, such as a content warning, go with any value taken from the record that has them.
- Everything else in a record is the app's own and never crosses records.

## The `extends` field

`extends` is an array of collection names (NSIDs), up to eight. Each names a base: that collection's `self` record in the same repository.

```json
"extends": ["app.bsky.actor.profile", "social.omote.actor.profile"]
```

- **An empty `extends` makes a root.** The record says that it stands alone.
- **An absent `extends` says nothing.** The record is a root too, unless the app names bases for its older records. See [Records that don't say](#records-that-dont-say).
- **Entries are collections, not AT-URIs.** A profile only inherits from the same account's public repository. Records in permissioned spaces can't be bases.
- **It is an array from the start.** TypeScript's `extends` changed from a string to an array in version 5.0; Lexicon doesn't allow the same change to a published field.

## How a chain resolves

Resolving a profile folds its chain into one set of fields.

1. **Find the records.** Start with the app's own, then its bases, then their bases, level by level. Stop after eight levels or sixteen collections.
2. **Put them in order.** Visit the record: visit each of its bases in `extends` order, then add the record itself. Never visit a record twice, and skip a base the account doesn't have.
3. **Fold them, from the first record to the last.** For each shared field:
   - a record that hides the field removes what came before;
   - a value replaces what came before;
   - a record that does neither changes nothing.

For example:

| Record                                          | `displayName` | `description`    | `avatar` |
| ----------------------------------------------- | ------------- | ---------------- | -------- |
| `app.bsky.actor.profile` (a root)               | Alice         | Posting about... | image A  |
| `social.omote.actor.profile`, extending Bluesky | Alice Mori    |                  |          |
| `social.grain.actor.profile`, extending both    |               | hidden           |          |
| **Grain shows**                                 | Alice Mori    | nothing          | image A  |

Later bases win over earlier ones, and a record's own fields win over all of its bases, as in `tsconfig.json`.

### A base reached twice

Unlike `tsconfig.json`, a base reached through two parents applies once, not twice. Suppose Grain extends `["social.omote.actor.profile", "app.bsky.actor.profile"]`, and the shared profile itself extends Bluesky's. TypeScript would apply Bluesky's profile a second time, last, and its name would win over the shared profile's. Omote applies each record once, after all of its own bases, so a record always wins over everything it builds on.

## Hiding a field

List a shared field in `hides` to leave it empty, whatever the bases say:

```json
"hides": ["description", "website"]
```

- **It is about inherited values.** If the record also sets the field itself, its own value shows.
- **It passes on.** A record that builds on this one doesn't get the hidden field through it.
- **A later record ends it by setting a value.** It can't bring back the value that was hidden.
- **Names a reader doesn't know have no effect.** Keep them when you write the record back.
- **It isn't privacy.** The value is still public in the base. Only what the app shows changes.

The first draft of Omote hid a field by setting it to `null`. Readers still understand that, but don't write it: software with an older copy of your lexicon would refuse the record.

## Records that don't say

- **A missing base is skipped.** Naming the shared profile costs nothing for an account that doesn't have one.
- **A missing starting record uses the app's default.** For someone who has never used the app, resolve as if its record existed with the app's default `extends`. Apps should default to `["app.bsky.actor.profile", "social.omote.actor.profile"]`.
- **A starting record without `extends` may use the app's implied bases.** An app that fell back to Bluesky's profile before it adopted Omote names it here, so that records nobody has saved since keep working. Without implied bases, the record is a root.

## The shared profile

`social.omote.actor.profile` is a profile that belongs to the account holder rather than to any app. Any app may write it, when the person chooses to change something everywhere. An account that started outside Bluesky can use it as its root.

Its lexicon is also the template: an app adopting Omote copies it into its own namespace. See [Adopt Omote in your app](/docs/guides/adopt/).
