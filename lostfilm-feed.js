(function() {
  const baseUrl = 'https://lostfilm.tv';
  const rssUrl = baseUrl + '/rss/new.xml';
  const proxies = [
    'https://allorigins.win/raw?url=',
    'https://api.allorigins.win/raw?url=',
    'https://cors-proxy.tech/proxy?url='
  ];

  function fetchWithProxy(url) {
    for (let i = 0; i < proxies.length; i++) {
      const proxyUrl = proxies[i] + encodeURIComponent(url);
      try {
        return fetch(proxyUrl, { method: 'GET', mode: 'cors' })
          .then(res => {
            if (res.ok) return res.text();
            throw new Error('Proxy failed');
          });
      } catch (e) {
        continue;
      }
    }
    return Promise.reject('All proxies failed');
  }

  function parseRss(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
    const items = xmlDoc.getElementsByTagName('item');
    const result = ;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const title = item.getElementsByTagName('title').textContent;
      const link = item.getElementsByTagName('link').textContent;
      const pubDate = item.getElementsByTagName('pubDate').textContent;
      const description = item.getElementsByTagName('description').textContent;

      // Парсим описание, чтобы вытащить картинку и год (если есть)
      const imgMatch = description.match(/src="([^"]+)"/);
      const img = imgMatch ? imgMatch : ''; [1](https://lampa.help/posts/lampa-troubleshooting-guide/)

      result.push({
        title: title,
        link: link,
        pubDate: pubDate,
        img: img,
        description: description
      });
    }
    return result;
  }

  function init() {
    // Создаём пункты меню
    if (typeof Lampa !== 'undefined') {
      Lampa.Menu.add({
        id: 'lostfilm_feed_new',
        title: 'LostFilm: новинки',
        icon: '',
        onclick: () => {
          Lampa.Popup.show({
            title: 'LostFilm — новые серии',
            html: '<div style="padding:20px;text-align:center;">Загружаю ленту…</div>',
            buttons: 
          });

          fetchWithProxy(rssUrl)
            .then(text => {
              const items = parseRss(text);
              if (!items || items.length === 0) throw new Error('Empty feed');

              const grid = Lampa.Template.get('grid');
              const html = items.map(item => `
                <div class="lostfilm-item" style="padding:10px;cursor:pointer;">
                  <div style="width:100%;height:140px;background:#111;margin-bottom:8px;overflow:hidden;border-radius:4px;">
                    <img src="\${item.img}" style="width:100%;height:100%;object-fit:cover;" onerror="this.src=\'https://via.placeholder.com/300x169\'">
                  </div>
                  <div style="font-size:14px;color:#fff;line-height:1.3;">\${item.title}</div>
