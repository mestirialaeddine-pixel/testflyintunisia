/* ==========================================================
   FLY IN TUNISIA — main.js
   Calendar · Lightbox · FAQ · Nav · Form · Animations
   ========================================================== */

'use strict';

// ── Deterministic pseudo-random from date string ─────────────
function hashDate(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return (h & 0xffff) / 0xffff;
}

// ── Calendar state ───────────────────────────────────────────
const SLOTS = ['09:00', '11:00', '14:30', '16:00'];

const FLIGHT_TYPES = {
  bapteme:      { name: 'Baptême de l\'air', duration: '30 minutes', shortDur: '30 min' },
  personnalise: { name: 'Vol personnalisé',  duration: '1 heure',    shortDur: '1h'     }
};
let selType = null;
const today     = new Date();
today.setHours(0, 0, 0, 0);

let curYear     = today.getFullYear();
let curMonth    = today.getMonth();
let selDate     = null;
let selSlot     = null;

function getStatus(dateStr) {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  if (d < today)           return 'past';
  const dow = d.getDay();
  if (dow === 0)           return 'unavailable';   // Sunday closed
  const r = hashDate(dateStr);
  if (r < 0.10)            return 'unavailable';
  if (r < 0.28)            return 'limited';
  return 'available';
}

function fmtKey(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function fmtFr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

// ── Render calendar ──────────────────────────────────────────
function renderCalendar() {
  const grid  = document.getElementById('cal-grid');
  const label = document.getElementById('cal-month');
  if (!grid) return;

  const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin',
                  'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
  const DAYS   = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];

  label.textContent = `${MONTHS[curMonth]} ${curYear}`;

  const firstDow  = new Date(curYear, curMonth, 1).getDay();
  const offset    = firstDow === 0 ? 6 : firstDow - 1;   // Mon=0
  const daysTotal = new Date(curYear, curMonth + 1, 0).getDate();

  let html = DAYS.map(d => `<div class="cal-label">${d}</div>`).join('');

  for (let i = 0; i < offset; i++) html += `<div class="cal-cell empty"></div>`;

  for (let d = 1; d <= daysTotal; d++) {
    const key      = fmtKey(curYear, curMonth, d);
    const status   = getStatus(key);
    const isToday  = key === fmtKey(today.getFullYear(), today.getMonth(), today.getDate());
    const isSel    = key === selDate;
    const clickable = status === 'available' || status === 'limited';

    let cls = `cal-cell ${status}${isToday ? ' today' : ''}${isSel ? ' selected' : ''}`;
    const attrs = clickable
      ? `onclick="selectDate('${key}')" role="button" tabindex="0"
         onkeydown="if(event.key==='Enter'||event.key===' ')selectDate('${key}')"`
      : '';
    const titles = { available: 'Disponible', limited: 'Places limitées', unavailable: 'Complet', past: '' };
    const titleAttr = titles[status] ? `title="${d} ${MONTHS[curMonth]} — ${titles[status]}"` : '';

    html += `<div class="${cls}" ${attrs} ${titleAttr} aria-label="${d} ${MONTHS[curMonth]}${titles[status] ? ' – ' + titles[status] : ''}">${d}</div>`;
  }

  grid.innerHTML = html;

  // Disable prev button if already at current month
  const prevBtn = document.getElementById('cal-prev');
  if (prevBtn) {
    prevBtn.disabled = (curYear === today.getFullYear() && curMonth === today.getMonth());
  }
}

// ── Select date ──────────────────────────────────────────────
function selectDate(key) {
  selDate = key;
  selSlot = null;
  renderCalendar();
  showSlots(key);
  updateSummary();
}

function showSlots(dateStr) {
  const panel = document.getElementById('timeslots');
  const grid  = document.getElementById('slots-grid');
  const lbl   = document.getElementById('timeslots-date');
  if (!panel) return;

  panel.classList.add('visible');
  if (lbl) lbl.textContent = fmtFr(dateStr);

  const isLimited = getStatus(dateStr) === 'limited';
  grid.innerHTML = SLOTS.map((slot, i) => {
    const isFull = isLimited && i === 0;
    const isSel  = slot === selSlot;
    const cls    = `slot${isFull ? ' full' : ''}${isSel ? ' selected' : ''}`;
    return isFull
      ? `<button class="${cls}" disabled aria-label="${slot} — complet">${slot}</button>`
      : `<button class="${cls}" onclick="selectSlot('${slot}',this)" aria-label="${slot}">${slot}</button>`;
  }).join('');
}

// ── Select slot ──────────────────────────────────────────────
function selectSlot(slot, el) {
  selSlot = slot;
  document.querySelectorAll('.slot').forEach(s => s.classList.remove('selected'));
  if (el) el.classList.add('selected');
  updateSummary();
}

// ── Flight type selector ─────────────────────────────────────
function selectType(type) {
  selType = type;
  document.querySelectorAll('.flight-type-btn').forEach(b => {
    const active = b.dataset.type === type;
    b.classList.toggle('active', active);
    b.setAttribute('aria-checked', active ? 'true' : 'false');
  });
  updateSummary();
}

// ── Summary panel ────────────────────────────────────────────
function updateSummary() {
  const empty   = document.getElementById('summary-empty');
  const details = document.getElementById('summary-details');
  const confirm = document.getElementById('btn-confirm');

  if (!selDate) {
    if (empty)   empty.style.display   = '';
    if (details) details.style.display = 'none';
    if (confirm) confirm.classList.remove('visible');
    return;
  }

  if (empty)   empty.style.display   = 'none';
  if (details) details.style.display = '';

  const datEl = document.getElementById('summary-date');
  const sltEl = document.getElementById('summary-slot');
  const typEl = document.getElementById('summary-type');
  const durEl = document.getElementById('summary-duration');
  const ft    = selType ? FLIGHT_TYPES[selType] : null;

  if (datEl) datEl.textContent = fmtFr(selDate);
  if (sltEl) sltEl.textContent = selSlot ? `${selSlot}${ft ? ' — ' + ft.shortDur : ''}` : '—';
  if (typEl) typEl.textContent = ft ? ft.name : '—';
  if (durEl) durEl.textContent = ft ? ft.duration : '—';

  if (confirm) {
    if (selDate && selSlot && selType) confirm.classList.add('visible');
    else                               confirm.classList.remove('visible');
  }
}

// ── Month navigation ─────────────────────────────────────────
function prevMonth() {
  if (curYear === today.getFullYear() && curMonth === today.getMonth()) return;
  curMonth--;
  if (curMonth < 0) { curMonth = 11; curYear--; }
  renderCalendar();
}

function nextMonth() {
  curMonth++;
  if (curMonth > 11) { curMonth = 0; curYear++; }
  renderCalendar();
}

// ── Phone modal ──────────────────────────────────────────────
function showPhoneModal() {
  const el = document.getElementById('phone-modal');
  if (el) { el.classList.add('active'); trapFocus(el); }
}
function closePhoneModal() {
  document.getElementById('phone-modal')?.classList.remove('active');
}

// ── Lightbox ─────────────────────────────────────────────────
const TESTIMONIALS = {
  1: {
    img:   'brand_assets/costumer1.png',
    name:  'Samy Chaffai',
    stars: '★★★★★',
    quote: '« Une expérience absolument inoubliable ! Survoler la Tunisie depuis les airs m\'a complètement ébloui. Les paysages de Mahdia sont à couper le souffle, et notre pilote était d\'un professionnalisme exemplaire. Je recommande vivement Fly In Tunisia à tous ceux qui cherchent une aventure authentique ! »'
  },
  2: {
    img:   'brand_assets/costumer2.png',
    name:  'Jaafer Guesmi',
    stars: '★★★★★',
    quote: '« Le vol était magnifique et le pilote très rassurant. Ces 30 minutes au-dessus des plus beaux paysages tunisiens valent une vie entière de souvenirs. L\'équipe est accueillante, passionnée et professionnelle. Une expérience que je referai sans la moindre hésitation ! »'
  }
};

function openLightbox(id) {
  const t  = TESTIMONIALS[id];
  const lb = document.getElementById('lightbox');
  if (!t || !lb) return;
  document.getElementById('lb-img').src          = t.img;
  document.getElementById('lb-img').alt          = t.name;
  document.getElementById('lb-name').textContent = t.name;
  document.getElementById('lb-stars').textContent= t.stars;
  document.getElementById('lb-quote').textContent= t.quote;
  lb.classList.add('active');
  trapFocus(lb);
}
function closeLightbox() {
  document.getElementById('lightbox')?.classList.remove('active');
}

// ── FAQ accordion ────────────────────────────────────────────
function toggleFaq(btn) {
  const item   = btn.closest('.faq-item');
  const isOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item.open').forEach(i => {
    i.classList.remove('open');
    i.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
  });
  if (!isOpen) {
    item.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
  }
}

// ── Mobile nav ───────────────────────────────────────────────
function toggleNav() {
  const links = document.getElementById('nav-links');
  const ham   = document.querySelector('.hamburger');
  if (!links) return;
  const isOpen = links.classList.toggle('open');
  if (ham) {
    ham.classList.toggle('open', isOpen);
    ham.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }
}

// Close nav on link click
function initNavClose() {
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.addEventListener('click', () => {
      document.getElementById('nav-links')?.classList.remove('open');
      document.querySelector('.hamburger')?.classList.remove('open');
    });
  });
}

// ── Sticky nav shadow ────────────────────────────────────────
function initNavScroll() {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
}

// ── Contact form ─────────────────────────────────────────────
function submitContact(e) {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));

  // Client-side validation
  if (!data.name?.trim() || !data.email?.trim() || !data.message?.trim()) {
    showToast('Veuillez remplir tous les champs obligatoires.', 'error');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    showToast('Adresse e-mail invalide.', 'error');
    return;
  }

  // Ready for POST: fetch('/api/contact', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) })
  console.info('[FlyInTunisia] Contact form:', data);
  showToast('Message envoyé ! Nous vous répondrons sous 24h.', 'success');
  form.reset();
}

// ── Toast notification ───────────────────────────────────────
function showToast(msg, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    Object.assign(container.style, {
      position: 'fixed', bottom: '24px', left: '50%',
      transform: 'translateX(-50%)', zIndex: '1000',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
      pointerEvents: 'none'
    });
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.textContent = msg;
  Object.assign(toast.style, {
    background: type === 'error' ? '#ef4444' : '#22c55e',
    color: '#fff', padding: '12px 24px', borderRadius: '50px',
    fontFamily: "'Poppins', sans-serif", fontSize: '.88rem', fontWeight: '600',
    boxShadow: '0 4px 20px rgba(0,0,0,.25)',
    animation: 'toastIn .3s ease forwards',
    pointerEvents: 'none'
  });
  container.appendChild(toast);

  if (!document.getElementById('toast-style')) {
    const s = document.createElement('style');
    s.id = 'toast-style';
    s.textContent = `
      @keyframes toastIn  { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
      @keyframes toastOut { from { opacity:1; } to { opacity:0; transform:translateY(-8px); } }
    `;
    document.head.appendChild(s);
  }

  setTimeout(() => {
    toast.style.animation = 'toastOut .3s ease forwards';
    setTimeout(() => toast.remove(), 320);
  }, 3500);
}

// ── Focus trap for modals ────────────────────────────────────
function trapFocus(modal) {
  const focusable = modal.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  if (!focusable.length) return;
  focusable[0].focus();
}

// ── Scroll reveal ────────────────────────────────────────────
function initReveal() {
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
}

// ── Smooth anchor links ──────────────────────────────────────
function initSmoothLinks() {
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      const offset = 80;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });
}

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderCalendar();
  initReveal();
  initSmoothLinks();
  initNavClose();
  initNavScroll();

  // Close modals on backdrop click
  document.getElementById('lightbox')?.addEventListener('click', e => {
    if (e.target.id === 'lightbox') closeLightbox();
  });
  document.getElementById('phone-modal')?.addEventListener('click', e => {
    if (e.target.id === 'phone-modal') closePhoneModal();
  });

  // Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLightbox(); closePhoneModal(); }
  });
});

// Expose globals for inline handlers
window.selectType    = selectType;
window.selectDate    = selectDate;
window.selectSlot    = selectSlot;
window.prevMonth     = prevMonth;
window.nextMonth     = nextMonth;
window.showPhoneModal  = showPhoneModal;
window.closePhoneModal = closePhoneModal;
window.openLightbox  = openLightbox;
window.closeLightbox = closeLightbox;
window.toggleFaq     = toggleFaq;
window.toggleNav     = toggleNav;
window.submitContact = submitContact;
