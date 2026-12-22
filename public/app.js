const CATEGORIES = ['IT Support', 'Maintenance', 'Library', 'Transport', 'Lost & Found', 'Facilities'];
const STATUSES = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
const $ = (id) => document.getElementById(id);
const auth = $('auth');
const editor = $('editor');

let token = localStorage.getItem('token');
let user = null;
let page = 1;
let editing = null;
let registering = false;

// User text is only added with textContent, so it can never run as HTML.
function el(tag, text, onClick) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (onClick) node.onclick = onClick;
  return node;
}

async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (res.status === 401 && token) logout();
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

// Runs an action and shows its error message, if any.
async function run(action) {
  $('msg').textContent = '';
  try {
    await action();
  } catch (err) {
    $('msg').textContent = err.message;
  }
}

function show() {
  auth.hidden = Boolean(user);
  $('app').hidden = $('who').hidden = !user;
  if (!user) return;
  $('name').textContent = `${user.name} (${user.role})`;
  editor.hidden = false;
  resetEditor();
}

function logout() {
  localStorage.removeItem('token');
  token = user = null;
  page = 1;
  $('list').replaceChildren();
  $('stats').hidden = true;
  show();
}

function resetEditor() {
  editing = null;
  editor.reset();
  $('editorTitle').textContent = 'New request';
  $('cancel').hidden = true;
}

function edit(r) {
  editing = r._id;
  editor.category.value = r.category;
  editor.priority.value = r.priority;
  editor.description.value = r.description;
  $('editorTitle').textContent = 'Edit request';
  $('cancel').hidden = false;
  editor.scrollIntoView();
}

function card(r) {
  const admin = user.role === 'admin';
  const box = el('article', '');
  box.className = 'card';
  box.append(el('h2', `${r.category} · ${r.status}`), el('p', r.description));
  box.append(el('p', `Priority: ${r.priority}${r.assignedTo ? ` · Assigned to: ${r.assignedTo}` : ''}`));

  const actions = el('div', '');
  actions.className = 'row';
  const change = (path, method, body) => run(async () => {
    await api(`/requests/${r._id}${path}`, method, body);
    await load();
  });

  if (admin || r.status === 'Submitted') {
    actions.append(el('button', 'Edit', () => edit(r)));
    actions.append(el('button', 'Delete', () => confirm('Delete this request?') && change('', 'DELETE')));
  }
  const next = STATUSES[STATUSES.indexOf(r.status) + 1];
  if (admin && r.status === 'Submitted') {
    const who = el('input', '');
    who.placeholder = 'Assign to';
    actions.append(who, el('button', 'Assign', () => change('/assign', 'PATCH', { assignedTo: who.value })));
  } else if (admin && next) {
    actions.append(el('button', `Mark ${next}`, () => change('/status', 'PATCH', { status: next })));
  }
  box.append(actions);
  return box;
}

async function load() {
  const query = new URLSearchParams({ page, limit: 10 });
  if ($('fStatus').value) query.set('status', $('fStatus').value);
  if ($('fCategory').value) query.set('category', $('fCategory').value);
  const { data, total, limit } = await api(`/requests?${query}`);
  const pages = Math.max(Math.ceil(total / limit), 1);
  if (page > pages) {
    page = pages;
    return load();
  }
  $('list').replaceChildren(...(data.length ? data.map(card) : [el('p', 'No requests found.')]));
  $('pageInfo').textContent = `Page ${page} of ${pages} (${total})`;
  $('prev').disabled = page === 1;
  $('next').disabled = page === pages;

  if (user.role === 'admin') {
    const stats = (await api('/requests/stats/unresolved-by-category')).data;
    $('stats').replaceChildren(el('h2', 'Unresolved by category'), ...stats.map((s) => el('p', `${s.category}: ${s.count}`)));
    $('stats').hidden = false;
  }
}

auth.onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    const body = Object.fromEntries(new FormData(auth));
    if (registering) await api('/auth/register', 'POST', body);
    const result = await api('/auth/login', 'POST', body);
    ({ token, user } = result);
    localStorage.setItem('token', token);
    auth.reset();
    if (registering) $('toggle').click(); // back to Login for next time
    show();
    await load();
  });
};

$('toggle').onclick = () => {
  registering = !registering;
  auth.elements.name.hidden = !registering;
  auth.elements.name.required = registering;
  $('authTitle').textContent = registering ? 'Register' : 'Login';
  $('toggle').textContent = registering ? 'Have an account? Login' : 'New student? Register';
};

editor.onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    const body = Object.fromEntries(new FormData(editor));
    await api(editing ? `/requests/${editing}` : '/requests', editing ? 'PUT' : 'POST', body);
    resetEditor();
    await load();
  });
};

$('cancel').onclick = resetEditor;
$('logout').onclick = logout;
$('prev').onclick = () => { page -= 1; run(load); };
$('next').onclick = () => { page += 1; run(load); };
for (const id of ['fStatus', 'fCategory']) $(id).onchange = () => { page = 1; run(load); };

for (const c of CATEGORIES) {
  editor.category.add(new Option(c));
  $('fCategory').add(new Option(c));
}
for (const s of STATUSES) $('fStatus').add(new Option(s));

run(async () => {
  if (token) {
    user = (await api('/auth/me')).user;
    show();
    await load();
  }
});
