/* ─── Google Sheets Automator ───────────────────────────────────────────────── */

const FIELDS_KEY = 'gsa_fields';
const SUBS_KEY   = 'gsa_submissions';
const META_KEY   = 'gsa_meta';

/* ── State ── */
let fields      = [];
let submissions = [];
let meta        = { title: 'Contact Form', desc: '', sheetName: 'Sheet1', successMsg: 'Thank you! Your response was recorded.' };
let selectedFieldId = null;
let dragSrcIndex    = null;

/* ── Helpers ── */
const $   = id => document.getElementById(id);
const uid = () => '_' + Math.random().toString(36).slice(2, 10);
const esc = s  => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const now = () => new Date().toLocaleString();

const TYPE_LABELS = {
  text:'Short Text', textarea:'Long Text', email:'Email',
  number:'Number', date:'Date', select:'Dropdown',
  radio:'Radio', checkbox:'Checkbox', phone:'Phone', url:'URL',
};
const TYPE_ICONS = {
  text:'T', textarea:'¶', email:'@', number:'#', date:'📅',
  select:'▾', radio:'◉', checkbox:'☑', phone:'📞', url:'🔗',
};

/* ── Persistence ── */
function load() {
  try { fields      = JSON.parse(localStorage.getItem(FIELDS_KEY)) || []; } catch { fields = []; }
  try { submissions = JSON.parse(localStorage.getItem(SUBS_KEY))   || []; } catch { submissions = []; }
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (m) Object.assign(meta, m); } catch { /* */ }
}
function save() {
  localStorage.setItem(FIELDS_KEY, JSON.stringify(fields));
  localStorage.setItem(SUBS_KEY,   JSON.stringify(submissions));
  localStorage.setItem(META_KEY,   JSON.stringify(meta));
}

/* ── Toast ── */
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

/* ── Tab Navigation ── */
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    $(`tab-${btn.dataset.tab}`).classList.add('active');
    if (btn.dataset.tab === 'preview') renderPreviewForm();
    if (btn.dataset.tab === 'sheet')   renderSheet();
    if (btn.dataset.tab === 'script')  renderScript();
  });
});

/* ── Meta Inputs ── */
function syncMeta() {
  meta.title      = $('formTitle').value   || 'Contact Form';
  meta.desc       = $('formDesc').value    || '';
  meta.sheetName  = $('sheetName').value   || 'Sheet1';
  meta.successMsg = $('successMsg').value  || 'Thank you! Your response was recorded.';
  save();
}
['formTitle','formDesc','sheetName','successMsg'].forEach(id => {
  $(id).addEventListener('input', syncMeta);
});

/* ── Add Field from palette ── */
document.querySelectorAll('.palette-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.type;
    const field = {
      id:       uid(),
      type,
      label:    TYPE_LABELS[type],
      placeholder: type === 'select' || type === 'radio' || type === 'checkbox' ? '' : `Enter ${TYPE_LABELS[type].toLowerCase()}...`,
      required: false,
      options:  ['select','radio','checkbox'].includes(type) ? ['Option 1','Option 2','Option 3'] : [],
    };
    fields.push(field);
    save();
    renderFieldList();
    selectField(field.id);
    toast(`${TYPE_LABELS[type]} field added!`);
  });
});

/* ── Render Field List ── */
function renderFieldList() {
  const list = $('fieldList');
  $('fieldCount').textContent = `${fields.length} field${fields.length !== 1 ? 's' : ''}`;

  if (fields.length === 0) {
    list.innerHTML = `<div class="drop-hint" id="dropHint">
      <div class="drop-hint-icon">➕</div>
      <p>Click a field type on the left to add it here</p>
    </div>`;
    return;
  }

  list.innerHTML = fields.map((f, i) => `
    <div class="field-card ${selectedFieldId === f.id ? 'selected' : ''}"
         id="fc-${f.id}"
         draggable="true"
         onclick="selectField('${f.id}')"
         ondragstart="onDragStart(event,${i})"
         ondragover="onDragOver(event,${i})"
         ondrop="onDrop(event,${i})"
         ondragend="onDragEnd()">
      <span class="field-drag" title="Drag to reorder">⠿</span>
      <div class="field-card-icon">${TYPE_ICONS[f.type]}</div>
      <div class="field-card-info">
        <div class="field-card-label">
          ${esc(f.label)}
          ${f.required ? '<span class="field-card-req">*required</span>' : ''}
        </div>
        <div class="field-card-type">${TYPE_LABELS[f.type]}</div>
      </div>
      <div class="field-card-actions">
        <button class="field-action-btn" onclick="event.stopPropagation();moveField('${f.id}',-1)" title="Move up">↑</button>
        <button class="field-action-btn" onclick="event.stopPropagation();moveField('${f.id}',1)" title="Move down">↓</button>
        <button class="field-action-btn del" onclick="event.stopPropagation();deleteField('${f.id}')" title="Delete">✕</button>
      </div>
    </div>
  `).join('');
}

/* ── Drag & Drop ── */
function onDragStart(e, i) { dragSrcIndex = i; e.dataTransfer.effectAllowed = 'move'; }
function onDragOver(e, i)  { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
function onDrop(e, i) {
  e.preventDefault();
  if (dragSrcIndex === null || dragSrcIndex === i) return;
  const moved = fields.splice(dragSrcIndex, 1)[0];
  fields.splice(i, 0, moved);
  dragSrcIndex = null;
  save();
  renderFieldList();
}
function onDragEnd() { dragSrcIndex = null; }

/* ── Move Field ── */
function moveField(id, dir) {
  const i = fields.findIndex(f => f.id === id);
  const j = i + dir;
  if (j < 0 || j >= fields.length) return;
  [fields[i], fields[j]] = [fields[j], fields[i]];
  save();
  renderFieldList();
}

/* ── Delete Field ── */
function deleteField(id) {
  fields = fields.filter(f => f.id !== id);
  if (selectedFieldId === id) { selectedFieldId = null; renderEditor(); }
  save();
  renderFieldList();
}

/* ── Select Field ── */
function selectField(id) {
  selectedFieldId = id;
  renderFieldList();
  renderEditor();
}

/* ── Render Editor Panel ── */
function renderEditor() {
  const body = $('editorBody');
  const f = fields.find(x => x.id === selectedFieldId);
  if (!f) {
    body.innerHTML = `<div class="editor-placeholder"><div style="font-size:2rem;margin-bottom:8px">✏️</div><p>Click a field to edit its properties</p></div>`;
    return;
  }

  const hasOptions = ['select','radio','checkbox'].includes(f.type);
  const hasPlaceholder = !['select','radio','checkbox','date'].includes(f.type);

  const optionsHtml = hasOptions ? `
    <div class="editor-section">
      <div class="editor-section-title">Options</div>
      <div class="options-list" id="optionsList">
        ${f.options.map((opt, i) => `
          <div class="option-row">
            <input type="text" value="${esc(opt)}" oninput="updateOption('${f.id}',${i},this.value)" />
            <button class="option-remove" onclick="removeOption('${f.id}',${i})">✕</button>
          </div>
        `).join('')}
      </div>
      <button class="add-option-btn" onclick="addOption('${f.id}')">+ Add Option</button>
    </div>
  ` : '';

  body.innerHTML = `
    <div class="editor-section">
      <div class="editor-section-title">Field Properties</div>
      <div class="form-group">
        <label>Label</label>
        <input type="text" value="${esc(f.label)}" oninput="updateField('${f.id}','label',this.value)" />
      </div>
      ${hasPlaceholder ? `
      <div class="form-group">
        <label>Placeholder</label>
        <input type="text" value="${esc(f.placeholder||'')}" oninput="updateField('${f.id}','placeholder',this.value)" />
      </div>` : ''}
      <div class="toggle-row">
        <span class="toggle-label">Required</span>
        <label class="toggle">
          <input type="checkbox" ${f.required ? 'checked' : ''} onchange="updateField('${f.id}','required',this.checked)" />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>
    ${optionsHtml}
    <div style="margin-top:16px">
      <button class="btn btn-danger-outline full-width btn-sm" onclick="deleteField('${f.id}')">Delete Field</button>
    </div>
  `;
}

/* ── Field update helpers ── */
function updateField(id, key, val) {
  const f = fields.find(x => x.id === id);
  if (!f) return;
  f[key] = val;
  save();
  renderFieldList();
}
function updateOption(id, i, val) {
  const f = fields.find(x => x.id === id);
  if (!f) return;
  f.options[i] = val;
  save();
}
function addOption(id) {
  const f = fields.find(x => x.id === id);
  if (!f) return;
  f.options.push(`Option ${f.options.length + 1}`);
  save();
  renderEditor();
}
function removeOption(id, i) {
  const f = fields.find(x => x.id === id);
  if (!f || f.options.length <= 1) return;
  f.options.splice(i, 1);
  save();
  renderEditor();
}

/* ── Clear all fields ── */
$('btnClearForm').addEventListener('click', () => {
  if (!confirm('Clear all fields?')) return;
  fields = [];
  selectedFieldId = null;
  save();
  renderFieldList();
  renderEditor();
  toast('All fields cleared.');
});

/* ── Render Preview Form ── */
function renderPreviewForm() {
  const card = $('previewCard');
  if (fields.length === 0) {
    card.innerHTML = `<div class="preview-empty">
      <div style="font-size:2.5rem;margin-bottom:12px">📋</div>
      <p>Build your form first — then preview it here!</p>
    </div>`;
    return;
  }

  const fieldsHtml = fields.map(f => {
    const req = f.required ? ' *' : '';
    const reqAttr = f.required ? ' required' : '';

    if (f.type === 'textarea') {
      return `<div class="pf-group">
        <label class="pf-label">${esc(f.label)}${f.required ? '<span class="pf-req">*</span>' : ''}</label>
        <textarea class="pf-textarea" name="${esc(f.id)}" placeholder="${esc(f.placeholder||'')}"${reqAttr}></textarea>
      </div>`;
    }
    if (f.type === 'select') {
      return `<div class="pf-group">
        <label class="pf-label">${esc(f.label)}${f.required ? '<span class="pf-req">*</span>' : ''}</label>
        <select class="pf-select" name="${esc(f.id)}"${reqAttr}>
          <option value="">— Select —</option>
          ${f.options.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}
        </select>
      </div>`;
    }
    if (f.type === 'radio') {
      return `<div class="pf-group">
        <label class="pf-label">${esc(f.label)}${f.required ? '<span class="pf-req">*</span>' : ''}</label>
        <div class="pf-radio-group">
          ${f.options.map(o => `
            <label class="pf-radio-item">
              <input type="radio" name="${esc(f.id)}" value="${esc(o)}"${reqAttr} />
              ${esc(o)}
            </label>`).join('')}
        </div>
      </div>`;
    }
    if (f.type === 'checkbox') {
      return `<div class="pf-group">
        <label class="pf-label">${esc(f.label)}</label>
        <div class="pf-check-group">
          ${f.options.map(o => `
            <label class="pf-check-item">
              <input type="checkbox" name="${esc(f.id)}" value="${esc(o)}" />
              ${esc(o)}
            </label>`).join('')}
        </div>
      </div>`;
    }
    return `<div class="pf-group">
      <label class="pf-label">${esc(f.label)}${f.required ? '<span class="pf-req">*</span>' : ''}</label>
      <input class="pf-input" type="${f.type}" name="${esc(f.id)}" placeholder="${esc(f.placeholder||'')}"${reqAttr} />
    </div>`;
  }).join('');

  card.innerHTML = `
    <div class="preview-form-header">
      <h2>${esc(meta.title)}</h2>
      ${meta.desc ? `<p>${esc(meta.desc)}</p>` : ''}
    </div>
    <div class="preview-form-body">
      <form id="previewForm" onsubmit="handlePreviewSubmit(event)">
        ${fieldsHtml}
        <button type="submit" class="pf-submit">Submit →</button>
      </form>
    </div>
  `;
}

/* ── Handle Preview Submit ── */
function handlePreviewSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const data = { _timestamp: now() };

  fields.forEach(f => {
    if (f.type === 'checkbox') {
      const checked = [...form.querySelectorAll(`[name="${f.id}"]:checked`)].map(el => el.value);
      data[f.label] = checked.join(', ');
    } else {
      const el = form.querySelector(`[name="${f.id}"]`);
      data[f.label] = el ? el.value : '';
    }
  });

  submissions.unshift(data);
  save();
  renderSubmissionLog();
  renderSheet();

  // Show success
  const card = $('previewCard');
  card.innerHTML = `
    <div class="preview-form-header">
      <h2>${esc(meta.title)}</h2>
    </div>
    <div class="preview-form-body">
      <div class="pf-success">
        <div class="pf-success-icon">✅</div>
        <h3 style="margin-bottom:8px">${esc(meta.successMsg)}</h3>
        <p style="color:var(--text-muted);font-size:.875rem;margin-top:8px">This submission was saved locally.</p>
        <button class="btn btn-primary" style="margin-top:20px" onclick="renderPreviewForm()">Submit Another</button>
      </div>
    </div>`;

  toast('Submission recorded!');
}

/* ── Submission Log ── */
function renderSubmissionLog() {
  const log = $('submissionLog');
  if (submissions.length === 0) {
    log.innerHTML = `<div class="log-empty">No submissions yet</div>`;
    return;
  }
  log.innerHTML = submissions.map((s, i) => {
    const preview = Object.entries(s).filter(([k]) => k !== '_timestamp').map(([k,v]) => `${k}: ${v}`).join(' · ').slice(0, 80);
    return `<div class="log-item">
      <div class="log-item-time">🕐 ${esc(s._timestamp)}</div>
      <div class="log-item-preview">${esc(preview) || '(empty)'}</div>
    </div>`;
  }).join('');
}

$('btnClearSubs').addEventListener('click', () => {
  if (!confirm('Clear all submissions?')) return;
  submissions = [];
  save();
  renderSubmissionLog();
  renderSheet();
  toast('Submissions cleared.');
});

/* ── Sheet View ── */
function renderSheet() {
  const sheetNameBadge = $('sheetNameBadge');
  sheetNameBadge.textContent = meta.sheetName || 'Sheet1';
  $('sheetCount').textContent = `${submissions.length} row${submissions.length !== 1 ? 's' : ''}`;

  const empty = $('sheetEmpty');
  const table = $('sheetTable');

  if (submissions.length === 0) {
    empty.classList.add('show');
    table.style.display = 'none';
    return;
  }
  empty.classList.remove('show');
  table.style.display = '';

  // Build headers from all keys
  const allKeys = ['_timestamp', ...fields.map(f => f.label)];

  $('sheetHead').innerHTML = `<tr>
    <th>#</th>
    ${allKeys.map(k => `<th>${esc(k === '_timestamp' ? 'Timestamp' : k)}</th>`).join('')}
  </tr>`;

  $('sheetBody').innerHTML = submissions.map((s, i) => `
    <tr>
      <td>${submissions.length - i}</td>
      ${allKeys.map(k => `<td title="${esc(s[k]||'')}">${esc(s[k]||'')}</td>`).join('')}
    </tr>
  `).join('');
}

$('btnExportCSV').addEventListener('click', () => {
  if (submissions.length === 0) { toast('No data to export.', 'error'); return; }
  const allKeys = ['_timestamp', ...fields.map(f => f.label)];
  const header  = allKeys.map(k => `"${k === '_timestamp' ? 'Timestamp' : k}"`).join(',');
  const rows    = submissions.map(s => allKeys.map(k => `"${(s[k]||'').replace(/"/g,'""')}"`).join(','));
  const csv     = [header, ...rows].join('\n');
  const blob    = new Blob([csv], { type: 'text/csv' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href = url; a.download = `${meta.sheetName || 'Sheet1'}.csv`;
  a.click(); URL.revokeObjectURL(url);
  toast('CSV exported!');
});

$('btnClearSheet').addEventListener('click', () => {
  if (!confirm('Clear all sheet data?')) return;
  submissions = [];
  save();
  renderSheet();
  renderSubmissionLog();
  toast('Sheet cleared.');
});

/* ── Generate Apps Script ── */
function generateAppsScript() {
  const sheetName = meta.sheetName || 'Sheet1';
  const fieldLabels = fields.map(f => f.label);
  const headers = ['Timestamp', ...fieldLabels];
  const headersStr = JSON.stringify(headers);

  return `// Google Apps Script — Auto-generated by Sheets Automator
// Paste this into Extensions → Apps Script, then Deploy → New Deployment → Web App

const SHEET_NAME = "${sheetName}";
const HEADERS    = ${headersStr};

function doPost(e) {
  try {
    const ss    = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    // Write headers on first use
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length)
           .setBackground('#0f9d58')
           .setFontColor('#ffffff')
           .setFontWeight('bold');
    }

    // Parse incoming data
    const params = e.parameter || {};
    const row = HEADERS.map((h, i) => {
      if (i === 0) return new Date().toLocaleString();
      return params[h] || '';
    });

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(JSON.stringify({ result: 'success', row: sheet.getLastRow() }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ result: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Test function — run this manually to verify the sheet is set up correctly
function testSetup() {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    Logger.log('Sheet not found: ' + SHEET_NAME);
  } else {
    Logger.log('Sheet found. Rows: ' + sheet.getLastRow());
  }
}`;
}

/* ── Generate HTML Form ── */
function generateHTMLForm() {
  if (fields.length === 0) return '<!-- Add fields in the Form Builder first -->';

  const fieldsHtml = fields.map(f => {
    const reqAttr = f.required ? ' required' : '';
    const reqMark = f.required ? ' *' : '';

    if (f.type === 'textarea') {
      return `  <div class="form-group">
    <label>${f.label}${reqMark}</label>
    <textarea name="${f.label}" placeholder="${f.placeholder||''}"${reqAttr}></textarea>
  </div>`;
    }
    if (f.type === 'select') {
      return `  <div class="form-group">
    <label>${f.label}${reqMark}</label>
    <select name="${f.label}"${reqAttr}>
      <option value="">— Select —</option>
      ${f.options.map(o => `<option value="${o}">${o}</option>`).join('\n      ')}
    </select>
  </div>`;
    }
    if (f.type === 'radio') {
      return `  <div class="form-group">
    <label>${f.label}${reqMark}</label>
    ${f.options.map(o => `<label><input type="radio" name="${f.label}" value="${o}"${reqAttr} /> ${o}</label>`).join('\n    ')}
  </div>`;
    }
    if (f.type === 'checkbox') {
      return `  <div class="form-group">
    <label>${f.label}</label>
    ${f.options.map(o => `<label><input type="checkbox" name="${f.label}" value="${o}" /> ${o}</label>`).join('\n    ')}
  </div>`;
    }
    return `  <div class="form-group">
    <label>${f.label}${reqMark}</label>
    <input type="${f.type}" name="${f.label}" placeholder="${f.placeholder||''}"${reqAttr} />
  </div>`;
  }).join('\n\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${meta.title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', sans-serif; background: #f4f6fa; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { background: #fff; border-radius: 14px; box-shadow: 0 4px 24px rgba(0,0,0,.1); max-width: 540px; width: 100%; overflow: hidden; }
    .card-header { background: #0f9d58; padding: 28px 32px; color: #fff; }
    .card-header h1 { font-size: 1.4rem; margin-bottom: 4px; }
    .card-header p { font-size: .9rem; opacity: .85; }
    .card-body { padding: 28px 32px; }
    .form-group { margin-bottom: 18px; display: flex; flex-direction: column; gap: 6px; }
    label { font-size: .82rem; font-weight: 700; color: #555; text-transform: uppercase; letter-spacing: .04em; }
    input, select, textarea {
      border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 14px;
      font-size: .9rem; font-family: inherit; width: 100%; outline: none;
      transition: border-color .18s;
    }
    input:focus, select:focus, textarea:focus { border-color: #0f9d58; }
    textarea { resize: vertical; min-height: 80px; }
    button[type="submit"] {
      width: 100%; background: #0f9d58; color: #fff; border: none;
      border-radius: 8px; padding: 13px; font-size: 1rem; font-weight: 700;
      cursor: pointer; transition: background .18s; margin-top: 8px;
    }
    button[type="submit"]:hover { background: #0b8a4a; }
    #status { display: none; text-align: center; padding: 16px; border-radius: 8px; margin-top: 14px; font-weight: 600; }
    #status.success { background: #d1fae5; color: #065f46; display: block; }
    #status.error   { background: #fee2e2; color: #991b1b; display: block; }
  </style>
</head>
<body>
<div class="card">
  <div class="card-header">
    <h1>${meta.title}</h1>
    ${meta.desc ? `<p>${meta.desc}</p>` : ''}
  </div>
  <div class="card-body">
    <form id="gsaForm">

${fieldsHtml}

      <button type="submit">Submit →</button>
      <div id="status"></div>
    </form>
  </div>
</div>

<script>
  // Replace with your Google Apps Script Web App URL after deploying
  const SCRIPT_URL = 'SCRIPT_URL';
  const SUCCESS_MSG = '${meta.successMsg.replace(/'/g,"\\'")}';

  document.getElementById('gsaForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const status = document.getElementById('status');
    const btn    = this.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    status.className = '';
    status.style.display = 'none';

    const formData = new FormData(this);
    fetch(SCRIPT_URL, { method: 'POST', body: formData, mode: 'no-cors' })
      .then(() => {
        status.textContent = SUCCESS_MSG;
        status.className = 'success';
        this.reset();
      })
      .catch(() => {
        status.textContent = 'Something went wrong. Please try again.';
        status.className = 'error';
      })
      .finally(() => {
        btn.disabled = false;
        btn.textContent = 'Submit →';
      });
  });
<\/script>
</body>
</html>`;
}

/* ── Render Script Tab ── */
function renderScript() {
  $('scriptOutput').textContent = generateAppsScript();
  $('htmlOutput').textContent   = generateHTMLForm();
}

$('btnCopyScript').addEventListener('click', () => {
  navigator.clipboard.writeText(generateAppsScript())
    .then(() => toast('Apps Script copied!'))
    .catch(() => toast('Copy failed.', 'error'));
});
$('btnCopyHTML').addEventListener('click', () => {
  navigator.clipboard.writeText(generateHTMLForm())
    .then(() => toast('HTML form code copied!'))
    .catch(() => toast('Copy failed.', 'error'));
});

/* ── Seed Demo ── */
function seedDemo() {
  if (fields.length > 0) return;

  meta.title      = 'Contact Us';
  meta.desc       = 'Have a question? Fill out this form and we\'ll get back to you.';
  meta.sheetName  = 'ContactForm';
  meta.successMsg = 'Thank you! We\'ll get back to you within 24 hours.';

  fields = [
    { id: uid(), type: 'text',     label: 'Full Name',     placeholder: 'John Doe',              required: true,  options: [] },
    { id: uid(), type: 'email',    label: 'Email Address', placeholder: 'john@example.com',      required: true,  options: [] },
    { id: uid(), type: 'phone',    label: 'Phone Number',  placeholder: '+1 (555) 000-0000',     required: false, options: [] },
    { id: uid(), type: 'select',   label: 'Department',    placeholder: '',                       required: true,  options: ['Sales', 'Support', 'Billing', 'General'] },
    { id: uid(), type: 'textarea', label: 'Message',       placeholder: 'How can we help you?',  required: true,  options: [] },
  ];

  submissions = [
    { _timestamp: '4/28/2026, 10:15:00 AM', 'Full Name': 'Alice Johnson', 'Email Address': 'alice@example.com', 'Phone Number': '+1 555-1234', 'Department': 'Support', 'Message': 'I need help with my account.' },
    { _timestamp: '4/27/2026, 3:42:00 PM',  'Full Name': 'Bob Smith',     'Email Address': 'bob@example.com',   'Phone Number': '',           'Department': 'Sales',   'Message': 'Interested in the enterprise plan.' },
  ];

  save();
}

/* ── Init ── */
load();
seedDemo();

// Sync meta inputs
$('formTitle').value  = meta.title;
$('formDesc').value   = meta.desc;
$('sheetName').value  = meta.sheetName;
$('successMsg').value = meta.successMsg;

renderFieldList();
renderEditor();
renderSubmissionLog();
renderSheet();
renderScript();
