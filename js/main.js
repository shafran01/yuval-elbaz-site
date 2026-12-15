/* ============ EDIT ME ============
   Put Yuval's contact details between the quotes. Empty ones show a reminder. */
const CONTACT = {
  email: 'yuvalelbaz4@gmail.com',
  phone: '',
};

const he = () => document.documentElement.lang === 'he';

/* ---------- Type that acts out its word ---------- */
const spans = (parts, f) => parts.map((t, i) => { const el = document.createElement('span'); el.textContent = t; f(el, i); return el; });
function drawName() {
  const words = he() ? ['יובל', 'אלבז'] : ['Yuval', 'Elbaz'];
  const sizes = he() ? [[1, 0.8, 1.06, 0.86], [0.9, 1.08, 0.78, 1]] : [[1, 0.82, 1.1, 0.74, 1.02], [0.98, 1.06, 0.8, 1.12, 0.84]];
  const h = document.getElementById('name');
  h.setAttribute('aria-label', words.join(' '));
  h.replaceChildren(...words.map((w, k) => {
    const el = document.createElement('span'); el.className = 'w'; el.setAttribute('aria-hidden', 'true');
    el.append(...spans([...w], (s, i) => { s.style.fontSize = sizes[k][i] + 'em'; }));
    return el;
  }));
}
function act(h) {
  const text = h.textContent;
  h.setAttribute('aria-label', text);
  let out;
  if (h.dataset.type === 'lean') {
    const mid = Math.ceil(text.length / 2);
    out = spans([text.slice(0, mid), text.slice(mid)], (s, i) => { s.className = 'p' + i; });
  } else if (h.dataset.type === 'echo') {
    out = spans(Array(6).fill(text), (s, i) => { if (i < 5) { s.className = 'under'; s.style.setProperty('--i', 5 - i); } });
  } else {
    const n = text.replace(/ /g, '').length; let k = 0;
    out = text.split(' ').flatMap((w, j) => {
      const box = document.createElement('span');
      box.append(...spans([...w], (s) => { s.style.setProperty('--s', (0.42 + 0.72 * (k++ / (n - 1))).toFixed(2) + 'em'); }));
      return j ? [' ', box] : [box];
    });
  }
  h.replaceChildren(...out);
  h.querySelectorAll('span').forEach((s) => s.setAttribute('aria-hidden', 'true'));
}

/* ---------- English / Hebrew ---------- */
/* Every translated element carries its Hebrew in data-he; the English is the page itself. */
document.querySelectorAll('[data-he]').forEach((el) => { el.dataset.en = el.textContent.trim().replace(/\s+/g, ' '); });
document.querySelectorAll('[data-he-label]').forEach((el) => { el.dataset.enLabel = el.getAttribute('aria-label'); });
document.querySelectorAll('[data-he-ph]').forEach((el) => { el.dataset.enPh = el.placeholder; });

function setLang(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-he]').forEach((el) => { el.textContent = el.dataset[lang]; });
  document.querySelectorAll('[data-he-label]').forEach((el) => { el.setAttribute('aria-label', el.dataset[lang + 'Label']); });
  document.querySelectorAll('[data-he-ph]').forEach((el) => { el.placeholder = el.dataset[lang + 'Ph']; });
  document.title = lang === 'he' ? 'יובל אלבז | טיפול בילדים ובני נוער' : 'Yuval Elbaz | Therapy for children and teenagers';
  drawName();
  document.querySelectorAll('[data-type]').forEach(act);
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  try { localStorage.setItem('lang', lang); } catch {}
  say(); contact();
}
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ---------- Feelings ---------- */
const REPLIES = {
  rest: ['Pick one, or poke the eye.', 'בחרו אחד, או תנו נגיעה קטנה בעין.'],
  happy: ['Lovely. Good feelings belong here too.', 'איזה יופי. גם לרגשות טובים יש כאן מקום.'],
  sad: ['That’s okay. We don’t have to rush it.', 'זה בסדר. לא צריך למהר.'],
  surprised: ['Whoa! Want to tell me about it?', 'וואו! רוצים לספר לי?'],
  sleepy: ['Slow days count too.', 'גם ימים איטיים נחשבים.'],
  shy: ['No need to talk yet. We can just sit.', 'לא חייבים לדבר עדיין. אפשר פשוט לשבת ביחד.'],
  silly: ['Perfect. Silliness is serious business.', 'מצוין. שטויות זה עניין רציני.'],
};
let mood = 'rest';
function say() { document.getElementById('reply').textContent = REPLIES[mood][he() ? 1 : 0]; }
const feelings = document.querySelectorAll('[data-feel]');
feelings.forEach((b) => b.addEventListener('click', () => {
  mood = mood === b.dataset.feel ? 'rest' : b.dataset.feel;
  feelings.forEach((f) => f.setAttribute('aria-pressed', f.dataset.feel === mood));
  Eye.setMood(mood); say();
}));

/* Each section can set his mood (data-stop="happy"); the hero keeps the visitor's pick. */
Eye.onstop = (name, el) => Eye.setMood(el.classList.contains('hero') ? mood : name || 'rest');

/* ---------- Drawings you can pick up and move ---------- */
document.querySelectorAll('.toy').forEach((t) => {
  let from = null, x = 0, y = 0;
  t.addEventListener('pointerdown', (e) => { from = [e.clientX - x, e.clientY - y]; t.setPointerCapture(e.pointerId); t.classList.add('held'); });
  t.addEventListener('pointermove', (e) => {
    if (!from) return;
    x = e.clientX - from[0]; y = e.clientY - from[1];
    t.style.setProperty('--x', x + 'px'); t.style.setProperty('--y', y + 'px');
  });
  ['pointerup', 'pointercancel'].forEach((n) => t.addEventListener(n, () => { from = null; t.classList.remove('held'); }));
});

/* ---------- Circles ---------- */
document.querySelectorAll('button.round').forEach((r) => r.addEventListener('click', () => {
  const open = r.getAttribute('aria-expanded') !== 'true';
  r.setAttribute('aria-expanded', open);
  if (open) { Eye.setMood('surprised'); setTimeout(() => Eye.setMood('rest'), 1100); }
}));

/* ---------- Postcard ---------- */
function contact() {
  const box = document.getElementById('details');
  box.textContent = '';
  const add = (text, href) => {
    const el = document.createElement(href ? 'a' : 'span');
    el.textContent = text; if (href) { el.href = href; el.dir = 'ltr'; } else el.className = 'todo';
    box.append(el);
  };
  CONTACT.email ? add(CONTACT.email, 'mailto:' + CONTACT.email) : add(he() ? 'כאן תופיע כתובת המייל של יובל' : 'Yuval’s email goes here');
  if (CONTACT.phone) add(CONTACT.phone, 'tel:' + CONTACT.phone.replace(/[^+\d]/g, ''));
}
document.getElementById('postcard').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, pick = (n) => f[n].selectedOptions[0].textContent;
  const name = f.from.value.trim(), note = f.note.value.trim();
  const body = he()
    ? `היי יובל,\n\nאני פונה אלייך לגבי ${pick('who')}. נוח לי לדבר ב${pick('tongue')}.\n${note ? '\n' + note + '\n' : ''}\nתודה,\n${name}`
    : `Hi Yuval,\n\nI'm writing about ${pick('who')}. I'd like to talk in ${pick('tongue')}.\n${note ? '\n' + note + '\n' : ''}\nThank you,\n${name}`;
  location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(he() ? 'היי יובל' : 'Hello Yuval')}&body=${encodeURIComponent(body)}`;
});

let saved = new URLSearchParams(location.search).get('lang');
try { saved = saved || localStorage.getItem('lang'); } catch {}
setLang(saved === 'he' ? 'he' : 'en');
