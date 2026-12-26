# AiDigita Support — Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Identity & Ownership**: A `Conversation` or `ChatMessage` under `/users/{userId}/conversations/{conversationId}` must belong to `{userId}` (`ownerId == request.auth.uid`), unless the caller is a verified AiDigita administrator (`isAdmin()`).
2. **No Self-Assigned Admin Roles**: Standard users cannot write to `/admins/{adminId}` or assign themselves `role: 'super_admin'`. Only an existing `super_admin` (including the bootstrapped founder `amjadmuhd961@gmail.com` with `email_verified == true`) can create or update admin records.
3. **PII Isolation**: User email addresses are isolated in `/users/{userId}/private/info` and are strictly readable and writable only by the owning user or an administrator.
4. **Master Gate**: Accessing `/users/{userId}/conversations/{conversationId}/messages/{messageId}` checks the parent conversation's `ownerId` via `get(...)` so access revocation on the parent synchronously revokes child access.
5. **Strict Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on updates.
6. **Terminal Status Locking**: Once a `knowledge_gaps/{gapId}` document reaches `'approved'` or `'rejected'`, non-super-admins cannot revert it; conversations in `'escalated'` or `'resolved'` cannot be altered by non-owners.
7. **Zero Shadow Fields & Path Hardening**: Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`), and explicit `.size()` upper bounds on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Privilege Escalation**: Non-admin authenticated user attempts `CREATE /admins/{uid}` with `{ role: "super_admin" }` -> `PERMISSION_DENIED`.
2. **Email Verification Spoof**: Unverified Google account (`email_verified: false`) pretending to match admin email attempts `READ /knowledge_base/kb1` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Authenticated user creates a conversation with extra ghost field `{ isVerified: true }` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Conversation Hijack**: User A attempts `CREATE /users/{userB}/conversations/c1` with `ownerId: userA` -> `PERMISSION_DENIED`.
5. **OwnerId Spoofing on Create**: User A attempts `CREATE /users/{userA}/conversations/c1` with `ownerId: userB` -> `PERMISSION_DENIED`.
6. **PII Blanket Read**: User A attempts `GET /users/{userB}/private/info` -> `PERMISSION_DENIED`.
7. **Orphan Message Injection**: User A attempts `CREATE /users/{userA}/conversations/nonexistent/messages/m1` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Attacker attempts `CREATE /users/{uid}/conversations/${'a'.repeat(500)}` -> `PERMISSION_DENIED`.
9. **Unbounded Array / Payload Exhaustion**: Admin/Editor attempts `CREATE /knowledge_base/kb1` with `keywords` of 50 items or `keywords[0]` = 1000 chars -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: User A attempts `UPDATE /users/{userA}/conversations/c1` changing `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
11. **Client Timestamp Spoofing**: User A creates a conversation with `createdAt` set to a past client date instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
12. **Unauthorized Knowledge Base Mutation**: Authenticated student (non-admin) attempts `UPDATE /knowledge_base/kb1` or `DELETE /faqs/f1` -> `PERMISSION_DENIED`.
