# Security Specification — Shared Weekly Habit Card Tracker

## 1. Data Invariants
1. **Default-deny safety net**: Any path not explicitly matched under `/databases/{database}/documents` is denied.
2. **No PII in shared collections**: `/boards`, `/members`, `/weeks`, and `/users/{uid}/boardRefs` contain zero email addresses, phone numbers, or addresses.
3. **Master Gate membership**: Access to `/boards/{boardId}` and `/boards/{boardId}/weeks/{weekId}` strictly requires an existing membership document at `/boards/{boardId}/members/{request.auth.uid}`.
4. **Owner-only secret sharing config**: Invite share codes live at `/boards/{boardId}/private/sharing` and can only be read or modified by the board owner.
5. **Verified Google accounts only**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
6. **Immutable ownership & timestamps**: `ownerId`, `boardId`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
7. **Strict schema keys & bounded sizes**: Every entity checks `hasAll` + `hasOnly`, `isValidId()` on path variables for single-document ops, string `.size()` limits, list `.size()` limits, and map `.size()` limits.
8. **Role separation**:
   - `owner`: full control over board settings, share code rotation, member roles/removal, and deleting weeks.
   - `partner`: can toggle daily checks, edit habits/dates/reminders, add weeks, and post encouragement notes.
   - `viewer`: can read the board & weeks and post encouragement notes, cannot toggle habit checks or edit habits.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /boards/b1` with `auth = null`.
2. **Non-member week read**: `GET /boards/b1/weeks/week-1` by signed-in user without `/boards/b1/members/{uid}`.
3. **Unverified email write**: `POST /boards/b2` with `email_verified = false`.
4. **Identity spoofing on board create**: `POST /boards/b2` with `ownerId: "victimUid"`.
5. **Privilege escalation on join**: `POST /boards/b1/members/attacker` with `role: "owner"`.
6. **Wrong share code on join**: `POST /boards/b1/members/attacker` with `joinCode: "guess123"`.
7. **Share code exfiltration**: `GET /boards/b1/private/sharing` by a `partner` or `viewer`.
8. **Viewer tampering with habit checks**: `PATCH /boards/b1/weeks/week-1` modifying `checks` by a `viewer`.
9. **Shadow field injection**: `PATCH /boards/b1/weeks/week-1` adding `{ isAdmin: true }`.
10. **Value poisoning / oversized string**: `PATCH /boards/b1/weeks/week-1` setting `partnerNote` to a 500-char string.
11. **Backdated timestamp spoofing**: `POST /boards/b1/weeks/week-9` with `createdAt` set to a client-supplied past timestamp.
12. **ID poisoning**: `GET /boards/${'a'.repeat(200)}` violating `isValidId()`.
