# Supabase security review and manual setup

**No live Supabase SQL has been executed.** The repository does not contain a verified schema export, migration history, live catalog output, or database credentials. Existing grants/policies, the deployed function owner, and the actual notes column remain unknown.

## Required read-only preflight

Before writing or applying any database migration:

1. Run `VERIFY_SECURITY.sql` manually in the intended Supabase project. It contains SELECT-only catalog queries.
2. Save the output securely. Do not publish credentials, JWTs, personal data, or sensitive rows.
3. Confirm the complete `public.visa_demo_records` column list, types, nullability, primary key, indexes, and constraints. In particular, establish whether the real column is `note` or `notes`.
4. Inspect every policy on the records and admin tables. PostgreSQL permissive policies combine with OR; adding a restrictive policy does not cancel an existing permissive policy.
5. Inspect explicit and effective table privileges, including grants to PUBLIC and inherited role access.
6. Verify the deployed `public.is_visa_admin()` owner, definition, SECURITY DEFINER flag, volatility, function settings, search_path, ACL, and effective EXECUTE rights.
7. Record a pre-change catalog snapshot and agree a rollback plan before any migration is proposed.

Stop if any result is unclear. Do not drop or replace existing objects to make a template succeed.

## Admin authorization template

`SECURITY_SETUP.sql` is a manual template only. It assumes the records table already exists, creates the allow-list and function only if their names are unused, and sets admin-only policies. It does not grant anonymous SELECT. Review the function owner against the project's role model before use. The frontend admin flag is not an authorization boundary; RLS and grants must enforce every read and write.

## Public demonstration lookup — contract only, no migration yet

The frontend calls `public.lookup_visa_demo_record(p_reference_number text)`. The RPC is expected to return at most one JSON object (or null) with exactly these public-safe fields:

- `reference_number`
- `visa_category`
- `status`
- `notes`
- `created_at`

No SQL migration is provided because the actual schema and column spelling have not been verified. Author a separate migration only after the preflight results establish the real schema and after the migration is reviewed.

Recommended implementation properties: exact reference lookup, strict input validation, one-row maximum, no search-all capability, no row identifiers or admin-only columns, no access to the admin allow-list, no direct anonymous table grants, no broad RLS policy, no dynamic SQL, and fully qualified objects. If SECURITY DEFINER is necessary to expose this limited result while the base table remains admin-only, use a trusted owner, an empty pinned search_path, and a narrowly scoped function body. Revoke default PUBLIC execution and grant EXECUTE only to intended roles. Validate with anon and authenticated non-admin clients in staging. Do not create the function by guessing at columns.

Until that separately reviewed RPC exists, public lookup intentionally fails closed with a clear setup message. Do not restore direct anonymous SELECT on the base table.

## Staging verification matrix

| Actor | Public RPC | Base table read | CRUD |
| --- | --- | --- | --- |
| Anonymous | Only one matching safe result | Denied | Denied |
| Authenticated non-admin | Only one matching safe result | Denied | Denied |
| Allow-listed admin | Only one matching safe result | Allowed by reviewed admin policy | Allowed by reviewed admin policies |
| Revoked admin | Only one matching safe result | Denied after revocation | Denied after revocation |

Also test invalid references, duplicate references if the schema permits them, missing rows, expired sessions, and RPC errors. The matrix is a target behavior, not a claim that live tests have passed.

## Rollback

Rollback must be specific to the migration actually applied and the saved pre-change catalog snapshot. Do not blindly drop policies, functions, grants, or tables that may have existed before the change. Restore only objects changed by the approved migration. Preserve admin allow-list membership and existing grants/policies before any destructive rollback.

## Data and secrets

Use synthetic demonstration data only. Never store real passport or visa details. Never commit service-role keys, secret API keys, database passwords, access tokens, or other privileged credentials. A publishable browser key is not a substitute for RLS.
