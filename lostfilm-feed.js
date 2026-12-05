(function () {
    'use strict';

    var RSS = 'https://noisy-shadow-8718.maslennikovoi.workers.dev';
    var API = 'https://www.lostfilm.run/ajaxik.php';

    var SOURCES = [
        { name: 'напрямую',        url: RSS },
        { name: 'allorigins raw',  url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(RSS) },
        { name: 'allorigins json', url: 'https://api.allorigins.win/get?url=' + encodeURIComponent(RSS), json: 'contents' },
        { name: 'codetabs',        url: 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(RSS) },
        { name: 'corsproxy.io',    url: 'https://corsproxy.io/?url=' + encodeURIComponent(RSS) },
        { name: 'jina',            url: 'https://r.jina.ai/' + RSS }
    ];

    // ---------- HTTP ----------

    function xhr(url, opts, ok, fail) {
        opts = opts || {};
        try {
            var x = new XMLHttpRequest();
            x.open(opts.method || 'GET', url, true);
            x.timeout = 20000;
            x.onload = function () {
                if (x.status >= 200 && x.status < 300) ok(x.responseText);
                else fail('HTTP ' + x.status);
            };
            x.onerror = function () { fail('сеть/CORS'); };
            x.ontimeout = function () { fail('таймаут'); };
            if (opts.body) x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
            x.send(opts.body || null);
        } catch (e) { fail(e.message); }
    }

    function fetchFeed(ok, fail) {
        var log = [];
        var i = 0;

        function next() {
            if (i >= SOURCES.length) return fail(log.join(' | '));
            var src = SOURCES[i];
            i++;
            xhr(src.url, {}, function (t) {
                try {
                    if (src.json) {
                        var j = JSON.parse(t);
                        t = j[src.json] || '';
                        if (!t) throw new Error('пусто');
                    }
                    ok(parseRSS(t));
                } catch (e) {
                    log.push(src.name + ': не XML (' + e.message + ')');
                    next();
                }
            }, function (err) {
                log.push(src.name + ': ' + err);
                next();
            });
        }
        next();
    }

    // ---------- Разбор RSS ----------

    function parseRSS(text) {
        var doc = new DOMParser().parseFromString(text, 'text/xml');
        var items = doc.querySelectorAll('item');
        var out = [];

        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var title = tag(item, 'title');
            var m = /S(\d+)E(\d+)/i.exec(title);
            out.push({
                title:  title,
                name:   title.split('(')[0].trim(),
                season: m ? parseInt(m[1], 10) : 0,
                ep:     m ? parseInt(m[2], 10) : 0,
                guid:   tag(item, 'guid') || tag(item, 'link')
            });
        }
        return out;

        function tag(item, name) {
            var n = item.querySelector(name);
            return n ? (n.textContent || '').trim() : '';
        }
    }

    // ---------- API LostFilm ----------

    function session() {
        return Lampa.Storage.get('lf_session', '');
    }

    function lfApi(params, ok, fail) {
        var body = new URLSearchParams(params).toString();
        xhr(API, { method: 'POST', body: body }, function (t) {
            try { ok(JSON.parse(t)); } catch (e) { fail('битый ответ'); }
        }, fail);
    }

    function findSeriesId(name, ok, fail) {
        var cache = Lampa.Storage.get('lostfilm_ids', {});
        if (cache[name]) return ok(cache[name]);

        lfApi({ act: 'serial', type: 'search', o: 0, s: 2, q: name }, function (r) {
            var found = r && r.data && r.data.length ? r.data[0].id : 0;
            if (found) {
                cache[name] = found;
                Lampa.Storage.set('lostfilm_ids', cache);
            }
            found ? ok(found) : fail('не найдено');
        }, fail);
    }

    function getSiteMarks(id, ok, fail) {
        lfApi({ act: 'serial', type: 'getmarks', id: id }, function (r) {
            var map = {};
            if (r && !r.error && r.data) {
                r.data.forEach(function (code) {
                    var p = String(code).split('-');
                    if (p.length >= 3) map[p[1] + 'x' + p[2]] = true;
                });
            }
            ok(map);
        }, fail);
    }

    // ---------- Локальные метки ----------

    function localMarks() {
        return Lampa.Storage.get('lostfilm_seen', {});
    }

    // ---------- Экран ----------

    function showFeed() {
        try {
            var html = $(
                '<div>' +
                '<div class="lf-status selector" style="padding:0.5em 1em;font-size:0.85em;opacity:0.6">Загружаю ленту…</div>' +
                '<div class="lf-list"></div>' +
                '</div>'
            );
            var list = html.find('.lf-list');
            var status = html.find('.lf-status');

            Lampa.Modal.open({
                title: 'LostFilm — новые серии',
                html: html,
                size: 'medium',
                onBack: function () { Lampa.Modal.close(); Lampa.Controller.toggle('content'); }
            });

            fetchFeed(function (episodes) {
                list.empty();
                if (!episodes.length) {
                    list.html('<div class="selector" style="padding:1em">Лента пуста или не распарсилась</div>');
                    return;
                }

                episodes.forEach(function (ep) {
                    ep.watched = !!localMarks()[ep.guid];

                    ep.el = $(
                        '<div class="lostfilm-item selector" style="padding:0.7em;border-bottom:1px solid rgba(255,255,255,0.1)">' +
                        '<div>' + ep.title + '</div>' +
                        '<div class="lf-mark" style="font-size:0.9em"></div></div>'
                    );

                    ep.paint = function () {
                        ep.el.find('.lf-mark')
                            .text(ep.watched ? '✓ просмотрено' : '● новая')
                            .css('opacity', ep.watched ? 0.4 : 0.9);
                    };
                    ep.paint();

                    ep.el.on('hover:enter', function () {
                        ep.watched = !ep.watched;
                        var m = localMarks();
                        m[ep.guid] = ep.watched;
                        Lampa.Storage.set('lostfilm_seen', m);
                        ep.paint();
                    });

                    list.append(ep.el);
                });

                if (!session()) {
                    status.text('Сессия не задана — метки только локальные');
                    return;
                }

                status.text('Сверяю метки с сайтом…');
                var names = [];
                var seen = {};
                episodes.forEach(function (ep) {
                    if (!seen[ep.name]) { seen[ep.name] = true; names.push(ep.name); }
                });

                var done = 0, updated = 0, failed = 0;

                function finishOne() {
                    done++;
                    if (done === names.length) {
                        status.text(updated
                            ? 'Метки с сайта: обновлено ' + updated
                            : 'Сайт доступен, новых отметок нет' + (failed ? ' (ошибок: ' + failed + ')' : ''));
                    }
                }

                names.forEach(function (name) {
                    findSeriesId(name, function (id) {
                        getSiteMarks(id, function (map) {
                            episodes.forEach(function (ep) {
                                if (ep.name !== name) return;
                                if (map[ep.season + 'x' + ep.ep] && !ep.watched) {
                                    ep.watched = true;
                                    ep.paint();
                                    updated++;
                                }
                            });
                            finishOne();
                        }, function () { failed++; finishOne(); });
                    }, function () { failed++; finishOne(); });
                });
            }, function (log) {
                status.html('Не удалось загрузить ленту.<br><small style="opacity:0.7">' + log + '</small>');
            });
        } catch (e) {
            if (Lampa.Noty) Lampa.Noty.show('LostFilm: ошибка — ' + e.message);
        }
    }

    // ---------- Инициализация ----------

    function start() {
        try {
            var item = $(
                '<li class="menu__item selector" data-action="lostfilm_feed">' +
                '<div class="menu__ico"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6.2" cy="17.5" r="2.4"/><path d="M4 4.5a15.5 15.5 0 0 1 15.5 15.5h-2.9A12.6 12.6 0 0 0 4 7.4zm0 5.4a10.1 10.1 0 0 1 10.1 10.1h-2.9A7.2 7.2 0 0 0 4 12.8z"/></svg></div>' +
                '<div class="menu__text">LostFilm: новинки</div></li>'
            );
            item.on('hover:enter', showFeed);
            $('.menu .menu__list').eq(0).append(item);
        } catch (e) {
            if (Lampa.Noty) Lampa.Noty.show('LostFilm init: ' + e.message);
        }
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
