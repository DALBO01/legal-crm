// A temporary calendar effect. The animation only uses screen geometry.
// It never reads case details, writes records or silences reminders.
const symbol = `<svg class="rose-mark" viewBox="0 0 34 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
 <path d="M2 8 5 2.5Q6 1 8 3M32 8l-3-5.5Q28 1 26 3M14 10q3-3 6 0" stroke-linecap="round"/>
 <path d="M1.5 8.2Q6 6 14.5 8.6Q14 17.2 8 17.2Q2 17.3 1.5 8.2ZM32.5 8.2Q28 6 19.5 8.6Q20 17.2 26 17.2Q32 17.3 32.5 8.2Z" fill="currentColor" fill-opacity=".18"/>
</svg>`;
const sparkle = '<path d="M0-12Q.8-1.5 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12" fill="#fffbe8"/>';
const palm = `<g id="rose-palm" fill="currentColor">
 <path d="M-4 88Q5 54-3 0Q11 34 4 88Z"/>
 <path d="M0 1Q-12-30-48-20Q-30-21-19-10L-18-13L-15-7Z M0 1Q-35-10-50 18Q-40 10-32 10L-27 6L-28 9Z
 M0 0Q-29 4-23 35Q-18 18-12 14V10L-10 12Z M0 0Q5-36 41-32Q25-28 20-19L16-19L16-16Z
 M0 0Q23-23 48 0Q36-4 27-1L24-4L23-1Z M0 0Q28-3 31 27Q22 16 15 14L12 9L12 12Z M0 2Q-20-17-12-36Q-11-21-6-19L-6-16L-3-18Z"/>
</g>`;
const lens =
  'M55 59C103 44 214 51 247 73C257 81 248 127 229 164C212 197 187 211 142 211C91 211 66 195 52 149C40 110 36 68 55 59Z';
const mirror = 'translate(560 0) scale(-1 1)';
const glasses = `<svg class="rose-frame" viewBox="0 0 560 252" aria-hidden="true">
 <defs>
  <linearGradient id="rose-rim" x1=".2" y1="0" x2=".27" y2="1">
   <stop stop-color="#fff6ed"/><stop offset=".065" stop-color="#ff9dad"/><stop offset=".18" stop-color="#e53375"/>
   <stop offset=".42" stop-color="#ad124d"/><stop offset=".77" stop-color="#ff6e95"/><stop offset=".94" stop-color="#f8296a"/><stop offset="1" stop-color="#811145"/>
  </linearGradient>
  <linearGradient id="rose-sky" x1="0" y1="0" x2="0" y2="1">
   <stop stop-color="#46205c"/><stop offset=".24" stop-color="#bf3b83"/><stop offset=".52" stop-color="#ff816a"/>
   <stop offset=".63" stop-color="#ffdf89"/><stop offset=".64" stop-color="#ff887d"/><stop offset=".8" stop-color="#b3326e"/><stop offset="1" stop-color="#391948"/>
  </linearGradient>
  <linearGradient id="rose-shine" x2=".82" y2=".36">
   <stop stop-color="#ffedfc" stop-opacity="0"/><stop offset=".42" stop-color="#fffdf0" stop-opacity=".57"/>
   <stop offset=".54" stop-color="#fff1df" stop-opacity=".16"/><stop offset=".72" stop-color="#ffe3e5" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="rose-solar"><stop stop-color="#fff8a6"/><stop offset=".22" stop-color="#ffe476" stop-opacity=".8"/><stop offset="1" stop-color="#ff803b" stop-opacity="0"/></radialGradient>
  <clipPath id="rose-lenses"><path d="${lens}"/><path transform="${mirror}" d="${lens}"/></clipPath>
  ${palm}
  <g id="rose-rim-side">
   <path d="${lens}" stroke="#721242" stroke-width="34" fill="#7c1c50"/>
   <path d="${lens}" transform="translate(0 -4)" stroke="url(#rose-rim)" stroke-width="30" fill="none"/>
   <path d="${lens}" stroke="#ffd6b5" stroke-opacity=".89" stroke-width="3.6" fill="none"/>
   <path d="M23 79Q19 54 31 49Q116 22 243 55Q256 58 263 67" stroke="#fff2e6" stroke-opacity=".85" stroke-width="3" fill="none" stroke-linecap="round"/>
   <path d="M22 54Q10 53 10 61V82Q10 87 26 89L37 58Z" fill="url(#rose-rim)"/>
   <rect x="16" y="64" width="16" height="5" rx="2.5" fill="#fff6cf"/>
   <path d="M69 193Q119 244 203 207" fill="none" stroke="#ffb7c6" stroke-width="2.8" stroke-linecap="round"/>
  </g>
 </defs>
 <g fill="none" stroke-linecap="round">
  <path d="M22 66Q143 94 233 132M538 66Q409 93 328 132" stroke="#99134f" stroke-width="15"/>
  <path d="M246 85Q280 65 314 85" stroke="#870e3d" stroke-width="25"/>
  <path d="M245 79Q280 59 315 79" stroke="url(#rose-rim)" stroke-width="19"/>
  <path d="M252 66Q280 51 308 66" stroke="#fff4e6" stroke-width="3"/>
 </g>
 <use href="#rose-rim-side"/><use href="#rose-rim-side" transform="${mirror}"/>
 <g clip-path="url(#rose-lenses)">
  <rect x="25" y="44" width="510" height="170" fill="url(#rose-sky)"/>
  <g class="rose-sun"><circle cx="177" cy="129" r="97" fill="url(#rose-solar)"/><circle cx="177" cy="129" r="29" fill="#fff6b5"/></g>
  <path d="M15 148H555V221H15Z" fill="#b53376" opacity=".44"/>
  <path d="M22 149Q80 131 135 148L144 151H22M296 151Q357 116 413 148Q484 135 524 146V154Z" fill="#6f205d" opacity=".67"/>
  <g class="rose-surf" fill="none" stroke-linecap="round">
   <path d="M23 151H523M121 155H203M357 157H405M144 161H210M226 164H319M111 170H155M382 171H464M172 181H215M100 190H127M316 195H399" stroke="#ffb579" stroke-width="2.5"/>
   <path d="M146 151H206M155 156H191M164 163H194M153 169H184M168 175H187M171 183H181" stroke="#fff6be" stroke-width="3"/>
  </g>
  <g color="#39183f">
   <path d="M0 145Q65 138 111 171L51 188H0M390 190Q448 156 534 156V238H347Z" fill="currentColor"/>
   <use href="#rose-palm" transform="translate(80 83) rotate(8) scale(.89)"/>
   <use href="#rose-palm" transform="translate(477 77) rotate(12) scale(1.26)"/>
   <use href="#rose-palm" transform="translate(419 107) rotate(-15) scale(.9)"/>
  </g>
  <g class="rose-birds" stroke="#471946" fill="none" stroke-linecap="round" stroke-width="3">
   <path d="M297 94q11-3 16 6q2-10 13-13M335 103q10-3 14 5q2-9 12-11M354 81q8-2 12 4q1-8 9-9"/>
  </g>
  <path d="M52 24H183L84 235H-30ZM368 20H418L308 222H258Z" fill="#fff0f3" opacity=".17"/>
  <g class="rose-glint"><rect x="-255" y="12" width="220" height="240" fill="url(#rose-shine)"/></g>
  <path d="${lens}" fill="none" stroke="#5f1439" stroke-width="6" opacity=".58"/>
  <path d="${lens}" transform="${mirror}" fill="none" stroke="#5f1439" stroke-width="6" opacity=".58"/>
 </g>
 <g transform="translate(70 41) scale(1.75)"><g class="rose-twinkle">${sparkle}</g></g>
 <g transform="translate(486 195) scale(1.45)"><g class="rose-twinkle">${sparkle}</g></g>
</svg>`;

const shore = `<svg class="rose-shore" preserveAspectRatio="none" viewBox="0 0 600 200" aria-hidden="true">
 <path d="M-10 20Q84-16 201 21T403 20T640 15V200H-10Z" fill="#fff3d0" fill-opacity=".58"/>
 <path class="rose-wave" d="M-140 27Q22 71 131 31T362 32T661 34T799 23V200H-140Z" fill="#ffbed0" fill-opacity=".88"/>
 <path class="rose-wave" d="M-100 50Q-30 22 121 63T349 52T701 47V200H-100Z" fill="#fd91ae" fill-opacity=".68"/>
 <path d="M-10 93Q105 59 214 96T453 85T627 98V200H-10Z" fill="#df699f" fill-opacity=".53"/>
 <path d="M-10 116Q108 153 229 118T454 133T635 101V200H-10Z" fill="#b53a80" fill-opacity=".32"/>
 <path d="M-10 158Q88 134 184 163T372 160T618 164V201H-10Z" fill="#8b3777" fill-opacity=".42"/>
</svg>`;
function scene() {
  return `<aside class="rose-scene" aria-label="Рожеві окуляри">
   <div class="rose-horizon" aria-hidden="true"></div>${shore}
   <div class="rose-stars" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => `<i style="left:${(i * 37 + 3) % 100}%;top:${(i * 23 + 6) % 92}%;--i:${i}"></i>`).join('')}</div>
   <div class="rose-postcard">
    <div class="rose-glasses" aria-hidden="true">${glasses}</div>
    <div class="rose-message" role="status">
     <strong>Ваша честь,<br>я на морі!</strong>
     <p>Засідання приховано лише тут.<br>Нагадування працюють.</p>
    </div>
    <button type="button" class="rose-remove" data-action="rose-remove">${symbol} Зняти окуляри</button>
   </div>
  </aside>`;
}

const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function positions(shell) {
  const box = shell.getBoundingClientRect(),
    result = [];
  for (const el of shell.querySelectorAll(
    '.month-chip,.month-more,.timed-event,.calendar-overflow,.day-event-row,.inspector-event-title',
  )) {
    if (result.length >= 28) break;
    const r = el.getBoundingClientRect(),
      { x, y } = center(r);
    if (!r.width || !r.height || x < box.left || x > box.right || y < box.top || y > box.bottom)
      continue;
    if (el.matches('.month-more') && el.parentElement.querySelector('.month-chip')?.offsetWidth)
      continue;
    result.push({
      x: x - box.left,
      y: y - box.top,
      w: Math.min(225, r.width),
      h: Math.min(70, r.height),
      el,
    });
  }
  return result;
}

// A folded sheet banks along a quadratic arc. Returning flights use the same
// keyframes in reverse, ending at the freshly rendered event, even after a sync.
function fly(shell, points, returning) {
  const { width, height } = shell.getBoundingClientRect();
  if (!points.length || !width || !height) return;
  const sky = document.createElement('div');
  sky.className = 'rose-flights';
  sky.setAttribute('aria-hidden', 'true');
  shell.append(sky);
  const animations = [];
  for (const [index, { x, y, w, h, el }] of points.entries()) {
    const towards = x < width * 0.48 ? -1 : 1,
      dx = towards === 1 ? width - x + 110 : -x - 110;
    const rise = height * (0.27 + 0.09 * (index % 4)),
      end = height * (0.12 + ((index * 17) % 72) * 0.01) - y;
    const duration = (returning ? 740 : 1260) + (index % 4) * 52;
    const delay =
      (returning ? 170 : 0) +
      Math.round(180 * (towards === 1 ? x / width : 1 - x / width)) +
      (index % 4) * 37;
    const size = 0.72 + (index % 4) * 0.14;
    const plane = document.createElement('div');
    plane.className = 'rose-plane';
    plane.innerHTML =
      '<i class="rose-sheet"></i><i class="rose-fold"></i><i class="rose-wing"></i><i class="rose-wing"></i>';
    const at = (u, v, angle, s) =>
      `translate3d(${u}px,${v}px,0) rotate(${angle}deg) scale(${towards * s},${s})`;
    const frames = [
      { offset: 0, transform: `translate(${x}px,${y}px) scale(${(towards * w) / 64},${h / 42})` },
      { offset: 0.17, transform: at(x, y - 8, -6 * towards, 1.05 * size) },
    ];
    for (let j = 0; j <= 22; j++) {
      const f = j / 22,
        t = f * f * 0.62 + 0.38 * f;
      const angle =
        (Math.atan2(towards * (2 * t * end - 2 * (1 - 2 * t) * rise), Math.abs(dx)) * 180) / Math.PI;
      frames.push({
        offset: 0.33 + f * 0.67,
        transform: at(
          x + t * dx,
          y - 12 - 2 * t * (1 - t) * rise + t * t * end,
          angle,
          size * (1 - 0.53 * t),
        ),
      });
    }
    const timing = { duration, delay, direction: returning ? 'reverse' : 'normal', fill: 'both' };
    sky.append(plane);
    animations.push(plane.animate(frames, timing));
    const square = 'polygon(0% 0%,100% 0%,100% 100%,0% 100%)';
    for (const [i, shape] of [
      'polygon(0% 0%,100% 50%,0% 100%,18% 51%)',
      'polygon(20% 52%,100% 50%,29% 98%,25% 57%)',
      'polygon(0% 0%,100% 50%,100% 50%,20% 47%)',
      'polygon(29% 59%,100% 50%,100% 50%,0% 100%)',
    ].entries()) {
      plane.children[i].animate(
        [
          { clipPath: square, opacity: i ? 0 : 1 },
          { offset: 0.13, clipPath: square, opacity: i ? 0 : 1 },
          { offset: 0.32, clipPath: shape, opacity: 1 },
          { offset: 1, clipPath: shape, opacity: 1 },
        ],
        timing,
      );
    }
    if (returning)
      el.animate(
        [
          { opacity: 0, transform: 'scale(.75)' },
          { opacity: 1, transform: 'scale(1.045)', offset: 0.65 },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 240, delay: delay + duration - 70, fill: 'backwards' },
      );
  }
  Promise.allSettled(animations.map((a) => a.finished)).then(() => sky.remove());
}

function arrive(shell, origin, points) {
  const stage = shell.querySelector('.rose-scene'),
    frame = stage.querySelector('.rose-glasses');
  const box = shell.getBoundingClientRect(),
    rail = stage.getBoundingClientRect().width;
  const travel = { duration: 3680, easing: 'linear' };
  stage.classList.add('rose-arriving');
  stage.animate(
    [
      { width: '100%', offset: 0 },
      { width: '100%', offset: 0.76, easing: 'cubic-bezier(.32,.02,.16,1)' },
      { width: rail + 'px' },
    ],
    travel,
  );
  const x = origin.x - box.left,
    y = origin.y - box.top;
  stage.animate(
    [
      { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.1 },
      {
        clipPath: `circle(${Math.hypot(box.width, box.height + Math.abs(y))}px at ${x}px ${y}px)`,
        opacity: 1,
      },
    ],
    { duration: 1120, easing: 'cubic-bezier(.45,.03,.22,1)', fill: 'backwards' },
  );
  const middle = center(frame.getBoundingClientRect());
  const transform = `translate3d(${origin.x - middle.x}px,${origin.y - middle.y}px,0) rotate(22deg) scale(.09)`;
  frame.animate(
    [
      { transform, opacity: 0.6 },
      { transform: 'translate3d(-3%,8%,0) rotate(-11deg) scale(1.12)', opacity: 1, offset: 0.6 },
      { transform: 'translateY(-4%) rotate(3deg) scale(.97)', offset: 0.83 },
      { transform: 'none' },
    ],
    { duration: 1130, delay: 70, easing: 'cubic-bezier(.23,.56,.45,1)', fill: 'backwards' },
  );
  for (const [index, node] of [
    ...stage.querySelectorAll('.rose-message strong,.rose-message p,.rose-remove'),
  ].entries()) {
    node.animate(
      [
        { opacity: 0, transform: 'translateY(24px) scale(.94)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: 460,
        delay: 810 + 125 * index,
        easing: 'cubic-bezier(.17,.84,.31,1)',
        fill: 'backwards',
      },
    );
  }
  fly(shell, points, false);
}

function depart(shell, origin, stage, before, from) {
  stage.classList.remove('rose-arriving');
  stage.classList.add('rose-leaving');
  stage.inert = true;
  stage.setAttribute('aria-hidden', 'true');
  stage.style.width = before.width + 'px';
  shell.append(stage);
  const exit = stage.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(12%)' }], {
    delay: 170,
    duration: 460,
    fill: 'both',
  });
  stage
    .querySelector('.rose-glasses')
    .animate(
      [
        { transform: 'none' },
        { offset: 0.28, transform: 'translateY(12px) rotate(-8deg) scale(1.06)' },
        {
          transform: `translate(${origin.x - from.x}px,${origin.y - from.y}px) rotate(15deg) scale(.08)`,
        },
      ],
      { duration: 590, easing: 'ease-in', fill: 'both' },
    );
  exit.finished.then(
    () => stage.remove(),
    () => stage.remove(),
  );
  fly(shell, positions(shell), true);
}

export function createRoseGlasses() {
  let owner = null;
  const active = (id) => !!id && owner === id;
  const reset = () => {
    owner = null;
  };
  function control(id) {
    return `<button type="button" role="switch" aria-checked="${active(id)}" data-action="rose-toggle" class="rose-toggle"
    title="Візуальний жарт. Нагадування залишаться ввімкненими.">${symbol}<span>Рожеві окуляри</span><i aria-hidden="true"></i></button>`;
  }
  function toggle(id, refresh, removeOnly = false) {
    if (!id || (removeOnly && !active(id))) return;
    const old = document.querySelector('.calendar-shell'),
      toggle = document.querySelector('.rose-toggle');
    if (!old || !toggle) return;
    const entering = !active(id),
      motion = !reduce();
    const points = motion && entering ? positions(old).map(({ x, y, w, h }) => ({ x, y, w, h })) : [];
    const stage = old.querySelector('.rose-scene');
    const before = stage?.getBoundingClientRect(),
      from = stage && center(stage.querySelector('.rose-glasses').getBoundingClientRect());
    if (!entering) stage?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    owner = entering ? id : null;
    refresh();
    const shell = document.querySelector('.calendar-shell'),
      button = document.querySelector('.rose-toggle');
    if (!button || !shell) return;
    button.focus({ preventScroll: true });
    if (!motion) return;
    const origin = center(button.querySelector('.rose-mark').getBoundingClientRect());
    button
      .querySelector('i')
      .animate([{ transform: 'scale(.84)' }, { transform: 'scale(1.09)' }, { transform: 'none' }], {
        duration: 380,
      });
    if (entering) arrive(shell, origin, points);
    else if (stage) depart(shell, origin, stage, before, from);
  }
  return { active, reset, control, scene, toggle };
}
