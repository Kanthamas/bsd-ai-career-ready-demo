// app.js: การทำงานของหน้าจอ (ดู ARCHITECTURE.md)
// อ่านฟอร์มและ localStorage → ส่งให้ core.js → บันทึกและวาดหน้าจอจากผลที่ได้ · ไม่มีกฎหรือสูตรในไฟล์นี้
import { addStudent, parseStoredStudents } from './core.js';

const STUDENTS_KEY = 'tutor-students';
const PAGES = ['home', 'students', 'summary'];
const FIELDS = ['nickname', 'subject', 'rate', 'packageHours'];
const $ = (id) => document.getElementById(id);

// --- อ่านและบันทึก localStorage: ถ้าเบราว์เซอร์ไม่ยอม ให้บอกผู้ใช้ แทนที่แอปจะพัง ---
function readStorage(key) {
  try {
    return { ok: true, value: localStorage.getItem(key) };
  } catch {
    return { ok: false, error: 'เปิดที่เก็บข้อมูลของเบราว์เซอร์ไม่ได้' };
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch {
    return { ok: false, error: 'บันทึกไม่ได้ ข้อมูลจะหายเมื่อรีเฟรชหน้า' };
  }
}

function loadStudents() {
  const raw = readStorage(STUDENTS_KEY);
  return raw.ok ? parseStoredStudents(raw.value) : raw;
}

// --- สถานะของหน้า ---
let students = [];
let blocked = ''; // ถ้าอ่านข้อมูลเดิมไม่ได้ ห้ามบันทึกทับ

// --- วาดหน้าจอ ---
function showPage() {
  const page = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const id of PAGES) $(id).hidden = id !== page;
  for (const a of document.querySelectorAll('.tabs a')) {
    if (a.hash === `#${page}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

function card(student) {
  const li = document.createElement('li');
  li.className = 'card';
  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = student.nickname;
  const meta = document.createElement('p');
  meta.className = 'meta';
  meta.textContent = `${student.subject} · ${student.rate} บาท/ชม. · แพ็กเกจ ${student.packageHours} ชม.`;
  li.append(name, meta);
  return li;
}

function renderStudents() {
  $('student-list').replaceChildren(...students.map(card));
  $('students-empty').hidden = students.length > 0;
  $('load-error').hidden = !blocked;
  $('load-error').textContent = blocked;
  $('student-form').querySelector('button').disabled = Boolean(blocked);
}

function renderErrors(errors) {
  for (const name of FIELDS) {
    const message = errors[name] ?? '';
    $(`${name}-error`).textContent = message;
    $(`${name}-error`).hidden = !message;
    $(name).setAttribute('aria-invalid', String(Boolean(message)));
  }
  const first = FIELDS.find((name) => errors[name]);
  if (first) $(first).focus();
}

// --- เหตุการณ์ ---
function onSubmit(event) {
  event.preventDefault();
  if (blocked) return;
  const form = new FormData(event.target);
  const result = addStudent(students, Object.fromEntries(FIELDS.map((name) => [name, form.get(name)])));
  if (!result.ok) {
    renderErrors(result.errors);
    $('save-status').textContent = 'ยังไม่บันทึก แก้ช่องที่มีข้อความเตือนก่อน';
    return;
  }
  renderErrors({});
  students = result.value;
  const saved = writeStorage(STUDENTS_KEY, students);
  $('save-status').textContent = saved.ok ? `เพิ่ม${students.at(-1).nickname}แล้ว` : saved.error;
  event.target.reset();
  renderStudents();
}

const loaded = loadStudents();
if (loaded.ok) students = loaded.value;
else blocked = `${loaded.error} จึงยังไม่บันทึกอะไรเพิ่ม เพื่อไม่เขียนทับข้อมูลเดิม`;

$('student-form').addEventListener('submit', onSubmit);
window.addEventListener('hashchange', showPage);
showPage();
renderStudents();
