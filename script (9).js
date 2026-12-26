// ---------- Data (JavaScript arrays/objects, saved in the browser) ----------
const DEFAULTS = {
  departments: ['Computer Science', 'Electronics & Communication', 'Mechanical Engineering',
    'Civil Engineering', 'Business Administration', 'Arts & Humanities']
    .map((name, i) => ({ id: i + 1, name, head: 'Not assigned', activities: '' })),
  faculty: [
    { id: 11, name: 'Dr. Priya Raman', department: 'Computer Science', designation: 'Professor', email: 'priya@college.edu' },
    { id: 12, name: 'Prof. Arun Kumar', department: 'Business Administration', designation: 'Assistant Professor', email: 'arun@college.edu' }
  ],
  courses: [
    { id: 21, name: 'Web Development', code: 'CS101', department: 'Computer Science', faculty: 'Dr. Priya Raman', credits: 4 },
    { id: 22, name: 'Business Analytics', code: 'BA201', department: 'Business Administration', faculty: 'Prof. Arun Kumar', credits: 3 }
  ],
  students: [
    { id: 31, name: 'Ananya S', roll: 'CS001', department: 'Computer Science', year: '2', status: 'Active', cgpa: 8.6 },
    { id: 32, name: 'Rahul M', roll: 'CS002', department: 'Computer Science', year: '2', status: 'Enrolled', cgpa: 7.9 },
    { id: 33, name: 'Divya K', roll: 'BA001', department: 'Business Administration', year: '1', status: 'Active', cgpa: 8.1 }
  ],
  timetable: [{ id: 41, day: 'Monday', time: '09:00', course: 'Web Development', room: 'A101' }],
  attendance: {}   // key: "course|date" -> { studentId: true/false }
};

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked */ }
}
const db = load('cp_data', structuredClone(DEFAULTS));
const persist = () => save('cp_data', db);

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const names = key => db[key].map(x => x.name);

// ---------- Module definitions: [field, label, type or options] ----------
const MODULES = {
  students: [['name', 'Name'], ['roll', 'Roll no'], ['department', 'Department', () => names('departments')],
    ['year', 'Year', () => ['1', '2', '3', '4']],
    ['status', 'Status', () => ['Active', 'Enrolled', 'Graduated', 'On Leave', 'Dropped']], ['cgpa', 'CGPA', 'number']],
  faculty: [['name', 'Name'], ['department', 'Department', () => names('departments')], ['designation', 'Designation'], ['email', 'Email', 'email']],
  courses: [['name', 'Course name'], ['code', 'Code'], ['department', 'Department', () => names('departments')],
    ['faculty', 'Faculty', () => names('faculty')], ['credits', 'Credits', 'number']],
  departments: [['name', 'Department'], ['head', 'Head'], ['activities', 'Activities']],
  timetable: [['day', 'Day', () => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']],
    ['time', 'Time', 'time'], ['course', 'Course', () => names('courses')], ['room', 'Room']]
};
const PAGES = { dashboard: '📊 Dashboard', students: '🧑‍🎓 Students', faculty: '👩‍🏫 Faculty', courses: '📚 Courses',
  departments: '🏛️ Departments', attendance: '✅ Attendance', timetable: '🗓️ Timetable', reports: '📄 Reports' };

// ---------- Shared helpers ----------
function table(heads, rows) {
  if (!rows.length) return '<p>No records yet. Add one using the form above.</p>';
  return `<div class="table-wrap"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const options = (list, selected) => list.map(o => `<option ${String(o) === String(selected) ? 'selected' : ''}>${esc(o)}</option>`).join('');

// ---------- Add / edit / delete / search ----------
function crudPage(key) {
  const fields = MODULES[key];
  let editId = null;
  $('content').innerHTML = `
    <form class="card form" id="crud">
      ${fields.map(([f, label, type]) => `<label>${label}${typeof type === 'function'
        ? `<select name="${f}" required>${options(type())}</select>`
        : `<input name="${f}" type="${type || 'text'}" ${type === 'number' ? 'min="0" max="10" step="0.01"' : ''} ${f === 'activities' ? '' : 'required'}>`}</label>`).join('')}
      <button class="btn" id="saveBtn">Add</button>
    </form>
    <div class="card"><div class="toolbar"><input id="search" placeholder="Search..."></div><div id="list"></div></div>`;
  const form = $('crud');

  const draw = () => {
    const q = $('search').value.toLowerCase();
    const items = db[key].filter(item => fields.some(([f]) => String(item[f]).toLowerCase().includes(q)));
    $('list').innerHTML = table([...fields.map(f => f[1]), 'Actions'], items.map(item => [
      ...fields.map(([f]) => esc(item[f])),
      `<button class="btn small" data-edit="${item.id}">Edit</button><button class="btn small danger" data-del="${item.id}">Delete</button>`
    ]));
  };

  form.onsubmit = e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (key === 'timetable' && db.timetable.some(t => t.id !== editId && t.day === data.day && t.time === data.time && t.room === data.room))
      return alert('That room already has a class at this day and time.');
    if (editId) {
      const item = db[key].find(x => x.id === editId);
      // Keep linked records correct when something is renamed
      const link = { departments: 'department', faculty: 'faculty', courses: 'course' }[key];
      if (link && item.name !== data.name) {
        ['students', 'faculty', 'courses', 'timetable'].forEach(k => db[k].forEach(r => { if (r[link] === item.name) r[link] = data.name; }));
        if (key === 'courses') Object.keys(db.attendance).forEach(k => {
          const [course, date] = k.split('|');
          if (course === item.name) { db.attendance[`${data.name}|${date}`] = db.attendance[k]; delete db.attendance[k]; }
        });
      }
      Object.assign(item, data);
    } else db[key].push({ id: Date.now(), ...data });
    persist();
    crudPage(key);
  };

  $('list').onclick = e => {
    const { edit, del } = e.target.dataset;
    if (edit) {
      const item = db[key].find(x => x.id === +edit);
      editId = item.id;
      fields.forEach(([f]) => form.elements[f].value = item[f]);
      $('saveBtn').textContent = 'Save changes';
      form.scrollIntoView({ behavior: 'smooth' });
    }
    if (del) {
      if (e.target.textContent === 'Delete') { e.target.textContent = 'Confirm?'; return; }
      db[key] = db[key].filter(x => x.id !== +del);
      persist();
      crudPage(key);
    }
  };
  $('search').oninput = draw;
  draw();
}

// ---------- Dashboard ----------
function bars(title, key) {
  const counts = names('departments').map(d => [d, db[key].filter(x => x.department === d).length]);
  const max = Math.max(1, ...counts.map(c => c[1]));
  return `<div class="card"><h3>${title}</h3>${counts.map(([d, n]) =>
    `<div class="bar"><span>${esc(d)}</span><div><i style="width:${n / max * 100}%"></i></div><span>${n}</span></div>`).join('')}</div>`;
}
function dashboard() {
  $('content').innerHTML = `<div class="stats">${['students', 'faculty', 'courses', 'departments'].map(k =>
    `<div class="card"><b>${db[k].length}</b>Total ${k}</div>`).join('')}</div>
    ${bars('Students by department', 'students')}${bars('Courses by department', 'courses')}`;
}

// ---------- Attendance ----------
function attendance() {
  if (!db.courses.length) return $('content').innerHTML = '<p>Add a course first.</p>';
  const today = new Date().toLocaleDateString('en-CA');
  $('content').innerHTML = `<div class="card"><div class="toolbar">
    <select id="course">${options(names('courses'))}</select><input id="date" type="date" value="${today}">
    <button class="btn" id="saveAtt">Save attendance</button></div><div id="list"></div><p id="msg" role="status"></p></div>`;
  let enrolled = [];
  const draw = () => {
    const course = db.courses.find(c => c.name === $('course').value);
    enrolled = db.students.filter(s => s.department === course.department && ['Active', 'Enrolled'].includes(s.status));
    const record = db.attendance[`${course.name}|${$('date').value}`] || {};
    $('list').innerHTML = table(['Roll no', 'Name', 'Present', 'Overall %'], enrolled.map(s => {
      const marks = Object.entries(db.attendance).filter(([k, v]) => k.startsWith(course.name + '|') && s.id in v).map(([, v]) => v[s.id]);
      const pct = marks.length ? Math.round(marks.filter(Boolean).length / marks.length * 100) + '%' : '-';
      return [esc(s.roll), esc(s.name), `<input type="checkbox" data-id="${s.id}" ${record[s.id] ? 'checked' : ''} style="width:auto">`, pct];
    }));
    $('msg').textContent = '';
  };
  $('course').onchange = $('date').onchange = draw;
  $('saveAtt').onclick = () => {
    if (!$('date').value || !enrolled.length) return;
    const record = {};
    document.querySelectorAll('[data-id]').forEach(box => record[box.dataset.id] = box.checked);
    db.attendance[`${$('course').value}|${$('date').value}`] = record;
    persist(); draw();
    $('msg').textContent = 'Attendance saved.';
  };
  draw();
}

// ---------- Reports ----------
function reports() {
  $('content').innerHTML = `<div class="card"><div class="toolbar">
    <select id="type">${options(['students', 'faculty', 'courses'])}</select>
    <button class="btn" id="csv">Export CSV</button><button class="btn" id="print">Print / Save PDF</button>
    </div><div id="list"></div></div>`;
  const rows = () => db[$('type').value].map(item => MODULES[$('type').value].map(([f]) => item[f]));
  const heads = () => MODULES[$('type').value].map(f => f[1]);
  const draw = () => $('list').innerHTML = table(heads(), rows().map(r => r.map(esc)));
  $('type').onchange = draw;
  $('print').onclick = () => window.print();
  $('csv').onclick = () => {
    const csv = [heads(), ...rows()].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${$('type').value}-report.csv`;
    a.click();
  };
  draw();
}

// ---------- Navigation ----------
function show(page) {
  $('title').textContent = PAGES[page].split(' ')[1];
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  $('sidebar').classList.remove('open');
  if (MODULES[page]) crudPage(page);
  else ({ dashboard, attendance, reports })[page]();
}
$('nav').innerHTML = Object.entries(PAGES).map(([k, v]) => `<button data-page="${k}">${v}</button>`).join('');
$('nav').onclick = e => e.target.dataset.page && show(e.target.dataset.page);
$('menuBtn').onclick = () => $('sidebar').classList.toggle('open');
$('themeBtn').onclick = () => save('cp_dark', document.body.classList.toggle('dark'));
document.body.classList.toggle('dark', load('cp_dark', false));

// ---------- Login / Register (demo only, not real security) ----------
let registering = false;
let users = load('cp_users', []);
function enter(user) {
  $('auth').hidden = true;
  $('app').hidden = false;
  $('user').textContent = 'Hi, ' + user.name;
  save('cp_session', user);
  show('dashboard');
}
$('authSwitch').onclick = () => {
  registering = !registering;
  $('nameInput').hidden = !registering;
  $('nameInput').required = registering;
  $('authBtn').textContent = registering ? 'Create account' : 'Log in';
  $('authSwitch').textContent = registering ? 'Have an account? Log in' : 'New here? Create an account';
  $('authError').textContent = '';
};
$('authForm').onsubmit = e => {
  e.preventDefault();
  const email = $('emailInput').value.trim().toLowerCase();
  const password = $('passInput').value;
  let user = users.find(u => u.email === email);
  if (registering) {
    if (user) return $('authError').textContent = 'This email is already registered. Log in instead.';
    user = { name: $('nameInput').value.trim(), email, password };
    users.push(user);
    save('cp_users', users);
  } else if (!user || user.password !== password) {
    return $('authError').textContent = 'Wrong email or password. New users must create an account first.';
  }
  e.target.reset();
  enter({ name: user.name, email });
};
$('logoutBtn').onclick = () => { save('cp_session', null); $('app').hidden = true; $('auth').hidden = false; };
const session = load('cp_session', null);
if (session) enter(session);
