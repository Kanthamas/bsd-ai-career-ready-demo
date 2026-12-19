// test ของรายได้เดือนนี้ (เสร็จเมื่อ… ข้อ 4) · รัน: node --test
// ข้อมูลทั้งหมดสมมติ · วันนี้: เสาร์ 12 ธ.ค. 2026
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthSummary } from '../core.js';

const students = [
  { id: 's1', nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: 300, packageHours: 10 },
  { id: 's2', nickname: 'น้องบี', subject: 'อังกฤษ ป.6', rate: 250, packageHours: 8 },
];
const session = (id, studentId, start, end, done) => ({ id, studentId, start, end, done });
const today = '2026-12-12';

test('เกณฑ์ข้อ 4: รายได้เดือนนี้นับเฉพาะ session ที่สอนแล้ว', () => {
  const sessions = [
    session('t1', 's1', '2026-12-12T16:00', '2026-12-12T17:30', true), // 1.5 ชม.
    session('t2', 's1', '2026-12-09T16:00', '2026-12-09T18:00', true), // 2 ชม.
    session('t3', 's1', '2026-12-05T16:00', '2026-12-05T17:30', false), // ยังไม่สอน
  ];
  assert.deepEqual(monthSummary(sessions, students, today), { minutes: 210, baht: 1050 });
});

test('นักเรียนแต่ละคนใช้ราคาของตัวเอง', () => {
  const sessions = [
    session('t1', 's1', '2026-12-02T16:00', '2026-12-02T17:00', true), // 300
    session('t2', 's2', '2026-12-03T16:00', '2026-12-03T18:00', true), // 500
  ];
  assert.deepEqual(monthSummary(sessions, students, today), { minutes: 180, baht: 800 });
});

test('ปัดเป็นบาทเต็มครั้งเดียวตอนท้าย (416.67 → 417 ไม่ใช่ 208 + 208)', () => {
  const sessions = [
    session('t1', 's2', '2026-12-02T16:00', '2026-12-02T16:50', true),
    session('t2', 's2', '2026-12-03T16:00', '2026-12-03T16:50', true),
  ];
  assert.equal(monthSummary(sessions, students, today).baht, 417);
});

test('ยังไม่มี session ที่สอนแล้ว ได้ 0', () => {
  assert.deepEqual(monthSummary([], students, today), { minutes: 0, baht: 0 });
});

test('กรณีขอบข้ามเดือน: session ที่สอนแล้ววันที่ 30 พ.ย. ไม่นับในรายได้ ธ.ค.', () => {
  const sessions = [
    session('t0', 's1', '2026-11-30T16:00', '2026-11-30T17:30', true), // เดือนก่อน
    session('t1', 's1', '2026-12-01T00:00', '2026-12-01T01:30', true), // วันแรกของเดือน
    session('t2', 's1', '2026-12-09T16:00', '2026-12-09T18:00', true),
  ];
  assert.deepEqual(monthSummary(sessions, students, today), { minutes: 210, baht: 1050 });
});

test('กรณีขอบข้ามเดือน: วันสุดท้ายของเดือน นับในเดือนนั้น', () => {
  const sessions = [session('t1', 's1', '2026-12-31T22:00', '2026-12-31T23:30', true)];
  assert.deepEqual(monthSummary(sessions, students, '2026-12-31'), { minutes: 90, baht: 450 });
  assert.deepEqual(monthSummary(sessions, students, '2027-01-01'), { minutes: 0, baht: 0 });
});

test('นับทั้งเดือนตามสูตร: session ที่สอนแล้วหลังวันนี้แต่ยังในเดือนนี้ ก็นับ', () => {
  const sessions = [
    session('t1', 's1', '2026-12-19T15:00', '2026-12-19T17:30', true), // วันนี้ 2.5 ชม. × 300
    session('t2', 's2', '2026-12-20T09:00', '2026-12-20T10:00', true), // พรุ่งนี้ 1 ชม. × 250
  ];
  assert.deepEqual(monthSummary(sessions, students, '2026-12-19'), { minutes: 210, baht: 1000 });
});

test('กรณีขอบ: เที่ยงคืนวันที่ 1 ของเดือนหน้า ไม่นับในเดือนนี้', () => {
  const sessions = [
    session('t1', 's1', '2026-11-30T22:00', '2026-11-30T23:00', true), // วันสุดท้ายของ พ.ย.
    session('t2', 's1', '2026-12-01T00:00', '2026-12-01T01:00', true), // เที่ยงคืนพอดี เดือนหน้า
  ];
  assert.deepEqual(monthSummary(sessions, students, '2026-11-20'), { minutes: 60, baht: 300 });
});
