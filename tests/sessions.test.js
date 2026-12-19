// test ของ session (เสร็จเมื่อ… ข้อ 2) · รัน: node --test
// ข้อมูลทั้งหมดสมมติ · วันตัวอย่าง: เสาร์ 12 ธ.ค. 2026
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSession, sessionsInWeek, parseStoredSessions } from '../core.js';

const students = [
  { id: 's1', nickname: 'น้องเอ', subject: 'คณิต ม.2', rate: 300, packageHours: 10 },
  { id: 's2', nickname: 'น้องบี', subject: 'อังกฤษ ป.6', rate: 250, packageHours: 8 },
];
const neA1600 = { id: 't1', studentId: 's1', start: '2026-12-12T16:00', end: '2026-12-12T17:30', done: false };
const form = (over = {}) => ({ studentId: 's1', date: '2026-12-12', start: '16:00', end: '17:30', ...over });

test('เพิ่ม session ที่กรอกครบ ได้ session ใหม่ที่ยังไม่ได้สอน', () => {
  assert.deepEqual(addSession([], students, form()), { ok: true, value: [neA1600] });
});

test('เก็บแค่เวลาเริ่มและเวลาจบ ไม่มีช่องระยะเวลา (rules.md S2)', () => {
  const [session] = addSession([], students, form()).value;
  assert.deepEqual(Object.keys(session).sort(), ['done', 'end', 'id', 'start', 'studentId']);
});

test('เวลาจบไม่หลังเวลาเริ่ม ไม่บันทึก และบอกที่ช่องเวลาจบ', () => {
  for (const end of ['16:00', '15:00']) {
    const r = addSession([], students, form({ end }));
    assert.equal(r.ok, false, end);
    assert.equal(r.errors.end, 'ใส่เวลาจบให้หลังเวลาเริ่ม', end);
  }
});

test('ไม่เลือกนักเรียน หรือเลือกนักเรียนที่ไม่มีอยู่ ไม่บันทึก', () => {
  for (const studentId of ['', 's9']) {
    assert.ok(addSession([], students, form({ studentId })).errors.studentId, studentId);
  }
});

test('วันที่และเวลาที่อ่านไม่ได้ ไม่บันทึก', () => {
  assert.ok(addSession([], students, form({ date: '' })).errors.date);
  assert.ok(addSession([], students, form({ date: '2026-02-30' })).errors.date);
  assert.ok(addSession([], students, form({ start: '25:00' })).errors.start);
  assert.ok(addSession([], students, form({ end: '' })).errors.end);
});

test('เกณฑ์ข้อ 2: เวลาชนกัน ไม่บันทึก และบอกว่าชนกับ session ไหน', () => {
  const before = [neA1600];
  const r = addSession(before, students, form({ studentId: 's2', start: '17:00', end: '18:00' }));
  assert.equal(r.ok, false);
  assert.equal(r.errors.clash, 'เวลานี้ชนกับ session ของน้องเอ 16:00–17:30');
  assert.deepEqual(before, [neA1600]);
});

test('session ใหม่ที่ครอบ session เดิมทั้งหมด ก็ชนกัน', () => {
  assert.ok(addSession([neA1600], students, form({ start: '15:00', end: '18:00' })).errors.clash);
});

test('ต่อกันพอดี ไม่ชนกัน ทั้งต่อท้ายและต่อหน้า session เดิม', () => {
  const after = addSession([neA1600], students, form({ start: '17:30', end: '18:30' }));
  assert.equal(after.ok, true);
  assert.equal(after.value[1].id, 't2');
  assert.equal(addSession([neA1600], students, form({ start: '15:00', end: '16:00' })).ok, true);
});

test('เวลาเดียวกันแต่คนละวัน ไม่ชนกัน', () => {
  assert.equal(addSession([neA1600], students, form({ date: '2026-12-13' })).ok, true);
});

test('session สัปดาห์นี้: จันทร์ถึงอาทิตย์ของวันนี้ เรียงตามเวลาเริ่ม', () => {
  const at = (id, start) => ({ id, studentId: 's1', start, end: start.replace(/T\d\d/, 'T23'), done: false });
  const all = [
    at('t1', '2026-12-13T09:00'), // อาทิตย์ ในสัปดาห์
    at('t2', '2026-12-06T09:00'), // อาทิตย์ สัปดาห์ก่อน
    at('t3', '2026-12-07T00:00'), // จันทร์ ในสัปดาห์ เที่ยงคืนพอดี
    at('t4', '2026-12-14T00:00'), // จันทร์ สัปดาห์หน้า เที่ยงคืนพอดี
    at('t5', '2026-12-12T16:00'), // เสาร์ วันนี้
  ];
  assert.deepEqual(sessionsInWeek(all, '2026-12-12').map((s) => s.id), ['t3', 't5', 't1']);
  assert.deepEqual(sessionsInWeek(all, '2026-12-07').map((s) => s.id), ['t3', 't5', 't1']);
});

test('อ่าน session ที่บันทึกไว้กลับมาได้เหมือนเดิม', () => {
  assert.deepEqual(parseStoredSessions(JSON.stringify([neA1600])), { ok: true, value: [neA1600] });
  assert.deepEqual(parseStoredSessions(null), { ok: true, value: [] });
});

test('session ที่บันทึกไว้เสียหรือรูปร่างผิด ได้ข้อผิดพลาด ไม่พัง', () => {
  const bad = [
    '{ไม่ใช่ json',
    JSON.stringify([{ ...neA1600, done: 'yes' }]),
    JSON.stringify([{ ...neA1600, end: '2026-12-12T15:00' }]),
    JSON.stringify([{ ...neA1600, end: '2026-12-12T17:30T1' }]),
    JSON.stringify([neA1600, { ...neA1600, id: 't2', start: 'เมื่อวาน' }]),
  ];
  for (const raw of bad) assert.equal(parseStoredSessions(raw).ok, false, raw);
});
