{
const $ = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)];
const FIELDS = [['name', 'Display Name', 'What do you go by?', 30], ['era', 'Era Name', 'What are you calling your 2027 era?', 40], ['mood', 'Current Mood', 'How are you feeling?', 40],
  ['about', 'About Me', 'How would you describe your future self?', 110], ['song', 'Profile Song', 'What song represents your energy?', 60], ['interests', 'Interests', 'What are you interested in exploring?', 90],
  ['meet', 'Who I’d Like to Meet', 'Who would you like to attract?', 90], ['status', 'Status Update', 'What’s your current life status?', 90], ['away', 'Away Message', 'What are you no longer available for?', 90]];
const TOP = 'Rest,Family,Friendship,Love,Health,Joy,Creativity,Adventure,Play,Learning,Financial Growth,Faith,Community,Freedom,Confidence,Peace'.split(',');
const PICKS = { listening: 'Intimate listening party', movement: 'Pilates or movement experience', comedy: 'Live comedy or variety show', shopping: 'Shopping pop-up', workshop: 'Hands-on creative workshop' };
const STEPS = ['landing', 'letter', 'profile', 'keep', 'picks', 'share', 'done'];
const PREVIEW = !!window.claude; // review copy on claude.ai: nothing is sent or stored
const KEY = 'mfs-draft';
const ENDPOINT = (window.MFS_ENDPOINT || '').trim(), LIVE = PREVIEW || /^https?:\/\//.test(ENDPOINT); // no address yet: email and picks stay hidden

/* Sends to the Google script. Text/plain avoids a preflight Google can't answer; the id stops a retry saving twice. */
async function send(data) {
  const body = JSON.stringify({ ...data, id: Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('') });
  for (let n = 0; ; n++) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 45000);
    try { const r = await fetch(ENDPOINT, { method: 'POST', body, signal: stop.signal }), j = await r.json(); if (j.ok) return; if (!j.retry) throw Object.assign(new Error(j.error), { final: true }); throw new Error('busy'); }
    catch (e) { if (e.final || n >= 3) throw e; await new Promise(k => setTimeout(k, 1200 * 2 ** n + Math.random() * 1500)); }
    finally { clearTimeout(t); }
  }
}
const base64 = b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(b); });
const blank = () => ({ step: 'landing', letter: '', f: {}, top8: [], picks: [], photo: null, crop: { x: .5, y: .5, z: 1 }, sent: false, mailed: false });
let S = blank(), photo = null, blob = null, url = null, dirty = true, timer;

/* The draft lives only in this browser tab, so a refresh doesn't lose it. */
const keep = () => { clearTimeout(timer); timer = setTimeout(() => { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { try { sessionStorage.setItem(KEY, JSON.stringify({ ...S, photo: null })); } catch {} } }, 250); };
const change = () => { dirty = true; keep(); };
let tt; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };

/* build the repeated controls */
for (const [id, label, ph, max] of FIELDS) {
  const l = document.createElement('label'), i = document.createElement('input'); l.htmlFor = i.id = 'f-' + id; i.placeholder = ph; i.maxLength = max; i.autocomplete = id === 'name' ? 'nickname' : 'off'; i.enterKeyHint = 'next';
  i.oninput = () => { S.f[id] = i.value; change(); }; l.append(label, i); $('fields').append(l);
}
for (const t of TOP) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.t = t;
  b.onclick = () => { const k = S.top8.indexOf(t); if (k >= 0) S.top8.splice(k, 1); else if (S.top8.length < 8) S.top8.push(t); else return toast('That’s your eight. Tap one to swap it out.'); chips(); change(); }; $('chips').append(b); }
for (const k in PICKS) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.id = 'p-' + k; i.onchange = () => { S.picks = Object.keys(PICKS).filter(q => $('p-' + q).checked); keep(); }; l.append(i, PICKS[k]); $('picks').append(l); }
function chips() { all('#chips button').forEach(b => b.setAttribute('aria-pressed', S.top8.includes(b.dataset.t))); $('chips').classList.toggle('full', S.top8.length === 8); $('n8').textContent = S.top8.length + ' of 8'; }
function count() { $('count').textContent = S.letter.length + '/280'; }
$('letter').oninput = e => { S.letter = e.target.value; count(); change(); };

/* photo: resized on the phone, then dragged and zoomed inside the frame */
const cx = $('crop').getContext('2d');
function box(size) { const s = Math.min(photo.naturalWidth, photo.naturalHeight) / S.crop.z, c = S.crop, w = photo.naturalWidth, h = photo.naturalHeight;
  c.x = Math.min(1 - s / 2 / w, Math.max(s / 2 / w, c.x)); c.y = Math.min(1 - s / 2 / h, Math.max(s / 2 / h, c.y)); return [c.x * w - s / 2, c.y * h - s / 2, s, s, 0, 0, size, size]; }
function drawCrop() { $('crop').hidden = $('phototools').hidden = !photo; $('drop').hidden = !!photo; if (photo) { cx.drawImage(photo, ...box(640)); $('zoom').value = S.crop.z; } }
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('photoerr').textContent = '';
  const u = URL.createObjectURL(f);
  try {
    const i = await img(u), k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const g = c.getContext('2d'); g.fillStyle = '#dfe7f5'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    S.photo = c.toDataURL('image/jpeg', .9); photo = await img(S.photo); S.crop = { x: .5, y: photo.naturalHeight > photo.naturalWidth ? .42 : .5, z: 1 }; drawCrop(); change();
  } catch { $('photoerr').textContent = 'That photo couldn’t be opened. Try a JPG or PNG, or take a new one.'; }
  URL.revokeObjectURL(u);
};
$('rmphoto').onclick = () => { photo = S.photo = null; drawCrop(); change(); };
$('zoom').oninput = e => { S.crop.z = +e.target.value; drawCrop(); change(); };
let drag; const cr = $('crop');
cr.style.touchAction = 'none';
cr.onpointerdown = e => { drag = [e.clientX, e.clientY, S.crop.x, S.crop.y]; cr.setPointerCapture(e.pointerId); };
cr.onpointermove = e => { if (!drag) return; const s = Math.min(photo.naturalWidth, photo.naturalHeight) / S.crop.z / cr.clientWidth; S.crop.x = drag[2] - (e.clientX - drag[0]) * s / photo.naturalWidth; S.crop.y = drag[3] - (e.clientY - drag[1]) * s / photo.naturalHeight; drawCrop(); };
cr.onpointerup = cr.onpointercancel = () => { drag = null; change(); };

/* postcard */
let making;
async function make() {
  if (making) await making.catch(() => {});
  if (!dirty && blob) return;
  dirty = false; const t = id => (S.f[id] || '').trim();
  let sq = null; if (photo) { sq = document.createElement('canvas'); sq.width = sq.height = 847; sq.getContext('2d').drawImage(photo, ...box(847)); }
  making = Postcard.render({ name: t('name'), era: t('era'), mood: t('mood'), song: t('song'), letter: S.letter.trim(), top8: S.top8, photo: sq,
    extras: [['status', 'Status'], ['about', 'About me'], ['interests', 'Interests'], ['meet', 'Who I’d like to meet'], ['away', 'Away message']].map(([k, l]) => [l, t(k)]).filter(x => x[1]) });
  try { blob = await making; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); all('.card').forEach(i => i.src = url); }
  catch (e) { dirty = true; throw e; } finally { making = null; }
}
const NAME = 'my-future-space-2027.jpg';
all('.save').forEach(b => b.onclick = async () => {
  if (!blob) { try { await make(); } catch { return toast('The postcard didn’t load. Check your connection and try again.'); } }
  if (PREVIEW) { const d = await claude.use('downloads'); if (!d) return toast('Press and hold the postcard to save it.'); try { await d.save({ filename: NAME, data: blob }); } catch { toast('Not saved. You can also press and hold the postcard.'); } return; }
  // On phones the share sheet has “Save Image”, which puts it in Photos.
  const file = new File([blob], NAME, { type: 'image/jpeg' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = url; a.download = NAME; document.body.append(a); a.click(); a.remove(); toast('Postcard saved.');
});

/* email back in December 2027: sent only from this form, only with consent */
$('mailopen').onclick = () => { const o = $('mail').hidden; $('mail').hidden = !o; $('mailopen').setAttribute('aria-expanded', o); if (o) $('email').focus(); };
$('mail').onsubmit = async e => {
  e.preventDefault(); const m = $('mailmsg'), v = $('email').value.trim(), b = $('mail').querySelector('button'); m.textContent = '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return m.textContent = 'Enter a full email address, like you@example.com.';
  if (!$('consent').checked) return m.textContent = 'Tick the box so we have your OK to store and send it.';
  b.disabled = true; const was = b.textContent; b.textContent = 'Sending…';
  try { if (!PREVIEW) { await make(); await send({ type: 'postcard', email: v, consent: true, postcard: await base64(blob) }); }
    S.mailed = true; $('email').value = ''; mailed(); keep(); }
  catch { m.textContent = 'That didn’t go through. Try again, or save your postcard to your phone now.'; } finally { b.disabled = false; b.textContent = was; }
};
function mailed() { $('maildone').hidden = !S.mailed; $('mailopen').hidden = S.mailed || !LIVE; if (S.mailed) $('mail').hidden = true; $('maildone').textContent = PREVIEW ? 'Preview only: nothing was stored or scheduled.' : 'Scheduled. See you in December 2027.'; }

/* event picks: stay on the phone until “Send my picks” */
$('picksgo').onclick = () => S.picks.length ? go('share') : toast('Choose at least one, or skip.');
$('send').onclick = async () => {
  $('sharemsg').textContent = ''; $('send').disabled = true;
  try { if (!PREVIEW && !S.sent) await send({ type: 'picks', picks: S.picks }); S.sent = true; go('done'); }
  catch { $('sharemsg').textContent = 'Your picks didn’t send. Try again, or skip. Your postcard is safe either way.'; } finally { $('send').disabled = false; }
};
$('reset').onclick = () => { S = blank(); photo = blob = null; dirty = true; if (url) URL.revokeObjectURL(url); url = null; all('.card').forEach(i => i.removeAttribute('src')); try { sessionStorage.removeItem(KEY); } catch {} $('email').value = ''; $('consent').checked = false; $('mail').hidden = true; fill(); go('landing'); };

/* moving between steps; the phone's own back button works too */
function show(step) {
  S.step = step; keep(); all('.step').forEach(s => s.classList.toggle('on', s.id === 's-' + step)); $('bar').hidden = step === 'landing'; $('prog').firstChild.style.width = STEPS.indexOf(step) / (STEPS.length - 1) * 100 + '%'; scrollTo(0, 0);
  if (step === 'keep' || step === 'done') make().catch(() => toast('The postcard didn’t load. Check your connection and go back a step.'));
  if (step === 'share') $('picked').replaceChildren(...S.picks.map(k => { const l = document.createElement('li'); l.textContent = PICKS[k]; return l; }));
  if (step === 'done') $('thanks').textContent = S.sent ? (PREVIEW ? 'Preview only: your picks weren’t sent anywhere.' : 'Your picks are with KeCo. Thank you.') : 'Your postcard is ready to keep.';
}
function go(step) {
  if (!LIVE && (step === 'picks' || step === 'share')) step = S.step === 'done' ? 'keep' : 'done';
  if (step === S.step) return; const first = S.step === 'landing';
  const n = () => { show(step); try { history.pushState({ step }, ''); } catch {} };
  if (first && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const g = document.querySelector('.stage'); g.classList.add('fly'); setTimeout(() => { n(); g.classList.remove('fly'); }, 750); } else n();
}
addEventListener('popstate', e => show(e.state?.step || 'landing'));
$('back').onclick = () => { const i = STEPS.indexOf(S.step); go(S.step === 'done' && !S.picks.length ? 'picks' : STEPS[i - 1]); };
all('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));

function fill() { $('letter').value = S.letter; count(); chips(); mailed(); for (const [id] of FIELDS) $('f-' + id).value = S.f[id] || ''; for (const k in PICKS) $('p-' + k).checked = S.picks.includes(k); drawCrop(); }
(async () => {
  try { const d = JSON.parse(sessionStorage.getItem(KEY)); if (d) S = { ...blank(), ...d }; } catch {}
  if (S.photo) photo = await img(S.photo).catch(() => null);
  fill(); show(S.step); try { history.replaceState({ step: S.step }, ''); } catch {}
  Postcard.ready().catch(() => {});
})();
}
