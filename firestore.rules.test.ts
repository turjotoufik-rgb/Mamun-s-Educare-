// Security rule verification suite documenting the Dirty Dozen adversarial checks
// against firestore.rules for Mamun's EduCare.

export const dirtyDozenCases = [
  { id: 1, description: 'Unauthenticated read on /users/{uid} must be denied', path: 'users/student1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, description: 'Student A reading Student B profile must be denied', path: 'users/studentB', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 3, description: 'Student listing /users collection must be denied', path: 'users', op: 'list', expected: 'PERMISSION_DENIED' },
  { id: 4, description: 'Student self-assigning admin role in /admins/{uid} must be denied', path: 'admins/studentA', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 5, description: 'Unverified email user creating /users/{uid} must be denied', path: 'users/studentA', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, description: 'Student creating active enrolment directly must be denied', path: 'enrolments/studentA_course1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, description: 'Student self-verifying payment status to verified must be denied', path: 'payments/pay1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 8, description: 'Student creating enrolment for another userId must be denied', path: 'enrolments/studentB_course1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, description: 'Student injecting shadow field isAdmin on /users/{uid} must be denied', path: 'users/studentA', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, description: 'Unenrolled student reading /material_secrets/{id} must be denied', path: 'material_secrets/mat1', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 11, description: 'Student creating or deleting /courses/{id} must be denied', path: 'courses/c1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, description: 'Student updating notification owned by another user must be denied', path: 'notifications/n1', op: 'update', expected: 'PERMISSION_DENIED' },
  { id: 13, description: 'Student A reading or creating /users/studentB/ai_sessions/s1 must be denied', path: 'users/studentB/ai_sessions/s1', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 14, description: 'Super Admin adding a non-Gmail address to /admins/{email} must be denied', path: 'admins/user@yahoo.com', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 15, description: 'Deleting protected owner /admins/turjotoufik@gmail.com must be denied', path: 'admins/turjotoufik@gmail.com', op: 'delete', expected: 'PERMISSION_DENIED' },
];
