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

// id ถัดไป: s1, s2, … ต่อจากเลขที่มากที่สุด
export function nextStudentId(students) {
  const numbers = students.map((s) => /^s(\d+)$/.exec(s.id)).filter(Boolean).map((m) => Number(m[1]));
  return `s${Math.max(0, ...numbers) + 1}`;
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
export function parseStoredStudents(raw) {
  if (raw === null) return { ok: true, value: [] };
  const json = parseJson(raw);
  const valid = json.ok && Array.isArray(json.value) && json.value.every(isStoredStudent);
  return valid ? { ok: true, value: json.value } : { ok: false, error: 'ข้อมูลนักเรียนที่เก็บไว้อ่านไม่ได้' };
}
