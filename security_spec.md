# RazaID V1.0 — Firestore Security Specification

## 1. Data Invariants
1. A `UserPrivateProfile` at `/users/{userId}/private/profile` can only be read or written by `request.auth.uid == userId` with a verified email token.
2. A `UserPresence` document at `/presence/{userId}` contains zero PII (no email, phone, or address) and can only be created or updated by `request.auth.uid == userId` with `connectedAt` immutable and `lastSeenAt == request.time`.
3. A `CanineCredential` at `/canineCredentials/{credentialId}` requires `ownerUid == request.auth.uid` on create, enforces immutable `ownerUid` and `createdAt`, and restricts `list`/`get` strictly to `existing().ownerUid == request.auth.uid` (or verified admin).
4. A `ValidationLog` at `/validationLogs/{logId}` must reference an existing `CanineCredential` via `exists()` and `get()` confirming `ownerUid == request.auth.uid`, with `createdAt == request.time`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/canineCredentials/RAZ-670-001` -> `PERMISSION_DENIED`
2. Unverified email user writing `/presence/{uid}` -> `PERMISSION_DENIED`
3. Spoofed `ownerUid` on `/canineCredentials` create -> `PERMISSION_DENIED`
4. Shadow field (`isAdmin: true`) injected in `/presence/{uid}` -> `PERMISSION_DENIED`
5. Cross-user `get` on `/users/{otherUid}/private/profile` -> `PERMISSION_DENIED`
6. Mutating immutable `ownerUid` on `/canineCredentials` update -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`
8. Orphaned `ValidationLog` referencing non-existent `credentialId` -> `PERMISSION_DENIED`
9. Oversized >128-char document ID poisoning -> `PERMISSION_DENIED`
10. Invalid `biometricScore` (> 100 or negative) -> `PERMISSION_DENIED`
11. Invalid `activeSection` enum in `/presence/{uid}` -> `PERMISSION_DENIED`
12. Blanket `list` scraping of another user's `/canineCredentials` -> `PERMISSION_DENIED`
