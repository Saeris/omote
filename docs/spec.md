# Omote: profiles that extend

> **Status: second draft, December 2026.** One app uses it and a second is being built on it. No lexicon has been published yet, so it can still change. [§16](#16-open-decisions) lists what is undecided, and [§18](#18-changes-since-the-first-draft) what changed since the first draft. Research and numbers are from 27 December 2026.

An atproto account is one identity in every app, but its profile is not. Each app keeps its own profile record, and nothing says what an app shows when its own record is silent. This document specifies a small answer: an app's profile record can name, in a field called `extends`, which of the account's other profile records it builds on. Anyone who reads the record can then work out what the app shows, field by field, and where each field came from.

It is for people building apps that show or edit profiles. If you only want to add it to an app, start with the [adoption guide](https://omote.social/docs/guides/adopt/).

Contents: [Overview](#1-overview) · [Conformance](#2-conformance) · [Terms](#3-terms) · [Shared fields](#4-shared-fields) · [Fields that steer inheritance](#5-the-fields-that-steer-inheritance) · [Resolution](#6-resolution) · [Reading records](#7-getting-the-records) · [Display](#8-showing-the-result) · [Writing](#9-writing-records) · [Lexicons](#10-the-lexicons) · [Spaces](#11-records-in-permissioned-spaces) · [Internationalization](#12-internationalization) · [Security](#13-security-considerations) · [Privacy](#14-privacy-considerations) · [Evolution](#15-versioning-and-evolution) · [Open decisions](#16-open-decisions) · [Alternatives and prior art](#17-alternatives-and-prior-art) · [Changes](#18-changes-since-the-first-draft) · [Appendix](#appendix-how-the-records-were-sampled)

## 1. Overview

### 1.1 The problem

If you change your name on Bluesky, does it change on Grain? Does the reverse hold? Today only each app knows. An active account can hold more than twenty profile records, and the apps behind them have each invented an answer:

- **Copy at sign-up.** Grain, Smoke Signal and Popfeed records often hold the same values as Bluesky's. In a [sample](#appendix-how-the-records-were-sampled) of about ninety accounts per app, 58 of 88 Grain names matched, and 15 of 73 bios. Nothing records whether the rest differ on purpose or have gone stale.
- **Fall back, and say so only in prose.** [Sifa](https://lexicon.garden/lexicon/did:plc:2f2ahswozqy4v5lvu676375y/id.sifa.profile.self)'s lexicon describes its avatar, name and pronouns as overriding `app.bsky.actor.profile` when present. [Offprint](https://lexicon.garden/lexicon/did:plc:pgjkomf37an4czloay5zeth6/app.offprint.actor.profile)'s says its profile "Overrides the Bluesky profile when set", and [Keytrace](https://lexicon.garden/lexicon/did:plc:hcwfdlmprcc335oixyfsw7u3/dev.keytrace.profile)'s name "Falls back to Bluesky display name if absent". Other software can't act on a description.
- **A switch.** [Colibri](https://lexicon.garden/lexicon/did:plc:mprdjqjluoswa7awzggaggj3/social.colibri.beta.actor.profile)'s profile record has a boolean, `syncBluesky`, that takes the whole profile from Bluesky.

These are the same idea, written four ways, and all of them assume a Bluesky profile. That assumption is wearing out: 12 of 91 sampled Tangled accounts and 18 of 98 npmx accounts had none.

### 1.2 The idea

`tsconfig.json` solved this for configuration. A file names the bases it builds on, and sets only what differs:

```jsonc
// tsconfig.json
{
  "extends": ["@tsconfig/strictest", "./tsconfig.base.json"],
  "compilerOptions": { "outDir": "dist" },
}
```

A profile record does the same:

```jsonc
// social.grain.actor.profile/self
{
  "$type": "social.grain.actor.profile",
  "extends": ["app.bsky.actor.profile", "social.omote.actor.profile"],
  "displayName": "Alice (photos)", // set here: wins over every base
  "hides": ["description"], // left empty here, whatever the bases say
  "visibility": "followers", // Grain's own field: never inherited
}
```

Later bases win over earlier ones, the record's own fields win over all of them, and a field it doesn't mention is inherited. `social.omote.actor.profile` is a **shared base**: a profile that belongs to the person rather than to any app, for whatever should be the same everywhere.

### 1.3 What `extends` is, and what it isn't

- **It is data in a record.** Readers choose to follow it. Nothing in the protocol does: a PDS stores it like any other field, and `com.atproto.repo.getRecord` returns the record exactly as it was written.
- **It is not lexicon inheritance.** Lexicon has none. An app's lexicon doesn't reference ours and doesn't change when ours does.
- **It does nothing in apps that haven't adopted it.** Such an app goes on showing its own record alone, or whatever it did before. Setting a name in the shared base changes nothing on Bluesky.
- **It stays inside one account's public repository.** A record can't build on another account's profile, or on a record in a permissioned space ([§11](#11-records-in-permissioned-spaces)).
- **It is not a universal profile.** Each app keeps its own record, its own lexicon and its own idea of what a profile is. Only the link between them is shared.
- **It is not private and doesn't hide who someone is** ([§14](#14-privacy-considerations)).

### 1.4 Design goals

1. **Answerable from the records.** Anyone who can read an account's records can say what an adopting app shows, and why.
2. **Useful to the first app that adopts it.** No registry, service or second adopter is needed ([§15.4](#154-adopting-in-steps)).
3. **As small as possible.** Two optional fields and one algorithm. What only some apps need belongs in their own lexicons.
4. **Nobody is surprised.** An edit made in one app changes other apps only when the person asked for that.

## 2. Conformance

The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are to be read as described in [BCP 14](https://www.rfc-editor.org/info/bcp14) when, and only when, they appear in capitals.

There are three roles, and software may have more than one:

- A **reader** works out how an account appears in an app. It MUST follow §4 to §6, and §7 and §8 where it fetches records or shows them. Given the same records and the same bases, every reader MUST reach the same result.
- An **app** has a profile record of its own that takes part. It MUST follow §9.1 and §9.2 when it writes.
- An **editor** writes profile records that belong to other apps, for the account holder. It MUST follow §9.1 and §9.3.

[`resolve.json`](../packages/lexicon/conformance/resolve.json) holds the conformance cases: records in, expected profile out, as plain JSON that any language can run. A reader SHOULD run them, and one that disagrees with a case doesn't conform. Where the cases and this text disagree, that is a bug in one of them: please report it. [`@omote-social/profiles`](../packages/profiles) is an implementation in TypeScript that passes them all.

## 3. Terms

- **Profile record**: a record at the key `self` that describes how an account appears in one app, such as `app.bsky.actor.profile` or `social.grain.actor.profile`. It is named here by its collection, an [NSID](https://atproto.com/specs/nsid).
- **Shared fields**: the six fields that can be inherited ([§4](#4-shared-fields)).
- **Base**: a profile record that another names in `extends`.
- **Root**: a profile record with no bases. Bluesky's profile is one.
- **Starting record**: the profile record being resolved, which is the app's own.
- **Chain**: the starting record, its bases, their bases, and so on.
- **Shared base**: `social.omote.actor.profile/self`, which belongs to the account holder and not to any app.
- **To resolve**: to work out, from the chain, what the app shows.

## 4. Shared fields

### 4.1 The six fields

| Field         | Lexicon type                | Meaning                       |
| ------------- | --------------------------- | ----------------------------- |
| `displayName` | `string`                    | The name shown                |
| `description` | `string`                    | A bio, in plain text          |
| `pronouns`    | `string`                    | Free-form pronouns            |
| `website`     | `string`, with format `uri` | One web link                  |
| `avatar`      | `blob`, of type `image/*`   | A small, usually square image |
| `banner`      | `blob`, of type `image/*`   | A wide image                  |

The names and types are the ones Bluesky's profile uses, because most other apps already copied them. A field belongs on this list if every app would mean the same thing by it.

### 4.2 How a field takes part

A record takes part by its shape, as TypeScript checks a value against an interface, and never by naming Omote's lexicon. A reader looks at each shared field of each record on its own:

1. **The name MUST match exactly.** Sifa's `about` is not a `description`, even if it reads like one. Matching by meaning would need every reader to hold the same list of translations.
2. **The value MUST have the shared type.** Otherwise the field is read as absent. One bad field never costs the rest of the record, or the profile.
3. **A string made only of whitespace is absent.** Bluesky writes `displayName: ""` when a name is cleared.
4. **A `website` is absent unless it is an absolute `http:` or `https:` URL**, as the [URL Standard](https://url.spec.whatwg.org/) parses one.
5. **An `avatar` or `banner` is absent unless it is a blob whose `mimeType` begins with `image/`.** It needs `ref`, `mimeType` and `size`. A reader accepts one without `$type`, which some servers leave out, and doesn't read the [deprecated form](https://atproto.com/specs/data-model#blob-type) that has no `ref`.

Every other field in the record is the app's own. It MUST NOT be inherited by another record.

**Limits aren't part of the type.** A value is inherited whole, even if the inheriting app's lexicon allows less, because it isn't being written there. Shortening is for display ([§8](#8-showing-the-result)).

### 4.3 Self-labels go with the values

Bluesky, Spark, Sifa, Tangled and Colibri let a person label their own profile with [`com.atproto.label.defs#selfLabels`](https://atproto.com/specs/label#self-labels-in-records), for example to mark an avatar as sensitive. A label is about the record it is written in, so `labels` isn't a shared field and isn't inherited by itself. But a value taken from a labelled record is still the labelled value.

A reader MUST report, for each value, the self-labels of the record it came from. An app that shows an inherited value SHOULD treat those labels as if they were on its own record.

### 4.4 Limits

An app's lexicon sets its own limits, and they apply when a value is written to that app's record. Choose them carefully: Lexicon's [evolution rules](https://atproto.com/specs/lexicon#lexicon-evolution) say that size and length limits "can not be added, removed, or changed" once a lexicon is in use, in either direction.

## 5. The fields that steer inheritance

### 5.1 `extends`

```json
"extends": {
  "type": "array",
  "maxLength": 8,
  "items": { "type": "string", "format": "nsid" }
}
```

`extends` lists the profile records this one builds on. Each entry is a collection, and means that collection's `self` record in the same repository. Later entries win over earlier ones.

- **An empty list means the record has no bases.** It says plainly that this profile stands alone.
- **An entry that isn't a valid NSID is ignored**, and so is a repeated one. Of what is left, only the first eight count.
- **An entry with no record behind it is skipped.** Naming the shared base costs nothing for someone who doesn't have one.
- **A value that isn't a list is read as absent.**

Entries are NSIDs and not AT-URIs so that a record can't point at another account. It is a list from the start because Lexicon doesn't allow a string to become one later.

### 5.2 Records that don't say

Two cases need an answer from the app, because the records alone don't have one:

- **The starting record doesn't exist.** Someone who has never opened Grain still appears in it. The reader uses the app's **default bases**. They SHOULD be `["app.bsky.actor.profile", "social.omote.actor.profile"]`: Bluesky's profile, and then the shared base if there is one. An app MAY choose others.
- **The starting record exists but has no `extends`.** It was probably written before the app adopted this. If the app used to fall back to another profile, its reader MAY use the app's **implied bases** here. Without them the record is a root.

Implied bases exist because an app can't rewrite its users' records without them. Offprint has over a thousand profile records, and all 80 we sampled were empty, because it shows Bluesky's profile instead. If it adopted `extends` and an old record counted as a root, all those people would lose their names.

Both apply only to the starting record. A base with no `extends` is always a root, because its app isn't there to ask. A reader that resolves another app's profile without knowing its bases uses the defaults above for a missing record and none for a silent one. An app SHOULD document its default and implied bases ([§16.4](#16-open-decisions) proposes a way to publish them).

### 5.3 `hides`

```json
"hides": {
  "type": "array",
  "maxLength": 32,
  "items": {
    "type": "string",
    "maxLength": 128,
    "knownValues": ["displayName", "description", "pronouns", "website", "avatar", "banner"]
  }
}
```

`hides` lists shared fields that this record leaves empty on purpose. Without it, a person who wants no bio in one app would have to write something else there.

- **It removes what the record would inherit**: anything set by a record before it in the chain.
- **The record's own value still shows.** If a record both sets a field and hides it, the value wins. So software that knows nothing of `hides` can set a name and have it appear.
- **It passes on.** A record that builds on this one doesn't get the hidden field through it.
- **A later record can end the hiding by setting a value.** It can't get back the value that was hidden. To follow a profile whose field is hidden further along, a record has to leave out the base that hides it.
- **An unknown name has no effect.** It may be a field that was shared after the reader was written, or one the app only shows itself. A reader MUST ignore it and an editor MUST keep it.
- **An entry that isn't a string is ignored.** A `hides` that isn't a list is read as absent. A reader honours known names wherever they stand in the list, even in one that is too long.

It is a separate list, and not a special value in each field, because a new optional field is something Lexicon always allows and existing readers ignore.

### 5.4 `null`

The first draft of this document hid a field by setting it to `null`, which needs the field to be [`nullable`](https://atproto.com/specs/lexicon#object). The evolution rules don't say whether `nullable` may be added later, and software holding an older copy of an app's lexicon would [reject the whole record](https://github.com/bluesky-social/atproto/blob/main/packages/lexicon/src/validators/complex.ts).

Records written that way exist, so a reader MUST treat a shared field that is `null` as if it were listed in `hides`. Nobody SHOULD write one any more: use `hides`.

## 6. Resolution

### 6.1 Input and output

The input is the account's profile records, the starting collection, and the app's default and implied bases. The output is:

- **`fields`**: a value for each shared field that has one;
- **`sources`**: for each field, the collection its value came from, with that record's self-labels, or the collection that hides it;
- **`chain`**: the collections whose records were used, lowest precedence first.

It takes three steps. The first decides which records count, the second puts them in order, and the third folds them together.

### 6.2 Step 1: find the records

```text
found    = [start]                      # in the order they are found
level    = [start]
repeat 8 times, while level is not empty:
  next = []
  for each collection in level, in order:
    for each base in bases(collection), in order:
      if base is not in found and found has fewer than 16 entries:
        add base to found, and to next
  level = next
```

`bases(c)` is the record's `extends` as §5.1 reads it. It is empty for a missing record or one with no `extends`, except for the starting record, where §5.2 applies.

So a chain is followed at most eight levels down, and holds at most sixteen collections with the starting one. A missing record counts towards the sixteen, because the reader had to ask for it. The limits bound what a hostile or broken chain can cost, and no real profile should come near them. The search goes level by level so that a reader can fetch each level at once, and so that every reader stops at the same record.

### 6.3 Step 2: put them in order

```text
visit(collection):
  if collection was visited, or is not in found: stop
  mark it visited
  for each base in bases(collection), in order: visit(base)
  if its record exists: add it to the chain

visit(start)
```

Each record is in the chain once, after every base it builds on. That also ends cycles: a base that leads back to a record already being visited is passed over.

This is where Omote departs from `tsconfig.json`, which applies a base again for each path that leads to it. Suppose Grain extends `["social.omote.actor.profile", "app.bsky.actor.profile"]` and the shared base itself extends Bluesky's. TypeScript would apply Bluesky's profile a second time, last, and undo what the shared base was made to change. Here a record wins over everything it builds on, however it is reached, unless two records build on each other.

### 6.4 Step 3: fold

```text
for each record in the chain, first to last:
  for each shared field it hides:
    if the field has a source:
      remove its value; its source is now this record, hidden
  for each shared field it sets:
    take the value; its source is now this record, with this record's self-labels
```

A field that is hidden when nothing had set it has no source, because there was nothing to hide.

### 6.5 Examples

**A photo app, a shared base and a hidden bio:**

| Record                                          | `displayName` | `description` | `avatar` |
| ----------------------------------------------- | ------------- | ------------- | -------- |
| `app.bsky.actor.profile`, a root                | Alice         | Lager brewer. | image A  |
| `social.omote.actor.profile`, extending Bluesky | Alice Mori    |               |          |
| `social.grain.actor.profile`, extending both    |               | _hidden_      |          |
| **Grain shows**                                 | Alice Mori    | _nothing_     | image A  |

The sources are the shared base, Grain's own record (hidden) and Bluesky.

**A staff profile.** A brewery's team uses an app where colleagues see each other. Its record sets the name they know Alice by at work, and hides an avatar chosen for friends:

```jsonc
{
  "extends": ["app.bsky.actor.profile", "social.omote.actor.profile"],
  "hides": ["avatar"],
  "displayName": "Alice Mori (Cellar)",
}
```

She changes her pronouns once, in the shared base, and her colleagues see it too. Her work name appears nowhere else.

**A game.** A party game has its own name and picture for each player, and fields of its own for the parts of a player's page they choose to show. Only the shared fields are inherited, so those sections stay in the game. A player who wants nothing to do with their social profile there gets `"extends": []`.

**A profile that started elsewhere.** Bo joined through Tangled and has no Bluesky profile. An app with the default bases finds nothing, and shows Bo's handle. Once Bo fills in the shared base, in any app that offers it, every adopting app has a name and a face for them.

### 6.6 When things go wrong

| What happened                                                                        | What the reader does                                                 |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| No record exists anywhere in the chain                                               | Not an error. No fields: show the handle                             |
| A field is malformed                                                                 | Read that field as absent                                            |
| A record isn't an object                                                             | Read it as a record that says nothing                                |
| `extends` leads in a circle, too deep or too far                                     | Stop where §6.2 and §6.3 say. Not an error                           |
| The account can't be resolved, or is deactivated                                     | An error: there is no profile to show                                |
| **Any record in the chain can't be read** (not "missing": a timeout, a server error) | An error for the whole profile. MUST NOT resolve without that record |

The last one matters. A reader that carried on without the starting record would show the very bio the person hid. It MAY show the last profile it resolved instead ([§7.2](#72-staying-fresh)).

## 7. Getting the records

### 7.1 From where

- A reader MUST resolve the account's [DID](https://atproto.com/specs/did) and take the records from its repository: from its PDS, or from a copy synchronized with it. It MUST NOT read them through one app's view of a profile, such as `app.bsky.actor.getProfile`, which leaves out fields and other apps' records.
- It MUST verify a handle in [both directions](https://atproto.com/specs/handle) before showing it.
- `RecordNotFound` from a PDS means the record is missing. Any other failure means it is unknown.

A chain is read in several requests, so a change between two of them can show up half done. That is harmless, and the next read corrects it.

### 7.2 Staying fresh

Inheritance is live: when a base changes, every profile built on it changes. A reader that keeps resolved profiles has to notice.

- **With a synchronized copy of the network**, resolve again when any collection in the chain changes for that account. That includes a collection that was named but missing, since the record may have been created.
- **Without one**, a reader SHOULD check again within a day, and SHOULD do so at once when the person opens their own profile or has just saved it.
- **When a record can't be read**, a reader MAY go on showing the last resolved profile.
- **When an account is deleted, deactivated or taken down**, a reader MUST stop showing the kept profile, as it would for any other data of that account.

### 7.3 Many people at once

A page that lists a hundred people can't make several requests for each. Keep an index of the profile collections your chains use, filled from the [firehose](https://atproto.com/specs/sync) or a relay, and resolve from that: step 1 to 3 need no network. This document doesn't define a batch service.

## 8. Showing the result

- **With no `displayName`, show the handle.** Apps SHOULD show the handle beside a name wherever it matters who someone is ([§13](#13-security-considerations)).
- **A value may be longer than the app expects.** Shorten it for display, at a [grapheme](https://unicode.org/reports/tr29/) boundary. An app MUST NOT write the shortened value back. It SHOULD show `pronouns` whole or not at all, since part of them can say something else.
- **Serve images through your own proxy or CDN.** The account's PDS is where the image comes from (`com.atproto.sync.getBlob`), but the [blob specification](https://atproto.com/specs/blob#security-considerations) says applications "must proxy blobs, files, and assets through an independent CDN, proxy, or other web service" before serving them to browsers. An app MUST NOT assume that another app's CDN has the image.
- **Whether to animate an animated image is the app's choice.** It SHOULD respect a viewer's preference for reduced motion.
- **An app that lets people edit their profile SHOULD show where each value comes from**, for example "From Bluesky". That is what `sources` is for.

## 9. Writing records

### 9.1 Everyone who writes

- **Keep what you don't understand.** Read the record, change only what the person changed, and write the rest back as it was, including `extends`, unknown names in `hides`, and fields you have never seen. Several apps write these records.
- **Guard against overwriting.** Writers SHOULD pass `swapRecord` with the CID they read, so a change made in between isn't lost.
- **Never write an inherited value into a record.** A form can show one, but saving it would turn it into a copy that no longer follows its source. Write only what the person set or hid.
- **Follow the lexicon of the record you are writing**: its limits, its image types and its required fields.

### 9.2 An app and its own record

- An app MUST NOT write another app's profile record, Bluesky's included.
- **When it creates a record, it SHOULD write the `extends` it had been assuming.** The record then says what the app does. When it saves one that has no `extends`, it SHOULD add its implied bases, or `[]`.
- **It MUST NOT write the shared base unless the person chose, for that change, to make it everywhere.** "Does editing my bio on one app update it everywhere?" is the strongest [objection to shared profiles](#173-lexicon-generics), and the answer has to be "only if you said so".
- **It SHOULD offer the two side by side**: "Change it here" writes its own record. "Change it everywhere" writes the shared base, and takes the field out of its own record so that it follows. Both writes SHOULD be in one `com.atproto.repo.applyWrites`.
- **Before a change "everywhere", say what it reaches**: the apps that build on the shared base, and not Bluesky.

### 9.3 Editors

An editor writes other apps' records, so it has to know what each of them accepts. It resolves the app's lexicon through [lexicon resolution](https://atproto.com/specs/lexicon#lexicon-publication-and-resolution) and:

- MUST write `extends` only if the lexicon has a field of that name that is a list;
- MUST NOT add an empty `extends` to a record that has none, unless the person chose that the profile should stand alone: the app may have implied bases that the editor doesn't know;
- MUST write `hides` only if the lexicon has one, and MUST NOT list a field that the lexicon requires;
- SHOULD move a `null` into `hides` when it saves a record whose lexicon has `hides`, and leave it as it is otherwise, since that app may only know the `null`;
- SHOULD leave alone any profile whose lexicon it can't resolve;
- MAY write the shared base without asking each time, if managing profiles is all it does. It has no "here".

An editor needs permission for each collection it writes. bsky.social only grants the `repo:` scopes that a client's metadata names one by one: declaring `repo:*` didn't cover a request for one collection when we tried it on 26 September 2026. So an editor has to know the collections beforehand.

## 10. The lexicons

They are in [`packages/lexicon/lexicons`](../packages/lexicon/lexicons/social/omote).

### 10.1 `social.omote.actor.profile`

A record with the key `literal:self`. It is the shared base, and also a template: an app without a profile lexicon can copy it into its own namespace, change the `id`, and choose its own limits and fields.

| Field         | Limits                                    |
| ------------- | ----------------------------------------- |
| `extends`     | 8 entries                                 |
| `hides`       | 32 entries of 128 bytes                   |
| `displayName` | 64 graphemes, 640 bytes                   |
| `description` | 2,000 graphemes, 20,000 bytes             |
| `pronouns`    | 64 graphemes, 640 bytes                   |
| `website`     | none beyond the `uri` format              |
| `avatar`      | PNG, JPEG, GIF, WebP or AVIF, up to 10 MB |
| `banner`      | the same                                  |
| `labels`      | `com.atproto.label.defs#selfLabels`       |
| `createdAt`   | a datetime                                |

Every field is optional. **These limits are meant to last forever**, so where there was doubt we chose the loosest one that apps could still handle:

- **`displayName`** has the limit that nearly every app chose.
- **`description`** has the limit of [`org.atgrp.about`](https://tangled.org/atmospheregroups.org/spec), the record that describes an Atmosphere group. Bluesky's 256 was among the first things people objected to in a shared profile ([§17.2](#172-a-shared-base-profile)), and Smoke Signal allows 2,000 too. Apps with less room shorten it for display.
- **`pronouns`** follows Colibri's newest lexicon, not Bluesky's 20 graphemes, which "she/her or they/them" already fills.
- **Images** take the formats that browsers show and people already use for avatars, but not SVG, which can carry scripts. 10 MB is a ceiling and not a goal: the reference PDS refuses more than 5 MB unless configured otherwise, and an editor SHOULD resize before it uploads.

### 10.2 `social.omote.getProfile`

A query that takes `actor` and `collection` and returns the resolved profile with its `sources` and `chain`. It exists for prototypes. An app SHOULD resolve profiles itself, so that no service stands between it and the account. It uses the default bases in §5.2 and no implied ones.

There is deliberately no `defs` lexicon to reference. Apps copy the shape, so no app's schema depends on ours resolving, and nothing changes in any of them if the shared base moves.

## 11. Records in permissioned spaces

[Permissioned spaces](https://github.com/bluesky-social/proposals/tree/main/0016-permissioned-data) hold records that only some people can read.

- **A record in a space can't be a base.** `extends` always means the public repository. If a public profile could build on a private one, what it shows would depend on who asks, and copies of it would leak.
- **A record in a space MAY be a starting record.** Its bases are read from the public repository of the account that wrote it. The result has to be kept as private as the space: a reader MUST NOT show it, or keep it, where the space's record wouldn't be allowed.

The second point suits how someone appears inside one group. The Atmosphere Groups spec leaves member profiles out, and [its discussion](https://tangled.org/atmospheregroups.org/spec/issues/16) asks for a public profile by default with an optional override in the group's space, using whatever profile lexicon the app has. A profile record in that space with `extends: ["app.bsky.actor.profile"]` is exactly that. How a group's space should hold such records is for that spec to say.

## 12. Internationalization

- **Length is counted in graphemes for people and bytes for machines**, as Lexicon does. A byte limit is in UTF-8: JavaScript's `length` is neither.
- **Values are plain text in any script.** Apps SHOULD isolate a name or bio from the text around it, with `<bdi>` or `dir="auto"` in HTML, so that a right-to-left name doesn't reorder a sentence.
- **Compare names as they are.** A reader MUST NOT normalize, trim or change the case of a value it passes on.
- **`pronouns` is free text** because pronouns differ by language and person. Don't match it against a list.
- **There is one value for each field, in no stated language.** Someone who writes two bios for two audiences can give them to two apps. Fields with translations could be added later as new optional fields.
- **`hides` and `extends` hold identifiers**, which are never shown to people. Show the field and the app by name, in the reader's language.

## 13. Security considerations

- **Everything here is written by someone else.** Escape text, and never render it as markup. A `website` is only ever `http:` or `https:` ([§4.2](#42-how-a-field-takes-part)).
- **A name proves nothing.** Anyone can take any display name and avatar, and different ones per app make that easier to miss. Show the verified handle where identity matters, and treat a name made of invisible or misleading characters as you would on any other profile.
- **Chains can be hostile.** The limits in §6.2 bound a reader to sixteen records. It should also bound the size of a response and the time it waits.
- **Servers can be hostile.** A DID document can name any URL as its PDS. A reader that runs on a server SHOULD refuse addresses inside its own network.
- **Images can be hostile.** Don't trust the `mimeType` in a record. Check the bytes, decode them in a sandbox, and serve the result from your own origin for user content ([§8](#8-showing-the-result)).
- **An inherited value hasn't been through your app's checks.** It was written under another app's rules, or none. Apply your moderation to the resolved profile and not only to your own record, and again when a base changes. When you act on a label or takedown, `sources` says which record is responsible.
- **Write permission is power over other apps.** Whoever can write the shared base changes every app that builds on it. Ask for that scope only when the person first chooses "everywhere".

## 14. Privacy considerations

- **Profile records are public**, and so are `extends` and `hides`. Anyone can list the profiles in an account and see which app each belongs to.
- **Different profiles are presentations, not identities.** They share a DID, so they are linked by design. Software MUST NOT describe them as anonymous or separate. Someone who needs two identities apart needs two accounts.
- **`hides` hides nothing from someone who looks.** It says what an app shows. The value is still in the base, and the entry itself says that the person left it out. An editor SHOULD say "not shown in this app", and not "private".
- **Inheriting can reveal more than a person expects**: a bio written for friends can appear in a work app that has just started following it. An app that adopts `extends` for people who already use it MUST NOT start showing inherited values that it didn't show before without telling them. For existing records, the implied bases are the ones the app already fell back to. It MAY add the shared base, which a person fills in for the very purpose of being shown everywhere.
- **Fetching reveals the reader.** Loading an image straight from someone's PDS tells that server who is looking. A proxy avoids it.
- **Old values can persist**, in copies, caches and archives, after a record changes.

## 15. Versioning and evolution

### 15.1 What Lexicon allows

Once a lexicon is in use, [its rules](https://atproto.com/specs/lexicon#lexicon-evolution) are that new fields must be optional, required fields can't become optional or go away, types and names can't change, and limits can't be added, removed or changed. Anything else needs a new NSID.

Two consequences for an app that adopts:

- **Adding `extends` and `hides` is always allowed**, as they are new optional fields. Copy their definitions exactly, limits included.
- **A field your lexicon requires can't be inherited by name alone.** npmx's profile requires `displayName`, so every record has one and it always wins. The other fields can still be inherited.

### 15.2 How this document changes

- **Until the lexicons are published**, anything can change, and §18 will say what did.
- **After that, a reader's answer for existing records never changes.** The limits in §6.2, the order and the fold are fixed. New rules can only be about new fields.
- **A shared field can be added** when apps already mean the same thing by it. Its name and type are fixed from then on. Older readers ignore it, and `hides` can already name it.
- **A base in another account, or a private one, would be a new field**, and not a new meaning for `extends`.
- **The conformance cases carry a `version`.** Cases are added when the text changes or turns out to be unclear.

### 15.3 Moving the shared base

`social.omote.actor.profile` could move to a neutral namespace ([§16.1](#16-open-decisions)). Only the shared base records and the `extends` entries that name them know its NSID, so a move takes three steps:

1. Publish the same lexicon under the new NSID.
2. For each account, when its owner next signs in to an editor, copy the shared base to the new collection and turn the old one into a forwarder: `{ "extends": ["the.new.nsid"] }`.
3. Let apps change their default bases when they like. Entries that name the old one keep working through the forwarder.

No reader has to change.

### 15.4 Adopting in steps

Each step is useful by itself, and none depends on another app:

1. **Read.** Resolve profiles with your own collection, your default bases and, if you fell back before, your implied bases. No lexicon change, no migration, and nothing about your records is new. You gain a shared base as a second fallback, for people with no Bluesky profile, and one tested function in place of your own fallback code.
2. **Say it.** Add `extends` and `hides` to your lexicon and write them. Your profile is now inherited from rather than copied, people can leave a field empty, and other software can tell what you show.
3. **Offer "everywhere".** Let people write the shared base from your app.

## 16. Open decisions

Each has a recommendation, and the choice belongs to the project's owner and the adopting apps.

1. **Namespace and governance.** `social.omote` belongs to one person's project, which makes some apps hesitate, and moving gets harder with each record. _Recommendation:_ start a [Lexicon Community working group](https://lexicon.community/governance/model/) now (it needs two people, an objective and a week's notice) and offer it the shared base. Until it decides, keep `social.omote` and tell adopters that it may move by §15.3. Don't publish the lexicon as final before then.
2. **Links.** In October 2026 Bluesky [deprecated `website`](https://github.com/bluesky-social/atproto/blob/main/lexicons/app/bsky/actor/profile.json) for `links`, a list of references to `app.bsky.actor.link` records. Of 145 sampled accounts with such records, 1 still had a `website`. So a person's Bluesky link is no longer inherited. Grain, Tangled, Margin and Bluesky each have a `links` of a different type, so `links` can never be a shared field under that name. _Recommendation:_ keep `website`, which other apps still use, and take a common shape for links to the working group.
3. **More shared fields.** Time zone, location, theme colours, and alt text for images have all been asked for. _Recommendation:_ add none yet. They can be added at any time, but never changed. Time zone is the best first candidate, as an IANA name.
4. **Publishing an app's own bases.** Default and implied bases (§5.2) are only in an app's documentation, so an editor can't know them. An app's lexicon publisher could keep one small record per profile lexicon that says so, much like the sidecars in [lexicon generics](#173-lexicon-generics), which could also map fields such as `about`. _Recommendation:_ yes, but design it with the first app that needs it. It would let Offprint, Sifa and Keytrace take part with a single record.
5. **Several shared profiles.** People have asked for [sets such as social, professional and creative](https://discourse.atmosphere.community/t/universal-profiles-on-the-open-social-web/344/11). Any profile collection can already be a base, so a neutral `professional` one could be. _Recommendation:_ wait for a second app that wants the same set.
6. **The default bases.** Some people [object to falling back to Bluesky](https://tangled.org/atmospheregroups.org/spec/issues/16) at all, since it favours one app. _Recommendation:_ keep it, because it is where most profiles are and the shared base wins over it. Apps may choose otherwise.
7. **Licence.** The Atmosphere Groups spec puts its text under CC BY 4.0 and its lexicons under MIT. This repository is all MIT. _Recommendation:_ do the same as Groups, so that a working group can take the text.

## 17. Alternatives and prior art

### 17.1 Compared

| Approach                                             | Where it does better                                          | What it leaves open                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Copy from Bluesky at sign-up                         | Simple, and nothing to fetch later                            | Copies go stale, and nobody can tell a stale one from a deliberate one                       |
| Always use Bluesky's profile                         | Nothing to build                                              | Not everyone has one, and one bio has to fit every app                                       |
| [A shared base profile](#172-a-shared-base-profile)  | One place for common values                                   | What wins when an app also has a value, and whether an edit reaches every app                |
| [Lexicon generics](#173-lexicon-generics)            | Reads apps that never adopt anything, and can map field names | Which value an app shows, and anything about writing                                         |
| [A sync switch or a reference](#174-linked-profiles) | Easy to explain: follow it or don't                           | Keeping one field different while following the rest, or following two profiles              |
| A separate account per persona                       | The only one that keeps people's identities apart             | Followers, sign-in and data are split                                                        |
| **Omote**                                            | Says per field what is followed, set or hidden                | Apps have to adopt it, field names must match, and a reader has more than one record to read |

### 17.2 A shared base profile

In [discussion #9](https://github.com/lexicon-community/lexicon/discussions/9) (December 2024 to February 2025) the Lexicon Community considered `community.lexicon.actor.profile`: one collection with a generic record, and a record beside it for each service. It stopped without a decision. The points raised there, and what this design does with them:

| Point                                                                                                | Here                                                                                      |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A profile is for one app, and doesn't imply use elsewhere (@ngerakines)                              | Agreed. Each app keeps its own, and only its own record can say that it builds on another |
| One collection can't hold several schemas (@yamarten)                                                | Each app has its own collection and lexicon                                               |
| A universal schema will be very hard to agree on (@yamarten)                                         | Only six names and types are shared, and apps already use them                            |
| 256 characters, one banner and two image formats are too "twitter-like" (@essential-randomness)      | A longer bio and more formats in the shared base. Each app sets its own                   |
| Focal points, alt text, and image metadata as a lexicon of its own (@essential-randomness, @snarfed) | Not answered. Fields can be added beside the images                                       |

The idea keeps coming back, in [Universal profiles](https://discourse.atmosphere.community/t/universal-profiles-on-the-open-social-web/344) and in a [March 2026 thread](https://bsky.app/profile/byarielm.fyi/post/3mfxra22wyk2r). In the Atmosphere Groups discussion, @bnewbold.net of Bluesky [wrote](https://tangled.org/atmospheregroups.org/spec/issues/16) that they are "increasingly inclined to support a very minimal 'baseline' profile record type that could be used as a fallback". That would be a shared base. What it needs beside it is a rule for when to fall back, which is what `extends` is.

### 17.3 Lexicon generics

[Lexicon generics](https://trezy.codes/blog/atproto-profile-lexicon-generics) (@trezy.codes, March 2026) proposes that an app publish a sidecar beside its profile lexicon, mapping its fields to common ones. It comes with the best case against a base profile, and that case shaped this document:

- **Edits spread.** The article dreads finding that "my gaming bio had silently become my professional networking bio". Here an app writes its own record, and the shared base only when the person says "everywhere" (§9.2).
- **Or else you have to leave the app to edit.** Here the app edits its own record, and may offer the shared base too.
- **It goes stale**, as Gravatar did. This can still happen to a shared base nobody visits. It helps that adopting apps write it in passing, and that a base can be a profile someone does use, such as Bluesky's.
- **Different apps need different bios.** Agreed. That is what the app's own record is for.

The two fit together: generics describe a lexicon, and `extends` describes a person's choice. An editor could read apps that haven't adopted through their sidecars. No app was publishing a `community.lexicon.generic.profile` record when we looked.

### 17.4 Linked profiles

[Identities, accounts and profiles](https://nelind.leaflet.pub/3mkijd56y422e) (@nel.pet, April 2026) argues that a profile is an account's presence in one app, so a "global profile" can't exist. What people want is a place for common values that an app's own profile can copy once or follow. That is the closest relative of this design, and [Colibri's prototype](https://discourse.atmosphere.community/t/universal-profiles-on-the-open-social-web/344/20) follows it, with its author, @lou.gg, wishing to "override individual fields, with the other ones staying in sync". In March, @alex.mcroberts.me [described the same thing](https://bsky.app/profile/alex.mcroberts.me/post/3mfzkkqpr2c2a) in one line: "I'm known as Alex McRoberts, but here call me Alex M".

The differences are that Omote links by collection and not by AT-URI, allows several bases, and decides field by field.

### 17.5 Other models

- **Discord** has a profile, and per server a nickname, avatar, banner and bio that fall back to it. That is the experience this aims at. [`extensions.md`](./extensions.md) covers the rest of what Discord offers.
- **[standard.site](https://standard.site)** shows how a shared lexicon gets adopted: the apps that needed it wrote it together, it shares a small core, and each app keeps its own content.
- **[Atmosphere Groups](https://tangled.org/atmospheregroups.org/spec)** shows how a specification does: an open working group, a public repository, a reference implementation, and other people's attempts to build on it before the beta.
- **[`community.lexicon.app.profile`](https://discourse.atmosphere.community/t/community-app-lexicon-wg/761)** is how an app describes itself, with the collections it produces. An editor can go from a profile collection to the account that publishes its lexicon, and from there to the app's name and icon.
- **TypeScript and ESLint** gave this design `extends`, the order of its lists, and the idea of taking part by shape.

## 18. Changes since the first draft

The first draft is from September 2026, and [`@omote-social/profiles` 0.1.0](https://www.npmjs.com/package/@omote-social/profiles) implements it.

- **`hides` replaces `null`** for leaving a field empty. A `null` is still read as before.
- **Corrected:** the first draft said that an app could raise a limit later. Lexicon allows no change to limits. The shared base's limits were chosen again with that in mind: 2,000 graphemes for `description`, from 256, and 64 for `pronouns`, from 20.
- **A record with no `extends` is no longer the same as one with an empty list**, if the app gives implied bases. Without them, nothing changes.
- **Self-labels are reported with each value**, and the shared base can carry them.
- **Images go through the app's own proxy.** The first draft told apps to load them from the PDS, which the blob specification rules out for browsers.
- **Which records count is now exact** when a chain is longer than the limits. Two correct readers could have disagreed.
- **An `avatar` or `banner` that isn't an image is ignored.**
- **New:** conformance roles and cases, failures, freshness, spaces, internationalization, security, privacy, and a path for adopting in steps.

## Appendix: how the records were sampled

The numbers in this document are from 27 December 2026. The accounts are the ones that Bluesky's relay listed for each collection (`com.atproto.sync.listReposByCollection` at `relay1.us-east.bsky.network`). A relay can miss accounts and keep deleted ones.

For each app we took up to 100 accounts, spread evenly over the first 500 the relay listed, and compared each value with the same account's Bluesky profile: text exactly, and avatars by CID. The sample isn't random, so read it as an indication. Each total is the number of sampled records that have the field, whether or not the account's Bluesky profile has it too. A re-encoded copy of an avatar counts as different.
