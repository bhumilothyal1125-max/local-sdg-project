const TYPES = ['organic', 'recyclable', 'residual', 'hazardous'];
const TIPS = {
  organic: 'Compost peels and leftovers, and plan meals to cut food waste.',
  recyclable: 'Carry a reusable bag and bottle, and keep recyclables clean and dry.',
  residual: 'Choose products with less packaging and refill where you can.',
  hazardous: 'Keep batteries and bulbs separate from household waste.'
};
const $ = id => document.getElementById(id);

// localStorage helpers
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
};

let records = load('ww_entries', []);
const stars = new Set(load('ww_stars', []));

const total = r => TYPES.reduce((sum, t) => sum + r[t], 0);
const show = kg => $('unit').value === 'g' ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`;

function fillAreas() {
  const current = $('area').value;
  const names = [...new Set(records.map(r => r.area))].sort();
  $('area').replaceChildren(new Option('All areas', 'all'), ...names.map(n => new Option(n, n)));
  $('area').value = current || 'all';
}

function drawSummary(list) {
  const sums = TYPES.map(t => list.reduce((s, r) => s + r[t], 0));
  const all = sums.reduce((a, b) => a + b, 0);
  $('diverted').textContent = all ? Math.round((sums[0] + sums[1]) / all * 100) : 0;
  $('bar').replaceChildren(...TYPES.map((t, i) => {
    const part = document.createElement('div');
    part.style.width = `${all ? sums[i] / all * 100 : 0}%`;
    part.style.background = `var(--${t})`;
    return part;
  }));
  $('legend').replaceChildren(...TYPES.map((t, i) => {
    const li = document.createElement('li');
    li.style.borderColor = `var(--${t})`;
    li.textContent = `${t}: ${show(sums[i])}`;
    return li;
  }));
  const top = TYPES[sums.indexOf(Math.max(...sums))];
  $('tip').textContent = all ? `Largest share is ${top}. ${TIPS[top]}` : 'Add an entry to see a tip.';
}

function drawRows(list) {
  const word = $('search').value.trim().toLowerCase();
  const order = {
    new: (a, b) => b.date.localeCompare(a.date),
    old: (a, b) => a.date.localeCompare(b.date),
    heavy: (a, b) => total(b) - total(a)
  };
  const shown = list
    .filter(r => `${r.area} ${r.date}`.toLowerCase().includes(word))
    .filter(r => !$('starred').checked || stars.has(r.id))
    .sort(order[$('sort').value]);

  $('rows').replaceChildren(...shown.map(r => {
    const tr = document.createElement('tr');
    const btn = document.createElement('button');
    btn.textContent = stars.has(r.id) ? '★' : '☆';
    btn.dataset.id = r.id;
    btn.setAttribute('aria-label', 'Star this record');
    btn.setAttribute('aria-pressed', stars.has(r.id));
    tr.insertCell().append(btn);
    [r.date, r.area, ...TYPES.map(t => show(r[t])), show(total(r))]
      .forEach(value => tr.insertCell().textContent = value);
    return tr;
  }));
  if (!shown.length) {
    const cell = $('rows').insertRow().insertCell();
    cell.colSpan = 8;
    cell.textContent = 'No matching records.';
  }
}

function render() {
  const area = $('area').value;
  const list = records.filter(r => area === 'all' || r.area === area);
  drawSummary(list);
  drawRows(list);
}

['area', 'unit', 'sort', 'starred'].forEach(id => $(id).addEventListener('change', render));
$('search').addEventListener('input', render);

$('rows').addEventListener('click', e => {
  const id = e.target.dataset.id;
  if (!id) return;
  stars.has(id) ? stars.delete(id) : stars.add(id);
  save('ww_stars', [...stars]);
  render();
});

$('form').addEventListener('submit', e => {
  e.preventDefault();
  const entry = Object.fromEntries(new FormData(e.target));
  entry.area = entry.area.trim();
  entry.id = `user-${Date.now()}`;
  TYPES.forEach(t => entry[t] = Number(entry[t]));
  records.push(entry);
  const ok = save('ww_entries', [...load('ww_entries', []), entry]);
  e.target.reset();
  fillAreas();
  render();
  $('status').textContent = ok ? 'Entry saved.' : 'Entry added, but this browser could not save it.';
});

function setTheme(dark) {
  document.body.classList.toggle('dark', dark);
  $('theme').textContent = dark ? 'Light mode' : 'Dark mode';
}
$('theme').addEventListener('click', () => {
  const dark = !document.body.classList.contains('dark');
  setTheme(dark);
  save('ww_dark', dark);
});
setTheme(load('ww_dark', false));

async function start() {
  try {
    const res = await fetch('data.json');
    if (!res.ok) throw new Error(res.status);
    records = [...(await res.json()).records, ...records];
  } catch {
    $('status').textContent = 'Sample data did not load. Open the site with Live Server.';
  }
  fillAreas();
  render();
}
start();
