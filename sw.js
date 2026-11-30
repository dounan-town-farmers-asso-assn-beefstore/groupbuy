/*
 * 斗南直銷站團購客人頁的背景程式（service worker）：只做一件事——在手機上產生行事曆檔。
 *
 * iPhone 按「加入 iPhone 行事曆」要打開一個「真的網址、內容是 text/calendar」的檔案。
 * 原本這個檔由 Apps Script 產生，但手機的瀏覽器登入了 Google（尤其是好幾個帳號）時，
 * 會出現「Google 雲端硬碟：很抱歉，目前無法開啟這個檔案」。
 * 現在改成打開本站的 pickup.ics?d=…，由這支程式用同一套 Logic 當場產生，不經過 Google。
 * 其他所有請求都不碰（不快取），網頁更新不會卡舊版。
 */
importScripts('logic.js');

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin || !/\/pickup\.ics$/.test(url.pathname)) return;
  e.respondWith(icsResponse(url));
});

function decodeParam(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return decodeURIComponent(escape(atob(s)));
}

function icsResponse(url) {
  var r = null;
  try {
    r = receiptFromIcsPayload(JSON.parse(decodeParam(url.searchParams.get('d'))));
  } catch (err) {
    r = null;
  }
  if (!r) {
    return new Response('行事曆資料不正確，請回到收據頁再按一次。', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  var ics = buildIcs(r.orderId, tripEvents(r), Date.now());
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="dounan-pickup-' + r.orderId + '.ics"',
      'Cache-Control': 'no-store'
    }
  });
}
