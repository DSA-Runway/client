/* DSARunway animation library.
   Every animation is a pure function of time: draw(ctx, t) paints one 1280x720 frame for t seconds.
   That makes them loop cleanly, scrub, pause, and render to video frame by frame.
   Usage in a page:  DSRAnims.play(canvasElement, 'binarySearch')
   Fonts expected: Bricolage Grotesque, IBM Plex Mono, IBM Plex Sans, Playfair Display. */
(function (root) {
  var W = 1280, H = 720;
  var C = { bg: '#0e1012', pan: '#15171a', hair: '#30343a', line: '#474c53', ink: '#eef0ea', mut: '#a2a8a1', amb: '#f59e0b', grn: '#45d18f', blu: '#86a8ff', red: '#ff7a66', dk: '#131517' };
  var F = {
    d: function (s) { return '700 ' + s + "px 'Bricolage Grotesque', system-ui, sans-serif"; },
    m: function (s, w) { return (w || 500) + ' ' + s + "px 'IBM Plex Mono', monospace"; },
    s: function (s, w) { return (w || 400) + ' ' + s + "px 'IBM Plex Sans', sans-serif"; }
  };
  var clamp = function (x, a, b) { return Math.min(b === undefined ? 1 : b, Math.max(a || 0, x)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var rnd = function (seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  function box(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r === undefined ? 4 : r); }
  function text(ctx, s, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); }
  // where we are inside a stepped animation: i = current step, p = eased progress into it
  function stepAt(t, stepDur, count, inDur) { var i = Math.min(count - 1, Math.floor(t / stepDur)); return { i: i, p: ease((t - i * stepDur) / (inDur || 0.5)) }; }

  function stage(ctx, title, sub, foot) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(238,240,234,.055)';
    for (var y = 12; y < H; y += 24) for (var x = 12; x < W; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
    ctx.letterSpacing = '-2px'; text(ctx, title, 64, 104, F.d(58), C.ink); ctx.letterSpacing = '0px';
    text(ctx, sub, 66, 138, F.m(17), C.mut);
    if (foot) text(ctx, foot, 64, H - 46, F.m(15), C.mut);
    ctx.font = "700 24px 'Playfair Display', serif"; ctx.textAlign = 'left';
    var w1 = ctx.measureText('DSA').width, w2 = ctx.measureText('Runway').width, lx = W - 64 - w1 - w2;
    ctx.fillStyle = C.ink; ctx.fillText('DSA', lx, H - 44); ctx.fillStyle = C.amb; ctx.fillText('Runway', lx + w1, H - 44);
  }
  function plate(ctx, cx, y, label, bg, fg, alpha) {
    ctx.save(); ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.font = F.m(14, 600);
    var w = ctx.measureText(label).width + 18; box(ctx, cx - w / 2, y, w, 26, 3); ctx.fillStyle = bg; ctx.fill();
    text(ctx, label, cx, y + 18, F.m(14, 600), fg, 'center'); ctx.restore();
  }
  function codePanel(ctx, x, y, w, lines, active, heading) {
    var lh = 34, h = lines.length * lh + 64;
    box(ctx, x, y, w, h, 6); ctx.fillStyle = C.pan; ctx.fill(); ctx.strokeStyle = C.hair; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, (heading || 'WHAT THE CODE IS DOING'), x + 20, y + 30, F.m(12), C.mut);
    if (active >= 0) { box(ctx, x + 8, y + 44 + active * lh, w - 16, lh - 4, 3); ctx.fillStyle = C.amb; ctx.fill(); }
    for (var i = 0; i < lines.length; i++) {
      var on = Math.abs(active - i) < 0.5;
      text(ctx, lines[i], x + 20, y + 66 + i * lh, F.m(15, on ? 600 : 400), on ? C.dk : '#d8dbd4');
    }
    return h;
  }
  function fadeEnds(ctx, t, dur) { var a = 1 - clamp(Math.min(t / 0.35, (dur - t) / 0.35)); if (a > 0) { ctx.fillStyle = 'rgba(14,16,18,' + a + ')'; ctx.fillRect(0, 0, W, H); } }
  function threshold(ctx, x, y, h) { ctx.fillStyle = C.ink; for (var k = 0; k < 6; k++) ctx.fillRect(x, y + k * (h / 6) + 1, 30, h / 6 - 5); }

  /* ---------- 1. Runway at night: an endless low pass, loops every 8 s ---------- */
  function runwayScene(ctx, t, o) {
    var camZ = o.camZ, camX = 0.5 * Math.sin(t * Math.PI / 4), camH = o.camH;
    var hy = o.hy, vx = W * 0.64 + 6 * Math.sin(t * Math.PI / 4), f = 820, blur = o.blur;
    var P = function (X, dz, Y) { return [vx + f * (X - camX) / dz, hy + f * (camH - (Y || 0)) / dz]; };
    var g = ctx.createLinearGradient(0, 0, 0, hy); g.addColorStop(0, '#03050a'); g.addColorStop(0.6, '#0a1020'); g.addColorStop(1, '#1b1a22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy + 1);
    var r = rnd(7), i;
    for (i = 0; i < 260; i++) { var sx = r() * W, sy = r() * H * 0.86; if (sy > hy - 6) continue; var tw = 0.45 + 0.35 * Math.sin(t * Math.PI / 4 * (1 + Math.floor(r() * 6)) + r() * 6); ctx.fillStyle = 'rgba(220,228,255,' + tw * (1 - 0.8 * sy / hy) + ')'; ctx.fillRect(sx, sy, 1.6, 1.6); }
    // wide, flat city glow on the horizon
    ctx.save(); ctx.translate(vx, hy); ctx.scale(1, 0.34); var hz = ctx.createRadialGradient(0, 0, 0, 0, 0, 760); hz.addColorStop(0, 'rgba(255,170,60,.42)'); hz.addColorStop(0.35, 'rgba(245,130,30,.16)'); hz.addColorStop(1, 'rgba(245,120,11,0)'); ctx.fillStyle = hz; ctx.beginPath(); ctx.arc(0, 0, 760, Math.PI, 0); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#050608'; ctx.fillRect(0, hy, W, H - hy);
    // skyline: tower with a beacon, terminal blocks with lit windows
    ctx.fillStyle = '#07080c'; var bl = rnd(21);
    for (i = 0; i < 26; i++) { var bx = bl() * W, bw = 30 + bl() * 90, bh = 6 + bl() * 22; ctx.fillStyle = '#07080c'; ctx.fillRect(bx, hy - bh, bw, bh); for (var wv = 0; wv < bw / 7; wv++) if (bl() < 0.5) { ctx.fillStyle = 'rgba(255,214,150,' + (0.25 + 0.5 * bl()) + ')'; ctx.fillRect(bx + 3 + wv * 7, hy - 3 - Math.floor(bl() * (bh / 5)) * 5, 2, 2); } }
    ctx.fillStyle = '#07080c'; ctx.fillRect(238, hy - 78, 7, 78); ctx.fillRect(226, hy - 92, 31, 16); ctx.fillStyle = 'rgba(160,220,255,.5)'; ctx.fillRect(229, hy - 88, 25, 5);
    var bk = Math.pow(Math.max(0, Math.sin(t * Math.PI)), 6); ctx.fillStyle = 'rgba(255,60,40,' + (0.25 + 0.75 * bk) + ')'; ctx.beginPath(); ctx.arc(241.5, hy - 96, 2.5 + 3 * bk, 0, 7); ctx.fill();
    // runway surface, slightly wet
    var a = P(-23, 3.2), b = P(23, 3.2), c = P(23, 5000), d = P(-23, 5000);
    var rg = ctx.createLinearGradient(0, hy, 0, H); rg.addColorStop(0, '#0d0e12'); rg.addColorStop(1, '#24262b');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill();
    var off = camZ % 60, z0, z1, q, k;
    var quad = function (X0, X1, za, zb, col) { var p0 = P(X0, za), p1 = P(X1, za), p2 = P(X1, zb), p3 = P(X0, zb); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.fill(); };
    for (q = -1; q < 70; q++) { z0 = q * 60 - off; z1 = z0 + 30; if (z1 < 3.4) continue; z0 = Math.max(z0, 3.4); var fa = Math.exp(-z0 / 420); quad(-0.2, 0.2, z0, z1, 'rgba(238,240,234,' + 0.3 * fa + ')'); }
    quad(-21.4, -20.8, 3.4, 4000, 'rgba(238,240,234,.3)'); quad(20.8, 21.4, 3.4, 4000, 'rgba(238,240,234,.3)');
    // lights, drawn far to near with additive blending
    ctx.globalCompositeOperation = 'lighter';
    var light = function (X, dz, rgb, power, Y) {
      if (dz < 2.2) return; var p = P(X, dz, Y), pp = P(X, dz + blur, Y), rad = clamp(f * 0.2 * power / dz, dz > 700 ? 0.8 : 1.1, 30), al = Math.min(1, 1.25 * Math.exp(-dz / 1500));
      if (p[0] < -120 || p[0] > W + 120 || p[1] > H + 120) return;
      var R = rad * 6, gl = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); gl.addColorStop(0, 'rgba(' + rgb + ',' + 0.7 * al + ')'); gl.addColorStop(0.2, 'rgba(' + rgb + ',' + 0.22 * al + ')'); gl.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(' + rgb + ',' + al + ')'; ctx.lineWidth = rad * 1.25; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(pp[0], pp[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      var wl = rad * 12, wet = ctx.createLinearGradient(0, p[1], 0, p[1] + wl); wet.addColorStop(0, 'rgba(' + rgb + ',' + 0.15 * al + ')'); wet.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = wet; ctx.fillRect(p[0] - rad, p[1], rad * 2, wl);
    };
    var o15 = camZ % 15, o30 = camZ % 30, o480 = camZ % 480;
    for (k = 110; k >= 0; k--) { var dt = k * 30 - o30; light(-70, dt, '70,120,255', 0.9, 0.3); light(86, dt, '70,120,255', 0.9, 0.3); }
    for (k = 220; k >= 0; k--) light(0, k * 15 - o15, '255,244,220', 0.7);
    for (k = 110; k >= 0; k--) { var tz = k * 30 - o30; [-12.5, -11, -9.5, 9.5, 11, 12.5].forEach(function (X) { light(X, tz, '255,240,210', 0.5); }); }
    for (k = 90; k >= 0; k--) { var dz = k * 60 - off; light(-24.5, dz, '255,226,170', 1.7, 0.35); light(24.5, dz, '255,226,170', 1.7, 0.35); }
    for (k = 0; k < 8; k++) { var pz = 200 + k * 480 - o480; for (var j = 0; j < 4; j++) light(-36 - j * 3.2, pz, j < 2 ? '255,255,255' : '255,50,30', 2.2, 0.7); }
    ctx.globalCompositeOperation = 'source-over';
    var fog = ctx.createLinearGradient(0, hy - 26, 0, hy + 60); fog.addColorStop(0, 'rgba(30,24,22,0)'); fog.addColorStop(0.42, 'rgba(60,40,24,.42)'); fog.addColorStop(1, 'rgba(10,10,12,0)'); ctx.fillStyle = fog; ctx.fillRect(0, hy - 26, W, 86);
    var vg = ctx.createRadialGradient(W * 0.62, H * 0.56, H * 0.32, W * 0.62, H * 0.56, W * 0.82); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (o.cloud > 0) { var cr = rnd(5); for (i = 0; i < 9; i++) { var cy2 = ((cr() + o.cloud * (0.6 + cr())) % 1.3) * H - 80, cg = ctx.createLinearGradient(0, cy2, 0, cy2 + 150); cg.addColorStop(0, 'rgba(150,160,185,0)'); cg.addColorStop(0.5, 'rgba(150,160,185,' + 0.11 * Math.min(1, o.cloud * 2.5) + ')'); cg.addColorStop(1, 'rgba(150,160,185,0)'); ctx.fillStyle = cg; ctx.fillRect(0, cy2, W, 150); } }
    var gr = rnd(1000 + Math.round(t * 30)); for (i = 0; i < 2600; i++) { ctx.fillStyle = 'rgba(255,255,255,' + 0.05 * gr() + ')'; ctx.fillRect(gr() * W, gr() * H, 1.5, 1.5); }
    if (o.fade > 0) { ctx.fillStyle = 'rgba(4,5,8,' + o.fade + ')'; ctx.fillRect(0, 0, W, H); }
  }
  // level pass: loops seamlessly every 8 s
  function runwayNight(ctx, t) { runwayScene(ctx, t, { camZ: 60 * t, camH: 3.0 + 0.1 * Math.sin(t * Math.PI / 2), hy: H * 0.5, blur: 1.8, cloud: 0, fade: 0 }); }
  // takeoff: accelerate down the runway, rotate, climb through thin cloud, fade and start again (12 s)
  function takeoff(ctx, t) {
    var roll = Math.min(t, 6.5), v = 22 + 9 * roll, z = 22 * roll + 4.5 * roll * roll + Math.max(0, t - 6.5) * (22 + 9 * 6.5);
    var up = ease((t - 5.6) / 3.2), climb = Math.pow(ease((t - 6.3) / 5.2), 1.6);
    runwayScene(ctx, t, { camZ: z, camH: 3 + 150 * climb, hy: H * (0.5 + 0.36 * up), blur: 0.5 + v / 34, cloud: clamp((t - 8.6) / 3), fade: 1 - clamp(Math.min(t / 0.7, (12 - t) / 0.9)) });
  }

  /* ---------- 2. Binary search on a runway-shaped array ---------- */
  var BS_A = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
  var BS = [
    { lo: 0, hi: 9, mid: -1, line: 1, msg: 'Search space is the whole runway: index 0 to 9.' },
    { lo: 0, hi: 9, mid: 4, line: 3, msg: 'mid = (0 + 9) // 2 = 4.  nums[4] is 16.' },
    { lo: 5, hi: 9, mid: -1, line: 6, msg: '16 < 23, so everything up to index 4 is out.  low = 5.' },
    { lo: 5, hi: 9, mid: 7, line: 3, msg: 'mid = (5 + 9) // 2 = 7.  nums[7] is 56.' },
    { lo: 5, hi: 6, mid: -1, line: 8, msg: '56 > 23, so everything from index 7 is out.  high = 6.' },
    { lo: 5, hi: 6, mid: 5, line: 3, msg: 'mid = (5 + 6) // 2 = 5.  nums[5] is 23.' },
    { lo: 5, hi: 6, mid: 5, found: true, line: 4, msg: '23 is the target. Found at index 5 after 3 comparisons.' },
    { lo: 5, hi: 6, mid: 5, found: true, line: 4, msg: '23 is the target. Found at index 5 after 3 comparisons.' }
  ];
  var BS_CODE = ['def binary_search(nums, target):', '    low, high = 0, len(nums) - 1', '    while low <= high:', '        mid = (low + high) // 2', '        if nums[mid] == target: return mid', '        if nums[mid] < target:', '            low = mid + 1', '        else:', '            high = mid - 1', '    return -1'];
  function binarySearch(ctx, t) {
    var st = stepAt(t, 1.25, BS.length), cur = BS[st.i], prev = BS[Math.max(0, st.i - 1)], p = st.p;
    stage(ctx, 'Binary search', 'target = 23  ·  O(log n) time  ·  O(1) space', 'index = distance down the runway');
    var x0 = 100, cs = 56, gap = 9, cy = 330, cx = function (i) { return x0 + i * (cs + gap) + cs / 2; };
    threshold(ctx, x0 - 46, cy, cs); threshold(ctx, x0 + 10 * (cs + gap) + 6, cy, cs);
    ctx.strokeStyle = '#5d636a'; ctx.lineWidth = 2; ctx.setLineDash([18, 12]); ctx.beginPath(); ctx.moveTo(x0, cy + cs / 2); ctx.lineTo(x0 + 10 * (cs + gap) - gap, cy + cs / 2); ctx.stroke(); ctx.setLineDash([]);
    for (var i = 0; i < 10; i++) {
      var inP = i >= prev.lo && i <= prev.hi, inC = i >= cur.lo && i <= cur.hi, al = lerp(inP ? 1 : 0.24, inC ? 1 : 0.24, p);
      var mA = (cur.mid === i ? p : 0) + (prev.mid === i && cur.mid !== i ? 1 - p : 0); if (prev.mid === i && cur.mid === i) mA = 1;
      var lift = -8 * mA, x = cx(i) - cs / 2, col = cur.found && cur.mid === i ? C.grn : C.amb;
      ctx.save(); ctx.globalAlpha = al;
      box(ctx, x, cy + lift, cs, cs, 4); ctx.fillStyle = C.pan; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
      if (mA > 0) { ctx.globalAlpha = al * mA; ctx.shadowColor = col; ctx.shadowBlur = 26; box(ctx, x, cy + lift, cs, cs, 4); ctx.fillStyle = col; ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = al; }
      text(ctx, String(BS_A[i]), cx(i), cy + lift + 36, F.m(22, 600), mA > 0.5 ? C.dk : C.ink, 'center');
      text(ctx, String(i), cx(i), cy + cs + 26, F.m(13), C.mut, 'center'); ctx.restore();
    }
    plate(ctx, lerp(cx(prev.lo), cx(cur.lo), p), cy - 46, 'LOW', C.blu, C.dk);
    plate(ctx, lerp(cx(prev.hi), cx(cur.hi), p), cy - 78, 'HIGH', C.blu, C.dk);
    var hx = lerp(cx(prev.hi), cx(cur.hi), p); ctx.strokeStyle = C.blu; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, cy - 52); ctx.lineTo(hx, cy - 22); ctx.stroke();
    if (cur.mid >= 0) plate(ctx, cx(cur.mid), cy + cs + 40, 'MID', cur.found ? C.grn : C.amb, C.dk, prev.mid === cur.mid ? 1 : p);
    if (cur.found) { var rp = (t * 1.2) % 1; ctx.strokeStyle = 'rgba(69,209,143,' + (1 - rp) + ')'; ctx.lineWidth = 3; box(ctx, cx(5) - cs / 2 - rp * 16, cy - 8 - rp * 16, cs + rp * 32, cs + rp * 32, 6); ctx.stroke(); }
    codePanel(ctx, 812, 196, 412, BS_CODE, lerp(prev.line, cur.line, p));
    ctx.save(); ctx.globalAlpha = Math.max(p, prev.msg === cur.msg ? 1 : 0); text(ctx, '▸', 64, 560, F.m(20, 600), C.amb); text(ctx, cur.msg, 90, 560, F.m(19), C.ink); ctx.restore();
    fadeEnds(ctx, t, 10);
  }

  /* ---------- 3. Bubble sort: bars physically swap ---------- */
  var SORT = (function () {
    var v = [5, 2, 8, 1, 9, 3], a = v.map(function (x, i) { return i; }), f = [], n = 6, done = 0, cmp = 0, sw = 0;
    var push = function (x, line, msg) { f.push({ o: a.slice(), x: x, done: done, line: line, msg: msg, cmp: cmp, sw: sw }); };
    push(-1, 0, 'Unsorted: 5 2 8 1 9 3');
    for (var i = 0; i < n - 1; i++) { for (var j = 0; j < n - 1 - i; j++) { cmp++; push(j, 2, 'compare ' + v[a[j]] + ' and ' + v[a[j + 1]]); if (v[a[j]] > v[a[j + 1]]) { var tmp = a[j]; a[j] = a[j + 1]; a[j + 1] = tmp; sw++; push(j, 3, 'swap: ' + v[a[j + 1]] + ' moves right'); } } done++; }
    done = n; push(-1, -1, 'Sorted in place.'); push(-1, -1, 'Sorted in place.'); push(-1, -1, 'Sorted in place.');
    return { v: v, f: f };
  })();
  var SORT_CODE = ['for i in range(n - 1):', '    for j in range(n - 1 - i):', '        if a[j] > a[j + 1]:', '            swap(a[j], a[j + 1])'];
  function bubbleSort(ctx, t) {
    var dur = 11, sd = dur / SORT.f.length, st = stepAt(t, sd, SORT.f.length, sd * 0.8), cur = SORT.f[st.i], prev = SORT.f[Math.max(0, st.i - 1)], p = st.p;
    stage(ctx, 'Bubble sort', 'O(n²) time  ·  O(1) space  ·  in place', 'the largest value bubbles to the right on every pass');
    var bx = 96, bw = 92, gap = 22, base = 560;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 20, base); ctx.lineTo(bx + 6 * (bw + gap), base); ctx.stroke();
    SORT.v.forEach(function (val, id) {
      var pp = prev.o.indexOf(id), pc = cur.o.indexOf(id), x = bx + lerp(pp, pc, p) * (bw + gap), h = val * 34;
      var cmpd = pc === cur.x || pc === cur.x + 1 && cur.x >= 0, dn = pc >= 6 - cur.done, col = cmpd ? C.amb : dn ? C.grn : C.ink;
      var hop = pp !== pc ? -18 * Math.sin(p * Math.PI) * (pc > pp ? 1 : -0.4) : 0;
      ctx.save(); if (cmpd) { ctx.shadowColor = C.amb; ctx.shadowBlur = 24; } box(ctx, x, base - h + hop, bw, h, 3); ctx.fillStyle = col; ctx.fill(); ctx.restore();
      text(ctx, String(val), x + bw / 2, base - h + hop - 14, F.m(22, 600), cmpd ? C.amb : C.ink, 'center');
    });
    codePanel(ctx, 812, 196, 412, SORT_CODE, cur.line < 0 ? -1 : lerp(prev.line < 0 ? cur.line : prev.line, cur.line, p));
    text(ctx, 'COMPARISONS', 812, 440, F.m(12), C.mut); text(ctx, String(cur.cmp), 812, 492, F.d(50), C.ink);
    text(ctx, 'SWAPS', 1000, 440, F.m(12), C.mut); text(ctx, String(cur.sw), 1000, 492, F.d(50), C.ink);
    text(ctx, '▸', 812, 560, F.m(20, 600), C.amb); text(ctx, cur.msg, 838, 560, F.m(19), C.ink);
    fadeEnds(ctx, t, dur);
  }

  /* ---------- 4. Breadth-first search ---------- */
  var G_POS = { A: [420, 220], B: [250, 350], C: [590, 350], D: [160, 490], E: [340, 490], F: [500, 490], G: [680, 490] };
  var G_EDGES = [['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F'], ['C', 'G'], ['D', 'E']];
  var BFS = [
    { cur: null, vis: '', q: 'A', add: '', msg: 'Start with A in the queue.', line: 0 },
    { cur: 'A', vis: 'A', q: 'BC', add: 'BC', msg: 'Visit A, then add B and C.', line: 4 },
    { cur: 'B', vis: 'AB', q: 'CDE', add: 'DE', msg: 'Visit B, then add D and E.', line: 4 },
    { cur: 'C', vis: 'ABC', q: 'DEFG', add: 'FG', msg: 'Visit C, then add F and G.', line: 4 },
    { cur: 'D', vis: 'ABCD', q: 'EFG', add: '', msg: 'Visit D. E is already queued, nothing new.', line: 3 },
    { cur: 'E', vis: 'ABCDE', q: 'FG', add: '', msg: 'Visit E.', line: 3 },
    { cur: 'F', vis: 'ABCDEF', q: 'G', add: '', msg: 'Visit F.', line: 3 },
    { cur: 'G', vis: 'ABCDEFG', q: '', add: '', msg: 'Visit G.', line: 3 },
    { cur: null, vis: 'ABCDEFG', q: '', add: '', msg: 'Queue is empty: every node was reached level by level.', line: 1 },
    { cur: null, vis: 'ABCDEFG', q: '', add: '', msg: 'Queue is empty: every node was reached level by level.', line: 1 }
  ];
  var BFS_CODE = ['queue = [start]', 'while queue:', '    node = queue.pop(0)', '    visit(node)', '    queue += unvisited neighbours'];
  function bfs(ctx, t) {
    var st = stepAt(t, 1.0, BFS.length), cur = BFS[st.i], prev = BFS[Math.max(0, st.i - 1)], p = st.p;
    stage(ctx, 'Graph BFS', 'O(V + E) time  ·  O(V) space  ·  uses a queue', 'blue ring = waiting in the queue');
    G_EDGES.forEach(function (e) { var a = G_POS[e[0]], b = G_POS[e[1]], hot = cur.vis.indexOf(e[0]) >= 0 && cur.vis.indexOf(e[1]) >= 0; ctx.strokeStyle = hot ? C.grn : '#5d636a'; ctx.lineWidth = hot ? 4 : 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    if (cur.cur && cur.add) cur.add.split('').forEach(function (n) { var a = G_POS[cur.cur], b = G_POS[n], q = clamp(p * 1.1); ctx.save(); ctx.shadowColor = C.amb; ctx.shadowBlur = 18; ctx.fillStyle = C.amb; ctx.beginPath(); ctx.arc(lerp(a[0], b[0], q), lerp(a[1], b[1], q), 8, 0, 7); ctx.fill(); ctx.restore(); });
    Object.keys(G_POS).forEach(function (n) {
      var pos = G_POS[n], isCur = cur.cur === n, seen = cur.vis.indexOf(n) >= 0 && !isCur, queued = cur.q.indexOf(n) >= 0, R = isCur ? 34 + 3 * Math.sin(t * 6) : 30;
      ctx.save(); if (isCur) { ctx.shadowColor = C.amb; ctx.shadowBlur = 30; }
      ctx.beginPath(); ctx.arc(pos[0], pos[1], R, 0, 7); ctx.fillStyle = isCur ? C.amb : seen ? C.grn : C.pan; ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(pos[0], pos[1], R, 0, 7); ctx.strokeStyle = isCur ? C.amb : seen ? C.grn : queued ? C.blu : C.ink; ctx.lineWidth = queued && !seen ? 5 : 3; ctx.stroke();
      text(ctx, n, pos[0], pos[1] + 8, F.m(22, 600), isCur || seen ? C.dk : C.ink, 'center');
    });
    codePanel(ctx, 812, 196, 412, BFS_CODE, lerp(prev.line, cur.line, p));
    text(ctx, 'QUEUE  (front on the left)', 812, 476, F.m(12), C.mut);
    cur.q.split('').forEach(function (n, k) { if (!n) return; box(ctx, 812 + k * 54, 490, 46, 46, 3); ctx.strokeStyle = C.blu; ctx.lineWidth = 2; ctx.stroke(); text(ctx, n, 835 + k * 54, 521, F.m(20, 600), C.ink, 'center'); });
    if (!cur.q) text(ctx, 'empty', 812, 521, F.m(18), C.mut);
    text(ctx, 'VISIT ORDER', 64, 590, F.m(12), C.mut);
    cur.vis.split('').forEach(function (n, k) { if (!n) return; box(ctx, 190 + k * 44, 568, 36, 32, 3); ctx.fillStyle = C.grn; ctx.fill(); text(ctx, n, 208 + k * 44, 591, F.m(17, 600), C.dk, 'center'); });
    text(ctx, '▸', 812, 600, F.m(18, 600), C.amb); text(ctx, cur.msg, 836, 600, F.m(15), C.ink);
    fadeEnds(ctx, t, 10);
  }

  /* ---------- 5. Reverse a linked list: one pointer flips per step ---------- */
  var LL_V = [3, 7, 1, 9, 4];
  var LL_CODE = ['prev, curr = None, head', 'while curr:', '    nxt = curr.next', '    curr.next = prev', '    prev, curr = curr, nxt', 'head = prev'];
  function listReverse(ctx, t) {
    var steps = 8, st = stepAt(t, 1.125, steps, 0.6), k = Math.min(st.i, 6), p = st.i > 6 ? 1 : st.p;
    stage(ctx, 'Reverse a linked list', 'O(n) time  ·  O(1) space  ·  three pointers', 'each step flips exactly one next pointer');
    var x0 = 140, sp = 132, y = 340, nx = function (i) { return x0 + i * sp; };
    var flips = Math.min(5, k), fp = k >= 1 && k <= 5 ? p : 1;
    var arrow = function (xa, xb, yy, col, ang) { var mx = (xa + xb) / 2, len = (xb - xa) / 2 - 4; ctx.save(); ctx.translate(mx, yy); ctx.rotate(ang); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len - 8, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(len - 12, -7); ctx.lineTo(len - 12, 7); ctx.fill(); ctx.restore(); };
    // null on the left appears with the first flip, null on the right fades when the last node is flipped
    ctx.save(); ctx.globalAlpha = flips >= 1 ? (flips === 1 ? fp : 1) : 0; text(ctx, 'null', nx(0) - 96, y + 7, F.m(18), C.mut, 'center'); arrow(nx(0) - 64, nx(0) - 38, y, C.grn, Math.PI); ctx.restore();
    ctx.save(); ctx.globalAlpha = flips >= 5 ? 1 - fp : 1; text(ctx, 'null', nx(4) + 100, y + 7, F.m(18), C.mut, 'center'); arrow(nx(4) + 38, nx(4) + 66, y, C.mut, 0); ctx.restore();
    for (var i = 0; i < 4; i++) {
      // slot i (between node i and i+1) turns around when node i+1 is flipped; while node i is flipped but i+1 is not, the link is broken
      var ang = flips > i + 2 ? Math.PI : flips === i + 2 ? Math.PI * fp : 0, broken = flips === i + 1 ? fp : 0;
      ctx.save(); ctx.globalAlpha = 1 - 0.75 * broken; if (broken > 0.5) ctx.setLineDash([6, 6]); arrow(nx(i) + 38, nx(i + 1) - 38, y, ang > 1.5 ? C.grn : C.mut, ang); ctx.restore();
    }
    var currI = k === 0 ? 0 : Math.min(5, flips), prevI = flips - 1;
    LL_V.forEach(function (v, i) {
      var isCurr = i === currI && k <= 5, x = nx(i);
      ctx.save(); if (isCurr) { ctx.shadowColor = C.amb; ctx.shadowBlur = 26; } box(ctx, x - 34, y - 30, 68, 60, 4); ctx.fillStyle = isCurr ? C.amb : C.pan; ctx.fill(); ctx.restore();
      box(ctx, x - 34, y - 30, 68, 60, 4); ctx.strokeStyle = isCurr ? C.amb : i < flips ? C.grn : C.ink; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, String(v), x, y + 9, F.m(24, 600), isCurr ? C.dk : C.ink, 'center');
    });
    var from = function (idx) { return idx < 0 ? nx(0) - 96 : idx > 4 ? nx(4) + 100 : nx(idx); };
    var cxp = lerp(from(k <= 1 ? 0 : flips - 1), from(currI), k === 0 ? 1 : fp), pxp = lerp(from(flips - 2), from(prevI), k === 0 ? 1 : fp);
    plate(ctx, cxp, y + 52, 'curr', C.amb, C.dk); plate(ctx, pxp, y + 88, 'prev', C.blu, C.dk);
    var hx = k >= 6 ? lerp(nx(0), nx(4), st.i > 6 ? 1 : st.p) : nx(0); plate(ctx, hx, y - 78, 'HEAD', C.dk, C.amb); ctx.strokeStyle = C.amb; ctx.lineWidth = 1; box(ctx, hx - 32, y - 78, 64, 26, 3); ctx.stroke();
    codePanel(ctx, 812, 196, 412, LL_CODE, k === 0 ? 0 : k >= 6 ? 5 : lerp(2, 3, clamp(fp * 2)));
    var msg = k === 0 ? 'prev = null, curr = head' : k >= 6 ? 'head = prev: the list now reads 4 → 9 → 1 → 7 → 3' : 'node ' + LL_V[flips - 1] + ' now points back to ' + (flips === 1 ? 'null' : LL_V[flips - 2]);
    text(ctx, '▸', 64, 560, F.m(20, 600), C.amb); text(ctx, msg, 90, 560, F.m(19), C.ink);
    fadeEnds(ctx, t, 9);
  }

  /* ---------- 6. Keyboard typing: the editor fills in as the keys light up ---------- */
  var KB_ROWS = [['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'DEL:1.6'], ['TAB:1.4', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\:1.2'], ['CAPS:1.7', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'ENTER:1.9'], ['SHIFT:2.2', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'SHIFT:2.4'], ['SPACE:6.2']];
  var KB_TEXT = 'def binary_search(nums, target):\n    low, high = 0, len(nums) - 1\n    while low <= high:\n        mid = (low + high) // 2';
  var KB_MAP = { ' ': 'SPACE', '\n': 'ENTER', '(': '9', ')': '0', '_': '-', ':': ';', '<': ',', '+': '=' };
  function keyboardTyping(ctx, t) {
    var dur = 9, cps = 14.5, n = Math.min(KB_TEXT.length, Math.floor(t * cps));
    stage(ctx, 'Type it. Run it.', 'main.py  ·  runs on a real cloud VM', '');
    box(ctx, 64, 170, 1152, 190, 6); ctx.fillStyle = C.pan; ctx.fill(); ctx.strokeStyle = C.hair; ctx.lineWidth = 1; ctx.stroke();
    var lines = KB_TEXT.slice(0, n).split('\n'), ly = 212;
    for (var i = 0; i < 4; i++) { text(ctx, String(i + 1), 104, ly + i * 36, F.m(18), '#6d737a', 'right'); if (lines[i] !== undefined) text(ctx, lines[i], 126, ly + i * 36, F.m(20), C.ink); }
    var last = lines.length - 1; ctx.font = F.m(20); var cw = ctx.measureText(lines[last]).width;
    if (Math.floor(t * 2.5) % 2 === 0 || n < KB_TEXT.length) { ctx.fillStyle = C.amb; ctx.fillRect(128 + cw, ly + last * 36 - 19, 11, 24); }
    if (n >= KB_TEXT.length) { var a = clamp((t - KB_TEXT.length / cps - 0.25) / 0.3); ctx.globalAlpha = a; text(ctx, '✓ finished in 41ms · exit code 0', 760, ly + 108, F.m(17), C.grn); text(ctx, '+10 DSR', 1100, ly + 108, F.m(17, 600), C.amb); ctx.globalAlpha = 1; }
    var u = 62, g = 8, ky = 392, pressed = {};
    for (var b = Math.max(0, n - 6); b < n; b++) { var ch = KB_TEXT[b], key = KB_MAP[ch] || ch.toUpperCase(), age = t - (b + 1) / cps; pressed[key] = Math.max(pressed[key] || 0, clamp(1 - age / 0.32)); if ('(_):<+'.indexOf(ch) >= 0) pressed.SHIFT = Math.max(pressed.SHIFT || 0, clamp(1 - age / 0.32)); }
    KB_ROWS.forEach(function (row, r) {
      var total = row.reduce(function (s, k) { return s + (+(k.split(':')[1]) || 1) * u + g; }, -g), x = (W - total) / 2;
      row.forEach(function (k) {
        var parts = k.length > 1 && k.indexOf(':') > 0 ? k.split(':') : [k, 1], w = (+parts[1]) * u + ((+parts[1]) - 1) * 0, lab = parts[0], a = pressed[lab] || 0, yy = ky + r * (52 + g) + a * 3;
        ctx.save(); if (a > 0) { ctx.shadowColor = C.amb; ctx.shadowBlur = 28 * a; }
        box(ctx, x, yy, w, 52, 5); ctx.fillStyle = a > 0 ? 'rgba(245,158,11,' + a + ')' : '#191c1f'; ctx.fill(); ctx.restore();
        box(ctx, x, yy, w, 52, 5); ctx.fillStyle = a > 0 ? 'rgba(245,158,11,' + a + ')' : '#191c1f'; if (a > 0) ctx.fill(); ctx.strokeStyle = a > 0.3 ? C.amb : C.line; ctx.lineWidth = 1.5; ctx.stroke();
        if (lab !== 'SPACE') text(ctx, lab, x + w / 2, yy + 32, F.m(lab.length > 1 ? 11 : 16, 500), a > 0.5 ? C.dk : C.mut, 'center');
        x += w + g;
      });
    });
    fadeEnds(ctx, t, dur);
  }

  var LIST = {
    takeoff: { dur: 12, draw: takeoff, title: 'Night takeoff (hero film)' },
    runwayNight: { dur: 8, draw: runwayNight, title: 'Runway at night (ambient loop)' },
    binarySearch: { dur: 10, draw: binarySearch, title: 'Binary search' },
    bubbleSort: { dur: 11, draw: bubbleSort, title: 'Bubble sort' },
    bfs: { dur: 10, draw: bfs, title: 'Graph BFS' },
    listReverse: { dur: 9, draw: listReverse, title: 'Reverse a linked list' },
    keyboardTyping: { dur: 9, draw: keyboardTyping, title: 'Keyboard typing' }
  };
  function play(canvas, name) {
    var a = LIST[name], ctx = canvas.getContext('2d'), t0 = performance.now(), raf;
    canvas.width = W; canvas.height = H;
    (function tick(now) { a.draw(ctx, ((now - t0) / 1000) % a.dur); raf = requestAnimationFrame(tick); })(t0);
    return function stop() { cancelAnimationFrame(raf); };
  }
  root.DSRAnims = { W: W, H: H, list: LIST, play: play };
})(typeof window !== 'undefined' ? window : globalThis);
