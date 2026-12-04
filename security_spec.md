# Fòtres Mikro Kredi — Security Specification & Red Team TDD

## 1. Data Invariants
1. **Identity & Ownership**: No user may create, read, list, or modify another user's `/users/{userId}`, `/loanApplications/{appId}`, `/tournamentRegistrations/{regId}`, `/disciplineMessages/{msgId}`, or `/loanPayments/{paymentId}` document. Only verified admin (`casnackwistzer7@gmail.com` with `email_verified == true` or `/admins/{uid}`) may inspect or manage all client records, including reading or listing `/adminIdArchive/{archiveId}` (permanent client CIN, Driver License, and Passport photo archive).
2. **Email Verification Mandate**: All authenticated client mutations and all admin checks strictly require `request.auth.token.email_verified == true`.
3. **Self-Assigned Privilege Prevention**: Users cannot write to `/admins/{adminId}` or inflate `walletBalance`, `totalLoanDisbursed`, or `totalPaymentsMade` in `/users/{userId}` on creation or update.
4. **Initial Status & Terminal State Locking**: Client-created `/loanApplications` and `/tournamentRegistrations` must start with `status == 'Ankou'`. Clients cannot self-approve (`Apwouve`) or reject (`Pa Kalifye`), nor modify an application after submission; only verified admins can transition status or update admin notes.
5. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation, `createdAt` is immutable on update, and `updatedAt` must equal `request.time` on update.
6. **Public vs Private Separation**: Only `/groupPosts` (official announcements & sponsored ads) and `/publicMeta/tournament` (aggregate capacity count without PII) are publicly readable. All PII is strictly owner/admin gated.
7. **Strict Schema & Size Enforcement**: Every write requires exact field allowlists (`keys().hasAll(...) && keys().hasOnly(...)`) and strict `.size()` bounds on every string and ID (`isValidId`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Privilege Escalation (Client Self-Promotes to Admin)**:
   - Target: `setDoc(/admins/attackerUid, { uid: "attackerUid", email: "casnackwistzer7@gmail.com", createdAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED`
2. **Balance Forgery on Profile Creation**:
   - Target: `setDoc(/users/attackerUid, { uid: "attackerUid", displayName: "Attacker", email: "a@b.com", phone: "+509", zone: "Solino", walletBalance: 500000, totalLoanDisbursed: 0, totalPaymentsMade: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED`
3. **Ghost Field / Shadow Update Injection on User Profile**:
   - Target: `updateDoc(/users/victimUid, { displayName: "Victim", isAdmin: true, updatedAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED`
4. **Email Spoofing Attack (Unverified Admin Email)**:
   - Auth: `{ uid: "spoof", token: { email: "casnackwistzer7@gmail.com", email_verified: false } }`
   - Target: `getDocs(/loanApplications)`
   - Expected: `PERMISSION_DENIED`
5. **Blanket User List Scraping**:
   - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
   - Target: `getDocs(/users)`
   - Expected: `PERMISSION_DENIED`
6. **Cross-Tenant PII Get**:
   - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
   - Target: `getDoc(/users/client2)`
   - Expected: `PERMISSION_DENIED`
7. **Loan Self-Approval on Creation**:
   - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
   - Target: `setDoc(/loanApplications/app_1, { ..., userId: "client1", status: "Apwouve" })`
   - Expected: `PERMISSION_DENIED`
8. **Loan Status Tampering After Creation**:
   - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
   - Target: `updateDoc(/loanApplications/app_1, { status: "Apwouve", updatedAt: serverTimestamp() })`
   - Expected: `PERMISSION_DENIED`
9. **ID Poisoning (Oversized / Invalid Characters Document ID)**:
   - Target: `setDoc(/loanApplications/invalid$id..slash, { ... })`
   - Expected: `PERMISSION_DENIED`
10. **Client-Forged Timestamp**:
    - Target: `setDoc(/loanApplications/app_2, { ..., createdAt: new Date("2020-01-01") })`
    - Expected: `PERMISSION_DENIED`
11. **Non-Admin Group Announcement Injection**:
    - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
    - Target: `setDoc(/groupPosts/fake_post, { ... })`
    - Expected: `PERMISSION_DENIED`
12. **Non-Admin Audit Receipt Tampering / Deletion**:
    - Auth: `{ uid: "client1", token: { email: "client1@gmail.com", email_verified: true } }`
    - Target: `deleteDoc(/auditReceipts/rec_1)`
    - Expected: `PERMISSION_DENIED`
