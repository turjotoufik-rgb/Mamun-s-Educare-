# Security Specification — Mamun's EduCare Firestore Rules

## 1. Data Invariants
1. **Default-Deny Catch-All**: No collection is accessible unless explicitly permitted.
2. **PII Isolation (`users`)**: Student profiles contain email, phone, and GPAs; `get` is strictly restricted to the owning student (`request.auth.uid == uid`) or verified Admins; `list` is restricted to verified Admins.
3. **No Self-Assigned Roles (`admins`)**: Only verified Super Admins (`turjotoufik@gmail.com` or existing `super_admin` in `/admins`) may create, update, or delete `/admins/{uid}` documents.
4. **No Self-Verified Enrolments or Payments**: Students may only create `enrolments` and `payments` for themselves (`userId == request.auth.uid`) with `status == 'pending'`. Only verified Admins may transition payment/enrolment status to `'verified'` / `'active'`.
5. **Relational Integrity**: Every `enrolment` and `payment` must reference an existing `course` document via `exists()`.
6. **Gated Study Material Links (`material_secrets`)**: Only Admins or students with an `'active'` enrolment document at `/enrolments/{uid}_{courseId}` may read (`get`) a paid resource's secret download URL.
7. **Temporal & Field Immutability**: `createdAt` and `userId` are immutable on update; `createdAt`/`updatedAt` timestamps must match `request.time`.
8. **AI Study Lab Sessions (`/users/{uid}/ai_sessions/{sessionId}`)**: Strictly owner-isolated (`request.auth.uid == uid` or verified Admin), bounded content lengths, immutable `id`/`userId`/`createdAt`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users/student1` -> `PERMISSION_DENIED`
2. Authenticated student A reading student B's `/users/studentB` -> `PERMISSION_DENIED`
3. Authenticated student listing `/users` -> `PERMISSION_DENIED`
4. Authenticated student creating `/admins/studentA` with `{ role: "super_admin" }` -> `PERMISSION_DENIED`
5. Unverified email user creating `/users/studentA` -> `PERMISSION_DENIED`
6. Student creating `/enrolments/studentA_course1` with `{ status: "active" }` -> `PERMISSION_DENIED`
7. Student updating own `/payments/pay1` from `status: "pending"` to `status: "verified"` -> `PERMISSION_DENIED`
8. Student creating `/enrolments/studentB_course1` with `userId: "studentB"` -> `PERMISSION_DENIED`
9. Student creating `/users/studentA` with shadow field `{ isAdmin: true }` -> `PERMISSION_DENIED`
10. Unenrolled student reading `/material_secrets/mat1` -> `PERMISSION_DENIED`
11. Student creating or deleting `/courses/c1` -> `PERMISSION_DENIED`
12. Student updating `/notifications/n1` owned by another student -> `PERMISSION_DENIED`
13. Student A creating or reading `/users/studentB/ai_sessions/s1` -> `PERMISSION_DENIED`
14. Adding a non-Gmail domain email to `/admins/{email}` -> `PERMISSION_DENIED`
15. Deleting protected owner `/admins/turjotoufik@gmail.com` -> `PERMISSION_DENIED`
