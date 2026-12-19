// test ของชั่วโมงคงเหลือ (เสร็จเมื่อ… ข้อ 3) · รัน: node --test
// ข้อมูลทั้งหมดสมมติ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setDone, remainingMinutes } from '../core.js';

const neA = { id: 's1', nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: 300, packageHours: 10 };
const session = (id, studentId, start, end, done) => ({ id, studentId, start, end, done });
const sessions = [
  session('t1', 's1', '2026-12-12T16:00', '2026-12-12T17:30', false), // 1.5 ชม.
  session('t2', 's1', '2026-12-09T16:00', '2026-12-09T18:00', true), // 2 ชม. สอนแล้ว
  session('t3', 's2', '2026-12-10T16:00', '2026-12-10T19:00', true), // นักเรียนคนอื่น
];

test('ชั่วโมงคงเหลือ = แพ็กเกจ − session ที่สอนแล้วของนักเรียนคนนี้ (เป็นนาที)', () => {
  assert.equal(remainingMinutes(neA, sessions), 10 * 60 - 120);
});

test('เกณฑ์ข้อ 3: ติ๊กว่าสอน session 1.5 ชม. แล้ว ชั่วโมงคงเหลือลดลง 1.5 ชม.', () => {
  const before = remainingMinutes(neA, sessions);
  const r = setDone(sessions, 't1', true);
  assert.equal(r.ok, true);
  assert.equal(before - remainingMinutes(neA, r.value), 90);
  assert.equal(remainingMinutes(neA, r.value), 390); // 6.5 ชม.
});

test('ติ๊กออก ชั่วโมงกลับมาเท่าเดิม', () => {
  const r = setDone(sessions, 't2', false);
  assert.equal(remainingMinutes(neA, r.value), 600);
});

test('ไม่แก้รายการเดิม คืนรายการใหม่', () => {
  setDone(sessions, 't1', true);
  assert.equal(sessions[0].done, false);
});

test('ติ๊ก session ที่ไม่มีอยู่ ได้ข้อผิดพลาด', () => {
  assert.equal(setDone(sessions, 't9', true).ok, false);
});

test('สอนเกินแพ็กเกจ ชั่วโมงคงเหลือเป็น 0 ไม่ติดลบ', () => {
  const small = { ...neA, packageHours: 1.5 };
  assert.equal(remainingMinutes(small, sessions), 0);
});

test('แพ็กเกจครึ่งชั่วโมง คิดเป็นนาทีได้ตรง', () => {
  assert.equal(remainingMinutes({ ...neA, packageHours: 7.5 }, []), 450);
});
