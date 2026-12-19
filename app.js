// app.js: การทำงานของหน้าจอ (ดู ARCHITECTURE.md)
// อ่านฟอร์มและ localStorage → ส่งให้ core.js → บันทึกและวาดหน้าจอจากผลที่ได้ · ไม่มีกฎหรือสูตรในไฟล์นี้
import {
  addStudent,
  parseStoredStudents,
  addSession,
  sessionsInWeek,
  parseStoredSessions,
  setDone,
  remainingMinutes,
  hasStarted,
  monthSummary,
  formatHours,
} from './core.js';

const STUDENTS_KEY = 'tutor-students';
const SESSIONS_KEY = 'tutor-sessions';
const PAGES = ['home', 'students', 'summary'];
const STUDENT_FIELDS = ['nickname', 'subject', 'rate', 'packageHours'];
const SESSION_FIELDS = ['studentId', 'date', 'start', 'end'];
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

function load(key, parse) {
  const raw = readStorage(key);
  return raw.ok ? parse(raw.value) : raw;
}

// เวลาตอนนี้ตามนาฬิกาของเครื่อง เป็น "2026-12-12T15:00"
function now() {
  const d = new Date();
  const [date, time] = [
    [d.getFullYear(), d.getMonth() + 1, d.getDate()],
    [d.getHours(), d.getMinutes()],
  ].map((parts) => parts.map((n) => String(n).padStart(2, '0')));
  return `${date.join('-')}T${time.join(':')}`;
}

// วันนี้ เป็น "2026-12-12"
function today() {
  return now().slice(0, 10);
}

// --- สถานะของหน้า ---
let students = [];
let sessions = [];
let blocked = ''; // ถ้าอ่านข้อมูลเดิมไม่ได้ ห้ามบันทึกทับ
const justSaved = new Set(); // id ของฟอร์มที่เพิ่งบันทึก: ปิดปุ่มไว้จนกว่าจะเริ่มกรอกรายการถัดไป กันกดซ้ำ

// --- วาดหน้าจอ ---
function showPage() {
  const page = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const id of PAGES) $(id).hidden = id !== page;
  for (const a of document.querySelectorAll('.tabs a')) {
    if (a.hash === `#${page}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function card(title, detail, ...extra) {
  const li = element('li', 'card');
  li.append(element('div', 'name', title), element('p', 'meta', detail), ...extra);
  return li;
}

const dayLabel = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'short' });
const monthLabel = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });

function sessionCard(session) {
  const student = students.find((s) => s.id === session.studentId);
  const day = dayLabel.format(new Date(`${session.start.slice(0, 10)}T00:00`));
  const done = element('label', 'done');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = session.done;
  box.dataset.id = session.id;
  const notYet = !session.done && !hasStarted(session, now());
  box.disabled = Boolean(blocked) || notYet;
  done.append(box, ' สอนแล้ว');
  const hint = notYet ? [element('p', 'meta', 'ติ๊กได้เมื่อถึงเวลาเริ่ม')] : [];
  return card(student ? student.nickname : 'นักเรียนที่ถูกลบ', `${day} · ${session.start.slice(11)}–${session.end.slice(11)}`, done, ...hint);
}

function studentCard(student) {
  const left = remainingMinutes(student, sessions);
  const hours = element('p', 'meta', `เหลือ ${formatHours(left)} ชม. จาก ${student.packageHours} ชม.`);
  const extra = left === 0 ? [hours, element('span', 'badge', 'แพ็กเกจหมด')] : [hours];
  return card(student.nickname, `${student.subject} · ${student.rate.toLocaleString('th-TH')} บาท/ชม.`, ...extra);
}

function renderStudents() {
  $('student-list').replaceChildren(...students.map(studentCard));
  $('students-empty').hidden = students.length > 0;
}

function renderHome() {
  const select = $('session-studentId');
  const chosen = select.value;
  const options = students.map((s) => new Option(s.nickname, s.id));
  select.replaceChildren(new Option('เลือกนักเรียน', ''), ...options);
  select.value = students.some((s) => s.id === chosen) ? chosen : '';

  const week = sessionsInWeek(sessions, today());
  $('session-form').hidden = students.length === 0;
  $('session-list').replaceChildren(...week.map(sessionCard));
  $('home-empty').hidden = week.length > 0;
  $('home-empty').textContent = students.length
    ? 'ยังไม่มี session สัปดาห์นี้'
    : 'ยังไม่มี session สัปดาห์นี้ เพิ่มนักเรียนก่อน แล้วเพิ่ม session';
}

function renderSummary() {
  const summary = monthSummary(sessions, students, today());
  $('summary-month').textContent = monthLabel.format(new Date(`${today()}T00:00`));
  $('summary-hours').textContent = `${formatHours(summary.minutes)} ชม.`;
  $('summary-income').textContent = `${summary.baht.toLocaleString('th-TH')} บาท`;
  $('summary-empty').hidden = summary.minutes > 0;
}

function renderButtons() {
  for (const form of document.querySelectorAll('form')) {
    form.querySelector('button').disabled = Boolean(blocked) || justSaved.has(form.id);
  }
}

function render() {
  $('load-error').hidden = !blocked;
  $('load-error').textContent = blocked;
  renderButtons();
  renderStudents();
  renderHome();
  renderSummary();
}

// ข้อความเตือนใต้แต่ละช่อง · prefix คือคำนำหน้า id ของช่องในฟอร์มนั้น
function renderErrors(fields, errors, prefix = '') {
  for (const name of fields) {
    const message = errors[name] ?? '';
    $(`${prefix}${name}-error`).textContent = message;
    $(`${prefix}${name}-error`).hidden = !message;
    $(`${prefix}${name}`).setAttribute('aria-invalid', String(Boolean(message)));
  }
  const first = fields.find((name) => errors[name]);
  if (first) $(`${prefix}${first}`).focus();
}

function formValues(form, fields) {
  const data = new FormData(form);
  return Object.fromEntries(fields.map((name) => [name, data.get(name)]));
}

// --- เหตุการณ์ ---
function onStudentSubmit(event) {
  event.preventDefault();
  if (blocked) return;
  const result = addStudent(students, formValues(event.target, STUDENT_FIELDS));
  renderErrors(STUDENT_FIELDS, result.ok ? {} : result.errors);
  if (!result.ok) {
    $('save-status').textContent = 'ยังไม่บันทึก แก้ช่องที่มีข้อความเตือนก่อน';
    return;
  }
  students = result.value;
  const saved = writeStorage(STUDENTS_KEY, students);
  $('save-status').textContent = saved.ok ? `เพิ่ม${students.at(-1).nickname}แล้ว` : saved.error;
  event.target.reset();
  justSaved.add(event.target.id);
  render();
}

function onSessionSubmit(event) {
  event.preventDefault();
  if (blocked) return;
  const result = addSession(sessions, students, formValues(event.target, SESSION_FIELDS));
  const errors = result.ok ? {} : result.errors;
  renderErrors(SESSION_FIELDS, errors, 'session-');
  $('session-clash').textContent = errors.clash ?? '';
  $('session-clash').hidden = !errors.clash;
  if (!result.ok) {
    $('session-status').textContent = 'ยังไม่บันทึก';
    return;
  }
  sessions = result.value;
  const saved = writeStorage(SESSIONS_KEY, sessions);
  $('session-status').textContent = saved.ok ? 'เพิ่ม session แล้ว' : saved.error;
  event.target.reset();
  $('session-date').value = today();
  justSaved.add(event.target.id);
  render();
}

function onDoneChange(event) {
  const box = event.target;
  if (blocked || box.type !== 'checkbox') return;
  const result = setDone(sessions, box.dataset.id, box.checked, now());
  if (!result.ok) {
    box.checked = !box.checked;
    $('session-status').textContent = result.error;
    return;
  }
  sessions = result.value;
  const saved = writeStorage(SESSIONS_KEY, sessions);
  $('session-status').textContent = saved.ok ? '' : saved.error;
  render();
}

// --- เริ่มต้น ---
const loadedStudents = load(STUDENTS_KEY, parseStoredStudents);
const loadedSessions = load(SESSIONS_KEY, parseStoredSessions);
if (loadedStudents.ok) students = loadedStudents.value;
if (loadedSessions.ok) sessions = loadedSessions.value;
const failed = [loadedStudents, loadedSessions].filter((r) => !r.ok).map((r) => r.error);
if (failed.length) blocked = `${failed.join(' · ')} จึงยังไม่บันทึกอะไรเพิ่ม เพื่อไม่เขียนทับข้อมูลเดิม`;

$('student-form').addEventListener('submit', onStudentSubmit);
$('session-form').addEventListener('submit', onSessionSubmit);
for (const form of document.querySelectorAll('form')) {
  form.addEventListener('input', () => {
    justSaved.delete(form.id);
    renderButtons();
  });
}
$('session-list').addEventListener('change', onDoneChange);
window.addEventListener('hashchange', showPage);
setInterval(renderHome, 60 * 1000); // เปิดหน้าค้างไว้ ช่องติ๊กจะใช้ได้เองเมื่อถึงเวลาเริ่ม
$('session-date').value = today();
showPage();
render();
