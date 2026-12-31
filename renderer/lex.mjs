import { LEX_NAME, LEX_THEMES, LEX_THEME_PRICE, LEX_DAILY_LIMIT } from '../src/lex.mjs';
const mark = `<svg class="lex-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><circle class="lex-orbit" cx="20" cy="20" r="17"/><circle class="lex-inner" cx="20" cy="20" r="12"/><path class="lex-rune" d="M16 12v16h10M13 24l13-9"/><circle class="lex-star" cx="32" cy="9" r="2"/></svg>`;
const label = (kind) =>
  ({
    welcome: 'Стартовий кредит',
    earned: 'Нараховано',
    theme: 'Оформлення',
    corrected: 'Корекція',
    restored: 'Відновлено',
  })[kind] || 'LEXсики';
export function createLexUI({ getState, esc, icon, command, onMarket, beforeOpen = () => {} }) {
  let open = false,
    owner = '',
    pending = false,
    closeTimer,
    infoAnchor = null;
  const data = () =>
    getState()?.lex || { balance: 0, theme: 'blue', revision: 0, earnedToday: 0, history: [] };
  const theme = () => LEX_THEMES.find((t) => t.id === data().theme) || LEX_THEMES[0];
  function applyTheme() {
    if (!getState()) return;
    const t = theme(),
      style = document.documentElement.style;
    for (const [key, value] of Object.entries({
      '--blue': t.accent,
      '--brand': t.accent,
      '--blue-hover': t.hover,
      '--soft': t.soft,
      '--brand-soft': t.soft,
      '--nav': t.nav,
      '--nav-satin': t.satin,
      '--nav-focus': t.focus,
      '--personal-accent': t.id === 'blue' ? '#075caf' : t.accent,
      '--personal-hover': t.hover,
      '--personal-soft': t.soft,
      '--nav-hover': t.satin,
    }))
      style.setProperty(key, value);
    document.documentElement.dataset.lexTheme = t.id;
  }
  function history(rows, compact = false) {
    return rows.length
      ? `<ol class="lex-history">${rows.map((e) => `<li><span><strong>${esc(e.label || label(e.kind))}</strong><small>${new Date(e.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })} · ${esc(label(e.kind))}</small></span><b class="${e.amount > 0 ? 'lex-positive' : ''}">${e.amount > 0 ? '+' : ''}${e.amount}</b></li>`).join('')}</ol>`
      : `<div class="lex-empty">${compact ? 'Нові нарахування з’являться тут.' : 'Перші LEXсики з’являться після корисних дій у CRM.'}</div>`;
  }
  function infoButton(place) {
    return `<button type="button" class="lex-info-button" data-action="lex-info" data-place="${place}" aria-label="Про LEXсики" aria-haspopup="dialog" aria-expanded="false"><span class="lex-info-i" aria-hidden="true">i</span></button>`;
  }
  function closeInfo(restore = false) {
    document.getElementById('lex-info-popup')?.remove();
    infoAnchor?.setAttribute('aria-expanded', 'false');
    if (restore && infoAnchor?.isConnected) infoAnchor.focus({ preventScroll: true });
    infoAnchor = null;
  }
  function showInfo(anchor) {
    if (infoAnchor === anchor) {
      closeInfo(true);
      return;
    }
    closeInfo();
    infoAnchor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    const popup = document.createElement('section');
    popup.id = 'lex-info-popup';
    popup.className = 'lex-info-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-modal', 'false');
    popup.setAttribute('aria-label', 'Про LEXсики');
    popup.innerHTML = `<div class="lex-info-heading"><div><span class="lex-eyebrow">Особистий простір</span><h2>Про LEXсики</h2></div><button type="button" class="icon-btn" data-action="lex-info-close" aria-label="Закрити інформацію">${icon('close')}</button></div><div class="lex-info-credit"><strong>+10</strong><span>Стартові LEXсики<small>Одноразово для кожного користувача</small></span></div><dl class="lex-info-rules"><div><dt>+1</dt><dd>Новий запис або змістовна зміна. Повторні правки цього запису за день не додають балів.</dd></div><div><dt>+2</dt><dd>Виконання свого завдання. Скасування та повторне виконання коригують попереднє нарахування.</dd></div><div><dt>10 / день</dt><dd>Межа за активність. Стартові 10 балів до неї не входять.</dd></div><div><dt>20</dt><dd>Кожна платна зміна кольору. Повернення до синього завжди безкоштовне.</dd></div></dl><p>Імпорт, перегляд і збереження особистих нотаток не додають балів.</p><p class="lex-info-foot">Баланс та оформлення особисті й зберігаються у профілі. LEXсики не є оцінкою якості роботи.</p>`;
    document.getElementById('overlay-root').append(popup);
    const r = anchor.getBoundingClientRect(),
      width = Math.min(340, innerWidth - 24);
    popup.style.width = width + 'px';
    popup.style.left = Math.max(12, Math.min(r.right - width, innerWidth - width - 12)) + 'px';
    popup.style.top =
      Math.max(12, Math.min(r.bottom + 10, innerHeight - popup.offsetHeight - 12)) + 'px';
    popup.querySelector('button')?.focus({ preventScroll: true });
  }
  function panel() {
    const x = data(),
      remaining = Math.max(0, LEX_DAILY_LIMIT - x.earnedToday);
    return `<section id="lex-popover" class="lex-popover" role="region" aria-label="Мої LEXсики" ${open ? '' : 'hidden'}><div class="lex-popover-top"><span class="lex-eyebrow">Особистий простір</span>${infoButton('balance')}</div><div class="lex-balance-art"><i class="lex-spark one"></i><i class="lex-spark two"></i><i class="lex-spark three"></i><i class="lex-spark four"></i><i class="lex-spark five"></i><i class="lex-spark six"></i>${mark}<strong>${x.balance}</strong><span>${LEX_NAME}</span></div><div class="lex-daily"><span>Сьогодні <b>${x.earnedToday} / ${LEX_DAILY_LIMIT}</b></span><span>${remaining ? 'Ще до ' + remaining : 'Денну межу досягнуто'}</span><span class="lex-progress"><i style="width:${Math.min(100, (x.earnedToday / LEX_DAILY_LIMIT) * 100)}%"></i></span></div><button type="button" class="lex-market-link" data-action="lex-market"><span>${icon('market')}Перейти до маркету</span>${icon('arrow-right')}</button><div class="lex-recent"><span class="lex-eyebrow">Останні операції</span>${history(x.history.slice(0, 3), true)}</div></section>`;
  }
  function markup() {
    return `<div class="lex-center"><button id="lex-button" type="button" class="lex-button" data-action="lex-toggle" aria-expanded="${open}" aria-controls="lex-popover" aria-label="${LEX_NAME} · баланс ${data().balance}">${mark}<span>${LEX_NAME}</span><b>${data().balance}</b></button>${panel()}</div>`;
  }
  function preview(t) {
    return `<div class="lex-product-preview" style="--offer-accent:${t.accent};--offer-soft:${t.soft};--offer-nav:${t.nav}"><div class="lex-preview-window"><div class="lex-preview-nav"><i></i><i></i><i></i></div><div class="lex-preview-main"><div class="lex-preview-search"></div><div class="lex-preview-heading"><i></i><b></b></div><div class="lex-preview-columns"><div><i></i><i></i><i></i></div><div><b></b><i></i></div></div></div></div><span class="lex-product-swatch"></span></div>`;
  }
  function market() {
    const x = data(),
      readOnly = false;
    return `<div class="page-head lex-market-head"><div><span class="lex-eyebrow">Ваш робочий простір · ваш стиль</span><h1>Маркет</h1><div class="subtitle">Маленькі зміни, які роблять щоденну роботу приємнішою.</div></div><div class="lex-market-controls">${infoButton('market')}<div class="lex-wallet">${mark}<span><small>Мої ${LEX_NAME}</small><strong>${x.balance}</strong></span></div></div></div><section class="lex-catalog" aria-label="Оформлення робочого простору"><div class="lex-catalog-heading"><div><h2>Оформлення робочого простору</h2><p>Біла основа та знайоме розташування елементів із вашим акцентом.</p></div><span>Колекція 01</span></div><div class="lex-products">${LEX_THEMES.map(
      (t) => {
        const active = t.id === x.theme,
          free = t.id === 'blue',
          missing = Math.max(0, LEX_THEME_PRICE - x.balance);
        return `<article class="lex-product ${active ? 'is-current' : ''}">${preview(t)}<div class="lex-product-info"><div class="lex-product-kind"><span>Колірна тема</span>${active ? '<span class="lex-current-badge">' + icon('check') + 'Обрано</span>' : ''}</div><h3>${esc(t.name)}</h3><p>${esc(t.description)}</p><div class="lex-product-footer"><div class="lex-price">${free ? '<strong>Безкоштовно</strong>' : `<strong>${LEX_THEME_PRICE}</strong><span>${LEX_NAME}</span>`}</div><button type="button" class="btn ${!active && (free || !missing) ? 'primary' : ''}" data-action="lex-theme" data-theme="${t.id}" ${active || readOnly || (!free && missing) ? 'disabled' : ''}>${active ? 'Ваше оформлення' : readOnly ? 'Оновіть CRM' : free ? 'Повернути' : missing ? 'Ще ' + missing : 'Обрати'}</button></div></div></article>`;
      },
    ).join(
      '',
    )}</div><div class="lex-market-status" role="status" id="lex-market-status"></div></section><div class="lex-market-bottom"><section class="lex-market-history"><h2>Історія LEXсиків</h2>${history(x.history.slice(0, 20))}</section></div>`;
  }
  function close(restore = false) {
    if (!open) return;
    open = false;
    const el = document.getElementById('lex-popover');
    document.getElementById('lex-button')?.setAttribute('aria-expanded', 'false');
    if (el) {
      el.classList.remove('is-entering');
      el.classList.add('is-leaving');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (!open && el.isConnected) {
          el.hidden = true;
          el.classList.remove('is-leaving');
        }
      }, 180);
    }
    if (restore) document.getElementById('lex-button')?.focus({ preventScroll: true });
  }
  function update() {
    if (!getState()) return;
    applyTheme();
    const host = document.querySelector('.lex-center');
    if (host) host.outerHTML = markup();
  }
  function wire() {
    closeInfo();
    const id = getState()?.actor.id;
    if (owner !== id) {
      owner = id;
      open = false;
    }
    update();
  }
  async function handle(action, d, element) {
    if (!action.startsWith('lex-')) return false;
    if (action === 'lex-info') {
      showInfo(element);
      return true;
    }
    if (action === 'lex-info-close') {
      closeInfo(true);
      return true;
    }
    if (action === 'lex-toggle') {
      if (open) close(true);
      else {
        beforeOpen();
        clearTimeout(closeTimer);
        open = true;
        update();
        document.getElementById('lex-popover')?.classList.add('is-entering');
      }
      return true;
    }
    if (action === 'lex-market') {
      close();
      await onMarket();
      return true;
    }
    if (action === 'lex-theme') {
      if (pending) return true;
      pending = true;
      element.disabled = true;
      const focusTheme = d.theme;
      try {
        await command({ type: 'lexTheme', data: { theme: focusTheme, revision: data().revision } });
        applyTheme();
        const workspace = document.getElementById('workspace');
        workspace.innerHTML = market();
        const status = document.getElementById('lex-market-status');
        status.textContent = 'Оформлення «' + theme().name + '» застосовано.';
        workspace
          .querySelector('[data-theme="' + CSS.escape(focusTheme) + '"]')
          ?.closest('.lex-product')
          ?.classList.add('just-selected');
      } catch (e) {
        const status = document.getElementById('lex-market-status');
        if (status) status.textContent = e.message;
        element.disabled = false;
      } finally {
        pending = false;
      }
      return true;
    }
    return true;
  }
  document.addEventListener('click', (e) => {
    if (infoAnchor && !e.target.closest('.lex-info-popup,.lex-info-button')) closeInfo();
    if (open && !e.target.closest('.lex-center,.lex-info-popup')) close();
  });
  document.addEventListener('focusin', (e) => {
    if (infoAnchor && !e.target.closest('.lex-info-popup,.lex-info-button')) closeInfo();
    if (open && !e.target.closest('.lex-center,.lex-info-popup')) close();
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (infoAnchor && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeInfo(true);
        return;
      }
      if (open && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close(true);
      }
      if (open && e.key === 'ArrowDown' && e.target.id === 'lex-button') {
        e.preventDefault();
        document.querySelector('.lex-market-link')?.focus();
      }
    },
    true,
  );
  window.addEventListener('resize', () => closeInfo());
  return {
    markup,
    market,
    wire,
    update,
    applyTheme,
    handle,
    close,
    reset() {
      closeInfo();
      close();
      clearTimeout(closeTimer);
      owner = '';
      open = false;
      pending = false;
      document.querySelector('.lex-center')?.remove();
      for (const key of [
        '--blue',
        '--brand',
        '--blue-hover',
        '--soft',
        '--brand-soft',
        '--nav',
        '--nav-satin',
        '--nav-focus',
        '--personal-accent',
        '--personal-hover',
        '--personal-soft',
        '--nav-hover',
      ])
        document.documentElement.style.removeProperty(key);
      delete document.documentElement.dataset.lexTheme;
    },
  };
}
