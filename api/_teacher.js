/**
 * The teacher desk is for one account. The password is stored only as a
 * salted scrypt hash. Loading class data restores the account if it is missing.
 */
export const OWNER_TEACHER_USERNAME = "pariateacher";
export const OWNER_TEACHER_ID = "t_paria";

const OWNER_HASH = {
  passSalt: "17e8f5619717edfa0459277b34d5d70e",
  passHash: "815b752790d58f3fe608febaf259fab66a38b308cda5838837f25025d3a1b77d",
};

export function isOwnerTeacher(teacher) {
  return !!teacher && teacher.username === OWNER_TEACHER_USERNAME;
}

export function ownerTeacherRecord(existing = null) {
  return {
    id: existing?.id || OWNER_TEACHER_ID,
    username: OWNER_TEACHER_USERNAME,
    name: existing?.name || "Paria",
    ...OWNER_HASH,
    demo: false,
    createdAt: existing?.createdAt || "2026-12-20T00:00:00.000Z",
  };
}

export function ensureOwnerTeacher(data) {
  data.teachers ||= [];
  data.worlds ||= [];
  const index = data.teachers.findIndex((item) => item.username === OWNER_TEACHER_USERNAME);
  const existing = index >= 0 ? data.teachers[index] : null;
  const owner = ownerTeacherRecord(existing);
  if (index >= 0) data.teachers[index] = { ...existing, ...owner };
  else data.teachers.push(owner);
  for (const world of data.worlds) {
    if (world.teacherId !== owner.id) world.teacherId = owner.id;
  }
  data.sessions = (data.sessions || []).filter((session) => {
    if (session.role !== "teacher") return true;
    return session.accountId === owner.id;
  });
  return owner;
}
