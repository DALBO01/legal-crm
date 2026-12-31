import { dateKey, kyivTimestamp } from '../src/kyiv-calendar.mjs';

// Civil time values stay in native backing controls; visible segments use day/month/year.
const LIMITS = {
  day: [1, 31, 2],
  month: [1, 12, 2],
  year: [1, 9999, 4],
  hour: [0, 23, 2],
  minute: [0, 59, 2],
};
const pad = (value) => String(value).padStart(2, '0');
const fields = new WeakMap(),
  resetForms = new WeakSet();
const calendarIcon =
  '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18"/></svg>';
export function initialEventDateParts({ date = '', now = new Date() } = {}) {
  const selected = validDateKey(date),
    [year, month, day] = (selected ? date : dateKey(now)).split('-');
  return { day: selected ? day : '', month, year, hour: '', minute: '' };
}
function validDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function completeEventDate(
  parts,
  { required = false, dateOnly = false, min = '', max = '' } = {},
) {
  const keys = dateOnly ? ['day', 'month', 'year'] : ['day', 'month', 'year', 'hour', 'minute'];
  const empty = dateOnly
    ? keys.every((key) => !parts[key])
    : ['day', 'hour', 'minute'].every((key) => !parts[key]);
  if (empty && !required) return { value: '', error: '' };
  if (keys.some((key) => !parts[key]))
    return {
      value: '',
      field: keys.find((key) => !parts[key]),
      error: dateOnly
        ? 'Вкажіть день, місяць і рік.'
        : 'Вкажіть число, години та хвилини або оберіть дату в календарі.',
    };
  for (const key of keys) {
    const value = String(parts[key]),
      [low, high] = LIMITS[key];
    if (!/^\d+$/.test(value) || Number(value) < low || Number(value) > high)
      return {
        value: '',
        field: key,
        error:
          'Перевірте ' +
          { day: 'день', month: 'місяць', year: 'рік', hour: 'годину (0–23)', minute: 'хвилини (0–59)' }[
            key
          ] +
          '.',
      };
  }
  const day = `${String(parts.year).padStart(4, '0')}-${pad(Number(parts.month))}-${pad(Number(parts.day))}`;
  const value = dateOnly ? day : `${day}T${pad(Number(parts.hour))}:${pad(Number(parts.minute))}`;
  if (!validDateKey(day))
    return { value: '', field: 'day', error: 'Такої дати немає. Перевірте введені значення.' };
  if (!dateOnly)
    try {
      kyivTimestamp(day, value.slice(11));
    } catch (error) {
      return { value: '', field: 'hour', error: error.message };
    }
  if (min && value < min)
    return {
      value: '',
      error: 'Дата має бути не раніше ' + min.slice(0, 10).split('-').reverse().join('.') + '.',
    };
  if (max && value > max)
    return {
      value: '',
      error: 'Дата має бути не пізніше ' + max.slice(0, 10).split('-').reverse().join('.') + '.',
    };
  return { value, error: '' };
}
function wireDate(native, options = {}) {
  if (fields.has(native)) return fields.get(native);
  if (!['date', 'datetime-local'].includes(native.type)) return;
  const dateOnly = native.type === 'date',
    keys = dateOnly ? ['day', 'month', 'year'] : ['day', 'month', 'year', 'hour', 'minute'];
  native.id ||= 'date-' + crypto.randomUUID();
  const label = [...native.ownerDocument.querySelectorAll('label[for]')].find(
      (el) => el.htmlFor === native.id,
    ),
    labelText = (
      label?.textContent ||
      native.getAttribute('aria-label') ||
      native.title ||
      'Дата'
    ).replace(/\s*\*$/, '');
  const wrap = document.createElement('div');
  wrap.className = 'event-date-field' + (dateOnly ? ' date-only-field' : '');
  wrap.setAttribute('role', 'group');
  if (label) {
    label.id ||= native.id + '-label';
    wrap.setAttribute('aria-labelledby', label.id);
  } else wrap.setAttribute('aria-label', labelText);
  const emptyParts = () => Object.fromEntries(keys.map((key) => [key, ''])),
    initial = options.prefillMonth ? initialEventDateParts(options) : emptyParts(),
    controls = {};
  const names = { day: 'день', month: 'місяць', year: 'рік', hour: 'години', minute: 'хвилини' };
  keys.forEach((key, index) => {
    if (index) {
      const sep = document.createElement('span');
      sep.className = 'event-date-separator' + (key === 'hour' ? ' event-date-gap' : '');
      sep.textContent = key === 'hour' ? '' : key === 'minute' ? ':' : '.';
      sep.setAttribute('aria-hidden', 'true');
      wrap.append(sep);
    }
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.className = 'event-date-part event-date-' + key;
    input.id = native.id + '-' + key;
    input.dataset.datePart = key;
    input.maxLength = LIMITS[key][2];
    input.placeholder = { day: 'дд', month: 'мм', year: 'рррр', hour: '--', minute: '--' }[key];
    input.value = initial[key] || '';
    input.setAttribute('aria-label', labelText + ' — ' + names[key]);
    controls[key] = input;
    wrap.append(input);
  });
  const picker = document.createElement('button');
  picker.type = 'button';
  picker.className = 'event-date-picker';
  picker.title = dateOnly ? 'Обрати дату в календарі' : 'Обрати дату й час у календарі';
  picker.setAttribute('aria-label', labelText + ' — обрати в календарі');
  picker.innerHTML = calendarIcon;
  wrap.append(picker);
  let required = native.required,
    updating = false,
    lastValue = native.value;
  native.required = false;
  native.dataset.eventDateWired = 'true';
  native.classList.add('event-date-native');
  native.tabIndex = -1;
  native.setAttribute('aria-hidden', 'true');
  native.before(wrap);
  wrap.append(native);
  if (label) label.htmlFor = controls.day.id;
  const read = () => Object.fromEntries(keys.map((key) => [key, controls[key].value]));
  const validate = () => {
    const result = completeEventDate(read(), { required, dateOnly, min: native.min, max: native.max });
    for (const control of Object.values(controls)) {
      control.setCustomValidity('');
      control.removeAttribute('aria-invalid');
    }
    const invalid = controls[result.field] || controls.day;
    invalid.setCustomValidity(result.error);
    if (result.error) invalid.setAttribute('aria-invalid', 'true');
    wrap.classList.toggle('has-date-value', !!result.value);
    if (!result.error) wrap.classList.remove('invalid-date');
    return result;
  };
  const sync = () => {
    if (updating) return;
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(native.value);
    const parts = match
      ? { year: match[1], month: match[2], day: match[3], hour: match[4] || '', minute: match[5] || '' }
      : initial;
    for (const key of keys) controls[key].value = parts[key] || '';
    lastValue = native.value;
    validate();
  };
  // Native value changes made by duration calculation, templates or the calendar
  // must update the visible view synchronously, without synthetic change events.
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(native, 'value', {
    configurable: true,
    get() {
      return descriptor.get.call(this);
    },
    set(value) {
      descriptor.set.call(this, value);
      sync();
    },
  });
  const syncAccess = () => {
    const disabled = native.disabled,
      readOnly = native.readOnly;
    for (const control of Object.values(controls)) {
      control.disabled = disabled;
      control.readOnly = readOnly;
    }
    picker.disabled = disabled || readOnly;
    wrap.classList.toggle('is-disabled', disabled);
    wrap.classList.toggle('is-readonly', readOnly);
  };
  const publish = () => {
    const result = validate();
    updating = true;
    native.value = result.value;
    native.dispatchEvent(new Event('input', { bubbles: true }));
    if (native.value !== lastValue) {
      lastValue = native.value;
      native.dispatchEvent(new Event('change', { bubbles: true }));
    }
    updating = false;
  };
  const focus = (index) => {
    const input = controls[keys[index]];
    input?.focus();
    input?.select();
  };
  keys.forEach((key, index) => {
    const input = controls[key],
      [low, high, length] = LIMITS[key];
    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, length);
      publish();
      if (input.value.length >= length && index < keys.length - 1) focus(index + 1);
    });
    input.addEventListener('change', () => {
      if (input.value && key !== 'year') input.value = pad(Number(input.value));
      publish();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const direction = event.key === 'ArrowUp' ? 1 : -1,
          current = input.value === '' ? (direction > 0 ? low - 1 : high + 1) : Number(input.value),
          value = current + direction;
        input.value = String(value < low ? high : value > high ? low : value);
        if (key !== 'year') input.value = pad(input.value);
        publish();
        input.select();
      }
      if (event.key === 'ArrowLeft' && input.selectionStart === 0 && index > 0) {
        event.preventDefault();
        focus(index - 1);
      }
      if (
        event.key === 'ArrowRight' &&
        input.selectionEnd === input.value.length &&
        index < keys.length - 1
      ) {
        event.preventDefault();
        focus(index + 1);
      }
      if (['.', '/', ':', ' '].includes(event.key) && index < keys.length - 1) {
        event.preventDefault();
        focus(index + 1);
      }
    });
    input.addEventListener('paste', (event) => {
      const text = event.clipboardData?.getData('text/plain')?.trim(),
        match = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[,\s]+(\d{1,2}):(\d{2}))?$/.exec(text || '');
      if (!match) return;
      event.preventDefault();
      const values = {
        day: match[1],
        month: match[2],
        year: match[3],
        hour: match[4] || '',
        minute: match[5] || '',
      };
      for (const name of keys) controls[name].value = values[name];
      publish();
    });
  });
  native.addEventListener('input', sync);
  native.addEventListener('change', sync);
  native.addEventListener('focus', () => {
    const result = validate();
    (controls[result.field] || controls.day).focus();
  });
  native.addEventListener('invalid', () => {
    const result = validate();
    (controls[result.field] || controls.day).focus();
  });
  picker.addEventListener('click', () => {
    try {
      native.showPicker();
    } catch {
      native.click();
    }
  });
  for (const control of Object.values(controls))
    control.addEventListener('invalid', () => wrap.classList.add('invalid-date'));
  wrap.addEventListener('input', () => wrap.classList.remove('invalid-date'));
  const observer = new MutationObserver((records) => {
    if (records.some((r) => r.attributeName === 'required') && native.required) {
      required = true;
      native.required = false;
    }
    syncAccess();
    validate();
  });
  observer.observe(native, {
    attributes: true,
    attributeFilter: ['disabled', 'readonly', 'min', 'max', 'required'],
  });
  const result = { sync, wrap };
  fields.set(native, result);
  sync();
  syncAccess();
  if (native.form && !resetForms.has(native.form)) {
    const form = native.form;
    resetForms.add(form);
    form.addEventListener('reset', () =>
      queueMicrotask(() => {
        for (const input of form.querySelectorAll('input[type=date],input[type=datetime-local]'))
          fields.get(input)?.sync();
      }),
    );
  }
  return result;
}
export function wireEventDateDefaults(form, options = {}) {
  for (const name of ['start', 'end']) {
    const native = form.elements[name];
    if (native?.type === 'datetime-local') wireDate(native, { ...options, prefillMonth: !native.value });
  }
  return { sync: (input) => fields.get(input)?.sync() };
}
export function wireDateInputs(host = document) {
  if (host.matches?.('input[type=date],input[type=datetime-local]')) wireDate(host);
  for (const input of host.querySelectorAll?.('input[type=date],input[type=datetime-local]') || [])
    wireDate(input);
}
export function observeDateInputs(host = document) {
  wireDateInputs(host);
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes) if (node.nodeType === 1) wireDateInputs(node);
  });
  observer.observe(host, { childList: true, subtree: true });
  return () => observer.disconnect();
}
