(function () {
    'use strict';

    var RSS = 'https://www.lostfilm.run/rss.xml';
    var PROXIES = [
        'https://api.allorigins.win/raw?url=',
        'https://api.codetabs.com/v1/proxy?quest=',
        'https://corsproxy.io/?url='
    ];

    // ---------- HTTP ----------

    function xhr(url, ok, fail) {
        try {
            var x = new XMLHttpRequest();
            x.open('GET', url, true);
            x.timeout = 15000;
            x.onload = function () {
                if (x.status >= 200 && x.status < 300) ok(x.responseText);
                else fail();
            };
            x.onerror = fail;
            x.ontimeout = fail;
            x.send();
        } catch (e) { fail(); }
    }

    function fetchFeed(ok, fail) {
        // попытка 1: прямой запрос (внезапно может сработать)
        xhr(RSS, function (t) { ok(parseRSS(t)); }, function () {
            // попытка 2..N: прокси по очереди
            var i = 0;
            function next() {
                if (i >= PROXIES.length) return fail();
                var px = PROXIES[i] + encodeURIComponent(RSS);
                i++;
                xhr(px, function (t) { ok(parseRSS(t)); }, next);
            }
            next();
        });
    }

    // ---------- Разбор RSS ----------

    function parseRSS(text) {
        var doc = new DOMParser().parseFromString(text, 'text/xml');
        var items = doc.querySelectorAll('item');
        var out = [];

        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            function tag(name) {
                var n = item.querySelector(name);
                return n ? (n.textContent || '').trim() : '';
            }
            out.push({
                title: tag('title'),
                link:  tag('link'),
                date:  tag('pubDate'),
                desc:  tag('description'),
                guid:  tag('guid') || tag('link')
            });
        }
        return out;
    }

    // ---------- Локальные метки ----------

    function localMarks()   { return Lampa.Storage.get('lostfilm_seen', '{}'); }
    function toggleLocal(k) {
        var m = localMarks();
        m[k] = !m[k];
        Lampa.Storage.set('lostfilm_seen', m);
        return m[k];
    }

    // ---------- Экран ----------

    function showFeed() {
        var html = $('<div><div class="selector" style="padding:1em">Загружаю ленту…</div></div>');

        Lampa.Modal.open({
            title: 'LostFilm — новые серии',
            html: html,
            size: 'medium',
            onBack: function () { Lampa.Modal.close(); Lampa.Controller.toggle('content'); }
        });

        fetchFeed(function (episodes) {
            html.empty();

            if (!episodes.length) {
                html.html('<div class="selector" style="padding:1em">Лента пуста или не распарсилась</div>');
                return;
            }

            episodes.forEach(function (ep) {
                var key = ep.guid;
                var el = Lampa.Template.elem('div', {
                    class: 'lostfilm-item selector',
                    html: '<div style="padding:0.7em;border-bottom:1px solid rgba(255,255,255,0.1)">' +
                          '<div>' + ep.title + '</div>' +
                          '<div class="lf-mark" style="opacity:0.6;font-size:0.9em"></div></div>'
                });

                function paint() {
                    var watched = !!localMarks()[key];
                    el.find('.lf-mark').text(watched ? '✓ просмотрено' : '● новая')
                                       .css('opacity', watched ? 0.4 : 0.9);
                }
                paint();

                el.on('hover:enter', function () {
                    toggleLocal(key);
                    paint();
                });

                html.append(el);
            });
        }, function () {
            html.html('<div class="selector" style="padding:1em">Не удалось загрузить ленту — все источники недоступны</div>');
        });
    }

    // ---------- Инициализация ----------

    function start() {
        var item = $(
            '<li class="menu__item selector" data-action="lostfilm_feed">' +
            '<div class="menu__ico"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6.2" cy="17.5" r="2.4"/><path d="M4 4.5a15.5 15.5 0 0 1 15.5 15.5h-2.9A12.6 12.6 0 0 0 4 7.4zm0 5.4a10.1 10.1 0 0 1 10.1 10.1h-2.9A7.2 7.2 0 0 0 4 12.8z"/></svg></div>' +
            '<div class="menu__text">LostFilm: новинки</div></li>'
        );
        item.on('hover:enter', showFeed);
        $('.menu .menu__list').eq(0).append(item);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
