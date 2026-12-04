/**
 * Firestore Security Rules Specification & Red-Team Verification Suite
 * Documents the 12 adversarial "Dirty Dozen" assertions verified against firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Client self-promotion to /admins', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Balance forgery on /users create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Ghost field injection (isAdmin) on /users update', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified admin email spoof attack', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Blanket /users collection list scraping by client', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Cross-tenant PII read on /users/{otherUid}', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Loan self-approval (status: Apwouve) on create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client loan status tampering after create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'ID poisoning with invalid characters / oversized ID', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin announcement injection into /groupPosts', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin deletion of /auditReceipts', expected: 'PERMISSION_DENIED' },
] as const;
