# Australia Visa Check — Independent Demo

> **DEMO ONLY — NOT AN AUSTRALIAN GOVERNMENT SERVICE.** This independent website stores and displays illustrative sample records. It is not affiliated with the Australian Government or Department of Home Affairs, does not connect to government immigration systems, and cannot verify a real visa, application, grant, status, or decision.

Use synthetic demonstration data only. Never enter passport numbers, real visa details, or other personal or sensitive information.

## Features

- Public demonstration lookup through a narrowly scoped RPC contract; the browser does not query the base records table anonymously.
- Supabase Auth email/password sign-in for administrators.
- Admin allow-list verification through `public.is_visa_admin()`.
- Administrator CRUD, explicit mutation confirmation, loading/error/empty states, and paginated record listing.
- Official Australian Government information links.
- Automated HTML structure, JavaScript syntax, and utility tests.

A “record found” message is only a sample database result. It is not evidence of a real-world visa, immigration, application, grant, or government decision.

## Repository layout

- `index.html` — semantic page structure and styles.
- `src/app.js` — Supabase client, lookup, authentication, dashboard, and CRUD.
- `src/record-utils.js` — pure display and record-validation helpers.
- `test/` — Node.js unit and source-contract tests.
- `scripts/validate-html.mjs` — dependency-free HTML structural validation.
- `supabase/SECURITY_SETUP.sql` — manual admin-only setup template; not executed automatically.
- `supabase/VERIFY_SECURITY.sql` — read-only catalog verification queries.

## Run locally

Requires Node.js 20+ and npm for the test commands. To serve the static site, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. Browser use requires the configured Supabase project and the public lookup RPC described below. The site is static and does not contain a server-side secret.

Run checks:

```sh
npm test
npm run validate
```

## Supabase configuration and security boundary

The browser uses the existing Supabase project URL and a publishable key. A publishable key is designed for browser use; it is not authorization. Never place a service-role key, secret API key, database password, or privileged token in browser code or Git history.

Admin CRUD is performed against `public.visa_demo_records` and must be protected by RLS. The client-side `currentUser` and admin flag only control presentation; they are not security controls. The SQL setup template creates no anonymous table grant or policy.

### Public lookup contract — manual Supabase work remains

The public search calls:

- RPC: `public.lookup_visa_demo_record(p_reference_number text)`
- Execution roles: `anon` and `authenticated` only after review
- Return: a single JSON object or null, containing only `reference_number`, `visa_category`, `status`, `notes`, and `created_at`
- Behavior: exact normalized reference match; at most one result; no list/search-all operation; no identifiers, administrator data, or unrelated columns

**No SQL migration for this RPC is included yet.** The live table schema, constraints, existing policies, grants, and column spelling have not been verified. Do not invent the function body or apply a guessed migration. First run `supabase/VERIFY_SECURITY.sql` manually in read-only mode, inspect and record the actual schema and all existing grants/policies, confirm whether the notes column is `note` or `notes`, and review the deployed function owner/ACL. Only after that evidence is reviewed should a separate migration be authored.

When implemented, the public RPC should be narrowly scoped, use a trusted fixed owner only if a SECURITY DEFINER design is required, pin an empty `search_path`, fully qualify all objects, avoid dynamic SQL, validate the reference input, return only the five approved fields, and grant EXECUTE only to the intended client roles. It must not grant SELECT on the base table to `anon`, create a broad permissive policy, or expose the admin allow-list. Test it with anonymous and authenticated non-admin sessions in staging.

Until that manual function is created and reviewed, public lookup will report that it is not configured. This is intentional fail-closed behavior; do not restore direct anonymous table access as a workaround.

### Admin access

1. Confirm the actual `visa_demo_records` schema.
2. Inspect every existing RLS policy and table grant before applying any template.
3. Confirm RLS is enabled and that no permissive policy broadens access.
4. Verify `is_visa_admin()` owner, definition, SECURITY DEFINER setting, pinned search path, and EXECUTE ACL.
5. Use a verified Supabase Auth UUID for administrator provisioning.
6. Test anonymous, authenticated non-admin, admin, and revoked-admin behavior in staging.
7. Prepare any schema-specific database migration separately, with a reviewed rollback based on the saved pre-change catalog state.

Do not execute `SECURITY_SETUP.sql` blindly on a database with existing objects. It is a manual template and is not executed by the application or CI.

## Authentication behavior

Supabase Auth validates the administrator's email/password. The Supabase client manages session persistence and token refresh. The app restores a session on startup, listens for auth-state changes, uses a revision guard to prevent stale asynchronous authorization checks from reopening the dashboard, and hides the dashboard unless the current session is verified by `is_visa_admin()`.

Every database operation still relies on server-side grants and RLS. Sign-out clears the dashboard state. Error messages shown to users are generic; raw credentials and tokens are not logged.

## Manual deployment checklist

- [ ] Run and review `supabase/VERIFY_SECURITY.sql` manually; no SQL is run by this project.
- [ ] Confirm the real table schema and `note`/`notes` spelling.
- [ ] Review all current policies, grants, effective privileges, and function owner/ACL.
- [ ] Author and review the public lookup RPC migration against verified schema.
- [ ] Test lookup with anon and authenticated non-admin users; verify no base-table read privilege is granted.
- [ ] Test admin CRUD and authorization revocation in staging.
- [ ] Configure Supabase Auth rate limits, password policy, email verification, redirect URLs, and MFA as appropriate.
- [ ] Scan Git history for privileged credentials.
- [ ] Configure deployment security headers and a Content Security Policy.
- [ ] Preserve the demo disclaimer in all deployments.

## Scope

This is an independent demonstration interface, not a visa verification product, immigration service, legal service, or government portal. It does not query Australian Government records. All records, categories, statuses, and notes are illustrative sample data only.
