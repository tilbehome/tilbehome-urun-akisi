# (ad, sayfada basılan eski betik başlangıcı, yeni betik)
YENI={
'izin':("(function(){var d=window.dataLayer=window.dataLayer||[];","""(() => {
      window.dataLayer = window.dataLayer || [];
      /* Google etiketi "arguments" nesnesi bekler; bu yüzden ok işlevi kullanılmaz */
      function g() { window.dataLayer.push(arguments); }
      g('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', functionality_storage: 'granted', security_storage: 'granted', wait_for_update: 2000 });
      g('set', 'ads_data_redaction', true);
    })();"""),
'q':("(function(){try{\n      if(!/[?&]q=/","""(() => {
      const adres = new URL(location.href);
      const q = (adres.searchParams.get('q') || '').trim();
      if (!q || adres.searchParams.get('k') || !['/', '/arama', '/tumu-c-0'].includes(adres.pathname)) { return; }
      adres.searchParams.delete('q');
      adres.searchParams.set('k', q);
      location.replace(`/arama?${adres.searchParams}${adres.hash}`);
    })();"""),
'sayfa':("(function(){try{\n      var m=location.search.match","""(() => {
      const no = Number.parseInt(new URLSearchParams(location.search).get('sayfa'), 10);
      if (!(no > 1) || /^\\/(sepet|odeme|hesabim|admin|hizli-odeme)/.test(location.pathname)) { return; }
      const ek = ` \\u2014 Sayfa ${no}`;
      const uygula = () => {
        const aciklama = document.querySelector('meta[name="description"]');
        if (document.title && !document.title.includes(ek)) { document.title += ek; }
        if (aciklama?.content && !aciklama.content.includes(ek)) { aciklama.content += ek; }
      };
      uygula();
      if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', uygula); }
    })();"""),
'firsat':("(function () {\n  var kutu = document.querySelector('[data-tb-firsat-bitis]');","""(() => {
  const kutu = document.querySelector('[data-tb-firsat-bitis]');
  const bitis = new Date(kutu?.getAttribute('data-tb-firsat-bitis')).getTime();
  if (!kutu || Number.isNaN(bitis)) { return; }
  const hane = {};
  kutu.querySelectorAll('[data-tb-s]').forEach((b) => { hane[b.getAttribute('data-tb-s')] = b; });
  const iki = (n) => String(n).padStart(2, '0');
  const say = () => {
    const kalan = Math.floor((bitis - Date.now()) / 1000);
    if (kalan <= 0) { kutu.hidden = true; durdur(); return; }
    tbHaneYaz(hane.g, iki(Math.floor(kalan / 86400)));
    tbHaneYaz(hane.s, iki(Math.floor(kalan % 86400 / 3600)));
    tbHaneYaz(hane.d, iki(Math.floor(kalan % 3600 / 60)));
    tbHaneYaz(hane.n, iki(kalan % 60));
    kutu.hidden = false;
  };
  const durdur = tbHerSaniye(say);
  say();
})();"""),
'aciklama':("(function () {\n  /* Açıklama 420","""(() => {
  /* Açıklama 420 px'ten uzunsa kısaltılır; düğme tamamını açar / kapatır (metin arama motoruna tam basılır) */
  const ana = document.querySelector('[data-tb-pa-ana]');
  const dugme = document.querySelector('[data-tb-pa-dv]');
  if (!ana || !dugme) { return; }
  const olc = () => {
    if (dugme.getAttribute('aria-expanded') === 'true') { return; }
    const uzun = ana.scrollHeight > 480;
    ana.classList.toggle('is-kisa', uzun);
    dugme.hidden = !uzun;
  };
  dugme.addEventListener('click', () => {
    const acik = dugme.getAttribute('aria-expanded') === 'true';
    dugme.setAttribute('aria-expanded', acik ? 'false' : 'true');
    ana.classList.toggle('is-kisa', acik);
    dugme.textContent = acik ? 'Tüm Açıklamayı Gör' : 'Daha Az Göster';
    if (acik) { ana.scrollIntoView({ block: 'start' }); }
  });
  olc();
  window.addEventListener('load', olc);
  window.jQuery?.(document).on('shown.bs.tab', olc);
})();"""),
}
def degistir(h):
    n=[]
    h=h.replace('\r\n','\n')
    for ad,(bas,yeni) in YENI.items():
        i=h.find(bas)
        if i<0: continue
        assert h.count(bas)==1,ad
        j=h.index('</script>',i); h=h[:i]+yeni+h[j:]; n.append(ad)
    return h,n
