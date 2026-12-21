/* Progress tracking, quiz, TOC + scrollspy — no framework, runs on every page. */
import { EMAIL_RE, userEmail, setUserEmail, visitorHash, maskEmail } from '../lib/visitor';
import { t } from '../lib/i18n-client';
import { confirmAction } from '../lib/dialog';
import { loadReview, saveReview, scheduleNew, dropSlug, seed, dueSlugs } from '../lib/review-store';
import { touchStreak, currentStreak } from '../lib/streak-store';
import { syncState, pushState, reviewItems, streakItem, lastItem } from '../lib/state-sync';

const STORE_KEY = 'dp-progress';

function loadLearned() {
  try { return new Set(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); }
  catch { return new Set(); }
}
function saveLearned(set) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...set])); } catch {}
}
let learned = loadLearned();

function isLearned(slug) { return learned.has(slug); }
function setLearned(slug, on) {
  if (on) learned.add(slug); else learned.delete(slug);
  saveLearned(learned);
  pushProgress([slug], on);
  // learned pages enter the spaced-repetition deck; unlearned ones leave it
  const review = loadReview();
  if (on) scheduleNew(review, slug); else dropSlug(review, slug);
  saveReview(review);
  if (on) {
    const streak = touchStreak();
    pushState([...reviewItems(review, [slug]), streakItem(streak)]);
  }
  window.dispatchEvent(new CustomEvent('dp:progress', { detail: { slug, on } }));
}

/* --- cross-device sync — same email fingerprint as page likes --- */
async function pushProgress(slugs, on) {
  const email = userEmail();
  if (!email || !slugs.length) return;
  try {
    const visitor = await visitorHash(email);
    fetch('/api/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visitor, slugs, learned: on }),
    }).catch(() => {});
  } catch {}
}

async function syncProgress() {
  const email = userEmail();
  if (!email) return;
  try {
    const visitor = await visitorHash(email);
    const res = await fetch('/api/progress?visitor=' + visitor);
    if (!res.ok) return;
    const server = new Set((await res.json()).slugs || []);
    const localOnly = [...learned].filter((s) => !server.has(s));
    let merged = false;
    server.forEach((s) => { if (!learned.has(s)) { learned.add(s); merged = true; } });
    if (merged) {
      saveLearned(learned);
      window.dispatchEvent(new CustomEvent('dp:progress', { detail: {} }));
    }
    pushProgress(localOnly, true); // a device's pre-sync marks count too
  } catch {}
}

function pct(done, total) { return total ? Math.round((done / total) * 100) : 0; }

function paintCards() {
  document.querySelectorAll('.dp-card[data-slug]').forEach((card) => {
    card.classList.toggle('is-learned', isLearned(card.getAttribute('data-slug')));
  });
}
function paintBars() {
  document.querySelectorAll('[data-dp-progress]').forEach((el) => {
    const slugs = (el.getAttribute('data-slugs') || '').split(',').map((s) => s.trim()).filter(Boolean);
    const done = slugs.filter(isLearned).length;
    const p = pct(done, slugs.length);
    const fill = el.querySelector('.dp-progress__fill');
    const label = el.querySelector('.dp-progress__label');
    if (fill) fill.style.width = p + '%';
    if (label) {
      const count = document.createElement('span');
      const percentage = document.createElement('span');
      count.dir = percentage.dir = 'ltr';
      count.textContent = `${done} / ${slugs.length}`;
      percentage.textContent = `${p}%`;
      label.replaceChildren(count, percentage);
    }
  });
}

function initLearnButton() {
  const btn = document.querySelector('[data-dp-learn]');
  if (!btn) return;
  const slug = btn.getAttribute('data-dp-learn');
  const label = btn.querySelector('[data-dp-learn-label]');
  const render = () => {
    const on = isLearned(slug);
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    // Arabic is the base (t() returns the fallback unless EN is active);
    // the pressed look comes from the stylesheet ([aria-pressed="true"]).
    if (label) label.textContent = on
      ? t('pagelayout.learned', 'تعلّمته ✓')
      : t('pagelayout.markLearned', 'علِّم كمتعلَّم');
  };
  btn.addEventListener('click', () => { setLearned(slug, !isLearned(slug)); render(); });
  window.addEventListener('dp:progress', render); // re-render after a server merge
  window.addEventListener('dp:lang', render);     // ui.js swaps the label; re-apply state
  render();
}

function initReset() {
  const btn = document.querySelector('[data-dp-reset]');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const synced = !!userEmail();
    const msg = synced
      ? t('progress.resetSynced', 'هل تريد إعادة ضبط تقدّمك؟ ستُحذف علامات التعلّم من جميع الأجهزة المتزامنة.')
      : t('progress.reset', 'هل تريد إعادة ضبط تقدّمك؟ ستُحذف جميع علامات التعلّم.');
    if (!await confirmAction(msg, t('home.reset', 'إعادة ضبط'))) return;
    pushProgress([...learned], false); // clear server copy too, or sync restores it
    learned = new Set(); saveLearned(learned);
    paintCards(); paintBars();
  });
}

/* --- the one email entry point: the header dialog (Nav.astro) ------------
   Everything else — like button, sync buttons, the nudge — just opens it
   (via openAccountDialog / the dp:ask-email event) and listens for dp:email. */
let accountDialog = null;

function openAccountDialog() {
  if (!accountDialog) return;
  const input = accountDialog.querySelector('input[type="email"]');
  input.value = userEmail();
  accountDialog.showModal();
  input.focus();
}

function initAccount() {
  accountDialog = document.querySelector('[data-dp-account]');
  const trigger = document.querySelector('[data-dp-account-btn]');
  if (!accountDialog || !trigger) return;
  const label = trigger.querySelector('[data-dp-account-label]');
  const status = accountDialog.querySelector('[data-dp-account-status]');
  const statusEmail = accountDialog.querySelector('[data-dp-account-email]');
  const form = accountDialog.querySelector('[data-dp-account-form]');
  const input = form.querySelector('input[type="email"]');
  const removeBtn = accountDialog.querySelector('[data-dp-account-remove]');
  const cancelBtn = accountDialog.querySelector('[data-dp-account-cancel]');

  const render = () => {
    const email = userEmail();
    trigger.classList.toggle('is-on', !!email);
    if (email) {
      // a masked address mustn't be overwritten by the i18n pass
      label.removeAttribute('data-i18n');
      label.textContent = maskEmail(email);
    } else {
      label.setAttribute('data-i18n', 'nav.sync');
      label.dataset.ar = 'مزامنة';
      label.textContent = t('nav.sync', 'مزامنة');
    }
    status.hidden = !email;
    if (email) statusEmail.textContent = email;
    removeBtn.hidden = !email;
  };

  trigger.addEventListener('click', openAccountDialog);
  cancelBtn.addEventListener('click', () => accountDialog.close());
  removeBtn.addEventListener('click', () => {
    setUserEmail('');
    accountDialog.close();
    window.dispatchEvent(new CustomEvent('dp:email', { detail: { email: '' } }));
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = input.value.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return;
    setUserEmail(email);
    accountDialog.close();
    window.dispatchEvent(new CustomEvent('dp:email', { detail: { email } }));
  });
  window.addEventListener('dp:ask-email', openAccountDialog);
  window.addEventListener('dp:email', render);
  window.addEventListener('dp:lang', render);
  render();
}

function initSync() {
  // No injected sync openers anymore — the central "⇅ Sync" in the header is
  // the single entry point. This just wires the actual sync to run.
  window.addEventListener('dp:email', () => { syncProgress(); syncState(); });
  syncProgress();
  syncState();
}

/* A one-time, dismissible nudge: once the visitor has real progress and no
   email yet, gently point at the sync dialog. Never shown again after either
   dismissing it or adding an email. */
const NUDGE_KEY = 'dp-sync-nudge';

function nudgeDone() {
  try { return !!localStorage.getItem(NUDGE_KEY); } catch { return true; }
}
function setNudgeDone() {
  try { localStorage.setItem(NUDGE_KEY, '1'); } catch {}
}

function showNudge() {
  if (userEmail() || nudgeDone() || document.querySelector('.dp-nudge')) return;
  const el = document.createElement('div');
  el.className = 'dp-nudge';
  el.setAttribute('role', 'status');
  const text = document.createElement('p');
  text.className = 'dp-nudge__text';
  text.dataset.i18n = 'nudge.text';
  text.dataset.ar = '💡 تقدّم رائع! أضف بريدك الإلكتروني للاحتفاظ بتقدّمك على أجهزتك. يبقى بريدك في هذا المتصفح، ولا تُحفظ إلا بصمة مجهولة.';
  text.textContent = t('nudge.text', text.dataset.ar);
  const row = document.createElement('div');
  row.className = 'dp-nudge__row';
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'dp-btn dp-btn--sm dp-btn--primary';
  add.dataset.i18n = 'nudge.add';
  add.dataset.ar = 'أضف البريد الإلكتروني';
  add.textContent = t('nudge.add', add.dataset.ar);
  add.addEventListener('click', () => { setNudgeDone(); el.remove(); openAccountDialog(); });
  const later = document.createElement('button');
  later.type = 'button';
  later.className = 'dp-btn dp-btn--sm dp-btn--ghost';
  later.dataset.i18n = 'nudge.later';
  later.dataset.ar = 'لا، شكرًا';
  later.textContent = t('nudge.later', later.dataset.ar);
  later.addEventListener('click', () => { setNudgeDone(); el.remove(); });
  row.append(later, add);
  el.append(text, row);
  document.body.appendChild(el);
}

function initNudge() {
  if (userEmail() || nudgeDone()) return;
  window.addEventListener('dp:email', (e) => {
    if (e.detail?.email) {
      setNudgeDone();
      document.querySelector('.dp-nudge')?.remove();
    }
  });
  if (learned.size) {
    setTimeout(showNudge, 1500);
  } else {
    // ...or right after they mark their first page — the moment progress
    // becomes worth keeping.
    const onFirstMark = () => {
      if (!learned.size) return;
      window.removeEventListener('dp:progress', onFirstMark);
      setTimeout(showNudge, 800);
    };
    window.addEventListener('dp:progress', onFirstMark);
  }
}

function initProgressViews() {
  if (!document.querySelector('.dp-card[data-slug], [data-dp-progress]')) return;
  paintCards(); paintBars();
  window.addEventListener('dp:progress', () => { paintCards(); paintBars(); });
  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY) { learned = loadLearned(); paintCards(); paintBars(); }
  });
}

/* --- milestones & streak ------------------------------------------------ */
const MILESTONES = [
  // name = the Arabic base; English comes from en.json via t(key)
  { pct: 25, key: 'ms.apprentice', name: 'مبتدئ' },
  { pct: 50, key: 'ms.journeyman', name: 'متوسّط' },
  { pct: 75, key: 'ms.expert', name: 'متقدّم' },
  { pct: 100, key: 'ms.master', name: 'متمكّن' },
];
const MS_SEEN_KEY = 'dp-ms-seen';

function confettiBurst() {
  const wrap = document.createElement('div');
  wrap.className = 'dp-confetti';
  const colors = ['#00c2f2', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#6bd7ee'];
  for (let i = 0; i < 60; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.4 + 's';
    p.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 3800);
}

function showToast(text) {
  const el = document.createElement('div');
  el.className = 'dp-nudge dp-nudge--toast';
  el.setAttribute('role', 'status');
  const p = document.createElement('p');
  p.className = 'dp-nudge__text';
  p.textContent = text;
  el.appendChild(p);
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/* Celebrate crossing 25/50/75/100% of the current track, at the moment the
   page is marked learned. dp-ms-seen remembers the highest celebrated pct
   per track so un-learning and re-learning doesn't re-fire the party. */
function initMilestoneWatch() {
  const el = document.getElementById('dp-track-info');
  if (!el) return;
  let info;
  try { info = JSON.parse(el.textContent || ''); } catch { return; }
  if (!info?.slugs?.length) return;
  window.addEventListener('dp:progress', (e) => {
    const { slug, on } = e.detail || {};
    if (!on || !info.slugs.includes(slug)) return;
    const total = info.slugs.length;
    const done = info.slugs.filter(isLearned).length;
    const before = ((done - 1) / total) * 100;
    const after = (done / total) * 100;
    const crossed = MILESTONES.filter((m) => before < m.pct && after >= m.pct).pop();
    if (!crossed) return;
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(MS_SEEN_KEY) || '{}') || {}; } catch {}
    if ((seen[info.name] || 0) >= crossed.pct) return;
    seen[info.name] = crossed.pct;
    try { localStorage.setItem(MS_SEEN_KEY, JSON.stringify(seen)); } catch {}
    confettiBurst();
    showToast(`${info.name} · ${crossed.pct}% — ${t(crossed.key, crossed.name)}!`);
  });
}

/* Badge chips under every track/overall progress bar (injected, like the
   sync buttons, so the 12 landing templates stay untouched). */
function initMilestoneChips() {
  document.querySelectorAll('.dp-overall [data-dp-progress]').forEach((bar) => {
    const slugs = (bar.getAttribute('data-slugs') || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (slugs.length < 4) return;
    const row = document.createElement('div');
    row.className = 'dp-ms';
    const render = () => {
      const pct = (slugs.filter(isLearned).length / slugs.length) * 100;
      row.innerHTML = '';
      for (const m of MILESTONES) {
        const chip = document.createElement('span');
        chip.className = 'dp-ms__chip' + (pct >= m.pct ? ' is-on' : '');
        chip.textContent = t(m.key, m.name);
        chip.title = `${m.pct}%`;
        row.appendChild(chip);
      }
    };
    bar.insertAdjacentElement('afterend', row);
    window.addEventListener('dp:progress', render);
    window.addEventListener('dp:lang', render);
    render();
  });
}

/* "🔥 N" chip beside the overall progress title on the hub. */
function initStreakChip() {
  if (location.pathname !== '/') return;
  const top = document.querySelector('.dp-overall__top');
  if (!top) return;
  const chip = document.createElement('span');
  chip.className = 'dp-streak';
  const render = () => {
    const { c, b } = currentStreak();
    chip.hidden = c < 2; // only show once it's a real streak
    chip.textContent = `🔥 ${c}`;
    chip.title = `${c} ${t('streak.days', 'أيام متتالية من التعلّم')} · ${t('streak.best', 'أفضل سلسلة')} ${b}`;
  };
  window.addEventListener('dp:streak', render);
  window.addEventListener('dp:progress', render);
  top.querySelector('strong')?.insertAdjacentElement('afterend', chip);
  render();
}

/* --- light / dark theme toggle (default dark; light is opt-in) --- */
function applyGiscusTheme(light) {
  const frame = document.querySelector('iframe.giscus-frame');
  frame?.contentWindow?.postMessage(
    { giscus: { setConfig: { theme: light ? 'light' : 'transparent_dark' } } },
    'https://giscus.app'
  );
}

function initTheme() {
  const root = document.documentElement;
  const btn = document.querySelector('[data-dp-theme]');
  const render = () => {
    // the button carries both icons; CSS shows the one for the other theme
    if (btn) btn.setAttribute('aria-pressed', root.dataset.theme === 'light' ? 'false' : 'true');
  };
  btn?.addEventListener('click', () => {
    const light = root.dataset.theme !== 'light';
    if (light) root.dataset.theme = 'light';
    else delete root.dataset.theme;
    try {
      // light is the default; persist the explicit choice either way so a dark
      // pick survives reloads (an absent key now means light, not dark)
      localStorage.setItem('dp-theme', light ? 'light' : 'dark');
    } catch {}
    render();
    applyGiscusTheme(light);
    window.dispatchEvent(new CustomEvent('dp:theme', { detail: { light } }));
  });
  render();
  // giscus loads lazily with a dark default — re-theme it for light-mode
  // visitors once its iframe shows up
  if (root.dataset.theme === 'light') {
    let tries = 0;
    const timer = setInterval(() => {
      if (document.querySelector('iframe.giscus-frame')) {
        clearInterval(timer);
        setTimeout(() => applyGiscusTheme(true), 800);
      } else if (++tries > 30) {
        clearInterval(timer);
      }
    }, 500);
  }
}

function setBilingualText(element, arabic, english) {
  const ar = document.createElement('span');
  const en = document.createElement('span');
  ar.dataset.langBlock = 'ar';
  en.dataset.langBlock = 'en';
  ar.textContent = arabic;
  en.textContent = english || arabic;
  element.append(ar, en);
}

/* --- "most liked pages" strip on the hub — social proof from real likes --- */
function initTopLikes() {
  const wrap = document.querySelector('[data-dp-toplikes]');
  const data = document.getElementById('dp-resume-manifest');
  if (!wrap || !data) return;
  let manifest = [];
  try { manifest = JSON.parse(data.textContent || '[]'); } catch {}
  const byPath = new Map();
  for (const tr of manifest) {
    for (const p of tr.pages) {
      byPath.set(`${tr.base}/${p.id}`, { title: p.title, title_en: p.title_en, track: tr.name, track_en: tr.name_en, url: `${tr.base}/${p.id}/` });
    }
  }
  fetch('/api/likes?top=6')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const rows = (d?.top || [])
        .map((row) => ({ ...byPath.get(row.page), count: row.count }))
        .filter((r) => r.title && r.count > 0);
      if (rows.length < 3) return; // too little to be social proof — stay hidden
      const grid = wrap.querySelector('[data-dp-toplikes-grid]');
      rows.forEach((r, i) => {
        const a = document.createElement('a');
        a.className = 'dp-toplike';
        a.href = r.url;
        const rank = document.createElement('span');
        rank.className = 'dp-toplike__rank';
        rank.textContent = String(i + 1);
        const body = document.createElement('span');
        body.className = 'dp-toplike__body';
        const title = document.createElement('strong');
        setBilingualText(title, r.title, r.title_en);
        const meta = document.createElement('span');
        meta.className = 'dp-toplike__meta';
        setBilingualText(meta, r.track, r.track_en);
        body.append(title, meta);
        const count = document.createElement('span');
        count.className = 'dp-toplike__count';
        count.textContent = `♥ ${r.count}`;
        a.append(rank, body, count);
        grid.appendChild(a);
      });
      wrap.hidden = false;
    })
    .catch(() => {});
}

/* --- "my liked pages" on the hub — the pages this visitor has liked --- */
function initMyLikes() {
  const wrap = document.querySelector('[data-dp-mylikes]');
  const data = document.getElementById('dp-resume-manifest');
  if (!wrap || !data) return;
  let manifest = [];
  try { manifest = JSON.parse(data.textContent || '[]'); } catch {}
  const byPath = new Map();
  for (const tr of manifest) {
    for (const p of tr.pages) {
      byPath.set(`${tr.base}/${p.id}`, { title: p.title, title_en: p.title_en, track: tr.name, track_en: tr.name_en, url: `${tr.base}/${p.id}/` });
    }
  }
  const grid = wrap.querySelector('[data-dp-mylikes-grid]');

  const render = async () => {
    const email = userEmail();
    if (!email) { wrap.hidden = true; return; } // likes need an email — nothing to show
    try {
      const res = await fetch('/api/likes?mine=' + (await visitorHash(email)));
      if (!res.ok) return;
      const locale = document.documentElement.lang === 'ar' ? 'ar' : undefined;
      const fmtDate = (s) => {
        if (!s) return '';
        // created_at is a UTC "YYYY-MM-DD HH:MM:SS" string from SQLite
        const d = new Date(s.replace(' ', 'T') + 'Z');
        return isNaN(d) ? '' : d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
      };
      const rows = ((await res.json()).pages || [])
        .map((row) => ({ ...byPath.get(row.page), count: row.count, likedAt: fmtDate(row.liked_at) }))
        .filter((r) => r.title);
      grid.innerHTML = '';
      if (!rows.length) { wrap.hidden = true; return; }
      for (const r of rows) {
        const a = document.createElement('a');
        a.className = 'dp-toplike';
        a.href = r.url;
        const body = document.createElement('span');
        body.className = 'dp-toplike__body';
        const title = document.createElement('strong');
        setBilingualText(title, r.title, r.title_en);
        const meta = document.createElement('span');
        meta.className = 'dp-toplike__meta';
        const track = (document.documentElement.dataset.lang === 'en' && r.track_en) || r.track;
        meta.textContent = r.likedAt ? `${track} · ${r.likedAt}` : track;
        body.append(title, meta);
        const count = document.createElement('span');
        count.className = 'dp-toplike__count';
        count.textContent = `♥ ${r.count}`;
        a.append(body, count);
        grid.appendChild(a);
      }
      wrap.hidden = false;
    } catch {}
  };
  render();
  window.addEventListener('dp:email', render); // populate the moment an email is set
  window.addEventListener('dp:lang', render);
}

/* --- skill map on track landings: light learned, pulse the next step --- */
function initSkillTree() {
  document.querySelectorAll('[data-dp-tree]').forEach((tree) => {
    const nodes = [...tree.querySelectorAll('[data-tree-slug]')];
    if (!nodes.length) return;
    const render = () => {
      let nextFound = false;
      for (const n of nodes) {
        const on = isLearned(n.getAttribute('data-tree-slug'));
        n.classList.toggle('is-learned', on);
        const isNext = !on && !nextFound;
        if (isNext) nextFound = true;
        n.classList.toggle('is-next', isNext);
      }
      tree.querySelectorAll('[data-tree-tier]').forEach((tier) => {
        const tierNodes = [...tier.querySelectorAll('[data-tree-slug]')];
        tier.classList.toggle(
          'is-done',
          tierNodes.length > 0 && tierNodes.every((n) => n.classList.contains('is-learned'))
        );
      });
    };
    window.addEventListener('dp:progress', render);
    render();
  });
}

/* --- resume card: remember the last visited page, surface it on the hub --- */
const LAST_KEY = 'dp-last';

function recordVisit() {
  const btn = document.querySelector('[data-dp-learn]');
  if (!btn) return; // only content pages carry the learn button
  const rec = {
    slug: btn.getAttribute('data-dp-learn'),
    path: location.pathname,
    when: Date.now(),
  };
  try { localStorage.setItem(LAST_KEY, JSON.stringify(rec)); } catch {}
  pushState([lastItem(rec)]); // resume works from any device
}

function initResume() {
  const card = document.querySelector('[data-dp-resume]');
  const data = document.getElementById('dp-resume-manifest');
  if (!card || !data) return;
  let manifest = [];
  try { manifest = JSON.parse(data.textContent || '[]'); } catch {}

  // Re-reads dp-last every time: cross-device sync (dp:last) can replace it
  // after the initial paint. First visit ever → card stays hidden.
  const render = () => {
    let last = null;
    try { last = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch {}
    if (!last || !last.slug) return;
    const track =
      manifest.find((t) => (last.path || '').startsWith(t.base + '/')) ||
      manifest.find((t) => t.pages.some((p) => p.id === last.slug));
    if (!track) return;
    const idx = track.pages.findIndex((p) => p.id === last.slug);
    if (idx === -1) return;
    const done = track.pages.filter((p) => isLearned(p.id)).length;
    const english = document.documentElement.dataset.lang === 'en';
    const title = (item) => (english && item.title_en) || item.title;
    card.querySelector('[data-dp-resume-title]').textContent = title(track.pages[idx]);
    card.querySelector('[data-dp-resume-track]').textContent = (english && track.name_en) || track.name;
    card.querySelector('[data-dp-resume-count]').textContent = `${done} / ${track.pages.length}`;
    card.querySelector('[data-dp-resume-link]').href = `${track.base}/${last.slug}/`;
    // next unlearned page after the current one, wrapping around the track
    const ahead = [...track.pages.slice(idx + 1), ...track.pages.slice(0, idx)];
    const next = ahead.find((p) => !isLearned(p.id));
    const nextEl = card.querySelector('[data-dp-resume-next]');
    if (next) {
      nextEl.hidden = false;
      nextEl.href = `${track.base}/${next.id}/`;
      card.querySelector('[data-dp-resume-next-title]').textContent = title(next);
    } else {
      nextEl.hidden = true;
    }
    card.hidden = false;
  };
  window.addEventListener('dp:progress', render); // server sync can change counts
  window.addEventListener('dp:last', render); // …or replace the pointer itself
  window.addEventListener('dp:lang', render);
  render();
}

/* --- review card on the hub: how many learned pages are due for recall --- */
function initReviewCard() {
  const card = document.querySelector('[data-dp-review-card]');
  const data = document.getElementById('dp-resume-manifest');
  if (!card || !data) return;
  let manifest = [];
  try { manifest = JSON.parse(data.textContent || '[]'); } catch {}
  const quizSlugs = new Set(
    manifest.flatMap((tr) => tr.pages.filter((p) => p.q).map((p) => p.id))
  );
  const render = () => {
    const review = loadReview();
    const candidates = [...learned].filter((s) => quizSlugs.has(s));
    if (seed(review, candidates)) saveReview(review);
    const due = dueSlugs(review, candidates);
    card.querySelector('[data-dp-review-count]').textContent = String(due.length);
    card.hidden = due.length === 0;
  };
  window.addEventListener('dp:progress', render);
  render();
}

function slugify(s) {
  return s.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '');
}
function initToc() {
  const tocList = document.querySelector('[data-dp-toc]');
  const body = document.querySelector('.dp-article__body');
  if (!tocList || !body) return;
  const wrap = document.querySelector('.dp-article__toc');
  let items = [];

  const activeLang = () => (document.documentElement.dataset.lang === 'en' ? 'en' : 'ar');

  const spy = () => {
    if (!items.length) return;
    const top = window.scrollY + 110;
    let current = items[0];
    for (const it of items) if (it.el.offsetTop <= top) current = it;
    items.forEach((it) => it.link.classList.toggle('is-active', it === current));
  };

  function build() {
    const lang = activeLang();
    // Only headings inside the active language block (or outside any block) —
    // bilingual lessons keep both AR and EN headings in the DOM.
    const heads = [...body.querySelectorAll('h2, h3')].filter((h) => {
      const blk = h.closest('[data-lang-block]');
      return !blk || blk.getAttribute('data-lang-block') === lang;
    });
    tocList.innerHTML = '';
    items = [];
    if (!heads.length) { if (wrap) wrap.style.display = 'none'; return; }
    if (wrap) wrap.style.display = '';
    heads.forEach((h) => {
      // A chrome heading (e.g. the quiz's) carries both languages as sibling
      // spans; label it with the active one only.
      const copy = h.cloneNode(true);
      copy.querySelectorAll(`[data-lang-block]:not([data-lang-block="${lang}"])`).forEach((n) => n.remove());
      const label = (copy.textContent || '').trim();
      if (!label) return;
      if (!h.id) h.id = slugify(label);
      const li = document.createElement('li');
      li.className = h.tagName === 'H3' ? 'lvl-3' : 'lvl-2';
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = label;
      li.appendChild(a);
      tocList.appendChild(li);
      items.push({ link: a, el: h });
    });
    spy();
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { spy(); ticking = false; });
  });
  window.addEventListener('dp:lang', build); // rebuild TOC when language toggles
  build();
}

// Make content headings self-linking: clicking one copies a deep link to it
// (and updates the URL hash). IDs come from the build-time rehype plugin; this
// only wires the affordance. Runs against h2–h4 so any heading is referencable.
function initHeadingAnchors() {
  const body = document.querySelector('.dp-article__body');
  if (!body) return;
  body.querySelectorAll('h2[id], h3[id], h4[id]').forEach((h) => {
    h.classList.add('dp-anchored');
    h.setAttribute('title', 'Copy link to this section');
    h.addEventListener('click', (e) => {
      if (e.target.closest('a')) return; // don't hijack real links in a heading
      const url = location.href.split('#')[0] + '#' + h.id;
      try { history.replaceState(null, '', '#' + h.id); } catch { location.hash = h.id; }
      const flash = () => {
        h.classList.add('is-copied');
        setTimeout(() => h.classList.remove('is-copied'), 1400);
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(flash, flash);
      else flash();
    });
  });
}

function initQuiz() {
  const quiz = document.querySelector('[data-dp-quiz]');
  if (!quiz) return;
  const total = quiz.querySelectorAll('.dp-q').length;
  let correct = 0;
  const scoreEl = quiz.querySelector('[data-dp-score]');
  const updateScore = () => { if (scoreEl) scoreEl.textContent = `${t('quiz.scorePrefix', 'النتيجة:')} ${correct} / ${total}`; };
  window.addEventListener('dp:lang', updateScore);
  updateScore();
  quiz.querySelectorAll('.dp-q').forEach((q) => {
    let done = false;
    const explain = q.querySelector('.dp-q__explain');
    if (explain) explain.style.display = 'none';
    q.querySelectorAll('.dp-opt').forEach((opt) => {
      opt.addEventListener('click', () => {
        if (done) return;
        done = true;
        const right = opt.getAttribute('data-correct') === 'true';
        if (right) { opt.classList.add('is-correct'); correct++; }
        else {
          opt.classList.add('is-wrong');
          const good = q.querySelector('.dp-opt[data-correct="true"]');
          if (good) good.classList.add('is-correct');
        }
        q.querySelectorAll('.dp-opt').forEach((o) => { o.disabled = true; });
        if (explain) explain.style.display = 'block';
        updateScore();
      });
    });
  });
}

function boot() {
  initTheme();
  initLearnButton();
  initProgressViews();
  initReset();
  initAccount();
  initSync();
  initNudge();
  recordVisit();
  initResume();
  initReviewCard();
  initTopLikes();
  initMyLikes();
  initMilestoneWatch();
  initMilestoneChips();
  initStreakChip();
  initSkillTree();
  initToc();
  initHeadingAnchors();
  initQuiz();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
