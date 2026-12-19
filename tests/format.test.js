// test ของการแสดงชั่วโมง · รัน: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatHours } from '../core.js';

test('แสดงชั่วโมงทศนิยม 1 ตำแหน่ง ไม่ปัดครึ่งชั่วโมงทิ้ง', () => {
  assert.equal(formatHours(390), '6.5'); // เหลือ 6.5 ชม. ไม่ใช่ 7
  assert.equal(formatHours(150), '2.5'); // สอน 2.5 ชม. ไม่ใช่ 3
  assert.equal(formatHours(450), '7.5'); // เหลือ 7.5 ชม. ไม่ใช่ 8
});

test('ชั่วโมงเต็มและศูนย์ แสดงทศนิยม 1 ตำแหน่งเหมือนกัน', () => {
  assert.equal(formatHours(600), '10.0');
  assert.equal(formatHours(0), '0.0');
});
