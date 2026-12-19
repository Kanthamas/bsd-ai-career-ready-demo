// core.js: การคำนวณและการตรวจข้อมูล (ดู ARCHITECTURE.md)
// ไม่แตะหน้าจอและ localStorage จึงทดสอบได้ด้วย node --test · ไม่แก้ข้อมูลที่รับมา แต่คืนข้อมูลชุดใหม่
// ทุกฟังก์ชันตอบเป็น { ok: true, value } หรือ { ok: false, errors } เพื่อให้หน้าจอบอกผู้ใช้ได้ แทนที่แอปจะพัง

const NICKNAME_MAX = 30;

const MESSAGES = {
  nickname: `ใส่ชื่อเล่น ไม่เกิน ${NICKNAME_MAX} ตัวอักษร`,
  subject: 'ใส่วิชา',
  rate: 'ใส่ราคาต่อชั่วโมงเป็นจำนวนเต็มบาท มากกว่า 0',
  packageHours: 'ใส่ชั่วโมงในแพ็กเกจ มากกว่า 0 ทีละครึ่งชั่วโมง (เช่น 10 หรือ 7.5)',
};

// ตัวเลขที่ผู้ใช้พิมพ์: ยอมแค่ตัวเลขฐานสิบธรรมดา ไม่ยอม 1e3 หรือคำ
const DECIMAL = /^\d+(\.\d+)?$/;
const WHOLE = /^\d+$/;

function text(value) {
  return String(value ?? '').trim();
}

function parseRate(raw) {
  const s = text(raw);
  const n = Number(s);
  return WHOLE.test(s) && n > 0 ? n : null;
}

// ชั่วโมงในแพ็กเกจ: มากกว่า 0 และเป็นทวีคูณของครึ่งชั่วโมง
function parsePackageHours(raw) {
  const s = text(raw);
  const n = Number(s);
  return DECIMAL.test(s) && n > 0 && Number.isInteger(n * 2) ? n : null;
}

function parseNickname(raw) {
  const s = text(raw);
  return s && s.length <= NICKNAME_MAX ? s : null;
}

function parseSubject(raw) {
  return text(raw) || null;
}

const FIELD_PARSERS = {
  nickname: parseNickname,
  subject: parseSubject,
  rate: parseRate,
  packageHours: parsePackageHours,
};

// แปลงค่าจากฟอร์มเป็นข้อมูลนักเรียน (ยังไม่มี id)
export function parseStudentFields(input) {
  const fields = {};
  const errors = {};
  for (const [name, parse] of Object.entries(FIELD_PARSERS)) {
    const value = parse(input[name]);
    if (value === null) errors[name] = MESSAGES[name];
    else fields[name] = value;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: fields };
}

// id ถัดไป: ตัวอักษรนำหน้า + เลขต่อจากเลขที่มากที่สุด (s1, s2, … หรือ t1, t2, …)
function nextId(items, prefix) {
  const pattern = new RegExp(`^${prefix}(\\d+)$`);
  const numbers = items.map((item) => pattern.exec(item.id)).filter(Boolean).map((m) => Number(m[1]));
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}

export function nextStudentId(students) {
  return nextId(students, 's');
}

// เพิ่มนักเรียน: คืนรายการใหม่ ไม่แก้รายการเดิม (เกณฑ์ข้อ 1)
export function addStudent(students, input) {
  const parsed = parseStudentFields(input);
  if (!parsed.ok) return parsed;
  return { ok: true, value: [...students, { id: nextStudentId(students), ...parsed.value }] };
}

function isStoredStudent(s) {
  return (
    s !== null &&
    typeof s === 'object' &&
    typeof s.id === 'string' &&
    parseNickname(s.nickname) === s.nickname &&
    parseSubject(s.subject) === s.subject &&
    parseRate(String(s.rate)) === s.rate &&
    parsePackageHours(String(s.packageHours)) === s.packageHours
  );
}

function parseJson(raw) {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

// อ่านข้อมูลที่เก็บไว้ (ทางเข้าของข้อมูลจากนอกแอป): ตรวจครั้งเดียวตรงนี้
function parseStoredList(raw, isValid, error) {
  if (raw === null) return { ok: true, value: [] };
  const json = parseJson(raw);
  const valid = json.ok && Array.isArray(json.value) && json.value.every(isValid);
  return valid ? { ok: true, value: json.value } : { ok: false, error };
}

export function parseStoredStudents(raw) {
  return parseStoredList(raw, isStoredStudent, 'ข้อมูลนักเรียนที่เก็บไว้อ่านไม่ได้');
}

// ---------- session ----------
// เก็บแค่ start และ end เป็นข้อความ "2026-12-12T16:00" (rules.md S2: ห้ามเก็บระยะเวลา)
// เวลาเทียบกันเป็นนาที (จำนวนเต็ม) จึงไม่มีทศนิยมคลาดเคลื่อน

const SESSION_MESSAGES = {
  studentId: 'เลือกนักเรียน',
  date: 'ใส่วันที่',
  start: 'ใส่เวลาเริ่ม',
  end: 'ใส่เวลาจบ',
  endAfterStart: 'ใส่เวลาจบให้หลังเวลาเริ่ม',
};

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_PER_DAY = 24 * 60;

// วันที่ → จำนวนวันนับจาก 1970-01-01 หรือ null ถ้าไม่มีวันนั้นจริง (เช่น 30 ก.พ.)
function dayNumber(date) {
  const m = DATE.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const utc = new Date(Date.UTC(y, mo - 1, d));
  const real = utc.getUTCFullYear() === y && utc.getUTCMonth() === mo - 1 && utc.getUTCDate() === d;
  return real ? utc.getTime() / 86400000 : null;
}

// เวลา "16:30" → 990 นาทีหลังเที่ยงคืน หรือ null
function minuteOfDay(time) {
  const m = TIME.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// "2026-12-12T16:00" → นาทีนับจาก 1970-01-01 หรือ null
function minutesOf(dateTime) {
  const [date, time, extra] = String(dateTime).split('T');
  const day = dayNumber(date);
  const minute = minuteOfDay(time ?? '');
  return day === null || minute === null || extra !== undefined ? null : day * MINUTES_PER_DAY + minute;
}

function checkSessionFields(students, input) {
  const errors = {};
  if (!students.some((s) => s.id === input.studentId)) errors.studentId = SESSION_MESSAGES.studentId;
  if (dayNumber(text(input.date)) === null) errors.date = SESSION_MESSAGES.date;
  const start = minuteOfDay(text(input.start));
  const end = minuteOfDay(text(input.end));
  if (start === null) errors.start = SESSION_MESSAGES.start;
  if (end === null) errors.end = SESSION_MESSAGES.end;
  else if (start !== null && end <= start) errors.end = SESSION_MESSAGES.endAfterStart;
  return errors;
}

// ชนกันเมื่อช่วงเวลาซ้อนกันจริง · ต่อกันพอดี (จบ 17:30 เริ่ม 17:30) ไม่นับว่าชน
function overlaps(a, b) {
  return minutesOf(a.start) < minutesOf(b.end) && minutesOf(b.start) < minutesOf(a.end);
}

function clashMessage(session, students) {
  const student = students.find((s) => s.id === session.studentId);
  const name = student ? student.nickname : 'นักเรียนที่ถูกลบ';
  return `เวลานี้ชนกับ session ของ${name} ${session.start.slice(11)}–${session.end.slice(11)}`;
}

// เพิ่ม session: ไม่บันทึกถ้ากรอกผิดหรือเวลาชน (เกณฑ์ข้อ 2) · คืนรายการใหม่ ไม่แก้รายการเดิม
export function addSession(sessions, students, input) {
  const errors = checkSessionFields(students, input);
  if (Object.keys(errors).length) return { ok: false, errors };
  const date = text(input.date);
  const session = {
    id: nextId(sessions, 't'),
    studentId: input.studentId,
    start: `${date}T${text(input.start)}`,
    end: `${date}T${text(input.end)}`,
    done: false,
  };
  const clash = sessions.find((other) => overlaps(session, other));
  if (clash) return { ok: false, errors: { clash: clashMessage(clash, students) } };
  return { ok: true, value: [...sessions, session] };
}

// session ในสัปดาห์ของวันนี้ (จันทร์ถึงอาทิตย์) เรียงตามเวลาเริ่ม · วันนี้ส่งเข้ามา เพื่อให้ทดสอบได้
export function sessionsInWeek(sessions, today) {
  const day = dayNumber(today);
  const monday = day - ((day + 3) % 7); // 1970-01-01 เป็นวันพฤหัส
  const from = monday * MINUTES_PER_DAY;
  const to = from + 7 * MINUTES_PER_DAY;
  return sessions
    .filter((s) => minutesOf(s.start) >= from && minutesOf(s.start) < to)
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
}

// ระยะเวลาเป็นนาที คำนวณจาก start และ end ทุกครั้ง (ไม่เก็บไว้ ตาม rules.md S2)
function durationMinutes(session) {
  return minutesOf(session.end) - minutesOf(session.start);
}

// session เริ่มแล้วหรือยัง · now คือเวลาตอนนี้แบบ "2026-12-19T15:00" ส่งเข้ามา เพื่อให้ทดสอบได้
export function hasStarted(session, now) {
  return minutesOf(session.start) <= minutesOf(now);
}

// ติ๊กหรือติ๊กออกว่าสอนแล้ว · ติ๊กได้เมื่อถึงเวลาเริ่ม ติ๊กออกได้เสมอ (ARCHITECTURE.md)
// คืนรายการใหม่ ไม่แก้รายการเดิม
export function setDone(sessions, id, done, now) {
  const session = sessions.find((s) => s.id === id);
  if (!session) return { ok: false, error: 'ไม่พบ session นี้' };
  if (done && !hasStarted(session, now)) return { ok: false, error: 'ติ๊กได้เมื่อถึงเวลาเริ่ม' };
  return { ok: true, value: sessions.map((s) => (s.id === id ? { ...s, done } : s)) };
}

// ชั่วโมงคงเหลือเป็นนาที = แพ็กเกจ − ระยะเวลาของ session ที่สอนแล้วของนักเรียนคนนี้ · ไม่ต่ำกว่า 0 (เกณฑ์ข้อ 3)
export function remainingMinutes(student, sessions) {
  const taught = sessions
    .filter((s) => s.studentId === student.id && s.done)
    .reduce((sum, s) => sum + durationMinutes(s), 0);
  return Math.max(0, student.packageHours * 60 - taught);
}

// สรุปเดือนนี้: ชั่วโมงที่สอนแล้ว (นาที) และรายได้ (บาท) จาก session ที่สอนแล้วและเริ่มในเดือนนี้ (เกณฑ์ข้อ 4, ARCHITECTURE.md)
// รายได้รวมเป็น "บาท × นาที" ก่อน แล้วปัดเป็นบาทเต็มครั้งเดียวตอนท้าย (ARCHITECTURE.md)
export function monthSummary(sessions, students, today) {
  const [year, month] = today.split('-').map(Number);
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const from = dayNumber(`${today.slice(0, 8)}01`) * MINUTES_PER_DAY;
  const until = dayNumber(nextMonth) * MINUTES_PER_DAY;
  const counted = sessions.filter((s) => s.done && minutesOf(s.start) >= from && minutesOf(s.start) < until);
  let minutes = 0;
  let bahtMinutes = 0;
  for (const s of counted) {
    const student = students.find((st) => st.id === s.studentId);
    if (!student) continue;
    minutes += durationMinutes(s);
    bahtMinutes += durationMinutes(s) * student.rate;
  }
  return { minutes, baht: Math.round(bahtMinutes / 60) };
}

// ชั่วโมงสำหรับแสดงผล: นาที → ชั่วโมง ทศนิยม 1 ตำแหน่ง (390 → "6.5") · ห้ามปัดเป็นชั่วโมงเต็ม
export function formatHours(minutes) {
  return (minutes / 60).toFixed(1);
}

function isStoredSession(s) {
  if (s === null || typeof s !== 'object') return false;
  const start = minutesOf(s.start);
  const end = minutesOf(s.end);
  return (
    typeof s.id === 'string' &&
    typeof s.studentId === 'string' &&
    typeof s.done === 'boolean' &&
    start !== null &&
    end !== null &&
    end > start
  );
}

export function parseStoredSessions(raw) {
  return parseStoredList(raw, isStoredSession, 'ข้อมูล session ที่เก็บไว้อ่านไม่ได้');
}
