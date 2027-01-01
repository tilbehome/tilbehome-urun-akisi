/* Yalnız kendi sayfasında yüklenir (sablon.twig ▸ tbBetikler · 24 Ara 2026); ortak işlevler assets/scripts.js içindedir ve önce gelir. */
/* ==========================================================================
   ÜRÜN DETAY — galeri, YouTube videosu, fırsat sayacı, kargo sayacı, paylaş,
   telefonda sabit satın alma çubuğu (21 Ara 2026 · Faz 5).
   İşaretleme moduller/urunler/profil.twig'de sunucuda basılır; burada yalnız davranış var.
   Platform işlevleri yalnız çağrılır, yeniden tanımlanmaz: addCart (asıl "Sepete Ekle" düğmesi üzerinden).
   Kargo kuralı (Pzt–Cmt 12.00, resmi tatiller) HEADER bölümündeki kargoDurumu() ile tek kaynaktır.
   ========================================================================== */
(() => {
    'use strict';

    function hepsi(secici, kok) {
        return [...(kok || document).querySelectorAll(secici)];
    }

    function iki(sayi) {
        return (sayi < 10 ? '0' : '') + sayi;
    }

    function tl(sayi) {
        return `${sayi.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
    }

    /* ---------- Galeri: kaydırmalı şerit (CSS scroll-snap), küçük görseller, oklar, sayaç ---------- */
    function galeriKur(gal) {
        const serit = gal.querySelector('[data-tb-pd-tr]');
        if (!serit) {
            return;
        }
        const kareler = hepsi('.tb-pd-sl', serit);
        const kucukler = hepsi('.tb-pd-th-b[data-i]', gal);
        const oklar = hepsi('[data-tb-pd-ok]', gal);
        let aktif = -1;
        let bekle = 0;

        function isaretle(sira) {
            if (sira === aktif) {
                return;
            }
            const eski = kareler[aktif];
            const video = eski && eski.querySelector('video');
            if (video && !video.paused) {
                video.pause();
            }
            aktif = sira;
            /* Video ve müşteri fotoğrafları karesindeyken "Videoyu izle" düğmesi gizlenir */
            gal.classList.toggle('is-mf', !!(kareler[sira]?.classList.contains('is-musteri')));
            gal.classList.toggle('is-vid', !!(kareler[sira]?.classList.contains('is-video')));
            kucukler.forEach((k) => {
                const acik = Number.parseInt(k.getAttribute('data-i'), 10) === sira;
                k.classList.toggle('is-on', acik);
                k.setAttribute('aria-selected', acik ? 'true' : 'false');
                if (acik && k.parentNode.scrollHeight > k.parentNode.clientHeight) {
                    k.parentNode.scrollTop = k.offsetTop - (k.parentNode.clientHeight - k.offsetHeight) / 2;
                }
            });
            oklar.forEach((ok) => {
                const yon = Number.parseInt(ok.getAttribute('data-tb-pd-ok'), 10);
                ok.disabled = (yon < 0 && sira === 0) || (yon > 0 && sira === kareler.length - 1);
            });
        }

        function git(sira) {
            sira = Math.max(0, Math.min(kareler.length - 1, sira));
            serit.scrollTo({ left: sira * serit.clientWidth, behavior: 'smooth' });
        }

        serit.addEventListener('scroll', () => {
            cancelAnimationFrame(bekle);
            bekle = requestAnimationFrame(() => {
                isaretle(Math.round(serit.scrollLeft / Math.max(1, serit.clientWidth)));
            });
        }, { passive: true });

        kucukler.forEach((k) => {
            k.addEventListener('click', () => {
                git(Number.parseInt(k.getAttribute('data-i'), 10));
            });
        });

        oklar.forEach((ok) => {
            ok.addEventListener('click', () => {
                git(aktif + Number.parseInt(ok.getAttribute('data-tb-pd-ok'), 10));
            });
        });

        serit.addEventListener('keydown', (olay) => {
            if (olay.key === 'ArrowLeft' || olay.key === 'ArrowRight') {
                olay.preventDefault();
                git(aktif + (olay.key === 'ArrowLeft' ? -1 : 1));
            }
        });

        /* "Videoyu izle": galeri görselle açılır; düğme video karesine geçip oynatır (Bünyamin 21 Ara 20:24) */
        hepsi('[data-tb-pd-git]', gal).forEach((d) => {
            d.addEventListener('click', () => {
                const sira = Number.parseInt(d.getAttribute('data-tb-pd-git'), 10);
                const video = kareler[sira] && kareler[sira].querySelector('video');
                git(sira);
                if (video) {
                    video.play().catch(() => {});
                }
            });
        });

        /* Küçük görseller sığmazsa alt ok, aşağı kayınca üst ok (Bünyamin 22 Ara 18:25) */
        const kap = gal.querySelector('.tb-pd-th');
        const kayOklar = hepsi('[data-tb-pd-tho]', gal);
        function kayDurum() {
            kayOklar.forEach((ok) => {
                ok.hidden = ok.getAttribute('data-tb-pd-tho') === '-1' ? kap.scrollTop < 4 : kap.scrollTop + kap.clientHeight > kap.scrollHeight - 4;
            });
        }
        if (kap && kayOklar.length) {
            kayOklar.forEach((ok) => {
                ok.addEventListener('click', () => {
                    kap.scrollBy({ top: Number.parseInt(ok.getAttribute('data-tb-pd-tho'), 10) * kap.clientHeight * .7, behavior: 'smooth' });
                });
            });
            kap.addEventListener('scroll', kayDurum, { passive: true });
            new ResizeObserver(kayDurum).observe(kap);
        }

        isaretle(0);
    }

    /* ---------- Panelde girilen YouTube videosu: tıklanınca açılan pencere (sayfa açılışında video indirilmez) ---------- */
    /* ---------- Fırsat sayacı: bitiş ozel-moduller/_kampanya.twig > 'bitis' (ana sayfadaki sayaçla aynı kaynak) ---------- */
    function firsatSayaci(serit) {
        const bitis = new Date(serit.getAttribute('data-tb-pd-bitis')).getTime();
        const kutu = serit.querySelector('.tb-pd-frs-s');
        if (Number.isNaN(bitis) || !kutu) {
            return;
        }
        const alan = {};
        ['g', 's', 'd', 'n'].forEach((k) => {
            alan[k] = kutu.querySelector(`[data-tb-s="${k}"]`);
        });

        function yaz() {
            const kalan = Math.floor((bitis - Date.now()) / 1000);
            if (kalan <= 0) {
                kutu.hidden = true;
                durdur();
                return;
            }
            tbHaneYaz(alan.g, iki(Math.floor(kalan / 86400)));
            tbHaneYaz(alan.s, iki(Math.floor(kalan % 86400 / 3600)));
            tbHaneYaz(alan.d, iki(Math.floor(kalan % 3600 / 60)));
            tbHaneYaz(alan.n, iki(kalan % 60));
            kutu.hidden = false;
        }

        const durdur = tbHerSaniye(yaz);
        yaz();
    }

    /* ---------- Teslimat alanı: kargo + sayaç, tahmini teslim + takvim, özel gün (hesap: window.tbKargoDurumu) ---------- */
    function teslimatKur(alan) {
        const baslik = alan.querySelector('[data-tb-pd-kargo-b]');
        const alt = alan.querySelector('[data-tb-pd-kargo-s]');
        const sayac = alan.querySelector('[data-tb-pd-kargo-sayac]');
        const teslim = alan.querySelector('[data-tb-pd-teslim]');
        const teslimGun = alan.querySelector('[data-tb-pd-teslim-g]');
        const gunler = alan.querySelector('[data-tb-pd-gunler]');
        const ozel = alan.querySelector('[data-tb-pd-ozel]');
        const ac = alan.querySelector('[data-tb-pd-takvim]');
        const rozet = document.querySelector('[data-tb-pd-rz-kargo] span');
        const cubuk = document.querySelector('[data-tb-pd-ss-t]');
        /* Panelde kargolanma süresi 1 gün = mağazanın olağan düzeni (12.00'ye kadar gelen aynı gün çıkar): ek gün sayılmaz, sepetteki tarihle aynı
           olur. 2 ve üstü, 1 gün eksiğiyle eklenir (27 Ara 2026) */
        const hazirlik = Math.max(0, (Number.parseInt(alan.getAttribute('data-hazirlik'), 10) || 0) - 1);
        const kutu = {};
        let takvimAnahtari = '';
        hepsi('[data-tb-s]', sayac).forEach((b) => {
            kutu[b.getAttribute('data-tb-s')] = b;
        });

        /* Yalnız değişen yazı güncellenir (#206) */
        function koy(oge, metin) {
            if (oge && oge.getAttribute('data-h') !== metin) {
                oge.setAttribute('data-h', metin);
                oge.innerHTML = metin;
            }
        }

        /* Yalnız değişen rakam kayar: yeni rakam yukarıdan gelir, eskisi (data-eski) altından çıkar */
        function haneKoy(oge, metin) {
            const eski = oge.textContent;
            tbHaneYaz(oge, metin);
            hepsi('.tb-hane', oge).forEach((h, i) => {
                if (eski.length !== metin.length || eski[i] === metin[i]) {
                    return;
                }
                h.setAttribute('data-eski', eski[i]);
                h.classList.remove('is-don');
                void h.offsetWidth;
                h.classList.add('is-don');
            });
        }

        function takvim(d) {
            const kisa = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
            const gun = 86400000;
            const ilk = d.simdi.getTime();
            const say = Math.max(7, Math.round((d.son.getTime() - ilk) / gun) + 1);
            let html = '';
            const teslimMi = (t) => t >= d.ilk.getTime() && t <= d.son.getTime() && d.acikMi(new Date(t));
            for (let i = 0; i < say; i++) {
                const t = ilk + i * gun;
                const g = new Date(t);
                let sinif = '';
                if (t === d.cikis.getTime()) {
                    sinif = 'is-kargo';
                } else if (teslimMi(t)) {
                    sinif = `is-teslim${teslimMi(t - gun) ? '' : ' is-bas'}${teslimMi(t + gun) ? '' : ' is-bit'}`;
                } else if (!d.acikMi(g)) {
                    sinif = 'is-kapali';
                } else if (i === 0) {
                    sinif = 'is-bugun';
                }
                html += `<li${sinif ? ` class="${sinif}"` : ''}>${kisa[g.getUTCDay()]}<b>${g.getUTCDate()}</b></li>`;
            }
            gunler.innerHTML = html;
        }

        function ozelGun(d) {
            const yazi = window.tbOzelGun(alan.getAttribute('data-ozel'), d);
            koy(ozel, yazi);
            ozel.hidden = !yazi;
        }

        function yaz() {
            const d = typeof window.tbKargoDurumu === 'function' ? window.tbKargoDurumu(hazirlik) : null;
            if (!d) {
                return;
            }
            const acil = !hazirlik && d.bugun && d.kalan <= 7200;
            const gun = hazirlik ? d.cikisYazi : (d.ad === 'Bugün' || d.ad === 'Yarın' ? d.ad.toLocaleLowerCase('tr-TR') : d.ad);
            koy(baslik, `${acil ? 'Acele et' : 'Şimdi sipariş ver'}, <em>${gun}</em> kargoda`);
            koy(alt, `<b>${d.ad}</b> 12.00’ye kadar${hazirlik ? ` · hazırlık ${hazirlik} gün` : ''}`);
            /* Görsel rozeti: bugün / yarın / hızlı. Kutunun ölçüsü CSS'te sabit; yazı değişince tasarım oynamaz (Bünyamin 22 Ara 23:58) */
            koy(rozet, !hazirlik && (d.ad === 'Bugün' || d.ad === 'Yarın') ? `${d.ad} kargoda` : 'Hızlı kargo');
            koy(teslim, `<em>${d.teslim}</em> arası kapında`);
            koy(teslimGun, `Tahmini teslim · ${d.teslimGun}`);
            koy(cubuk, `${d.teslim} kapında`);
            alan.classList.toggle('is-acil', acil);
            kutu.g.parentNode.hidden = d.kalan < 86400;
            haneKoy(kutu.g, String(Math.floor(d.kalan / 86400)));
            haneKoy(kutu.s, iki(Math.floor(d.kalan % 86400 / 3600)));
            haneKoy(kutu.d, iki(Math.floor(d.kalan % 3600 / 60)));
            haneKoy(kutu.n, iki(d.kalan % 60));
            sayac.hidden = false;
            if (takvimAnahtari !== `${d.simdi.getTime()}-${d.cikis.getTime()}`) {
                takvimAnahtari = `${d.simdi.getTime()}-${d.cikis.getTime()}`;
                takvim(d);
                ozelGun(d);
            }
        }

        ac.addEventListener('click', () => {
            ac.setAttribute('aria-expanded', ac.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
        });
        yaz();
        tbHerSaniye(yaz);
    }

    /* Stoktan fazla adet yazılırsa sepette hata almadan önce burada düzeltilir ve söylenir */
    function stokSiniri(urun) {
        const kaynak = urun.querySelector('[data-stok]');
        const alan = urun.querySelector('.tb-pd-al');
        const girdi = alan && alan.querySelector('input[name="quantity"]');
        const stok = kaynak ? Math.floor(Number.parseFloat(kaynak.getAttribute('data-stok'))) : 0;
        if (!girdi || !(stok > 0)) {
            return;
        }
        const not = document.createElement('p');
        not.className = 'tb-pd-stok-not';
        not.setAttribute('role', 'status');
        not.hidden = true;
        alan.insertAdjacentElement('afterend', not);
        const denetle = () => {
            if (Number.parseFloat(String(girdi.value).replace(',', '.')) > stok) {
                girdi.value = stok;
                not.textContent = `Bu üründen en fazla ${stok} adet alabilirsin.`;
                not.hidden = false;
                girdi.dispatchEvent(new Event('change', { bubbles: true }));
            } else if (Number.parseFloat(girdi.value) < stok) {
                not.hidden = true;
            }
        };
        girdi.addEventListener('change', denetle);
        alan.addEventListener('click', () => { setTimeout(denetle, 0); });
    }

    /* ---------- Telefonda sabit satın alma çubuğu: satın al satırı ekranın üstünden çıkınca görünür ---------- */
    function sabitCubuk(cubuk) {
        const satir = document.querySelector('.tb-pd .tb-pd-al');
        const dugme = cubuk.querySelector('[data-tb-pd-ss-b]');
        if (!satir || !dugme) {
            return;
        }
        /* Kaydırma konumundan karar verilir: hızlı kaydırmada satır hiç görünmeden geçilse de çubuk açılır (#186) */
        let bekliyor = false;
        let acik = null;
        function denetle() {
            bekliyor = false;
            const r = satir.getBoundingClientRect();
            /* Telefonda satın al satırı henüz ekranın altındayken de görünür (Trendyol düzeni · #204) */
            const goster = r.bottom < 0 || (window.innerWidth < 768 && r.top > window.innerHeight);
            if (goster === acik) {
                return;
            }
            acik = goster;
            cubuk.classList.toggle('is-on', goster);
            cubuk.setAttribute('aria-hidden', goster ? 'false' : 'true');
            dugme.tabIndex = goster ? 0 : -1;
        }
        window.addEventListener('scroll', () => {
            if (!bekliyor) {
                bekliyor = true;
                requestAnimationFrame(denetle);
            }
        }, { passive: true });
        window.addEventListener('resize', denetle, { passive: true });
        denetle();

        /* Seçili adet: çubukta adet, birim fiyat ve toplam (#189) */
        const fiyatAlani = cubuk.querySelector('[data-tb-pd-ss-fi]');
        const adetGirdi = satir.querySelector('input[name="quantity"]');
        const ilkFiyat = fiyatAlani ? fiyatAlani.innerHTML : '';
        function tabanBirimi() {
            const b = fiyatAlani && fiyatAlani.querySelector('b');
            return b ? Number.parseFloat(b.textContent.replace(/[^\d,]/g, '').replace(',', '.')) : 0;
        }
        const tabanBirim = tabanBirimi();
        function adetYaz() {
            const adet = adetGirdi ? Math.floor(Number.parseFloat(adetGirdi.value)) : 1;
            if (!fiyatAlani || !(tabanBirim > 0)) {
                return;
            }
            if (!(adet > 1)) {
                fiyatAlani.innerHTML = ilkFiyat;
                return;
            }
            fiyatAlani.innerHTML = `<small>${adet} adet · adedi ${tl(tabanBirim)}</small><b><span>Toplam</span> ${tl(tabanBirim * adet)}</b>`;
        }
        if (adetGirdi) {
            adetGirdi.addEventListener('input', adetYaz);
            adetGirdi.addEventListener('change', adetYaz);
            hepsi('.btn-minus, .btn-plus', adetGirdi.parentNode).forEach((b) => {
                b.addEventListener('click', () => {
                    setTimeout(adetYaz, 0);
                });
            });
            adetYaz();
        }

        dugme.addEventListener('click', () => {
            if (document.querySelector('.tb-pd .variant-box')) {
                satir.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
            const asil = document.querySelector('[data-tb-pd-sepet]');
            if (asil) {
                asil.click();
            }
        });

        /* "Sepette" bildirimi yalnız platform eklemeyi başarılı bildirince (addCartSuccessEvent) çıkar */
        let bildirim = 0;
        window.addEventListener('tb-sepete-eklendi', (olay) => {
            if (String(olay.detail.id) !== cubuk.getAttribute('data-urun')) {
                return;
            }
            clearTimeout(bildirim);
            dugme.classList.add('is-ok');
            bildirim = setTimeout(() => {
                dugme.classList.remove('is-ok');
            }, 1800);
        });
    }

    /* ---------- Fiyat geçmişi: son 30 günün sepet fiyatı gözlemleri (tilbev20 ile aynı kaynak ve kurallar) ----------
       Uç adresi tek yerde: FIYAT_GECMISI_UC. "Kayıtlı en düşük fiyat": bugünkü fiyat, son en çok 10 kayıtlı günün en
       düşüğünden yüksek değilse yazılır; dünkü kayıttan düşükse "Düne göre X TL düştü". Kayıt yoksa satır boş kalır. */
    const FIYAT_GECMISI_UC = 'https://tilbe-fiyat-grafigi.tilbehome.chatgpt.site/api/tema/fiyat-gecmisi';
    const fiyatOnbellek = {};

    function fiyatGecmisi(kimlik) {
        if (!fiyatOnbellek[kimlik]) {
            /* Servis geçici olarak yanıt veremezse (5xx) 2 sn sonra bir kez daha sorulur; kayıtsız üründe (404) sorulmaz */
            const iste = async (tekrar) => {
                const yanit = await tbGetir(`${FIYAT_GECMISI_UC}?id=${encodeURIComponent(kimlik)}&gun=30`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
                if (yanit.status >= 500 && tekrar) {
                    await new Promise((tamam) => {
                        setTimeout(tamam, 2000);
                    });
                    return iste(false);
                }
                if (!yanit.ok) {
                    throw new Error(yanit.status);
                }
                return yanit.json();
            };
            fiyatOnbellek[kimlik] = iste(true);
            fiyatOnbellek[kimlik].catch(() => {
                delete fiyatOnbellek[kimlik];
            });
        }
        return fiyatOnbellek[kimlik];
    }

    /* Tüm zamanlar özeti (aynı uç, gun=tum · #192): aylık özet + en düşük/en yüksek ve tarihleri. Hata olursa yalnız bu bölüm çıkmaz. */
    const fiyatTumOnbellek = {};

    function fiyatTum(kimlik) {
        if (!fiyatTumOnbellek[kimlik]) {
            const iste = async () => {
                try {
                    const yanit = await tbGetir(`${FIYAT_GECMISI_UC}?id=${encodeURIComponent(kimlik)}&gun=tum`, { credentials: 'omit', referrerPolicy: 'no-referrer' });
                    return yanit.ok ? await yanit.json() : null;
                } catch {
                    return null;
                }
            };
            fiyatTumOnbellek[kimlik] = iste();
        }
        return fiyatTumOnbellek[kimlik];
    }

    function tarihYaz(gun) {
        const t = new Date(`${gun}T12:00:00`);
        return isNaN(t) ? '' : t.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    }

    async function enDusukRozeti(alan) {
        const fiyat = Number.parseFloat(alan.getAttribute('data-fiyat'));
        if (!(fiyat > 0)) {
            return;
        }
        try {
            const veri = await fiyatGecmisi(alan.getAttribute('data-tb-pd-dusuk'));
            const seri = veri.series || [];
            const son = [];
            for (let i = seri.length - 1; i >= 0; i--) {
                let kayit = seri[i];
                /* Kaydı olmayan gün seriyi keser. Tek istisna 24–26 Aralık 2026: servis okuyamadı, fiyatların değişmediği
                   günlük arşivle doğrulandı (kaynak/fiyat-anlik); iki yandaki fiyat aynıysa bu günler sayılır */
                if (!(kayit.minMinor > 0)) {
                    let once = i;
                    while (once >= 0 && !(seri[once].minMinor > 0)) {
                        once--;
                    }
                    if (kayit.date < '2026-12-24' || kayit.date > '2026-12-26' || !son.length || once < 0 || seri[once].minMinor !== son[0].minMinor) {
                        break;
                    }
                    kayit = { date: kayit.date, minMinor: son[0].minMinor };
                }
                son.unshift(kayit);
            }
            /* Pazaryeri dili (Trendyol "Son 10/14/30 Günün En Düşük Fiyatı"): kayıt kaç günü kapsıyorsa
               30 · 14 · 10 · 7 aralıklarından fiyatın en düşük olduğu en büyüğü yazılır; hiçbirinde değilse rozet çıkmaz */
            const gun = [30, 14, 10, 7].find((g) => son.length >= g && fiyat <= Math.min(...son.slice(-g).map((x) => x.minMinor / 100)) + 0.001);
            if (!gun) {
                /* Yazı yoksa satış fiyatı büyür, indirim kutusuyla aynı boyda durur (sayfa-urun.css .is-yazisiz) */
                alan.closest('.tb-pd-fk').classList.add('is-yazisiz');
                return;
            }
            const dun = new Date(Date.now() + 108e5 - 864e5).toISOString().slice(0, 10);
            const dunku = son.find((g) => g.date === dun);
            const fark = dunku ? dunku.minMinor - Math.round(fiyat * 100) : 0;
            alan.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7l7 7 3-3 4 4M19 15v-4h-4"/></svg>';
            alan.insertBefore(document.createTextNode(fark > 0 ? `Düne göre ${tl(fark / 100)} düştü` : `Son ${gun} günün en düşük fiyatı`), alan.firstChild);
            alan.title = `Son ${gun} günün kayıtlı satış fiyatlarıyla karşılaştırıldı`;
        } catch {
            /* Kayıt servisi yanıt vermiyorsa boş pencere açan simge kalkar; servis dönünce kendiliğinden gelir */
            hepsi('[data-tb-pd-fg]').forEach((d) => {
                d.remove();
            });
        }
    }

    let fgKutu = null;
    let fgDugme = null;

    /* Klavye: kutu açılınca odak Kapat düğmesine geçer, kapanınca Fiyat geçmişi bağlantısına döner (#199) */
    function fgOdak() {
        const k = fgKutu && fgKutu.querySelector('.tb-pd-fgk-k');
        if (k) {
            k.focus({ preventScroll: true });
        }
    }

    function fgKapat() {
        if (fgKutu && !fgKutu.hidden && fgDugme && (fgKutu.contains(document.activeElement) || document.activeElement === document.body)) {
            fgDugme.focus({ preventScroll: true });
        }
        if (fgKutu) {
            fgKutu.hidden = true;
        }
        if (fgDugme) {
            fgDugme.setAttribute('aria-expanded', 'false');
            fgDugme = null;
        }
    }

    /* Dönem düğmeleri: 7 / 14 / 30 gün günlük kayıtlardan, "Tümü" aylık özetten (gun=tum). Yalnız kaydı olan dönem çıkar */
    let fgVeri = null;
    let fgTumu = null;

    /* Bugünkü fiyatın uygulanmaya başladığı gün (Fiyat Etiketi Yön. m.5): servis tarihi verirse (currentPriceSince) o yazılır, kesin değilse "en az" ile.
       Vermezse sondan geriye aynı fiyatın kesintisiz kaydı; kaydın başına kadar aynıysa "en az" yazar */
    function fgBeri(veri, sayfaFiyati) {
        const seri = veri.series || [];
        /* Fiyat az önce değişti ve servis henüz okumadıysa eski fiyatın tarihi yazılmaz */
        if (sayfaFiyati && veri.todayMinor > 0 && sayfaFiyati !== veri.todayMinor) {
            return '';
        }
        if (veri.todayMinor > 0 && veri.currentPriceSince) {
            /* İstanbul günü (UTC+3) */
            const gun = new Date(new Date(veri.currentPriceSince).getTime() + 108e5);
            if (!isNaN(gun)) {
                let tarih = gun.toISOString().slice(0, 10);
                /* O günün grafikteki kaydı başka bir fiyat gösteriyorsa bugünkü fiyatın kayda ilk geçtiği gün yazılır */
                let kayitli = seri.filter((g) => g.date >= tarih && g.minMinor > 0);
                if (kayitli.length && kayitli[0].date === tarih && kayitli[0].minMinor !== veri.todayMinor) {
                    kayitli = kayitli.filter((g) => g.minMinor === veri.todayMinor);
                    tarih = kayitli.length ? kayitli[0].date : tarih;
                }
                return `<p class="tb-pd-fgk-a">Bugünkü fiyat ${veri.currentPriceSinceExact ? '' : 'en az '}${tarihYaz(tarih)} tarihinden beri geçerli.</p>`;
            }
        }
        const i = seri.length - 1;
        if (i < 0 || !(seri[i].minMinor > 0)) {
            return '';
        }
        let ilk = i;
        while (ilk > 0 && seri[ilk - 1].minMinor === seri[i].minMinor) {
            ilk -= 1;
        }
        return `<p class="tb-pd-fgk-a">Bugünkü fiyat ${ilk === 0 || !(seri[ilk - 1].minMinor > 0) ? 'en az ' : ''}${tarihYaz(seri[ilk].date)} tarihinden beri geçerli.</p>`;
    }

    function fgCiz(donem) {
        const veri = fgVeri;
        const tum = fgTumu && fgTumu.allTimeMinMinor > 0 ? fgTumu : null;
        const tutar = (v) => Number.isSafeInteger(v) && v > 0 ? tl(v / 100) : 'Gözlem yok';
        const hepsiMi = donem === 'tum';
        const seri = hepsiMi ? (tum.series || []) : (veri.series || []).slice(-donem);
        const degerler = seri.filter((g) => g.minMinor > 0).map((g) => g.minMinor);
        const az = degerler.length ? Math.min(...degerler) : 0;
        const cok = degerler.length ? Math.max(...degerler) : 0;
        const tamAy = donem === veri.days;
        /* "Bugün": sayfadaki güncel satış fiyatı; sayfada yoksa servisin bugünkü kaydı */
        const rozet = document.querySelector(`[data-tb-pd-dusuk="${veri.productId}"]`);
        const sayfaFiyati = Math.round(Number.parseFloat(rozet && rozet.getAttribute('data-fiyat')) * 100) || 0;
        /* İndirimden önceki 10 günün en düşük fiyatı (Ticari Reklam Yön. m.14): yalnız 10 günün tamamı kayıtlıysa */
        const onGun = veri.discount10?.complete && veri.discount10.minMinor > veri.todayMinor ? veri.discount10.minMinor : 0;
        let html = '<button type="button" class="tb-pd-fgk-k" aria-label="Kapat">×</button>'
            + '<p class="tb-pd-fgk-b">Fiyat geçmişi</p><div class="tb-pd-fgk-d" role="group" aria-label="Dönem seç">';
        [...[7, 14, 30].filter((g) => g <= veri.days), ...(tum ? ['tum'] : [])].forEach((g) => {
            html += `<button type="button" data-tb-pd-fgd="${g}" aria-pressed="${g === donem}">${g === 'tum' ? 'Tümü' : `${g} gün`}</button>`;
        });
        html += `</div><p class="tb-pd-fgk-a">${hepsiMi
            ? `${tarihYaz(tum.firstRecordedDate)} tarihinden bu yana ${tum.recordedDays || 0} günlük kayıt, aylık en düşük fiyatlar${tum.allTimeMinDate ? `. En düşük: ${tarihYaz(tum.allTimeMinDate)}` : ''}`
            : `${degerler.length} güne ait kayıt var, günlük en düşük fiyatlar`}</p>${fgBeri(veri, sayfaFiyati)}`;
        if (degerler.length) {
            /* Çizgi ve altındaki yumuşak dolgu; kayıtsız günlerde çizgi kesilir, son kayıt noktayla gösterilir */
            const parca = [];
            let son = null;
            seri.forEach((g, i) => {
                if (!(g.minMinor > 0)) {
                    son = null;
                    return;
                }
                const n = [6 + 288 * i / Math.max(seri.length - 1, 1), cok === az ? 42 : 72 - (g.minMinor - az) * 60 / (cok - az)];
                if (!son) {
                    son = [];
                    parca.push(son);
                }
                son.push(n);
            });
            html += `<svg viewBox="0 0 300 84" role="img" aria-label="${hepsiMi ? 'Aylara göre' : `Son ${donem} günde`} gözlenen sepet fiyatları">`
                + `<defs><linearGradient id="tb-fg-d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>`;
            parca.forEach((p) => {
                const yol = `M${p.map((n) => `${n[0].toFixed(1)} ${n[1].toFixed(1)}`).join('L')}`;
                html += `<path d="${yol}L${p[p.length - 1][0].toFixed(1)} 84L${p[0][0].toFixed(1)} 84Z" fill="url(#tb-fg-d)"/>`
                    + `<path d="${yol}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
            });
            son = parca[parca.length - 1];
            son = son[son.length - 1];
            html += `<circle cx="${son[0]}" cy="${son[1]}" r="4" fill="currentColor" stroke="#fff" stroke-width="2"/>`;
            html += '</svg>';
        }
        html += '<dl>';
        [
            ['En düşük', hepsiMi ? tum.allTimeMinMinor : (tamAy ? veri.minMinor : az)],
            ['En yüksek', hepsiMi ? tum.allTimeMaxMinor : (tamAy ? veri.maxMinor : cok)],
            ['Bugün', sayfaFiyati || veri.todayMinor]
        ].forEach((s) => {
            html += `<div><dt>${s[0]}</dt><dd>${tutar(s[1])}</dd></div>`;
        });
        return `${html}</dl>${onGun ? `<p class="tb-pd-fgk-a">İndirimden önceki 10 günün en düşük fiyatı: ${tutar(onGun)}</p>` : ''}<p class="tb-pd-fgk-n">Kayıt anındaki sepet fiyatlarıdır. Sepet indirimleri sepette ayrıca uygulanır.</p>`;
    }

    function fgKonumla(dugme) {
        const d = dugme.getBoundingClientRect();
        const k = fgKutu.getBoundingClientRect();
        const sol = Math.min(Math.max(8, d.left + d.width / 2 - k.width / 2), document.documentElement.clientWidth - k.width - 8);
        let ust = d.bottom + 8;
        if (ust + k.height > window.innerHeight - 8) {
            ust = Math.max(8, d.top - k.height - 8);
        }
        fgKutu.style.left = `${sol}px`;
        fgKutu.style.top = `${ust}px`;
    }

    async function fgAc(dugme) {
        if (!fgKutu) {
            fgKutu = document.createElement('div');
            fgKutu.className = 'tb-pd-fgk';
            fgKutu.setAttribute('role', 'dialog');
            fgKutu.setAttribute('aria-label', 'Fiyat geçmişi');
            fgKutu.hidden = true;
            document.body.appendChild(fgKutu);
            document.addEventListener('keydown', (olay) => {
                if (olay.key === 'Escape') {
                    fgKapat();
                }
            });
            window.addEventListener('scroll', fgKapat, { passive: true });
            window.addEventListener('resize', fgKapat);
        }
        fgDugme = dugme;
        dugme.setAttribute('aria-expanded', 'true');
        fgKutu.innerHTML = '<button type="button" class="tb-pd-fgk-k" aria-label="Kapat">×</button><p class="tb-pd-fgk-b">Fiyat geçmişi</p><p class="tb-pd-fgk-a">Yükleniyor…</p>';
        fgKutu.hidden = false;
        fgKonumla(dugme);
        fgOdak();
        try {
            const [veri, tumu] = await Promise.all([fiyatGecmisi(dugme.getAttribute('data-tb-pd-fg')), fiyatTum(dugme.getAttribute('data-tb-pd-fg'))]);
            if (fgDugme === dugme) {
                fgVeri = veri;
                fgTumu = tumu;
                fgKutu.innerHTML = fgCiz(fgVeri.days);
                fgKonumla(dugme);
                fgOdak();
            }
        } catch {
            if (fgDugme === dugme) {
                fgKutu.innerHTML = '<button type="button" class="tb-pd-fgk-k" aria-label="Kapat">×</button><p class="tb-pd-fgk-b">Fiyat geçmişi</p><p class="tb-pd-fgk-a">Bu ürün için fiyat geçmişi şu anda görüntülenemiyor.</p>';
            }
        }
    }

    /* ---------- Tıklamalar: video, paylaş, fiyat geçmişi, yorumlar sekmesi, taksit tablosu ---------- */
    function tiklama(olay) {
        const fg = olay.target.closest('[data-tb-pd-fg]');
        if (fg) {
            if (fgDugme === fg) {
                fgKapat();
            } else {
                fgAc(fg);
            }
            return;
        }
        const donem = olay.target.closest('[data-tb-pd-fgd]');
        if (donem && fgDugme) {
            const secim = donem.getAttribute('data-tb-pd-fgd');
            fgKutu.innerHTML = fgCiz(secim === 'tum' ? secim : Number(secim));
            fgKonumla(fgDugme);
            fgKutu.querySelector(`[data-tb-pd-fgd="${secim}"]`).focus({ preventScroll: true });
            return;
        }
        if (fgKutu && !fgKutu.hidden && (olay.target.closest('.tb-pd-fgk-k') || !olay.target.closest('.tb-pd-fgk'))) {
            fgKapat();
        }

        const yt = olay.target.closest('[data-tb-yt]');
        if (yt) {
            tbYoutubeAc(yt.getAttribute('data-tb-yt'));
            return;
        }

        const menu = document.querySelector('[data-tb-pd-pay-m]');
        const paylas = olay.target.closest('[data-tb-pd-pay]');
        if (paylas && menu) {
            if (navigator.share) {
                navigator.share({ title: document.title, url: menu.querySelector('[data-url]').getAttribute('data-url') }).catch(() => {});
                return;
            }
            const ac = menu.hidden;
            menu.hidden = !ac;
            paylas.setAttribute('aria-expanded', ac ? 'true' : 'false');
            return;
        }
        const kopya = olay.target.closest('[data-tb-pd-kopya]');
        if (kopya) {
            const adres = kopya.getAttribute('data-url');
            const elle = () => {
                const kutu = document.createElement('textarea');
                kutu.value = adres;
                kutu.setAttribute('readonly', '');
                kutu.className = 'sr-only';
                document.body.appendChild(kutu);
                kutu.select();
                let oldu = false;
                try { oldu = document.execCommand('copy'); } catch { oldu = false; }
                kutu.remove();
                kopya.textContent = oldu ? 'Bağlantı kopyalandı ✓' : 'Bağlantı kopyalanamadı';
            };
            const kopyala = async () => {
                try {
                    await navigator.clipboard.writeText(adres);
                    kopya.textContent = 'Bağlantı kopyalandı ✓';
                } catch {
                    /* Uygulama içi tarayıcılarda pano izni yok: eski yöntem yedek olarak kalır */
                    elle();
                }
            };
            kopyala();
            return;
        }
        if (menu && !menu.hidden && !olay.target.closest('[data-tb-pd-pay-m]')) {
            menu.hidden = true;
            const acan = document.querySelector('[data-tb-pd-pay]');
            if (acan) {
                acan.setAttribute('aria-expanded', 'false');
            }
        }

        if (olay.target.closest('[data-tb-pd-yorum]')) {
            olay.preventDefault();
            const yorumlar = document.querySelector('.p-g-mod-t-51');
            if (yorumlar) {
                yorumlar.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
        }

        const alarm = olay.target.closest('[data-tb-pd-fa]');
        if (alarm) {
            fiyatAlarmi(alarm);
            return;
        }

        if (olay.target.closest('[data-tb-pd-oz]')) {
            const ozellikler = document.getElementById('tb-pa-oz-h');
            if (ozellikler) {
                ozellikler.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            return;
        }

        if (olay.target.closest('[data-tb-pd-tk]')) {
            const odeme = document.getElementById('tb-pd-odeme');
            if (odeme) {
                odeme.open = true;
            }
        }
    }

    /* ---------- "Sepetinde 1 adet var · Ödemeye geç": adet küçük sepet listesinden okunur (ekleme, silme, adet değişimi) ---------- */
    function sepetteKur(satir) {
        const kap = document.querySelector('[data-cart-products]');
        const yazi = satir.querySelector('[data-tb-pd-spt-a]');
        const urunNo = satir.getAttribute('data-urun');
        let son = Number.parseFloat(yazi.textContent) || 0;
        function goster(adet) {
            yazi.textContent = `${adet} adet`;
            satir.hidden = !(adet > 0);
            if (adet > son) {
                satir.classList.remove('is-yeni');
                void satir.offsetWidth;
                satir.classList.add('is-yeni');
            }
            son = adet;
        }
        if (!kap) {
            return;
        }
        let bekle = 0;
        new MutationObserver(() => {
            /* Liste ve tutar art arda basılır; ikisi de yerleşince okunur */
            clearTimeout(bekle);
            bekle = setTimeout(() => {
                const bos = !!kap.querySelector('.tb-mini-bos');
                if (!bos && !kap.querySelector('.tb-mini-u')) {
                    return;
                }
                const adet = hepsi(`.tb-mini-u[data-urun-id="${urunNo}"] [data-tb-adet="1"]`, kap).reduce((t, b) => t + (Number.parseFloat(b.getAttribute('data-adet')) || 0), 0);
                goster(adet);
                window.dispatchEvent(new CustomEvent('tb-sepet-adet', { detail: { adet, bos } }));
            }, 250);
        }).observe(kap, { childList: true, subtree: true });
    }

    /* ---------- Fiyat alarmı: platformun penceresi açılır; boş gelen alanlara öneri yazılır (%10 altı, 30 gün), müşteri değiştirebilir ---------- */
    function fiyatAlarmi(dugme) {
        if (typeof window.userProductPriceAlert !== 'function') {
            return;
        }
        const doldur = () => {
            const form = document.querySelector('.customer-product-price-alert-form');
            if (!form) {
                return false;
            }
            const oneri = Math.floor((Number.parseFloat(dugme.getAttribute('data-fiyat')) || 0) * .9);
            [['price_1', oneri], ['price_2', '00'], ['days', 30]].forEach(([ad, deger]) => {
                const alan = form.querySelector(`[name="${ad}"]`);
                if (alan && !alan.value && oneri > 0) {
                    alan.value = deger;
                }
            });
            return true;
        };
        window.userProductPriceAlert(dugme.getAttribute('data-tb-pd-fa'));
        /* Pencere platformdan sonradan gelir: sayfaya eklendiği an doldurulur, 6 saniyede gelmezse beklenmez */
        if (doldur()) {
            return;
        }
        const gozcu = new MutationObserver(() => {
            if (doldur()) {
                gozcu.disconnect();
            }
        });
        gozcu.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => { gozcu.disconnect(); }, 6000);
    }

    /* ---------- Kargo bedava adımı ve sepet basamakları: sepetteki öteki ürünler + bu ürün
       (tbSepetMatrah ile aynı kural). Adet, kademe ya da varyant fiyatı değişince yeniden hesaplanır (#205) ---------- */
    function ukKur() {
        const urun = document.querySelector('.tb-pd');
        const alan = document.querySelector('[data-tb-pd-tes]');
        const adim = document.querySelector('[data-tb-pd-uk]');
        if (!urun || !alan || !adim) {
            return;
        }
        const girdi = urun.querySelector('.tb-pd-al .tb-pd-ad .form-control');
        const fiyat = urun.querySelector('.tb-pd-fk .sale-variant-price');
        const esik = Number.parseFloat(alan.getAttribute('data-limit')) || 0;
        const taban = Number.parseFloat(alan.getAttribute('data-birim')) || 0;
        if (!girdi || !fiyat || !esik || !taban) {
            return;
        }
        const bas = adim.querySelector('[data-tb-pd-uk-b]');
        const mesaj = adim.querySelector('[data-tb-pd-uk-m]');
        const cubuk = adim.querySelector('[data-tb-pd-uk-bar]');
        const kamyon = adim.querySelector('[data-tb-pd-uk-k]');
        const hizli = adim.querySelector('[data-tb-pd-uk-h]');
        const bedava = alan.getAttribute('data-bedava') === '1';
        const stok = Number.parseFloat(alan.getAttribute('data-stok')) || 0;
        const bitis = new Date(alan.getAttribute('data-bitis')).getTime();
        let sepetAdet = Number.parseFloat(alan.getAttribute('data-sepet-adet')) || 0;
        const ilkFiyat = sayi(fiyat.textContent);
        let seviye = null;
        const tml = adim.querySelector('[data-tb-pd-tml]');
        /* "Birlikte iyi gider" satırları (_birlikte.twig); orada duran ürün kargo tamamlama listesinde yinelenmez */
        const birlikte = hepsi('.tb-pd-br-k').map((k) => ({ oge: k, id: k.getAttribute('data-id'), tutar: sayi(k.getAttribute('data-f')), sepette: k.getAttribute('data-s') === '1' }));
        const adaylar = tml ? hepsi('.tb-pd-tml-k', tml).filter((k) => !birlikte.some((c) => c.id === k.getAttribute('data-id'))).map((k) => ({ oge: k, id: k.getAttribute('data-id'), tutar: sayi(k.getAttribute('data-f')), yakin: k.getAttribute('data-y') === '1', eklendi: false })).filter((k) => k.tutar > 0).sort((a, b) => a.tutar - b.tutar) : [];

        function sayi(metin) {
            return Number.parseFloat(String(metin).replace(/[^\d,]/g, '').replace(',', '.')) || 0;
        }
        function ciftler(ad) {
            return (alan.getAttribute(ad) || '').split(',').map((p) => p.split(':').map(Number.parseFloat)).filter((k) => k[0] > 0 && k[1] > 0);
        }
        const basamaklar = ciftler('data-kademe');
        /* Farklı ürün indirimi ("adet:yüzde"): platform kargo eşiğine ve basamağa bu indirimden sonraki tutarla bakar */
        const farkli = ciftler('data-farkli')[0] || [0, 0];
        let otekiKalem = (alan.getAttribute('data-tb-kalem') || '').split('|').filter(Boolean).length;
        function pay(n) {
            return surer() && farkli[0] && otekiKalem + (n > 0 ? 1 : 0) >= farkli[0] ? 1 - farkli[1] / 100 : 1;
        }
        /* Eksik tutar, ürün fiyatı olarak (indirim payı içinde) */
        function eklenecek(hedefTutar, tutar, oran) {
            return Math.max(0, Math.ceil((hedefTutar - tutar) / oran * 100 - 0.0001) / 100);
        }

        /* Kampanya bitince basamak ve yüzde kendiliğinden kalkar */
        function surer() {
            return Date.now() < bitis;
        }
        alan.setAttribute('data-tb-brut', (alan.getAttribute('data-tb-kalem') || '').split('|').reduce((t, p) => t + sayi(p.split(':')[1] || 0), 0));
        let oteki = surer() ? window.tbSepetMatrah(alan) : Number.parseFloat(alan.getAttribute('data-tb-brut'));

        function net(n) {
            /* Varyantlı üründe seçilen varyantın fiyatı alınır */
            const birim = !ilkFiyat ? taban : taban * sayi(fiyat.textContent) / ilkFiyat;
            return Math.round(birim * n * 100) / 100;
        }
        function yaz(oge, metin) {
            if (oge.getAttribute('data-h') !== metin) {
                oge.setAttribute('data-h', metin);
                oge.innerHTML = metin;
            }
        }

        /* Eksik tutarı tek başına kapatan en ucuz 4 ürün: önce aynı kullanım alanından (data-y), sonra Her Eve Lazım; yetmezse aynı sırayla
           altındaki en yakınlar. Sepete eklenen kart tikli kalır */
        function tamamla(tutar, metin) {
            if (!tml) {
                return;
            }
            const bos = adaylar.filter((k) => !k.eklendi);
            const alanOnce = (l) => [...l.filter((k) => k.yakin), ...l.filter((k) => !k.yakin)];
            const yeten = alanOnce(bos.filter((k) => k.tutar >= tutar));
            const az = alanOnce(bos.filter((k) => k.tutar < tutar).reverse());
            const secilen = tutar > 0 ? [...yeten, ...az].slice(0, 4) : [];
            tml.hidden = !secilen.length;
            tml.querySelector('[data-tb-pd-tml-b]').textContent = metin;
            adaylar.forEach((k) => {
                const sira = secilen.indexOf(k);
                k.oge.hidden = sira < 0 && !k.eklendi;
                k.oge.style.order = sira;
            });
        }
        adaylar.forEach((k) => {
            k.oge.querySelector('button').addEventListener('click', () => {
                if (!k.eklendi) {
                    addCart(k.id, 'product', { quantity: 1 });
                }
            });
        });
        /* "Birlikte iyi gider": iki ürünün toplamı ve birlikte alınca kazanılan kargo ya da basamak indirimi. Ana ürün sepetteyse düğme yalnız
           yanındaki ürünü ekler; yanındaki ürün sepetteyse "Sepetinde" yazar */
        function birlikteYaz(adet, toplam, indirim, tamam) {
            birlikte.forEach((k) => {
                const { sepette } = k;
                const anaVar = sepetAdet > 0;
                const kalem = (sepetAdet > 0 || adet > 0 ? 1 : 0) + (sepette ? 0 : 1);
                const oran = surer() && farkli[0] && otekiKalem + kalem >= farkli[0] ? 1 - farkli[1] / 100 : 1;
                const yeni = Math.round((oteki + net(sepetAdet + (anaVar && adet === 1 ? 0 : adet)) + k.tutar) * oran * 100) / 100;
                const yeniIndirim = (surer() ? basamaklar : []).reduce((o, b) => yeni >= b[0] ? b[1] : o, 0);
                const kazanc = !tamam && yeni >= esik ? '<b>Kargo bedava</b>' : yeniIndirim > indirim ? `<b>${yeniIndirim} TL indirim</b>` : '';
                const iki = k.oge.querySelector('[data-tb-pd-br-iki]');
                const ad = k.oge.querySelector('.tb-pd-br-m a').textContent.trim();
                iki.hidden = sepette || anaVar;
                yaz(iki, adet > 1 ? `${adet + 1} ürünü ekle` : 'İkisini ekle');
                iki.setAttribute('aria-label', adet > 1 ? `Bu üründen ${adet} adet ve ${ad}: birlikte sepete ekle` : `Bu ürün ve ${ad}: ikisini birlikte sepete ekle`);
                k.oge.querySelector('[data-tb-pd-br-tek]').hidden = sepette || !anaVar;
                k.oge.querySelector('[data-tb-pd-br-ok]').hidden = !sepette;
                yaz(k.oge.querySelector('[data-tb-pd-br-t]'), sepette ? '' : anaVar ? kazanc : `Toplam ${tl(net(adet) + k.tutar)}${kazanc}`);
            });
        }
        birlikte.forEach((k) => {
            hepsi('button', k.oge).forEach((b) => {
                b.addEventListener('click', () => { tbOzellik('birlikte_ekle', { tur: b.hasAttribute('data-tb-pd-br-iki') ? 'ikisi' : 'tek' }); });
            });
        });

        function guncelle() {
            const adet = Math.max(1, Number.parseInt(girdi.value, 10) || 1);
            /* Ürün zaten sepetteyse ve adet seçilmediyse sepetin bugünkü tutarı yazılır (küçük sepetle aynı söz) */
            const ek = sepetAdet > 0 && adet === 1 ? 0 : adet;
            const oran = pay(sepetAdet + ek);
            const toplam = Math.round((oteki + net(sepetAdet + ek)) * oran * 100) / 100;
            const eksik = bedava ? 0 : eklenecek(esik, toplam, oran);
            const tamam = eksik === 0;
            const liste = surer() ? basamaklar : [];
            const indirim = liste.reduce((o, k) => toplam >= k[0] ? k[1] : o, 0);
            const sira = liste.find((k) => toplam < k[0]);
            const hedef = tamam ? (sira ? sira[0] : toplam) : esik;
            const yuzde = Math.min(100, Math.round(toplam / hedef * 1000) / 10);
            const esikYazi = `${alan.getAttribute('data-limit-str')} TL ve üzeri siparişte`;
            const yeniSeviye = (tamam ? 1 : 0) + indirim;
            yaz(bas, tamam ? `<em>Kargo bedava${indirim ? ` + ${indirim} TL indirim` : ''}</em>` : `<em>${tl(eksik)}</em> daha ekle, kargo bedava`);
            yaz(mesaj, !tamam ? (oteki || sepetAdet ? `${(ek ? 'Sepetinle birlikte · ' : 'Sepetindeki tutara göre · ') + alan.getAttribute('data-limit-str')} TL ve üzeri` : esikYazi)
                : (sira ? `<b>${tl(eklenecek(sira[0], toplam, oran))}</b> daha ekle, ${sira[1]} TL indirim kazan`
                    : (liste.length ? 'En yüksek sepet indirimine ulaştın' : (bedava ? 'Bu üründe kargo ücretsiz' : esikYazi))));
            adim.classList.toggle('is-tamam', tamam);
            birlikteYaz(adet, toplam, indirim, tamam);
            tamamla(tamam ? (sira ? eklenecek(sira[0], toplam, oran) : 0) : eksik, tamam && sira ? `${sira[1]} TL indirimi tamamlayan ürünler` : 'Kargoyu tamamlayan ürünler');
            cubuk.style.width = `${yuzde}%`;
            kamyon.style.left = `clamp(13px, ${yuzde}%, calc(100% - 13px))`;

            /* Kargoyu bedava yapan en küçük adet: en çok 6, stoktan fazla olamaz */
            let k = ek + 1;
            while (k <= 6 && (oteki + net(sepetAdet + k)) * pay(sepetAdet + k) < esik) {
                k++;
            }
            hizli.hidden = tamam || k === adet || k > 6 || k > stok - sepetAdet;
            if (!hizli.hidden) {
                hizli.setAttribute('data-adet', k);
                yaz(hizli, `<span>+${k - ek}</span>${k} adet ${sepetAdet ? 'daha ' : ''}al: kargo bedava`);
            }
            if (seviye !== null && yeniSeviye > seviye) {
                kutla(adim);
            }
            seviye = yeniSeviye;
        }

        function kutla(kok) {
            if (!kok.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                return;
            }
            for (let i = 0; i < 16; i++) {
                ((sira) => {
                    const p = document.createElement('i');
                    const aci = sira / 16 * Math.PI * 2;
                    const uzak = 34 + sira % 3 * 12;
                    p.className = 'tb-pd-zc-knf';
                    kok.appendChild(p);
                    p.animate([
                        { transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 },
                        { transform: `translate(${Math.cos(aci) * uzak}px, ${Math.sin(aci) * uzak - 6}px) rotate(${sira * 40}deg)`, opacity: 1, offset: .6 },
                        { transform: `translate(${Math.cos(aci) * uzak * 1.1}px, ${Math.sin(aci) * uzak + 16}px) rotate(${sira * 70}deg) scale(.5)`, opacity: 0 }
                    ], { duration: 900, easing: 'cubic-bezier(.15, .8, .4, 1)' }).onfinish = () => { p.remove(); };
                })(i);
            }
        }

        /* Gerçek adet kutusunu doldurur; kademe kartı, fiyat ve sabit çubuk aynı olayı dinler. Sepete eklemez. */
        hizli.addEventListener('click', () => {
            girdi.value = hizli.getAttribute('data-adet');
            girdi.dispatchEvent(new Event('change', { bubbles: true }));
        });
        /* Sepet değişince (bu ürün, raflardaki başka ürün ya da küçük sepetten silme) sepetteki adet ve öteki tutar yenilenir */
        window.addEventListener('tb-sepet-adet', (olay) => {
            const mini = document.querySelector('[data-tb-matrah]');
            sepetAdet = olay.detail.adet;
            birlikte.forEach((k) => { k.sepette = !!document.querySelector(`.tb-mini-u[data-urun-id="${k.id}"]`); });
            adaylar.forEach((k) => {
                k.eklendi = !!document.querySelector(`.tb-mini-u[data-urun-id="${k.id}"]`);
                k.oge.classList.toggle('is-ok', k.eklendi);
            });
            if (mini) {
                oteki = Math.max(0, window.tbSepetMatrah(mini) - net(sepetAdet));
                otekiKalem = (mini.getAttribute('data-tb-kalem') || '').split('|').filter(Boolean).length - (sepetAdet > 0 ? 1 : 0);
            } else if (olay.detail.bos) {
                oteki = 0;
                otekiKalem = 0;
            }
            guncelle();
        });
        girdi.addEventListener('input', guncelle);
        girdi.addEventListener('change', guncelle);
        /* Platform adet düğmesinin tıklamasını üst öğelere geçirmiyor; olay düğmenin kendisinden dinlenir (28 Ara 2026) */
        hepsi('.btn-minus, .btn-plus', girdi.parentNode).forEach((b) => {
            b.addEventListener('click', () => {
                setTimeout(guncelle, 0);
            });
        });
        new MutationObserver(guncelle).observe(fiyat, { childList: true, characterData: true, subtree: true });
        guncelle();
    }


    /* ---------- Ürün bilgileri bağlantı çubuğu (tilbev20 düzeni): grup Blok Yönetimi'nde Sütun, modül adları bölüm başlığı;
       çubuk bu başlıklardan kurulur, kaydırınca etkin bölüm işaretlenir, Değerlendirmeler sayısı rozet ---------- */
    function bolumCubugu() {
        const grup = document.querySelector('.product-details-tab-product-details-tab-colorful');
        if (!grup) {
            return;
        }
        const bolumler = hepsi('.p-g-mod.tb-pd-bolum', grup);
        if (bolumler.length < 2) {
            return;
        }
        const nav = document.createElement('nav');
        const ic = document.createElement('div');
        const baglar = [];
        let bekle = 0;
        nav.className = 'tb-pd-nv';
        nav.setAttribute('aria-label', 'Ürün bilgileri');
        ic.className = 'tb-pd-nv-i';
        nav.appendChild(ic);
        bolumler.forEach((b, i) => {
            const bas = b.querySelector('.p-g-m-h-i-title');
            if (!bas) {
                return;
            }
            if (!b.id) {
                b.id = `tb-bolum-${i + 1}`;
            }
            const a = document.createElement('a');
            a.href = `#${b.id}`;
            a.textContent = bas.textContent.trim();
            const say = b.querySelector('.product-comment-list-v2 .score .count');
            const n = say ? Number.parseInt(say.textContent, 10) : 0;
            if (n > 0) {
                const r = document.createElement('b');
                r.textContent = n;
                a.appendChild(r);
            }
            ic.appendChild(a);
            baglar.push([a, b]);
        });
        const govde = grup.querySelector('.pattern-group-body') || grup;
        govde.insertBefore(nav, govde.firstChild);

        function isaretle() {
            const sinir = nav.getBoundingClientRect().bottom + 40;
            let etkin = baglar[0];
            baglar.forEach((c) => {
                if (c[1].getBoundingClientRect().top <= sinir) {
                    etkin = c;
                }
            });
            if (etkin[0].classList.contains('is-on')) {
                return;
            }
            baglar.forEach((c) => {
                c[0].classList.toggle('is-on', c === etkin);
            });
            /* Telefonda etkin sekme şeridin dışında kalmasın */
            [nav, ic].forEach((serit) => {
                if (serit.scrollWidth > serit.clientWidth) {
                    serit.scrollTo({ left: etkin[0].offsetLeft - (serit.clientWidth - etkin[0].offsetWidth) / 2, behavior: 'smooth' });
                }
            });
        }

        window.addEventListener('scroll', () => {
            cancelAnimationFrame(bekle);
            bekle = requestAnimationFrame(isaretle);
        }, { passive: true });
        isaretle();
    }

    /* ---------- Değerlendirmeler süzgeci: Tümü / Fotoğraflı / yıldıza göre (puan dağılımı satırları da süzer);
       "Daha fazla yorum" ile gelen yorumlar da sayılır ---------- */
    function yorumSuzgec() {
        const kok = document.querySelector('.p-g-mod-t-51 .product-comment-list-v2');
        const liste = kok && kok.querySelector(':scope > .comments');
        if (!kok) {
            return;
        }
        const kural = document.querySelector('.tb-yz-kural');
        if (kural) {
            kok.insertBefore(kural, kok.querySelector(':scope > hr'));
        }
        /* Yorumlar platformda sayfa açıldıktan sonra yüklenir: ilk yorum gelince bir kez kurulur */
        if (!liste || !liste.querySelector('.item')) {
            const gozcu = new MutationObserver(() => {
                const l = kok.querySelector(':scope > .comments');
                if (l?.querySelector('.item')) {
                    gozcu.disconnect();
                    yorumSuzgec();
                }
            });
            gozcu.observe(kok, { childList: true, subtree: true });
            return;
        }
        let secim = 'hepsi';
        const cubuk = document.createElement('div');
        const bos = document.createElement('p');
        const satirlar = hepsi('.summary .item', kok);
        cubuk.className = 'tb-yz-sz';
        cubuk.setAttribute('role', 'group');
        cubuk.setAttribute('aria-label', 'Yorumları süz');
        bos.className = 'tb-yz-bos';
        bos.hidden = true;
        bos.textContent = 'Bu seçime uyan yorum yok.';

        /* Platformun küçük yorum görselleri beyaz kenar boşluğuyla gelir: aynı dosyanın kenarsız ölçüsü kullanılır (adres kalıbı sayfadaki
           müşteri fotoğraflarından okunur) */
        const ornek = document.querySelector('.tb-pd-mf-l a[href], .tb-pd-sev-f img');
        const olcu = ornek ? String(ornek.href || ornek.src).split('/')[5] : '';

        function gorselDuzelt() {
            hepsi('.comment-photos img, .comments .images img', kok).forEach((g) => {
                const bag = g.closest('a');
                if (bag) {
                    bag.setAttribute('aria-label', 'Müşteri fotoğrafını büyüt');
                }
                const p = g.src.split('/');
                if (olcu && p.length === 8 && p[5] !== olcu) {
                    p[5] = olcu;
                    g.src = p.join('/');
                }
            });
        }

        const toplam = kok.querySelector('.score .total');
        if (toplam) {
            toplam.textContent = toplam.textContent.trim().replace('.', ',');
        }

        function puan(it) {
            return String(it.querySelectorAll('.customer .stars i.fill').length);
        }

        function ciz() {
            gorselDuzelt();
            const ogeler = hepsi('.item', liste);
            /* Devamı yüklenmemiş yorum varsa "Tümü" platformun yıldız dağılımındaki toplamı yazar, yüklenen kadarını değil */
            const genel = satirlar.reduce((t, s) => t + (Number.parseInt((s.textContent.match(/\((\d+)\)/) || [])[1], 10) || 0), 0);
            const say = { hepsi: Math.max(genel, ogeler.length), foto: 0, 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
            let gorunen = 0;
            ogeler.forEach((it) => {
                if (it.querySelector('.images .image')) {
                    say.foto += 1;
                }
                if (say[puan(it)] !== undefined) {
                    say[puan(it)] += 1;
                }
            });
            /* Yıldız sayısı da platformun dağılımından gelir. Fotoğraflı toplamı platform vermez: hepsi yüklenmeden sayı yazılmaz */
            satirlar.forEach((s, i) => {
                say[5 - i] = Math.max(say[5 - i], Number.parseInt((s.textContent.match(/\((\d+)\)/) || [])[1], 10) || 0);
            });
            const eksik = ogeler.length < say.hepsi;
            cubuk.innerHTML = [['hepsi', 'Tümü'], ['foto', 'Fotoğraflı'], ['5', '5 yıldız'], ['4', '4 yıldız'], ['3', '3 yıldız'], ['2', '2 yıldız'], ['1', '1 yıldız']]
                .filter((d) => d[0] === 'hepsi' || say[d[0]] > 0)
                .map((d) => {
                    const on = d[0] === secim;
                    return `<button type="button" data-s="${d[0]}" aria-pressed="${on}"${on ? ' class="is-on"' : ''}>${d[1]}${d[0] === 'foto' && eksik ? '' : ` <small>${say[d[0]]}</small>`}</button>`;
                }).join('');
            ogeler.forEach((it) => {
                const uyar = secim === 'hepsi' || (secim === 'foto' ? !!it.querySelector('.images .image') : puan(it) === secim);
                it.hidden = !uyar;
                if (uyar) {
                    gorunen += 1;
                }
            });
            bos.hidden = gorunen > 0;
            satirlar.forEach((s, i) => {
                s.classList.toggle('is-on', String(5 - i) === secim);
            });
        }

        function sec(deger) {
            secim = secim === deger ? 'hepsi' : deger;
            ciz();
        }

        liste.parentNode.insertBefore(cubuk, liste);
        liste.parentNode.insertBefore(bos, liste);
        cubuk.addEventListener('click', (olay) => {
            const d = olay.target.closest('button[data-s]');
            if (d) {
                secim = d.getAttribute('data-s');
                ciz();
            }
        });
        satirlar.forEach((s, i) => {
            s.setAttribute('role', 'button');
            s.setAttribute('tabindex', '0');
            s.setAttribute('aria-label', `${5 - i} yıldızlı yorumları göster`);
            s.addEventListener('click', () => {
                sec(String(5 - i));
            });
            s.addEventListener('keydown', (olay) => {
                if (olay.key === 'Enter' || olay.key === ' ') {
                    olay.preventDefault();
                    sec(String(5 - i));
                }
            });
        });
        new MutationObserver(ciz).observe(liste, { childList: true });
        ciz();
    }

    /* ---------- Hazır sorular: cevap düğmelerin altında tek satır açılır; ikinci dokunuş kapatır ---------- */
    function soruKur(alan) {
        const cevap = alan.querySelector('p');
        const dugmeler = hepsi('button[data-c]', alan);
        /* Sığmazsa tek satırda kayar; sağdaki ok devamını gösterir (Bünyamin 22 Ara 19:02) */
        const serit = alan.querySelector('.tb-pd-sr-l');
        const ok = alan.querySelector('[data-tb-pd-sr-ok]');
        function okDurum() {
            ok.hidden = serit.scrollLeft + serit.clientWidth > serit.scrollWidth - 4;
        }
        ok.addEventListener('click', () => {
            serit.scrollBy({ left: serit.clientWidth * .6, behavior: 'smooth' });
        });
        serit.addEventListener('scroll', okDurum, { passive: true });
        new ResizeObserver(okDurum).observe(serit);
        dugmeler.forEach((d) => {
            d.addEventListener('click', () => {
                const acik = d.getAttribute('aria-expanded') === 'true';
                dugmeler.forEach((x) => {
                    x.setAttribute('aria-expanded', x === d && !acik ? 'true' : 'false');
                });
                cevap.textContent = d.getAttribute('data-c');
                if (d.getAttribute('data-l')) {
                    cevap.insertAdjacentHTML('beforeend', ' <a></a>');
                    cevap.lastChild.textContent = d.getAttribute('data-l');
                    cevap.lastChild.href = d.getAttribute('data-u');
                    if (d.getAttribute('data-u').charAt(0) !== '#') {
                        cevap.lastChild.target = '_blank';
                    }
                }
                cevap.hidden = acik;
            });
        });
    }

    /* ---------- Ürün güvenliği penceresi (detay_aciklama.twig [data-tb-gv]): tarayıcının dialog öğesi; Esc ve boşluğa dokunma kapatır ---------- */
    function guvenlikKur() {
        const pencere = document.querySelector('[data-tb-gv]');
        const ac = document.querySelector('[data-tb-gv-ac]');
        if (!pencere || !ac) {
            return;
        }
        ac.addEventListener('click', () => {
            pencere.showModal();
        });
        pencere.addEventListener('click', (olay) => {
            const s = olay.target.closest('[data-tb-gv-s]');
            if (olay.target === pencere || olay.target.closest('[data-tb-gv-kapat]')) {
                pencere.close();
            } else if (s) {
                hepsi('[data-tb-gv-s]', pencere).forEach((x) => {
                    x.setAttribute('aria-pressed', x === s ? 'true' : 'false');
                });
                hepsi('[data-tb-gv-p]', pencere).forEach((p) => {
                    p.hidden = p.getAttribute('data-tb-gv-p') !== s.getAttribute('data-tb-gv-s');
                });
            }
        });
    }

    /* Platform parçaları: pencereler Esc ile de kapanır, telefonda yana kayan taksit tabloları klavyeyle gezilir, yorum düğmesinin yazısı düzelir */
    function platformDuzelt() {
        jQuery(document).on('show.bs.modal', '.native-modal', function () {
            const pencere = jQuery(this).data('bs.modal');
            if (pencere?._config) {
                pencere._config.keyboard = true;
            }
        });
        const taksit = document.querySelector('.product-installments > .row');
        if (taksit && taksit.scrollWidth > taksit.clientWidth) {
            taksit.tabIndex = 0;
            taksit.setAttribute('role', 'region');
            taksit.setAttribute('aria-label', 'Kartlara göre taksit seçenekleri');
        }
        const dugme = document.querySelector('.p-g-mod-t-51 .show-more button');
        if (dugme) {
            dugme.textContent = 'Daha fazla yorum göster';
        }
    }

    function baslat() {
        const urun = document.querySelector('.tb-pd');
        if (!urun) {
            return;
        }
        hepsi('[data-tb-pd-gal]', urun).forEach(galeriKur);
        hepsi('[data-tb-pd-bitis]', urun).forEach(firsatSayaci);
        hepsi('[data-tb-pd-tes]', urun).forEach(teslimatKur);
        stokSiniri(urun);
        hepsi('[data-tb-pd-ss]', urun).forEach(sabitCubuk);
        /* Platformun sekmeli grubu (Blok Yönetimi) tüm sekmeleri aria-selected="true" basıyor: ilk durum açık sekmeye göre
           düzeltilir, sonrasını Bootstrap'in sekme geçişi yönetir (#189) */
        hepsi('.p-g-t-nav [role="tab"]', document).forEach((s) => {
            s.setAttribute('aria-selected', s.classList.contains('active') ? 'true' : 'false');
        });
        hepsi('[data-tb-pd-dusuk]', urun).forEach(enDusukRozeti);
        bolumCubugu();
        ukKur();
        hepsi('[data-tb-pd-spt]', urun).forEach(sepetteKur);
        hepsi('[data-tb-pd-sr]', urun).forEach(soruKur);
        guvenlikKur();
        yorumSuzgec();
        platformDuzelt();
        /* Set seçeneği (_paket.twig): açık paket sağda kalıyorsa görünür yere kayar */
        hepsi('[data-tb-pd-st] a.is-on', urun).forEach((a) => {
            a.parentNode.scrollLeft = a.offsetLeft - (a.parentNode.clientWidth - a.offsetWidth) / 2;
        });
        hepsi('[data-tb-pd-st] a:not(.is-on)', urun).forEach((a) => {
            a.addEventListener('click', () => { tbOzellik('paket_secimi', { adet: Number(a.getAttribute('data-adet')) }); });
        });
        document.addEventListener('click', tiklama);
    }

    /* Açık ürün, sayfadaki ürün vitrinlerinde gösterilmez. Vitrin tipinde (T55) hariç tutma ayarı yok; kart, platform kaydırıcıyı
       kurmadan önce ($(…) ile sonradan kuruyor) listeden çıkarılır */
    (() => {
        const acik = document.querySelector('.tb-pd');
        if (acik) {
            hepsi(`.pattern-group .owl-carousel-item [data-favourite-product-id="${acik.getAttribute('data-product-id')}"]`).forEach((k) => {
                k.closest('.owl-carousel-item').remove();
            });
        }
    })();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', baslat);
    } else {
        baslat();
    }
})();