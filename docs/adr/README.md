# Architecture decision records

These records describe choices visible in the implementation and the trade-offs they carry.

1. [Group the Express backend by feature](001-feature-modules.md)
2. [Moderate village submissions and audit writes in the same transaction](002-moderation-and-transactional-audit.md)
3. [Use PostgreSQL trigram indexes for village name search](003-trigram-name-search.md)

4. [Reject silent overwrites and keep unknown values unknown](004-conflicting-and-incomplete-data.md)