/* Yalnız kendi sayfasında yüklenir (sablon.twig ▸ tbBetikler · 24 Ara 2026); ortak işlevler assets/scripts.js içindedir ve önce gelir. */
/* ==========================================================================
   KATEGORİ — hızlı filtreler, görünüm, seçili filtre çipleri, filtre içinde arama, açıklama (20 Ara 2026)
   İşaretleme moduller/kategoriler/sayfalama.twig ve filtreleme/*_icerik.twig'de sunucuda basılır; burada yalnız
   tıklama / yazma davranışı var. Platform girdileri çalıştırılır, yeniden tanımlanmaz:
   cat-filter-order-* (sıralama), cat-filter-list-* (listeleme), smart-cat-* (filtre seçimleri).
   Görünüm tercihi tilbev20 ile aynı tarayıcı anahtarında (tbcKol4).
   ========================================================================== */
(() => {
    'use strict';

    function hepsi(secici, kok) {
        return [...(kok || document).querySelectorAll(secici)];
    }

    function sade(metin) {
        return String(metin || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    }

    function kacis(metin) {
        return String(metin || '').replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
    }

    /* Adres çubuğundaki tek değeri değiştirir; fiyat aralığı, arama, nitelik ve listeleme seçimleri korunur, sayfa başa döner */
    function adresGit(ad, deger) {
        const adres = new URL(location.href);
        if (deger) {
            adres.searchParams.set(ad, deger);
        } else {
            adres.searchParams.delete(ad);
        }
        adres.searchParams.delete('sayfa');
        adres.searchParams.delete('page');
        location.assign(adres.toString());
    }

    /* Hızlı filtreler: sıralama (data-hz-s) ve listeleme (data-hz-l) düğmeleri; seçili düğme kendini kaldırır */
    function hizliFiltre(dugme) {
        if (dugme.classList.contains('is-yuk')) {
            return;
        }
        const sira = dugme.getAttribute('data-hz-s');
        dugme.classList.add('is-yuk');
        adresGit(sira ? 'siralama' : 'list', dugme.classList.contains('is-on') ? '' : sira || dugme.getAttribute('data-hz-l'));
    }

    /* Elle yazılan fiyat aralığı (?fiyat=0-250): platform yeni adresi yalnız işaretli kutulardan kurar, aralığı ancak fiyat düğmesinde okur.
       Bu yüzden sıralama adresten yapılır, öteki seçimlerde platforma aralığı da okuması söylenir (28 Ara 2026) */
    function aralikVar() {
        return new URLSearchParams(location.search).has('fiyat') && !document.querySelector('input[name="smart-cat-fiyatlar"]:checked') &&
            hepsi('input[name="smart-cat-min-price"], input[name="smart-cat-max-price"]').some((g) => Number.parseInt(g.value, 10) > 0);
    }

    function secimKur() {
        document.addEventListener('click', (olay) => {
            const g = olay.target;
            if (!g.matches || !g.matches('input[data-smart-cat-search="1"][type="radio"], input[data-smart-cat-search="1"][type="checkbox"]')) {
                return;
            }
            if (g.name === 'smart-cat-siralama') {
                olay.stopPropagation();
                adresGit('siralama', g.value);
            } else if (g.name !== 'smart-cat-fiyatlar' && aralikVar()) {
                olay.stopPropagation();
                if (g.type === 'radio' && g.hasAttribute('data-checked')) {
                    g.checked = false;
                }
                window.smartCategorySearch({ priceRangeBtn: true });
            }
        }, true);
    }

    /* Telefonda filtre ve sıralama penceresi (responsive_butonlar.twig): platform kutuları kopyalayıp açar. Kopyalar taslaktır; seçimler
       "Ürünleri Listele" ile asıl kutulara işlenir ve arama platformun işleviyle yapılır. ×, Esc ve geri tuşu seçimi değiştirmeden kapatır */
    function pencereKur() {
        const pen = document.querySelector('.cat-responsive-popup');
        const bas = pen && pen.querySelector('[data-tb-kat-pn]');
        if (!bas) {
            return;
        }
        const icerik = pen.querySelector('.c-r-p-content');
        const cubuk = pen.querySelector('.c-r-p-bar');
        let acan = null;
        let sirala = false;
        let sonra = null;

        function acikMi() {
            return !pen.classList.contains('d-none');
        }
        function gizle() {
            const is = sonra;
            window.hideSmartCategoryPopup();
            icerik.textContent = '';
            if (acan) {
                acan.focus();
            }
            sonra = null;
            if (is) {
                is();
            }
        }
        function kapat(is) {
            sonra = is || null;
            if (window.history.state?.tbPencere) {
                window.history.back();
            } else {
                gizle();
            }
        }
        function asil(k) {
            const no = k.getAttribute('data-asil');
            return no ? document.getElementById(no) : hepsi(`input[name="${k.getAttribute('data-ad')}"]`)[0];
        }
        function ac(dugme) {
            acan = dugme;
            sirala = dugme.getAttribute('data-tb-kat-ac') === 'order';
            bas.querySelector('b').textContent = dugme.textContent.trim();
            pen.setAttribute('aria-label', dugme.textContent.trim());
            hepsi('input[data-smart-cat-search]', icerik).forEach((k) => {
                const etiket = k.id ? icerik.querySelector(`label[for="${k.id}"]`) : null;
                k.removeAttribute('data-smart-cat-search');
                k.setAttribute('data-ad', k.name);
                k.name += '-pn';
                if (k.id) {
                    k.setAttribute('data-asil', k.id);
                    k.id += '-pn';
                }
                if (etiket) {
                    etiket.htmlFor = k.id;
                }
                k.checked = k.defaultChecked;
            });
            /* Aynı adlı kopya eklenince tarayıcı asıl radyonun işaretini düşürür; geri konur */
            hepsi('input[data-smart-cat-search][type="radio"]').forEach((k) => { k.checked = k.defaultChecked; });
            hepsi('[data-smart-cat-price-button]', icerik).forEach((b) => {
                b.removeAttribute('data-smart-cat-price-button');
                b.setAttribute('data-tb-kat-uygula', '');
            });
            hepsi('.btn-success', cubuk).forEach((b) => {
                b.removeAttribute('onclick');
                b.setAttribute('data-tb-kat-uygula', '');
            });
            cubuk.classList.toggle('d-none', sirala);
            sayimNo++;
            dugmeYaz('Ürünleri Listele');
            pen.scrollTop = 0;
            window.history.pushState({ tbPencere: 1 }, '');
            bas.querySelector('button').focus();
        }
        /* Taslak seçimin ürün sayısı: platformun (smartCategorySearch) kuracağı adresin aynısı okunur, sayı o sayfanın kendi sayısıdır. Okunamazsa düğme genel yazısında kalır */
        function taslakAdres() {
            const taslak = new Map(hepsi('input[data-ad]', icerik).map((k) => [asil(k), k]));
            const hal = (ad) => hepsi('input[data-smart-cat-search="1"]').filter((g) => (ad ? g.name === ad : g.hasAttribute('data-smart-cat-attribute'))).map((g) => ({ g, k: taslak.get(g) || g }));
            const secili = (ad) => hal(ad).filter((x) => x.k.checked).map((x) => x.g);
            const uc = (ad) => hal(ad)[0];
            const enAz = uc('smart-cat-min-price');
            const enCok = uc('smart-cat-max-price');
            const sayi = (x) => Number.parseInt(x?.k.value, 10) || 0;
            const elle = [enAz, enCok].some((x) => x && x.k.value !== x.g.value) || aralikVar();
            const fiyat = elle ? (sayi(enAz) || sayi(enCok) ? `${sayi(enAz)}-${sayi(enCok) || 'uzeri'}` : '') : secili('smart-cat-fiyatlar')[0]?.value;
            const adres = new URL(CATEGORY_PAGE_DATA.url, location.origin);
            Object.entries({
                siralama: secili('smart-cat-siralama')[0]?.value,
                kategoriler: secili('smart-cat-kategoriler[]').map((g) => g.value).join(','),
                markalar: secili('smart-cat-markalar[]').map((g) => g.value).join(','),
                filtreler: secili('').map((g) => `${g.getAttribute('data-smart-cat-attribute-id')}:${g.value}`).join(','),
                fiyat,
                list: secili('smart-cat-list')[0]?.value,
                k: uc('smart-cat-text')?.k.value.trim()
            }).forEach(([ad, deger]) => {
                if (deger) {
                    adres.searchParams.set(ad, deger);
                }
            });
            return adres.href.replace(/%2C/g, ',').replace(/%3A/g, ':');
        }
        let sayimZaman;
        let sayimNo = 0;
        function dugmeYaz(metin) {
            hepsi('.btn-success', cubuk).forEach((b) => { b.textContent = metin; });
        }
        function say() {
            const no = ++sayimNo;
            clearTimeout(sayimZaman);
            dugmeYaz('Ürünleri Listele');
            sayimZaman = setTimeout(async () => {
                try {
                    const yanit = await tbGetir(taslakAdres(), { credentials: 'same-origin' }, 8000);
                    const sonuc = yanit.ok && (await yanit.text()).match(/data-toplam="(\d+)"/);
                    if (sonuc && no === sayimNo && acikMi()) {
                        dugmeYaz(Number(sonuc[1]) ? `${Number(sonuc[1]).toLocaleString('tr-TR')} ürünü göster` : 'Bu seçimde ürün yok');
                    }
                } catch { /* bağlantı yok ya da yavaş: genel yazı kalır */ }
            }, 400);
        }
        function uygula() {
            let degisti = false;
            let aralik = false;
            hepsi('input[data-ad]', icerik).forEach((k) => {
                const a = asil(k);
                if (!a) {
                    return;
                }
                if (k.type === 'checkbox' || k.type === 'radio') {
                    degisti = degisti || a.checked !== k.checked;
                    a.checked = k.checked;
                } else if (a.value !== k.value) {
                    a.value = k.value;
                    degisti = aralik = true;
                }
            });
            if (aralik) {
                hepsi('input[name="smart-cat-fiyatlar"]').forEach((a) => { a.checked = false; });
            }
            kapat(degisti ? () => { window.smartCategorySearch(aralik || aralikVar() ? { priceRangeBtn: true } : {}); } : null);
        }

        hepsi('[data-tb-kat-ac]').forEach((d) => {
            d.addEventListener('click', () => { ac(d); });
        });
        bas.querySelector('button').addEventListener('click', () => { kapat(); });
        pen.addEventListener('click', (olay) => {
            if (olay.target.closest('[data-tb-kat-uygula]')) {
                olay.preventDefault();
                uygula();
            }
        });
        /* Etiket: platformun işaret kaldıran dinleyicisi taslağa karışmaz; seçili radyoya yeniden dokununca seçim kalkar (sıralamada pencere kapanır) */
        document.addEventListener('click', (olay) => {
            const etiket = olay.target.closest && olay.target.closest('.cat-responsive-popup label');
            const k = etiket && etiket.control;
            if (!k || !k.hasAttribute('data-ad')) {
                return;
            }
            olay.stopPropagation();
            if (k.type === 'radio' && k.checked) {
                olay.preventDefault();
                if (sirala) {
                    kapat();
                } else {
                    k.checked = false;
                    say();
                }
            }
        }, true);
        icerik.addEventListener('change', (olay) => {
            const deger = olay.target.value;
            if (sirala && olay.target.getAttribute('data-ad') === 'smart-cat-siralama') {
                kapat(() => { adresGit('siralama', deger); });
            } else if (!sirala) {
                say();
            }
        });
        window.addEventListener('popstate', () => {
            if (acikMi()) {
                gizle();
            }
        });
        document.addEventListener('keydown', (olay) => {
            if (!acikMi()) {
                return;
            }
            if (olay.key === 'Escape') {
                kapat();
            } else if (olay.key === 'Tab') {
                const odak = hepsi('a[href], button, input', pen).filter((o) => o.offsetParent && !o.disabled);
                const uc = olay.shiftKey ? odak[0] : odak[odak.length - 1];
                if (document.activeElement === uc || !pen.contains(document.activeElement)) {
                    olay.preventDefault();
                    (olay.shiftKey ? odak[odak.length - 1] : odak[0]).focus();
                }
            }
        });
    }

    /* Sonuçsuz arama (sayfalama.twig [data-tb-kat-onr], [data-tb-kat-duz]): doğru yazım ya da en yakın arama bulunur (scripts.js ▸ tbYazim),
       ürünleri aynı sayfada gösterilir. Kartlar o aramanın kendi sayfasından, platformun bastığı hâliyle alınır; tükenen ürün alınmaz. */
    async function bosAramaYardimi() {
        const kutu = document.querySelector('[data-tb-kat-onr]');
        const alan = document.querySelector('[data-tb-kat-duz]');
        if (!kutu || !alan) {
            return;
        }
        const baslik = alan.querySelector('h3');
        const izgara = alan.querySelector('.tb-kat-g');
        const hepsiBag = alan.querySelector('[data-tb-kat-duz-h]');
        const aranan = kutu.getAttribute('data-aranan').trim();
        const adresYap = (terim) => {
            const adres = new URL(location.pathname, location.origin);
            adres.searchParams.set('k', terim);
            return adres.href;
        };
        alan.hidden = false;
        const bulunan = await tbYazim.duzelt(aranan, kutu.getAttribute('data-soz'));
        let kartlar = [];
        let sayi = 0;
        if (bulunan) {
            try {
                const html = await (await tbGetir(adresYap(bulunan.terim), { credentials: 'same-origin' })).text();
                const liste = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-tb-kat]');
                sayi = Number.parseInt(liste?.getAttribute('data-toplam'), 10) || 0;
                kartlar = liste ? hepsi('.tb-kat-c', liste).filter((k) => k.querySelector('.card-product') && !k.querySelector('.it-over')).slice(0, 8) : [];
            } catch { /* sayfa okunamadı: öneri bağlantı olarak kalır */ }
        }
        alan.classList.remove('is-bekle');
        if (!bulunan) {
            alan.hidden = true;
            return;
        }
        const bag = (t) => `<a href="${kacis(adresYap(t))}">${kacis(t)}</a>`;
        if (bulunan.tur === 'yazim') {
            kutu.innerHTML = `Bunu mu aramak istedin? ${[bulunan.terim, ...bulunan.oteki].map(bag).join(' ')}`;
            kutu.hidden = false;
        }
        if (!kartlar.length) {
            alan.hidden = true;
            if (bulunan.tur !== 'yazim') {
                kutu.innerHTML = `En yakın arama: ${bag(bulunan.terim)}`;
                kutu.hidden = false;
            }
            return;
        }
        baslik.innerHTML = bulunan.tur === 'filtre' ? `Filtreleri kaldırınca “${kacis(bulunan.terim)}” için ${sayi} ürün var`
            : bulunan.tur === 'yazim' ? `“${kacis(bulunan.terim)}” için ${sayi} ürün bulduk`
                : `Tam karşılığı yok, “${kacis(bulunan.terim)}” geçen ${sayi} ürün var`;
        izgara.replaceChildren(...kartlar.map((k) => document.importNode(k, true)));
        hepsiBag.href = adresYap(bulunan.terim);
        hepsiBag.textContent = sayi > kartlar.length ? `${sayi} ürünün hepsini gör` : 'Sonuç sayfasını aç';
        hepsiBag.hidden = false;
        /* Ürün bulundu: büyüteç simgesi ve "yazımı kontrol et" satırı kalkar, ürünler ilk ekrana gelir */
        kutu.closest('.tb-kat-bos').classList.add('is-bulundu');
        document.querySelector('.tb-kat-bas .tb-kat-say')?.remove();
        tbOzellik('arama_duzeltme', { yer: 'sayfa', tur: bulunan.tur, sonuc: sayi });
    }

    /* Kaydırdıkça yükleme platformun işidir (Modül Ayarları > Sayfalama Tipi). Burada yalnız ilerleme satırı yenilenir ve
       platformun her yüklemede geçmişe eklediği kayıt tekine indirilir: geri tuşu tek basışta önceki sayfaya döner. */
    function kaydirmaKur() {
        const ilerle = document.querySelector('[data-tb-kat-ilerle]');
        if (!ilerle || !window.jQuery || typeof window.categoryLoadItems !== 'function') {
            return;
        }
        const ilkKart = document.querySelector('[data-tb-kat-g] .card-product');
        const ilkSira = Number.parseInt(ilerle.getAttribute('data-bas'), 10) || 1;
        const ekle = window.history.pushState;
        window.history.pushState = (...kayit) => {
            const [durum, baslik, adres] = kayit;
            if (durum === '' && window.CATEGORY_LOAD_MORE) {
                return window.history.replaceState(durum, baslik, adres);
            }
            return ekle.call(window.history, ...kayit);
        };
        jQuery(document).ajaxComplete((olay, istek, secenek) => {
            if (!String(secenek && secenek.url).includes('loadMore')) {
                return;
            }
            setTimeout(() => {
                const top = Number.parseInt(ilerle.getAttribute('data-top'), 10) || 0;
                const kartlar = hepsi('[data-tb-kat-g] .card-product');
                const bas = Math.max(1, ilkSira - Math.max(0, kartlar.indexOf(ilkKart)));
                const son = Math.min(top, bas + kartlar.length - 1);
                ilerle.querySelector('span').textContent = son >= top && bas === 1
                    ? `${top} ürünün hepsini gördün`
                    : `${bas}–${son} / ${top} ürün gösteriliyor`;
                ilerle.querySelector('b').style.width = `${top ? Math.round(son * 100 / top) : 100}%`;
            }, 60);
        });

        /* Ürüne gidip geri dönen müşteri aynı ürünün önüne gelir: çıkarken adres o ürünün bulunduğu sayfaya
           (?sayfa=N) çevrilir, geri gelince kart bulunup ekrandaki eski yerine kaydırılır. */
        const ANAHTAR = 'tbListeYeri';
        const ilkSayfa = Number.parseInt(new URLSearchParams(location.search).get('sayfa'), 10) || 1;
        const adim = ilkSayfa > 1 ? (ilkSira - 1) / (ilkSayfa - 1) : hepsi('[data-tb-kat-g] .card-product').length;
        document.addEventListener('click', (olay) => {
            const bag = olay.target.closest('[data-tb-kat-g] .card-product a[href^="http"]');
            if (!bag || olay.ctrlKey || olay.metaKey || olay.shiftKey || !(adim > 0)) {
                return;
            }
            const kartlar = hepsi('[data-tb-kat-g] .card-product');
            const kart = bag.closest('.card-product');
            const sira = ilkSira - Math.max(0, kartlar.indexOf(ilkKart)) + kartlar.indexOf(kart);
            const sayfa = Math.max(1, Math.ceil(sira / adim));
            const adres = new URL(location.href);
            if (sayfa > 1) {
                adres.searchParams.set('sayfa', sayfa);
            } else {
                adres.searchParams.delete('sayfa');
            }
            window.history.replaceState(window.history.state, '', adres.href);
            try {
                sessionStorage.setItem(ANAHTAR, JSON.stringify({ a: adres.pathname + adres.search, u: bag.href.split('#')[0], y: Math.round(kart.getBoundingClientRect().top) }));
            } catch { /* gizli pencere: konum tutulmaz */ }
        }, true);

        const gecis = window.performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
        if (gecis && gecis.type === 'back_forward') {
            let kayit = null;
            try {
                kayit = JSON.parse(sessionStorage.getItem(ANAHTAR) || 'null');
            } catch { /* bozuk kayıt yok sayılır */ }
            if (kayit && kayit.a === location.pathname + location.search) {
                const hedef = hepsi('[data-tb-kat-g] .card-product a[href^="http"]').find((b) => b.href.split('#')[0] === kayit.u);
                if (hedef) {
                    window.history.scrollRestoration = 'manual';
                    const yerles = () => {
                        window.scrollBy(0, hedef.closest('.card-product').getBoundingClientRect().top - kayit.y);
                    };
                    yerles();
                    window.addEventListener('load', () => { setTimeout(yerles, 60); });
                }
            }
        }
    }
    /* "siyah matara" aramasında siyahlar önce gelir (platform sırası renge bakmaz); yalnız ilk sayfada, müşteri başka sıralama seçmediyse */
    function rengiOneAl() {
        const adres = new URLSearchParams(location.search);
        const renk = adres.get('k') && !adres.has('siralama') && !adres.has('sayfa') && tbYazim.renkOlcutu(adres.get('k'));
        const izgara = document.querySelector('[data-tb-kat-g]');
        if (!renk || !izgara) {
            return;
        }
        const kartlar = hepsi('.tb-kat-c', izgara);
        const olan = kartlar.filter((k) => !renk(k.querySelector('.title')?.textContent || ''));
        if (olan.length && olan.length < kartlar.length) {
            kartlar[0].before(...olan.filter((k) => k !== kartlar[0]));
            if (olan.includes(kartlar[0])) {
                izgara.prepend(kartlar[0]);
            }
        }
    }
    rengiOneAl();
    kaydirmaKur();

    /* Görünüm: 3 / 4 / 5 sütun (masaüstü) */
    function gorunumUygula(kol) {
        const izgara = document.querySelector('[data-tb-kat-g]');
        const grup = document.querySelector('[data-tb-kat-gor]');
        if (!izgara || !grup || !/^[345]$/.test(kol)) {
            return;
        }
        izgara.setAttribute('data-kol', kol);
        hepsi('button', grup).forEach((b) => {
            const acik = b.getAttribute('data-kol') === kol;
            b.classList.toggle('is-on', acik);
            b.setAttribute('aria-pressed', acik ? 'true' : 'false');
        });
    }

    /* Seçili filtreler: kenar çubuğundaki işaretli girdilerden çip; çipe tıklamak o girdiyi kaldırır */
    function aktifleriCiz() {
        const kutu = document.querySelector('[data-tb-kat-aktif]');
        if (!kutu) {
            return;
        }
        const secimler = [];
        hepsi('.p-g-mod-t-cat-filter input[data-smart-cat-search]:checked').forEach((g) => {
            if (g.name === 'smart-cat-siralama' || g.name === 'smart-cat-list' || g.closest('[data-tb-robot-k]')) {
                return;
            }
            const modul = g.closest('.p-g-mod-t-cat-filter');
            const baslik = modul ? modul.querySelector('.p-g-m-h-i-title') : null;
            const etiket = g.id ? document.querySelector(`label[for="${g.id}"]`) : null;
            secimler.push({ grup: baslik ? baslik.textContent.trim() : '', ad: etiket ? etiket.textContent.trim() : g.value, girdi: g });
        });
        const aralik = new URLSearchParams(location.search).get('fiyat');
        if (aralik && !document.querySelector('input[name="smart-cat-fiyatlar"]:checked')) {
            const uc = aralik.split('-');
            secimler.push({ grup: 'Fiyat', ad: !(Number.parseInt(uc[1], 10) > 0) ? `${uc[0]} TL ve üzeri` : (Number.parseInt(uc[0], 10) > 0 ? `${uc[0]}–${uc[1]} TL` : `${uc[1]} TL ve altı`) });
        }
        hepsi('[data-tb-kat-ac]:not([data-tb-kat-ac="order"])').forEach((d) => {
            if (secimler.length) {
                d.setAttribute('data-say', secimler.length);
                d.setAttribute('aria-label', `Filtreleme, ${secimler.length} seçim açık`);
            } else {
                d.removeAttribute('data-say');
                d.removeAttribute('aria-label');
            }
        });
        if (!secimler.length) {
            kutu.hidden = true;
            kutu.innerHTML = '';
            return;
        }
        const kat = document.querySelector('[data-tb-kat]');
        if (kat && !aktifleriCiz.olculdu) {
            aktifleriCiz.olculdu = true;
            tbOzellik('filtre', { secim: secimler.length, gruplar: [...new Set(secimler.map((s) => s.grup))].join(','), sonuc: Number(kat.getAttribute('data-toplam')) || 0 });
        }
        const temizle = kat ? kat.getAttribute('data-temizle') : '';
        kutu.innerHTML = secimler.map((s, i) => `<button type="button" class="tb-kat-cip" data-tb-kat-cip="${i}" aria-label="${kacis(`${s.grup}: ${s.ad}`)} filtresini kaldır">${ 
                s.grup ? `<small>${kacis(s.grup)}</small>` : ''}${kacis(s.ad)}<i class="fas fa-times" aria-hidden="true"></i></button>`).join('') + (temizle ? `<a class="tb-kat-temizle" href="${kacis(temizle)}">Tümünü temizle</a>` : '');
        kutu.hidden = false;
        hepsi('[data-tb-kat-cip]', kutu).forEach((cip) => {
            cip.addEventListener('click', () => {
                const s = secimler[+cip.getAttribute('data-tb-kat-cip')];
                cip.disabled = true;
                if (s.girdi) {
                    s.girdi.click();
                } else {
                    adresGit('fiyat', '');
                }
            });
        });
    }

    /* Nitelik filtreleri: her seçeneğin yanında ürün sayısı, renklerde renk noktası. Sayılar kartların kendi niteliklerinden gelir (sayfalama.twig ▸ data-nit) ve yalnız
       sonucun tamamı ilk sayfadayken basılır; işaretli grupta "ya da" seçimi listeyi büyüteceği için sayı yazılmaz. Sonucu hiç daraltmayan grup
       (bütün ürünlerde aynı değer) ile Hacim az seçenekliyken onu yineleyen Hacim Aralığı kapanır; işaretli grup her zaman açık kalır. */
    const RENK = { 'Siyah': '#1b1b1b', 'Beyaz': '#fff', 'Gri': '#9aa0a6', 'Füme': '#6b6660', 'Metalik': '#c3c7cb', 'Gümüş': '#cfd3d6', 'Gold': '#d4af37', 'Rose Gold': '#d9a08b', 'Pirinç': '#b5913c',
        'Krem': '#f3e7cf', 'Naturel': '#d9b98a', 'Kahverengi': '#7a4b2a', 'Kırmızı': '#d32f2f', 'Bordo': '#7b1f2b', 'Turuncu': '#f57c00', 'Sarı': '#fbc02d', 'Yeşil': '#8bb85c', 'Açık Yeşil': '#b9dd94', 'Soft Yeşil': '#a9cba4',
        'Turkuaz': '#2bb8b3', 'Mavi': '#3f8fdc', 'Açık Mavi': '#a5d3f2', 'Lacivert': '#1f2f5c', 'Mor': '#8558b8', 'Lila': '#c9aee5', 'Pembe': '#f2a0bd', 'Şeffaf': 'linear-gradient(135deg, #fff 45%, #d0d5dd 45% 55%, #fff 55%)',
        'Çok Renkli': 'conic-gradient(#f2a0bd, #fbc02d, #8bb85c, #3f8fdc, #8558b8, #f2a0bd)', 'Karışık': 'conic-gradient(#f2a0bd, #fbc02d, #8bb85c, #3f8fdc, #8558b8, #f2a0bd)' };

    function nitelikleriIsle() {
        const gruplar = hepsi('.categories-body .p-g-mod-t-23').filter((m) => m.querySelector('input[data-smart-cat-attribute]')).map((modul) => ({
            modul,
            ad: modul.querySelector('.p-g-m-h-i-title')?.textContent.trim() || '',
            acik: !!modul.querySelector('input:checked'),
            satir: hepsi('.list > li', modul).map((li) => ({ li, ad: li.querySelector('label')?.textContent.trim() || '' }))
        }));
        const kartlar = hepsi('[data-tb-kat-g] > [data-nit]').map((k) => k.getAttribute('data-nit').split('|'));
        const say = (grup, deger) => kartlar.filter((n) => n.includes(`${grup}:${deger}`)).length;
        gruplar.forEach((g) => {
            g.satir.forEach(({ li, ad }) => {
                const etiket = li.querySelector('label');
                const adet = kartlar.length && !g.acik ? say(g.ad, ad) : 0;
                if (g.ad === 'Renk' && RENK[ad] && !etiket.querySelector('i')) {
                    etiket.insertAdjacentHTML('afterbegin', `<i class="tb-filtre-renk" style="background: ${RENK[ad]}"></i>`);
                }
                if (adet) {
                    etiket.setAttribute('data-say', adet);
                } else {
                    etiket.removeAttribute('data-say');
                }
            });
        });
        const hacim = gruplar.find((g) => g.ad === 'Hacim');
        gruplar.forEach((g) => {
            const bosa = kartlar.length > 0 && g.satir.length > 0 && g.satir.every(({ ad }) => say(g.ad, ad) === kartlar.length);
            const yinele = g.ad === 'Hacim Aralığı' && hacim && hacim.satir.length <= 6;
            g.modul.style.display = !g.acik && (bosa || yinele) ? 'none' : 'block';
        });
    }

    /* ROBOTLA ÜRÜN BUL'un sonucu (/urun-bul · scripts.js ▸ tbRobot): liste platformundur, burada yalnız başlık robotun başlığına, "Alt Kategoriler"
       kutusu robotun baktığı kategorilere döner. Kutular platformun kendi kategori girdisidir (smart-cat-kategoriler[]): başka bir filtre
       seçilince platform adresi bunlardan kurar, robotun seçimi kaybolmaz. */
    let robotKutusu = () => {};

    async function robotKur(kat) {
        const adres = new URLSearchParams(location.search);
        const secili = [...adres].filter(([ad]) => ad.startsWith('kategoriler')).flatMap(([, d]) => d.split(',')).map(Number).filter(Boolean);
        const kayit = tbRobot.oku();
        const yol = adres.get('robot') || kayit.yol;
        const bas = kat.querySelector('.tb-kat-bas');
        if (!secili.length || !yol) {
            bas.classList.remove('is-robot');
            return;
        }
        const veri = kayit.veri || await tbRobot.getir();
        const { kim, ne, butce } = veri ? tbRobot.coz(veri, yol) : {};
        if (!ne || !secili.every((k) => ne.c.includes(k))) {
            bas.classList.remove('is-robot');
            return;
        }
        tbRobot.yaz({ veri, yol });
        if (kayit.yeni) {
            tbOzellik('urun_bul', { adim: 'sonuc', kim: kim.k, ne: ne.k, ...(butce && { butce: butce.k }) });
        }

        const temiz = tbRobot.liste(veri, { kim, ne });
        kat.setAttribute('data-temizle', temiz);
        hepsi('.p-g-mod-t-26 .btn-secondary').forEach((b) => { b.href = temiz; });

        const cip = (hash, ad) => `<a href="/urun-bul#${kacis(hash)}" aria-label="${kacis(ad)} cevabını değiştir">${kacis(ad)}<svg aria-hidden="true"><use href="#i-pen"/></svg></a>`;
        bas.classList.add('is-robot');
        bas.querySelector('h1').textContent = 'Senin için seçtiklerim';
        bas.insertAdjacentHTML('afterbegin', `<img class="tb-kat-rb-g" src="${kacis(veri.r)}" alt="" width="72" height="72">`);
        bas.insertAdjacentHTML('beforeend', `<nav class="tb-kat-rb" aria-label="Robotla ürün bul">${cip('', kim.a)}${cip(kim.k, ne.a)}<a class="is-dis" href="/urun-bul">Baştan başla</a><a class="is-dis is-wa" href="${kacis(veri.w)}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-whatsapp"/></svg>WhatsApp’tan sor</a></nav>`);

        const adlar = ne.c.filter((k) => veri.k[`k${k}`]).map((k) => [k, veri.k[`k${k}`]]);
        const adsiz = secili.filter((k) => !veri.k[`k${k}`]);
        robotKutusu = () => {
            const kutu = document.querySelector('.p-g-mod-t-21 [data-smart-cat-filter="sub-categories"]');
            if (!kutu || kutu.querySelector('[data-tb-robot-k]')) {
                return;
            }
            const fazla = adlar.length > 7;
            const girdi = (k, ek) => `<input id="tb-robot-k-${k}" name="smart-cat-kategoriler[]" value="${k}" data-smart-cat-search="1" type="checkbox"${secili.includes(k) ? ' checked' : ''}${ek}>`;
            kutu.innerHTML = `<div class="list-wrap" data-tb-robot-k><ul class="list">${adlar.map(([k, ad], i) => `<li${fazla && i > 5 ? ' class="tb-filtre-fazla"' : ''}><div class="lag-checkbox">${girdi(k, '')}<label for="tb-robot-k-${k}">${kacis(ad)}</label><span></span></div></li>`).join('')}</ul>${adsiz.map((k) => girdi(k, ' hidden')).join('')}</div>${fazla ? `<button type="button" class="tb-filtre-daha" data-tb-filtre-daha data-fazla="${adlar.length - 6}">+${adlar.length - 6} seçenek daha</button>` : ''}`;
            const modul = kutu.closest('.p-g-mod-t-21');
            modul.querySelector('.p-g-m-h-i-title').textContent = 'Kategoriler';
            modul.style.display = adlar.length > 1 ? 'block' : 'none';
        };
        robotKutusu();
        /* Son işaret de kaldırılırsa liste bütün mağazaya dönmesin: robotun bütün kategorileri yeniden seçilir (pencere önce dinler) */
        window.addEventListener('click', (olay) => {
            const g = olay.target;
            const kap = g.type === 'checkbox' && g.closest('[data-tb-robot-k]');
            if (kap && !kap.querySelector('input:checked:not([hidden])')) {
                hepsi('input', kap).forEach((k) => { k.checked = true; });
            }
        }, true);
    }

    /* Filtre içinde arama ve "+N seçenek daha" (işaretleme filtreleme/*_icerik.twig'de) */
    function filtreAra(girdi) {
        const kap = girdi.closest('.category-filter-list') || girdi.closest('.p-g-mod-body');
        if (!kap) {
            return;
        }
        const aranan = sade(girdi.value.trim());
        let bulunan = 0;
        hepsi('.list > li', kap).forEach((li) => {
            const uygun = !aranan || sade(li.textContent).includes(aranan);
            li.classList.toggle('tb-filtre-gizli', !uygun);
            if (uygun) {
                bulunan++;
            }
        });
        kap.classList.toggle('tb-filtre-acik', !!aranan || kap.classList.contains('tb-filtre-acik-elle'));
        const yok = kap.querySelector('[data-tb-filtre-yok]');
        if (yok) {
            yok.hidden = bulunan > 0;
        }
        const daha = kap.querySelector('[data-tb-filtre-daha]');
        if (daha) {
            daha.hidden = !!aranan;
        }
    }

    function filtreDaha(dugme) {
        const kap = dugme.closest('.category-filter-list') || dugme.closest('.p-g-mod-body');
        if (!kap) {
            return;
        }
        const acik = !kap.classList.contains('tb-filtre-acik-elle');
        kap.classList.toggle('tb-filtre-acik-elle', acik);
        kap.classList.toggle('tb-filtre-acik', acik);
        dugme.textContent = acik ? 'Daha az göster' : `+${dugme.getAttribute('data-fazla')} seçenek daha`;
    }

    /* Kategori açıklaması: 320 px'ten uzunsa kesilir, "Devamını oku" görünür */
    function aciklamalar() {
        hepsi('.tb-kat-aciklama').forEach((metin) => {
            const dugme = metin.parentNode.querySelector('[data-tb-aciklama-d]');
            if (!dugme || metin.scrollHeight < 340) {
                return;
            }
            metin.classList.add('is-kisa');
            dugme.hidden = false;
        });
    }

    function baslat() {
        const kat = document.querySelector('[data-tb-kat]');

        let kol = '4';
        try {
            kol = localStorage.getItem('tbcKol4') || '4';
        } catch {}
        gorunumUygula(kol);

        if (kat) {
            secimKur();
            pencereKur();
            bosAramaYardimi();
            robotKur(kat);
            aktifleriCiz();
            /* Filtre modülleri platformun AJAX cevabıyla (smartCategoryFilters) yeniden basılır; her AJAX dönüşünde çipler yenilenir */
            let zaman;
            $(document).ajaxComplete(() => {
                robotKutusu();
                clearTimeout(zaman);
                zaman = setTimeout(() => {
                    nitelikleriIsle();
                    aktifleriCiz();
                }, 80);
            });
        }
        aciklamalar();

        document.addEventListener('click', (olay) => {
            const hedef = olay.target;
            if (!hedef.closest) {
                return;
            }
            const hz = hedef.closest('[data-tb-kat-hz] button');
            if (hz) {
                hizliFiltre(hz);
                return;
            }
            const gor = hedef.closest('[data-tb-kat-gor] button');
            if (gor) {
                const secim = gor.getAttribute('data-kol');
                gorunumUygula(secim);
                try {
                    localStorage.setItem('tbcKol4', secim);
                } catch {}
                return;
            }
            const daha = hedef.closest('[data-tb-filtre-daha]');
            if (daha) {
                olay.preventDefault();
                filtreDaha(daha);
                return;
            }
            const ac = hedef.closest('[data-tb-aciklama-d]');
            if (ac) {
                const metin = ac.parentNode.querySelector('.tb-kat-aciklama');
                if (metin) {
                    const kisa = metin.classList.toggle('is-kisa');
                    ac.textContent = kisa ? 'Devamını oku' : 'Daha az göster';
                    ac.setAttribute('aria-expanded', kisa ? 'false' : 'true');
                }
            }
        });

        document.addEventListener('input', (olay) => {
            if (olay.target.matches && olay.target.matches('[data-tb-filtre-ara]')) {
                filtreAra(olay.target);
            }
        });

        window.addEventListener('pageshow', () => {
            hepsi('[data-tb-kat-hz] button.is-yuk').forEach((b) => { b.classList.remove('is-yuk'); });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', baslat);
    } else {
        baslat();
    }
})();
