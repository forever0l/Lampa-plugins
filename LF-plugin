(function () {
    'use strict';

    var RSS = 'https://www.lostfilm.run/rss.xml';
    var API = 'https://www.lostfilm.run/ajaxik.php';

    // ---------- HTTP ----------

    function xhr(url, opts, ok, fail) {
        opts = opts || {};
        try {
            var x = new XMLHttpRequest();
            x.open(opts.method || 'GET', url, true);
            x.timeout = 15000;
            if (opts.headers) for (var h in opts.headers) x.setRequestHeader(h, opts.headers[h]);
            if (opts.body) x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
            x.onload = function () { (x.status >= 200 && x.status < 300) ? ok(x.responseText) : fail(); };
            x.onerror = x.ontimeout = fail;
            x.send(opts.body ? new URLSearchParams(opts.body).toString() : null);
        } catch (e) { fail(); }
    }

    // Cookie lf_session из настроек плагина (пользователь вводит сам, живёт локально)
    function cookieHeader() {
        var s = Lampa.Storage.get('lostfilm_lf_session', '');
        return s ? { 'Cookie': 'lf_session=' + s } : {};
    }

    // ---------- AJAX-вызов к LostFilm ----------

    function lfApi(params, ok, fail) {
        var body = new URLSearchParams(params).toString();
        var url  = API + (params.act === 'users' && params.type === 'login' ? '' : '?act=serial');
        xhr(url, { method: 'POST', body: body, headers: cookieHeader() },
            function (t) { try { ok(JSON.parse(t)); } catch (e) { fail(); } }, fail);
    }

    // Проверка, что сессия живая: getmarks по заведомо существующему ID
    function checkSession(ok, fail) {
        if (!Lampa.Storage.get('lostfilm_lf_session', '')) return fail();
        lfApi({ act: 'serial', type: 'getmarks', id: 1 },
            function (r) { r && !r.error ? ok() : fail(); }, fail);
    }

    // Поиск ID сериала по названию из ленты (кэшируем, чтобы не дёргать API на каждый показ)
    function findSeriesId(name, ok, fail) {
        var cache = Lampa.Storage.get('lostfilm_ids', '{}');
        if (cache[name]) return ok(cache[name]);

        lfApi({ act: 'serial', type: 'search', o: 0, s: 2, q: name }, function (r) {
            if (r && r.data && r.data.length) {
                cache[name] = { id: r.data[0].id, seasons: {} };
                Lampa.Storage.set('lostfilm_ids', cache);
                ok(cache[name]);
            } else fail();
        }, fail);
    }

    // Просмотренные эпизоды конкретного сериала: {'сезон-эпизод': true}
    function siteWatched(seriesId, ok, fail) {
        lfApi({ act: 'serial', type: 'getmarks', id: seriesId }, function (r) {
            var map = {};
            if (r && !r.error && r.data) {
                r.data.forEach(function (code) {
                    var parts = code.split('-');   // "145-7-1" -> сезон 7, эпизод 1
                    map[parts[1] + 'x' + parts[2]] = true;
                });
            }
            ok(map);
        }, fail);
    }

    // ---------- Локальные метки (работают и без авторизации) ----------

    function localMarks()     { return Lampa.Storage.get('lostfilm_seen', '{}'); }
    function toggleLocal(key) {
        var m = localMarks();
        m[key] = !m[key];
        Lampa.Storage.set('lostfilm_seen', m);
        return m[key];
    }

    // ---------- Разбор RSS ----------

    function parseRSS(text) {
        var doc = new DOMParser().parseFromString(text, 'text/xml');
        return Array.prototype.map.call(doc.querySelectorAll('item'), function (item) {
            function tag(n) { var e = item.querySelector(n); return e ? e.textContent.trim() : ''; }
            var title = tag('title');
            var m = title.match(/(\d+)\s*x\s*(\d+)/i) || title.match(/S(\d+)E(\d+)/i);
            return {
                raw:    title,
                name:   title.split(/—|–|[-–]/)[0].trim(),   // до тире — название сериала
                season: m ? parseInt(m[1], 10) : 0,
                ep:     m ? parseInt(m[2], 10) : 0,
                link:   tag('link'),
                guid:   tag('guid') || tag('link')
            };
        });
    }

    function fetchFeed(ok, fail) {
        xhr(RSS, {}, function (t) { ok(parseRSS(t)); }, function () {
            xhr('https://api.allorigins.win/raw?url=' + encodeURIComponent(RSS),
                function (t) { ok(parseRSS(t)); }, fail);
        });
    }

    // ---------- Экран ----------

    function showFeed() {
        var html = $('<div><div class="selector">Загружаю ленту…</div></div>');

        Lampa.Modal.open({
            title: 'LostFilm — новые серии',
            html: html,
            size: 'medium',
            onBack: function () { Lampa.Modal.close(); Lampa.Controller.toggle('content'); }
        });

        fetchFeed(function (episodes) {
            html.empty();
            var marks = localMarks();
            var siteMarks = {}; // заполняется ниже, если есть сессия

            function render() {
                html.empty();
                episodes.forEach(function (ep) {
                    var key = ep.name + '|' + ep.season + 'x' + ep.ep;
                    var watched = marks[key] || siteMarks[ep.season + 'x' + ep.ep];

                    var el = $('<div class="selector" style="padding:0.8em;border-bottom:1px solid rgba(255,255,255,0.1)">' +
                        '<div>' + ep.raw + '</div>' +
                        '<div style="opacity:' + (watched ? 0.4 : 0.9) + ';font-size:0.9em">' +
                        (watched ? '✓ просмотрено' : '● новая') + '</div></div>');

                    el.on('hover:enter', function () {
                        var now = toggleLocal(key);
                        el.find('div').eq(1).html(now ? '✓ просмотрено' : '● новая');
                        el.find('div').eq(1).css('opacity', now ? 0.4 : 0.9);
                    });
                    html.append(el);
                });
            }

            // Если есть сессия — подтягиваем метки с сайта
            checkSession(function () {
                var pending = episodes.length, done = 0;
                var seenIds = {};
                episodes.forEach(function (ep) {
                    if (seenIds[ep.name]) return; seenIds[ep.name] = 1;
                    findSeriesId(ep.name, function (s) {
                        siteWatched(s.id, function (map) {
                            Object.keys(map).forEach(function (k) { siteMarks[k] = true; });
                        }, function () {});
                    }, function () {});
                });
                render(); // метки с сайта докрутятся по мере загрузки — обновим списки позже
                setTimeout(render, 4000);
            }, render);
        }, function () {
            html.html('<div class="selector">Не удалось загрузить ленту</div>');
        });
    }

    // ---------- Настройки: куда вставить lf_session ----------

    function showSettings() {
        var html = $('<div><div style="margin-bottom:1em">Вставьте значение cookie lf_session с сайта LostFilm (DevTools → Application → Cookies). Пусто — метки ведутся локально.</div></div>');
        var input = $('<input type="text" style="width:100%;padding:0.5em" />')
            .val(Lampa.Storage.get('lostfilm_lf_session', ''));
        html.append(input);

        Lampa.Modal.open({
            title: 'LostFilm: сессия',
            html: html, size: 'medium',
            onBack: function () {
                Lampa.Storage.set('lostfilm_lf_session', input.val().trim());
                Lampa.Modal.close(); Lampa.Controller.toggle('content');
            }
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

        var st = $(
            '<li class="menu__item selector" data-action="lostfilm_set">' +
            '<div class="menu__ico"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.4 13a7.9 7.9 0 0 0 .1-1 7.9 7.9 0 0 0-.1-1l2.1-1.6a.5.5 0 0 0 .1-.7l-2-3.4a.5.5 0 0 0-.6-.2l-2.5 1a7.7 7.7 0 0 0-1.7-1L14.4 2.5a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.5L9 5.1a7.7 7.7 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.4a.5.5 0 0 0 .1.7L4.5 11a7.9 7.9 0 0 0 0 2l-2.2 1.6a.5.5 0 0 0-.1.7l2 3.4c.1.2.4.3.6.2l2.5-1a7.7 7.7 0 0 0 1.7 1l.4 2.6c0 .3.2.5.5.5h4c.3 0 .5-.2.5-.5l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.4a.5.5 0 0 0-.1-.7L19.4 13zM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7z"/></svg></div>' +
            '<div class="menu__text">LostFilm: сессия</div></li>'
        );
        st.on('hover:enter', showSettings);
        $('.menu .menu__list').eq(0).append(st);
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
