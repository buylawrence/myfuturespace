// Draws the finished postcard on a canvas, entirely on the guest's phone.
// Coordinates are the pixel positions in the original 1377-wide postcard design.
const Postcard = (() => {
  const TAN = '#f0d9bd', WHITE = '#fff', W = 1377, F = 'Barlow, system-ui, sans-serif';
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  let art;
  const ready = () => art ||= Promise.all([
    ...['card.jpg', 'frame.webp', 'stamp.webp', 'dear.png'].map(f => load('assets/' + f)),
    ...['400', '500', '600'].map(w => document.fonts.load(w + ' 40px Barlow', 'Aéā'))
  ]).catch(e => { art = null; throw e; });

  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter() : null;
  const chars = s => seg ? [...seg.segment(s)].map(x => x.segment) : Array.from(s);
  // Letter-spacing is done by hand: canvas letterSpacing is missing in many iPhones.
  // Joined scripts (Arabic, Devanagari…) must not be split, so they get none.
  const joined = s => /[\u0590-\u109f\u1780-\u17ff]/.test(s);
  const font = (c, px, wt = 400) => c.font = `${wt} ${px}px ${F}`;
  function width(c, s, tr) { return c.measureText(s).width + (joined(s) ? 0 : tr * (chars(s).length - 1)); }
  function line(c, s, x, y, tr = 0, align = 'left') {
    const w = width(c, s, tr); if (align === 'center') x -= w / 2;
    if (!tr || joined(s)) { c.fillText(s, x, y); return w; }
    let done = ''; const all = chars(s);
    all.forEach((ch, i) => { c.fillText(ch, x + c.measureText(done).width + tr * i, y); done += ch; });
    return w;
  }
  function fit(c, s, px, min, max, em, wt) { for (; px > min; px -= 1) { font(c, px, wt); if (width(c, s, px * em) <= max) break; } font(c, px, wt); return px; }
  function wrap(c, s, max, tr = 0) {
    const out = [];
    for (const para of s.split(/\n+/)) {
      let cur = '';
      for (let word of para.trim().split(/\s+/)) {
        while (width(c, word, tr) > max) { // break words longer than a line
          let k = chars(word), n = k.length; while (n > 1 && width(c, k.slice(0, n).join(''), tr) > max) n--;
          if (cur) { out.push(cur); cur = ''; } out.push(k.slice(0, n).join('')); word = k.slice(n).join('');
        }
        const t = cur ? cur + ' ' + word : word;
        if (width(c, t, tr) > max) { out.push(cur); cur = word; } else cur = t;
      }
      if (cur) out.push(cur);
    }
    return out;
  }
  function round(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function glass(c, x, y, w, h, r) {
    let g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(150,170,205,.36)'); g.addColorStop(.5, 'rgba(90,110,145,.34)'); g.addColorStop(1, 'rgba(70,88,120,.42)');
    round(c, x, y, w, h, r); c.fillStyle = g; c.fill();
    g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(240,246,255,.95)'); g.addColorStop(.35, 'rgba(180,198,228,.45)'); g.addColorStop(.7, 'rgba(180,198,228,.4)'); g.addColorStop(1, 'rgba(240,246,255,.9)');
    c.strokeStyle = g; c.lineWidth = 5; c.stroke();
    if (h > 200) { round(c, x + 26, y + 26, w - 52, h - 52, r - 20); c.lineWidth = 2; c.strokeStyle = 'rgba(210,224,248,.35)'; c.stroke(); }
  }
  function chip(c, label, x, y, px) {
    font(c, px); const w = width(c, label, 1) + 26; round(c, x, y, w, 45, 20); c.fillStyle = '#2c5a8e'; c.fill();
    c.fillStyle = WHITE; line(c, label, x + 13, y + 22.5 + px * .36, 1); return w;
  }
  function top8Title(c, x, y) {
    c.fillStyle = TAN; font(c, 62); x += line(c, 'MY', x, y, 1) + 2; c.fillStyle = WHITE; font(c, 62, 600); x += line(c, 'TOP', x, y, 1) + 3; c.fillStyle = TAN; font(c, 62); line(c, '8', x, y);
  }
  const short = s => (s === 'Financial Growth' ? 'Growth' : s).toUpperCase();

  // One pass lays out and draws; run first on a scratch context to learn the height.
  function paint(c, d, H, [bg, frame, stamp, dear]) {
    c.textBaseline = 'alphabetic'; c.shadowColor = 'transparent';
    c.drawImage(bg, 0, 0);
    const top = d.top8.map(short), side = d.photo && (top.length || d.mood), dx = d.photo && !side ? 100 : 0;
    let mid, y;
    if (d.photo) {
      mid = 588 + dx;
      c.save(); round(c, 164 + dx, 722, 847, 844, 46); c.clip(); c.drawImage(d.photo, 164 + dx, 722, 847, 847); c.restore();
      c.drawImage(frame, 106 + dx, 663);
      const name = d.name.toUpperCase(), era = d.era;
      if (name) { c.fillStyle = TAN; const p = fit(c, name, 92, 40, 800, .13); line(c, name, mid, 1624 + p * .36, p * .13, 'center'); }
      if (era) { c.fillStyle = WHITE; const p = fit(c, era, 48, 26, 800, .1); line(c, era, mid, 1748 + p * .36, p * .1, 'center'); }
      if (d.mood) {
        font(c, 44); let rows = wrap(c, d.mood, 250), p = 44; while (rows.length > 4 && p > 26) { p -= 2; font(c, p); rows = wrap(c, d.mood, 250); }
        const h = p * 1.12, base = (top.length ? 1284 : 1800) - (rows.length - 1) * h;
        c.shadowColor = 'rgba(4,10,30,.9)'; c.shadowBlur = 16;
        c.fillStyle = TAN; font(c, 30, 500); line(c, 'MOOD', 1100, base - p - 6, 5);
        c.fillStyle = WHITE; font(c, p); rows.forEach((r, i) => c.fillText(r, 1100, base + i * h)); c.shadowColor = 'transparent';
      }
      if (top.length) {
        top8Title(c, 1098, 1390); let px = 43; for (const t of top) px = Math.min(px, fit(c, t, 43, 24, 226, .02));
        top.forEach((t, i) => chip(c, t, 1100, 1425 + i * 48.4, px));
      }
      y = 1831;
    } else {
      mid = W / 2; y = 640;
      const name = d.name.toUpperCase();
      if (name || d.era || d.mood) {
        const rows = [name && ['n', name, 170], d.era && ['e', d.era, 92], d.mood && ['m', 'Mood: ' + d.mood, 82]].filter(Boolean), h = rows.reduce((a, r) => a + r[2], 130);
        glass(c, 108, y + 90, W - 216, h, 84); let yy = y + 90 + 65;
        for (const [k, s, rh] of rows) {
          const p = fit(c, s, k === 'n' ? 124 : k === 'e' ? 60 : 46, 26, W - 380, k === 'm' ? .04 : .11); c.fillStyle = k === 'n' ? TAN : WHITE;
          line(c, s, mid, yy + rh / 2 + p * .36, p * (k === 'm' ? .04 : .11), 'center'); yy += rh;
        }
        y += 90 + h;
      } else y += 40;
      if (top.length) {
        font(c, 62); top8Title(c, mid - 118, y + 118); let row = [], rows = [row], w = 0; y += 158;
        for (const t of top) { font(c, 43); const cw = width(c, t, 1) + 26; if (w + cw > 1060) { rows.push(row = []); w = 0; } row.push([t, cw]); w += cw + 14; }
        for (const r of rows) { let x = mid - (r.reduce((a, q) => a + q[1] + 14, -14)) / 2; for (const [t, cw] of r) { chip(c, t, x, y, 43); x += cw + 14; } y += 60; }
      }
    }
    c.drawImage(stamp, 750, 30);
    if (!d.photo) mid = W / 2; else mid += dx ? 0 : 20;
    if (d.song) {
      const s = d.song.toUpperCase(), p = fit(c, s, 41, 24, 850, .13), tw = width(c, s, p * .13), x = mid - (tw + 82) / 2, cy = y + 50;
      const g = c.createRadialGradient(x + 28, cy, 6, x + 28, cy, 30); g.addColorStop(0, '#4a6fb0'); g.addColorStop(1, '#1f3f7c');
      c.shadowColor = '#4f96ff'; c.shadowBlur = 16; c.beginPath(); c.arc(x + 28, cy, 26, 0, 7); c.fillStyle = g; c.fill(); c.strokeStyle = '#7fb2ff'; c.lineWidth = 3; c.stroke(); c.shadowColor = 'transparent';
      c.fillStyle = '#e8f1ff'; c.beginPath(); c.moveTo(x + 20, cy - 10); c.lineTo(x + 38, cy); c.lineTo(x + 20, cy + 10); c.fill();
      c.fillStyle = TAN; line(c, s, x + 82, cy + p * .36, p * .13); y += 84;
    }
    if (d.letter) {
      c.drawImage(dear, mid - 312, y + 87); font(c, 47); c.fillStyle = WHITE; const rows = wrap(c, d.letter, 800, .9);
      rows.forEach((r, i) => line(c, r, mid, y + 271 + i * 52, .9, 'center')); y += 271 + (rows.length - 1) * 52 + 14;
    }
    if (d.extras.length) {
      const cols = d.extras.length > 1 ? 2 : 1, cw = cols > 1 ? 520 : 1080, gap = 60, x0 = (W - (cols > 1 ? cw * 2 + gap : cw)) / 2; y += 96;
      c.fillStyle = 'rgba(180,205,245,.35)'; c.fillRect(x0, y - 18, W - 2 * x0, 2); y += 40;
      for (let i = 0; i < d.extras.length; i += cols) {
        let most = 0;
        d.extras.slice(i, i + cols).forEach(([k, v], j) => {
          const x = x0 + j * (cw + gap); c.fillStyle = TAN; font(c, 28, 500); line(c, k.toUpperCase(), x, y + 20, 3.4);
          font(c, 38); c.fillStyle = WHITE; const rows = wrap(c, v, cw); rows.forEach((r, n) => c.fillText(r, x, y + 66 + n * 44)); most = Math.max(most, rows.length);
        });
        y += 66 + most * 44 + 18;
      }
      y -= 40;
    }
    const foot = Math.max(y + 135, 1900), fm = d.extras.length ? W / 2 : mid;
    c.fillStyle = TAN; font(c, 42); line(c, 'THE JOURNEY IS YOURS', fm, foot, 6, 'center');
    c.fillStyle = WHITE; font(c, 34, 500); line(c, 'KECO', fm, foot + 58, 13, 'center');
    return Math.min(4000, Math.round(foot + 118));
  }
  async function render(d) {
    const a = (await ready()).slice(0, 4), cv = document.createElement('canvas'); cv.width = W; cv.height = 8;
    const h = paint(cv.getContext('2d'), d, 0, a); cv.height = h; paint(cv.getContext('2d'), d, h, a);
    return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .94));
  }
  return { render, ready };
})();
