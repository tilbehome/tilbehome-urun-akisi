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
            pen.scrollTop = 0;
            window.history.pushState({ tbPencere: 1 }, '');
            bas.querySelector('button').focus();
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
                }
            }
        }, true);
        icerik.addEventListener('change', (olay) => {
            const deger = olay.target.value;
            if (sirala && olay.target.getAttribute('data-ad') === 'smart-cat-siralama') {
                kapat(() => { adresGit('siralama', deger); });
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

    /* Sonuçsuz aramada yazım önerisi (sayfalama.twig [data-tb-kat-onr]): sözcükler kategori adlarından ve
       yazılanın ilk dört harfiyle bulunan ürünlerin adlarından; öneri ancak ürün buluyorsa gösterilir */
    function uzaklik(a, b) {
        let onceki = [];
        for (let j = 0; j <= b.length; j++) {
            onceki[j] = j;
        }
        for (let i = 1; i <= a.length; i++) {
            const satir = [i];
            for (let j = 1; j <= b.length; j++) {
                satir[j] = Math.min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            }
            onceki = satir;
        }
        return onceki[b.length];
    }

    async function yazimOnerisi() {
        const kutu = document.querySelector('[data-tb-kat-onr]');
        if (!kutu) {
            return;
        }
        const sozluk = {};
        function sozlugeEkle(metin) {
            metin.toLocaleLowerCase('tr-TR').split(/[^a-zçğıöşü]+/).forEach((s) => {
                if (s.length > 3) {
                    sozluk[sade(s)] = s;
                }
            });
        }
        /* Arama sayfasını okur: adres, ürün sayısı ve ürün adları */
        async function ara(metin) {
            const adres = new URL(location.pathname, location.origin);
            adres.searchParams.set('k', metin);
            try {
                const html = await (await tbGetir(adres.href, { credentials: 'same-origin' })).text();
                const liste = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-tb-kat]');
                const sayi = liste ? Number.parseInt(liste.getAttribute('data-toplam'), 10) || 0 : 0;
                return { adres: adres.href, sayi, adlar: sayi ? hepsi('.card-product .title', liste).map((t) => t.textContent).join(' ') : '' };
            } catch {
                return { sayi: 0, adlar: '' };
            }
        }
        sozlugeEkle(kutu.getAttribute('data-soz'));
        const sozler = kutu.getAttribute('data-aranan').trim().toLocaleLowerCase('tr-TR').split(/\s+/);
        const bakilacak = sozler.filter((s) => s.length > 4 && !/\d/.test(s) && !sozluk[sade(s)]).slice(0, 2);
        const bulunan = await Promise.all(bakilacak.map((s) => ara(s.slice(0, 4))));
        bulunan.forEach((x) => { sozlugeEkle(x.adlar); });
        const adaylar = [];
        bakilacak.forEach((s) => {
            const yalin = sade(s);
            if (sozluk[yalin]) {
                return;
            }
            Object.keys(sozluk).forEach((k) => {
                const u = Math.abs(k.length - yalin.length) > 2 ? 9 : uzaklik(yalin, k);
                if (u <= (yalin.length > 6 ? 2 : 1)) {
                    adaylar.push({ u, m: sozler.map((x) => x === s ? sozluk[k] : x).join(' ') });
                }
            });
        });
        adaylar.sort((x, y) => x.u - y.u);
        const oneriler = (await Promise.all(adaylar.slice(0, 3).map(async (a) => {
            const x = await ara(a.m);
            return x.sayi ? `<a href="${kacis(x.adres)}">${kacis(a.m)}</a>` : '';
        }))).filter(Boolean);
        if (oneriler.length) {
            kutu.innerHTML = `Bunu mu aramak istedin? ${oneriler.join(' ')}`;
            kutu.hidden = false;
        }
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
            if (g.name === 'smart-cat-siralama' || g.name === 'smart-cat-list') {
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
        if (!secimler.length) {
            kutu.hidden = true;
            kutu.innerHTML = '';
            return;
        }
        const kat = document.querySelector('[data-tb-kat]');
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
            yazimOnerisi();
            aktifleriCiz();
            /* Filtre modülleri platformun AJAX cevabıyla (smartCategoryFilters) yeniden basılır; her AJAX dönüşünde çipler yenilenir */
            let zaman;
            $(document).ajaxComplete(() => {
                clearTimeout(zaman);
                zaman = setTimeout(aktifleriCiz, 80);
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
