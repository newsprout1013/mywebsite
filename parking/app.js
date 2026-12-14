/* 社區停車位查詢（純靜態版）— 資料在 data.js，查詢全在手機本機完成。
   ES5 寫法：不用 ?. ??，LINE 內建瀏覽器舊版才不會整頁壞掉 */
(function () {
  'use strict';

  var PHOTOS = [
    { id: 'p1', file: 'img/p1-001-060.jpg', title: '車位 001–060' },
    { id: 'p2', file: 'img/p2-061-120.jpg', title: '車位 061–120' },
    { id: 'p3', file: 'img/p3-121-180.jpg', title: '車位 121–180' },
    { id: 'p4', file: 'img/p4-181-240.jpg', title: '車位 181–外240' },
    { id: 'p5', file: 'img/p5-ext241-280.jpg', title: '車位 外241–280' },
    { id: 'p6', file: 'img/p6-waitlist.jpg', title: '後補名單＋統計' }
  ];
  var $main = document.getElementById('main');
  var $viewer = document.getElementById('viewer');

  // ---------- 資料索引 ----------
  var BY_HH = {};
  var i, row;
  for (i = 0; i < PK_DATA.slots.length; i++) {
    row = PK_DATA.slots[i];                       // [車位, 戶號或null, 種類]
    if (row[1]) BY_HH[row[1]] = { type: row[2] === 'disabled' ? 'disabled' : 'slot', slot: row[0] };
  }
  for (i = 0; i < PK_DATA.wait.length; i++) {
    BY_HH[PK_DATA.wait[i]] = { type: 'wait', no: i + 1, of: PK_DATA.wait.length };
  }

  // ---------- 小工具 ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 無痕模式：略過 */ } }
  // 戶號正規化：全形→半形、空格／「之」等→「-」、去掉尾端 F；回傳 "35-4" 或 ''
  function normHH(s) {
    s = String(s || '');
    if (s.normalize) s = s.normalize('NFKC');
    s = s.replace(/^\s+|\s+$/g, '').toUpperCase();
    s = s.replace(/[\s‐-―−ー_.,、\/之]+/g, '-');
    s = s.replace(/-?F$/, '');
    var m = /^(\d{2})-(\d{1,2})$/.exec(s);
    return m ? m[1] + '-' + parseInt(m[2], 10) : '';
  }
  function photoOf(slot) {
    if (slot.charAt(0) === 'D') return 'p4';
    var ext = slot.charAt(0) === '外';
    var n = parseInt(slot.replace(/\D/g, ''), 10);
    if (ext) return n <= 240 ? 'p4' : 'p5';
    if (n <= 60) return 'p1';
    if (n <= 120) return 'p2';
    if (n <= 180) return 'p3';
    return 'p4';
  }
  function openViewer(idx) {
    var p = PHOTOS[idx];
    $viewer.innerHTML =
      '<div class="viewer-bar"><span>' + esc(p.title) + '</span><button type="button" id="vclose">關閉</button></div>' +
      '<div class="viewer-body"><img src="' + p.file + '" alt="' + esc(p.title) + '"></div>' +
      '<div class="viewer-bar" style="font-weight:600;font-size:16px;justify-content:center">左右滑動看全部，兩指可放大縮小</div>';
    $viewer.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('vclose').onclick = function () { $viewer.hidden = true; $viewer.innerHTML = ''; document.body.style.overflow = ''; };
  }

  // ---------- 畫面：查車位 ----------
  function viewQuery() {
    var saved = lsGet('pk_hh');
    $main.innerHTML =
      '<div class="card">' +
        '<h1 class="h2">查我有沒有中車位</h1>' +
        '<p class="soft">請輸入您的戶號（棟號-樓層）</p>' +
        '<label class="f" for="hh">戶號，例如 35-4</label>' +
        '<input id="hh" type="text" inputmode="text" autocomplete="off" autocapitalize="off" placeholder="35-4" value="' + esc(saved) + '">' +
        '<button class="btn" id="go" type="button">查詢</button>' +
        '<p class="small" style="margin-top:10px">中間用減號 ( - )。打成空格或「之」我也看得懂。</p>' +
      '</div>' +
      '<div id="resbox"></div>' +
      '<p class="small">資料依社區公佈欄整理。若與公佈欄不同，以管委會公告為準。</p>';
    var $hh = document.getElementById('hh');
    function run() {
      var hh = normHH($hh.value);
      var box = document.getElementById('resbox');
      if (!hh) { box.innerHTML = '<div class="msg bad">戶號格式不對，請輸入像「35-4」這樣的戶號（棟號-樓層）。</div>'; return; }
      $hh.value = hh;
      var r = BY_HH[hh] || null;
      if (r) lsSet('pk_hh', hh);   // 查到才記住（只在使用者操作時寫入）
      box.innerHTML = resultHtml(hh, r);
      try {
        var rc = box.getBoundingClientRect();
        if (rc.bottom > window.innerHeight - 90) window.scrollTo(0, box.offsetTop - 12);
      } catch (e) { /* 略過 */ }
    }
    document.getElementById('go').onclick = run;
    $hh.onkeydown = function (e) { if (e.key === 'Enter' || e.keyCode === 13) run(); };
    if (saved) run();   // 這支手機查過：直接顯示結果
  }
  function resultHtml(hh, r) {
    hh = esc(hh);
    if (!r) {
      return '<div class="res none"><div class="lead">戶號 ' + hh + '</div><div class="big" style="font-size:34px">查無此戶號</div>' +
        '<div class="tail">請確認有沒有打錯。委員車位依公告為專用，不在名單內。若確定有登記卻查不到，請洽管委會。</div></div>';
    }
    if (r.type === 'slot') {
      return '<div class="res win"><div class="lead">🎉 戶號 ' + hh + '，恭喜您中了</div>' +
        '<div class="big">' + esc(r.slot) + '<small> 號車位</small></div>' +
        '<div class="tail">請依現場車位標示使用。</div></div>' +
        '<a class="btn alt" href="#/photos/' + photoOf(r.slot) + '">看這個車位的公佈欄照片</a>';
    }
    if (r.type === 'wait') {
      return '<div class="res wait"><div class="lead">戶號 ' + hh + '，您是</div>' +
        '<div class="big">後補第 ' + r.no + ' 號</div>' +
        '<div class="tail">共 ' + r.of + ' 位後補。有人放棄車位時會依序遞補，請等管委會通知。</div></div>' +
        '<a class="btn alt" href="#/photos/p6">看後補名單照片</a>';
    }
    return '<div class="res win"><div class="lead">戶號 ' + hh + '，您登記的是</div>' +
      '<div class="big" style="font-size:36px">殘障車位 ' + esc(r.slot) + '</div>' +
      '<div class="tail">公佈欄上 11/25 補登。詳情請洽管委會。</div></div>' +
      '<a class="btn alt" href="#/photos/' + photoOf(r.slot) + '">看公佈欄照片</a>';
  }

  // ---------- 畫面：公佈欄照片 ----------
  function viewPhotos(focus) {
    var html = '<div class="card"><h1 class="h2">公佈欄原件照片</h1>' +
      '<p class="soft">這是社區公佈欄的照片（已擺正、提亮對比），方便對照。點照片可放大。若與管委會公告不同，以公告為準。</p></div><div class="photos">';
    for (var k = 0; k < PHOTOS.length; k++) {
      html += '<button type="button" class="ph' + (PHOTOS[k].id === focus ? ' hit' : '') + '" data-i="' + k + '">' +
        '<img loading="lazy" src="' + PHOTOS[k].file + '" alt="' + esc(PHOTOS[k].title) + '"><span>' + esc(PHOTOS[k].title) + '</span></button>';
    }
    $main.innerHTML = html + '</div>';
    var bs = $main.querySelectorAll('.ph');
    for (var j = 0; j < bs.length; j++) {
      bs[j].onclick = (function (b) { return function () { openViewer(parseInt(b.getAttribute('data-i'), 10)); }; })(bs[j]);
    }
    if (focus) {
      for (var q = 0; q < PHOTOS.length; q++) if (PHOTOS[q].id === focus) openViewer(q);
    }
  }

  // ---------- 路由 ----------
  function route() {
    $viewer.hidden = true; $viewer.innerHTML = ''; document.body.style.overflow = '';
    var parts = (location.hash || '#/').slice(2).split('/');
    var tab = 'q';
    if (parts[0] === 'photos') { tab = 'photos'; viewPhotos(parts[1] || ''); }
    else { viewQuery(); }
    var links = document.querySelectorAll('#tabs a');
    for (var n = 0; n < links.length; n++) links[n].className = links[n].getAttribute('data-tab') === tab ? 'on' : '';
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
