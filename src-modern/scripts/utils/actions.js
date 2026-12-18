import Swal from 'sweetalert2';
import { Modal } from 'bootstrap';

import { t, key } from './record-storage.js';

export { t, load } from './record-storage.js';
export function save(name, value) {
  try {
    localStorage.setItem(key(name), JSON.stringify(value));
  } catch {
    Swal.fire({
      text: t('Changes only last until reload.', 'Cambios temporales.', 'التغييرات مؤقتة.'),
    });
  }
}
export function download(name, text, type = 'text/plain') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
export function csv(rows, delimiter = ',') {
  const quote = (value) =>
    '"' +
    String(value ?? '')
      .replace(/^\s*[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  return '\uFEFF' + rows.map((row) => row.map(quote).join(delimiter)).join('\r\n');
}
export function details(titleText, values, print = false) {
  const text = document.createElement('div');
  text.className = 'text-start text-break';
  text.style.whiteSpace = 'pre-wrap';
  text.textContent = values.join('\n');
  if (!print) return Swal.fire({ titleText, html: text });
  const doc = document.createElement('article');
  const heading = document.createElement('h2');
  heading.textContent = titleText;
  doc.append(heading, text);
  doc.className = 'd-none d-print-block p-4';
  const previous = [...document.body.children].filter(
    (element) => !element.classList.contains('d-print-none')
  );
  previous.forEach((element) => element.classList.add('d-print-none'));
  document.body.append(doc);
  try {
    window.print();
  } finally {
    doc.remove();
    previous.forEach((element) => element.classList.remove('d-print-none'));
  }
}

// CSV from the export and the example header. Accept quoted commas, newlines and escaped quotes.
function parseRows(text) {
  const rows = [];
  let row = [],
    field = '',
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const char = text[i] ?? '\n';
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && [',', '\n', '\r'].includes(char)) {
      row.push(field.trim());
      field = '';
      if (char !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += char;
  }
  if (quoted || rows.length < 2) throw new Error('CSV');
  return rows;
}

export function importCsv(required, apply) {
  const modal = document.getElementById('importModal');
  const picker = modal.querySelector('input');
  picker.onchange = () => picker.setCustomValidity('');
  modal.querySelector('.btn-primary').onclick = async () => {
    try {
      const file = picker.files[0];
      if (!file || file.size > 1000000) throw new Error('CSV');
      const [labels, ...rows] = parseRows(await file.text());
      const names = labels.map((label) => label.toLowerCase());
      if (rows.length > 1000 || required.some((name) => !names.includes(name)))
        throw new Error('CSV');
      const data = rows.map((row) =>
        Object.fromEntries(
          required.map((name) => {
            const value = row[names.indexOf(name)];
            if (!value) throw new Error(name);
            return [name, value];
          })
        )
      );
      apply(data);
      picker.value = '';
      Modal.getInstance(modal)?.hide();
    } catch {
      picker.setCustomValidity(
        t(
          'Check CSV columns, values and duplicates. Up to 1 MB / 1000 rows.',
          'Revisa columnas, datos y duplicados. Hasta 1 MB / 1000 filas.',
          'تحقق من الحقول والبيانات والتكرارات. حتى 1000 صف و1 ميغابايت.'
        )
      );
      picker.reportValidity();
    }
  };
}
