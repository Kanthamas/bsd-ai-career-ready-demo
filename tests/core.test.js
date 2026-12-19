// test อัตโนมัติของ core.js (Stretch) · รัน: node --test
// ข้อมูลทั้งหมดสมมติ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addStudent, nextStudentId, parseStoredStudents } from '../core.js';

const form = (over = {}) => ({ nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: '300', packageHours: '10', ...over });
const neA = { id: 's1', nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: 300, packageHours: 10 };

test('เกณฑ์ข้อ 1: เพิ่มนักเรียนที่กรอกครบ ได้รายการใหม่ที่มีนักเรียนคนนั้น', () => {
  const r = addStudent([], form());
  assert.deepEqual(r, { ok: true, value: [neA] });
});

test('ตัดช่องว่างหน้าหลังชื่อเล่นและวิชา', () => {
  const r = addStudent([], form({ nickname: '  น้องเอ ', subject: ' คณิต ม.2  ' }));
  assert.equal(r.ok, true);
  assert.equal(r.value[0].nickname, 'น้องเอ');
  assert.equal(r.value[0].subject, 'คณิต ม.2');
});

test('ไม่แก้รายการเดิม คืนรายการใหม่', () => {
  const before = [neA];
  const r = addStudent(before, form({ nickname: 'น้องบี' }));
  assert.equal(before.length, 1);
  assert.equal(r.value.length, 2);
  assert.equal(r.value[1].id, 's2');
});

test('เว้นว่างทุกช่อง ได้ข้อผิดพลาดครบทุกช่อง และไม่เพิ่มใคร', () => {
  const r = addStudent([], { nickname: ' ', subject: '', rate: '', packageHours: '' });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['nickname', 'packageHours', 'rate', 'subject']);
});

test('ราคาต่อชั่วโมงต้องเป็นจำนวนเต็มบาทที่มากกว่า 0', () => {
  for (const rate of ['0', '-300', '300.5', 'สามร้อย', '1e3']) {
    const r = addStudent([], form({ rate }));
    assert.equal(r.ok, false, rate);
    assert.ok(r.errors.rate, rate);
  }
});

test('ชั่วโมงในแพ็กเกจต้องมากกว่า 0 และเพิ่มทีละครึ่งชั่วโมง', () => {
  assert.equal(addStudent([], form({ packageHours: '7.5' })).value[0].packageHours, 7.5);
  for (const packageHours of ['0', '-1', '7.25', 'สิบ', '1e1']) {
    const r = addStudent([], form({ packageHours }));
    assert.equal(r.ok, false, packageHours);
    assert.ok(r.errors.packageHours, packageHours);
  }
});

test('ชื่อเล่นยาวเกิน 30 ตัวอักษร ไม่บันทึก', () => {
  assert.ok(addStudent([], form({ nickname: 'ก'.repeat(31) })).errors.nickname);
  assert.equal(addStudent([], form({ nickname: 'ก'.repeat(30) })).ok, true);
});

test('nextStudentId: เริ่มที่ s1 และต่อจากเลขที่มากที่สุด', () => {
  assert.equal(nextStudentId([]), 's1');
  assert.equal(nextStudentId([{ id: 's1' }, { id: 's7' }, { id: 's3' }]), 's8');
  assert.equal(nextStudentId([{ id: 'x9' }]), 's1');
});

test('เกณฑ์ข้อ 1 (หลังรีเฟรช): อ่านข้อมูลที่บันทึกไว้กลับมาได้เหมือนเดิม', () => {
  assert.deepEqual(parseStoredStudents(JSON.stringify([neA])), { ok: true, value: [neA] });
});

test('ยังไม่เคยบันทึก ได้รายการว่าง', () => {
  assert.deepEqual(parseStoredStudents(null), { ok: true, value: [] });
});

test('ข้อมูลที่บันทึกไว้เสียหรือรูปร่างผิด ได้ข้อผิดพลาด ไม่พัง', () => {
  for (const raw of ['{ไม่ใช่ json', '{"a":1}', JSON.stringify([{ ...neA, rate: 'x' }]), JSON.stringify([{ ...neA, id: 7 }]), JSON.stringify([neA, { ...neA, id: 's2', rate: 0 }])]) {
    const r = parseStoredStudents(raw);
    assert.equal(r.ok, false, raw);
    assert.equal(typeof r.error, 'string');
  }
});
