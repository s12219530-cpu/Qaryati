# ADR 004 — Reject silent overwrites and keep unknown values unknown

**Status:** Implemented

## Context

Village information comes from censuses, books, oral history, and contributors. Two references can disagree (two population figures for the same year), a contributor can try to replace a value another person entered, and many facts are simply not known yet (English name, coordinates, elevation, name origin). A system that accepts the last write or fills gaps with guesses would lose the earlier value without anyone noticing and would present unverified data as fact.

## Decision

**Conflicting data is never overwritten silently.**

- One population figure per village and year. A second figure for the same year is rejected with `409 DUPLICATE_RECORD` instead of replacing the first. The unique constraint `(villageId, year)` enforces this even for concurrent requests.
- A disagreement must be resolved explicitly: an editor updates the existing record, choosing the value and its source. The audit log stores the old and new values, who made the change, and when, so the previous figure can always be recovered. A competing figure that is not adopted can be recorded in the record's `notes` with its reference.
- New villages start as `PENDING` and are not public until an administrator approves them. A second, concurrent decision on the same submission is rejected with `409 ALREADY_REVIEWED`.
- Sources cannot be deleted while any record cites them (`409 SOURCE_IN_USE`), so a citation never silently disappears.
- Values that would contradict each other are rejected: a municipality must belong to the village's governorate, an event year must match its date, and a name origin or historical overview with an attached source must contain text.

**Incomplete data is stored as unknown, not guessed.**

- Fields that are often unavailable (English name, coordinates, elevation, land area, name origin, historical overview, municipality) are optional and stored as `null` when unknown. The API returns `null` rather than an empty string or a default.
- Population records require a source when created, so a figure without a reference cannot enter the history.
- Features that need a missing value say so instead of estimating it: nearby-village search returns `422 COORDINATES_MISSING` for a village without coordinates.
- External geocoding results are returned as suggestions only. They are never written to a village automatically; an editor must save them.

## Alternatives and consequences

Last write wins would be simpler but would lose data without trace, which the domain does not allow. Storing every competing claim with its own verification state would represent disagreements fully, at the cost of a claims model, a review queue for each field, and rules for choosing the displayed value; it is the natural next step if conflicting figures become common. The chosen approach keeps one accepted value per fact, forces a person to resolve conflicts, and relies on the audit log for history. Its cost is that a rejected second figure needs manual handling, and a reader sees only the accepted value unless they consult notes or the audit log.