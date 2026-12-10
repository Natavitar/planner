(() => {
  const names = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const key = 'planner.tasks.v1';
  const $ = selector => document.querySelector(selector);
  const board = $('#board'), title = $('#week-title'), dialog = $('#editor'), form = $('#task-form');
  const nameInput = $('#task-name'), dateInput = $('#task-date'), hourInput = $('#task-hour');
  const commentInput = $('#task-comment'), personInput = $('#task-person'), formError = $('#form-error'), notice = $('#notice');
  const dayStart = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const plusDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  const monday = date => plusDays(dayStart(date), -((date.getDay() + 6) % 7));
  const pad = n => String(n).padStart(2, '0');
  const format = date => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`;
  const dateKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  let week = monday(new Date()), selectedDate = dateKey(new Date()), tasks = [], editing = null, readable = true;
  function warn(message) { notice.textContent = message; notice.hidden = !message; }
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new Error('Неверные данные');
      tasks = parsed;
    }
  } catch (_) { readable = false; warn('Не удалось прочитать сохранённые дела. Изменения недоступны, чтобы не потерять данные.'); }
  function save(next) {
    if (!readable) { warn('Не удалось прочитать сохранённые дела. Изменения недоступны.'); return false; }
    try { localStorage.setItem(key, JSON.stringify(next)); tasks = next; warn(''); return true; }
    catch (_) { warn('Не удалось сохранить изменения. Проверьте настройки и доступное место в браузере.'); return false; }
  }
  function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1 || month < 1 || month > 12 || day < 1) return false;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  }
  function validBackup(data) {
    if (!data || typeof data !== 'object' || data.version !== 1 || !Array.isArray(data.tasks)) return false;
    const ids = new Set(), allowedTags = new Set(['срочно', 'нужно', 'делегировать', 'проверить']);
    return data.tasks.every(task => {
      if (!task || typeof task !== 'object' || Array.isArray(task)) return false;
      if (typeof task.id !== 'string' || !task.id.trim() || ids.has(task.id)) return false;
      ids.add(task.id);
      return typeof task.name === 'string' && task.name.trim().length > 0 && task.name.length <= 200 &&
        validDate(task.date) && typeof task.hour === 'string' && (task.hour === '' || /^(?:[7-9]|1[0-9]|2[01])$/.test(task.hour)) &&
        typeof task.comment === 'string' && task.comment.length <= 2000 && typeof task.person === 'string' && task.person.length <= 200 &&
        Array.isArray(task.tags) && task.tags.every(tag => allowedTags.has(tag)) && new Set(task.tags).size === task.tags.length && typeof task.done === 'boolean';
    });
  }
  $('#export').addEventListener('click', () => {
    if (!readable) { warn('Не удалось прочитать дела, поэтому сохранить копию невозможно.'); return; }
    try {
      const blob = new Blob([JSON.stringify({ version: 1, tasks }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `planner-${dateKey(new Date())}.json`;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); warn('');
    } catch (_) { warn('Не удалось создать файл резервной копии.'); }
  });
  const importInput = $('#import');
  $('#import-button').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async () => {
    const file = importInput.files[0];
    if (!file) return;
    try {
      let data;
      try { data = JSON.parse(await file.text()); }
      catch (_) { warn('Не удалось прочитать файл резервной копии. Проверьте его и попробуйте снова.'); return; }
      if (!validBackup(data)) { warn('Файл резервной копии повреждён или имеет неподдерживаемый формат. Дела не изменены.'); return; }
      if (!confirm('Все текущие задачи будут заменены задачами из файла. Продолжить?')) return;
      if (save(data.tasks)) render();
    } finally { importInput.value = ''; }
  });
  for (let hour = 7; hour < 22; hour++) {
    const option = document.createElement('option'); option.value = String(hour);
    option.textContent = `${pad(hour)}:00–${pad(hour + 1)}:00`; hourInput.append(option);
  }
  function openEditor(date, hour = '', task = null) {
    editing = task ? task.id : null;
    form.reset(); formError.hidden = true;
    $('#form-title').textContent = task ? 'Изменить дело' : 'Новое дело';
    nameInput.value = task?.name || ''; dateInput.value = task?.date || date;
    hourInput.value = task?.hour ?? hour; commentInput.value = task?.comment || ''; personInput.value = task?.person || '';
    for (const box of form.querySelectorAll('[name=tag]')) box.checked = !!task?.tags.includes(box.value);
    dialog.showModal(); nameInput.focus();
  }
  $('#cancel').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) { formError.textContent = 'Введите название дела.'; formError.hidden = false; nameInput.focus(); return; }
    if (!dateInput.value || !dateInput.checkValidity()) { dateInput.reportValidity(); return; }
    const old = tasks.find(task => task.id === editing);
    const task = { id: old?.id || (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`), name, date: dateInput.value, hour: hourInput.value, comment: commentInput.value.trim(), person: personInput.value.trim(), tags: [...form.querySelectorAll('[name=tag]:checked')].map(box => box.value), done: old?.done || false };
    const next = old && old.date === task.date && old.hour === task.hour
      ? tasks.map(item => item.id === editing ? task : item)
      : [...tasks.filter(item => item.id !== editing), task];
    if (save(next)) { dialog.close(); render(); }
    else { formError.textContent = 'Изменения не сохранены. Проверьте доступ к хранилищу браузера.'; formError.hidden = false; }
  });
  function makeButton(text, action, className) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = text;
    if (className) button.className = className;
    button.addEventListener('click', action); return button;
  }
  function moveTask(id, date, hour, beforeId = null) {
    const item = tasks.find(task => task.id === id);
    if (!item || beforeId === id) return;
    const moved = { ...item, date, hour };
    const next = tasks.filter(task => task.id !== id);
    let index = beforeId ? next.findIndex(task => task.id === beforeId && task.date === date && task.hour === hour) : -1;
    if (index < 0) {
      const last = next.findLastIndex(task => task.date === date && task.hour === hour);
      index = last < 0 ? next.length : last + 1;
    }
    next.splice(index, 0, moved);
    if (save(next)) render();
  }
  function moveByButton(task, direction) {
    const group = tasks.filter(item => item.date === task.date && item.hour === task.hour);
    const index = group.findIndex(item => item.id === task.id);
    const other = group[index + direction];
    if (!other) return;
    const next = [...tasks], a = next.findIndex(item => item.id === task.id), b = next.findIndex(item => item.id === other.id);
    [next[a], next[b]] = [next[b], next[a]];
    if (save(next)) render();
  }
  function installDrag(handle, task) {
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const startX = event.clientX, startY = event.clientY;
      let target = null, dragging = false, lastX = startX, lastY = startY, frame = 0;
      handle.setPointerCapture(event.pointerId);
      function updateTarget(x, y) {
        const element = document.elementFromPoint(x, y);
        const day = element?.closest('.day');
        const area = element?.closest('.slot, .unscheduled, .day-header');
        document.querySelectorAll('.drop-target').forEach(node => node.classList.remove('drop-target'));
        const pickerDay = element?.closest('#day-picker button');
        target = day && area && day.contains(area) ? { date: day.dataset.date, hour: area.classList.contains('slot') ? area.dataset.hour : area.classList.contains('day-header') ? task.hour : '', before: element.closest('.task')?.dataset.id || null } : null;
        if (pickerDay) { target = { date: pickerDay.dataset.date, hour: task.hour, before: null }; pickerDay.classList.add('drop-target'); }
        else if (target) area.classList.add('drop-target');
      }
      function scrollTick() {
        if (!dragging) return;
        const scroller = document.querySelector('.scroll'), bounds = scroller.getBoundingClientRect();
        if (lastX < bounds.left + 45) scroller.scrollLeft -= 12;
        if (lastX > bounds.right - 45) scroller.scrollLeft += 12;
        if (lastY < 45) window.scrollBy(0, -12);
        if (lastY > innerHeight - 45) window.scrollBy(0, 12);
        updateTarget(lastX, lastY);
        frame = requestAnimationFrame(scrollTick);
      }
      function move(e) {
        lastX = e.clientX; lastY = e.clientY;
        if (!dragging && Math.hypot(lastX - startX, lastY - startY) > 8) {
          dragging = true; handle.closest('.task').classList.add('dragging'); frame = requestAnimationFrame(scrollTick);
        }
        if (dragging) updateTarget(lastX, lastY);
      }
      function finish(e) {
        handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', finish); handle.removeEventListener('pointercancel', finish);
        cancelAnimationFrame(frame); document.querySelectorAll('.drop-target, .dragging').forEach(node => node.classList.remove('drop-target', 'dragging'));
        if (dragging && e.type === 'pointerup' && target) moveTask(task.id, target.date, target.hour, target.before);
      }
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', finish); handle.addEventListener('pointercancel', finish);
    });
  }
  let pendingDelete = null;
  const deleteDialog = $('#delete-dialog');
  $('#delete-cancel').addEventListener('click', () => deleteDialog.close());
  deleteDialog.addEventListener('close', () => { pendingDelete = null; });
  $('#delete-confirm').addEventListener('click', () => {
    const id = pendingDelete;
    if (id && save(tasks.filter(item => item.id !== id))) { deleteDialog.close(); render(); }
    else if (id) { deleteDialog.close(); }
  });
  function taskCard(task) {
    const card = document.createElement('article'); card.className = 'task' + (task.done ? ' done' : ''); card.dataset.id = task.id;
    const handle = makeButton('↕ Перетащить', () => {}, 'drag-handle');
    handle.setAttribute('aria-label', 'Перетащить дело: ' + task.name); installDrag(handle, task); card.append(handle);
    const label = document.createElement('label'), check = document.createElement('input'), text = document.createElement('span');
    check.type = 'checkbox'; check.checked = task.done; check.setAttribute('aria-label', `Выполнено: ${task.name}`);
    check.addEventListener('change', () => { if (save(tasks.map(item => item.id === task.id ? { ...item, done: check.checked } : item))) render(); else check.checked = task.done; });
    text.className = 'task-name'; text.textContent = task.name; label.append(check, text); card.append(label);
    for (const [value, prefix, cls] of [[task.comment, '', 'comment'], [task.person, 'Исполнитель: ', 'person']]) {
      if (value) { const p = document.createElement('p'); p.className = cls; p.textContent = prefix + value; card.append(p); }
    }
    if (task.tags.length) {
      const tags = document.createElement('div'); tags.className = 'tags';
      task.tags.forEach(tag => { const chip = document.createElement('span'); chip.className = `tag tag-${tag}`; chip.textContent = tag; tags.append(chip); });
      card.append(tags);
    }
    const menu = document.createElement('details'); menu.className = 'task-menu';
    const summary = document.createElement('summary'); summary.textContent = 'Действия'; menu.append(summary);
    const actions = document.createElement('div'); actions.className = 'task-actions';
    const group = tasks.filter(item => item.date === task.date && item.hour === task.hour);
    const position = group.findIndex(item => item.id === task.id);
    const up = makeButton('Вверх', () => moveByButton(task, -1)); up.disabled = position === 0;
    const down = makeButton('Вниз', () => moveByButton(task, 1)); down.disabled = position === group.length - 1;
    actions.append(up, down);
    actions.append(makeButton('Изменить', () => openEditor(task.date, task.hour, task)), makeButton('Удалить', () => {
      pendingDelete = task.id;
      $('#delete-message').textContent = `Удалить дело «${task.name}»?`;
      $('#delete-dialog').showModal();
      $('#delete-cancel').focus();
    })); menu.append(actions); card.append(menu); return card;
  }
  function render() {
    const now = dayStart(new Date()), end = plusDays(week, 6);
    title.textContent = week.getFullYear() === end.getFullYear() ? `${format(week)} – ${format(end)} ${end.getFullYear()}` : `${format(week)}.${week.getFullYear()} – ${format(end)}.${end.getFullYear()}`;
    board.replaceChildren();
    const picker = $('#day-picker'); picker.replaceChildren();
    const shortNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    names.forEach((name, i) => {
      const date = plusDays(week, i), value = dateKey(date);
      const button = makeButton(`${shortNames[i]} ${format(date)}`, () => { selectedDate = value; render(); document.querySelector(`#day-picker button[data-date="${value}"]`).focus(); });
      button.dataset.date = value;
      button.setAttribute('aria-label', `${name}, ${format(date)}`);
      button.setAttribute('aria-pressed', String(value === selectedDate));
      picker.append(button);
    });
    names.forEach((name, i) => {
      const date = plusDays(week, i), keyDate = dateKey(date), day = document.createElement('article');
      day.className = 'day'; day.dataset.date = keyDate;
      if (keyDate === selectedDate) day.classList.add('selected');
      const header = document.createElement('div'); header.className = 'day-header';
      const heading = document.createElement('h3'); heading.textContent = name;
      const label = document.createElement('p'); label.className = 'date'; label.textContent = format(date);
      header.append(heading, label);
      if (date.getTime() === now.getTime()) { day.classList.add('current'); const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = 'Сегодня'; header.append(badge); }
      header.append(makeButton('+ Дело', () => openEditor(keyDate), 'add-day')); day.append(header);
      const unscheduled = document.createElement('div'); unscheduled.className = 'unscheduled';
      tasks.filter(task => task.date === keyDate && task.hour === '').forEach(task => unscheduled.append(taskCard(task)));
      day.append(unscheduled);
      const slots = document.createElement('div'); slots.className = 'slots';
      for (let hour = 7; hour < 22; hour++) {
        const slot = document.createElement('div'); slot.className = 'slot'; slot.dataset.hour = String(hour);
        const time = document.createElement('span'); time.textContent = `${pad(hour)}:00–${pad(hour + 1)}:00`; slot.append(time);
        tasks.filter(task => task.date === keyDate && task.hour === String(hour)).forEach(task => slot.append(taskCard(task)));
        slot.append(makeButton('+', () => openEditor(keyDate, String(hour)), 'add-slot'));
        slot.lastChild.setAttribute('aria-label', `Добавить дело на ${pad(hour)}:00, ${format(date)}`);
        slots.append(slot);
      }
      day.append(slots); board.append(day);
    });
  }
  $('#prev').addEventListener('click', () => { week = plusDays(week, -7); selectedDate = dateKey(week); render(); });
  $('#next').addEventListener('click', () => { week = plusDays(week, 7); selectedDate = dateKey(week); render(); });
  $('#today').addEventListener('click', () => { const now = new Date(); week = monday(now); selectedDate = dateKey(now); render(); });
  render();
})();
