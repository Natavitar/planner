(() => {
  const names = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const board = document.querySelector('#board');
  const title = document.querySelector('#week-title');
  const dayStart = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const plusDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  const monday = date => plusDays(dayStart(date), -((date.getDay() + 6) % 7));
  const format = date => `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}`;
  let week = monday(new Date());
  function render() {
    const now = dayStart(new Date());
    const end = plusDays(week, 6);
    title.textContent = week.getFullYear() === end.getFullYear()
      ? `${format(week)} – ${format(end)} ${end.getFullYear()}`
      : `${format(week)}.${week.getFullYear()} – ${format(end)}.${end.getFullYear()}`;
    board.replaceChildren();
    names.forEach((name, i) => {
      const date = plusDays(week, i);
      const day = document.createElement('article');
      day.className = 'day';
      day.dataset.date = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      const heading = document.createElement('h3');
      heading.textContent = name;
      const label = document.createElement('p');
      label.className = 'date';
      label.textContent = format(date);
      const header = document.createElement('div');
      header.className = 'day-header';
      header.append(heading, label);
      day.append(header);
      if (date.getTime() === now.getTime()) {
        day.classList.add('current');
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = 'Сегодня';
        header.append(badge);
      }
      const slots = document.createElement('div');
      slots.className = 'slots';
      for (let hour = 7; hour < 22; hour++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        slot.textContent = `${String(hour).padStart(2, '0')}:00–${String(hour + 1).padStart(2, '0')}:00`;
        slots.append(slot);
      }
      day.append(slots);
      board.append(day);
    });
  }
  document.querySelector('#prev').addEventListener('click', () => { week = plusDays(week, -7); render(); });
  document.querySelector('#next').addEventListener('click', () => { week = plusDays(week, 7); render(); });
  document.querySelector('#today').addEventListener('click', () => { week = monday(new Date()); render(); });
  render();
})();
