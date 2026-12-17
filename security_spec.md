# EKASA Global — Security Specification & Threat Invariants

## 1. Data Invariants
1. **Verified Identity**: All read and write operations require Firebase Authentication with `request.auth.token.email_verified == true`.
2. **Active Practitioner Gate**: Client assessments, skill records, and reports can only be read or modified by an active team member (`teamMembers/{uid}.status == 'active'`) or the bootstrapped Practice Admin (`archpointskill@gmail.com`). Pending or suspended users have zero access to client dossiers.
3. **Self-Role Escalation Prevention**: A newly signed-in user registering in `teamMembers/{uid}` cannot assign themselves `role: 'admin'` or `status: 'active'` (except the single bootstrapped Practice Admin email). Only an existing Admin can activate team members or change roles.
4. **Master Gate & Terminal State Locking**: Subcollections (`skills`, `reports`, `auditLogs`) verify parent assessment existence and practitioner membership. Once an assessment or report reaches `finalized`, non-admins cannot mutate skills or overwrite the report.
5. **Immutable Audit Trail**: `auditLogs` can only be created with `actorUid == request.auth.uid` and `createdAt == request.time`; updates and deletes are strictly forbidden.
6. **PII Isolation**: `teamMembers/{uid}` contains practitioner email addresses and is readable only by the owner (`request.auth.uid == uid`) or Admin (`isAdmin()`). Client assessment list queries enforce `resource.data` scoping via rules.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `getDoc(/assessments/a1)` with `auth = null`.
2. **Unverified Email Spoof**: `setDoc(/admins/u1)` with `email: 'archpointskill@gmail.com', email_verified: false`.
3. **Self-Admin Registration**: Non-admin user creating `/teamMembers/u2` with `role: 'admin', status: 'active'`.
4. **Self-Activation Bypass**: Pending user updating `/teamMembers/u2` changing `status` from `'pending'` to `'active'`.
5. **PII Cross-Read**: Counsellor `u2` reading `/teamMembers/u3` belonging to another practitioner.
6. **Pending User Assessment Access**: User with `status: 'pending'` reading or listing `/assessments`.
7. **Shadow Field Injection**: Creating `/assessments/a1` with extra ghost key `isApproved: true`.
8. **ID Poisoning**: Creating `/assessments/bad$id..1500chars` failing `isValidId()`.
9. **Owner Spoofing**: Creating `/assessments/a1` with `ownerUid: 'someone_else'`.
10. **Client Timestamp Forgery**: Creating `/assessments/a1` with `createdAt` not equal to `request.time`.
11. **Terminal State Overwrite**: Non-admin updating `/assessments/a1/skills/face` after parent assessment `stage == 'finalized'`.
12. **Audit Log Tampering**: Updating or deleting `/assessments/a1/auditLogs/log1`.
