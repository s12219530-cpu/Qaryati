# ADR 001 — Group the Express backend by feature

**Status:** Implemented

## Context

Qaryati has several related resources, many of which require the same authentication, validation, and audit behavior. A change to one resource should be easy to find and test, while a write can still coordinate with related data in one transaction.

## Decision

Keep one Express application and group code by resource under `src/modules`. Use route and validation files for the HTTP boundary, controllers for response mapping, services for use cases, and repositories for Prisma queries. Share authorization and error handling as middleware. Keep the Prisma client and transaction helper in the database configuration. Use native SQL in repository methods that need expressions beyond the ORM query builder.

## Alternatives and consequences

A single global folder per layer would make it simple to inspect one layer across the whole API, at the cost of spreading each resource across several directories. A framework with dependency injection could impose more consistent module boundaries, at the cost of additional conventions and migration work. Separately deployed services would permit independent releases but introduce network calls and coordination for audit and domain writes. The feature layout keeps those boundaries in one deployment and supports team ownership of resources. The population, agriculture, and economy modules originally kept their own validators and error helpers. They were aligned with the shared `validate` middleware, `AppError`, and the global error handler, and `tests/village-subresources.test.js` checks that their errors match the API-wide format.
