# ADR 003 — Use PostgreSQL trigram indexes for village name search

**Status:** Implemented and measured

## Context

Village search matches case-insensitive substrings in Arabic, English, and alternative names. The original query scanned many rows despite the existing B-tree indexes. Under concurrent reads, search queries occupied database connections and delayed detail and nearby requests. The [performance report](../performance-report.md) records the query plans and measured load.

## Decision

Enable `pg_trgm` and add GIN trigram indexes to the three name columns. Resolve matching alternative names to village IDs first, then combine those IDs with Arabic and English name matches. Keep the existing B-tree indexes for sorting. Use PostgreSQL as the search store.

## Alternatives and consequences

An index-only change kept the subquery inside an `OR`, and the measured plan still scanned many approved villages. Prefix search could use a simpler access path but would change the API's matching behavior. A separate search service could add ranking or language analysis, but would need another deployment and synchronization. The two-step query adds a round trip, GIN storage, and index updates when names change. Terms under three characters may still be expensive. At 150 virtual users, the recorded overall p95 fell from 739.6 ms to 40.8 ms and throughput increased from 169.5 to 342.3 requests per second. The report documents the benchmark's single-run limits.
