/* Semua gerakan: rantang yang terbuka saat digulir, meja putar, mangkuk 360 derajat, dan perpindahan layar.
   Kalau pengunjung memilih "kurangi gerakan" di perangkatnya, TENANG bernilai true dan semuanya diam. */
const TENANG = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LANGKAH = .1753;   // jarak antartingkat, dalam satuan lebar gambar

const Gerak = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const jepit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), halus = (x) => { x = jepit(x); return x * x * (3 - 2 * x); };
  const campur = (a, b, t) => a + (b - a) * t;
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const warnaAntara = (a, b, t) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((x, k) => Math.round(campur(x, q[k], t))).join(',')})`; };
  const gelapkah = (h) => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 < 110; };

  let tiap = [], lepas = [], rafId = 0, lalu = 0;
  const putaran = (now) => { const dt = Math.min(.05, (now - lalu) / 1000 || .016); lalu = now; tiap.forEach((f) => f(now / 1000, dt)); rafId = requestAnimationFrame(putaran); };
  const dengar = (el, ev, f, o) => { el.addEventListener(ev, f, o); lepas.push(() => el.removeEventListener(ev, f, o)); };
  const bersih = () => { cancelAnimationFrame(rafId); tiap = []; lepas.forEach((f) => f()); lepas = []; };

  const akar = document.documentElement;
  const warnaAtas = (w, gelap) => { akar.style.setProperty('--atas', w); akar.classList.toggle('atas-gelap', !!gelap); };

  /* ---------- Panggung: rantang terbuka per hari ---------- */
  const panggung = (el) => {
    const lekat = $('.lekat', el), rt = $('.rantang', el), tk = $$('.tk', rt), ttp = $('.ttp', rt), rgk = $('.rgk', rt), teks = $('.hero-teks', el),
      nama = $$('.hb', el), ket = $$('.hk', el), angka = $$('.hn', el), titik = $$('.titik button', el), bahan = $$('.terbang', el), petunjuk = $('.petunjuk', el);
    const warna = ['#ff7a14', ...nama.map((n) => n.dataset.w)], JEDA = .82, MULAI = 1;
    const N = tk.length, TINGGI = 1.47 + (N - 5) * LANGKAH;   // tinggi rantang tertutup dibanding lebarnya
    const HP = [[.06, .62], [.95, .60], [.05, .83], [.96, .80], [.94, .11], [0, 9]];   // letak bahan di layar pembuka versi HP
    let vw, vh, W, W1, kecil, bawah, s = null, mx = 0, my = 0, px = 0, py = 0;
    const ukur = () => { vw = lekat.clientWidth; vh = lekat.clientHeight; kecil = vw < 760;
      W = kecil ? Math.min(vw * 1.02, vh * .50) : Math.min(vw * .47, vh * .86); W1 = kecil ? Math.min(vw * .62, vh * .285 * 1.47 / TINGGI) : Math.min(vw * .40, (vh * .965 - 88) / TINGGI);
      const b = $('.baris', teks); bawah = kecil ? b.offsetTop + b.offsetHeight + 14 + (1.13 + (N - 5) * LANGKAH) * W1 : 0;   // di HP pendek rantang turun, supaya tidak menimpa tombol
      rt.style.setProperty('--w', W + 'px'); };
    ukur(); document.fonts.ready.then(ukur);
    const ro = new ResizeObserver(ukur); ro.observe(lekat); lepas.push(() => ro.disconnect());
    dengar(lekat, 'pointermove', (e) => { if (e.pointerType === 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5; } });
    titik.forEach((b, k) => dengar(b, 'click', () => scrollTo({ top: el.offsetTop + (MULAI + k * JEDA) * vh, behavior: 'smooth' })));
    ket.forEach((n, k) => dengar(n, 'focusin', () => { if (n.style.visibility === 'hidden' || +n.style.opacity < .5) scrollTo({ top: el.offsetTop + (MULAI + k * JEDA) * vh }); }));

    return (now, dt) => {
      const kotak = el.getBoundingClientRect();
      if (kotak.bottom < -50) return;
      const tuju = jepit(-kotak.top / vh, 0, 9);
      s = s === null ? tuju : s + (tuju - s) * (1 - Math.exp(-dt * 10));
      px += (mx - px) * .06; py += (my - py) * .06;
      const buka = halus(s / .95), mentah = jepit((s - MULAI) / JEDA, 0, N - 1), lantai = Math.floor(mentah), d = lantai + halus((mentah - lantai - .22) / .56);
      // wadah
      const s1 = W1 / W, sk = campur(s1, 1, buka), y1 = Math.max(bawah, vh * (kecil ? .955 : .965) - .341 * W * s1), y2 = vh * (kecil ? .63 : .645) + (N - 1 - d) * LANGKAH * W;
      const cx = campur(vw * (kecil ? .5 : .735), vw * .5, buka), cy = campur(y1, y2, buka);
      rt.style.transform = `translate3d(${cx - W / 2 + px * -14}px,${cy - .4 * W + py * -8}px,0) scale(${sk})`;
      // tutup dan rangka
      const o1 = halus((s - .04) / .55), o2 = halus((s - .16) / .7);
      rgk.style.transform = `translate3d(0,${-(.489 + (N - 5) * LANGKAH) * W - o1 * vh * 1.9}px,0)`;
      ttp.style.transform = `translate3d(${o2 * W * .28}px,${-(N * LANGKAH + .007) * W - o2 * vh * 1.5}px,0) rotate(${o2 * 24}deg)`;
      rgk.style.visibility = o1 === 1 ? 'hidden' : ''; ttp.style.visibility = o2 === 1 ? 'hidden' : '';
      // tiap tingkat
      tk.forEach((n, k) => { const r = jepit(d - k, 0, 1.4), e = r * r * (2.4 - r), arah = k % 2 ? 1 : -1;
        n.style.transform = `translate3d(${arah * e * W * .42}px,${-(N - 1 - k) * LANGKAH * W - e * vh * 1.15}px,0) rotate(${arah * e * 16}deg)`;
        n.style.visibility = r >= 1.05 ? 'hidden' : ''; });
      // teks pembuka
      teks.style.opacity = jepit(1 - s * 2.1); teks.style.transform = `translate3d(0,${-s * vh * .42}px,0)`; teks.style.visibility = s > .5 ? 'hidden' : '';
      if (petunjuk) petunjuk.style.opacity = jepit(1 - s * 5);
      lekat.classList.toggle('buka', s > .6);
      // hari
      const masuk = halus((s - .55) / .4);
      nama.forEach((n, k) => { const j = k - d, a = jepit(1 - Math.abs(j) * 1.7) * (k ? 1 : masuk);
        n.style.transform = `translate3d(${j * vw * .75}px,${k === 0 ? (1 - masuk) * vh * .25 : 0}px,0)`; n.style.opacity = a; n.style.visibility = a < .01 ? 'hidden' : '';
        const b = jepit(1 - Math.abs(j) * 3.2) * (k ? 1 : masuk);
        ket[k].style.opacity = angka[k].style.opacity = b; ket[k].style.visibility = angka[k].style.visibility = b < .01 ? 'hidden' : '';
        ket[k].style.transform = `translate3d(0,${j * 70}px,0)`; angka[k].style.transform = `translate3d(0,${j * 110}px,0)`; });
      titik.forEach((b, k) => { const on = Math.round(d) === k && s > .6; if (on !== (b.getAttribute('aria-current') === 'true')) b.setAttribute('aria-current', on); });
      // warna latar
      const c = s < MULAI ? [0, 1, halus((s - .35) / .55)] : [1 + Math.floor(d), Math.min(N, 2 + Math.floor(d)), d - Math.floor(d)];
      const latar = warnaAntara(warna[c[0]], warna[c[1]], c[2]), gelap = gelapkah(warna[c[2] > .5 ? c[1] : c[0]]);
      lekat.style.backgroundColor = latar; lekat.classList.toggle('gelap', gelap);
      if (kotak.bottom > 40) warnaAtas(latar, gelap);
      // bahan melayang
      bahan.forEach((n, k) => { const { x, y, t, v, z } = n._p ||= Object.fromEntries(['x', 'y', 't', 'v', 'z'].map((a) => [a, +n.dataset[a]]));
        const xx = !kecil ? x : HP[k] ? HP[k][0] : x < .5 ? x * .55 : 1 - (1 - x) * .55, yy = (kecil && HP[k] ? HP[k][1] : y) - (s - t) * v;
        if (yy < -.3 || yy > 1.3) { n.style.visibility = 'hidden'; return; }
        n.style.visibility = ''; const u = z * Math.min(1, vw / 1300 + .25);
        n.style.transform = `translate3d(${xx * vw + px * -60 * z + Math.sin(now * .5 + k * 2) * 8}px,${yy * vh + py * -44 * z + Math.sin(now * .8 + k * 1.7) * 12}px,0) translate(-50%,-50%) scale(${u})`;
        bingkai(n, (now * 2.2 + k * 5 + s * 26) % 24); });
    };
  };
  /* bahan melayang: 24 bingkai dalam lembar 6 x 4 */
  const bingkai = (n, f) => { f = Math.floor(((f % 24) + 24) % 24); if (n._f !== f) { n._f = f; n.style.backgroundPosition = `${(f % 6) * 20}% ${Math.floor(f / 6) * 33.333}%`; } };

  /* ---------- Meja putar ---------- */
  const meja = (el) => {
    const roda = $('.roda', el), mk = $$('.roda a', el), info = $$('.mi', el), n = mk.length, S = 360 / n;
    let th = 0, tuju = 0, v = 0, pegang = null, kini = -1, geser = 0;
    const atur = (k) => { kini = k; mk.forEach((m, j) => { m.classList.toggle('pilih', j === k); m.tabIndex = j === k ? 0 : -1; }); info.forEach((m, j) => { m.classList.toggle('pilih', j === k); m.inert = j !== k; });
      const w = info[k].dataset.w; el.style.setProperty('--latar', w); el.dataset.latar = w; el.classList.toggle('gelap', gelapkah(w)); };
    const pilih = (k) => { let d = (k * S - tuju) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; tuju = Math.round((tuju + d) / S) * S; if (TENANG) th = tuju; };
    $$('[data-putar]', el).forEach((b) => dengar(b, 'click', () => { tuju = Math.round(tuju / S) * S + S * +b.dataset.putar; if (TENANG) th = tuju; }));
    mk.forEach((m, j) => dengar(m, 'click', (e) => { if (geser > 6 || j !== kini) { e.preventDefault(); e.stopPropagation(); if (geser <= 6) pilih(j); } }));
    const tangkap = $('.meja-area', el);
    dengar(tangkap, 'keydown', (e) => { const a = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (a) { e.preventDefault(); tuju = Math.round(tuju / S) * S + S * a; if (TENANG) th = tuju; } });
    const sudut = (e) => { const r = roda.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
    dengar(tangkap, 'pointerdown', (e) => { if (e.button) return; pegang = { a: sudut(e), id: e.pointerId }; geser = 0; v = 0; });
    dengar(window, 'pointermove', (e) => { if (!pegang || e.pointerId !== pegang.id) return; const a = sudut(e); let d = a - pegang.a; if (d > 180) d -= 360; if (d < -180) d += 360; pegang.a = a; geser += Math.abs(d) * 5; if (geser > 6) { tuju -= d; th -= d; v = -d; } });
    const lepasPegang = () => { if (!pegang) return; pegang = null; if (geser > 6) tuju = Math.round((tuju + v * 7) / S) * S; };
    dengar(window, 'pointerup', lepasPegang); dengar(window, 'pointercancel', lepasPegang);
    dengar(tangkap, 'dragstart', (e) => e.preventDefault());
    atur(0);
    return (now, dt) => { if (!pegang) th += (tuju - th) * (1 - Math.exp(-dt * 7)); roda.style.transform = `rotate(${-th}deg)`;
      const k = ((Math.round(th / S) % n) + n) % n; if (k !== kini) atur(k); };
  };

  /* ---------- Mangkuk 360 derajat: 36 bingkai dalam lembar 6 x 6 ---------- */
  const putar = (el) => {
    const cv = $('canvas', el), g = cv.getContext('2d'), im = new Image(), id = el.dataset.id;
    let f = 0, v = 0, siap = false, pegang = null, gbr = -1, awal = 0;
    im.onload = () => { siap = true; el.classList.add('siap'); cv.width = im.width / 6; cv.height = im.height / 6; if (!TENANG && !Gerak.sudahPutar) { awal = 1; Gerak.sudahPutar = true; } };
    im.src = `img/putar/${id}.webp`;
    dengar(el, 'pointerdown', (e) => { if (e.button) return; pegang = e.clientX; awal = 0; v = 0; el.setPointerCapture(e.pointerId); el.classList.add('pegang'); });
    dengar(el, 'pointermove', (e) => { if (pegang === null) return; const d = (e.clientX - pegang) / el.clientWidth * 30; pegang = e.clientX; f += d; v = d; });
    const lps = () => { pegang = null; el.classList.remove('pegang'); };
    dengar(el, 'pointerup', lps); dengar(el, 'pointercancel', lps);
    dengar(el, 'keydown', (e) => { const a = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (a) { e.preventDefault(); f += a * 2; } });
    return (now, dt) => { if (!siap) return; if (awal > 0) { awal = Math.max(0, awal - dt / 1.9); f = 36 * (1 - awal) ** 3 * (1 + 3 * awal) ; if (!awal) f = 0; } else if (pegang === null) { f += v; v *= Math.exp(-dt * 4); if (Math.abs(v) < .01) v = 0; }
      const k = ((Math.round(f) % 36) + 36) % 36; if (k === gbr) return; gbr = k; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, (k % 6) * cv.width, Math.floor(k / 6) * cv.height, cv.width, cv.height, 0, 0, cv.width, cv.height); el.setAttribute('aria-valuenow', k * 10); };
  };

  /* ---------- Jalur antar ---------- */
  const jalur = (el) => { const r = $('.kurir', el); let p = 0;
    return (now, dt) => { const k = el.getBoundingClientRect(), h = innerHeight; if (k.top > h || k.bottom < 0) return; const t = jepit((h * .82 - k.top) / (h * .62)); p += (t - p) * (1 - Math.exp(-dt * 6)); el.style.setProperty('--p', p.toFixed(4)); r.style.setProperty('--goyang', `${Math.sin(p * 46) * 4 * (p > .01 && p < .99 ? 1 : 0)}deg`);
      $$('li', el).forEach((l, j, a) => l.classList.toggle('lewat', p >= j / (a.length - 1) - .04)); }; };

  /* ---------- Angka bergulir ---------- */
  const ingat = {};
  const fmt = (x, e) => (e.dataset.rp !== undefined ? 'Rp' : '') + Math.round(x).toLocaleString('id-ID');
  const gulung = (root = document) => $$('[data-nk]', root).forEach((e) => { const k = e.dataset.nk, b = +e.dataset.n, a = ingat[k]; ingat[k] = b; if (a === undefined || a === b || TENANG) return;
    const t0 = performance.now(); e.textContent = fmt(a, e); const j = (t) => { if (!e.isConnected) return; const p = jepit((t - t0) / 520), q = 1 - (1 - p) ** 3; e.textContent = fmt(campur(a, b, q), e); if (p < 1 && ingat[k] === b) requestAnimationFrame(j); else e.textContent = fmt(ingat[k], e); }; requestAnimationFrame(j); });

  /* ---------- Mangkuk terbang ke tas ---------- */
  const keTas = (id) => { const tas = $('#tas'), asal = $$(`[data-mangkuk="${id}"]`).find((n) => { const r = n.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
    if (TENANG || !tas || !asal) return; const a = asal.getBoundingClientRect(), b = tas.getBoundingClientRect(), u = Math.min(a.width, a.height, 320), n = document.createElement('img');
    n.src = `img/atas/${id}.webp`; n.alt = ''; n.className = 'melayang'; n.style.cssText = `width:${u}px;height:${u}px;left:${a.left + a.width / 2 - u / 2}px;top:${a.top + a.height / 2 - u / 2}px`; document.body.append(n);
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    n.animate([{ transform: 'none' }, { transform: `translate(${dx * .35}px,${dy * .35 - 130}px) scale(.62) rotate(150deg)`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(.08) rotate(400deg)` }], { duration: 720, easing: 'cubic-bezier(.45,.05,.5,1)' }).onfinish = () => { n.remove(); const t = $('#tas'); if (t) t.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }); }; };

  /* ---------- Bahan jatuh (extra protein, pembayaran berhasil) ---------- */
  const semprot = (el, jenis, cara) => { if (TENANG || !el) return; const r = el.getBoundingClientRect();
    jenis.forEach((j, k) => { const n = document.createElement('i'), u = cara === 'jatuh' ? 110 : 70 + (k % 4) * 22; n.className = 'bahan melayang'; n.style.cssText = `background-image:url(img/lepas/${j}.webp);width:${u}px;height:${u}px;left:${r.left + r.width / 2 - u / 2}px;top:${r.top + r.height * (cara === 'jatuh' ? .42 : .3) - u / 2}px`; (cara === 'jatuh' ? document.body : el.parentNode).append(n);
      const a = (k / jenis.length - .5) * 2.5, L = 300 + (k * 97) % 260, x = cara === 'jatuh' ? (k - (jenis.length - 1) / 2) * 90 : Math.sin(a) * L, lama = cara === 'jatuh' ? 620 + k * 90 : 1500 + (k * 130) % 500;
      const gerak = cara === 'jatuh' ? n.animate([{ transform: `translate(${x * 1.5}px,-70vh)` }, { transform: `translate(${x}px,0)`, offset: .75, easing: 'ease-out' }, { transform: `translate(${x}px,0) scale(1.1,.85)`, offset: .82, opacity: 1 }, { transform: `translate(${x}px,14px) scale(.5)`, opacity: 0 }], { duration: lama, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'both' })
        : n.animate([{ transform: 'translate(0,60px) scale(.2)', opacity: 0 }, { opacity: 1, offset: .08 }, { transform: `translate(${x * .75}px,${-L * 1.1}px) scale(1)`, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${x * 1.25}px,90vh) scale(1)` }], { duration: lama, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both' });
      const t0 = performance.now(), jln = () => { if (!n.isConnected) return; bingkai(n, (performance.now() - t0) / 34 + k * 4); requestAnimationFrame(jln); }; jln(); gerak.onfinish = () => n.remove(); }); };

  /* ---------- Pindah layar ---------- */
  let titikKlik = null;
  addEventListener('pointerdown', (e) => { titikKlik = [e.clientX, e.clientY, performance.now()]; }, true);
  const alihkan = (fn, pindah) => {
    if (TENANG || !document.startViewTransition || document.hidden) { fn(); return Promise.resolve(); }
    const k = titikKlik && performance.now() - titikKlik[2] < 900 ? titikKlik : [innerWidth / 2, innerHeight];
    akar.style.setProperty('--kx', k[0] + 'px'); akar.style.setProperty('--ky', k[1] + 'px'); akar.classList.toggle('pindah', !!pindah);
    const t = document.startViewTransition(fn); t.ready.catch(() => {}); t.finished.catch(() => {}).then(() => akar.classList.remove('pindah')); return t.updateCallbackDone.catch(() => {});
  };

  /* ---------- Pasang di layar yang baru digambar ---------- */
  const pasang = () => {
    bersih();
    const bagian = $$('[data-latar]');
    const p = $('.panggung'); if (p && !TENANG) tiap.push(panggung(p));
    const m = $('.meja'); if (m) tiap.push(meja(m));
    const q = $('.putar'); if (q) tiap.push(putar(q));
    $$('.jalur').forEach((j) => (TENANG ? (j.style.setProperty('--p', 1), $$('li', j).forEach((l) => l.classList.add('lewat'))) : tiap.push(jalur(j))));
    $$('.terbang.diam').forEach((n, k) => { const f0 = k * 5; bingkai(n, f0); if (!TENANG) tiap.push((now) => { bingkai(n, now * 2.2 + f0); n.style.translate = `0 ${Math.sin(now * .8 + k * 1.9) * 12}px`; }); });
    if (p && TENANG) $$('.terbang', p).forEach((n, k) => { bingkai(n, k * 5); n.style.left = n.dataset.x * 100 + '%'; n.style.top = n.dataset.y * 100 + 'svh'; n.style.display = +n.dataset.t || innerWidth < 760 ? 'none' : ''; });
    // warna bilah atas mengikuti bagian yang sedang lewat di bawahnya
    if (bagian.length) tiap.push(() => { for (const b of bagian) { if (b.classList.contains('panggung') && !TENANG) continue; const r = b.getBoundingClientRect(); if (r.top <= 40 && r.bottom > 40) { if (b.dataset.latar !== warnaAtas.kini) { warnaAtas.kini = b.dataset.latar; warnaAtas(b.dataset.latar, gelapkah(b.dataset.latar)); } return; } } warnaAtas.kini = null; });
    warnaAtas.kini = null;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('tampak'); io.unobserve(e.target); } }), { threshold: .35 });
    $$('.jatuh-saat-tampak').forEach((n) => (TENANG ? n.classList.add('tampak') : io.observe(n))); lepas.push(() => io.disconnect());
    gulung(); lalu = performance.now(); rafId = requestAnimationFrame(putaran);
  };
  return { pasang, gulung, keTas, semprot, alihkan, gelapkah, warnaAtas };
})();
