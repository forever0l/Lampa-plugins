(function () {
    'use strict';

    function showSession() {
        var current = Lampa.Storage.get('lf_session', '');

        var html = \$('<div style="padding:15px;color:#fff;">' +
            '<div style="margin-bottom:15px;">' +
            '<div style="font-size:13px;color:#888;margin-bottom:5px;">lf_session (cookie)</div>' +
            '<input type="text" id="lf_session_input" value="' + current + '" style="width:100%;padding:8px;background:#222;border:1px solid #444;color:#fff;border-radius:4px;font-size:12px;">' +
            '<div style="font-size:11px;color:#666;margin-top:4px;">Значение cookie с lostfilm.tv (поле lf_session)</div>' +
            '</div>' +
            '<div style="display:flex;gap:10px;">' +
            '<button id="lf_save" class="popup-button" style="padding:8px 12px;background:#333;color:#fff;border:none;border-radius:4px;cursor:pointer;">Сохранить</button>' +
            '<button id="lf_clear" class="popup-button" style="padding:8px 12px;background:#333;color:#fff;border:none;border-radius:4px;cursor:pointer;">Очистить</button>' +
            '</div>' +
            '</div>');

        Lampa.Modal.open({
            title: 'LostFilm: управление сессией',
            html: html,
            size: 'small',
            onBack: function () { Lampa.Modal.close(); Lampa.Controller.toggle('content'); }
        });

        \$('#lf_save').on('click', function () {
            var val = \$('#lf_session_input').val().trim();
            Lampa.Storage.set('lf_session', val);
            Lampa.Noty.show('Сессия сохранена');
            Lampa.Modal.close();
        });

        \$('#lf_clear').on('click', function () {
            Lampa.Storage.set('lf_session', '');
            Lampa.Noty.show('Сессия очищена');
            Lampa.Modal.close();
        });
    }

    function start() {
        try {
            var item = \$(
                '<li class="menu__item selector" data-action="lostfilm_session">' +
                '<div class="menu__ico"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 17c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm0-18C5.38 2 2 5.38 2 10s3.38 8 8 8 8-3.38 8-8-3.38-8-8-8z"/></svg></div>' +
                '<div class="menu__text">LostFilm: сессия</div></li>'
            );
            item.on('hover:enter', showSession);
            \$('.menu .menu__list').eq(0).append(item);
        } catch (e) {
            Lampa.Noty.show('LostFilm session init: ' + e.message);
        }
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
})();
