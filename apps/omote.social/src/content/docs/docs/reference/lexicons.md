---
title: Lexicons
description: Reference for social.omote.actor.profile and social.omote.getProfile, and the @omote-social/lexicon package.
sidebar:
  order: 2
---

The `@omote-social/lexicon` package ships Omote's lexicons as JSON, with [Valibot](https://valibot.dev) schemas for them.

```sh
npm install @omote-social/lexicon valibot
```

## `social.omote.actor.profile`

A record at key `literal:self`. It has two jobs:

- **The shared profile.** It belongs to the account holder, not to an app, so any app may write it when the person chooses to change something everywhere.
- **The template.** An app adopting Omote copies it into its own namespace and chooses its own limits.

| Field         | Type         | Limits                              | Description                                                                   |
| ------------- | ------------ | ----------------------------------- | ----------------------------------------------------------------------------- |
| `extends`     | `nsid[]`     | Up to 8                             | The collections whose `self` records this builds on. Later entries win        |
| `hides`       | `string[]`   | Up to 32, 128 bytes each            | The shared fields to leave empty, whatever the bases say                      |
| `displayName` | `string`     | 64 graphemes, 640 bytes             | The name shown                                                                |
| `description` | `string`     | 2,000 graphemes, 20,000 bytes       | The bio                                                                       |
| `pronouns`    | `string`     | 64 graphemes, 640 bytes             | Free-form pronouns                                                            |
| `website`     | `string`     | URI                                 | One web link                                                                  |
| `avatar`      | `blob`       | PNG, JPEG, GIF, WebP or AVIF; 10 MB | Animated formats are allowed; whether to animate them is each app's choice    |
| `banner`      | `blob`       | PNG, JPEG, GIF, WebP or AVIF; 10 MB |                                                                               |
| `labels`      | `selfLabels` |                                     | Content warnings and the like, which go with any value taken from this record |
| `createdAt`   | `datetime`   |                                     |                                                                               |

Every field is optional. Limits can't change once a lexicon is in use, so these are as loose as apps can handle. Some are looser than Bluesky's: an app shortens a long bio for display.

The JSON is at `@omote-social/lexicon/lexicons/social/omote/actor/profile.json`.

## `social.omote.getProfile`

A query returning an account's profile as one app shows it. See the [resolve endpoint](/docs/reference/endpoint/).

| Parameter    | Type                     | Description                         |
| ------------ | ------------------------ | ----------------------------------- |
| `actor`      | `string` (at-identifier) | A handle or DID                     |
| `collection` | `string` (nsid)          | The app's profile record collection |

It returns the same `ProfileView` as [`getProfile()`](/docs/reference/profiles/#result).

## Package exports

| Export                                  | Description                                                                                     |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `NSID_BASE_PROFILE`, `NSID_GET_PROFILE` | `"social.omote.actor.profile"`, `"social.omote.getProfile"`                                     |
| `NSID_BSKY_PROFILE`                     | `"app.bsky.actor.profile"`                                                                      |
| `FIELDS`                                | The six shared fields, in display order                                                         |
| `MAX_EXTENDS`                           | How many bases one record may name (8)                                                          |
| `MAX_HIDES`                             | How many fields one record may hide (32)                                                        |
| `IMAGE_TYPES`, `MAX_IMAGE_BYTES`        | The shared profile's image formats, and its 10 MB limit                                         |
| `baseProfileSchema`                     | `social.omote.actor.profile`, to check a record before writing it. Keeps fields it doesn't know |
| `nsidSchema`                            | A collection's NSID                                                                             |
| `blobSchema`                            | A blob reference, read tolerantly and written in its canonical `{ $type: "blob", … }` form      |
| `ProfileView`, `Field`, `Source`        | Types for a resolved profile                                                                    |

To read other apps' records, which follow their own lexicons, use [`readProfileRecord()`](/docs/reference/profiles/#readprofilerecord) instead of `baseProfileSchema`.

## Conformance cases

The package also ships the cases every reader must agree on, as JSON for any language, at `@omote-social/lexicon/conformance/resolve.json`. Each one holds an account's records and the profile they make:

```json
{
  "section": "5.3",
  "name": "hides removes what the bases give",
  "collection": "social.grain.actor.profile",
  "records": {
    "app.bsky.actor.profile": { "description": "Lager brewer." },
    "social.grain.actor.profile": {
      "extends": ["app.bsky.actor.profile"],
      "hides": ["description"]
    }
  },
  "expect": {
    "fields": {},
    "sources": {
      "description": { "collection": "social.grain.actor.profile", "hidden": true }
    },
    "chain": ["app.bsky.actor.profile", "social.grain.actor.profile"]
  }
}
```

`section` points at the [specification](https://github.com/Saeris/omote/blob/main/docs/spec.md), and `why` says what the case protects. Some cases also set `defaultExtends` or `impliedExtends`, the app's own bases. The order of `chain` matters, and the order of fields doesn't.
