(function () {
    'use strict';

    function showSession() {
        var current = Lampa.Storage.get('lf_session', '');

        var html = $(
            '<div style="padding:15px;color:#fff;">' +
            '<div style="font-size:13px;color:#888;margin-bottom:5px;">lf_session (cookie)</div>' +
            '<div id="lf_session_field" class="selector" style="padding:10px;background:#222;border:1px solid #444;border-radius:4px;font-size:12px;word-break:break-all;"></div>' +
            '<div style="font-size:11px;color:#666;margin-top:4px;">Нажмите на поле выше — откроется клавиатура. Значение берите из cookie lf_session на lostfilm.tv.</div>' +
            '<div style="display:flex;gap:10px;margin-top:15px;">' +
            '<button id="lf_save" class="selector" style="padding:8px 14px;background:#333;color:#fff;border:1px solid #555;border-radius:4px;">Сохранить</button>' +
            '<button id="lf_clear" class="selector" style="padding:8px 14px;background:#333;color:#fff;border:1px solid #555;border-radius:4px;">Очистить</button>' +
            '</div>' +
            '</div>'
        );

        var pending = current;

        function paintField() {
            html.find('#lf_session_field').text(pending ? pending : '— пусто, нажмите чтобы ввести —');
        }
        paintField();

        Lampa.Modal.open({
            title: 'LostFilm: управление сессией',
            html: html,
            size: 'small',
            onBack: function () { Lampa.Modal.close(); Lampa.Controller.toggle('content'); }
        });

        html.find('#lf_session_field').on('hover:enter', function () {
            Lampa.Input.edit({
                title: 'lf_session',
                value: pending,
                free: true
            }, function (value) {
                pending = (value || '').trim();
                paintField();
            });
        });

        html.find('#lf_save').on('hover:enter', function () {
            Lampa.Storage.set('lf_session', pending);
            Lampa.Noty.show(pending ? 'Сессия сохранена' : 'Сохранено пустое значение');
            Lampa.Modal.close();
            Lampa.Controller.toggle('content');
        });

        html.find('#lf_clear').on('hover:enter', function () {
            pending = '';
            paintField();
        });
    }

    function start() {
        try {
            var item = $(
                '<li class="menu__item selector" data-action="lostfilm_session">' +
                '<div class="menu__ico"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm1-13h-2v6l4.5 2.7.8-1.4-3.3-2z"/></svg></div>' +
                '<div class="menu__text">LostFilm: сессия</div></li>'
            );
            item.on('hover:enter', showSession);
            $('.menu .menu__list').eq(0).append(item);
        } catch (e) {
            if (Lampa.Noty) Lampa.Noty.show('LostFilm session init: ' + e.message);
        }
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
