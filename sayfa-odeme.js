/* Yalnız kendi sayfasında yüklenir (sablon.twig ▸ tbBetikler · 24 Ara 2026); ortak işlevler assets/scripts.js içindedir ve önce gelir. */
/* ==========================================================================
   SEPET (Faz 6 · 21 Ara 2026) — moduller/sepet/*.twig davranışı (tilbev20 tb-sepet.js akışı)
   Yenilemeden güncelleme (tazele), silinen ürünü geri alma, kaydırarak sil, değişen satırın vurgusu,
   paylaş, iki dokunuşla boşalt, telefonda özet aç/kapat, öneri sekmeleri. Tutarları platform hesaplar;
   kazanç çubuğu sunucuda çizilir (_kazanc_yolu.twig), kargo günü ve sayaç HEADER bölümündeki teslimatYolu() işidir.
   ========================================================================== */
(() => {
    'use strict';

    let kok = document.querySelector('[data-tb-sp]');
    let ozet = document.querySelector('[data-tb-sp-ozet]');
    if (!kok && !ozet) {
        return;
    }
    const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let satirlar = [];

    function oku(ad) {
        try {
            const d = sessionStorage.getItem(ad);
            return d ? JSON.parse(d) : null;
        } catch {
            return null;
        }
    }

    function yaz(ad, deger) {
        try {
            if (deger === null) {
                sessionStorage.removeItem(ad);
            } else {
                sessionStorage.setItem(ad, JSON.stringify(deger));
            }
        } catch { /* gizli sekme: bildirim gösterilmez, işlem yine yapılır */ }
    }

    function tl(n) {
        return `${n.toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} TL`;
    }

    function titret() {
        if (navigator.vibrate && !azHareket) {
            navigator.vibrate(12);
        }
    }

    /* ---------- Boşalt: her yenilemede sıradaki ürünü çıkarır (removeCart sayfayı yeniler) ---------- */
    const bosalt = oku('tbSpBosalt');
    if (bosalt?.length) {
        let sira = null;
        while (bosalt.length && !sira) {
            const id = bosalt.shift();
            sira = kok?.querySelector(`[data-cart-product-id="${id}"]`) ? id : null;
        }
        yaz('tbSpBosalt', bosalt.length ? bosalt : null);
        if (sira && typeof window.removeCart === 'function') {
            window.removeCart(sira, 'refresh-page');
            return;
        }
        yaz('tbSpBosalt', null);
    }

    /* ---------- Yenilemeden güncelleme: adet, silme, kod ve öneriden ekleme sonrası sepet sayfası arka planda okunur,
       değişen parçalar yerine konur. Tutarların hepsi yine sunucudan gelir; okunamazsa sayfa yenilenir ---------- */
    const PARCALAR = ['.tb-sp', '.tb-spo', '.tb-sp-kod', '.tb-sp-onay'];
    let istek = 0;

    function sayi(oge) {
        const yazi = oge?.firstChild ? oge.firstChild.textContent : '';
        return Number.parseFloat(yazi.replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
    }

    /* Tutar eskiden yeniye sayarak gelir; son kare platformun yazdığı metnin kendisidir */
    function sayarak(oge, eski) {
        const dugum = oge && oge.firstChild;
        const yeni = sayi(oge);
        if (!dugum || !eski || eski === yeni || azHareket) {
            return;
        }
        const son = dugum.textContent;
        const bas = performance.now();
        (function kare(an) {
            const o = Math.min(1, Math.max(0, (an - bas) / 450));
            dugum.textContent = o === 1 ? son : `${(eski + (yeni - eski) * (1 - Math.pow(1 - o, 3))).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
            if (o < 1) {
                requestAnimationFrame(kare);
            }
        })(bas);
    }

    async function tazele() {
        const no = ++istek;
        ozet.classList.add('is-tazele');
        try {
            const yanit = await tbGetir(location.href, { credentials: 'same-origin' });
            if (!yanit.ok) {
                throw new Error(yanit.status);
            }
            const html = await yanit.text();
            if (no === istek) {
                yerlestir(html);
            }
        } catch {
            location.reload();
        }
    }

    function yerlestir(html) {
        const belge = new DOMParser().parseFromString(html, 'text/html');
        if (!belge.querySelector('[data-tb-sp]') || !belge.querySelector('[data-tb-sp-ozet]')) {
            location.reload();
            return;
        }
        const tutarlar = ['.tb-spo-t strong', '.tb-sp-onay-t strong'];
        const eski = tutarlar.map((x) => sayi(document.querySelector(x)));
        const basamak = document.querySelectorAll('.tb-ky-l .is-on').length;
        let sekme = document.querySelector('[data-tb-so-sek].is-on');
        const ozetAcik = document.querySelector('[data-tb-sp-onay-oz]:not([hidden])');

        /* Yüklü görseller yeniden indirilmez; kalanlar tarayıcının kendi tembel yüklemesiyle gelir */
        [...belge.querySelectorAll('.tb-sp img[data-src]')].forEach((g) => {
            g.setAttribute('loading', 'lazy');
            g.src = g.getAttribute('data-src');
            g.removeAttribute('data-src');
        });
        [...belge.querySelectorAll('[data-cart-product-id]')].forEach((y) => {
            const e = kok.querySelector(`[data-cart-product-id="${y.getAttribute('data-cart-product-id')}"] .tb-sp-u-g`);
            if (e) {
                y.querySelector('.tb-sp-u-g').replaceWith(e);
            }
        });
        /* Satır tutarları da sayarak güncellenir */
        const eskiSatir = {};
        satirlar.forEach((s) => {
            eskiSatir[s.getAttribute('data-cart-product-id')] = sayi(s.querySelector('.tb-sp-u-f strong'));
        });
        PARCALAR.forEach((x) => {
            const e = document.querySelector(x);
            const y = belge.querySelector(x);
            if (e && y) {
                e.replaceWith(y);
            }
        });
        /* Kod uygulanınca kutunun modülü sunucuda hiç basılmaz; kaldırılınca geri gelmesi için gizlenir */
        const kod = document.querySelector('.tb-sp-kod');
        if (kod) {
            kod.hidden = !belge.querySelector('.tb-sp-kod') && !!document.querySelector('.tb-spo .is-kod');
        }

        bagla();
        window.tbTeslimatYolu();
        tutarlar.forEach((x, i) => { sayarak(document.querySelector(x), eski[i]); });
        satirlar.forEach((s) => {
            sayarak(s.querySelector('.tb-sp-u-f strong'), eskiSatir[s.getAttribute('data-cart-product-id')]);
        });
        if (sekme) {
            sekme = document.querySelector(`[data-tb-so-sek="${sekme.getAttribute('data-tb-so-sek')}"]`);
            if (sekme) {
                sekme.click();
            }
        }
        if (ozetAcik) {
            document.querySelector('[data-tb-sp-onay-t]').click();
        }
        /* Yeni bir basamak geçildiyse bir kez kutlanır */
        const gecilen = document.querySelectorAll('.tb-ky-l .is-on');
        if (gecilen.length > basamak) {
            gecilen[gecilen.length - 1].classList.add('is-kutla');
            titret();
        }
    }

    /* ---------- Hızlı bakış: satır görseline dokununca ürün sayfasına gitmeden büyük görsel ---------- */
    document.addEventListener('click', (olay) => {
        const g = olay.target.closest ? olay.target.closest('.tb-sp-u-g') : null;
        const s = g && g.closest('.tb-sp-u');
        const kaynak = s && s.getAttribute('data-tb-sp-gorsel');
        if (!kaynak || olay.ctrlKey || olay.metaKey || olay.shiftKey) {
            return;
        }
        olay.preventDefault();
        const p = document.createElement('div');
        p.className = 'tb-sp-bak';
        p.setAttribute('role', 'dialog');
        p.setAttribute('aria-modal', 'true');
        p.setAttribute('aria-label', s.getAttribute('data-tb-sp-ad'));
        p.innerHTML = '<div class="tb-sp-bak-k"><button type="button" class="tb-sp-bak-x" aria-label="Kapat">×</button><img alt=""><p></p><a>Ürünü incele</a></div>';
        p.querySelector('img').src = kaynak;
        p.querySelector('img').alt = s.getAttribute('data-tb-sp-ad');
        p.querySelector('p').textContent = s.getAttribute('data-tb-sp-ad');
        p.querySelector('a').href = s.getAttribute('data-tb-sp-link');
        const tus = (o) => {
            if (o.key === 'Escape') {
                kapat();
            }
        };
        const kapat = () => {
            document.removeEventListener('keydown', tus);
            p.remove();
        };
        p.addEventListener('click', (o) => {
            if (o.target === p || o.target.closest('.tb-sp-bak-x')) {
                kapat();
            }
        });
        document.addEventListener('keydown', tus);
        document.body.appendChild(p);
        p.querySelector('.tb-sp-bak-x').focus();
    });

    document.addEventListener('cart_updated', () => {
        if (oku('tbSpBosalt')) {
            return;
        }
        setTimeout(() => {
            if (typeof window.hideBaseLoader === 'function') {
                window.hideBaseLoader();
            }
        }, 0);
        tazele();
    });
    /* Bu sayfada eklenen ürün listede görünür; küçük sepet açılmaz, yalnız içi yenilenir */
    document.addEventListener('add_to_cart', () => {
        window.tbSepeteEklendi = () => { window.fetchCartAjax(); };
    });
    window.addEventListener('pageshow', () => {
        const gec = document.querySelector('.tb-sp-cta');
        if (gec) {
            gec.classList.remove('is-gidiyor');
        }
    });

    /* Parçalar her yenilendiğinde olaylar yeniden bağlanır */
    function bagla() {
        kok = document.querySelector('[data-tb-sp]');
        ozet = document.querySelector('[data-tb-sp-ozet]');
        satirlar = kok ? [...kok.querySelectorAll('[data-cart-product-id]')] : [];

        /* ---------- Silinen ürün bildirimi: seçeneksiz ürün aynı adetle geri eklenir, seçenekli ürünün sayfası açılır ---------- */
        const geri = kok && kok.querySelector('[data-tb-sp-geri]');
        const silinen = oku('tbSpSilinen');
        if (geri && silinen?.ad && !kok.querySelector(`[data-tb-sp-urun="${silinen.urun}"]`)) {
            yaz('tbSpSilinen', null);
            const geriAl = geri.querySelector('[data-tb-sp-geri-al]');
            const incele = geri.querySelector('[data-tb-sp-geri-b]');
            geri.querySelector('[data-tb-sp-geri-m]').textContent = `“${silinen.ad}” ${silinen.fav ? 'favorilerine taşındı.' : 'sepetinden çıkarıldı.'}`;
            geriAl.hidden = !!silinen.secenekli;
            incele.hidden = !silinen.secenekli;
            geriAl.addEventListener('click', () => {
                geriAl.disabled = true;
                window.addCart(silinen.urun, 'card', { quantity: silinen.adet });
            });
            incele.addEventListener('click', () => {
                location.href = silinen.link;
            });
            geri.querySelector('[data-tb-sp-geri-x]').addEventListener('click', () => {
                geri.hidden = true;
            });
            geri.hidden = false;
        }

        /* ---------- Satır olayları: sil, favoriye taşı, adet, telefonda sola kaydırarak sil ---------- */
        satirlar.forEach((s) => {
            const sil = s.querySelector('[data-tb-sp-sil]');
            const girdi = s.querySelector('input[name="quantity"]');
            const tasi = s.querySelector('[data-tb-sp-tasi]');
            const kalp = s.querySelector('.tb-sp-u-is.is-fav');
            if (kalp) {
                /* Dokununca kalp bir kez büyür */
                kalp.addEventListener('click', () => {
                    kalp.classList.add('is-pop');
                    setTimeout(() => { kalp.classList.remove('is-pop'); }, 500);
                });
            }
            const bekle = () => {
                s.classList.add('is-bekliyor');
                jQuery(document).one('ajaxStop', () => {
                    setTimeout(() => {
                        s.classList.remove('is-bekliyor', 'is-siliniyor');
                        s.style.height = '';
                    }, 1500);
                });
            };
            const kaydet = (fav) => {
                yaz('tbSpSilinen', {
                    urun: s.getAttribute('data-tb-sp-urun'), ad: s.getAttribute('data-tb-sp-ad'), link: s.getAttribute('data-tb-sp-link'),
                    adet: girdi ? girdi.getAttribute('data-base-value') : 1, secenekli: s.hasAttribute('data-tb-sp-secenekli'), fav
                });
            };
            if (sil) {
                sil.addEventListener('click', () => {
                    kaydet(false);
                    bekle();
                    titret();
                    /* Silinen satır kapanarak gider */
                    if (!azHareket) {
                        s.style.height = `${s.offsetHeight}px`;
                        s.classList.add('is-siliniyor');
                        requestAnimationFrame(() => {
                            s.style.height = '0px';
                        });
                    }
                });
            }
            if (tasi) {
                /* Platform favoriye eklediğini bildirince ürün sepetten çıkar */
                tasi.addEventListener('click', () => {
                    jQuery(document).on('ajaxSuccess.tbTasi', (olay, xhr, ayar) => {
                        if (!ayar.url.includes('/User/addFavoriteProduct')) {
                            return;
                        }
                        jQuery(document).off('ajaxSuccess.tbTasi');
                        if (/"status"\s*:\s*"success"/.test(xhr.responseText)) {
                            kaydet(true);
                            window.removeCart(s.getAttribute('data-cart-product-id'), 'fetch-cart-ajax');
                        }
                    });
                    window.userProductFavourite('add', tasi.getAttribute('data-tb-sp-tasi'));
                });
            }
            if (girdi) {
                girdi.addEventListener('change', () => {
                    yaz('tbSpDegisen', s.getAttribute('data-cart-product-id'));
                    bekle();
                    titret();
                });
                /* Enter ile yazılan adet de uygulanır (platform yalnız change ile günceller; #187) */
                girdi.addEventListener('keydown', (olay) => {
                    if (olay.key === 'Enter') {
                        olay.preventDefault();
                        girdi.blur();
                    }
                });
            }
            let bx = 0;
            let by = 0;
            let dx = 0;
            let yon = '';
            s.addEventListener('touchstart', (olay) => {
                bx = olay.touches[0].clientX;
                by = olay.touches[0].clientY;
                dx = 0;
                yon = olay.touches.length > 1 || olay.target.closest('.tb-sp-ad') ? 'yok' : '';
            }, { passive: true });
            s.addEventListener('touchmove', (olay) => {
                const x = olay.touches[0].clientX - bx;
                const y = olay.touches[0].clientY - by;
                if (!yon && Math.abs(x) + Math.abs(y) > 12) {
                    yon = Math.abs(x) > Math.abs(y) * 1.5 ? (x < 0 ? 'sol' : (tasi ? 'sag' : 'yok')) : 'yok';
                }
                if (yon === 'sol') {
                    dx = Math.max(-140, Math.min(0, x));
                    s.classList.add('is-kayiyor');
                    s.classList.toggle('is-silinir', dx < -100);
                    s.style.transform = `translateX(${dx}px)`;
                }
                /* Sağa kaydırma: Sonra al (üye için favorilere taşır) */
                if (yon === 'sag') {
                    dx = Math.min(140, Math.max(0, x));
                    s.classList.add('is-kayiyor');
                    s.classList.toggle('is-tasinir', dx > 100);
                    s.style.transform = `translateX(${dx}px)`;
                }
            }, { passive: true });
            ['touchend', 'touchcancel'].forEach((ad) => {
                s.addEventListener(ad, () => {
                    s.classList.remove('is-kayiyor', 'is-silinir', 'is-tasinir');
                    s.style.transform = '';
                    if (ad === 'touchend' && dx < -100 && sil) {
                        sil.click();
                    }
                    if (ad === 'touchend' && dx > 100 && tasi) {
                        tasi.click();
                    }
                    dx = 0;
                });
            });
        });

        /* f * 0.95: ürün oranlı indirimle (%3) eklense de eşik kesin geçilsin */
        /* ---------- Satır dürtmesi: sıradaki kazanca tek adet uzaklıktaki en ucuz satırda "1 tane daha ekle" ---------- */
        const kalanEl = kok && kok.querySelector('.tb-ky-u .is-tutar');
        const odulEl = kok && kok.querySelector('.tb-ky-u .is-odul');
        if (kalanEl && odulEl) {
            const kalanTutar = sayi(kalanEl);
            let aday = null;
            satirlar.forEach((s) => {
                const f = Number.parseFloat(s.getAttribute('data-tb-sp-fiyat')) || 0;
                const arti = s.querySelector('.btn-plus');
                if (kalanTutar > 0 && f * 0.95 >= kalanTutar && arti && !arti.classList.contains('is-kapali') && (!aday || f < aday.f)) {
                    aday = { s, f, arti };
                }
            });
            if (aday) {
                const odul = odulEl.textContent.trim();
                const dr = document.createElement('button');
                dr.type = 'button';
                dr.className = 'tb-sp-u-dr';
                dr.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sparkles"/></svg><span>1 tane daha ekle, <b></b></span>';
                dr.querySelector('b').textContent = /kargo/i.test(odul) ? 'kargon bedava' : `${odul} kazan`;
                dr.addEventListener('click', () => {
                    dr.disabled = true;
                    aday.arti.click();
                });
                aday.s.querySelector('.tb-sp-u-k').appendChild(dr);
            }
        }

        const degisen = oku('tbSpDegisen');
        yaz('tbSpDegisen', null);
        if (degisen && kok) {
            const satir = kok.querySelector(`[data-cart-product-id="${degisen}"]`);
            if (satir) {
                satir.classList.add('is-degisti');
                setTimeout(() => {
                    satir.classList.remove('is-degisti');
                }, 2200);
            }
        }

        /* ---------- Kazanç çubuğu "Ürün ekle": öneri şeridine götürür; Teslimata Geç: yeni sayfa açılana kadar ok akar ---------- */
        const ekle = kok && kok.querySelector('[data-tb-ky-e]');
        const serit = document.querySelector('[data-tb-so]');
        const gec = document.querySelector('.tb-sp-cta');

        if (ekle) {
            ekle.hidden = !serit;
            ekle.addEventListener('click', () => {
                const hedef = serit.querySelector('[data-tb-so-sek="krg"], [data-tb-so-sek="kad"]');
                if (hedef) {
                    hedef.click();
                }
                window.scrollTo({ top: serit.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
            });
        }
        if (gec) {
            gec.addEventListener('click', (olay) => {
                if (!olay.ctrlKey && !olay.metaKey && !olay.shiftKey) {
                    gec.classList.add('is-gidiyor');
                }
            });
        }

        /* ---------- Paylaş ---------- */
        const pay = ozet && ozet.querySelector('[data-tb-sp-pay]');
        if (pay) {
            pay.addEventListener('click', () => {
                const metin = `Tilbe Home sepetim 🛒\n${satirlar.map((s) => `• ${s.getAttribute('data-tb-sp-ad')}\n${s.getAttribute('data-tb-sp-link')}`).join('\n')}`;
                if (navigator.share && matchMedia('(max-width: 991.98px)').matches) {
                    navigator.share({ title: 'Tilbe Home sepetim', text: metin }).catch(() => {});
                } else {
                    window.open(`https://wa.me/?text=${encodeURIComponent(metin)}`, '_blank', 'noopener');
                }
            });
        }

        /* ---------- Boşalt: ilk dokunuş sorar, ikincisi başlatır ---------- */
        const bos = kok && kok.querySelector('[data-tb-sp-bosalt]');
        if (bos) {
            let bekle = null;
            bos.addEventListener('click', () => {
                if (!bos.classList.contains('is-onay')) {
                    bos.classList.add('is-onay');
                    bos.textContent = 'Emin misin? Tekrar dokun';
                    bekle = setTimeout(() => {
                        bos.classList.remove('is-onay');
                        bos.textContent = 'Sepeti boşalt';
                    }, 4000);
                    return;
                }
                clearTimeout(bekle);
                bos.disabled = true;
                bos.textContent = 'Boşaltılıyor…';
                const idler = satirlar.map((s) => s.getAttribute('data-cart-product-id'));
                yaz('tbSpBosalt', idler.slice(1));
                window.removeCart(idler[0], 'refresh-page');
            });
        }

        /* ---------- Telefonda özet aç/kapat (sabit çubuk) ---------- */
        const onayT = document.querySelector('[data-tb-sp-onay-t]');
        const onayOz = document.querySelector('[data-tb-sp-onay-oz]');
        if (onayT && onayOz && ozet) {
            onayT.addEventListener('click', () => {
                const ac = onayOz.hidden;
                if (ac && !onayOz.firstChild) {
                    const kopya = ozet.cloneNode(true);
                    kopya.removeAttribute('data-tb-sp-ozet');
                    /* Paylaş düğmesinin olayı kopyaya geçmez: açılır özette gösterilmez */
                    const kopyaPay = kopya.querySelector('[data-tb-sp-pay]');
                    if (kopyaPay) {
                        kopyaPay.remove();
                    }
                    onayOz.appendChild(kopya);
                }
                onayOz.hidden = !ac;
                onayT.setAttribute('aria-expanded', ac ? 'true' : 'false');
            });
        }

        /* ---------- Öneri sekmeleri ve oklar ---------- */
        [...document.querySelectorAll('[data-tb-so]')].forEach((so) => {
            const sekmeler = [...so.querySelectorAll('[data-tb-so-sek]')];
            const altlar = [...so.querySelectorAll('[data-tb-so-alt]')];
            sekmeler.forEach((sek) => {
                sek.addEventListener('click', () => {
                    const ad = sek.getAttribute('data-tb-so-sek');
                    sekmeler.forEach((x) => {
                        const on = x === sek;
                        x.classList.toggle('is-on', on);
                        x.setAttribute('aria-selected', on ? 'true' : 'false');
                    });
                    [...so.querySelectorAll('[data-tb-so-pan]')].forEach((p) => {
                        p.hidden = p.getAttribute('data-tb-so-pan') !== ad;
                    });
                    altlar.forEach((a) => {
                        a.hidden = a.getAttribute('data-tb-so-alt') !== ad;
                    });
                });
            });
            [...so.querySelectorAll('[data-tb-so-kay]')].forEach((ok) => {
                ok.addEventListener('click', () => {
                    const pan = so.querySelector('[data-tb-so-pan]:not([hidden])');
                    if (pan) {
                        pan.scrollBy({ left: pan.clientWidth * 0.9 * Number.parseInt(ok.getAttribute('data-tb-so-kay'), 10), behavior: 'smooth' });
                    }
                });
            });
        });
    }
    bagla();
})();

/* ==========================================================================
   ÖDEME (Faz 6 · 21 Ara 2026) — moduller/odeme/*.twig davranışı (tilbev20 tb-odeme.js akışından seçilenler)
   İsteğe bağlı T.C. alanını açma, kalan zorunlu alan sayacı, e-posta yazım önerisi, adres numarası hatırlatması,
   sabit çubuktaki toplam (kargo günü ve sayaç: HEADER bölümü teslimatYolu()),
   alan doğrulama işareti, tek sözleşme kutusu (aydınlatma alanı platform için eşlenir), sözleşme işaretsizken
   onay düğmesinin kutuya yönlendirmesi, sipariş numarasını kopyalama. Gönderim platformun completePaymentStep işlevidir.
   ========================================================================== */
(() => {
    'use strict';

    if (!document.body.classList.contains('payment-body')) {
        return;
    }

    /* ---------- ÖDEME · kart alanı ----------
       Alanları platform basar (ajax); burada yalnız yazım kolaylığı, denetim ve taksit özeti eklenir. Kart verisi okunup bir yere gönderilmez. */
    /* Marka logoları style.css içinde (.tbo-kf-b[data-tur]); burada yalnız numara boşken duran nötr kart çizimi */
    const KART_BOS = '<rect x="6" y="7" width="8" height="6" rx="1.5" fill="none" stroke="#98A2B3"/><path d="M6 17h10m4 0h6" stroke="#98A2B3" stroke-linecap="round"/>';

    function kartTuru(no) {
        return no.startsWith('4') ? 'visa'
            : /^(5[1-5]|2(2[2-9]|[3-6]|7[01]|720))/.test(no) ? 'master'
            : /^3[47]/.test(no) ? 'amex'
            : /^(9792|65)/.test(no) ? 'troy' : 'yok';
    }

    function rakam(alan) {
        return alan.value.replace(/[^0-9]/g, '');
    }

    function luhn(no) {
        let toplam = 0;
        [...no].reverse().forEach((r, i) => {
            const s = +r * (i % 2 ? 2 : 1);
            toplam += s > 9 ? s - 9 : s;
        });
        return toplam % 10 === 0;
    }

    /* Alan geçerliyse boş metin, değilse müşteriye gösterilecek açıklama döner */
    const KART_KURAL = {
        card_number (a) {
            const no = rakam(a);
            return !no ? 'Kart numaranı yaz.' : no.length < 15 || !luhn(no) ? 'Kart numarasını kontrol et.' : '';
        },
        card_holder (a) {
            return a.value.trim().length < 3 ? 'Kartın üzerindeki adı soyadı yaz.' : '';
        },
        card_expiry (a) {
            const d = rakam(a);
            const ay = +d.slice(0, 2);
            let yil = +d.slice(2);
            const bugun = new Date();
            if (!d) {
                return 'Son kullanma tarihini yaz.';
            }
            if ((d.length !== 4 && d.length !== 6) || ay < 1 || ay > 12) {
                return 'Tarihi AA / YY biçiminde yaz.';
            }
            yil += yil < 100 ? 2000 : 0;
            return new Date(yil, ay, 1) <= bugun ? 'Bu kartın süresi dolmuş görünüyor.' : '';
        },
        card_code (a) {
            const n = rakam(a).length;
            return !n ? 'Güvenlik kodunu yaz.' : n < 3 || n > 4 ? 'Güvenlik kodu 3 hanelidir.' : '';
        }
    };
    /* Kart örneğinde numaranın son dört hanesi dışı nokta: platformdaki kart eklentisinin kendi ayarı */
    if (window.Card && Card.prototype.defaults?.masks) {
        Card.prototype.defaults.masks.cardNumber = '•';
    }
    const KART_AD = { visa: 'Visa', master: 'Mastercard', amex: 'American Express', troy: 'Troy' };
    const KART_ILETI = {
        card_holder: ['Kart üzerindeki ad soyad', 'Kartında yazdığı gibi gir'],
        card_expiry: ['Son kullanma tarihi', 'Kartın ön yüzündeki AA / YY tarihi'],
        card_code: ['Güvenlik kodu (CVV)', 'Kartının arka yüzündeki 3 haneli kod · kimseyle paylaşma']
    };
    const KART_SIRA = ['card_number', 'card_holder', 'card_expiry', 'card_code'];
    const KART_OZELLIK = {
        card_number: ['cc-number', 'numeric', '0000 0000 0000 0000'],
        card_holder: ['cc-name', 'text', 'Ad Soyad'],
        card_expiry: ['cc-exp', 'numeric', 'AA / YY'],
        card_code: ['cc-csc', 'numeric', '•••']
    };

    function kartAlani(ad) {
        return document.querySelector(`.credit-card-form input[name="${ad}"]`);
    }

    function kartDurum(alan, metin) {
        const grup = alan.closest('.form-group');
        let not = grup.querySelector('.tbo-kf-e');
        grup.classList.toggle('is-err', !!metin);
        grup.classList.toggle('is-ok', !metin && !!alan.value);
        alan.setAttribute('aria-invalid', metin ? 'true' : 'false');
        if (!not) {
            not = document.createElement('small');
            not.className = 'tbo-kf-e';
            not.setAttribute('role', 'alert');
            grup.appendChild(not);
        }
        not.textContent = metin;
    }

    function kartSil(alan) {
        const grup = alan.closest('.form-group');
        const not = grup.querySelector('.tbo-kf-e');
        grup.classList.remove('is-err', 'is-ok');
        alan.removeAttribute('aria-invalid');
        if (not) {
            not.textContent = '';
        }
    }

    /* Alanların üstündeki güvenlik iletisi: bulunulan alana, eksik ya da hatalı bilgiye ve doluluğa göre değişir */
    function kartIleti() {
        const kutu = document.querySelector('[data-tbo-gs]');
        const alanlar = KART_SIRA.map(kartAlani).filter(Boolean);
        if (!kutu || alanlar.length < 4) {
            return;
        }
        const no = alanlar[0];
        const odak = document.activeElement;
        const marka = KART_AD[kartTuru(rakam(no))] || '';
        const tamam = alanlar.filter((a) => !KART_KURAL[a.name](a)).length;
        const hatali = alanlar.find((a) => a !== odak && a.value.trim() && KART_KURAL[a.name](a));
        let durum = 'acik';
        let ileti;
        if (hatali) {
            durum = 'uyari';
            ileti = [KART_KURAL[hatali.name](hatali), 'Düzeltince ödemeye devam edebilirsin'];
        } else if (tamam === 4) {
            durum = 'tamam';
            ileti = [`${marka ? `${marka} · ` : ''}Kart bilgilerin hazır`, 'Onaylayınca bankanın 3D Secure sayfası açılır'];
        } else if (odak === no) {
            ileti = marka ? [`${marka} kartın tanındı`, 'Numaranın tamamını gir · bilgilerin şifreli ve güvende']
                : ['Şifreli bağlantı etkin', 'Ödemen TCMB lisanslı İYZİCO altyapısında işlenir · onayı bankan verir'];
        } else if (KART_ILETI[odak && odak.name]) {
            ileti = KART_ILETI[odak.name];
        } else {
            durum = tamam ? 'acik' : 'tamam';
            ileti = ['Güvenli kart ödemesi', `${tamam ? `${tamam}/4 alan tamam · ` : ''}TCMB lisanslı İYZİCO altyapısı · 3D Secure · SSL bağlantısı ile güvenli ödeme`];
        }
        kutu.setAttribute('data-durum', durum);
        kutu.style.setProperty('--tbo-gs-c', `${tamam * 25}%`);
        [['b', ileti[0]], ['small', ileti[1]]].forEach((x) => {
            const hedef = kutu.querySelector(x[0]);
            if (hedef.textContent !== x[1]) {
                hedef.textContent = x[1];
            }
        });
    }

    function kartKur() {
        const form = document.querySelector('.credit-card-form:not([data-tbo-kart])');
        if (!form || !kartAlani('card_number')) {
            return;
        }
        form.setAttribute('data-tbo-kart', '');
        const no = kartAlani('card_number');
        const ad = kartAlani('card_holder');
        const logo = document.createElement('span');
        const kap = document.createElement('div');

        /* Kartın üstündeki okuma sırası: önce numara, sonra ad */
        const noKol = no.closest('[class*="col-"]');
        const adKol = ad && ad.closest('[class*="col-"]');
        if (adKol && noKol.parentNode === adKol.parentNode) {
            noKol.parentNode.insertBefore(noKol, adKol);
        }
        kap.className = 'tbo-kf-w';
        logo.className = 'tbo-kf-b';
        logo.setAttribute('aria-hidden', 'true');
        no.parentNode.insertBefore(kap, no);
        kap.appendChild(no);
        kap.appendChild(logo);
        const gizli = document.createElement('span');
        gizli.className = 'tbo-kf-m';
        gizli.setAttribute('aria-hidden', 'true');
        kap.appendChild(gizli);

        function gizle() {
            const r = rakam(no);
            const kapa = document.activeElement !== no && r.length >= 12;
            kap.classList.toggle('is-gizli', kapa);
            gizli.textContent = kapa ? no.value.trim().replace(/\d(?=(?:\D*\d){4})/g, '•') : '';
        }
        ['focus', 'blur', 'input', 'change'].forEach((ad) => { no.addEventListener(ad, gizle); });
        gizle();
        /* Odak değişimi bittikten sonra okunur */
        ['focusin', 'focusout', 'input', 'change'].forEach((ad) => {
            form.addEventListener(ad, () => { setTimeout(kartIleti, 0); });
        });
        kartIleti();

        function logoYaz() {
            const tur = kartTuru(rakam(no));
            if (logo.getAttribute('data-tur') !== tur) {
                logo.setAttribute('data-tur', tur);
                logo.innerHTML = tur === 'yok' ? `<svg viewBox="0 0 38 24">${KART_BOS}</svg>` : '';
            }
        }
        logoYaz();

        KART_SIRA.forEach((isim, sira) => {
            const alan = kartAlani(isim);
            if (!alan) {
                return;
            }
            alan.setAttribute('autocomplete', KART_OZELLIK[isim][0]);
            alan.setAttribute('inputmode', KART_OZELLIK[isim][1]);
            alan.setAttribute('placeholder', KART_OZELLIK[isim][2]);
            alan.addEventListener('focus', () => { kartSil(alan); });
            alan.addEventListener('blur', () => {
                if (alan.value.trim()) {
                    kartDurum(alan, KART_KURAL[isim](alan));
                }
            });
            alan.addEventListener('input', () => {
                if (isim === 'card_number') {
                    logoYaz();
                }
                /* Alan tamamlanınca sıradaki boş alana geçilir (ad yazılırken geçilmez) */
                const tam = isim === 'card_number' ? rakam(alan).length === (kartTuru(rakam(alan)) === 'amex' ? 15 : 16)
                    : isim === 'card_expiry' && rakam(alan).length === 4;
                if (tam && document.activeElement === alan && !KART_KURAL[isim](alan)) {
                    const sonraki = KART_SIRA.slice(sira + 1).map(kartAlani).find((x) => x && !x.value);
                    if (sonraki) {
                        setTimeout(() => { sonraki.focus(); }, 30);
                    }
                }
            });
        });

        /* Taksit bilgisi, taksitlerin listeleneceği yerde durur; taksitler gelince gizlenir (sayfa-odeme.css) */
        const taksit = form.querySelector('.cc-installments');
        if (taksit) {
            taksit.insertAdjacentHTML('afterend', '<p class="tbo-kf-tk"><svg class="ic" aria-hidden="true"><use href="#i-card"/></svg><span>Kart numaranın ilk 6 hanesini girdiğinde, bankana özel taksit seçenekleri otomatik olarak listelenir.</span></p>');
        }
    }

    /* Taksit satırları: vade farkı yoksa rozet. Seçilen taksitte özetin kendisi değişir: Vade farkı satırı ve Genel Toplam */
    function taksitYaz() {
        const satirlar = [...document.querySelectorAll('.cc-installments:not(.d-none) .method')];
        const ozet = document.querySelector('[data-payment-cart="summary"] table');
        const metin = (satir, sinif) => {
            const e = satir.querySelector(sinif);
            return e ? e.textContent.trim() : '';
        };
        satirlar.slice(1).forEach((satir) => {
            if (metin(satir, '.price-2') === metin(satirlar[0], '.price-2') && !satir.querySelector('.tbo-tk-vf')) {
                satir.querySelector('.name').insertAdjacentHTML('beforeend', '<em class="tbo-tk-vf">Vade farksız</em>');
            }
        });
        if (!ozet) {
            return;
        }
        const sekme = document.querySelector('.payment-form-methods .nav-link.active');
        const secili = satirlar.find((s) => s.classList.contains('active'));
        const goster = !!secili && secili !== satirlar[0] && (!sekme || sekme.getAttribute('data-tur') === 'kart');
        const toplam = ozet.querySelector('.final');
        const ust = ozet.querySelector('.tbo-oz-top');
        const not = ust && ust.querySelector('small');
        if (!toplam || !not) {
            return;
        }
        /* Platform tabloyu her yenilediğinde tek çekim tutarını yeniden basar; ilk hâli tabloda saklanır */
        if (!ozet.hasAttribute('data-tbo-tek')) {
            ozet.setAttribute('data-tbo-tek', toplam.textContent.trim());
        }
        const tek = ozet.getAttribute('data-tbo-tek');
        const sayi = (yazi) => Number.parseFloat(yazi.replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
        const cekilen = goster ? metin(secili, '.price-2') : tek;
        const fark = Math.round((sayi(cekilen) - sayi(tek)) * 100) / 100;
        const eski = ozet.querySelector('.tbo-oz-vf');
        if (eski) {
            eski.remove();
        }
        if (goster && fark > 0) {
            ust.insertAdjacentHTML('beforebegin', `<tr class="tbo-oz-vf"><th>Vade farkı<button type="button" class="tb-bi" data-tb-bi="Seçtiğin taksit sayısına göre eklenen tutardır. Tek çekimde vade farkı yoktur." aria-label="Vade farkı bilgisi"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.2"/></svg></button></th><th colspan="2">${fark.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL</th></tr>`);
        }
        if (toplam.textContent.trim() !== cekilen) {
            toplam.textContent = cekilen;
            toplam.classList.remove('is-degisti');
            void toplam.offsetWidth;
            toplam.classList.add('is-degisti');
        }
        not.textContent = goster ? `${metin(secili, '.name .info')} × ${metin(secili, '.price-1')}` : '( KDV Dahildir )';
        toplamYaz();
    }

    if (window.jQuery) {
        jQuery(document).ajaxComplete(() => {
            setTimeout(() => { kartKur(); taksitYaz(); kargoKapida(); }, 0);
        });
    }
    kartKur();

    /* ---------- Kapıda ödeme yalnız bazı kargo firmalarında (Bünyamin 25 Ara 2026: panelde yalnız DHL Kargo) ----------
       Teslimat adımı: seçili firmanın satırında panelden gelen "Kapıda ödeme" açıklaması var mı, sekme belleğine yazılır.
       Ödeme adımı: yoksa "tutar sınırı" sekmesi ve kutusu kaldırılır; o firmada sınırın altında da kapıda ödeme olmadığı için kutunun metni yanlış olurdu. */
    function kargoKapida() {
        const secili = document.querySelector('input[name="shipment_method"]:checked');
        if (secili) {
            const satir = secili.closest('.method');
            try {
                sessionStorage.setItem('tbKargoKapida', satir && /kapıda ödeme/i.test(satir.textContent) ? '1' : '0');
            } catch { /* gizli sekme: bellek yoksa sekme olduğu gibi kalır */ }
            return;
        }
        const sekme = document.querySelector('[data-tbo-kp]');
        let bellek = null;
        try {
            bellek = sessionStorage.getItem('tbKargoKapida');
        } catch { /* bellek yok */ }
        if (sekme && bellek === '0') {
            const kutu = document.getElementById('tboKpNot');
            if (kutu) {
                kutu.remove();
            }
            sekme.closest('.nav-item').remove();
        }
    }
    kargoKapida();
    if (window.jQuery) {
        jQuery(document).on('change', 'input[name="shipment_method"]', kargoKapida);
    }

    document.addEventListener('click', (olay) => {
        const hedef = olay.target;
        const kapali = hedef.closest('[data-tbo-kp]');
        const sec = hedef.closest('[data-tbo-sec]');
        const not = document.getElementById('tboKpNot');
        const ac = document.querySelector('[data-tbo-kp]');
        if (not && ac && (kapali || hedef.closest('.payment-form-methods .nav-link') || sec)) {
            const goster = !!kapali && not.hidden;
            not.hidden = !goster;
            ac.setAttribute('aria-expanded', goster ? 'true' : 'false');
            ac.classList.toggle('is-on', goster);
            ac.closest('.payment-form-methods').classList.toggle('is-kp', goster);
        }
        if (sec) {
            const sekme = document.querySelector(`.payment-form-methods .nav-link[data-tur="${sec.getAttribute('data-tbo-sec')}"]`);
            if (sekme) {
                sekme.click();
                if (sec.getAttribute('data-tbo-sec') === 'kart') {
                    /* Kart formu platformdan sonradan gelebilir: biraz beklenir, kart numarası alanına götürülür */
                    setTimeout(() => {
                        const kartNo = document.querySelector('.payment-form-methods .tab-pane.active input[name="card_number"]');
                        if (kartNo) {
                            kartNo.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
                            kartNo.focus({ preventScroll: true });
                        }
                    }, 400);
                }
            }
        }
        if (hedef.closest('.cc-installments .method, .payment-form-methods .nav-link')) {
            setTimeout(taksitYaz, 80);
        }
    });

    /* Onay düğmesi: eksik ya da hatalı kart alanı varsa istek gönderilmez, ilk hatalı alana götürülür */
    document.addEventListener('click', (olay) => {
        const sekme = document.querySelector('.payment-form-methods .nav-link.active');
        if (!olay.target.closest('.tbo-cta--ode') || !kartAlani('card_number') || (sekme && sekme.getAttribute('data-tur') !== 'kart')) {
            return;
        }
        const hatali = KART_SIRA.map(kartAlani).filter((alan) => {
            if (!alan) {
                return false;
            }
            const metin = KART_KURAL[alan.name](alan);
            kartDurum(alan, metin);
            return !!metin;
        });
        if (hatali.length) {
            olay.preventDefault();
            olay.stopImmediatePropagation();
            hatali[0].closest('.form-group').scrollIntoView({ behavior: 'smooth', block: 'center' });
            /* Odak hata notunu silmesin diye alan yalnız görünüme getirilir */
        }
    }, true);

    /* ---------- Havale / EFT: platformun bastığı hesap tablosu — hücreye sütun adı (telefonda alt alta okunur) ve IBAN kopyalama ---------- */
    function hesapTablosu() {
        /* Platformun indirim cümlesi ("Havale ile öde ile ödeme yaptığınızda…") sitenin dilinde yazılır; oran platformun cümlesinden okunur */
        [...document.querySelectorAll('.payment-method-form .alert-success')].forEach((kutu) => {
            const oran = kutu.textContent.match(/(%\s?[\d.,]+)\s+indirim yapılacaktır/);
            if (oran) {
                const vurgu = document.createElement('b');
                vurgu.textContent = `${oran[1]} indirim`;
                kutu.textContent = 'Havale / EFT ile ödediğin için ';
                kutu.appendChild(vurgu);
                kutu.appendChild(document.createTextNode(' özetine işlendi.'));
            }
        });
        [...document.querySelectorAll('.payment-method-form table:not([data-tbo-hesap]), .tbo-on-od table:not([data-tbo-hesap])')].forEach((tablo) => {
            tablo.setAttribute('data-tbo-hesap', '');
            const adlar = [...tablo.querySelectorAll('thead th')].map((th) => th.textContent.trim());
            [...tablo.querySelectorAll('tbody tr')].forEach((satir) => {
                /* Panelden gelen tablodaki boş satırlar atılır */
                if (!satir.textContent.replace(/\u00a0/g, ' ').trim()) {
                    satir.remove();
                    return;
                }
                [...satir.children].forEach((td, i) => {
                    const deger = td.textContent.trim();
                    td.setAttribute('data-ad', adlar[i] || '');
                    if (/^TR\d{2}/.test(deger)) {
                        const dugme = document.createElement('button');
                        dugme.type = 'button';
                        dugme.className = 'tbo-iban';
                        dugme.setAttribute('data-tb-kopya', deger.replace(/\s+/g, ''));
                        dugme.textContent = 'IBAN’ı kopyala';
                        td.appendChild(dugme);
                    }
                });
            });
        });
    }
    if (window.jQuery) {
        jQuery(document).ajaxComplete(() => { setTimeout(hesapTablosu, 0); });
    }

    /* ---------- Toplam kilidi: ödeme yöntemi değişince yeni toplam platformdan sonradan gelir (ilk seçimde önce eski tutarlı özet,
       sonra yöntem formu, sonra doğru özet). Doğru özet gelene kadar sipariş onaylanmaz; gelmezse düğme toplamı yeniden ister ---------- */
    const onayla = document.querySelector('.tbo-cta--ode');
    let kilit = false;
    /* Aşağıdaki kapıda ödeme penceresi ve sözleşme bölümü sayfada varsa kendi yerinde doldurulur */
    let koKutu = null;
    let koTamam = null;
    let sfGeldi = false;
    let sfYukle = null;

    /* ---------- Gönderim kilidi (30 Ara 2026): sipariş isteği yoldayken ikinci kez gönderilmez. Platform yükleme perdesini araya giren
       başka bir istek bitince de kaldırıyor ve düğmeye klavyeyle basılabiliyor; bu yüzden yalnız perdeye güvenilmez. Bankaya ya da onay
       sayfasına giderken kilit sürer, geri tuşuyla dönülünce açılır. Yanıt hiç gelmezse siparişin oluşup oluşmadığı bilinmez: müşteri
       yeniden denemeden önce kontrol etmeye yönlendirilir. Bu bir kolaylık önlemidir, sunucu tarafındaki korumanın yerine geçmez ---------- */
    if (onayla && window.jQuery) {
        let gonderim = null;
        const gonderimYaz = (istek) => {
            gonderim = istek;
            onayla.setAttribute('aria-busy', istek ? 'true' : 'false');
        };
        document.addEventListener('click', (olay) => {
            if (gonderim && olay.target.closest('.tbo-cta--ode')) {
                olay.preventDefault();
                olay.stopImmediatePropagation();
            }
        }, true);
        jQuery(document).ajaxSend((olay, istek, ayar) => {
            if (/\/Payment\/(ccTransaction|complete)(\?|$)/.test(ayar.url)) {
                gonderimYaz(istek);
            }
        }).ajaxComplete((olay, istek) => {
            if (istek !== gonderim) {
                return;
            }
            let yanit = {};
            try {
                yanit = JSON.parse(istek.responseText) || {};
            } catch {
                yanit = {};
            }
            /* Sayfa değişiyor: kilit sürer. Banka onayı pencerede açılıyorsa müşteri vazgeçebilir, düğme açılır */
            if (yanit.status === 'redirect' || (yanit.status === 'success' && yanit.return_type !== 'threed_verification')) {
                return;
            }
            gonderimYaz(null);
            if ((!istek.status || istek.status >= 500) && typeof window.swal === 'function') {
                window.swal({
                    title: 'Bağlantı kesildi',
                    text: 'Siparişinin bize ulaşıp ulaşmadığını göremedik. Yeniden denemeden önce e-postana ve Siparişlerim sayfana bak. Emin olamazsan bize yaz, hemen kontrol edelim.',
                    icon: 'warning',
                    button: 'Tamam'
                });
            }
        });
        window.addEventListener('pageshow', () => { gonderimYaz(null); });
    }

    if (onayla && window.jQuery) {
        const onaylaMetin = onayla.querySelector('[data-tbo-cta-yz]');
        const onaylaTutar = onayla.querySelector('.tbo-cta-tt');
        const onaylaYazi = onaylaMetin.textContent;
        let sonOzet = null;
        let formIstek = null;
        let kilitSure = null;
        const yontemHazir = () => {
            const no = jQuery('[data-payment-box-form="payment-info"]').data('active-payment-method');
            return String(jQuery(`[data-payment-method-content="${no}"]`).data('payment-method-initialize')) === '1';
        };
        const kilitle = (kapali, yenile) => {
            kilit = kapali;
            clearTimeout(kilitSure);
            onayla.classList.toggle('is-bekle', kapali && !yenile);
            onayla.setAttribute('aria-disabled', kapali && !yenile ? 'true' : 'false');
            onaylaMetin.textContent = !kapali ? onaylaYazi : (yenile ? 'Toplamı yenile' : 'Toplam güncelleniyor…');
            onaylaTutar.hidden = kapali;
            if (koTamam) {
                koTamam.disabled = kapali || !koKutu.checked;
            }
            toplamYaz();
            if (sfGeldi) {
                sfYukle();
            }
        };
        jQuery(document).ajaxSend((olay, istek, ayar) => {
            if (/\/cartSummary(\?|$)/.test(ayar.url)) {
                sonOzet = istek;
            } else if (/\/paymentMethodV2(\?|$)/.test(ayar.url)) {
                formIstek = istek;
            } else {
                return;
            }
            kilitle(true);
        }).ajaxComplete((olay, istek) => {
            if (istek === formIstek) {
                formIstek = null;
            }
            if (!kilit) {
                return;
            }
            if (istek === sonOzet && istek.status === 200 && !formIstek && yontemHazir()) {
                kilitle(false);
                return;
            }
            clearTimeout(kilitSure);
            kilitSure = setTimeout(() => {
                if (kilit && !jQuery.active) {
                    kilitle(true, true);
                }
            }, 2500);
        });
        document.addEventListener('click', (olay) => {
            if (!kilit || !olay.target.closest('.tbo-cta--ode')) {
                return;
            }
            olay.preventDefault();
            olay.stopImmediatePropagation();
            if (!onayla.classList.contains('is-bekle')) {
                if (yontemHazir()) {
                    window.fetchPaymentCartSummary(2);
                } else {
                    window.fetchPaymentMethods();
                }
            }
        }, true);
    }

    /* ---------- Sabit çubuktaki toplam: yöntem, taksit ya da kargo değişince platformun özetinden eşitlenir ---------- */
    function toplamYaz() {
        const kaynak = document.querySelector('[data-payment-cart="summary"] .final');
        const tutar = kilit ? '…' : (kaynak ? kaynak.textContent.trim() : '');
        if (kaynak) {
            kaynak.classList.toggle('is-bekle', kilit);
        }
        [...document.querySelectorAll('[data-tbo-toplam]')].forEach((hedef) => {
            if (tutar && hedef.textContent !== tutar) {
                hedef.textContent = tutar;
            }
        });
        ozetKopyala();
    }

    /* Telefonda toplama dokununca özet, sabit çubuğun üstünde açılır (sepetteki gibi) */
    const ozAc = document.querySelector('[data-tbo-cta-ac]');
    const ozKutu = document.querySelector('[data-tbo-cta-oz]');
    function ozetKopyala() {
        const tablo = document.querySelector('[data-payment-cart="summary"] table');
        if (ozKutu && !ozKutu.hidden && tablo) {
            ozKutu.textContent = '';
            ozKutu.appendChild(tablo.cloneNode(true)).querySelectorAll('.final').forEach((x) => { x.classList.remove('final'); });
        }
    }
    if (ozAc && ozKutu) {
        ozAc.addEventListener('click', () => {
            ozKutu.hidden = !ozKutu.hidden;
            ozAc.setAttribute('aria-expanded', ozKutu.hidden ? 'false' : 'true');
            ozetKopyala();
        });
    }

    /* ---------- Kart reddedildi penceresi (odeme.twig [data-tbo-hr]; platformun iletisi varsa basılır) ---------- */
    const hr = document.querySelector('[data-tbo-hr]');
    if (hr?.showModal) {
        hr.showModal();
        hr.addEventListener('click', (olay) => {
            const yol = olay.target.closest('[data-tbo-hr-sec]');
            if (olay.target !== hr && !yol && !olay.target.closest('[data-tbo-hr-x]')) {
                return;
            }
            hr.close();
            const sekme = yol && document.querySelector(`.payment-form-methods .nav-link[data-tur="${yol.getAttribute('data-tbo-hr-sec')}"]`);
            if (sekme && !sekme.classList.contains('active')) {
                sekme.click();
            } else if (yol && kartAlani('card_number')) {
                kartAlani('card_number').focus();
            }
        });
    }

    /* Özetteki hediye paketi "Kaldır": teslimat adımında kutuyu kapatır; ödeme adımında bağlantı teslimat adımına
       #hediyesiz ile döner. Kargo seçeneği gelmeden kapatılırsa platform kargoyu 0 hesaplar, bu yüzden beklenir */
    const hediyeKutu = document.getElementById('orderInputGift');
    const hediyeKapat = () => {
        if (hediyeKutu.checked) {
            hediyeKutu.click();
        }
    };
    if (hediyeKutu) {
        document.addEventListener('click', (olay) => {
            if (olay.target.closest('[data-tbo-hk]')) {
                olay.preventDefault();
                hediyeKapat();
            }
        });
        if (location.hash === '#hediyesiz' && window.jQuery) {
            history.replaceState(null, '', location.pathname + location.search);
            const hediyeDene = () => {
                if (!jQuery.active && document.querySelector('[data-payment-box-form="shipping-info"] input[type="radio"]:checked')) {
                    jQuery(document).off('ajaxStop.tboHediye');
                    hediyeKapat();
                }
            };
            jQuery(document).on('ajaxStop.tboHediye', () => { setTimeout(hediyeDene, 0); });
            hediyeDene();
        }
    }

    /* Özetteki havale kazancı satırı Havale/EFT sekmesini açar */
    const hvGec = document.querySelector('[data-tbo-hv]');
    if (hvGec) {
        hvGec.addEventListener('click', () => {
            const sekme = document.querySelector('.payment-form-methods .nav-link[data-tur="havale"]');
            if (sekme) {
                sekme.click();
                sekme.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
            }
        });
    }

    /* ---------- Kapıda ödeme kontrol penceresi: sekme seçilince açılır; onaylanmadan sipariş gönderilmez (tilbev20 ile aynı) ---------- */
    const ko = document.querySelector('[data-tbo-ko]');
    if (ko?.showModal) {
        koKutu = ko.querySelector('[data-tbo-ko-c]');
        koTamam = ko.querySelector('[data-tbo-ko-tm]');
        let koOnay = false;
        const koAc = () => {
            koKutu.checked = false;
            koTamam.disabled = true;
            if (!ko.open) {
                ko.showModal();
            }
        };
        const koVaz = () => {
            const kart = document.querySelector('.payment-form-methods .nav-link[data-tur="kart"]');
            ko.close();
            if (kart) {
                kart.click();
            }
        };
        koKutu.addEventListener('change', () => { koTamam.disabled = kilit || !koKutu.checked; });
        koTamam.addEventListener('click', () => {
            koOnay = true;
            ko.close();
        });
        ko.addEventListener('cancel', (olay) => {
            olay.preventDefault();
            koVaz();
        });
        ko.addEventListener('click', (olay) => {
            if (olay.target === ko || olay.target.closest('[data-tbo-ko-vaz]')) {
                koVaz();
            }
        });
        document.addEventListener('click', (olay) => {
            const etkin = document.querySelector('.payment-form-methods .nav-link.active');
            if (koOnay) {
                return;
            }
            if (olay.target.closest('.payment-form-methods .nav-link[data-tur="kapi"]')) {
                setTimeout(koAc, 80);
            } else if (olay.target.closest('.tbo-cta--ode') && etkin && etkin.getAttribute('data-tur') === 'kapi') {
                olay.preventDefault();
                olay.stopImmediatePropagation();
                koAc();
            }
        }, true);
    }

    /* ---------- Sözleşme metinleri: bölüm ekrana yaklaşınca platformdan gelir. Yöntem ya da taksit değişince toplam kilitlenir;
       kilit açılana kadar eski tutarlı metin yerine "Tutar güncelleniyor…" yazar, açılınca metin yeniden istenir. Geç kalan eski yanıt yazılmaz ---------- */
    const sfBolum = document.querySelector('.tbo-sf');
    if (sfBolum && typeof window.ajaxFormGate === 'function') {
        const sfSatirlar = [...sfBolum.querySelectorAll('[data-tbo-sf]')];
        let sfSira = 0;
        const SF_YOK = 'Metin şu an yüklenemedi. “Tam ekran aç” ile okuyabilirsin.';
        sfYukle = () => {
            const benim = ++sfSira;
            sfGeldi = true;
            sfSatirlar.forEach((satir) => {
                const kutu = satir.querySelector('[data-tbo-sf-b]');
                kutu.textContent = 'Tutar güncelleniyor…';
                if (kilit) {
                    return;
                }
                const sure = setTimeout(() => {
                    if (benim === sfSira) {
                        kutu.textContent = SF_YOK;
                    }
                }, 12000);
                window.ajaxFormGate('POST', 'NativeModal', satir.getAttribute('data-tbo-sf'), [], false, (yanit) => {
                    const gecici = document.createElement('div');
                    gecici.innerHTML = (yanit && yanit.html) || '';
                    const metin = gecici.querySelector('.modal-body');
                    if (typeof window.hideBaseLoader === 'function') {
                        window.hideBaseLoader();
                    }
                    if (benim !== sfSira) {
                        return;
                    }
                    clearTimeout(sure);
                    if (!metin || metin.textContent.trim().length < 40) {
                        kutu.textContent = SF_YOK;
                        return;
                    }
                    [...metin.querySelectorAll('script, style, link')].forEach((x) => { x.remove(); });
                    [...metin.querySelectorAll('[style]')].forEach((x) => { x.removeAttribute('style'); });
                    kutu.innerHTML = metin.innerHTML;
                });
            });
        };
        /* Metindeki ödeme şeklini platform, yöntem formu geldikten sonraki özet hesabında kaydeder; metin ondan önce istenmez.
           Beklenen istek gelmezse 6 saniye sonra yine yüklenir */
        let sfHazir = !window.jQuery;
        let sfIstendi = false;
        const sfIlk = () => {
            sfIstendi = true;
            if (sfHazir && !sfGeldi) {
                sfYukle();
            }
        };
        if (window.jQuery) {
            let sfForm = false;
            const sfAc = () => {
                jQuery(document).off('ajaxComplete.tboSf');
                sfHazir = true;
                if (sfIstendi) {
                    sfIlk();
                }
            };
            jQuery(document).on('ajaxComplete.tboSf', (olay, istek, ayar) => {
                if (/Payment\/paymentMethod/.test(ayar.url)) {
                    sfForm = true;
                } else if (sfForm && /Payment\/cartSummary/.test(ayar.url)) {
                    sfAc();
                }
            });
            setTimeout(sfAc, 6000);
        }
        /* Bilgisayarda bölüm ödeme kartının altındadır; telefonda sipariş özetinin ve onay kutusunun altında kalır */
        const sfYer = sfBolum.parentNode;
        const sfKart = document.querySelector('.tb-od-grup .p-g-mod-t-33');
        const sfGenis = matchMedia('(min-width: 992px)');
        const sfTasi = () => {
            (sfGenis.matches && sfKart ? sfKart.parentNode : sfYer).appendChild(sfBolum);
        };
        sfGenis.addEventListener('change', sfTasi);
        sfTasi();
        if ('IntersectionObserver' in window) {
            const sfGozcu = new IntersectionObserver((kayitlar) => {
                if (kayitlar.some((x) => x.isIntersecting)) {
                    sfGozcu.disconnect();
                    sfIlk();
                }
            }, { rootMargin: '400px' });
            sfGozcu.observe(sfBolum);
        } else {
            sfIlk();
        }
    }
    if (window.jQuery) {
        jQuery(document).ajaxComplete(() => { setTimeout(toplamYaz, 0); });
    }
    toplamYaz();

    /* ---------- "Ödemeye Geç": kargo listesi sonradan gelir (platform). Liste gelmeden basılırsa platform "bölgeye teslimat yok"
       hatası verir; basış bekletilir, liste gelince kendiliğinden sürer ---------- */
    document.addEventListener('click', (olay) => {
        const dugme = olay.target.closest('.tbo-cta:not(.tbo-cta--ode)');
        if (!dugme || !window.jQuery || !jQuery.active || document.querySelector('[data-payment-box-form="shipping-info"] input[type="radio"]')) {
            return;
        }
        olay.preventDefault();
        olay.stopImmediatePropagation();
        if (!dugme.classList.contains('is-bekle')) {
            dugme.classList.add('is-bekle');
            jQuery(document).one('ajaxStop', () => {
                dugme.classList.remove('is-bekle');
                dugme.click();
            });
        }
    }, true);

    /* ---------- Adres formu: isteğe bağlı T.C., kalan alan sayacı, alan işareti ---------- */
    const adres = document.querySelector('form[data-payment-box-form="address-info"]');
    if (adres) {
        const tc = adres.querySelector('.tbo-tc-kapali');
        const tcAc = adres.querySelector('[data-tbo-tc-ac]');
        if (tc && tcAc) {
            tcAc.addEventListener('click', () => {
                tc.classList.remove('tbo-tc-kapali');
                tcAc.hidden = true;
                const girdi = tc.querySelector('input');
                if (girdi) {
                    girdi.focus();
                }
            });
        }

        /* Platform hata yazısını alanın yanına ekler; yazı alana bağlanır, ilk hatalı alan sabit başlığın altında kalmadan ortaya gelir ve odaklanır */
        const hataBagla = () => {
            let ilk = null;
            [...adres.querySelectorAll('.form-group')].forEach((g) => {
                const alan = g.querySelector('.form-control');
                const not = g.querySelector('span.error');
                if (!alan) {
                    return;
                }
                if (not) {
                    not.id = `${alan.id}Hata`;
                    alan.setAttribute('aria-invalid', 'true');
                    alan.setAttribute('aria-describedby', not.id);
                    ilk = ilk || alan;
                } else if (alan.hasAttribute('aria-invalid')) {
                    alan.removeAttribute('aria-invalid');
                    alan.removeAttribute('aria-describedby');
                }
            });
            return ilk;
        };
        [...adres.querySelectorAll('label .text-danger')].forEach((y) => {
            const alan = y.closest('.form-group') && y.closest('.form-group').querySelector('.form-control');
            if (alan) {
                alan.setAttribute('aria-required', 'true');
            }
        });
        adres.addEventListener('input', hataBagla);
        adres.addEventListener('change', () => { setTimeout(hataBagla, 0); });
        if (window.jQuery) {
            jQuery(document).ajaxComplete((olay, istek, ayar) => {
                if (!/Payment\/complete/.test(ayar.url)) {
                    return;
                }
                setTimeout(() => {
                    const ilk = hataBagla();
                    if (ilk) {
                        jQuery('html, body').stop(true);
                        ilk.closest('.form-group').scrollIntoView({ block: 'center' });
                        ilk.focus({ preventScroll: true });
                    }
                }, 60);
            });
        }

        const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
        const zorunlular = () => [...adres.querySelectorAll('.form-group')].filter((g) => g.offsetParent && g.querySelector('label .text-danger') && g.querySelector('input:not([type=hidden]), select, textarea'));
        function gecerli(g) {
            const alan = g.querySelector('input:not([type=hidden]), select, textarea');
            const deger = (alan.value || '').trim();
            if (!deger) {
                return false;
            }
            if (alan.name === 'email') {
                return EPOSTA.test(deger);
            }
            if (alan.name === 'phone') {
                return deger.replace(/\D/g, '').length >= 10;
            }
            if (alan.name === 'tc' || alan.name === 'invoice_tc') {
                return /^\d{11}$/.test(deger);
            }
            return true;
        }

        const kalanEl = document.querySelector('[data-tbo-kalan]');
        function say() {
            if (!kalanEl) {
                return;
            }
            const kalan = zorunlular().filter((g) => !gecerli(g)).length;
            /* Kalan alan sayısı yazılmaz (Bünyamin 25 Ara 2026): zorunlu alanların hepsi dolunca yalnız ✓ görünür */
            kalanEl.hidden = kalan > 0;
            kalanEl.textContent = kalan ? '' : '✓';
            if (kalan) { kalanEl.removeAttribute('aria-label'); } else { kalanEl.setAttribute('aria-label', 'Bilgiler tamam'); }
        }
        adres.addEventListener('input', say);
        adres.addEventListener('change', () => {
            setTimeout(say, 300);
        });
        adres.addEventListener('focusout', (olay) => {
            const g = olay.target.closest && olay.target.closest('.form-group');
            if (g?.querySelector('label .text-danger')) {
                g.classList.toggle('is-ok', gecerli(g));
            }
        });
        say();
        setTimeout(say, 1500);

        /* E-posta alan adında yazım hatası (gmial.com): düzeltmesi önerilir, müşteri dokunursa yazılır */
        const ALANLAR = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'yandex.com', 'windowslive.com'];
        const GECERLI = ['mail.com', 'ymail.com', 'email.com', 'gmx.com', 'live.com', 'yandex.ru', 'hotmail.co', 'outlook.com.tr', 'hotmail.com.tr', 'yahoo.com.tr', 'yandex.com.tr'];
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
        const eposta = adres.querySelector('input[name="email"]');
        const oneri = adres.querySelector('[data-tbo-eposta]');
        if (eposta && oneri) {
            eposta.addEventListener('blur', () => {
                const p = eposta.value.trim().toLowerCase().split('@');
                let dogru = '';
                if (p.length === 2 && p[0] && p[1] && !ALANLAR.includes(p[1]) && !GECERLI.includes(p[1])) {
                    dogru = ALANLAR.find((a) => uzaklik(p[1], a) <= 2) || '';
                }
                oneri.hidden = !dogru;
                if (dogru) {
                    oneri.textContent = `Bunu mu yazmak istedin? ${p[0]}@${dogru}`;
                    oneri.setAttribute('data-deger', `${p[0]}@${dogru}`);
                }
            });
            oneri.addEventListener('click', () => {
                eposta.value = oneri.getAttribute('data-deger');
                oneri.hidden = true;
                eposta.dispatchEvent(new Event('input', { bubbles: true }));
                eposta.dispatchEvent(new Event('change', { bubbles: true }));
            });
        }

        /* Adres metninde hiç rakam yoksa bina / daire numarası hatırlatılır; göndermeye engel değildir */
        const acikAdres = adres.querySelector('textarea[name="address"]');
        const adresNot = adres.querySelector('[data-tbo-adres-no]');
        if (acikAdres && adresNot) {
            acikAdres.addEventListener('blur', () => {
                const metin = acikAdres.value.trim();
                adresNot.hidden = metin.length < 10 || /[0-9]/.test(metin);
            });
        }
    }

    /* ---------- Sekme belleği (sessionStorage): yarım kalan adres ---------- */
    function bellek(ad, deger) {
        try {
            if (deger === undefined) {
                return JSON.parse(sessionStorage.getItem(ad) || 'null');
            }
            if (deger === null) {
                sessionStorage.removeItem(ad);
            } else {
                sessionStorage.setItem(ad, JSON.stringify(deger));
            }
        } catch { /* gizli sekme: saklanmaz, form yine çalışır */ }
        return null;
    }

    /* Boş gelen adres formu, aynı sekmede yarım kalan yazıyla doldurulur; T.C. ve fatura alanları saklanmaz. Adım geçilince silinir */
    if (adres) {
        const YAZI = ['name', 'lastname', 'email', 'phone', 'address'];
        const SECIM = ['city', 'district', 'neighborhood'];
        const taslak = bellek('tbAdresTaslak');
        const tsl = adres.querySelector('[data-tbo-tsl]');
        let yukleniyor = false;
        const uyar = (alan) => {
            alan.dispatchEvent(new Event('input', { bubbles: true }));
            alan.dispatchEvent(new Event('change', { bubbles: true }));
        };
        /* İl → ilçe → mahalle: her liste platformdan sonradan gelir, seçenek görününce seçilir */
        const secimYukle = (i, kalan) => {
            const alan = adres.elements[SECIM[i]];
            const deger = alan && taslak[SECIM[i]];
            if (!deger || !kalan) {
                yukleniyor = false;
                return;
            }
            if (![...alan.options].some((o) => o.value === deger)) {
                setTimeout(() => { secimYukle(i, kalan - 1); }, 300);
                return;
            }
            alan.value = deger;
            uyar(alan);
            setTimeout(() => { secimYukle(i + 1, 20); }, 300);
        };
        if (taslak && tsl && !adres.elements.name.value && !adres.elements.address.value) {
            yukleniyor = true;
            YAZI.forEach((ad) => {
                if (taslak[ad]) {
                    adres.elements[ad].value = taslak[ad];
                    uyar(adres.elements[ad]);
                }
            });
            secimYukle(0, 20);
            tsl.hidden = false;
            tsl.querySelector('[data-tbo-tsl-x]').addEventListener('click', () => {
                bellek('tbAdresTaslak', null);
                YAZI.forEach((ad) => { adres.elements[ad].value = ''; });
                tsl.hidden = true;
                adres.elements.name.focus();
            });
        }
        const taslakYaz = () => {
            if (yukleniyor) {
                return;
            }
            const kayit = {};
            [...YAZI, ...SECIM].forEach((ad) => {
                if (adres.elements[ad]) {
                    kayit[ad] = adres.elements[ad].value;
                }
            });
            bellek('tbAdresTaslak', kayit);
        };
        adres.addEventListener('input', taslakYaz);
        adres.addEventListener('change', taslakYaz);
    } else {
        bellek('tbAdresTaslak', null);
    }

    /* ---------- Kargo notu ve sipariş / hediye notu: platformun tek not alanına etiketli parçalar hâlinde yazılır
       ("KARGO: … · HEDİYE NOTU: … · HEDİYE PAKETİ: …"), sayfa yeniden açılınca aynı parçalardan geri okunur ---------- */
    const siparisNotu = document.getElementById('orderInputNotes');
    const kargoAlan = document.querySelector('[data-tbo-kn]');
    const notAlan = document.querySelector('[data-tbo-sn]');
    if (siparisNotu && kargoAlan && notAlan) {
        const paket = document.getElementById('orderInputGift');
        const hazir = [...document.querySelectorAll('[data-tbo-hn] button')];
        const tekSatir = (yazi) => yazi.replace(/\s+/g, ' ').replace(/ · /g, ', ').trim();
        const notlariYaz = () => {
            const parcalar = [];
            const kargo = [...hazir.filter((d) => d.getAttribute('aria-pressed') === 'true').map((d) => d.textContent), tekSatir(kargoAlan.value)]
                .filter(Boolean).join(', ');
            const not = tekSatir(notAlan.value);
            const hediye = !!paket && paket.checked;
            if (kargo) {
                parcalar.push(`KARGO: ${kargo}`);
            }
            if (not) {
                parcalar.push((hediye ? 'HEDİYE NOTU: ' : 'SİPARİŞ NOTU: ') + not);
            }
            if (hediye) {
                parcalar.push('HEDİYE PAKETİ: fiyat yazan belge koyma');
            }
            siparisNotu.value = parcalar.join(' · ');
            document.querySelector('[data-tbo-sn-b]').firstChild.textContent = hediye ? 'Hediye notu ' : 'Sipariş / hediye notu ';
        };

        siparisNotu.value.split(' · ').forEach((parca) => {
            parca = parca.trim();
            if (parca.indexOf('KARGO: ') === 0) {
                kargoAlan.value = parca.slice(7).split(', ').filter((p) => {
                    const dugme = hazir.find((d) => d.textContent === p);
                    if (dugme) {
                        dugme.setAttribute('aria-pressed', 'true');
                    }
                    return !dugme;
                }).join(', ');
            } else if (parca && parca.indexOf('HEDİYE PAKETİ:') !== 0 && parca.indexOf('HEDİYE: pakete') !== 0) {
                notAlan.value = parca.replace(/^(HEDİYE NOTU|SİPARİŞ NOTU|Hediye notu): /, '');
            }
        });

        hazir.forEach((d) => {
            d.addEventListener('click', () => {
                d.setAttribute('aria-pressed', d.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
                notlariYaz();
            });
        });
        kargoAlan.addEventListener('input', notlariYaz);
        notAlan.addEventListener('input', notlariYaz);
        if (paket) {
            paket.addEventListener('change', notlariYaz);
        }
        notlariYaz();
    }

    /* ---------- Sözleşme: tek kutu; aydınlatma alanı (kvkk_approval) ana kutuyla eşlenir ---------- */
    const sozForm = document.querySelector('.tbo-sz');
    const soz = document.getElementById('paymentAgreementChecbox');
    const kvkk = document.getElementById('paymentKvkkCheckbox');
    const sozNot = document.querySelector('[data-tbo-sz-not]');
    /* iyzico formu kendi düğmesiyle öder: onay oradaki kutudan da verilir, onaysız form kilitlidir */
    const iyBolum = document.querySelector('[data-tbo-iy]');
    const iyKutu = document.querySelector('[data-tbo-iy-c]');
    const iyNot = document.querySelector('[data-tbo-iy-n]');
    const iyForm = document.querySelector('[data-tbo-iy-form]');
    if (soz) {
        const esle = () => {
            if (kvkk) {
                kvkk.checked = soz.checked;
            }
            if (iyBolum && iyForm) {
                iyKutu.checked = soz.checked;
                iyForm.inert = !soz.checked;
                iyNot.textContent = soz.checked ? 'Tamam, aşağıdaki formdan öde. ÖDE düğmesine basınca toplam tutarı ödemeyi kabul edersin.' : 'Forma geçmek için kutuyu işaretle.';
                iyBolum.classList.remove('is-uyari');
            }
            if (soz.checked && sozForm) {
                sozForm.classList.remove('is-uyari');
                if (sozNot) {
                    sozNot.hidden = true;
                }
            }
        };
        soz.addEventListener('change', esle);
        esle();
        if (iyBolum && iyForm) {
            iyKutu.addEventListener('change', () => {
                soz.checked = iyKutu.checked;
                soz.dispatchEvent(new Event('change', { bubbles: true }));
            });
            /* Kilitli forma dokununca onay kutusuna götürülür */
            iyForm.parentNode.addEventListener('click', () => {
                if (soz.checked || !iyForm.classList.contains('active')) {
                    return;
                }
                iyBolum.classList.remove('is-uyari');
                void iyBolum.offsetWidth;
                iyBolum.classList.add('is-uyari');
                iyBolum.scrollIntoView({ behavior: 'smooth', block: 'center' });
                iyKutu.focus({ preventScroll: true });
            });
        }

        /* Onay düğmesi: kutu işaretsizse ödeme başlamaz, kutuya götürülür */
        document.addEventListener('click', (olay) => {
            const dugme = olay.target.closest && olay.target.closest('.tbo-cta--ode');
            if (!dugme || soz.checked) {
                return;
            }
            olay.preventDefault();
            olay.stopPropagation();
            if (sozForm) {
                sozForm.classList.remove('is-uyari');
                void sozForm.offsetWidth;
                sozForm.classList.add('is-uyari');
                if (sozNot) {
                    sozNot.hidden = false;
                }
                sozForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            soz.focus({ preventScroll: true });
        }, true);
    }

    /* ---------- Sipariş onayı: numarayı kopyala ---------- */
    const kopya = document.querySelector('[data-tbo-kopya]');
    const no = document.querySelector('[data-tbo-no]');
    if (kopya && no) {
        kopya.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(no.textContent.trim());
            } catch {
                return;
            }
            kopya.classList.add('is-ok');
            kopya.querySelector('span').textContent = 'Kopyalandı';
            setTimeout(() => {
                kopya.classList.remove('is-ok');
                kopya.querySelector('span').textContent = 'Kopyala';
            }, 1800);
        });
    }

    /* ---------- Sipariş onayı kartı: tutar, ürün ve alıcı aynı sayfadaki platform özetinden (T83 · .order-summary-v2) okunur.
     siparisOzeti bu adımda 0, siparisBilgileri başka bir müşterinin kaydını döndürüyor (23 Ara 2026), onlar kullanılmaz.
     Satın alma ölçümüne (data-tbo-ga4) yazılmaz: ölçümü Quka gönderiyor, ikinci kez sayılır ---------- */
    const ozet = no ? document.querySelector('.order-summary-v2') : null;
    if (no) {
        hesapTablosu();
    }
    if (ozet) {
        const metin = (oge) => oge ? oge.textContent.replace(/\s+/g, ' ').trim() : '';
        const teslimat = metin(ozet.querySelector('.table-bottom .info'));
        const tamAd = metin(ozet.querySelector('.table-bottom .name-2')).toLocaleLowerCase('tr-TR').replace(/(^|\s)\S/g, (h) => h.toLocaleUpperCase('tr-TR'));
        const bosluk = tamAd.lastIndexOf(' ');
        const kayit = {
            ad: bosluk > 0 ? tamAd.slice(0, bosluk) : '',
            soyad: bosluk > 0 ? tamAd.slice(bosluk + 1) : '',
            eposta: (teslimat.match(/[^\s:]+@[^\s]+/) || [''])[0],
            tel: (teslimat.match(/\+\d{10,15}/) || [''])[0],
            toplam: metin(ozet.querySelector('.table-footer .final')),
            urunler: [...ozet.querySelectorAll('.table-order-v2 > tbody > tr')].map((satir) => `${metin(satir.querySelector('.product .name'))} × ${Number.parseFloat(metin(satir.querySelector('.quantity')).replace(',', '.')) || 1}`)
        };
        /* Boş sepet ve takip sayfası için bu tarayıcıda 14 gün: yalnız numara, tutar, zaman (kişisel bilgi yazılmaz) */
        try {
            localStorage.setItem('tbSonSiparis', JSON.stringify({ no: no.textContent.trim(), tutar: kayit.toplam, zaman: Date.now() }));
        } catch { /* gizli sekme: kart gösterilmez */ }

        const tt = document.querySelector('[data-tbo-on-tt]');
        if (tt && kayit.toplam) {
            tt.querySelector('b').textContent = kayit.toplam;
            tt.hidden = false;
        }
        const liste = document.querySelector('[data-tbo-on-u]');
        if (liste && kayit.urunler.length) {
            kayit.urunler.forEach((ad) => {
                const satir = document.createElement('li');
                satir.textContent = ad;
                liste.appendChild(satir);
            });
            liste.hidden = false;
        }
        const ep = document.querySelector('[data-tbo-on-ep]');
        if (ep && kayit.eposta) {
            ep.textContent = kayit.eposta;
        }
        const hs = document.querySelector('[data-tbo-hs]');
        if (hs && kayit.ad && kayit.soyad && kayit.eposta) {
            hs.elements.name.value = kayit.ad;
            hs.elements.lastname.value = kayit.soyad;
            hs.elements.email.value = kayit.eposta;
            hs.elements.phone.value = kayit.tel;
            hs.querySelector('[data-tbo-hs-ad]').textContent = `${kayit.ad} ${kayit.soyad} · ${kayit.eposta}`;
            hs.hidden = false;
        }
    }
})();
