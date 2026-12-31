import {
  DASHBOARD_GRID,
  DASHBOARD_PRESETS,
  DASHBOARD_WIDTHS,
  dashboardGridSlots,
  dashboardSpan,
  moveDashboardItem,
} from '../src/dashboard-layout.mjs';

const columnsFor = (width, thirds) => (width >= 760 ? (thirds ? 12 : 4) : width >= 488 ? 2 : 1);
const fractional = (span) => !Number.isInteger(Number(span));
const gridColumns = (grid, extra) =>
  columnsFor(
    grid.clientWidth,
    fractional(extra ?? 2) ||
      [...grid.children].some((el) => el.dataset.span && fractional(el.dataset.span)),
  );
const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
const sizeHeight = (value) =>
  clamp(
    Math.round(value / DASHBOARD_GRID.heightStep) * DASHBOARD_GRID.heightStep,
    DASHBOARD_GRID.minHeight,
    DASHBOARD_GRID.maxHeight,
  );
const resizedHeight = (card, current, change) =>
  Math.abs(change) < 4 || (change < 0 && current < DASHBOARD_GRID.minHeight)
    ? card.height
    : sizeHeight(current + change);

export function mountDashboardGrid(grid) {
  const elements = [...grid.querySelectorAll('[data-day-card]')];
  const workspace = grid.closest('#workspace'),
    heading = workspace?.querySelector('.dashboard-heading');
  const tray = grid.parentElement.querySelector('.day-editor-tray');
  const items = () =>
    elements.map((el) => ({
      id: el.dataset.dayCard,
      span: Number(el.dataset.span),
      height: el.offsetHeight,
    }));
  let frame = 0,
    measuredColumns = 0;
  function layout() {
    onScroll();
    const width = grid.getBoundingClientRect().width,
      columns = gridColumns(grid);
    if (!width) return;
    grid.style.setProperty('--day-columns', columns);
    if (measuredColumns !== columns) {
      // Give each card its final width before measuring its wrapped content.
      for (const el of elements)
        el.style.gridColumn = '1 / span ' + dashboardSpan(Number(el.dataset.span), columns);
      measuredColumns = columns;
    }
    if (tray && heading) {
      tray.style.setProperty('--day-editor-top', heading.offsetHeight + 'px');
      tray.style.setProperty(
        '--day-editor-room',
        Math.max(240, workspace.clientHeight - heading.offsetHeight - 62) + 'px',
      );
    }
    const preview = tray?.querySelector('[data-day-preview]');
    const preset = preview && DASHBOARD_PRESETS[preview.dataset.preset];
    if (preset) {
      const stage = preview.parentElement,
        { gap } = DASHBOARD_GRID,
        cols = gridColumns(grid, preset.span);
      const span = dashboardSpan(preset.span, cols),
        sample = preview.firstElementChild;
      const natural = (span * (width + gap)) / cols - gap;
      sample.style.width = natural + 'px';
      const height = preset.height || sample.offsetHeight;
      const scale = Math.min(
        (stage.clientWidth - 16) / width,
        (stage.clientHeight - 14) / Math.max(264, height),
      );
      preview.style.width = Math.round(natural * scale) + 'px';
      preview.style.height = Math.round(height * scale) + 'px';
      preview.dataset.height = height;
      sample.style.transform = 'scale(' + scale + ')';
    }
    const placements = dashboardGridSlots(items(), columns, width);
    for (const [index, slot] of placements.entries()) {
      const el = elements[index];
      el.style.gridColumn = slot.column + 1 + ' / span ' + slot.span;
      el.style.gridRow = slot.row + 1 + ' / span ' + slot.rows;
    }
  }
  const onScroll = () => {
    workspace?.classList.toggle('day-scrolled', workspace.scrollTop > 6);
  };
  onScroll();
  workspace?.addEventListener('scroll', onScroll, { passive: true });
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  });
  observer.observe(grid);
  if (tray && heading) {
    observer.observe(heading);
    observer.observe(workspace);
    const stage = tray.querySelector('.day-gallery-stage');
    if (stage) observer.observe(stage);
  }
  for (const el of elements) observer.observe(el);
  layout();
  return {
    items,
    abort() {
      workspace?.removeEventListener('scroll', onScroll);
      observer.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}

function insertion(order, id, target, after) {
  if (target === id) return order;
  if (target && order.some((entry) => entry.id === target))
    return moveDashboardItem(order, id, target, after);
  return order.some((entry) => entry.id === id)
    ? [...order.filter((entry) => entry.id !== id), order.find((entry) => entry.id === id)]
    : order;
}

function dropTarget(x, y, rect, rows, source) {
  const ordered = rows.filter((row) => row.id !== source);
  if (!ordered.length) return { target: null, after: true };
  const direct = ordered.find(
    (row) => x >= row.left && x <= row.left + row.width && y >= row.top && y <= row.top + row.height,
  );
  if (direct) return { target: direct.id, after: y >= direct.top + direct.height / 2 };
  if (y >= rect.height - DASHBOARD_GRID.gap) return { target: null, after: true };
  const distance = (row) =>
    Math.hypot(
      Math.max(row.left - x, 0, x - row.left - row.width),
      Math.max(row.top - y, 0, y - row.top - row.height),
    );
  const nearest = ordered.reduce((best, row) => (distance(row) < distance(best) ? row : best));
  return { target: nearest.id, after: y >= nearest.top + nearest.height / 2 };
}

function snapSpan(width, original, columns, track) {
  if (columns === 1) return original;
  const actual = clamp(
    Math.round((width + DASHBOARD_GRID.gap) / (track + DASHBOARD_GRID.gap)),
    1,
    columns,
  );
  if (actual === dashboardSpan(original, columns)) return original;
  const fraction = (actual * DASHBOARD_GRID.columns) / columns;
  return DASHBOARD_WIDTHS.map(([value]) => value).reduce((a, b) =>
    Math.abs(b - fraction) < Math.abs(a - fraction) ? b : a,
  );
}

function naturalHeight(grid, job, width) {
  if (Math.abs(width - job.bounds.width) < 1) return job.bounds.height;
  if (!job.heights.has(width)) {
    const sample = job.source.cloneNode(true);
    sample.inert = true;
    sample.setAttribute('aria-hidden', 'true');
    Object.assign(sample.style, {
      position: 'absolute',
      visibility: 'hidden',
      width: width + 'px',
      gridArea: 'auto',
      inset: '0 auto auto 0',
    });
    grid.append(sample);
    job.heights.set(width, sample.offsetHeight);
    sample.remove();
  }
  return job.heights.get(width);
}

// Moving the pointer draws one outline. The unchanged canvas stays readable
// throughout a gesture, and the same proposed placement is committed once.
export function bindDashboardGestures({ surface, grid, items, cardById, onCommit }) {
  const lifetime = new AbortController(),
    { signal } = lifetime;
  const scroller = surface.closest('#workspace');
  let active = null,
    frame = 0;

  const paint = (preview, slot, label) => {
    const values = { left: slot.left, top: slot.top, width: slot.width, height: slot.height };
    for (const [key, value] of Object.entries(values)) preview.style[key] = value + 'px';
    preview.textContent = label;
    preview.hidden = false;
  };

  function finish({ commit = false } = {}) {
    const job = active;
    if (!job) return;
    active = null;
    cancelAnimationFrame(frame);
    frame = 0;
    job.preview.remove();
    job.source?.classList.remove('day-gesture-source');
    surface.classList.remove('day-gesturing');
    if (surface.hasPointerCapture(job.pointer)) surface.releasePointerCapture(job.pointer);
    if (job.moved) {
      const suppress = (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      };
      surface.addEventListener('click', suppress, { capture: true, once: true, signal });
      setTimeout(() => surface.removeEventListener('click', suppress, true), 0);
    }
    if (commit && job.result) onCommit(job.result);
  }

  function animate() {
    if (!active) return;
    const job = active,
      { x, y } = job.pointerPosition;
    const rect = grid.getBoundingClientRect(),
      columns = gridColumns(grid, job.card.span);
    const track = (rect.width - (columns - 1) * DASHBOARD_GRID.gap) / columns;
    const rows = items(),
      base = job.gallery
        ? { ...job.card, height: job.card.height || Number(job.gallery.dataset.height) || 192 }
        : rows.find((row) => row.id === job.id);
    if (!base) {
      finish();
      return;
    }
    if (job.type === 'resize') {
      const dx = (x - job.startX) * job.side,
        dy = y - job.startY;
      const span = snapSpan(job.bounds.width + dx, job.card.span, columns, track),
        tracks = dashboardSpan(span, columns);
      const changes = {
        span,
        height: resizedHeight(
          job.card,
          job.bounds.height,
          span !== job.card.span && Math.abs(dy) < 10 ? 0 : dy,
        ),
      };
      const height =
        changes.height ||
        naturalHeight(grid, job, tracks * (track + DASHBOARD_GRID.gap) - DASHBOARD_GRID.gap);
      const slots = dashboardGridSlots(
        rows.map((row) => (row.id === job.id ? { ...row, ...changes, height } : row)),
        columns,
        rect.width,
      );
      const slot = slots.find((row) => row.id === job.id);
      paint(job.preview, slot, Math.round(slot.width) + ' × ' + Math.round(slot.height));
      job.result =
        changes.span === job.card.span && changes.height === job.card.height
          ? null
          : { id: job.id, changes };
      return;
    }

    const bottom = Math.max(rect.height, 30);
    const within =
      x >= rect.left - 10 && x <= rect.right + 10 && y >= rect.top - 16 && y <= rect.top + bottom + 64;
    if (!within) {
      job.preview.hidden = true;
      job.result = null;
      return;
    }
    const slots = dashboardGridSlots(rows, columns, rect.width);
    const candidate = dropTarget(x - rect.left, y - rect.top, rect, slots, job.id);
    const provisional =
      job.gallery && !rows.some((row) => row.id === job.id)
        ? [...rows, base]
        : rows.map((row) => (row.id === job.id && job.gallery ? base : row));
    const result = insertion(provisional, job.id, candidate.target, candidate.after);
    const slot = dashboardGridSlots(result, columns, rect.width).find((row) => row.id === job.id);
    paint(job.preview, slot, job.label);
    job.result = {
      id: job.id,
      ...candidate,
      changes: job.gallery ? { ...job.card, visible: true } : null,
    };
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      animate();
    });
  }

  surface.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || !event.isPrimary || active) return;
      const grip = event.target.closest('[data-day-resize]');
      const gallery = event.target.closest('[data-day-preview]');
      const source = event.target.closest('[data-day-card]');
      if (
        !grip &&
        !gallery &&
        (!source ||
          event.target.closest(
            'button,select,input,label,summary,.day-widget-options,.day-widget-content:not([inert])',
          ))
      )
        return;
      if (!grip && !gallery && source.dataset.optionsOpen === 'true') return;
      const id = grip?.dataset.dayResize || gallery?.dataset.dayPreview || source?.dataset.dayCard;
      const original = cardById(id);
      if (!original || (grip && source.dataset.optionsOpen === 'true')) return;
      const preset = gallery ? DASHBOARD_PRESETS[gallery.dataset.preset] : null;
      const card = preset ? { ...original, ...preset } : original;
      const preview = document.createElement('div');
      preview.className = 'day-gesture-preview';
      preview.setAttribute('aria-hidden', 'true');
      preview.hidden = true;
      grid.append(preview);
      active = {
        id,
        card,
        preview,
        source,
        gallery,
        type: grip ? 'resize' : 'move',
        side: grip?.dataset.edge === 'left' ? -1 : 1,
        pointer: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        pointerPosition: { x: event.clientX, y: event.clientY },
        bounds: source?.getBoundingClientRect(),
        heights: new Map(),
        label: source?.querySelector('h3')?.textContent || gallery?.dataset.label || 'Віджет',
        moved: false,
        result: null,
      };
    },
    { signal },
  );

  window.addEventListener(
    'pointermove',
    (event) => {
      const job = active;
      if (!job || event.pointerId !== job.pointer) return;
      job.pointerPosition = { x: event.clientX, y: event.clientY };
      if (!job.moved) {
        if (Math.hypot(event.clientX - job.startX, event.clientY - job.startY) < 5) return;
        job.moved = true;
        surface.setPointerCapture(job.pointer);
        surface.classList.add('day-gesturing');
        job.source?.classList.add('day-gesture-source');
      }
      event.preventDefault();
      if (scroller) {
        const rect = scroller.getBoundingClientRect();
        if (event.clientY < rect.top + 35) scroller.scrollTop -= 18;
        else if (event.clientY > rect.bottom - 40) scroller.scrollTop += 18;
      }
      schedule();
    },
    { signal, passive: false },
  );
  window.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerId !== active?.pointer) return;
      if (active.moved) {
        active.pointerPosition = { x: event.clientX, y: event.clientY };
        animate();
      }
      finish({ commit: true });
    },
    { signal },
  );
  surface.addEventListener(
    'lostpointercapture',
    (event) => {
      if (event.target === surface && event.pointerId === active?.pointer) finish();
    },
    { signal },
  );
  window.addEventListener('pointercancel', () => finish(), { signal });
  window.addEventListener('blur', () => finish(), { signal });
  window.addEventListener(
    'keydown',
    (event) => {
      if (active && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finish();
      }
    },
    { signal, capture: true },
  );

  surface.addEventListener(
    'keydown',
    (event) => {
      const grip = event.target.closest('[data-day-resize]');
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!grip || !Object.hasOwn(directions, event.key)) return;
      const card = cardById(grip.dataset.dayResize);
      if (!card) return;
      event.preventDefault();
      const [horizontal, vertical] = directions[event.key],
        element = grip.closest('[data-day-card]');
      const side = grip.dataset.edge === 'left' ? -1 : 1;
      onCommit({
        id: card.id,
        changes: {
          span: horizontal
            ? clamp(
                (horizontal * side > 0 ? Math.floor(card.span) : Math.ceil(card.span)) +
                  horizontal * side,
                1,
                DASHBOARD_GRID.columns,
              )
            : card.span,
          height: resizedHeight(card, element.offsetHeight, vertical * DASHBOARD_GRID.heightStep),
        },
        focus: `[data-day-resize="${CSS.escape(card.id)}"][data-edge="${grip.dataset.edge}"]`,
      });
    },
    { signal },
  );
  return () => {
    finish();
    lifetime.abort();
  };
}
