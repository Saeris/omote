# Changelog


## 0.2.0
<sub>2026-12-28</sub>

- [#2](https://github.com/Saeris/omote/pull/2)  *(minor)* Thanks [@Saeris](https://github.com/Saeris)!
  Follow the second draft of the spec.

  - A record leaves an inherited field empty by listing it in `hides`, a new optional field. It replaces setting the field to `null`, which software with an older copy of a lexicon would refuse. A `null` in an existing record still hides the field, but `baseProfileSchema` no longer accepts one for writing.
  - The shared base's limits were chosen again, because Lexicon never allows a limit to change: `description` takes 2,000 graphemes (from 256) and `pronouns` 64 (from 20). `baseProfileSchema` now counts `maxLength` in bytes, as Lexicon does.
  - `impliedExtends` names the bases for a record that has no `extends`, for an app that fell back to another profile before it adopted Omote.
  - `sources` reports the self-labels of the record each value came from, and the shared base has `labels` of its own.
  - `readProfileRecord` returns `hides` and `labels`, never a `null` field, and its `extends` is `undefined` when the record doesn't say. An avatar or banner that isn't an image is ignored.
  - The conformance cases every reader must agree on ship as JSON in `@omote-social/lexicon/conformance/resolve.json`.

## 0.1.0
<sub>2026-09-26</sub>

-  *(minor)*
  First release: the social.omote.actor.profile lexicon (the shared base, and the template apps copy), and getProfile to resolve an app's profile record through the records it extends.
