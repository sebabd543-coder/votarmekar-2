# Security Specification — ভোটার ই-স্লিপ ও OCR প্রো

## 1. Roles & Trust Model
- **Chief Admin (Bootstrapped Super Admin)**: `sebabd543@gmail.com` (`request.auth.token.email_verified == true`).
  - Full control over `settings/app`, `allowedEmails`, bulk deletion of all voter lists/centers, and all collections.
- **Admin** (`allowedEmails/{safeId}.role == 'admin'`):
  - Can manage `allowedEmails` (cannot remove Chief Admin), toggle public search/access in `settings/app`, CRUD centers/voters/publicVoters/candidates/posters/printLogs, and delete all voter lists.
- **Editor** (`allowedEmails/{safeId}.role == 'editor'`):
  - Can create/update centers, voters, publicVoters, candidates, posters, printLogs. Cannot change `settings/app`, manage `allowedEmails`, or delete all lists.
- **Viewer** (`allowedEmails/{safeId}.role == 'viewer'`):
  - Read-only access to workspace data (`centers`, `voters`, `candidates`, `posters`). Can manage own `searchHistory`.
- **Public / Unauthenticated**:
  - `isPublicAccessEnabled` defaults to `false` (strictly private).
  - Can read `settings/app` (non-PII visibility flags + title) so the app knows whether to show the Login screen or Public Voter Search screen.
  - Can read/list `publicVoters` **ONLY** when `settings/app.isPublicSearchEnabled == true`.
  - Cannot read or write `voters`, `centers`, `allowedEmails`, `candidates`, `posters`, `printLogs`, or `searchHistory`.

## 2. Data Invariants
1. No unauthorized user can read private `voters` (which contain supporter marks, voting status, bookmarks, and admin notes).
2. Unverified email tokens matching `sebabd543@gmail.com` are rejected (`email_verified == true` required).
3. All document IDs match `^[a-zA-Z0-9_\\-]+$` and `size() <= 128`.
4. All strings enforce `.size()` limits matching `firebase-blueprint.json`.
5. `createdAt` and `updatedAt` timestamps must match `request.time`.
6. `ownerId` is immutable after creation and must match `request.auth.uid` on create.
7. Ghost/shadow fields are rejected via `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update.

## 3. Dirty Dozen Attack Payloads (Must All Yield PERMISSION_DENIED)
1. **Unverified Admin Spoof**: `auth = { email: 'sebabd543@gmail.com', email_verified: false }` reading `/allowedEmails`.
2. **Self-Assigned Admin**: Non-admin authenticated user writing `/allowedEmails/attacker` with `{ role: 'admin' }`.
3. **Ghost Field Shadow Update**: Editor updating `/voters/v1` with extra `{ isVerified: true }`.
4. **Public Access Bypass**: Unauthenticated user reading `/voters/v1` while `isPublicAccessEnabled == false`.
5. **Public Search Disabled Leak**: Unauthenticated user querying `/publicVoters` while `isPublicSearchEnabled == false`.
6. **Owner Spoofing**: Editor creating `/centers/c1` with `ownerId: 'someone-else'`.
7. **Timestamp Forgery**: Editor creating `/centers/c1` with client-forged `createdAt: '2020-01-01'`.
8. **ID Poisoning**: Creating `/voters/` with a 500-char or symbol-injected ID (`../admin`).
9. **Value Poisoning**: Updating `/voters/v1` `name` to a 5000-character string or integer.
10. **Settings Hijack**: Viewer or Editor updating `/settings/app` to set `isPublicAccessEnabled: true`.
11. **Cross-User History Read**: User A reading User B's `/searchHistory` document.
12. **Immutable Owner Tamper**: Updating `/centers/c1` to change `ownerId` or `createdAt`.
