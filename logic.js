/**
 * 斗南直銷站團購網頁：共用邏輯
 * 這個檔不呼叫任何 Apps Script 服務，本機 Node 測試與預覽頁也直接載入同一份。
 * 規格：團購/_團購網頁/規格_v1.md
 */

var STORE = {
  name: '斗南鎮農會農民直銷站',
  address: '雲林縣斗南鎮大同路10號',
  phone: '05-5970066',
  tel: '055970066',
  lineId: '@pbc1820t',
  hours: '週一～六 09:00–18:00／週日 09:00–17:00'
};

var DEFAULTS = {
  arrivalDays: 1,       // 預計到貨日＝出貨日＋幾天
  max: 20,              // 數量下拉最多到幾
  pickupLastOffset: 2   // 「到貨後 3 天內」：到貨當天算第 1 天，所以最晚是到貨日＋2
};

var INTERNAL_PHONE = '777';
var AGREE_OPTION = '我已了解，會在到貨後 3 天內到店取貨';
var DEFAULT_AGREE_TITLE = '❗ 我已了解取貨規定（必填）❗\n\n' +
  '團購多為冷凍、冷藏品，**到貨後請於 3 天內到店取貨**，風味才不會打折 ❄️\n\n' +
  '到貨會在團購群組公告，看到通知再過來就好。\n' +
  '真的來不及請先用 LINE 官方帳號聯繫，\n\n' +
  'LINE ID：@pbc1820t';

/*
 * 個人資料蒐集告知（個人資料保護法第 8 條）。客人要勾「同意」才能送出，試算表「個資同意」欄記下來。
 * 第三點保存期間是預設值，正式使用前請店長／農會確認。
 */
var PRIVACY_OPTION = '我已閱讀並同意個人資料蒐集、處理及利用告知事項';
var PRIVACY_SUMMARY = '您留下的姓名、電話，只用來處理這次團購訂單和聯繫取貨。';
var PRIVACY_NOTICE = '雲林縣斗南鎮農會（以下稱本會）農民直銷站依個人資料保護法第 8 條，告知下列事項：\n\n' +
  '一、蒐集目的：團購訂單處理、取貨通知與聯繫、消費者服務（○九○ 消費者、客戶管理與服務；一四八 網路購物及其他電子商務服務）。\n' +
  '二、個人資料類別：姓名、電話、員編／備註，以及您在本訂購單填寫的內容（C001 辨識個人者）。\n' +
  '三、利用期間：自填單日起，至該團取貨完成後一年；法令另有保存規定者，依其規定。\n' +
  '四、利用地區：中華民國境內。訂單資料存放於 Google 雲端服務，主機可能位於境外。\n' +
  '五、利用對象：本會（含直銷站工作人員）。除法令另有規定外，不提供給其他第三人。\n' +
  '六、利用方式：以電話或 LINE 聯繫取貨事宜，以及內部訂單統計與對帳。\n' +
  '七、您的權利：您可以向本會請求查詢、閱覽、製給複製本、補充或更正、停止蒐集處理利用或刪除您的個人資料，' +
  '請打 05-5970066，或私訊 LINE 官方帳號 @pbc1820t。\n' +
  '八、不提供的影響：您可以自由決定是否提供；但沒有姓名、電話，或不同意本告知事項時，無法完成訂購與取貨聯繫。';
var PRIVACY_MARK = '同意';

/* 團購 LINE 群組：每團預設用這一個（結單頁「回團購 LINE 群組」按鈕）；後台可以從下拉選單換、或新增其他連結 */
var DEFAULT_LINE_GROUP = {
  name: '斗南直銷站團購群組',
  url: 'https://line.me/ti/g2/XvMiF5b7zsFn0-ADKGhbcm7MPbUWe6cjgAPvAA?utm_source=invitation&utm_medium=link_copy&utm_campaign=default'
};
function isLinkUrl(u) { return /^https:\/\/[^\s"'<>]+$/.test(String(u || '')); }
var CANCEL_MARK = '取消';
var BAG_REMINDER = '貼心小提醒：取貨時記得帶環保購物袋';
/* 貨運都是中午過後才到店（2026/12/01 使用者要求）：收據取貨區、收據圖、行事曆內容與提醒都放這一句 */
var ARRIVAL_NOTE = '貨運到貨時間為中午過後，建議下午再來取貨';
/* 電話格式不對時的說明（客人頁與伺服器共用；換行在客人頁照樣顯示） */
var PHONE_ERROR = '電話號碼格式不對，請照下面的範例填寫：\n' +
  '手機：0912-345-678 或 0912345678\n' +
  '市內電話：05-5971234、055971234 或 5971234（區碼可加可不加）';
var WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
var TPE_OFFSET_MS = 8 * 3600 * 1000;

/* ---------- 日期 ---------- */

function pad2_(n) { return (n < 10 ? '0' : '') + n; }
function pad3_(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }

function ymdToUtcMs(ymd) {
  var p = String(ymd).split('-');
  return Date.UTC(+p[0], +p[1] - 1, +p[2]);
}
function utcMsToYmd(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}
function isValidYmd(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && utcMsToYmd(ymdToUtcMs(s)) === s;
}
function addDays(ymd, n) { return utcMsToYmd(ymdToUtcMs(ymd) + n * 86400000); }
function weekdayOf(ymd) { return new Date(ymdToUtcMs(ymd)).getUTCDay(); }
/** 2026-12-10 → 12/10（四） */
function mdLabel(ymd) {
  var p = ymd.split('-');
  return (+p[1]) + '/' + (+p[2]) + '（' + WEEKDAYS[weekdayOf(ymd)] + '）';
}
/** 台北時間的日期＋時刻（'09:00'）→ UTC 毫秒 */
function tpeToUtcMs(ymd, hhmm) {
  var t = hhmm.split(':');
  return ymdToUtcMs(ymd) + (+t[0]) * 3600000 + (+t[1]) * 60000 - TPE_OFFSET_MS;
}
/** UTC 毫秒 → 台北時間 {ymd, hhmm} */
function tpeParts(ms) {
  var d = new Date(ms + TPE_OFFSET_MS);
  return {
    ymd: utcMsToYmd(d.getTime()),
    hhmm: pad2_(d.getUTCHours()) + ':' + pad2_(d.getUTCMinutes())
  };
}
/** UTC 毫秒 → 2026/12/04 18:32 */
function tpeLabel(ms) {
  var p = tpeParts(ms);
  return p.ymd.replace(/-/g, '/') + ' ' + p.hhmm;
}
/**
 * 開團、結單時間 → 12/6（日）中午 12:00、12/9（三）晚上 9:00、12/10（四）上午 10:30
 * 結單不一定在週日中午了，所以用台灣習慣的「上午／下午／晚上＋12 小時制」
 */
function closeLabel(iso) {
  var p = tpeParts(Date.parse(iso));
  var t = p.hhmm.split(':');
  var h = +t[0], m = t[1];
  var when, h12;
  if (h === 0) { when = '凌晨 '; h12 = 12; }
  else if (h < 6) { when = '凌晨 '; h12 = h; }
  else if (h < 12) { when = '上午 '; h12 = h; }
  else if (h === 12) { when = '中午 '; h12 = 12; }
  else if (h < 18) { when = '下午 '; h12 = h - 12; }
  else { when = '晚上 '; h12 = h - 12; }
  return mdLabel(p.ymd) + when + h12 + ':' + m;
}
function pickupHours(ymd) {
  return { start: '09:00', end: weekdayOf(ymd) === 0 ? '17:00' : '18:00' };
}
function utcStamp(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + pad2_(d.getUTCMonth() + 1) + pad2_(d.getUTCDate()) + 'T' +
    pad2_(d.getUTCHours()) + pad2_(d.getUTCMinutes()) + pad2_(d.getUTCSeconds()) + 'Z';
}

/* ---------- 品項 ---------- */

/** 「🍈 寶山葡萄蜜柚｜950～1050g｜$110/袋」→「寶山葡萄蜜柚」；去掉開頭符號與【品牌】 */
function shortName(title) {
  var full = String(title || '').trim();
  var s = full.split('｜')[0];
  s = s.replace(/^[^\u4e00-\u9fffA-Za-z0-9【（(]+/, '');
  s = s.replace(/^【[^】]*】\s*/, '');
  s = s.trim();
  return s || full;
}

/**
 * 每個品項的日期怎麼填（廠商不一定都有給，打勾才需要填）：
 *   none     沒有日期：收據寫「到貨日依群組公告」，不加行事曆
 *   ship     有出貨日：預計到店日＝出貨日＋幾天
 *   arrival  直接填到店日（廠商只給到貨日時）
 * 舊資料沒有 dateMode：有出貨日就是 ship，有到貨日就是 arrival，都沒有是 none。
 */
var DATE_MODES = { none: '沒有日期', ship: '填出貨日', arrival: '填到貨日' };
function dateModeOf(it) {
  var m = it && it.dateMode;
  if (m === 'none' || m === 'ship' || m === 'arrival') return m;
  return it && it.shipDate ? 'ship' : it && it.arrivalDate ? 'arrival' : 'none';
}

/**
 * 把每團資料攤平成「一個數量欄＝一行」：單品一行，多口味每種口味一行。
 * key 用品項／口味的穩定編號（id）；舊資料沒有 id 時退回用順序（i0、i3o1）。
 */
function flattenLines(data) {
  var out = [];
  (data.items || []).forEach(function (it, i) {
    var itemKey = it.id || ('i' + i);
    var mode = dateModeOf(it);
    var base = {
      itemIndex: i,
      itemKey: itemKey,
      dateMode: mode,
      shipDate: mode === 'ship' ? it.shipDate || '' : '',
      arrivalDate: mode === 'arrival' ? it.arrivalDate || '' : '',
      arrivalDays: it.arrivalDays == null || it.arrivalDays === '' ? DEFAULTS.arrivalDays : it.arrivalDays,
      max: it.max || DEFAULTS.max
    };
    if (it.options && it.options.length) {
      it.options.forEach(function (op, j) {
        out.push({
          key: op.id || ('i' + i + 'o' + j),
          itemKey: itemKey,
          itemIndex: i,
          optionIndex: j,
          colTitle: op.title,
          name: op.name || shortName(op.title),
          price: op.price,
          dateMode: mode,
          shipDate: mode === 'ship' ? op.shipDate || base.shipDate : '',
          arrivalDate: mode === 'arrival' ? op.arrivalDate || base.arrivalDate : '',
          arrivalDays: op.arrivalDays == null ? base.arrivalDays : op.arrivalDays,
          max: op.max || base.max,
          soldOut: !!(it.soldOut || op.soldOut)
        });
      });
    } else {
      out.push({
        key: itemKey,
        itemKey: itemKey,
        itemIndex: i,
        optionIndex: -1,
        colTitle: it.title,
        name: it.name || shortName(it.title),
        price: it.price,
        dateMode: mode,
        shipDate: base.shipDate,
        arrivalDate: base.arrivalDate,
        arrivalDays: base.arrivalDays,
        max: base.max,
        soldOut: !!it.soldOut
      });
    }
  });
  return out;
}

/* ---------- 文字格式（引言、品項說明、題目說明） ---------- */

/*
 * 店員在後台用工具列加格式，存成純文字裡的記號：
 *   **粗體**　　　[#B23A2E]有顏色的字[/]　　單獨一行 --- 是分隔線
 * 顯示時先把所有 HTML 跳脫，再換記號，所以客人頁不會被塞進任何程式。粗體、顏色只在同一行內有效。
 */
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function richToHtml(text, linkify) {
  var lines = escapeHtml(text).replace(/\r\n?/g, '\n').split('\n');
  var out = [];
  lines.forEach(function (line) {
    if (/^\s*-{3,}\s*$/.test(line)) { out.push('\u0000HR'); return; }
    var s = line;
    if (linkify) {
      s = s.replace(/https?:\/\/[^\s<\[\]*]+/g, function (u) {
        return '<a href="' + u + '" target="_blank" rel="noopener">' + u + '</a>';
      });
    }
    s = s.replace(/\[(#[0-9A-Fa-f]{6})\](.*?)\[\/\]/g, '<span style="color:$1">$2</span>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    out.push(s);
  });
  return out.join('\n').replace(/\n?\u0000HR\n?/g, '<hr class="rich-hr">');
}
/** 拿掉格式記號，給試算表、檢查訊息等純文字地方用 */
function stripRich(text) {
  return String(text == null ? '' : text)
    .replace(/\[#[0-9A-Fa-f]{6}\](.*?)\[\/\]/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^\s*-{3,}\s*$/gm, '');
}
/** 格式記號沒有成對時給提醒（不擋上架） */
function richWarnings(text, where) {
  var w = [];
  String(text || '').split(/\r?\n/).forEach(function (line, i) {
    var bold = (line.match(/\*\*/g) || []).length;
    var open = (line.match(/\[#[0-9A-Fa-f]{6}\]/g) || []).length;
    var close = (line.match(/\[\/\]/g) || []).length;
    if (bold % 2) w.push(where + '第 ' + (i + 1) + ' 行的粗體記號 ** 沒有成對，會直接顯示出來');
    if (open !== close) w.push(where + '第 ' + (i + 1) + ' 行的顏色記號沒有成對，會直接顯示出來');
  });
  return w;
}

/* ---------- 自訂題目 ---------- */

var QUESTION_TYPES = {
  short: '簡答',
  paragraph: '段落',
  radio: '單選',
  checkbox: '核取方塊',
  select: '下拉選單'
};
function isChoiceType(t) { return t === 'radio' || t === 'checkbox' || t === 'select'; }
function activeQuestions(data) {
  return (data.questions || []).filter(function (q) { return !q.disabled; });
}

/* ---------- 團購編號 ---------- */

/**
 * 團購編號：開團日期 MMDD，同一天開第二團起加大寫字母（1204、1204B、1204C…）。
 * 訂單編號＝團購編號-流水號（1204B-007）。
 */
var PERIOD_ID_PATTERN = /^\d{4}[A-Z]?$/;
function isPeriodId(s) { return PERIOD_ID_PATTERN.test(String(s || '')); }

/** 依 MMDD 找第一個沒用過的編號：1204 → 1204B → 1204C…；26 個都用掉回傳空字串 */
function nextPeriodId(mmdd, usedIds) {
  var used = {};
  (usedIds || []).forEach(function (x) { used[String(x).toUpperCase()] = true; });
  if (!/^\d{4}$/.test(String(mmdd || ''))) return '';
  if (!used[mmdd]) return mmdd;
  for (var c = 66; c <= 90; c++) {
    var id = mmdd + String.fromCharCode(c);
    if (!used[id]) return id;
  }
  return '';
}

/* ---------- 編號與正規化 ---------- */

var ID_PATTERN = /^[A-Za-z][A-Za-z0-9_]{1,31}$/;
function newId(prefix, used) {
  var id;
  do {
    id = prefix + Math.random().toString(36).slice(2, 8);
  } while (used && used[id]);
  if (used) used[id] = true;
  return id;
}

/** 補齊 id、狀態等欄位（建立或存檔時用），回傳同一個物件 */
function normalizePeriod(data) {
  var used = {};
  (data.items || []).forEach(function (it) {
    if (it.id) used[it.id] = true;
    (it.options || []).forEach(function (op) { if (op.id) used[op.id] = true; });
  });
  (data.questions || []).forEach(function (q) { if (q.id) used[q.id] = true; });
  (data.items || []).forEach(function (it) {
    if (!it.id) it.id = newId('it_', used);
    (it.options || []).forEach(function (op) { if (!op.id) op.id = newId('op_', used); });
  });
  data.questions = data.questions || [];
  data.questions.forEach(function (q) {
    if (!q.id) q.id = newId('q_', used);
    if (!q.type) q.type = 'short';
    if (!isChoiceType(q.type)) q.choices = [];
  });
  if (!data.status) data.status = 'draft';
  if (typeof data.version !== 'number') data.version = 0;
  return data;
}

/**
 * 已有訂單時，新舊資料比較：價格不能改、品項口味不能刪、題目不能刪或改題型、選項不能刪。
 * 回傳違規訊息陣列（空陣列＝可以存）。
 */
function lockViolations(oldData, newData) {
  var errs = [];
  var newLines = {};
  flattenLines(newData).forEach(function (l) { newLines[l.key] = l; });
  flattenLines(oldData).forEach(function (ol) {
    var nl = newLines[ol.key];
    if (!nl) {
      errs.push('「' + ol.name + '」已經有人訂了，不能刪除；不賣了請改成停售');
    } else if (nl.price !== ol.price) {
      errs.push('「' + ol.name + '」已經有人訂了，不能改價格（原本 $' + ol.price + '）；要改價請停售後另外新增一個品項');
    }
  });
  var newQs = {};
  (newData.questions || []).forEach(function (q) { newQs[q.id] = q; });
  (oldData.questions || []).forEach(function (oq) {
    var nq = newQs[oq.id];
    if (!nq) {
      errs.push('題目「' + oq.title + '」已經有人回答，不能刪除；不用了請改成停用');
      return;
    }
    if (nq.type !== oq.type) errs.push('題目「' + oq.title + '」已經有人回答，不能改題型');
    (oq.choices || []).forEach(function (c) {
      if ((nq.choices || []).indexOf(c) < 0) errs.push('題目「' + oq.title + '」的選項「' + c + '」已經有人選過，不能刪除');
    });
  });
  return errs;
}

/** 給網頁用的本期資料（不含試算表 ID 等內部欄位） */
function publicPeriod(data, imageUrlFromId) {
  var lines = flattenLines(data);
  function img(o) {
    if (!o) return '';
    if (o.url) return o.url;
    if (o.fileId && imageUrlFromId) return imageUrlFromId(o.fileId);
    return '';
  }
  return {
    periodId: data.periodId,
    title: data.title,
    description: data.description || '',
    headerImageUrl: img(data.headerImage),
    overview: data.overview ? { title: data.overview.title || '', imageUrl: img(data.overview) } : null,
    openAt: data.openAt,
    closeAt: data.closeAt,
    closeLabel: data.closeAt ? closeLabel(data.closeAt) : '',
    lineGroupUrl: data.lineGroupUrl || DEFAULT_LINE_GROUP.url,
    agreeTitle: data.agreeTitle || DEFAULT_AGREE_TITLE,
    agreeOption: AGREE_OPTION,
    items: (data.items || []).map(function (it, i) {
      return {
        title: it.title,
        description: it.description || '',
        imageUrl: img(it.image),
        imageTitle: (it.image && it.image.title) || '',
        lines: lines.filter(function (l) { return l.itemIndex === i && !l.soldOut; }).map(function (l) {
          return { key: l.key, title: l.colTitle, max: l.max, price: l.price };
        })
      };
    }).filter(function (it) { return it.lines.length > 0; }),
    questions: activeQuestions(data).map(function (q) {
      return { id: q.id, type: q.type, title: q.title, help: q.help || '', required: !!q.required, choices: q.choices || [] };
    })
  };
}

/* ---------- 開團列表卡片 ---------- */

function imageRef_(o) {
  if (!o) return null;
  if (o.fileId) return { fileId: o.fileId };
  if (o.url) return { url: o.url };
  return null;
}

/** 存進團購清單的小摘要：列表頁不用打開每一團的資料檔 */
function cardSummary(data) {
  var lines = flattenLines(data);
  var visible = (data.items || []).filter(function (it, i) {
    return lines.some(function (l) { return l.itemIndex === i && !l.soldOut; });
  });
  return {
    itemCount: visible.length,
    headerImage: imageRef_(data.headerImage),
    thumbs: visible.map(function (it) { return imageRef_(it.image); }).filter(function (x) { return x; }).slice(0, 3)
  };
}

/** 客人列表頁的一張卡片 */
function publicCard(entry, imageUrlFromId) {
  var c = entry.card || {};
  function img(o, w) {
    if (!o) return '';
    if (o.url) return o.url;
    if (o.fileId && imageUrlFromId) return imageUrlFromId(o.fileId, w);
    return '';
  }
  return {
    periodId: entry.periodId,
    title: entry.title || '',
    closeAt: entry.closeAt,
    closeLabel: entry.closeAt ? closeLabel(entry.closeAt) : '',
    headerImageUrl: img(c.headerImage, 1000),
    thumbs: (c.thumbs || []).map(function (o) { return img(o, 400); }).filter(function (u) { return u; }),
    itemCount: c.itemCount || 0
  };
}

/* ---------- 每團資料檢查 ---------- */

function checkPeriodData(data) {
  var errors = [], warnings = [];
  if (!data || typeof data !== 'object') return { errors: ['資料檔不是 JSON 物件'], warnings: warnings };
  if (!isPeriodId(data.periodId)) errors.push('團購編號要是開團日期 4 位數字，同一天第二團起加英文大寫字母（例如 1204、1204B）');
  if (!data.title) errors.push('缺 title');
  var open = Date.parse(data.openAt), close = Date.parse(data.closeAt);
  if (isNaN(open)) errors.push('還沒填開團時間（openAt，例：2026-12-04T09:00:00+08:00）');
  if (isNaN(close)) errors.push('還沒填結單時間（closeAt，例：2026-12-06T12:00:00+08:00）');
  // 結單哪一天、幾點都可以（2026/11/30 拿掉「只能週日中午」），只要晚於開團時間
  if (!isNaN(open) && !isNaN(close) && close <= open) {
    errors.push('結單時間（' + closeLabel(data.closeAt) + '）要晚於開團時間（' + closeLabel(data.openAt) + '）');
  }
  if (!data.items || !data.items.length) errors.push('沒有任何品項');
  if (!data.headerImage) warnings.push('沒有頁首圖 headerImage');
  if (data.lineGroupUrl && !isLinkUrl(data.lineGroupUrl)) errors.push('團購 LINE 群組連結要是 https:// 開頭的網址');
  if (data.pickupLastOffset != null && !(data.pickupLastOffset >= 0 && data.pickupLastOffset <= 7)) {
    errors.push('pickupLastOffset 要是 0～7');
  }
  var lines = data.items && data.items.length ? flattenLines(data) : [];
  var seen = {};
  lines.forEach(function (l) {
    var where = '第 ' + (l.itemIndex + 1) + ' 項' + (l.optionIndex >= 0 ? '第 ' + (l.optionIndex + 1) + ' 個口味' : '') + '「' + (l.colTitle || '') + '」';
    if (!l.colTitle) errors.push(where + '缺標題');
    if (seen[l.colTitle]) warnings.push(where + '標題和其他品項一樣，試算表會有兩欄同名，建議改得能分辨');
    seen[l.colTitle] = true;
    if (!(typeof l.price === 'number' && l.price > 0 && Math.floor(l.price) === l.price)) errors.push(where + '缺單價 price，或不是正整數');
    if (!(l.max >= 1 && l.max <= 99 && Math.floor(l.max) === l.max)) errors.push(where + 'max 要是 1～99 的整數');
    // 口味自己另外填了出貨／到貨日時才在這裡檢查格式；品項的日期在下面一起檢查
    if (l.optionIndex >= 0 && l.shipDate && !isValidYmd(l.shipDate)) errors.push(where + '出貨日格式要是 2026-12-08');
    if (l.optionIndex >= 0 && l.arrivalDate && !isValidYmd(l.arrivalDate)) errors.push(where + '到貨日格式要是 2026-12-08');
  });
  var closeYmd = isNaN(close) ? '' : tpeParts(close).ymd;
  (data.items || []).forEach(function (it, i) {
    // 日期是選填：沒勾就不檢查；勾了才要填
    var where = '第 ' + (i + 1) + ' 項「' + shortName(it.title || '') + '」';
    var mode = dateModeOf(it);
    if (mode === 'ship') {
      if (!it.shipDate) errors.push(where + '勾了「廠商有提供日期」並選了出貨日，但還沒填出貨日（沒有日期就把勾拿掉）');
      else if (!isValidYmd(it.shipDate)) errors.push(where + '出貨日格式要是 2026-12-08');
      else if (closeYmd && it.shipDate < closeYmd) warnings.push(where + '出貨日早於結單日，請再確認');
      var ad = it.arrivalDays == null || it.arrivalDays === '' ? DEFAULTS.arrivalDays : it.arrivalDays;
      if (!(ad >= 0 && ad <= 14 && Math.floor(ad) === ad)) errors.push(where + '出貨後幾天到店要是 0～14 的整數');
    } else if (mode === 'arrival') {
      if (!it.arrivalDate) errors.push(where + '勾了「廠商有提供日期」並選了到貨日，但還沒填到貨日（沒有日期就把勾拿掉）');
      else if (!isValidYmd(it.arrivalDate)) errors.push(where + '到貨日格式要是 2026-12-08');
      else if (closeYmd && it.arrivalDate < closeYmd) warnings.push(where + '到貨日早於結單日，請再確認');
    }
    if (!it.image || !(it.image.fileId || it.image.url)) warnings.push('第 ' + (i + 1) + ' 項沒有商品圖');
    warnings.push.apply(warnings, richWarnings(it.description, '第 ' + (i + 1) + ' 項說明'));
  });
  warnings.push.apply(warnings, richWarnings(data.description, '引言'));
  (data.questions || []).forEach(function (q, i) {
    warnings.push.apply(warnings, richWarnings(q.help, '第 ' + (i + 1) + ' 題說明'));
  });
  if (lines.length && lines.every(function (l) { return l.soldOut; })) warnings.push('所有品項都停售了，客人會看不到任何品項');

  var ids = {};
  function checkId(id, where) {
    if (id == null) return;
    if (!ID_PATTERN.test(String(id))) errors.push(where + '的編號「' + id + '」格式不對');
    else if (ids[id]) errors.push(where + '的編號「' + id + '」重複');
    ids[id] = true;
  }
  (data.items || []).forEach(function (it, i) {
    checkId(it.id, '第 ' + (i + 1) + ' 項');
    (it.options || []).forEach(function (op, j) { checkId(op.id, '第 ' + (i + 1) + ' 項第 ' + (j + 1) + ' 個口味'); });
  });
  (data.questions || []).forEach(function (q, i) {
    var where = '第 ' + (i + 1) + ' 題「' + (q.title || '') + '」';
    checkId(q.id, where);
    if (!q.title || !String(q.title).trim()) errors.push(where + '缺題目文字');
    if (!QUESTION_TYPES[q.type]) errors.push(where + '題型不對（可用：簡答、段落、單選、核取方塊、下拉選單）');
    if (isChoiceType(q.type)) {
      var ch = q.choices || [];
      if (!ch.length) errors.push(where + '是選擇題，至少要有一個選項');
      var seenC = {};
      ch.forEach(function (c) {
        if (!String(c).trim()) errors.push(where + '有空白選項');
        if (seenC[c]) errors.push(where + '選項「' + c + '」重複');
        seenC[c] = true;
      });
    }
  });
  return { errors: errors, warnings: warnings };
}

/* ---------- 訂單檢查 ---------- */

/** 全形數字轉半形；拿掉空白、各種橫線、括號、點；+886（後面可多一個 0）開頭換回 0 */
function normalizePhone(s) {
  return String(s || '')
    .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
    .replace(/[\s\-‐‑‒–—―－−ー_.．()（）]/g, '')
    .replace(/^[+＋]?8860?(?=\d{8,9}$)/, '0');
}
/**
 * 接受：手機 09 開頭 10 碼；市內電話含區碼（0 開頭 9～10 碼，例 055971234、0223456789）；
 * 市內電話不含區碼（2～9 開頭 6～8 碼，例 5971234）；直銷站叫貨 777。
 */
function isValidPhone(p) {
  return /^09\d{8}$/.test(p) || /^0[2-8]\d{7,8}$/.test(p) || /^[2-9]\d{5,7}$/.test(p) || p === INTERNAL_PHONE;
}
function maskPhone(p) {
  if (p === INTERNAL_PHONE) return p;
  if (/^09\d{8}$/.test(p)) return p.slice(0, 4) + '-***-' + p.slice(-3);
  if (/^0/.test(p)) return p.slice(0, 2) + '-***-' + p.slice(-3);
  return '***-' + p.slice(-3);
}

/**
 * payload: { periodId, qty: {key: n}, name, phone, note, agree, nonce }
 * 回傳 { ok, errors: {items|name|phone|agree|note: 訊息}, clean }
 */
function validateOrder(data, payload) {
  payload = payload || {};
  var errors = {};
  var qtyIn = payload.qty || {};
  var qty = {};
  var any = false;
  flattenLines(data).forEach(function (l) {
    var v = qtyIn[l.key];
    if (v === undefined || v === null || v === '' || v === 0 || v === '0') return;
    var n = Number(v);
    if (l.soldOut) {
      errors.items = '「' + l.name + '」已經停售了，請重新整理頁面再選一次';
      return;
    }
    if (!(n >= 1 && n <= l.max && Math.floor(n) === n)) {
      errors.items = '「' + l.name + '」的數量不正確，請重新選擇';
      return;
    }
    qty[l.key] = n;
    any = true;
  });
  if (!any && !errors.items) errors.items = '請至少選一個品項的數量';

  var answers = {};
  var ansIn = payload.answers || {};
  activeQuestions(data).forEach(function (q) {
    var v = ansIn[q.id];
    var val;
    if (q.type === 'checkbox') {
      var picked = Array.isArray(v) ? v.map(String) : [];
      picked = (q.choices || []).filter(function (c) { return picked.indexOf(String(c)) >= 0; });
      if (q.required && !picked.length) errors[q.id] = '這是必填問題';
      answers[q.id] = picked.join('、');
      return;
    }
    if (isChoiceType(q.type)) {
      val = v == null ? '' : String(v);
      if (val && (q.choices || []).map(String).indexOf(val) < 0) val = '';
      if (q.required && !val) errors[q.id] = '這是必填問題';
      answers[q.id] = val;
      return;
    }
    val = String(v == null ? '' : v).trim();
    var limit = q.type === 'paragraph' ? 1000 : 200;
    if (val.length > limit) errors[q.id] = '內容太長了，請縮短一點';
    else if (q.required && !val) errors[q.id] = '這是必填問題';
    answers[q.id] = val;
  });
  var name = String(payload.name || '').replace(/\s+/g, ' ').trim();
  if (!name) errors.name = '這是必填問題';
  else if (name.length > 30) errors.name = '姓名太長了，請再確認';
  var phoneRaw = String(payload.phone || '').trim();
  var phone = normalizePhone(phoneRaw);
  if (!phoneRaw) errors.phone = '這是必填問題';
  else if (!isValidPhone(phone)) errors.phone = PHONE_ERROR;
  var note = String(payload.note || '').trim();
  if (note.length > 100) errors.note = '備註太長了，請縮短一點';
  if (payload.agree !== true) errors.agree = '請勾選「' + AGREE_OPTION + '」';
  if (payload.privacy !== true) errors.privacy = '請勾選同意個人資料蒐集告知事項，才能送出訂單';
  var ok = Object.keys(errors).length === 0;
  return { ok: ok, errors: errors, clean: ok ? { qty: qty, name: name, phone: phone, note: note, answers: answers, privacy: true } : null };
}

/* ---------- 取貨趟數 ---------- */

/**
 * entries: [{ name, qty, shipDate, arrivalDays, arrivalDate }]（只放有買的）
 * 預計到店日＝到貨日（有填的話），否則出貨日＋幾天；兩個都沒有的放 unscheduled（到貨日依群組公告）。
 * 依預計到店日排序；從最早到的開始，把落在它取貨期限內的品項放同一趟，這一趟的取貨日＝其中最晚到的那天。
 */
function computeTrips(entries, lastOffset) {
  var off = lastOffset == null ? DEFAULTS.pickupLastOffset : lastOffset;
  var sched = [], unscheduled = [];
  entries.forEach(function (e) {
    if (e.arrivalDate && isValidYmd(e.arrivalDate)) {
      sched.push({ entry: e, arrival: e.arrivalDate });
    } else if (e.shipDate && isValidYmd(e.shipDate)) {
      sched.push({ entry: e, arrival: addDays(e.shipDate, e.arrivalDays == null ? DEFAULTS.arrivalDays : e.arrivalDays) });
    } else {
      unscheduled.push(e);
    }
  });
  sched.sort(function (a, b) { return a.arrival < b.arrival ? -1 : a.arrival > b.arrival ? 1 : 0; });
  var trips = [];
  var i = 0;
  while (i < sched.length) {
    var deadline = addDays(sched[i].arrival, off);
    var group = [];
    while (i < sched.length && sched[i].arrival <= deadline) {
      group.push(sched[i]);
      i++;
    }
    trips.push({
      date: group[group.length - 1].arrival,
      deadline: deadline,
      entries: group.map(function (g) { return g.entry; })
    });
  }
  return { trips: trips, unscheduled: unscheduled };
}

/* ---------- 收據 ---------- */

function buildReceipt(data, clean, orderId, createdAtMs) {
  var items = [];
  var total = 0;
  flattenLines(data).forEach(function (l) {
    var q = clean.qty[l.key] || 0;
    if (!q) return;
    items.push({ key: l.key, name: l.name, qty: q, price: l.price, subtotal: q * l.price, shipDate: l.shipDate, arrivalDays: l.arrivalDays, arrivalDate: l.arrivalDate });
    total += q * l.price;
  });
  var t = computeTrips(items, data.pickupLastOffset);
  return {
    periodId: data.periodId,
    periodTitle: data.title,
    orderId: orderId,
    createdAt: tpeLabel(createdAtMs),
    name: clean.name,
    phoneMasked: maskPhone(clean.phone),
    items: items.map(function (it) { return { name: it.name, qty: it.qty, price: it.price, subtotal: it.subtotal }; }),
    total: total,
    trips: tripsForDisplay_(t.trips.map(function (tr) {
      return { date: tr.date, deadline: tr.deadline, items: tr.entries.map(function (e) { return { name: e.name, qty: e.qty }; }) };
    })),
    unscheduled: t.unscheduled.map(function (e) { return { name: e.name, qty: e.qty }; }),
    store: STORE
  };
}

function tripsForDisplay_(trips) {
  return trips.map(function (tr, i) {
    var p = tr.date.split('-');
    return {
      no: i + 1,
      date: tr.date,
      dateLabel: mdLabel(tr.date),
      md: (+p[1]) + '/' + (+p[2]),
      wd: WEEKDAYS[weekdayOf(tr.date)],
      deadline: tr.deadline,
      deadlineLabel: mdLabel(tr.deadline),
      sameDay: tr.date === tr.deadline,
      limitText: tr.date === tr.deadline ? '請在當天取貨' : '最晚 ' + mdLabel(tr.deadline) + '前取貨',
      hours: pickupHours(tr.date),
      items: tr.items
    };
  });
}

/** 試算表「預計取貨日」欄：12/10（四）／12/15（二）／部分依群組公告 */
function pickupSummary(receipt) {
  var parts = receipt.trips.map(function (t) { return t.dateLabel; });
  if (receipt.unscheduled.length) parts.push(parts.length ? '部分依群組公告' : '依群組公告');
  return parts.join('／');
}

/* ---------- 試算表 ---------- */

/*
 * 試算表欄位用「欄位編號清單」對應（每團資料的 sheet.columns）：
 *   ts, orderId, 各品項／口味 key…, name, phone, note, 各題目 id…, agree, privacy, pickup, status
 * 新增品項插在 name 前面、新增題目插在 agree 前面；舊欄位永遠不動，舊訂單就不會錯位。
 * privacy（個資同意）是 2026/11/30 加的：舊試算表在下次存檔時插在 agree 後面。
 */
var FIXED_COLUMNS = {
  ts: '時間戳記',
  orderId: '訂單編號',
  name: '您的姓名',
  phone: '電話號碼',
  note: '員編/備註',
  agree: '我已了解取貨規定',
  privacy: '個資同意',
  pickup: '預計取貨日',
  status: '狀態'
};

function defaultColumns(data) {
  return ['ts', 'orderId']
    .concat(flattenLines(data).map(function (l) { return l.key; }))
    .concat(['name', 'phone', 'note'])
    .concat((data.questions || []).map(function (q) { return q.id; }))
    .concat(['agree', 'privacy', 'pickup', 'status']);
}

/** 沒有記下欄位對照的舊資料，當初建的試算表是這個排法（沒有個資同意欄） */
function legacyColumns(data) {
  return defaultColumns(data).filter(function (k) { return k !== 'privacy'; });
}

/** 在舊欄位清單上補新的品項／題目（和個資同意欄），回傳新清單與要插入的位置（由前往後依序插入） */
function mergeColumns(oldColumns, data) {
  var cols = oldColumns.slice();
  var inserts = [];
  if (cols.indexOf('privacy') < 0 && cols.indexOf('agree') >= 0) {
    var ap = cols.indexOf('agree') + 1;
    cols.splice(ap, 0, 'privacy');
    inserts.push({ key: 'privacy', index: ap });
  }
  flattenLines(data).forEach(function (l) {
    if (cols.indexOf(l.key) >= 0) return;
    var at = cols.indexOf('name');
    cols.splice(at, 0, l.key);
    inserts.push({ key: l.key, index: at });
  });
  (data.questions || []).forEach(function (q) {
    if (cols.indexOf(q.id) >= 0) return;
    var at = cols.indexOf('agree');
    cols.splice(at, 0, q.id);
    inserts.push({ key: q.id, index: at });
  });
  return { columns: cols, inserts: inserts };
}

function columnTitles(columns, data) {
  var lines = {};
  flattenLines(data).forEach(function (l) { lines[l.key] = l; });
  var qs = {};
  (data.questions || []).forEach(function (q) { qs[q.id] = q; });
  return columns.map(function (k) {
    if (FIXED_COLUMNS[k]) return FIXED_COLUMNS[k];
    if (lines[k]) return lines[k].colTitle + (lines[k].soldOut ? '（停售）' : '');
    if (qs[k]) return qs[k].title + (qs[k].disabled ? '（停用）' : '');
    return k;
  });
}

/** 一張訂單一列，欄位順序照 columns */
function orderRowFor(columns, clean, orderId, timestamp, pickupText) {
  var fixed = {
    ts: timestamp,
    orderId: orderId,
    name: clean.name,
    phone: clean.phone,
    note: clean.note,
    agree: AGREE_OPTION,
    privacy: clean.privacy ? PRIVACY_MARK : '',
    pickup: pickupText,
    status: ''
  };
  return columns.map(function (k) {
    if (Object.prototype.hasOwnProperty.call(fixed, k)) return fixed[k];
    if (clean.qty && clean.qty[k]) return clean.qty[k];
    if (clean.answers && Object.prototype.hasOwnProperty.call(clean.answers, k)) return clean.answers[k];
    return '';
  });
}

function colLetter(n) {
  var s = '';
  while (n > 0) {
    var m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * 統計分頁的內容（值與公式），左上角從 A1 開始寫入。
 * 公式都讀「訂單」分頁，店員改數量或把狀態改成「取消」會自動重算。
 */
function buildStatsValues(columns, data, periodId, orderSheetName) {
  var S = "'" + (orderSheetName || '訂單') + "'!";
  var lines = flattenLines(data);
  var K = lines.length;
  function col(key) {
    var i = columns.indexOf(key);
    if (i < 0) throw new Error('試算表欄位對照找不到「' + key + '」');
    var c = colLetter(i + 1);
    return '$' + c + '$2:$' + c;
  }
  var B = col('orderId');
  var P = col('phone');
  var ST = col('status');
  var valid = '(' + S + B + '<>"")*(' + S + ST + '<>"' + CANCEL_MARK + '")';
  var cust = valid + '*(' + S + P + '&""<>"' + INTERNAL_PHONE + '")';
  var intl = valid + '*(' + S + P + '&""="' + INTERNAL_PHONE + '")';
  // 每張訂單的金額＝各品項數量 × 統計分頁上的單價，逐欄相加（品項欄不必相鄰）
  var amounts = '(' + lines.map(function (l, i) {
    return 'IFERROR(' + S + col(l.key) + '*1,0)*$B$' + (4 + i);
  }).join('+') + ')';

  var rows = [];
  rows.push([periodId + ' 團購統計（自動計算，請不要手動修改）', '', '', '']);
  rows.push(['狀態填「' + CANCEL_MARK + '」的訂單不計入；電話 ' + INTERNAL_PHONE + ' 算直銷站叫貨', '', '', '']);
  rows.push(['品項', '單價', '總數量', '金額合計']);
  lines.forEach(function (l, i) {
    var r = 4 + i;
    var qc = col(l.key).split(':$')[1];
    rows.push([
      l.colTitle + (l.soldOut ? '（停售）' : ''),
      l.price,
      '=SUMIFS(' + S + '$' + qc + '$2:$' + qc + ',' + S + B + ',"<>",' + S + ST + ',"<>' + CANCEL_MARK + '")',
      '=B' + r + '*C' + r
    ]);
  });
  var last = 3 + K;
  rows.push(['合計', '', '=SUM(C4:C' + last + ')', '=SUM(D4:D' + last + ')']);
  rows.push(['', '', '', '']);
  var h = rows.length + 1; // 摘要表頭所在列
  rows.push(['', '本期訂單總計', '訂購人次', '平均客單價']);
  var rc = h + 1, ri = h + 2, rt = h + 3;
  rows.push(['客人訂單', '=ARRAYFORMULA(SUMPRODUCT(' + cust + ',' + amounts + '))', '=ARRAYFORMULA(SUMPRODUCT(' + cust + '))', '=IFERROR(B' + rc + '/C' + rc + ',0)']);
  rows.push(['直銷站叫貨（電話 ' + INTERNAL_PHONE + '）', '=ARRAYFORMULA(SUMPRODUCT(' + intl + ',' + amounts + '))', '=ARRAYFORMULA(SUMPRODUCT(' + intl + '))', '=IFERROR(B' + ri + '/C' + ri + ',0)']);
  rows.push(['合計', '=B' + rc + '+B' + ri, '=C' + rc + '+C' + ri, '=IFERROR(B' + rt + '/C' + rt + ',0)']);
  return { values: rows, itemRows: [4, last], totalRow: last + 1, summaryHeaderRow: h, summaryRows: [rc, rt] };
}

/* ---------- 行事曆 ---------- */

function tripEvents(receipt) {
  var n = receipt.trips.length;
  return receipt.trips.map(function (tr) {
    // iPhone、Google 日曆的提醒通知只顯示標題，所以「建議下午」放進標題
    var title = '斗南直銷站 團購取貨（預計）' + (n > 1 ? '第 ' + tr.no + ' 趟' : '') + '，建議下午再來';
    var lines = ['訂單編號：' + receipt.orderId, '這一趟取貨品項：']
      .concat(tr.items.map(function (i) { return '・' + i.name + ' ×' + i.qty; }))
      .concat([
        tr.limitText,
        ARRIVAL_NOTE,
        BAG_REMINDER,
        '',
        '※ 日期是預計的。實際到貨以團購群組公告為準，出門前先看公告或打 ' + STORE.phone + ' 確認。',
        '',
        STORE.name,
        STORE.address,
        STORE.hours,
        '電話 ' + STORE.phone,
        'LINE ID ' + STORE.lineId
      ]);
    return {
      no: tr.no,
      title: title,
      description: lines.join('\n'),
      location: STORE.name + ' ' + STORE.address,
      date: tr.date,
      start: tr.hours.start,
      end: tr.hours.end
    };
  });
}

function icsEscape_(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}
function utf8Len_(cp) { return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; }
/** iCalendar 一行最多 75 bytes，超過要折行（續行開頭一個空白） */
function icsFold_(line) {
  var out = [], cur = '', bytes = 0, limit = 75;
  for (var i = 0; i < line.length; i++) {
    var code = line.codePointAt(i);
    var ch = String.fromCodePoint(code);
    if (code > 0xFFFF) i++;
    var b = utf8Len_(code);
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
      limit = 74;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

/** 多個取貨事件放同一個 .ics；提醒：前一晚 19:00（開始前 14 小時）、當天 08:30（開始前 30 分） */
function buildIcs(orderId, events, nowMs) {
  var L = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dounan Farmers Market//Group Buy//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-TIMEZONE:Asia/Taipei'
  ];
  events.forEach(function (ev) {
    L.push(
      'BEGIN:VEVENT',
      'UID:' + orderId + '-' + ev.no + '@dounan-groupbuy',
      'DTSTAMP:' + utcStamp(nowMs),
      'DTSTART:' + utcStamp(tpeToUtcMs(ev.date, ev.start)),
      'DTEND:' + utcStamp(tpeToUtcMs(ev.date, ev.end)),
      'SUMMARY:' + icsEscape_(ev.title),
      'LOCATION:' + icsEscape_(ev.location),
      'DESCRIPTION:' + icsEscape_(ev.description),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEscape_('明天可以到直銷站取貨（預計）。' + ARRIVAL_NOTE + '。記得帶環保購物袋，出門前先看群組公告'),
      'TRIGGER:-PT14H',
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEscape_('今天可以到直銷站取貨（預計）。' + ARRIVAL_NOTE + '。記得帶環保購物袋'),
      'TRIGGER:-PT30M',
      'END:VALARM',
      'END:VEVENT'
    );
  });
  L.push('END:VCALENDAR');
  return L.map(icsFold_).join('\r\n') + '\r\n';
}

/** .ics 網址只帶結構化資料，伺服器照固定範本組內容 */
function icsPayload(receipt) {
  return {
    v: 1,
    o: receipt.orderId,
    t: receipt.trips.map(function (tr) {
      return { d: tr.date, x: tr.deadline, i: tr.items.map(function (i) { return [i.name, i.qty]; }) };
    })
  };
}

/** 驗證網址帶來的資料，還原成 tripEvents 需要的形狀；不合格回傳 null */
function receiptFromIcsPayload(p) {
  if (!p || p.v !== 1 || !/^\d{4}[A-Z]?-\d{3}$/.test(String(p.o)) || !Array.isArray(p.t)) return null;
  if (p.t.length < 1 || p.t.length > 8) return null;
  var count = 0;
  var trips = [];
  for (var k = 0; k < p.t.length; k++) {
    var t = p.t[k];
    if (!t || !isValidYmd(t.d) || !isValidYmd(t.x) || !Array.isArray(t.i) || !t.i.length) return null;
    var items = [];
    for (var j = 0; j < t.i.length; j++) {
      var it = t.i[j];
      if (!Array.isArray(it) || typeof it[0] !== 'string' || it[0].length > 40) return null;
      var q = Number(it[1]);
      if (!(q >= 1 && q <= 99 && Math.floor(q) === q)) return null;
      items.push({ name: it[0].replace(/[\r\n]/g, ' '), qty: q });
      if (++count > 40) return null;
    }
    trips.push({ date: t.d, deadline: t.x, items: items });
  }
  return { orderId: String(p.o), trips: tripsForDisplay_(trips) };
}

function googleCalendarUrl(ev) {
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
    '&text=' + encodeURIComponent(ev.title) +
    '&dates=' + utcStamp(tpeToUtcMs(ev.date, ev.start)) + '/' + utcStamp(tpeToUtcMs(ev.date, ev.end)) +
    '&details=' + encodeURIComponent(ev.description) +
    '&location=' + encodeURIComponent(ev.location) +
    '&ctz=Asia%2FTaipei';
}

/** Android：打開手機內建日曆的新增事件畫面；沒有日曆 App 時改開 Google 日曆網頁 */
function androidIntentUrl(ev, fallbackUrl) {
  return 'intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.item/event;' +
    'S.title=' + encodeURIComponent(ev.title) + ';' +
    'S.description=' + encodeURIComponent(ev.description) + ';' +
    'S.eventLocation=' + encodeURIComponent(ev.location) + ';' +
    'l.beginTime=' + tpeToUtcMs(ev.date, ev.start) + ';' +
    'l.endTime=' + tpeToUtcMs(ev.date, ev.end) + ';' +
    (fallbackUrl ? 'S.browser_fallback_url=' + encodeURIComponent(fallbackUrl) + ';' : '') +
    'end';
}

/** 收據頁要的行事曆按鈕資料；icsUrl 由呼叫端（伺服器或預覽）補上 */
function calendarButtons(receipt) {
  return tripEvents(receipt).map(function (ev) {
    var g = googleCalendarUrl(ev);
    return {
      no: ev.no,
      label: receipt.trips.length > 1 ? '加入第 ' + ev.no + ' 趟取貨（' + mdLabel(ev.date) + '）' : '加入取貨日（' + mdLabel(ev.date) + '）',
      android: androidIntentUrl(ev, g),
      google: g
    };
  });
}

if (typeof module !== 'undefined') {
  module.exports = this;
}
