// test ของชั่วโมงคงเหลือ (เสร็จเมื่อ… ข้อ 3) · รัน: node --test
// ข้อมูลทั้งหมดสมมติ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setDone, hasStarted, remainingMinutes } from '../core.js';

const neA = { id: 's1', nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: 300, packageHours: 10 };
const session = (id, studentId, start, end, done) => ({ id, studentId, start, end, done });
const AFTER = '2026-12-12T18:00'; // หลังทุก session ในรายการ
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
  const r = setDone(sessions, 't1', true, AFTER);
  assert.equal(r.ok, true);
  assert.equal(before - remainingMinutes(neA, r.value), 90);
  assert.equal(remainingMinutes(neA, r.value), 390); // 6.5 ชม.
});

test('ติ๊กออก ชั่วโมงกลับมาเท่าเดิม', () => {
  const r = setDone(sessions, 't2', false, AFTER);
  assert.equal(remainingMinutes(neA, r.value), 600);
});

test('ไม่แก้รายการเดิม คืนรายการใหม่', () => {
  setDone(sessions, 't1', true, AFTER);
  assert.equal(sessions[0].done, false);
});

test('ติ๊ก session ที่ไม่มีอยู่ ได้ข้อผิดพลาด', () => {
  assert.equal(setDone(sessions, 't9', true, AFTER).ok, false);
});

test('สอนเกินแพ็กเกจ ชั่วโมงคงเหลือเป็น 0 ไม่ติดลบ', () => {
  const small = { ...neA, packageHours: 1.5 };
  assert.equal(remainingMinutes(small, sessions), 0);
});

test('แพ็กเกจครึ่งชั่วโมง คิดเป็นนาทีได้ตรง', () => {
  assert.equal(remainingMinutes({ ...neA, packageHours: 7.5 }, []), 450);
});

// ---------- ติ๊กได้เมื่อถึงเวลาเริ่ม (ARCHITECTURE.md) ----------
const neA1500 = session('t1', 's1', '2026-12-19T15:00', '2026-12-19T17:30', false);
const tomorrow = session('t2', 's1', '2026-12-20T09:00', '2026-12-20T10:00', false);

test('ติ๊ก session ของพรุ่งนี้ไม่ได้ และบอกเหตุผล', () => {
  const r = setDone([tomorrow], 't2', true, '2026-12-19T21:00');
  assert.deepEqual(r, { ok: false, error: 'ติ๊กได้เมื่อถึงเวลาเริ่ม' });
});

test('วันเดียวกันแต่ยังไม่ถึงเวลาเริ่ม ติ๊กไม่ได้', () => {
  assert.equal(setDone([neA1500], 't1', true, '2026-12-19T14:59').ok, false);
});

test('ถึงเวลาเริ่มพอดี ติ๊กได้', () => {
  const r = setDone([neA1500], 't1', true, '2026-12-19T15:00');
  assert.equal(r.ok, true);
  assert.equal(r.value[0].done, true);
});

test('session ในอนาคตที่ติ๊กไว้แล้ว (ข้อมูลเก่า) ติ๊กออกได้', () => {
  const r = setDone([{ ...tomorrow, done: true }], 't2', false, '2026-12-19T21:00');
  assert.equal(r.ok, true);
  assert.equal(r.value[0].done, false);
});

test('hasStarted: บอกหน้าจอว่าช่องติ๊กใช้ได้หรือยัง', () => {
  assert.equal(hasStarted(neA1500, '2026-12-19T14:59'), false);
  assert.equal(hasStarted(neA1500, '2026-12-19T15:00'), true);
  assert.equal(hasStarted(tomorrow, '2026-12-19T23:59'), false);
});
