# ADR 002 — Moderate submissions and audit writes in their transaction

**Status:** Implemented

## Context

Registered users can contribute village information. Public readers need a clear approval boundary, and maintainers need to establish who changed a record and what was changed. A moderation race should leave one decision.

## Decision

Store submission status on `Village`. Authenticated users create pending records. Only administrators can approve or reject a pending item. Public village and subresource reads check the approved status. The review update includes the pending status in its condition so a competing review cannot succeed after the first decision. A transaction pairs the audit entry with the domain write. The entry stores the actor, action, target, and time, plus snapshots or changed fields.

## Alternatives and consequences

Publishing immediately would reduce review work but allow unverified submissions into public results. A separate submission table can retain proposals independently, with a second data path and a transfer when approved. An asynchronous audit queue can decouple write latency but needs reliable delivery and recovery. A single village lifecycle and synchronous audit simplify visibility and keep related writes atomic. Audits add database work to mutations and do not prevent concurrent edits in every service. Actor retention after account deletion and audit detail for cascading deletes remain open.
