/* ÖNİZLEME (21 Ara 2026, ölçüldü): platformun /client/ AJAX istekleri (mini sepet, sepet güncelleme, hızlı sepet…) önizleme
   oturumunu taşımıyor ve CANLI temanın şablonlarıyla dönüyor: /client/Cart/listSummary → tilbev20 ".h-cpd-item";
   aynı istek ?theme_preview=mira2 ile → Mira ".tb-mini-liste". Yalnız platformun önizleme çubuğu (.preview-mode-toolbar)
   sayfadayken bu isteklere önizleme parametresi eklenir. Tema yayına alınınca çubuk olmadığı için hiçbir şey yapmaz. */
if (window.jQuery) {
    jQuery.ajaxPrefilter((secenek) => {
        const adres = secenek.url || '';
        if (adres.includes('/client/') && !adres.includes('theme_preview=') && document.querySelector('.preview-mode-toolbar')) {
            secenek.url = `${adres + (adres.includes('?') ? '&' : '?')}theme_preview=mira2`;
        }
    });
}

/* Ortak saniye sayacı (30 Ara 2026): sayfadaki bütün geri sayımlar tek zamanlayıcıdan beslenir. Sekme arkadayken durur, öne gelince
   hemen güncellenir; bir sayacın hatası ötekileri durdurmaz. tbHerSaniye(is) o sayacı durduran işlevi geri verir. */
const tbHerSaniye = (() => {
    const isler = new Set();
    let zaman = 0;

    function vur() {
        zaman = setTimeout(vur, 1000 - Date.now() % 1000);
        [...isler].forEach((is) => {
            try {
                is();
            } catch (hata) {
                console.error(hata);
            }
        });
    }

    document.addEventListener('visibilitychange', () => {
        clearTimeout(zaman);
        zaman = 0;
        if (!document.hidden && isler.size) {
            vur();
        }
    });

    return (is) => {
        isler.add(is);
        if (!zaman && !document.hidden) {
            zaman = setTimeout(vur, 1000 - Date.now() % 1000);
        }
        return () => {
            isler.delete(is);
            if (!isler.size) {
                clearTimeout(zaman);
                zaman = 0;
            }
        };
    };
})();

/* Süre sınırlı istek: yanıt gelmezse istek kesilir ve hata döner (varsayılan 15 sn) */
async function tbGetir(adres, secenek = {}, sure = 15000) {
    const kesici = new AbortController();
    const zaman = setTimeout(() => kesici.abort(), sure);
    try {
        return await fetch(adres, { ...secenek, signal: kesici.signal });
    } finally {
        clearTimeout(zaman);
    }
}

/* Ana içeriğe geç (#193 · 21 Ara 2026): her sayfada body'nin ilk öğesi olarak eklenir; hedef header ve kayan yazıdan sonraki
   ilk blok grubu (Blok Yönetimi grupları kimliksizdir, kimlik burada verilir). Görünüm: style.css .tb-atla */
(() => {
    function atlaKur() {
        const gruplar = document.querySelectorAll('body > .pattern-group');
        let hedef = null;
        for (const element of gruplar) {
            if (!element.querySelector('header, .tb-kayan')) {
                hedef = element;
                break;
            }
        }
        if (!hedef || document.querySelector('.tb-atla')) {
            return;
        }
        if (!hedef.id) {
            hedef.id = 'tb-icerik';
        }
        hedef.tabIndex = -1;
        const atla = document.createElement('a');
        atla.className = 'tb-atla';
        atla.href = `#${hedef.id}`;
        atla.textContent = 'Ana içeriğe geç';
        document.body.insertBefore(atla, document.body.firstChild);
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', atlaKur);
    } else {
        atlaKur();
    }
})();

/* Video penceresi (ana sayfa İzle & Keşfet, Keşfet sayfası, ürün sayfası): MP4 / WebM veya YouTube Shorts dikey oynar, altında ürün ve fiyat.
   kayitlar: { yt ya da video, gorsel, ad, fiyat, link }; birden çoksa önceki / sonraki düğmeleri çıkar. link yoksa (ürünün kendi sayfası)
   "Ürünü incele" pencereyi kapatır. YouTube denetim çubuğu kapalıdır (controls=0). Başlığı ve logoyu
   YouTube duraklatınca gösterir, kapatma ayarı yok; bağlantısız pencere için ürüne MP4 yüklenir (Bünyamin 28 Ara 2026 19:47). Esc, dış alan ve Kapat ile kapanır, odak geri döner. Görünüm: style.css .tb-vp */
function tbVideoPencere(liste, sira) {
    const onceki = document.activeElement;
    const kutu = document.createElement('div');
    kutu.className = 'tb-vp';
    kutu.setAttribute('role', 'dialog');
    kutu.setAttribute('aria-modal', 'true');
    kutu.setAttribute('aria-label', 'Ürün videosu');
    kutu.innerHTML = '<button type="button" class="tb-vp-o" data-yon="-1" aria-label="Önceki video"><i class="fas fa-angle-left" aria-hidden="true"></i></button>'
        + '<div class="tb-vp-i"><button type="button" class="tb-vp-x" aria-label="Videoyu kapat"><i class="fas fa-times" aria-hidden="true"></i></button>'
        + '<div class="tb-vp-v"></div><div class="tb-vp-u"><img alt=""><span class="tb-vp-m"><span></span><b></b></span><a>Ürünü incele</a></div></div>'
        + '<button type="button" class="tb-vp-o is-son" data-yon="1" aria-label="Sonraki video"><i class="fas fa-angle-right" aria-hidden="true"></i></button>';

    function goster() {
        const k = liste[sira];
        const alanV = kutu.querySelector('.tb-vp-v');
        const oge = document.createElement(k.yt ? 'iframe' : 'video');
        if (k.yt) {
            oge.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(k.yt)
                 }?autoplay=1&rel=0&playsinline=1&controls=0&fs=0&iv_load_policy=3`;
            oge.allow = 'autoplay; encrypted-media; picture-in-picture';
            oge.allowFullscreen = true;
            oge.title = 'Ürün videosu';
        } else {
            oge.src = k.video;
            oge.controls = true;
            oge.autoplay = true;
            oge.loop = true;
            oge.setAttribute('playsinline', '');
            oge.addEventListener('loadedmetadata', () => {
                kutu.style.setProperty('--tb-vp-oran', oge.videoWidth / oge.videoHeight || .5625);
            });
        }
        kutu.style.removeProperty('--tb-vp-oran');
        alanV.innerHTML = '';
        alanV.appendChild(oge);
        kutu.querySelector('.tb-vp-u img').src = k.gorsel;
        kutu.querySelector('.tb-vp-m span').textContent = k.ad;
        kutu.querySelector('.tb-vp-m b').textContent = k.fiyat;
        kutu.querySelector('.tb-vp-u a').href = k.link || '#';
    }

    function git(yon) {
        sira = (sira + yon + liste.length) % liste.length;
        goster();
    }

    function kapat() {
        document.removeEventListener('keydown', tus);
        document.body.classList.remove('hidden-scroll');
        kutu.remove();
        if (onceki?.focus) {
            onceki.focus();
        }
    }

    function tus(olay) {
        if (olay.key === 'Escape') {
            kapat();
        } else if (olay.key === 'ArrowLeft' || olay.key === 'ArrowRight') {
            git(olay.key === 'ArrowLeft' ? -1 : 1);
        }
    }

    kutu.addEventListener('click', (olay) => {
        const ok = olay.target.closest('.tb-vp-o');
        if (ok) {
            git(Number(ok.getAttribute('data-yon')));
        } else if (olay.target.closest('.tb-vp-u a') && !liste[sira].link) {
            olay.preventDefault();
            kapat();
        } else if (olay.target === kutu || olay.target.closest('.tb-vp-x')) {
            kapat();
        }
    });
    if (liste.length < 2) {
        kutu.querySelectorAll('.tb-vp-o').forEach((o) => { o.remove(); });
    }
    document.addEventListener('keydown', tus);
    document.body.classList.add('hidden-scroll');
    document.body.appendChild(kutu);
    goster();
    kutu.querySelector('.tb-vp-x').focus();
}

/* İzle & Keşfet: karttaki oynat düğmesi; önceki / sonraki aynı bölümdeki görünen kartlar arasında gezer */
function tbVideoAc(dugme) {
    const alan = dugme.closest('.owl-carousel, [data-tb-kesfet-l]') || document;
    const liste = [...alan.querySelectorAll('.tb-kart-oynat')].filter((d) => !d.closest('.owl-item.cloned, [hidden]'));
    tbVideoPencere(liste.map((d) => {
        const kart = d.closest('.card-product');
        return {
            yt: d.getAttribute('data-tb-yt-id'),
            video: d.getAttribute('data-tb-video'),
            gorsel: d.getAttribute('data-gorsel'),
            ad: kart.querySelector('.title').textContent.trim(),
            fiyat: kart.querySelector('.sale-price').textContent.trim(),
            link: kart.querySelector('a.c-p-i-link').href
        };
    }), Math.max(0, liste.indexOf(dugme)));
}

/* Ürün sayfası: "Videoyu izle" ve küçük görseldeki video aynı pencerede açılır (Bünyamin 28 Ara 2026 19:44) */
function tbYoutubeAc(kimlik) {
    if (!/^[\w-]{11}$/.test(kimlik)) {
        return;
    }
    const gorsel = document.querySelector('.tb-pd .tb-pd-sl img');
    const fiyat = document.querySelector('.tb-pd .tb-pd-fk .sale-price');
    tbVideoPencere([{
        yt: kimlik,
        gorsel: gorsel ? gorsel.currentSrc || gorsel.src : '',
        ad: document.querySelector('h1').textContent.trim(),
        fiyat: fiyat ? fiyat.textContent.trim() : ''
    }], 0);
}

/* İNDİRİMLİ ÜRÜNLER BAŞLIĞI (/indirimli-urunler · ozel-moduller/_indirimli.twig): geri sayım */
/* Sepet basamak indirimlerinin baktığı tutar: sepetteki ürünlerin toplamı (data-tb-brut) */
window.tbSepetMatrah = (kutu) => Math.max(0, Number.parseFloat(kutu.getAttribute('data-tb-brut')) || 0);

function tbIndirimKur(kutu) {
    const sayac = kutu.querySelector('[data-tb-ind-bitis]');

    function iki(n) {
        return (n < 10 ? '0' : '') + n;
    }

    if (sayac) {
        const bitis = new Date(sayac.getAttribute('data-tb-ind-bitis')).getTime();
        const yaz = () => {
            const kalan = Math.floor((bitis - Date.now()) / 1000);
            if (!(kalan > 0)) {
                sayac.hidden = true;
                durdur();
                return;
            }
            tbHaneYaz(sayac.querySelector('[data-s="g"]'), iki(Math.floor(kalan / 86400)));
            tbHaneYaz(sayac.querySelector('[data-s="s"]'), iki(Math.floor(kalan % 86400 / 3600)));
            tbHaneYaz(sayac.querySelector('[data-s="d"]'), iki(Math.floor(kalan % 3600 / 60)));
            tbHaneYaz(sayac.querySelector('[data-s="n"]'), iki(kalan % 60));
        };
        const durdur = tbHerSaniye(yaz);
        yaz();
    }
}

/* KEŞFET SAYFASI (/izle-kesfet · ozel-moduller/_kesfet.twig): arama + kategori + sıralama, sayfadaki kartlar üzerinde */
function tbKesfetKur(kok) {
    const liste = kok.querySelector('[data-tb-kesfet-l]');
    const kartlar = [...liste.querySelectorAll('[data-tb-izle-k]')].map((k, i) => {
        const fiyat = k.querySelector('.sale-price').textContent.replace(/[^\d,]/g, '').replace(',', '.');
        const ind = k.querySelector('.discount');
        return { k, i, ad: k.querySelector('.title').textContent.trim(), kat: k.getAttribute('data-kat'), fiyat: Number.parseFloat(fiyat) || 0,
            ind: ind ? Number.parseInt(ind.textContent.replace(/\D/g, ''), 10) || 0 : 0 };
    });
    const ara = kok.querySelector('[data-tb-kesfet-ara]');
    const sirala = kok.querySelector('[data-tb-kesfet-sira]');
    const cipler = kok.querySelector('[data-tb-kesfet-kat]');
    let secili = '';
    const kucuk = (m) => m.toLocaleLowerCase('tr');
    const duzen = {
        az (a, b) { return a.ad.localeCompare(b.ad, 'tr'); },
        za (a, b) { return b.ad.localeCompare(a.ad, 'tr'); },
        ucuz (a, b) { return a.fiyat - b.fiyat; },
        pahali (a, b) { return b.fiyat - a.fiyat; },
        indirim (a, b) { return b.ind - a.ind || a.i - b.i; }
    };

    function cip(ad, deger, adet) {
        const d = document.createElement('button');
        d.type = 'button';
        d.textContent = ad;
        d.appendChild(document.createElement('small')).textContent = adet;
        d.setAttribute('aria-pressed', String(deger === secili));
        d.classList.toggle('is-on', deger === secili);
        d.addEventListener('click', () => {
            secili = deger;
            cipler.querySelectorAll('button').forEach((x) => {
                x.classList.toggle('is-on', x === d);
                x.setAttribute('aria-pressed', String(x === d));
            });
            uygula();
        });
        cipler.appendChild(d);
    }

    function uygula() {
        const kelimeler = kucuk(ara.value).split(/\s+/).filter(Boolean);
        let say = 0;
        [...kartlar].sort(duzen[sirala.value] || ((a, b) => a.i - b.i)).forEach((o) => {
            const metin = kucuk(`${o.ad} ${o.kat}`);
            const uygun = (!secili || o.kat === secili) && kelimeler.every((w) => metin.includes(w));
            o.k.hidden = !uygun;
            say += uygun ? 1 : 0;
            liste.appendChild(o.k);
        });
        kok.querySelector('[data-tb-kesfet-say]').textContent = `${say} ${kok.getAttribute('data-birim') || 'video'}`;
        kok.querySelector('[data-tb-kesfet-yok]').hidden = say > 0;
    }

    const adet = {};
    kartlar.forEach((o) => { if (o.kat) { adet[o.kat] = (adet[o.kat] || 0) + 1; } });
    cip('Tümü', '', kartlar.length);
    Object.keys(adet).sort((a, b) => adet[b] - adet[a] || a.localeCompare(b, 'tr')).forEach((ad) => { cip(ad, ad, adet[ad]); });
    ara.addEventListener('input', uygula);
    sirala.addEventListener('change', uygula);
    kok.querySelector('[data-tb-kesfet-sil]').addEventListener('click', () => {
        ara.value = '';
        cipler.querySelector('button').click();
    });
    uygula();
}

$(() =>{
    /* Sidebar Buttons */
    $(".btn-sidebar-user").click(() => {
        $('.op-black').toggleClass("hide").toggleClass("show");
        $('body').toggleClass("hidden-scroll");
        $('.sidebar-user').toggleClass("active");
    });
    $(".btn-sidebar-menu, .mobile-menu-close").click(() => {
       $('.op-black').toggleClass("hide").toggleClass("show");
       $('body').toggleClass("hidden-scroll");
       $('.sidebar-menu').toggleClass("active");
       $('.sidebar-menu-type-2').toggleClass("active");
   });
    $(".op-black").click(() => {
        $('.op-black').toggleClass("hide").toggleClass("show");
        if ( $(".sidebar-user").is(".active")){
            $('.sidebar-user').toggleClass("active");
            $('body').toggleClass("hidden-scroll");
        }
        if ( $(".sidebar-menu").is(".active")){
            $('.sidebar-menu').toggleClass("active");
            $('body').toggleClass("hidden-scroll");
        }
    });

    /* Klavye: açılan panele odak girer, Esc kapatır ve odak açan düğmeye döner (WCAG 2.4.3, 24 Ara 2026) */
    const acikPanel = '.sidebar-user.active, .sidebar-menu-type-2.active';
    let panelDugmesi = null;
    $(".btn-sidebar-user, .btn-sidebar-menu").click(function () {
        const panel = document.querySelector(acikPanel);
        if (panel) {
            panelDugmesi = this;
            panel.setAttribute('tabindex', '-1');
            panel.focus({ preventScroll: true });
        }
    });
    $(document).on('keydown', (olay) => {
        const panel = olay.key === 'Escape' ? document.querySelector(acikPanel) : null;
        if (!panel) {
            return;
        }
        $(panel.classList.contains('sidebar-user') ? '.btn-sidebar-user' : '.mobile-menu-close').first().triggerHandler('click');
        if (panelDugmesi) {
            panelDugmesi.focus({ preventScroll: true });
            panelDugmesi = null;
        }
    });

    /* Sidebar Categories */
    let show_sidebar_categories = false;
    $(".btn-sidebar-categories").click(function () {
        $('.sidebar-menu .categories').slideToggle("fast");
        if (show_sidebar_categories){
            $(this).find('i').removeClass("fa-angle-up").addClass("fa-angle-down");
        }else{
            $(this).find('i').removeClass("fa-angle-down").addClass("fa-angle-up");
        }
        show_sidebar_categories = !show_sidebar_categories;
    });
    $(".btn-categories-show").click(function () {
        const id = $(this).data('id');
        $(`.sidebar-menu .categories .categories-list-${id}`).slideToggle("fast");
        $(`.sidebar-menu-type-2 .categories .categories-list-${id}`).slideToggle("fast");
    });

    let header_hover = false;
    $('.header-cart-hover').hover(() =>{
        if (!header_hover){
            showCartBox();
        }
        header_hover = true;
    }, () =>{
        header_hover = false;
    });

    /* İzle & Keşfet: karttaki oynat düğmesi videoyu pencerede açar */
    $(document).on('click', '.tb-kart-oynat', function (olay) {
        olay.preventDefault();
        tbVideoAc(this);
    });
    document.querySelectorAll('[data-tb-kesfet]').forEach(tbKesfetKur);
    document.querySelectorAll('[data-tb-ind-k]').forEach(tbIndirimKur);

    /* Story oku (ana-story.twig): bilgisayarda taşan kategorileri kaydırır, sona gelince başa döner */
    document.querySelectorAll('[data-tb-story-ok]').forEach((ok) => {
        const serit = ok.parentNode.querySelector('.tb-story');
        const sonda = () => serit.scrollLeft + serit.clientWidth >= serit.scrollWidth - 8;
        const tazele = () => {
            ok.hidden = serit.scrollWidth <= serit.clientWidth + 8;
            ok.classList.toggle('is-son', sonda());
        };
        ok.addEventListener('click', () => {
            serit.scrollTo({ left: sonda() ? 0 : serit.scrollLeft + serit.clientWidth * .6, behavior: 'smooth' });
        });
        serit.addEventListener('scroll', tazele, { passive: true });
        window.addEventListener('resize', tazele);
        tazele();
    });

    /* Ana sayfa SEO metni (ana-katdizin.twig): üç satır görünür, düğme devamını açar; gizli bağlantıya klavyeyle gelinirse kendiliğinden açılır */
    document.querySelectorAll('[data-tb-katdizin]').forEach((d) => {
        const metin = document.getElementById(d.getAttribute('aria-controls'));
        const ayarla = (acik) => {
            metin.classList.toggle('is-acik', acik);
            d.setAttribute('aria-expanded', acik ? 'true' : 'false');
            d.firstElementChild.textContent = acik ? 'Daha az göster' : 'Devamını oku';
        };
        d.addEventListener('click', () => {
            const acik = d.getAttribute('aria-expanded') !== 'true';
            ayarla(acik);
            if (!acik) {
                metin.parentNode.scrollIntoView({ block: 'nearest' });
            }
        });
        metin.addEventListener('focusin', (o) => {
            if (o.target.offsetTop + o.target.offsetHeight > metin.clientHeight) {
                metin.scrollTop = 0;
                ayarla(true);
            }
        });
    });

    /* Footer (footer.twig .tbf-col): telefonda sütunlar kapalı başlar, dokununca açılır; masaüstünde hep açık */
    if (window.matchMedia && window.matchMedia('(max-width: 767.98px)').matches) {
        document.querySelectorAll('.tbf-col[open]').forEach((d) => { d.open = false; });
        document.querySelectorAll('.tbf').forEach((f) => { f.classList.add('is-hazir'); });
    }
});

function showLoader(){
    $('.overlay').removeClass('d-none');
}

function hideLoader(){
    $('.overlay').addClass('d-none');
}

function showAlert(data, callback){
    const config = {
        title: data.title ? data.title : '',
        text: data.text ? data.text : '',
        icon: data.status ? data.status : '',
        timer: swal_alert_timer * 1000
    };
    if (data.buttons){
        config.buttons = true;
    }
    if (data.buttonTitle){
        config.button = data.buttonTitle;
    }
    if (!data.buttons && !data.buttonTitle){
        config.buttons = false;
    }
    
    config.timerProgressBar = true;
    if (data.buttonList){
        config.buttons = data.buttonList;
        swal(config).then(callback);
    }else{
        swal(config);
    }
}


function showCartBox(){
     fetchCartAjax();
}

function addCartSuccessEvent(id, page, settings, data, result){
    /* Sepete eklenince: masaüstünde mini sepet "eklendi" notuyla açılır, telefonda alttan balon çıkar
       (aşağıdaki "HEADER" bölümü, tilbev20 ile aynı davranış). Bölüm yüklenmediyse yalnız mini sepet yenilenir.
       Platform bu işlevi yalnız ekleme başarılıysa çağırır; ürün sayfası (sabit çubuk, kargo adımı) olayı dinler. */
    window.dispatchEvent(new CustomEvent('tb-sepete-eklendi', { detail: { id } }));
    if (typeof window.tbSepeteEklendi === 'function') {
        window.tbSepeteEklendi(result && result.message);
        return;
    }
    showCartBox();
}

/* Bağlantı kesilince müşteri boşuna beklemesin: üstte kısa bilgi; bağlantı gelince kendiliğinden kapanır */
(() => {
    let kutu = null;
    let saat = 0;
    function goster(metin, tamam) {
        if (!kutu) {
            kutu = document.createElement('div');
            kutu.className = 'tb-ag';
            kutu.setAttribute('role', 'status');
            document.body.appendChild(kutu);
        }
        clearTimeout(saat);
        kutu.textContent = metin;
        kutu.classList.toggle('is-ok', !!tamam);
        kutu.hidden = false;
        if (tamam) {
            saat = setTimeout(() => { kutu.hidden = true; }, 2500);
        }
    }
    window.addEventListener('offline', () => { goster('İnternet bağlantın kesildi. Sepetin duruyor, bağlantı gelince devam edebilirsin.'); });
    window.addEventListener('online', () => { goster('Bağlantın geri geldi, devam edebilirsin.', true); });
})();

/* Blog yazısı: okundukça dolan ilerleme çizgisi (moduller/bloglar/icerik.twig ▸ data-tb-okuma) */
$(() => {
    const cizgi = document.querySelector('[data-tb-okuma] i');
    const yazi = document.querySelector('[data-tb-okuma-yazi]');
    if (!cizgi || !yazi) {
        return;
    }
    let bekliyor = false;
    function ciz() {
        const k = yazi.getBoundingClientRect();
        const yol = k.height - window.innerHeight * .6;
        bekliyor = false;
        cizgi.style.transform = `scaleX(${Math.max(0, Math.min(1, yol > 0 ? (window.innerHeight * .4 - k.top) / yol : 1))})`;
    }
    window.addEventListener('scroll', () => {
        if (!bekliyor) {
            bekliyor = true;
            requestAnimationFrame(ciz);
        }
    }, { passive: true });
    ciz();
});

/* Şifre alanları: göster / gizle düğmesi (giriş, üye ol, şifre yenileme ve platformun giriş penceresi · 23 Ara 2026).
   "Üye ol" sekmesi gizliyken ölçülemeyen telefon alanının ülke kodu boşluğu, sekme açılınca bayrağın enine göre verilir. */
$(() => {
    function sifreGoster() {
        document.querySelectorAll('input[type="password"]').forEach((g) => {
            if (g.closest('.tb-sfr')) {
                return;
            }
            const kap = document.createElement('span');
            const dugme = document.createElement('button');
            kap.className = 'tb-sfr';
            dugme.type = 'button';
            dugme.className = 'tb-sfr-d';
            dugme.setAttribute('aria-pressed', 'false');
            const ad = g.name === 'password2' ? 'Şifre tekrarını' : 'Şifreyi';
            dugme.setAttribute('aria-label', `${ad} göster`);
            dugme.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/><path class="is-cizgi" d="M4 20 20 4"/></svg>';
            dugme.addEventListener('click', () => {
                const acik = g.type === 'password';
                g.type = acik ? 'text' : 'password';
                dugme.setAttribute('aria-pressed', acik ? 'true' : 'false');
                dugme.setAttribute('aria-label', ad + (acik ? ' gizle' : ' göster'));
            });
            g.parentNode.insertBefore(kap, g);
            kap.appendChild(g);
            kap.appendChild(dugme);
        });
    }
    function ulkeKodu() {
        document.querySelectorAll('.iti .form-phone-control').forEach((g) => {
            const bayrak = g.closest('.iti').querySelector('.iti__flag-container');
            if (bayrak?.offsetWidth) {
                g.style.paddingLeft = `${bayrak.offsetWidth + 6}px`;
            }
        });
    }
    /* Eksik ya da yanlış alan sunucuya gitmeden, kendi altında yazar; ilk hatalı alana odaklanılır. Sunucunun denetimi ve iletileri aynen
       sürer. Kurallar canlıda ölçüldü (28 Ara 2026): ad, soyad, e-posta ve şifre zorunlu, şifre en az 6 karakter */
    const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    function hataBul(form, alan) {
        const kayit = form.matches('.common-register-form');
        const deger = alan.value.trim();
        switch (alan.name) {
        case 'name': return kayit && !deger ? 'Adını yaz' : '';
        case 'lastname': return kayit && !deger ? 'Soyadını yaz' : '';
        case 'email': return !deger ? 'E-posta adresini yaz' : (kayit || form.matches('.password-form')) && !EPOSTA.test(deger) ? 'E-postayı ornek@site.com biçiminde yaz' : '';
        case 'password': return !alan.value ? 'Şifreni yaz' : kayit && alan.value.length < 6 ? 'Şifren en az 6 karakter olmalı' : '';
        case 'password2': return kayit && alan.value !== form.elements.password.value ? 'İki şifre aynı değil' : '';
        case 'phone': return kayit && form.elements.newsletter_sms?.checked && deger.replace(/\D/g, '').length < 12 ? 'SMS almak için telefon numaranı yaz' : '';
        case 'user_rules': return kayit && !alan.checked ? 'Üye olmak için sözleşmeyi onayla' : '';
        }
        return '';
    }
    function hataYaz(alan, metin) {
        const kap = alan.closest('.tb-sfr, .iti') || (alan.type === 'checkbox' ? alan.parentNode : alan);
        let not = document.getElementById(`${alan.id}-hata`);
        const ipucu = (alan.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== `${alan.id}-hata`);
        if (metin && !not) {
            not = document.createElement('span');
            not.className = 'tb-uy-hata';
            not.id = `${alan.id}-hata`;
            kap.parentNode.insertBefore(not, kap.nextSibling);
        }
        if (metin) {
            not.textContent = metin;
            alan.setAttribute('aria-invalid', 'true');
            ipucu.push(not.id);
        } else {
            if (not) {
                not.remove();
            }
            alan.removeAttribute('aria-invalid');
        }
        if (ipucu.length) {
            alan.setAttribute('aria-describedby', ipucu.join(' '));
        } else {
            alan.removeAttribute('aria-describedby');
        }
    }
    document.addEventListener('submit', (olay) => {
        const form = olay.target;
        if (!form.matches('.login-form, .common-register-form, .password-form')) {
            return;
        }
        let ilk = null;
        [...form.elements].forEach((alan) => {
            if (!alan.id || !alan.name) {
                return;
            }
            const metin = hataBul(form, alan);
            hataYaz(alan, metin);
            ilk = ilk || (metin ? alan : null);
        });
        if (ilk) {
            olay.preventDefault();
            olay.stopImmediatePropagation();
            ilk.scrollIntoView({ block: 'center' });
            ilk.focus({ preventScroll: true });
        }
    }, true);
    $(document).on('input change', '.login-form [aria-invalid], .common-register-form [aria-invalid], .password-form [aria-invalid]', function () {
        hataYaz(this, hataBul(this.form, this));
    });
    /* Yıldızlı alanlar ekran okuyucuya zorunlu diye bildirilir; ülke kodu eklentisinin kapattığı otomatik doldurma telefonda açılır */
    document.querySelectorAll('.common-register-form').forEach((form) => {
        ['name', 'lastname', 'email', 'password', 'password2', 'user_rules'].forEach((ad) => {
            form.elements[ad].setAttribute('aria-required', 'true');
        });
        form.elements.phone.setAttribute('autocomplete', 'tel');
    });
    /* Sosyal girişin eklediği geçersiz dönüş adresi adres çubuğunda kalmaz */
    if (/[?&]returnUrl=(undefined|null)?(&|$)/.test(location.search)) {
        const temiz = new URL(location.href);
        temiz.searchParams.delete('returnUrl');
        history.replaceState(history.state, '', temiz.pathname + temiz.search + temiz.hash);
    }

    sifreGoster();
    $(document).on('shown.bs.modal', sifreGoster).on('shown.bs.tab', ulkeKodu);
});

/* Ekran okuyucu adları: platformun bastığı, tema dosyası olmayan adsız düğme ve kutular (favoriden çıkar,
   fiyat süzgeci, hesap formu, paylaşım). Görünüm değişmez; AJAX ile gelenler için dönüşte yeniden bakılır. */
$(() => {
    const ADLAR = [
        ['a.btn-remove', 'Favorilerden çıkar'],
        ['.jssocials-share-link', 'Bu sayfayı paylaş'],
        ['.collections-body .btn.edit, .btn.btn-link.edit', 'Koleksiyonu düzenle'],
        ['a.images', 'Koleksiyonu aç'],
        ['.category-filter-price-box button, .price-filter button, [data-smart-cat-filter] button.btn', 'Fiyat aralığını uygula'],
        ['.select-wrapper select[name="status"]', 'Siparişleri duruma göre süz'],
        ['select[name="country"]', 'Ülke'],
        ['select[name="city"]', 'Şehir'],
        ['select[name="district"]', 'İlçe'],
        ['select[name="neighborhood"]', 'Mahalle']
    ];
    /* Hesap ayarları (platform formu): telefon klavyesi ve otomatik doldurma */
    const DOLDUR = { name: 'given-name', lastname: 'family-name', email: 'email', mobile_phone: 'tel', address: 'street-address' };
    const KLAVYE = { email: 'email', mobile_phone: 'tel', national_id: 'numeric' };
    let sira = 0;
    function adla() {
        document.querySelectorAll('.user-info-form .form-control').forEach((e) => {
            if (DOLDUR[e.name]) {
                e.setAttribute('autocomplete', DOLDUR[e.name]);
            }
            if (KLAVYE[e.name]) {
                e.setAttribute('inputmode', KLAVYE[e.name]);
            }
        });
        document.querySelectorAll('[placeholder="Başlagıç Tarihi"]').forEach((e) => { e.placeholder = 'Başlangıç Tarihi'; });
        ADLAR.forEach((a) => {
            document.querySelectorAll(a[0]).forEach((e) => {
                if (!e.hasAttribute('aria-label') && !e.title && !(e.labels?.length) && (e.tagName === 'SELECT' || !e.textContent.trim())) {
                    e.setAttribute('aria-label', a[1]);
                }
            });
        });
        /* Etiketi yan yana duran ama bağlı olmayan form alanları */
        document.querySelectorAll('.form-group > label:not([for]), .q-form-group > label:not([for])').forEach((l) => {
            const alan = l.parentNode.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea');
            if (alan && !(alan.labels?.length)) {
                alan.id = alan.id || `tbAlan${++sira}`;
                l.htmlFor = alan.id;
            }
        });
    }
    let saat;
    adla();
    $(document).ajaxComplete(() => {
        clearTimeout(saat);
        saat = setTimeout(adla, 300);
    });
});

/* Bayilik başvurusu (platform modülü T79, tema dosyası yok): TC alanı zorunlu (Bünyamin denedi, 22 Ara 2026) ama ortak dil metni
   "( Zorunlu Değil )" diyor. Yıldızlı etikette bu ek çıkarılır; metnin ortak kullanıldığı Hesap Ayarları etkilenmez.
   Alan 11 rakam ister, eksikse form gönderilmez (Bünyamin 23 Ara 2026 18:59: bayilik için resmî olsun). */
$(() => {
    $('.p-g-mod-t-79 label').has('.text-danger').contents().filter(function () {
        return this.nodeType === 3 && /zorunlu değil/i.test(this.nodeValue);
    }).each(function () {
        this.nodeValue = this.nodeValue.replace(/[(][^)]*[)]/, '');
    });
    $('.p-g-mod-t-79 [name="national_id"]').attr({
        required: true,
        inputmode: 'numeric',
        maxlength: 11,
        pattern: '[1-9][0-9]{10}',
        title: 'T.C. kimlik numaranı 11 rakam olarak yaz'
    });
});

/* BELGE PENCERESİ: sözleşme, ön bilgilendirme ve aydınlatma metinleri resmî belge olarak açılır (style.css .tb-belge).
   Metne dokunulmaz; yalnız panelden gelen satır içi stiller kaldırılıp bölümlere sınıf verilir */
$(document).on('show.bs.modal', '.native-modal', function () {
    const metin = this.querySelector('.payment-agreement-text, .user-agreement-text');
    if (!metin || this.classList.contains('tb-belge')) {
        return;
    }
    this.classList.add('tb-belge');
    [...metin.querySelectorAll('style, script')].forEach((x) => { x.remove(); });
    [...metin.querySelectorAll('[style]')].forEach((x) => {
        if (x.style.display === 'flex') {
            x.classList.add('tb-bg-iki');
        } else if (x.tagName === 'DIV' && x.style.borderRadius) {
            x.classList.add('tb-bg-kutu');
        } else if (x.tagName === 'P' && +x.style.fontWeight >= 600) {
            x.classList.add('tb-bg-alt');
        }
        if (x.style.textAlign === 'right') {
            x.classList.add('text-right');
        }
        x.removeAttribute('style');
    });
    [...metin.querySelectorAll('table')].forEach((x) => {
        x.classList.remove('table');
        if (x.querySelector('tr > :nth-child(3)')) {
            x.classList.add('tb-bg-genis');
        }
    });
    const baslik = metin.querySelector('h1');
    const logo = document.querySelector('header img[alt="Tilbe Home"], .tb-oh-logo img');
    if (baslik) {
        baslik.parentNode.classList.add('tb-bg-bas');
        if (logo) {
            const damga = document.createElement('img');
            damga.className = 'tb-bg-logo';
            damga.src = logo.currentSrc || logo.src;
            damga.alt = 'Tilbe Home';
            baslik.parentNode.insertBefore(damga, baslik);
        }
    }
});

/* Giriş penceresi (platform penceresi loginPage, tema dosyası yok): giriş sayfasıyla aynı düzen. Sıra: alanlar, şifremi unuttum,
   Giriş Yap, "veya", Google / Facebook, üye ol satırı. Bağlantılar ve gönderim platformundur; yalnız yerleri ve yazıları düzenlenir. */
$(document).on('show.bs.modal', '.native-modal', function () {
    const form = this.querySelector('.login-form-modal');
    if (!form || form.classList.contains('is-hazir')) {
        return;
    }
    const kap = form.querySelector('.buttons');
    const giris = kap && kap.querySelector('[type="submit"]');
    const uye = kap && kap.querySelector('a[href*="uye-ol"]');
    if (!giris || !uye) {
        return;
    }
    const ekle = (etiket, sinif, metin) => {
        const o = document.createElement(etiket);
        o.className = sinif;
        o.textContent = metin;
        return o;
    };
    const sosyal = ekle('div', 'tb-gp-s', '');
    const unut = ekle('a', 'tb-gp-u', 'Şifremi unuttum');
    const alt = ekle('p', 'tb-gp-a', 'Hesabın yok mu? ');
    unut.href = '/uye-giris?sayfa=sifre';
    [['.btn-google-login', 'Google'], ['.btn-fb-login', 'Facebook']].forEach((x) => {
        const a = kap.querySelector(x[0]);
        if (a) {
            a.lastChild.nodeValue = x[1];
            a.className = `tb-gp-b is-${x[1].toLowerCase()}`;
            a.setAttribute('aria-label', `${x[1]} ile giriş yap`);
            sosyal.appendChild(a);
        }
    });
    giris.textContent = 'Giriş Yap';
    uye.textContent = 'Üye ol';
    uye.className = 'tb-gp-uye';
    alt.appendChild(uye);
    kap.textContent = '';
    kap.appendChild(unut);
    kap.appendChild(giris);
    if (sosyal.children.length) {
        kap.appendChild(ekle('span', 'tb-gp-v', 'veya'));
        kap.appendChild(sosyal);
    }
    kap.appendChild(alt);
    form.insertBefore(ekle('p', 'tb-gp-m', 'Siparişlerini takip et, favorilerin ve alarmların hep yanında olsun.'), form.firstChild);
    form.querySelector('[name="email"]').setAttribute('autocomplete', 'username');
    form.querySelector('[name="password"]').setAttribute('autocomplete', 'current-password');
    form.classList.add('is-hazir');
});

/* Görsel büyütme (platform fancyBox 3): düğme adları Türkçe. Kütüphane sayfaya sonradan yüklenir; dil, açan tıklamadan hemen önce verilir */
document.addEventListener('click', () => {
    if (!$.fancybox || $.fancybox.defaults.lang === 'tr') {
        return;
    }
    $.fancybox.defaults.lang = 'tr';
    $.fancybox.defaults.i18n.tr = {
        CLOSE: 'Kapat', NEXT: 'Sonraki', PREV: 'Önceki', ERROR: 'Görsel açılamadı. Biraz sonra tekrar dene.', PLAY_START: 'Slayt gösterisini başlat',
        PLAY_STOP: 'Slayt gösterisini durdur', FULL_SCREEN: 'Tam ekran', THUMBS: 'Küçük görseller', DOWNLOAD: 'İndir', SHARE: 'Paylaş', ZOOM: 'Yakınlaştır'
    };
}, true);

/* Yorum penceresi (platform userProductComment): aydınlatma metni bir bilgilendirmedir, "kabul" istenmez ve kutu işaretli gelmez; örnek yorum
   müşteriyi yönlendirmez. Bütün pencerelerde kapatma düğmesinin adı Türkçe (27 Ara 2026) */
$(document).on('show.bs.modal', '.native-modal', function () {
    const kapat = this.querySelector('.modal-header .close');
    const kutu = this.querySelector('.comment-form [name="user_rules"]');
    const yazi = kutu && this.querySelector(`label[for="${kutu.id}"]`);
    if (kapat) {
        kapat.setAttribute('aria-label', 'Kapat');
    }
    if (!yazi || kutu.classList.contains('is-hazir')) {
        return;
    }
    kutu.classList.add('is-hazir');
    kutu.checked = false;
    yazi.lastChild.textContent = ' okudum.';
    this.querySelector('.comment-form [name="comment"]').placeholder = 'Ürünü kullanırken neyi beğendin, neyi beğenmedin?';
});

/* Kişisel veri alan pencereler (satıcıya sor, telefonla sipariş): platform formunda aydınlatma metni bağlantısı yok, ileti onayının üstüne eklenir (KVKK m.10) */
$(document).on('show.bs.modal', '.native-modal', function () {
    const onay = this.querySelector('form [name="newsletter_email"]');
    if (!onay || this.querySelector('.tb-kvkk')) {
        return;
    }
    const satir = onay.closest('.checkbox-group, .form-group') || onay.parentNode;
    const not = document.createElement('p');
    not.className = 'tb-kvkk';
    not.innerHTML = 'Bilgilerini talebini yanıtlamak için kullanırız. <a href="/kvkk-aydinlatma-metni" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>';
    satir.parentNode.insertBefore(not, satir);
});

/* Satıcıya soru penceresi (platform productSuggestion): beş onay kutusu yerine tek "Konu" listesi. Kutular formda durur ve listeyle
   işaretlenir; gönderilen veri aynıdır. "Ürün hakkında sorum var" seçiliyken hiçbir kutu işaretlenmez. */
$(document).on('show.bs.modal', '.native-modal', function () {
    const form = this.querySelector('.product-suggestion-form');
    const kutular = form ? form.querySelectorAll('[name="suggestions[]"]') : [];
    if (!kutular.length || form.classList.contains('is-hazir')) {
        return;
    }
    const grup = document.createElement('div');
    const etiket = document.createElement('label');
    const kap = document.createElement('div');
    const dugme = document.createElement('button');
    const liste = document.createElement('ul');
    const konular = [['', 'Ürün hakkında sorum var']];
    grup.className = 'form-group';
    kap.className = 'tb-sec';
    etiket.textContent = 'Konu';
    etiket.htmlFor = dugme.id = 'tb-soru-konu';
    dugme.type = 'button';
    dugme.className = 'form-control';
    dugme.setAttribute('aria-haspopup', 'listbox');
    liste.setAttribute('role', 'listbox');
    liste.setAttribute('aria-label', 'Konu');
    kutular.forEach((k) => {
        const satir = k.closest('.checkbox-group');
        konular.push([k.value, satir.querySelector('label').textContent.trim()]);
        satir.hidden = true;
    });
    konular.forEach((k) => {
        const o = document.createElement('li');
        o.setAttribute('role', 'option');
        o.tabIndex = -1;
        o.textContent = k[1];
        o.addEventListener('click', () => {
            sec(k, o);
            ac(false);
        });
        liste.appendChild(o);
    });

    function sec(k, o) {
        dugme.textContent = k[1];
        [...liste.children].forEach((x) => {
            x.setAttribute('aria-selected', x === o ? 'true' : 'false');
        });
        kutular.forEach((x) => {
            x.checked = x.value === k[0];
        });
    }

    function goster(acik) {
        liste.hidden = !acik;
        dugme.setAttribute('aria-expanded', acik ? 'true' : 'false');
    }

    function ac(acik) {
        goster(acik);
        (acik ? liste.querySelector('[aria-selected="true"]') : dugme).focus();
    }

    dugme.addEventListener('click', () => {
        ac(liste.hidden);
    });
    /* Klavye: ok tuşları gezer, Enter / boşluk seçer, Esc yalnız listeyi kapatır */
    kap.addEventListener('keydown', (olay) => {
        const o = document.activeElement;
        if (olay.key === 'Escape' && !liste.hidden) {
            olay.stopPropagation();
            ac(false);
        } else if (olay.key === 'ArrowDown' || olay.key === 'ArrowUp') {
            olay.preventDefault();
            if (liste.hidden) {
                ac(true);
            } else {
                ((olay.key === 'ArrowDown' ? o.nextElementSibling : o.previousElementSibling) || o).focus();
            }
        } else if ((olay.key === 'Enter' || olay.key === ' ') && o.parentNode === liste) {
            olay.preventDefault();
            o.click();
        }
    });
    form.addEventListener('click', (olay) => {
        if (!liste.hidden && !kap.contains(olay.target)) {
            goster(false);
        }
    });
    sec(konular[0], liste.firstChild);
    goster(false);
    kap.appendChild(dugme);
    kap.appendChild(liste);
    grup.appendChild(etiket);
    grup.appendChild(kap);
    kutular[0].closest('.checkbox-group').before(grup);
    this.querySelector('.modal-title').textContent = 'Satıcıya sor';
    form.querySelector('.description').textContent = 'Merak ettiğini sor ya da hatalı gördüğün bilgiyi bize bildir.';
    form.classList.add('is-hazir');
});

/* Kargo Fişi Ekleme */
function completeBeforePaymentStep(step){
    if (step == 1){
        if ($("*[data-payment-box-form='shipping-template'] #orderShipmentfile").length == 0) return false;
        const file = $("*[data-payment-box-form='shipping-template'] #orderShipmentfile")[0].files[0];
        if (file === undefined) return false;
        const files = new FormData();
        files.append('shipment_file', file);
        ajaxFormGate(
            'POST', 'Payment', 'shipmentFile', files, false, (result) =>{
                
            }, false
        );
    }
    return true;
}

/* Footer Menü Toogle */
function mobileFooterToggle(cls1){
    if ($(document).width() < 991) {
          $(`.f${cls1}`).toggle()
    }
}

/* Owl Carousel ayarı — platformun createOwlCarousel() işlevi tema bu adı tanımlarsa ayarı buradan alır (scripts.min.js).
   Değerler platform varsayılanının aynısı. Tek fark: telefonda (0 kırılımı) satırda 2 ve üstü kart varsa kart aralığı 12 px.
   Kart sayısı tam sayı kalır: kesirli değer (örn. 2,25) Owl'un parmakla kaydırmasını bozuyor — ileri kaydırınca başa dönüyor
   (21 Ara 2026 ölçümü). */
/* Geri sayım yazısı: her rakam eşit genişlikte hücrede (style.css .tb-hane), yalnız değişen rakam yazılır; yazı kaymaz */
function tbHaneYaz(oge, metin) {
    if (oge.getAttribute('data-tb-kalip') !== metin.replace(/\d/g, '0')) {
        oge.setAttribute('data-tb-kalip', metin.replace(/\d/g, '0'));
        oge.innerHTML = metin.replace(/\d/g, '<span class="tb-hane">$&</span>');
        return;
    }
    const haneler = oge.getElementsByClassName('tb-hane');
    [...metin.replace(/\D/g, '')].forEach((rakam, sira) => {
        if (haneler[sira].textContent !== rakam) {
            haneler[sira].textContent = rakam;
        }
    });
}

function owlCarouselData(responsive) {
    const kirilimlar = $.extend(true, {}, responsive || {});
    /* 768–991 px'te kart 170 px'in altına inmesin: fiyat ve indirim kutusu yan yana sığar */
    if (kirilimlar['768'] && kirilimlar['768'].items > 3) {
        kirilimlar['768'].items = 3;
    }
    if (kirilimlar['0'] && kirilimlar['0'].items >= 2) {
        kirilimlar['0'].margin = 12;
    }
    return {
        loop: false,
        nav: true,
        responsiveClass: true,
        dots: true,
        autoplay: true,
        margin: 20,
        autoplayTimeout: 10000,
        autoplayHoverPause: true,
        lazyLoad: true,
        animateOut: 'fadeOut',
        responsive: kirilimlar
    };
}

/* Ekranda görünmeyen vitrin kendiliğinden kaymaz (24 Ara 2026): bütün vitrinler aynı anda kayınca telefonda takılma yapıyordu.
   Görünen vitrin eskisi gibi 10 saniyede bir kayar. */
$(window).on('load', () => {
    if (!('IntersectionObserver' in window)) {
        return;
    }
    const gozcu = new IntersectionObserver((kayitlar) => {
        kayitlar.forEach((k) => {
            $(k.target).trigger(k.isIntersecting ? 'play.owl.autoplay' : 'stop.owl.autoplay');
        });
    }, { threshold: .4 });
    $('.owl-carousel.owl-loaded').each(function () {
        if ($(this).data('owl.carousel').settings.autoplay) {
            gozcu.observe(this);
        }
    });
});

$(document).ready(() => {
    
    $(".bar-search").click(() => {
        if ($(".search").hasClass("show")) {
            $('.search').removeClass("show");
        } else {
            $('.search').addClass("show");
        }
    });

});

/* ==========================================================================
   HEADER — arama paneli, canlı öneri, sesli arama, duyurular, mini sepet, mobil üst bar (20 Ara 2026)
   tilbev20 assets/tbh-header.js davranışının Mira v2 karşılığı; işaretleme moduller/header.twig,
   moduller/diger/single_menu.twig, moduller/sepet/ajax_liste.twig + ajax_ozet.twig.
   Platform işlevleri yalnız çağrılır, yeniden tanımlanmaz: ajaxFormGate (Visitor/advancedSearch),
   fetchCartAjax, updateCartQuantity, removeCart, addCart.
   Tarayıcı anahtarları tilbev20 ile aynı (tema değişince müşterinin geçmişi kaybolmaz):
   tbh_son_aramalar · tbh_son_bakilan · tbh_okunan_duyurular.
   ========================================================================== */
(() => {
    'use strict';

    const SON_ARAMA = 'tbh_son_aramalar';
    const SON_BAKILAN = 'tbh_son_bakilan';
    const OKUNAN = 'tbh_okunan_duyurular';
    const masaustu = window.matchMedia ? window.matchMedia('(min-width: 992px)') : null;

    function hepsi(secici, kok) {
        return [...(kok || document).querySelectorAll(secici)];
    }

    function oku(anahtar, varsayilan) {
        try {
            const deger = JSON.parse(localStorage.getItem(anahtar) || 'null');
            return deger === null ? varsayilan : deger;
        } catch {
            return varsayilan;
        }
    }

    function yaz(anahtar, deger) {
        try {
            localStorage.setItem(anahtar, JSON.stringify(deger));
        } catch {}
    }

    function kucuk(metin) {
        return String(metin || '').toLocaleLowerCase('tr-TR');
    }

    function kacis(metin) {
        return String(metin === null || metin === undefined ? '' : metin).replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
    }

    /* Küçük alanlarda 600×600 ve 500×750 yerine CDN'in 150×225 kopyası (adresteki boyut belirteci) */
    function kucukGorsel(adres) {
        return String(adres || '').replace(/Z0djOXJKYjRQSVl5OA|Z0dzOXJKYjhLSVl5OA/, 'Z0hzcHJKYm9OSkl5OA');
    }

    /* "1.234,56 TL" biçimindeki fiyatı sayıya çevirir; öneri listesinde eski fiyat yalnız güncelden büyükse gösterilir (0,00 TL çizilmez) */
    function fiyatSayi(metin) {
        const sayi = Number.parseFloat(String(metin || '').replace(/[^0-9,]/g, '').replace(',', '.'));
        return Number.isNaN(sayi) ? 0 : sayi;
    }

    function iki(sayi) {
        return (sayi < 10 ? '0' : '') + sayi;
    }

    /* İstanbul saatiyle gün, saniye ve tarih (müşterinin cihaz saati başka dilimde olabilir) */
    function istanbulSaati() {
        const parca = {};
        try {
            new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
                .formatToParts(new Date()).forEach((p) => { parca[p.type] = p.value; });
            return { gun: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parca.weekday), sn: (Number.parseInt(parca.hour, 10) % 24) * 3600 + Number.parseInt(parca.minute, 10) * 60 + Number.parseInt(parca.second, 10), tarih: `${parca.year}-${parca.month}-${parca.day}` };
        } catch {
            const simdi = new Date();
            return { gun: simdi.getDay(), sn: simdi.getHours() * 3600 + simdi.getMinutes() * 60 + simdi.getSeconds(), tarih: `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}` };
        }
    }

    /* Kargo kesimi tek kaynak: Pzt–Cmt 12.00 (İstanbul saati); pazar ve resmi tatillerde kargo çıkmaz.
       Tatil listesi tilbev20 TB_TATILLER ile aynı — yıllık güncellenir (dini bayramlar Diyanet açıklayınca eklenir).
       Kullananlar: güven şeridi, mobil Hesabım paneli sayacı, ürün detayı teslimat kutusu (window.tbKargoDurumu). */
    const KARGO_TATIL = ['2027-01-01', '2027-03-09', '2027-03-10', '2027-03-11', '2027-04-23', '2027-05-01', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19', '2027-07-15', '2027-08-30', '2027-10-29', '2028-01-01', '2028-04-23', '2028-05-01', '2028-05-19', '2028-07-15', '2028-08-30', '2028-10-29'];
    const GUN_ADI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

    function kargoGunu(tarih, gun) {
        return gun !== 0 && !KARGO_TATIL.includes(tarih);
    }

    /* Tahmini teslim: kargo gününden sonraki 1. ve 2. gün (pazar ve resmi tatil sayılmaz; Bünyamin 22 Ara 2026) → "24–25 Aralık" */
    const AY_ADI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    function acikMi(gun) {
        return kargoGunu(gun.toISOString().slice(0, 10), gun.getUTCDay());
    }
    function isGunuEkle(gun, adet) {
        const t = new Date(gun.getTime());
        while (adet > 0) {
            t.setUTCDate(t.getUTCDate() + 1);
            if (acikMi(t)) {
                adet--;
            }
        }
        return t;
    }
    function gunYaz(gun) {
        return `${gun.getUTCDate()} ${AY_ADI[gun.getUTCMonth()]}`;
    }

    /* { bugun: true | false, ad: "Bugün" | "Yarın" | gün adı, kalan: son sipariş saatine saniye, teslim: "24–25 Aralık",
         simdi / cikis / ilk / son: Date (bugün, kargoya veriliş, teslim aralığı), cikisYazi: "26 Aralık", acikMi(gun) }
       hazirlik: ürünün hazırlanma süresi (iş günü); kargo ve teslim o kadar ileri kayar. */
    function kargoDurumu(hazirlik) {
        const s = istanbulSaati();
        const simdi = new Date(`${s.tarih}T12:00:00Z`);
        const kesim = new Date(simdi.getTime());
        let i = 0;
        while (!acikMi(kesim) || (i === 0 && s.sn >= 43200)) {
            kesim.setUTCDate(kesim.getUTCDate() + 1);
            i++;
        }
        const cikis = isGunuEkle(kesim, hazirlik > 0 ? hazirlik : 0);
        const ilk = isGunuEkle(cikis, 1);
        const son = isGunuEkle(cikis, 2);
        return {
            bugun: i === 0,
            ad: i === 0 ? 'Bugün' : (i === 1 ? 'Yarın' : GUN_ADI[kesim.getUTCDay()]),
            kalan: i * 86400 + 43200 - s.sn,
            teslim: ilk.getUTCMonth() === son.getUTCMonth() ? `${ilk.getUTCDate()}–${gunYaz(son)}` : `${gunYaz(ilk)} – ${gunYaz(son)}`,
            teslimGun: `${GUN_ADI[ilk.getUTCDay()]} – ${GUN_ADI[son.getUTCDay()]}`,
            simdi,
            cikis,
            ilk,
            son,
            cikisYazi: gunYaz(cikis),
            acikMi
        };
    }

    window.tbKargoDurumu = kargoDurumu;

    /* Özel gün etiketi ("🎁 Yılbaşından önce kapında"): _kampanya.twig ozelGunler, "ay-gün|yazı;…". Yalnız teslim o güne
       yetişiyorsa ve 21 gün ya da az kaldıysa yazı döner. Kullananlar: ürün sayfası, teslimat yolu */
    window.tbOzelGun = (liste, d) => {
        let yazi = '';
        (liste || '').split(';').forEach((p) => {
            const x = p.split('|');
            const t = new Date(`${d.simdi.getUTCFullYear()}-${x[0].trim()}T12:00:00Z`).getTime();
            if (!yazi && x[1] && d.son.getTime() <= t && t - d.simdi.getTime() <= 21 * 86400000) {
                yazi = x[1].trim();
            }
        });
        return yazi;
    };

    /* ---------- Teslimat yolu (_teslimat_yolu.twig: sipariş onayı), özetteki kargo sayacı ve kısa kargo yazıları ----------
       [data-tb-ty-gun] "Yarın kargoda" · [data-tb-ty-ozet] tek cümlelik özet. Yalnız değişen yazı yazılır. */
    function teslimatYolu() {
        const d = kargoDurumu();
        const kisa = `${d.ad} kargoda`;
        function koy(kok, secici, metin) {
            hepsi(secici, kok).forEach((oge) => {
                if (oge.textContent !== metin) {
                    oge.textContent = metin;
                }
            });
        }
        koy(document, '[data-tb-ty-gun]', kisa);
        koy(document, '[data-tb-ty-ozet]', `Şimdi sipariş ver: ${kisa.toLocaleLowerCase('tr-TR')}, ${d.teslim} kapında`);
        /* Özetteki tek satırlık kargo sayacı (_kargo_sayaci.twig) */
        /* Tarih aralığı satır sonunda bölünmez */
        /* Havalede gün, paranın hesaba geçmesine bağlıdır (Bünyamin 25 Ara 2026): pazartesi–cumartesi 12.00'ye kadar geçen ödeme aynı gün,
           sonrası bir sonraki kargo günü çıkar; cumartesi 12.00'den sonrası pazartesiye kalır */
        const havale = document.querySelector('.payment-form-methods .nav-link.active[data-tur="havale"]');
        const gunAdi = (t) => Math.round((t.getTime() - d.simdi.getTime()) / 86400000) === 1 ? 'yarın' : GUN_ADI[t.getUTCDay()].toLocaleLowerCase('tr-TR');
        const havaleYazi = d.bugun
            ? `Ödemen bugün <b>12.00’ye kadar</b> hesabımıza geçerse <b>bugün</b>, sonrasında geçerse <b>${gunAdi(isGunuEkle(d.simdi, 1))}</b> kargoya verilir`
            : `Ödemen <b>${gunAdi(d.cikis)} 12.00’ye kadar</b> hesabımıza geçerse <b>${gunAdi(d.cikis)}</b> kargoya verilir`;
        /* 12.00'ye kadar gerçek kalan süre; sonrasında günü söyleyen cümle */
        const dk = Math.ceil(d.kalan / 60);
        const sayac = d.bugun && !havale ? `<b class="is-sure">${dk >= 60 ? `${Math.floor(dk / 60)} sa ` : ''}${dk % 60 ? `${dk % 60} dk ` : ''}içinde</b> sipariş ver, <b>bugün kargoda</b>, <b>${d.teslim.replace('–', '\u2060–\u2060')}</b> kapında`
            : havale ? havaleYazi : `Sipariş ver, <b>${d.ad} Kargoda</b> ve <b>${d.teslim.replace('–', '\u2060–\u2060')}</b> kapında`;
        hepsi('[data-tb-ks]').forEach((oge) => {
            if (oge.getAttribute('data-h') !== sayac) {
                oge.setAttribute('data-h', sayac);
                oge.innerHTML = sayac;
            }
        });
        hepsi('[data-tb-ty]').forEach((yol) => {
            koy(yol, '[data-tb-ty-c]', kisa);
            koy(yol, '[data-tb-ty-ca]', `${d.cikisYazi} ${GUN_ADI[d.cikis.getUTCDay()]}`);
            koy(yol, '[data-tb-ty-t]', `${d.teslim} kapında`);
            koy(yol, '[data-tb-ty-ta]', `Tahmini · ${d.teslimGun}`);
            const ozel = yol.querySelector('[data-tb-ty-o]');
            const yazi = window.tbOzelGun(yol.getAttribute('data-ozel'), d);
            koy(yol, '[data-tb-ty-o]', yazi);
            ozel.hidden = !yazi;
        });
    }
    teslimatYolu();
    tbHerSaniye(teslimatYolu);
    window.tbTeslimatYolu = teslimatYolu;

    function aramaAdresi(form, terim) {
        const adres = (form && form.getAttribute('action')) || '/arama';
        return `${adres + (!adres.includes('?') ? '?' : '&')}k=${encodeURIComponent(terim)}`;
    }

    /* ---------- Son aramalar ---------- */
    function sonAramalar() {
        const liste = oku(SON_ARAMA, []);
        return Array.isArray(liste) ? liste.filter((t) => typeof t === 'string' && t) : [];
    }

    function aramaKaydet(terim) {
        terim = String(terim || '').trim().replace(/\s+/g, ' ').slice(0, 80);
        if (!terim) {
            return;
        }
        const liste = sonAramalar().filter((t) => kucuk(t) !== kucuk(terim));
        liste.unshift(terim);
        yaz(SON_ARAMA, liste.slice(0, 6));
        sonAramalariCiz();
    }

    function sonAramalariCiz() {
        const liste = sonAramalar();
        hepsi('[data-tb-son-liste]').forEach((kutu) => {
            const form = kutu.closest('form') || document.querySelector('[data-tb-ara-form]');
            kutu.textContent = '';
            liste.forEach((terim) => {
                const cip = document.createElement('span');
                cip.className = 'tb-ara-cip tb-ara-cip-son';
                const bag = document.createElement('a');
                bag.href = aramaAdresi(form, terim);
                bag.textContent = terim;
                const sil = document.createElement('button');
                sil.type = 'button';
                sil.setAttribute('aria-label', `${terim} aramasını sil`);
                sil.setAttribute('data-tb-son-sil', terim);
                sil.innerHTML = '<i class="fas fa-times"></i>';
                cip.appendChild(bag);
                cip.appendChild(sil);
                kutu.appendChild(cip);
            });
            const bolum = kutu.closest('[data-tb-son-bolum]');
            if (bolum) {
                bolum.hidden = !liste.length;
            }
        });
    }

    /* Boş aramada son bakılan ürünler ([data-tb-ara-bak]) */
    function aramaBakilanlariCiz() {
        const liste = sonBakilanlar().filter((u) => u.i && u.u !== location.pathname).slice(0, 8);
        hepsi('[data-tb-ara-bak]').forEach((kutu) => {
            kutu.innerHTML = liste.map((u) => `<a href="${kacis(u.u)}"><img src="${kacis(kucukGorsel(u.i))}" alt="" width="92" height="138" loading="lazy" decoding="async"><span>${kacis(u.n)}</span>${u.p ? `<b>${kacis(u.p)}</b>` : ''}</a>`).join('');
            kutu.closest('.tb-ara-bolum').hidden = !liste.length;
        });
    }

    /* Kayan yazı saniyede 60 px gider (karede 1 px): süre yazının enine göre yazılır */
    function kayanHiz() {
        hepsi('.tb-kayan-t').forEach((t) => {
            const en = t.scrollWidth / 2;
            if (en) {
                t.style.animationDuration = `${(en / 60).toFixed(2)}s`;
            }
        });
    }

    /* Masaüstü arama açıkken perde */
    function aramaPerdesi() {
        const perde = document.querySelector('[data-tb-ara-perde]');
        const arama = document.querySelector('[data-tb-ara]');
        if (!perde || !arama) {
            return;
        }
        arama.addEventListener('focusin', () => { perde.classList.add('is-acik'); });
        arama.addEventListener('focusout', (olay) => {
            if (!arama.contains(olay.relatedTarget)) {
                perde.classList.remove('is-acik');
            }
        });
    }

    /* Telefonda arama satırı: aşağı kaydırınca kapanır, yukarı kaydırınca ya da sayfa başında geri gelir (Bünyamin 28 Ara 2026 19:45) */
    function aramaSatiri() {
        const satir = document.querySelector('header.mobile .tb-m-ara');
        let son = window.scrollY;
        if (!satir) {
            return;
        }
        window.addEventListener('scroll', () => {
            const y = window.scrollY;
            if (document.body.classList.contains('hidden-scroll') || Math.abs(y - son) < 8 && y > 60) {
                return;
            }
            document.documentElement.classList.toggle('tb-ara-gizli', y > 120 && y > son);
            son = y;
        }, { passive: true });
    }

    /* ---------- Canlı öneri: platformun Visitor/advancedSearch servisi ---------- */
    function oneriKur(girdi) {
        const form = girdi.closest('form');
        let panel = form ? form.querySelector('[data-tb-ara-panel]') : null;
        if (!panel) {
            const tam = girdi.closest('[data-tb-ara-tam]');
            panel = tam ? tam.querySelector('[data-tb-ara-panel]') : null;
        }
        const kutu = panel ? panel.querySelector('[data-tb-oneri]') : null;
        if (!kutu || typeof window.ajaxFormGate !== 'function') {
            return;
        }
        let zaman = 0;
        let sira = 0;
        let son = '';
        /* Ok tuşuyla seçilen öneri ekran okuyucuya bildirilir (aria-activedescendant) */
        panel.id = panel.id || `tbAraPanel${hepsi('[data-tb-ara-panel]').indexOf(panel)}`;
        girdi.setAttribute('role', 'combobox');
        girdi.setAttribute('aria-autocomplete', 'list');
        girdi.setAttribute('aria-controls', panel.id);
        girdi.setAttribute('aria-expanded', 'false');
        const sil = form.querySelector('[data-tb-ara-sil]');
        if (sil) {
            sil.hidden = !girdi.value;
            sil.addEventListener('mousedown', (olay) => { olay.preventDefault(); });
            sil.addEventListener('click', () => {
                girdi.value = '';
                girdi.dispatchEvent(new Event('input', { bubbles: true }));
                girdi.focus();
            });
        }

        function temizle() {
            kutu.hidden = true;
            kutu.innerHTML = '';
            panel.classList.remove('is-oneri');
            girdi.setAttribute('aria-expanded', 'false');
            son = '';
        }

        function yerelMi(adres) {
            try {
                const u = new URL(adres, location.href);
                return u.origin === location.origin;
            } catch {
                return false;
            }
        }

        function ciz(terim, veri) {
            const urunler = [];
            const gorulen = {};
            const kategoriler = [];
            (veri && veri.categories || []).forEach((kat) => {
                if (kategoriler.length < 3 && kat.name && yerelMi(kat.url)) {
                    kategoriler.push(kat);
                }
                (kat.products || []).forEach((u) => {
                    if (urunler.length < 6 && u?.id && yerelMi(u.url) && !gorulen[u.id]) {
                        gorulen[u.id] = 1;
                        urunler.push(u);
                    }
                });
            });
            const vurgu = terim.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
            /* Eşleşen her sözcük vurgulanır; arama metni kaçışlandıktan sonra tek düzenli ifadeyle işaretlenir */
            const sozcukler = kacis(vurgu).split(/\s+/).filter((s) => s.length > 1);
            function isaretle(metin) {
                try {
                    return sozcukler.length ? kacis(metin).replace(new RegExp(`(${sozcukler.join('|')})`, 'gi'), '<mark>$1</mark>') : kacis(metin);
                } catch {
                    return kacis(metin);
                }
            }
            const tumu = aramaAdresi(form, terim);
            const ok = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
            let html = '';
            if (urunler.length) {
                html += `<div class="${kategoriler.length ? '' : 'tb-oneri-tek'}"><div class="tb-oneri-bas">Ürünler</div><ul class="tb-oneri-u">${urunler.map((u) => {
                    const indirim = fiyatSayi(u.list_price) > fiyatSayi(u.price);
                    return `<li><a href="${kacis(u.url)}"><span class="tb-oneri-g">${ 
                        u.image ? `<img src="${kacis(kucukGorsel(u.image))}" alt="" width="48" height="72" loading="lazy" decoding="async">` : '' 
                        }</span><span class="tb-oneri-m"><span class="tb-oneri-ad">${isaretle(u.name)}</span>${ 
                        u.price ? `<span class="tb-oneri-f"><b>${kacis(u.price)}</b>${indirim ? `<s>${kacis(u.list_price)}</s>${u.discount_rate > 0 ? `<em>%${Number.parseInt(u.discount_rate, 10)}</em>` : ''}` : ''}</span>` : '' 
                        }</span></a><button type="button" class="tb-oneri-ekle" data-tb-oneri-ekle="${kacis(u.id)}" aria-label="${kacis(u.name)} — sepete ekle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></li>`;
                }).join('')}</ul></div>`;
            }
            if (kategoriler.length) {
                html += `<div class="${urunler.length ? 'tb-oneri-yan' : 'tb-oneri-tek'}"><div class="tb-oneri-bas">Kategoriler</div><ul class="tb-oneri-k">${kategoriler.map((k) => `<li><a href="${kacis(k.url)}"><span>${isaretle(k.name)}<small>${ 
                        kacis(String(k.path || '').replace(/\s*>\s*[^>]*$/, ''))}</small></span>${ok}</a></li>`).join('')}</ul>${urunler.length > 1 ? `<div class="tb-oneri-bas">Hızlı sırala</div><div class="tb-oneri-s">${ 
                    [['cok-satanlar', 'Çok satanlar'], ['en-dusuk-fiyat', 'En düşük fiyat'], ['en-yeniler', 'En yeniler'], ['en-cok-oylanan', 'Çok değerlendirilen']].map((s) => `<a href="${kacis(`${tumu}&siralama=${s[0]}`)}">${s[1]}</a>`).join('')}</div>` : ''}</div>`;
            }
            if (!urunler.length && !kategoriler.length) {
                html += `<p class="tb-oneri-yok tb-oneri-tek">“${kacis(terim)}” için öneri bulamadık. Daha kısa yazmayı dene ya da tüm sitede ara.</p>`;
            }
            html += `<a class="tb-oneri-tum tb-oneri-tek" href="${kacis(tumu)}">“${kacis(terim)}” için tüm sonuçları gör${ok}</a>`;
            kutu.innerHTML = html;
            kutu.hidden = false;
            panel.classList.add('is-oneri');
            girdi.setAttribute('aria-expanded', 'true');
        }

        girdi.addEventListener('input', (olay) => {
            if (olay.isComposing) {
                return;
            }
            clearTimeout(zaman);
            if (sil) {
                sil.hidden = !girdi.value;
            }
            const terim = girdi.value.trim();
            if (terim.length < 2) {
                sira++;
                temizle();
                return;
            }
            zaman = setTimeout(() => {
                if (terim === son) {
                    return;
                }
                son = terim;
                const benim = ++sira;
                if (kutu.hidden) {
                    kutu.innerHTML = '<div class="tb-oneri-tek"><div class="tb-oneri-isk"></div><div class="tb-oneri-isk"></div><div class="tb-oneri-isk"></div></div>';
                    kutu.hidden = false;
                    panel.classList.add('is-oneri');
                }
                try {
                    window.ajaxFormGate('POST', 'Visitor', 'advancedSearch', [
                        { name: 'keyword', value: terim },
                        { name: 'max_products', value: 50 },
                        { name: 'max_categories', value: 15 },
                        { name: 'template', value: 0 }
                    ], false, (cevap) => {
                        if (benim !== sira || girdi.value.trim() !== terim) {
                            return;
                        }
                        if (cevap && cevap.status === 'success') {
                            ciz(terim, cevap);
                        } else {
                            temizle();
                        }
                    }, false);
                } catch {
                    temizle();
                }
            }, 250);
        });

        /* Ok tuşlarıyla öneri / çip seçimi, Enter ile seçileni aç */
        let secili = -1;
        function secimiTemizle() {
            hepsi('.is-sec', panel).forEach((a) => { a.classList.remove('is-sec'); });
            girdi.removeAttribute('aria-activedescendant');
        }
        girdi.addEventListener('input', () => { secili = -1; secimiTemizle(); });
        girdi.addEventListener('blur', () => { secili = -1; secimiTemizle(); });
        girdi.addEventListener('keydown', (olay) => {
            if (olay.key !== 'ArrowDown' && olay.key !== 'ArrowUp' && olay.key !== 'Enter') {
                return;
            }
            const kaynak = !kutu.hidden ? kutu : panel;
            const baglar = hepsi('a[href]', kaynak).filter((a) => a.offsetParent !== null);
            if (olay.key === 'Enter') {
                if (secili > -1 && baglar[secili]) {
                    olay.preventDefault();
                    window.location.href = baglar[secili].href;
                }
                return;
            }
            if (!baglar.length) {
                return;
            }
            olay.preventDefault();
            secimiTemizle();
            secili = olay.key === 'ArrowDown' ? (secili + 1) % baglar.length : (secili <= 0 ? baglar.length - 1 : secili - 1);
            baglar[secili].classList.add('is-sec');
            baglar[secili].id = `${panel.id}Oge${secili}`;
            girdi.setAttribute('aria-activedescendant', baglar[secili].id);
            baglar[secili].scrollIntoView({ block: 'nearest' });
        });
    }

    /* ---------- Sesli arama (tarayıcının konuşma tanıma özelliği) ---------- */
    const Tanima = window.SpeechRecognition || window.webkitSpeechRecognition;
    let tanima = null;
    let sesFormu = null;

    function sesKapat() {
        const pencere = document.querySelector('[data-tb-ses-pencere]');
        if (pencere) {
            pencere.classList.remove('show');
        }
        if (tanima) {
            try { tanima.abort(); } catch {}
            tanima = null;
        }
    }

    function sesAc(dugme) {
        const pencere = document.querySelector('[data-tb-ses-pencere]');
        const metin = document.querySelector('[data-tb-ses-metin]');
        if (!pencere || !Tanima) {
            return;
        }
        const tam = dugme.closest('[data-tb-ara-tam]');
        sesFormu = dugme.closest('form') || (tam ? tam.querySelector('form') : null) || document.querySelector('[data-tb-ara-form]');
        pencere.classList.add('show');
        metin.textContent = 'Seni dinliyorum…';
        try {
            tanima = new Tanima();
            tanima.lang = 'tr-TR';
            tanima.continuous = false;
            tanima.interimResults = true;
            tanima.onresult = (olay) => {
                let yazi = '';
                for (let i = olay.resultIndex; i < olay.results.length; i++) {
                    yazi += olay.results[i][0].transcript;
                }
                metin.textContent = yazi || 'Seni dinliyorum…';
                if (olay.results[olay.results.length - 1].isFinal && yazi.trim()) {
                    setTimeout(() => {
                        sesKapat();
                        aramaKaydet(yazi.trim());
                        window.location.href = aramaAdresi(sesFormu, yazi.trim());
                    }, 400);
                }
            };
            tanima.onerror = (olay) => {
                metin.textContent = olay && olay.error === 'not-allowed' ? 'Mikrofon izni verilmedi' : 'Ses algılanamadı, tekrar dene';
            };
            tanima.start();
        } catch {
            metin.textContent = 'Sesli arama başlatılamadı';
        }
    }

    /* ---------- Mobil tam ekran arama ---------- */
    function tamAramaAc() {
        const tam = document.querySelector('[data-tb-ara-tam]');
        if (!tam) {
            return;
        }
        tam.classList.add('open');
        document.documentElement.classList.add('tb-kilit');
        const girdi = tam.querySelector('[data-tb-ara-input]');
        if (girdi) {
            girdi.focus({ preventScroll: true });
            setTimeout(() => { girdi.focus({ preventScroll: true }); }, 280);
        }
    }

    function tamAramaKapat() {
        const tam = document.querySelector('[data-tb-ara-tam]');
        if (tam) {
            tam.classList.remove('open');
        }
        document.documentElement.classList.remove('tb-kilit');
    }

    /* ---------- Duyurular ---------- */
    function duyurulariIsaretle() {
        let okunan = oku(OKUNAN, []);
        if (!Array.isArray(okunan)) {
            okunan = [];
        }
        const yeni = {};
        hepsi('[data-tb-duyuru-liste] [data-nid]').forEach((i) => {
            const no = i.getAttribute('data-nid');
            const okunmadi = !okunan.includes(no);
            i.classList.toggle('is-yeni', okunmadi);
            if (okunmadi) {
                yeni[no] = 1;
            }
        });
        const sayi = Object.keys(yeni).length;
        hepsi('[data-tb-duyuru-nokta]').forEach((n) => { n.hidden = sayi === 0; });
        hepsi('[data-tb-duyuru-sayi]').forEach((n) => {
            n.textContent = sayi;
            n.hidden = sayi === 0;
        });
        hepsi('[data-tb-duyuru-oku]').forEach((n) => { n.hidden = sayi === 0; });
        hepsi('[data-tb-duyuru-dugme], [data-tb-duyuru-mobil]').forEach((d) => {
            d.setAttribute('aria-label', sayi ? `Duyurular — ${sayi} okunmamış` : 'Duyurular');
        });
    }

    function duyuruOkundu(nolar) {
        let okunan = oku(OKUNAN, []);
        if (!Array.isArray(okunan)) {
            okunan = [];
        }
        nolar.forEach((no) => {
            if (!okunan.includes(no)) {
                okunan.push(no);
            }
        });
        yaz(OKUNAN, okunan.slice(-60));
        duyurulariIsaretle();
    }

    function duyuruMobilKapat() {
        const panel = document.querySelector('[data-tb-duyuru-mobil-panel]');
        if (panel) {
            panel.classList.remove('open');
        }
        document.documentElement.classList.remove('tb-kilit');
    }

    /* ---------- Son baktıkların (ürün sayfasında JSON-LD Product'tan kaydedilir) ---------- */
    function sonBakilanlar() {
        const liste = oku(SON_BAKILAN, []);
        return Array.isArray(liste) ? liste.filter((u) => u && typeof u.u === 'string' && u.u.charAt(0) === '/' && u.u.charAt(1) !== '/' && u.n) : [];
    }

    function sonBakilanKaydet() {
        let urun = null;
        hepsi('script[type="application/ld+json"]').some((s) => {
            try {
                const veri = JSON.parse(s.textContent);
                const dizi = Array.isArray(veri) ? veri : (veri['@graph'] || [veri]);
                for (const element of dizi) {
                    if (element && element['@type'] === 'Product') {
                        urun = element;
                        return true;
                    }
                }
            } catch {}
            return false;
        });
        if (!urun || !urun.name) {
            return;
        }
        /* Küçük kartta (52–84 px) gösterilir: galerinin 200×300 küçük resmi saklanır, yoksa ürünün ana görseli */
        const kucukGorsel = document.querySelector('.tb-pd-th-b img');
        const gorsel = kucukGorsel?.src ? kucukGorsel.src : (Array.isArray(urun.image) ? urun.image[0] : urun.image);
        const teklif = Array.isArray(urun.offers) ? urun.offers[0] : urun.offers;
        fiyatIzi();
        const fiyat = teklif ? Number.parseFloat(teklif.price || teklif.lowPrice) : Number.NaN;
        const kayit = {
            n: String(urun.name).slice(0, 140),
            u: location.pathname,
            i: typeof gorsel === 'string' && gorsel.indexOf('https://') === 0 ? gorsel : '',
            p: Number.isFinite(fiyat) ? `${fiyat.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL` : ''
        };
        const liste = sonBakilanlar().filter((u) => u.u !== kayit.u);
        liste.unshift(kayit);
        yaz(SON_BAKILAN, liste.slice(0, 8));
    }

    /* ---------- Son bakıştan bu yana fiyat ----------
       Müşterinin bu cihazda gördüğü son fiyat (en çok 60 ürün, 90 gün) saklanır. Bir saatten eski kayda göre fiyat düştüyse ürün
       sayfasında yazar; artışta ve kuruş farkında bir şey yazmaz. Veri cihazdan çıkmaz. */
    const FIYAT_IZI = 'tbFiyatIzi';
    function fiyatIzi() {
        const alan = document.querySelector('[data-tb-pd-iz]');
        const simdi = alan ? Number.parseFloat(alan.getAttribute('data-fiyat')) : 0;
        if (!(simdi > 0)) {
            return;
        }
        const no = alan.getAttribute('data-tb-pd-iz');
        const an = Date.now();
        const iz = oku(FIYAT_IZI, {});
        let once = iz[no];
        if (once && an - once.t < 36e5) {
            /* Aynı ziyaret: karşılaştırma bir önceki ziyaretin fiyatıyla sürer */
            once.f = simdi;
        } else {
            iz[no] = once = { f: simdi, t: an, o: once ? once.f : 0 };
        }
        if (once.o - simdi >= Math.max(1, once.o * .01)) {
            alan.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 7 7 4-4 7 7M21 11v6h-6"/></svg><span>Son baktığından beri <b>${
                 (once.o - simdi).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL</b> düştü</span>`;
            alan.hidden = false;
        }
        const kalan = {};
        Object.keys(iz).filter((n) => an - iz[n].t < 7776e6).sort((a, b) => iz[b].t - iz[a].t).slice(0, 60)
            .forEach((n) => { kalan[n] = iz[n]; });
        yaz(FIYAT_IZI, kalan);
    }

    /* ---------- Mini sepet ---------- */
    let mini = null;
    let eklendiZaman = 0;

    function sepetAdedi() {
        const ozet = document.querySelector('[data-tb-ozet]');
        if (ozet) {
            return Number.parseFloat(ozet.getAttribute('data-adet')) || 0;
        }
        const rozet = document.querySelector('header.desktop .bar-cart [data-cart-quantity]');
        return rozet ? (Number.parseFloat(String(rozet.textContent).replace(',', '.')) || 0) : 0;
    }

    /* Mikro etkileşim: öğeye kısa bir vuruş verir (style.css .is-vurus) */
    function vurus(oge) {
        oge.classList.remove('is-vurus');
        void oge.offsetWidth;
        oge.classList.add('is-vurus');
        setTimeout(() => { oge.classList.remove('is-vurus'); }, 500);
    }
    let oncekiAdet = null;
    let menuZaman = 0;
    document.addEventListener('click', (olay) => {
        const kalp = olay.target.closest && olay.target.closest('.product-favourite-kart .add-favorite');
        if (kalp) {
            vurus(kalp.parentElement);
        }
    });

    function rozetleriGuncelle() {
        const adet = sepetAdedi();
        if (oncekiAdet !== null && adet > oncekiAdet) {
            hepsi('.bar-cart .icon, header.mobile a.icon-group, .tb-alt-menu .tb-alt-ic').forEach((k) => {
                if (k.querySelector('[data-cart-quantity]')) {
                    vurus(k);
                }
            });
        }
        oncekiAdet = adet;
        hepsi('.bar-cart .count[data-cart-quantity], header.mobile .badge[data-cart-quantity], .tb-alt-menu .badge[data-cart-quantity]').forEach((r) => {
            r.hidden = !(Number.parseFloat(String(r.textContent).replace(',', '.')) > 0);
        });
        const cta = document.querySelector('[data-tb-odeme-cta]');
        if (cta) {
            const gizli = !(sepetAdedi() > 0) || !document.body.classList.contains('tb-kaydi');
            if (cta.hidden !== gizli) {
                cta.hidden = gizli;
                menuSigdir();
            }
        }
    }

    /* "Ödemeye Geç" yalnız sayfa aşağı kayınca görünür (tilbev20 düzeni · Bünyamin 21 Ara 19:05: üstte menüye engel oluyordu) */
    function kaydiDenetle() {
        const kaydi = window.scrollY > 160;
        if (document.body.classList.contains('tb-kaydi') !== kaydi) {
            document.body.classList.toggle('tb-kaydi', kaydi);
            rozetleriGuncelle();
        }
    }
    window.addEventListener('scroll', kaydiDenetle, { passive: true });
    kaydiDenetle();

    function miniGuncelle() {
        if (!mini) {
            return;
        }
        const liste = mini.querySelector('[data-cart-products]');
        const yukleniyor = liste && liste.querySelector('.tb-mini-yukleniyor');
        const satirlar = liste ? hepsi('.tb-mini-u', liste) : [];
        const dolu = yukleniyor ? sepetAdedi() > 0 : satirlar.length > 0;
        mini.classList.toggle('is-full', dolu);
        mini.classList.toggle('is-empty', !dolu);

        /* Öneri kartları: sepette olanlar gizlenir; boş sepette rastgele üç, dolu sepette en fazla altı */
        const sepettekiler = {};
        satirlar.forEach((s) => { sepettekiler[s.getAttribute('data-urun-id')] = 1; });
        const kartlar = hepsi('.tb-mini-k', mini);
        const sinir = dolu ? 6 : 3;
        const baslangic = dolu ? 0 : Math.floor(Math.random() * Math.max(kartlar.length, 1));
        let gosterilen = 0;
        kartlar.forEach((k, i) => {
            const sira = kartlar[(i + baslangic) % kartlar.length];
            const goster = !sepettekiler[sira.getAttribute('data-urun-id')] && gosterilen < sinir;
            sira.hidden = !goster;
            if (goster) {
                gosterilen++;
            }
        });
        const oneri = mini.querySelector('[data-tb-mini-oneri]');
        if (oneri) {
            oneri.hidden = gosterilen === 0;
        }

        /* Özet geldiyse adet ve tutar oradan eşitlenir (platform yalnız silmede günceller) */
        const ozet = mini.querySelector('[data-tb-ozet]');
        if (ozet && !yukleniyor) {
            const adet = ozet.getAttribute('data-adet');
            const toplam = ozet.getAttribute('data-toplam');
            hepsi('[data-cart-quantity]').forEach((r) => {
                if (String(r.textContent).trim() !== adet) {
                    r.textContent = adet;
                }
            });
            if (toplam) {
                hepsi('[data-cart-total]').forEach((r) => {
                    if (String(r.textContent).trim() !== toplam) {
                        r.textContent = toplam;
                    }
                });
            }
        } else if (!yukleniyor && !dolu) {
            hepsi('[data-cart-quantity]').forEach((r) => { r.textContent = '0'; });
            hepsi('[data-cart-total]').forEach((r) => { r.textContent = '0,00 TL'; });
        }
        rozetleriGuncelle();
        sonBakilanlariCiz(dolu);
        guvenGuncelle();
        if (!yukleniyor) {
            miniSilineniYaz(satirlar);
        }
    }

    function sonBakilanlariCiz(dolu) {
        const bolum = mini ? mini.querySelector('[data-tb-son-bakilan]') : null;
        const kutu = mini ? mini.querySelector('[data-tb-son-bakilan-liste]') : null;
        if (!bolum || !kutu) {
            return;
        }
        const liste = sonBakilanlar().filter((u) => u.u !== location.pathname).slice(0, 6);
        if (kutu.childElementCount !== liste.length) {
            kutu.textContent = '';
            liste.forEach((u) => {
                const bag = document.createElement('a');
                bag.className = 'tb-mini-son-i';
                bag.href = u.u;
                bag.setAttribute('aria-label', u.n);
                const resim = document.createElement('span');
                resim.className = 'tb-mini-son-g';
                if (u.i) {
                    const img = document.createElement('img');
                    img.src = kucukGorsel(u.i);
                    img.alt = '';
                    img.loading = 'lazy';
                    img.width = 64;
                    img.height = 64;
                    resim.appendChild(img);
                } else {
                    resim.innerHTML = '<i class="fas fa-box"></i>';
                }
                const ad = document.createElement('span');
                ad.className = 'tb-mini-son-ad';
                ad.textContent = u.n;
                bag.appendChild(resim);
                bag.appendChild(ad);
                if (u.p) {
                    const fiyat = document.createElement('b');
                    fiyat.textContent = u.p;
                    bag.appendChild(fiyat);
                }
                kutu.appendChild(bag);
            });
        }
        bolum.hidden = !liste.length || dolu;
    }

    /* Mini sepetteki aynı gün kargo sayacı — yalnız kutu açıkken saniyede bir (kural: kargoDurumu) */
    let sayacDurdur = null;
    function sayacYaz() {
        const alanlar = hepsi('[data-tb-kargo-sayac]');
        if (!alanlar.length) {
            return;
        }
        const durum = kargoDurumu();
        let metin;
        let acil = false;
        if (durum.bugun) {
            const kalan = durum.kalan;
            metin = `Bugün kargoya yetişmesi için ${iki(Math.floor(kalan / 3600))}:${iki(Math.floor(kalan % 3600 / 60))}:${iki(kalan % 60)}`;
            acil = kalan < 3600;
        } else {
            metin = `${durum.ad} kargoda`;
        }
        alanlar.forEach((a) => {
            if (a.textContent !== metin) {
                a.textContent = metin;
            }
            a.classList.toggle('is-acil', acil);
        });
    }

    function sayacBaslat() {
        sayacYaz();
        if (!sayacDurdur) {
            sayacDurdur = tbHerSaniye(() => {
                if (!mini || !(mini.classList.contains('is-open') || mini.parentElement.matches(':hover'))) {
                    sayacDurdur();
                    sayacDurdur = null;
                    return;
                }
                sayacYaz();
            });
        }
    }

    /* Sepete eklenince: masaüstünde mini sepet "eklendi" notuyla 5 sn açılır, telefonda alttan balon çıkar.
       scripts.js başındaki addCartSuccessEvent() buradan çağırır. */
    let balonZaman = 0;
    /* Mini sepetten silinen ürün: seçeneksiz ürün aynı adetle geri eklenir, seçenekli ürünün sayfası açılır */
    let miniSilinen = null;
    function miniSilineniTut(satir) {
        if (satir) {
            miniSilinen = { urun: satir.getAttribute('data-urun-id'), ad: satir.getAttribute('data-ad') || '', adet: satir.getAttribute('data-adet') || 1, link: satir.getAttribute('data-secenekli') };
        }
    }
    function miniSilineniYaz(satirlar) {
        const not = mini.querySelector('[data-tb-eklendi]');
        if (!not || !miniSilinen || satirlar.some((s) => s.getAttribute('data-urun-id') === miniSilinen.urun)) {
            return;
        }
        const ad = miniSilinen.ad.length > 28 ? `${miniSilinen.ad.slice(0, 28).trim()}…` : miniSilinen.ad;
        const geri = not.querySelector('[data-tb-mini-geri]');
        not.querySelector('[data-tb-eklendi-metin]').textContent = `${ad} çıkarıldı`;
        geri.textContent = miniSilinen.link ? 'Ürüne git' : 'Geri al';
        geri.hidden = false;
        not.classList.add('is-silindi');
        not.hidden = false;
        clearTimeout(eklendiZaman);
        eklendiZaman = setTimeout(() => {
            not.hidden = true;
            miniSilinen = null;
        }, 8000);
    }

    window.tbSepeteEklendi = (mesaj) => {
        mesaj = String(mesaj || '').replace(/<[^>]*>/g, '').trim();
        if (!mesaj || mesaj.length > 90) {
            mesaj = 'Ürün sepetine eklendi';
        }
        if (typeof window.fetchCartAjax === 'function') {
            window.fetchCartAjax();
        }
        if (masaustu?.matches && mini) {
            const not = mini.querySelector('[data-tb-eklendi]');
            const metin = mini.querySelector('[data-tb-eklendi-metin]');
            if (metin) {
                metin.textContent = mesaj;
            }
            if (not) {
                miniSilinen = null;
                not.querySelector('[data-tb-mini-geri]').hidden = true;
                not.classList.remove('is-silindi');
                not.hidden = false;
            }
            mini.classList.add('is-open');
            sayacBaslat();
            clearTimeout(eklendiZaman);
            eklendiZaman = setTimeout(function kapat() {
                if (mini.parentElement.matches(':hover')) {
                    eklendiZaman = setTimeout(kapat, 1500);
                    return;
                }
                mini.classList.remove('is-open');
                if (not) {
                    not.hidden = true;
                }
            }, 5000);
            return;
        }
        const balon = document.querySelector('[data-tb-balon]');
        if (!balon) {
            return;
        }
        const yazi = balon.querySelector('[data-tb-balon-metin]');
        if (yazi) {
            yazi.textContent = mesaj;
        }
        balon.hidden = false;
        void balon.offsetWidth;
        balon.classList.add('show');
        clearTimeout(balonZaman);
        balonZaman = setTimeout(() => {
            balon.classList.remove('show');
            setTimeout(() => { balon.hidden = true; }, 300);
        }, 3800);
    };

    /* ---------- Menü: "Ödemeye Geç" görünürken sığmayan son başlıklar gizlenir (tilbev20 ile aynı) ---------- */
    function menuSigdirHemen() {
        const menu = document.querySelector('header.desktop [data-tb-menu]');
        if (!menu || menu.offsetParent === null) {
            return;
        }
        const maddeler = hepsi(':scope > li', menu);
        maddeler.forEach((li) => { li.classList.remove('tb-menu-gizli'); });
        const adaylar = maddeler.filter((li) => !li.classList.contains('single-menu-highlight'));
        for (let i = adaylar.length - 1; i >= 0 && menu.scrollWidth > menu.clientWidth + 1; i--) {
            adaylar[i].classList.add('tb-menu-gizli');
        }
    }

    function menuSigdir() {
        clearTimeout(menuZaman);
        menuZaman = setTimeout(menuSigdirHemen, 60);
    }

    /* ---------- WhatsApp: çalışma saatindeyse "Şu an açık", değilse "Mesaj bırak"; üst çubukta yalnız renk ([data-tb-wa-renk]: yeşil / kırmızı) ---------- */
    function waDurum() {
        hepsi('[data-tb-wa-durum], [data-tb-wa-renk]').forEach((a) => {
            const saat = kucuk(a.getAttribute('data-saat'));
            const eslesme = saat.match(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/);
            if (!eslesme) {
                return;
            }
            const gunler = /her gün/.test(saat) ? [0, 1, 2, 3, 4, 5, 6] : /cumartesi|cmt/.test(saat) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
            const s = istanbulSaati();
            const dk = Math.floor(s.sn / 60);
            const acik = gunler.includes(s.gun) && dk >= eslesme[1] * 60 + (+eslesme[2]) && dk < eslesme[3] * 60 + (+eslesme[4]);
            a.classList.toggle('is-acik', acik);
            if (a.hasAttribute('data-tb-wa-renk')) {
                a.classList.toggle('is-kapali', !acik);
                return;
            }
            a.textContent = acik ? 'Şu an açık' : 'Mesaj bırak';
            a.classList.remove('is-bekliyor');
            a.hidden = false;
        });
    }

    /* Ana sayfa güven şeridi (moduller/ana-guven.twig): aynı gün kargo saati ve sepet tutarına göre kargo bedava satırı.
       Metinler tilbev20 tb-ana.js ile aynı; sepet tutarı header'daki [data-cart-total] alanından okunur. */
    function guvenGuncelle() {
        const kargo = document.querySelector('[data-tb-guven-kargo]');
        if (kargo) {
            const durum = kargoDurumu();
            const kb = kargo.querySelector('.tb-guven-b');
            const ka = kargo.querySelector('.tb-guven-a');
            const kk = kargo.querySelector('.tb-guven-k');
            if (durum.bugun) {
                const dk = Math.floor(durum.kalan / 60);
                const sure = dk >= 60 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${dk} dk`;
                kb.textContent = 'Bugün kargoda';
                ka.innerHTML = `12.00’ye kadar · <b>${sure}</b> kaldı`;
                kk.innerHTML = `<b>${sure}</b> kaldı`;
            } else {
                kb.textContent = `${durum.ad} kargoya verilir`;
                ka.textContent = 'Pzt–Cmt 12.00’ye kadar aynı gün kargoda';
                kk.textContent = `${durum.ad} kargoda`;
            }
        }
        const bedava = document.querySelector('[data-tb-guven-bedava]');
        const esik = bedava ? Number.parseFloat(bedava.getAttribute('data-esik')) : 0;
        if (!bedava || !(esik > 0)) {
            return;
        }
        const ba = bedava.querySelector('.tb-guven-a');
        const bk = bedava.querySelector('.tb-guven-k');
        if (!bedava.hasAttribute('data-ilk-a')) {
            bedava.setAttribute('data-ilk-a', ba.textContent);
            bedava.setAttribute('data-ilk-k', bk.textContent);
        }
        const alan = document.querySelector('[data-cart-total]');
        const toplam = alan ? fiyatSayi(alan.textContent) : 0;
        if (toplam <= 0) {
            ba.textContent = bedava.getAttribute('data-ilk-a');
            bk.textContent = bedava.getAttribute('data-ilk-k');
        } else if (toplam < esik) {
            const kalan = `${(Math.round((esik - toplam) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
            ba.innerHTML = `Ücretsiz kargo için en az <b>${kalan}</b> kaldı`;
            bk.innerHTML = `<b>${kalan}</b> kaldı`;
        } else {
            ba.textContent = 'Sepetinde standart kargo ücretsiz ✓';
            bk.textContent = 'Sepetinde ücretsiz ✓';
        }
    }

    /* ---------- Mobil yan paneller: kategori (.sidebar-menu-type-2) ve hesap (.sidebar-user) ----------
       İşaretleme moduller/header.twig; açma/kapama scripts.js başındaki .active düzeneği. */
    let mpSayacDurdur = null;

    function mpSonBakilanlar() {
        const liste = sonBakilanlar().slice(0, 8);
        hepsi('[data-tb-mp-son]').forEach((bolum) => {
            const kutu = bolum.querySelector('[data-tb-mp-son-liste]');
            if (!kutu) {
                return;
            }
            if (kutu.childElementCount !== liste.length) {
                kutu.textContent = '';
                liste.forEach((u) => {
                    const bag = document.createElement('a');
                    bag.href = u.u;
                    if (u.i) {
                        const img = document.createElement('img');
                        img.src = kucukGorsel(u.i);
                        img.alt = '';
                        img.loading = 'lazy';
                        img.width = 84;
                        img.height = 126;
                        bag.appendChild(img);
                    } else {
                        const bos = document.createElement('span');
                        bos.className = 'tb-mp-son-bos';
                        bos.innerHTML = '<i class="fas fa-box" aria-hidden="true"></i>';
                        bag.appendChild(bos);
                    }
                    const ad = document.createElement('b');
                    ad.textContent = u.n;
                    bag.appendChild(ad);
                    if (u.p) {
                        const fiyat = document.createElement('i');
                        fiyat.textContent = u.p;
                        bag.appendChild(fiyat);
                    }
                    kutu.appendChild(bag);
                });
            }
            bolum.hidden = !liste.length;
        });
        /* Hızlı bağlantıların sonuncusu: son bakılan ürün varsa onun görseli ve bağlantısı (tilbev20 ile aynı) */
        const hizli = document.querySelector('[data-tb-mp-son-hizli]');
        if (hizli && liste.length && !hizli.hasAttribute('data-dolu')) {
            hizli.href = liste[0].u;
            hizli.lastElementChild.textContent = 'Son baktığın';
            if (liste[0].i) {
                const halka = hizli.querySelector('.tb-mp-halka');
                const resim = document.createElement('img');
                resim.src = kucukGorsel(liste[0].i);
                resim.alt = '';
                resim.loading = 'lazy';
                resim.width = 52;
                resim.height = 52;
                halka.textContent = '';
                halka.appendChild(resim);
            }
            hizli.setAttribute('data-dolu', '1');
        }
    }

    /* "Bugün kargoda" sayacı: Pzt–Cmt 12.00'ye kadar kalan süre (mini sepetteki sayaçla aynı kural) */
    function mpSayacYaz() {
        const kutu = document.querySelector('[data-tb-mp-sayac]');
        const baslik = document.querySelector('[data-tb-mp-kg-baslik]');
        if (!kutu || !baslik) {
            return;
        }
        const durum = kargoDurumu();
        const kart = kutu.parentNode;
        if (durum.bugun) {
            const kalan = durum.kalan;
            const parca = kutu.querySelectorAll('em');
            tbHaneYaz(parca[0], iki(Math.floor(kalan / 3600)));
            tbHaneYaz(parca[1], iki(Math.floor(kalan % 3600 / 60)));
            tbHaneYaz(parca[2], iki(kalan % 60));
            baslik.textContent = 'Bugün kargoda';
            kutu.hidden = false;
            kart.classList.toggle('is-acil', kalan < 3600);
        } else {
            baslik.textContent = `${durum.ad} kargoda`;
            kutu.hidden = true;
            kart.classList.remove('is-acil');
        }
    }

    function mpSayacBaslat() {
        mpSayacYaz();
        if (!mpSayacDurdur) {
            mpSayacDurdur = tbHerSaniye(() => {
                const panel = document.querySelector('.sidebar-user');
                if (!panel?.classList.contains('active')) {
                    mpSayacDurdur();
                    mpSayacDurdur = null;
                    return;
                }
                mpSayacYaz();
            });
        }
    }

    /* Kategori panelinde yazarken kategoriler süzülür (alt kategori adları dahil) */
    function mpSuz(girdi) {
        const aranan = kucuk(girdi.value.trim());
        let bulunan = 0;
        hepsi('[data-tb-mp-kat] .tb-mp-k').forEach((k) => {
            const uygun = !aranan || kucuk(k.getAttribute('data-ad')).includes(aranan);
            k.hidden = !uygun;
            if (uygun) {
                bulunan++;
            }
        });
        const yok = document.querySelector('[data-tb-mp-yok]');
        if (yok) {
            yok.hidden = bulunan > 0;
        }
    }

    function mpAltKapat() {
        hepsi('[data-tb-mp-altp]').forEach((p) => { p.hidden = true; });
    }

    function mpKur() {
        mpSonBakilanlar();
        document.addEventListener('click', (olay) => {
            const hedef = olay.target;
            if (!hedef.closest) {
                return;
            }
            const alt = hedef.closest('[data-tb-mp-alt]');
            if (alt) {
                const panel = document.querySelector(`[data-tb-mp-altp="${alt.getAttribute('data-tb-mp-alt')}"]`);
                if (panel) {
                    olay.preventDefault();
                    panel.hidden = false;
                    return;
                }
            }
            if (hedef.closest('[data-tb-mp-geri]')) {
                mpAltKapat();
                return;
            }
            if (hedef.closest('[data-tb-mp-urunde]')) {
                const form = hedef.closest('.tb-mp').querySelector('.tb-mp-ara');
                if (form) {
                    form.requestSubmit ? form.requestSubmit() : form.submit();
                }
                return;
            }
        });
        /* Paneli açan düğmeler: üst bardaki simgelerde tıklama belgeye kadar kabarmıyor, bu yüzden yakalama evresinde dinlenir */
        document.addEventListener('click', (olay) => {
            const hedef = olay.target;
            if (!hedef.closest) {
                return;
            }
            if (hedef.closest('.btn-sidebar-user')) {
                mpSonBakilanlar();
                setTimeout(mpSayacBaslat, 0);
                return;
            }
            if (hedef.closest('.btn-sidebar-menu, .mobile-menu-close, .op-black')) {
                mpSonBakilanlar();
                mpAltKapat();
            }
        }, true);
        document.addEventListener('input', (olay) => {
            if (olay.target.matches && olay.target.matches('[data-tb-mp-suz]')) {
                mpSuz(olay.target);
            }
        });
    }

    /* ---------- Kurulum ---------- */
    function baslat() {
        mini = document.querySelector('[data-tb-mini]');

        sonAramalariCiz();
        aramaSatiri();
        hepsi('[data-tb-ara-input]').forEach(oneriKur);
        /* Platform vitrin başlıklarını div basar: ekran okuyucuya ikinci düzey başlık olarak bildirilir */
        hepsi('.p-g-t-n-i-title, .p-g-m-h-i-title').forEach((b) => {
            b.setAttribute('role', 'heading');
            b.setAttribute('aria-level', '2');
        });
        if (!Tanima) {
            document.documentElement.classList.add('tb-ses-yok');
        }
        duyurulariIsaretle();
        hepsi('[data-tb-ara-input]').forEach((girdi) => { girdi.addEventListener('focus', aramaBakilanlariCiz, { once: true }); });
        sonBakilanKaydet();
        kayanHiz();
        aramaPerdesi();
        waDurum();
        mpKur();
        guvenGuncelle();
        rozetleriGuncelle();
        menuSigdir();

        /* Arama gönderimi: boş arama engellenir, terim son aramalara yazılır */
        document.addEventListener('submit', (olay) => {
            const form = olay.target;
            if (!form || !form.matches || !form.matches('[data-tb-ara-form]')) {
                return;
            }
            const girdi = form.querySelector('input[name="k"]');
            const terim = girdi ? girdi.value.trim().replace(/\s+/g, ' ').normalize('NFC') : '';
            if (!terim) {
                olay.preventDefault();
                if (girdi) {
                    girdi.focus();
                }
                return;
            }
            girdi.value = terim;
            aramaKaydet(terim);
        }, true);

        /* Panel içi tıklamalar */
        document.addEventListener('click', (olay) => {
            const hedef = olay.target;
            if (!hedef.closest) {
                return;
            }
            const sil = hedef.closest('[data-tb-son-sil]');
            if (sil) {
                olay.preventDefault();
                olay.stopPropagation();
                const terim = sil.getAttribute('data-tb-son-sil');
                yaz(SON_ARAMA, sonAramalar().filter((t) => t !== terim));
                sonAramalariCiz();
                return;
            }
            if (hedef.closest('[data-tb-son-temizle]')) {
                olay.preventDefault();
                yaz(SON_ARAMA, []);
                sonAramalariCiz();
                return;
            }
            const ekle = hedef.closest('[data-tb-oneri-ekle]');
            if (ekle) {
                olay.preventDefault();
                window.addEventListener('tb-sepete-eklendi', () => { ekle.classList.add('is-eklendi'); }, { once: true });
                window.addCart(ekle.getAttribute('data-tb-oneri-ekle'), 'card');
                return;
            }
            const cip = hedef.closest('.tb-ara-cip-trend, .tb-ara-cip-son a');
            if (cip) {
                aramaKaydet(cip.textContent);
            }
            const ses = hedef.closest('[data-tb-ses]');
            if (ses) {
                olay.preventDefault();
                sesAc(ses);
                return;
            }
            if (hedef.closest('[data-tb-ses-kapat]') || hedef.matches('[data-tb-ses-pencere]')) {
                sesKapat();
                return;
            }
            if (hedef.closest('[data-tb-tam-ac]')) {
                olay.preventDefault();
                tamAramaAc();
                return;
            }
            if (hedef.closest('[data-tb-tam-kapat]')) {
                tamAramaKapat();
                return;
            }
            const duyuru = hedef.closest('[data-tb-duyuru-liste] [data-nid]');
            if (duyuru) {
                duyuruOkundu([duyuru.getAttribute('data-nid')]);
            }
            if (hedef.closest('[data-tb-duyuru-oku]')) {
                olay.preventDefault();
                duyuruOkundu(hepsi('[data-tb-duyuru-liste] [data-nid]').map((i) => i.getAttribute('data-nid')));
                return;
            }
            if (hedef.closest('[data-tb-duyuru-mobil]')) {
                olay.preventDefault();
                const panel = document.querySelector('[data-tb-duyuru-mobil-panel]');
                if (panel) {
                    panel.classList.add('open');
                    document.documentElement.classList.add('tb-kilit');
                }
                return;
            }
            if (hedef.closest('[data-tb-duyuru-kapat]') || hedef.matches('[data-tb-duyuru-mobil-panel]')) {
                duyuruMobilKapat();
                return;
            }
            /* Dokunmatik masaüstünde zil bağlantısı kutuyu açar */
            const zil = hedef.closest('[data-tb-duyuru-dugme]');
            if (zil && window.matchMedia && !window.matchMedia('(hover: hover)').matches) {
                olay.preventDefault();
                zil.closest('[data-tb-duyuru]').classList.toggle('is-open');
                return;
            }
            if (!hedef.closest('[data-tb-duyuru]')) {
                hepsi('[data-tb-duyuru].is-open').forEach((d) => { d.classList.remove('is-open'); });
            }
            /* Mini sepet: silineni hatırla, geri al */
            if (hedef.closest('.tb-mini-u-sil')) {
                miniSilineniTut(hedef.closest('.tb-mini-u'));
            }
            if (hedef.closest('[data-tb-mini-geri]') && miniSilinen) {
                if (miniSilinen.link) {
                    location.href = miniSilinen.link;
                } else {
                    window.addCart(miniSilinen.urun, 'card', { quantity: miniSilinen.adet });
                }
                return;
            }
            /* Mini sepette adet değişimi */
            const adet = hedef.closest('[data-tb-adet]');
            if (adet && typeof window.updateCartQuantity === 'function') {
                olay.preventDefault();
                olay.stopPropagation();
                const yeni = (Number.parseFloat(adet.getAttribute('data-adet')) || 1) + Number.parseInt(adet.getAttribute('data-tb-adet'), 10);
                if (yeni < 1) {
                    miniSilineniTut(adet.closest('.tb-mini-u'));
                    window.removeCart(adet.getAttribute('data-id'), 'fetch-cart-ajax');
                } else {
                    window.updateCartQuantity(adet.getAttribute('data-id'), 'adet', yeni, 'fetch-cart-ajax');
                }
                return;
            }
            /* Mini sepet "eklendi" ile açıkken dışarı tıklanınca kapanır */
            if (mini?.classList.contains('is-open') && !hedef.closest('[data-tb-sepet]') && !hedef.closest('.swal-overlay')) {
                mini.classList.remove('is-open');
            }
        });

        document.addEventListener('keydown', (olay) => {
            if (olay.key === 'Escape') {
                const ses = document.querySelector('[data-tb-ses-pencere].show');
                if (ses) {
                    sesKapat();
                } else if (document.querySelector('[data-tb-ara-tam].open')) {
                    tamAramaKapat();
                } else if (document.querySelector('[data-tb-duyuru-mobil-panel].open')) {
                    duyuruMobilKapat();
                } else {
                    hepsi('[data-tb-duyuru].is-open').forEach((d) => { d.classList.remove('is-open'); });
                    const aktif = document.activeElement;
                    if (aktif?.matches && aktif.matches('[data-tb-ara-input]')) {
                        aktif.blur();
                    }
                }
                return;
            }
            /* "/" tuşu masaüstü aramaya odaklar */
            if (olay.key === '/' && !olay.ctrlKey && !olay.metaKey && !olay.altKey) {
                const hedef = olay.target;
                if (hedef && (hedef.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(hedef.tagName))) {
                    return;
                }
                const girdi = document.querySelector('[data-tb-kisayol]');
                if (girdi && girdi.offsetParent !== null) {
                    olay.preventDefault();
                    girdi.focus();
                }
            }
        });

        /* Boş kutuda öne çıkan aramalar sırayla yer tutucuda gösterilir */
        const anaGirdi = document.querySelector('[data-tb-kisayol]');
        let terimler = hepsi('[data-tb-ara-panel] .tb-ara-cip-trend').map((a) => a.textContent.trim()).filter(Boolean);
        if (anaGirdi && terimler.length) {
            const ilk = anaGirdi.getAttribute('placeholder');
            let adim = 0;
            terimler = terimler.filter((t, i) => terimler.indexOf(t) === i);
            setInterval(() => {
                if (document.hidden || document.activeElement === anaGirdi || anaGirdi.value) {
                    return;
                }
                anaGirdi.setAttribute('placeholder', adim % 3 === 2 ? ilk : `“${terimler[adim % terimler.length]}” aramayı dene...`);
                adim++;
            }, 3500);
            anaGirdi.addEventListener('focus', () => { anaGirdi.setAttribute('placeholder', ilk); });
        }

        /* Mini sepet: liste / özet her yenilendiğinde durum, öneri ve rozetler güncellenir */
        if (mini && window.MutationObserver) {
            hepsi('[data-cart-products], [data-cart-summary]', mini).forEach((alan) => {
                new MutationObserver(miniGuncelle).observe(alan, { childList: true });
            });
            mini.parentElement.addEventListener('mouseenter', sayacBaslat);
        }
        if (window.MutationObserver) {
            hepsi('header [data-cart-quantity], .tb-alt-menu [data-cart-quantity]').forEach((r) => {
                new MutationObserver(rozetleriGuncelle).observe(r, { childList: true, characterData: true, subtree: true });
            });
        }
        if (mini) {
            sonBakilanlariCiz(mini.classList.contains('is-full'));
        }

        window.addEventListener('resize', menuSigdir, { passive: true });
        window.addEventListener('load', menuSigdir);
        window.addEventListener('load', kayanHiz);
        if (document.fonts?.ready) {
            document.fonts.ready.then(menuSigdir);
        }
        if (masaustu) {
            const degisti = () => {
                if (masaustu.matches) {
                    tamAramaKapat();
                    duyuruMobilKapat();
                }
                menuSigdir();
            };
            if (masaustu.addEventListener) {
                masaustu.addEventListener('change', degisti);
            } else if (masaustu.addListener) {
                masaustu.addListener(degisti);
            }
        }

        /* Alt menüde bulunulan sayfa */
        const yol = location.pathname.replace(/\/+$/, '') || '/';
        const alt = yol === '/' ? 'ana' : yol.includes('favori-listem') ? 'fav' : yol.indexOf('/sepet') === 0 ? 'sepet' : yol.indexOf('/hesabim') === 0 || yol === '/uye-giris' || yol === '/uye-ol' ? 'hesap' : document.querySelector('.tb-kat') ? 'kat' : '';
        if (alt) {
            const madde = document.querySelector(`.tb-alt-menu [data-tb-alt="${alt}"]`);
            if (madde) {
                madde.classList.add('is-aktif');
                madde.setAttribute('aria-current', 'page');
            }
        }

        /* "Sepetin seni bekliyor" (header.twig [data-tb-sbk]): sepeti dolu ziyaretçi 30 dakikadan uzun aradan sonra dönünce, oturumda bir kez */
        const sbk = document.querySelector('[data-tb-sbk]');
        if (sbk) {
            const sonGelis = oku('tbSepetZaman', 0);
            yaz('tbSepetZaman', Date.now());
            if (sonGelis && Date.now() - sonGelis > 1800000) {
                setTimeout(() => {
                    if (!document.querySelector('.tbcz:not([hidden])')) {
                        sbk.hidden = false;
                    }
                }, 1500);
                sbk.querySelector('[data-tb-sbk-x]').addEventListener('click', () => {
                    sbk.hidden = true;
                });
            }
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', baslat);
    } else {
        baslat();
    }
})();


/* ==========================================================================
   ÜRÜN KARTI — süreli fırsat geri sayımı · İÇERİK SAYFALARI — kopyala düğmesi (22 Ara 2026)
   Sayaç: kart.twig yalnız _kampanya.twig > firsatBitis listesindeki ürünlere basar. Tek zamanlayıcı; carousel ve AJAX ile
   sonradan gelen kartlar canlı koleksiyondan kendiliğinden sayılır, sekme arkadayken çalışmaz.
   ========================================================================== */
(() => {
    'use strict';
    const sayaclar = document.getElementsByClassName('tb-kart-sayac');
    function iki(n) {
        return n < 10 ? `0${n}` : `${n}`;
    }
    function say() {
        if (!sayaclar.length) {
            return;
        }
        const simdi = Date.now();
        [...sayaclar].forEach((s) => {
            const kalan = Math.floor((new Date(s.getAttribute('data-tb-kart-bitis')).getTime() - simdi) / 1000);
            if (Number.isNaN(kalan)) {
                return;
            }
            if (kalan <= 0) {
                s.hidden = true;
                return;
            }
            const gun = Math.floor(kalan / 86400);
            tbHaneYaz(s.querySelector('b'), `${(gun ? `${gun}G ` : '') + iki(Math.floor(kalan % 86400 / 3600))}:${iki(Math.floor(kalan % 3600 / 60))}:${iki(kalan % 60)}`);
        });
    }
    say();
    tbHerSaniye(say);

    document.addEventListener('click', async (olay) => {
        const dugme = olay.target.closest?.('[data-tb-kopya]');
        if (!dugme || !navigator.clipboard) {
            return;
        }
        try {
            await navigator.clipboard.writeText(dugme.getAttribute('data-tb-kopya'));
        } catch {
            return;
        }
        const yazi = dugme.getAttribute('data-yazi') || dugme.textContent;
        dugme.setAttribute('data-yazi', yazi);
        dugme.textContent = 'Kopyalandı';
        dugme.classList.add('is-ok');
        setTimeout(() => {
            dugme.textContent = yazi;
            dugme.classList.remove('is-ok');
        }, 1800);
    });

    /* Toptan satış: yazılanlardan WhatsApp iletisi kurar, sunucuya bir şey gitmez (alt_sayfalar/toptan.twig) */
    document.addEventListener('submit', (olay) => {
        const form = olay.target;
        if (!form.matches || !form.matches('[data-tb-toptan]')) {
            return;
        }
        olay.preventDefault();
        if (!form.reportValidity()) {
            return;
        }
        const satir = ['Merhaba, toptan alım için teklif almak istiyorum.', '', form.elements.urun.value.trim()];
        if (form.elements.il.value.trim()) {
            satir.push('', `Teslimat ili: ${form.elements.il.value.trim()}`);
        }
        satir.push(`Fatura: ${form.elements.fatura.value}`);
        window.open(`${form.getAttribute('data-wa')}?text=${encodeURIComponent(satir.join('\n'))}`, '_blank', 'noopener');
    });

    /* HESABIM: telefondaki gezinme şeridinde etkin sayfa ortaya gelir */
    const hesapGez = document.querySelector('[data-tb-hs-gez]');
    const hesapAktif = hesapGez && hesapGez.querySelector('.is-aktif');
    if (hesapAktif) {
        hesapGez.scrollLeft = hesapAktif.offsetLeft - (hesapGez.clientWidth - hesapAktif.offsetWidth) / 2;
    }

    /* HESABIM · Siparişlerim: süzgeç boş dönünce seçime uygun ileti ("Tüm siparişlerimi göster" düğmesi platformun); bağlantı hatasında tekrar deneme */
    if (document.querySelector('.user-account-orders-form') && window.jQuery) {
        const SIPARIS_YOK = { active: 'Şu anda devam eden siparişin yok', completed: 'Tamamlanan siparişin yok', refunded: 'İade edilen siparişin yok', cancelled: 'İptal edilen siparişin yok' };
        jQuery(document).ajaxComplete((olay, istek, ayar) => {
            if (!/User\/getOrders/.test(ayar.url)) {
                return;
            }
            const form = document.querySelector('.user-account-orders-form');
            const liste = document.querySelector('.user-account-orders');
            const yazi = liste.querySelector('.user-account-no-records .description-2');
            const aranan = form.elements.search.value.trim();
            if (istek.status !== 200 && !liste.children.length) {
                document.querySelector('.user-account-loader') && document.querySelector('.user-account-loader').classList.add('d-none');
                liste.innerHTML = '<div class="user-account-no-records"><div class="description-2">Siparişlerin yüklenemedi. Bağlantını kontrol et.</div><button type="button" class="btn btn-success" onclick="userAccountOrders(1)">Tekrar dene</button></div>';
            } else if (yazi) {
                yazi.textContent = aranan ? `“${aranan}” için sipariş bulunamadı` : SIPARIS_YOK[form.elements.status.value] || 'Henüz siparişin yok';
            }
        });
    }

    /* HESABIM · Favorilerim: başlıkta sayı; çıkarılan ürün için "Geri al" */
    const favori = document.querySelector('.user-account-page-favori-listem .user-account-right-wrapper');
    if (favori && window.jQuery) {
        const favBaslik = favori.querySelector('.user-account-page-header .title');
        const favSayi = document.createElement('small');
        const favGeri = document.createElement('p');
        let favSon = null;
        let favSure = 0;
        const favSay = () => {
            const n = favori.querySelectorAll('[data-user-product-id]').length;
            favSayi.textContent = n ? `${n} ürün` : '';
        };
        favBaslik.appendChild(favSayi);
        favGeri.className = 'tb-hs-geri';
        favGeri.setAttribute('role', 'status');
        favGeri.hidden = true;
        document.body.appendChild(favGeri);
        favSay();
        document.addEventListener('click', (olay) => {
            const sil = olay.target.closest('.user-account-favorite-product .btn-remove');
            if (sil) {
                const kart = sil.closest('[data-user-product-id]');
                favSon = { kart, yer: kart.nextElementSibling, kap: kart.parentNode, no: kart.getAttribute('data-user-product-id') };
            } else if (olay.target.closest('[data-tb-fav-geri]') && favSon) {
                favGeri.hidden = true;
                favSon.ekle = true;
                window.userProductFavourite('add', favSon.no);
            }
        }, true);
        jQuery(document).ajaxComplete((olay, istek, ayar) => {
            if (!favSon || !/User\/(add|remove)Favou?rite/i.test(ayar.url)) {
                return;
            }
            if (favSon.ekle) {
                if (istek.status === 200) {
                    favSon.kap.insertBefore(favSon.kart, favSon.yer && favSon.yer.parentNode === favSon.kap ? favSon.yer : null);
                }
                favSon = null;
            } else if (!favSon.kart.isConnected) {
                favGeri.innerHTML = '<span>Ürün favorilerinden çıktı</span><button type="button" data-tb-fav-geri>Geri al</button>';
                favGeri.hidden = false;
                clearTimeout(favSure);
                favSure = setTimeout(() => { favGeri.hidden = true; }, 7000);
            }
            favSay();
        });
    }

    /* Mağaza fotoğrafları (guven.twig, hakkimizda.twig): platformun Owl carousel'i */
    if (document.querySelector('.custom-module-code-sfgal') && typeof createOwlCarousel === 'function') {
        $(() => {
            createOwlCarousel('custom-module-code-sfgal', { 0: { items: 1 }, 576: { items: 2 }, 1200: { items: 3 } });
        });
    }
})();

/* ==========================================================================
   BİLGİ BALONU (23 Ara 2026) — [data-tb-bi="metin"] simgesi: üstüne gelince, odaklanınca ya da dokununca açılır. Sayfada tek balon
   vardır, simgenin yanına yerleşir; ekran dışına taşmaz. Görünüm: style.css .tb-bi
   ========================================================================== */
(() => {
    'use strict';
    if (!document.querySelector('.tb-sp, .pattern-group-p-payment, .tb-pd [data-tb-bi]')) {
        return;
    }

    const balon = document.createElement('div');
    let acik = null;
    let dokunma = false;

    balon.className = 'tb-bi-b';
    balon.id = 'tbBilgi';
    balon.setAttribute('role', 'tooltip');
    balon.hidden = true;
    document.body.appendChild(balon);

    function kapat() {
        if (acik) {
            acik.setAttribute('aria-expanded', 'false');
            acik.removeAttribute('aria-describedby');
        }
        acik = null;
        balon.hidden = true;
    }

    function ac(simge) {
        if (acik === simge) {
            return;
        }
        kapat();
        acik = simge;
        balon.textContent = simge.getAttribute('data-tb-bi').trim();
        balon.hidden = false;
        simge.setAttribute('aria-expanded', 'true');
        simge.setAttribute('aria-describedby', 'tbBilgi');

        const yer = simge.getBoundingClientRect();
        const en = document.documentElement.clientWidth;
        const sol = Math.min(Math.max(12, yer.left + yer.width / 2 - balon.offsetWidth / 2), en - balon.offsetWidth - 12);
        const ust = yer.top - balon.offsetHeight - 8;

        balon.style.left = `${sol}px`;
        balon.style.top = `${ust < 8 ? yer.bottom + 8 : ust}px`;
    }

    function simgeBul(olay) {
        return olay.target.closest ? olay.target.closest('[data-tb-bi]') : null;
    }

    document.addEventListener('pointerdown', (olay) => {
        dokunma = olay.pointerType !== 'mouse';
    });
    document.addEventListener('click', (olay) => {
        const simge = simgeBul(olay);

        if (!simge) {
            kapat();
        } else if (dokunma && acik === simge && simge.hasAttribute('data-tb-bi-ac')) {
            simge.removeAttribute('data-tb-bi-ac');
            kapat();
        } else {
            ac(simge);
            simge.setAttribute('data-tb-bi-ac', '');
        }
    });
    document.addEventListener('mouseover', (olay) => {
        const simge = simgeBul(olay);

        if (dokunma) {
            return;
        }
        if (simge) {
            ac(simge);
        } else if (acik && acik !== document.activeElement) {
            kapat();
        }
    });
    document.addEventListener('keydown', (olay) => {
        if (olay.key === 'Escape') {
            kapat();
        }
    });
    window.addEventListener('scroll', kapat, { passive: true, capture: true });
})();

/* ==========================================================================
   SON SİPARİŞ (23 Ara 2026) — onay sayfasında bu tarayıcıya yazılan son sipariş (tbSonSiparis: numara, tutar, zaman).
   Misafirin boş sepetinde kart olur [data-tb-ss]; sipariş takip formunda numara hazır gelir. 14 gün sonra silinir.
   ========================================================================== */
(() => {
    'use strict';
    const kart = document.querySelector('[data-tb-ss]');
    const alan = document.getElementById('tbStNo');
    let son = null;

    if (!kart && !alan) {
        return;
    }
    try {
        son = JSON.parse(localStorage.getItem('tbSonSiparis'));
        if (son && Date.now() - son.zaman > 14 * 864e5) {
            localStorage.removeItem('tbSonSiparis');
            son = null;
        }
    } catch {
        son = null;
    }
    if (!son || !/^\d+$/.test(son.no)) {
        return;
    }
    if (kart) {
        kart.querySelector('[data-tb-ss-b]').textContent = [`No ${son.no}`, son.tutar, new Date(son.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })].filter(Boolean).join(' · ');
        kart.hidden = false;
    }
    if (alan && !alan.value) {
        alan.value = son.no;
    }
})();

/* ==========================================================================
   ÖLÇÜM — Meta pikseli izin köprüsü (tilbev20 assets/tb-meta.js'ten taşındı · 20 Ara 2026 · okunur biçimde yeniden yazıldı 30 Ara 2026)
   K279: piksel yalnız çerez penceresinde "Hedefleme ve reklam" onayıyla çalışır; ret olursa _fbp/_fbc silinir.
   K449: kart ödeme ekranında (/odeme/siparis) hiçbir şey yapmaz. Ayrıca ürün JSON-LD puanındaki virgül noktaya çevrilir.
   ========================================================================== */
(() => {
    'use strict';

    const TERCIH_OLAYLARI = ['CookieScriptLoaded', 'CookieScriptCurrentState', 'CookieScriptAccept', 'CookieScriptAcceptAll', 'CookieScriptReject', 'CookieScriptConsentUpdated'];
    let saat = null;
    let bekliyor = false;

    function puanDuzelt() {
        document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
            const duzgun = s.textContent.replace(/("ratingValue"\s*:\s*")(\d+),(\d+)(")/g, '$1$2.$3$4');
            if (duzgun !== s.textContent) {
                s.textContent = duzgun;
            }
        });
    }

    /* Kendi cihazımız (tb_ic=1) hiçbir kanala yazılmaz */
    function icTrafik() {
        return /[?&]tbic=1/.test(location.search) || document.cookie.split(';').some((c) => c.trim().startsWith('tb_ic=1'));
    }

    function izinVar() {
        if (icTrafik()) {
            return false;
        }
        try {
            const tercih = window.CookieScript?.instance?.currentState?.();
            return tercih?.action === 'accept' && Array.isArray(tercih.categories) && tercih.categories.includes('targeting');
        } catch {
            return false;
        }
    }

    function pikselKuruldu() {
        try {
            return Object.keys(window.fbq?.instance?.pixelsByID || {}).length > 0;
        } catch {
            return false;
        }
    }

    function izinBildir(durum) {
        try {
            window.fbq?.('consent', durum);
        } catch {
            /* Piksel henüz hazır değil: sıradaki denemede bildirilir */
        }
    }

    function saatiDurdur() {
        clearInterval(saat);
        saat = null;
    }

    function cerezSil() {
        const alan = location.hostname;
        ['_fbp', '_fbc'].filter((ad) => document.cookie.includes(`${ad}=`)).forEach((ad) => {
            ['', `; domain=${alan}`, `; domain=.${alan.replace(/^www\./, '')}`].forEach((yer) => {
                document.cookie = `${ad}=; Max-Age=0; path=/${yer}`;
            });
        });
    }

    /* ViewContent, AddToCart ve Purchase olaylarını platform gönderir (scripts.min.js, submitMarketingEvents; sunucu kanalıyla aynı eventID).
       Temadan ayrıca gönderilmez: 24 Ara 2026 ölçümünde ikişer kez gidiyordu. */
    function kontrol() {
        if (!izinVar()) {
            saatiDurdur();
            izinBildir('revoke');
            cerezSil();
            return;
        }
        izinBildir('grant');
        if (pikselKuruldu() || saat) {
            return;
        }
        /* Meta betiği hazır olduğunu bildirmez: en çok 10 saniye boyunca bakılır, kurulunca durur */
        let deneme = 0;
        saat = setInterval(() => {
            if (!izinVar()) {
                saatiDurdur();
                return;
            }
            deneme++;
            izinBildir('grant');
            if (pikselKuruldu() || deneme >= 50) {
                saatiDurdur();
            }
        }, 200);
    }

    function sirala() {
        if (!bekliyor) {
            bekliyor = true;
            setTimeout(() => {
                bekliyor = false;
                kontrol();
            }, 0);
        }
    }

    puanDuzelt();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', puanDuzelt);
    }
    if (/^\/odeme\/siparis/.test(location.pathname)) {
        return;
    }
    TERCIH_OLAYLARI.forEach((ad) => {
        window.addEventListener(ad, sirala);
        document.addEventListener(ad, sirala);
    });
    /* Çerez penceresi bu dosyanın sonunda kurulur ve hazır olunca CookieScriptLoaded gönderir */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', sirala);
    } else {
        sirala();
    }
})();


/* ==========================================================================
   ÖLÇÜM — GA4 + Google Ads (tilbev20 assets/tb-ga4.js'ten taşındı · 20 Ara 2026 · okunur biçimde yeniden yazıldı 30 Ara 2026)
   Onay modu (çerez penceresi), sepete ekleme, ödeme adımları, arama ve satın alma olayları.
   Satın alma işareti: moduller/odeme/siparis_onayi.twig → <span data-tbo-ga4> (K566). İç trafik (tb_ic=1) ölçülmez.
   K449: kart ödeme ekranında (/odeme/siparis) hiçbir şey yapmaz.
   ========================================================================== */
(() => {
    'use strict';

    if (/^\/odeme\/siparis/.test(location.pathname)) {
        return;
    }

    const GA4 = 'G-P8BQR8L9PG';
    const ADS = 'AW-406808797';
    const ADS_SATIN_ALMA = 'AW-406808797/CpzjCKrrppMcEN3R_cEB';
    const KAPALI = `ga-disable-${GA4}`;
    const IC_CEREZ = 'tb_ic';
    const TERCIH_CEREZI = 'CookieScriptConsent=';
    const ODEME_BASLADI = 'tbOdemeBasladi';
    const TERCIH_OLAYLARI = ['CookieScriptLoaded', 'CookieScriptCurrentState', 'CookieScriptAccept', 'CookieScriptAcceptAll', 'CookieScriptReject', 'CookieScriptConsentUpdated', 'CookieScriptCategory-performance'];
    const gonderilenAdimlar = new Set();
    let sonIzin = '';
    let etiketHazir = false;
    let olaylarKuruldu = false;
    let satinAlmaBitti = false;
    let bekliyor = false;

    /* ---------- Tarayıcı belleği kapalıysa (gizli pencere) sessizce geçilir ---------- */
    function bellekOku(bellek, anahtar) {
        try {
            return window[bellek].getItem(anahtar);
        } catch {
            return null;
        }
    }

    function bellekYaz(bellek, anahtar, deger) {
        try {
            if (deger === null) {
                window[bellek].removeItem(anahtar);
            } else {
                window[bellek].setItem(anahtar, deger);
            }
        } catch {
            /* Yazılamazsa ölçüm yine sürer */
        }
    }

    /* ---------- Çerez tercihi ---------- */
    function cerezler() {
        return document.cookie.split(';').map((c) => c.trim());
    }

    function tercihAl() {
        try {
            const tercih = window.CookieScript?.instance?.currentState();
            if (tercih) {
                return Array.isArray(tercih.categories) ? tercih : { action: 'reject', categories: [] };
            }
        } catch {
            /* Pencere hazır değilse çerezden okunur */
        }
        try {
            const kayit = cerezler().find((c) => c.startsWith(TERCIH_CEREZI));
            const { action, categories } = JSON.parse(decodeURIComponent(kayit.slice(TERCIH_CEREZI.length)));
            const liste = typeof categories === 'string' ? JSON.parse(categories) : categories;
            return Array.isArray(liste) ? { action, categories: liste } : null;
        } catch {
            return null;
        }
    }

    function izinVar(kategori) {
        const tercih = tercihAl();
        return tercih?.action === 'accept' && tercih.categories.includes(kategori);
    }

    function gtagHazirla() {
        window.dataLayer = window.dataLayer || [];
        if (typeof window.gtag !== 'function') {
            /* Google etiketi dizi değil "arguments" nesnesi bekler; bu yüzden ok işlevi kullanılmaz */
            window.gtag = function () {
                window.dataLayer.push(arguments);
            };
        }
    }

    function izinleriBildir() {
        const reklam = izinVar('targeting') ? 'granted' : 'denied';
        const olcum = izinVar('performance') ? 'granted' : 'denied';
        const izin = `${reklam}|${olcum}`;
        if (izin === sonIzin) {
            return;
        }
        sonIzin = izin;
        gtagHazirla();
        window.gtag('consent', 'update', {
            analytics_storage: olcum,
            ad_storage: reklam,
            ad_user_data: reklam,
            ad_personalization: reklam
        });
        window.gtag('set', 'ads_data_redaction', reklam !== 'granted');
    }

    /* ---------- Sayfadan okunanlar ---------- */
    function sayi(yazi) {
        const deger = Number.parseFloat(String(yazi || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
        return Number.isNaN(deger) ? null : Math.round(100 * deger) / 100;
    }

    function duzYazi(oge, uzunluk) {
        return oge.textContent.replace(/\s+/g, ' ').trim().slice(0, uzunluk);
    }

    function genelToplam() {
        const baslik = [...document.querySelectorAll('th')].find((th) => /Genel Toplam/i.test(th.textContent));
        const tutar = baslik?.parentNode.querySelector('.final');
        return tutar ? sayi(tutar.textContent) : null;
    }

    function odemeSayfasi() {
        return /^\/odeme(\/|$)/.test(location.pathname) && !document.querySelector('[data-tbo-ga4]');
    }

    function siparisVerisi() {
        const isaret = document.querySelector('[data-tbo-ga4]');
        const oku = (ad) => (isaret?.getAttribute(ad) || '').trim();
        const no = oku('data-no');
        const tutar = sayi(oku('data-tutar'));
        return no && tutar > 0 ? { no, tutar, para: oku('data-para') || 'TRY' } : null;
    }

    function semaFiyati() {
        try {
            for (const betik of document.querySelectorAll('script[type="application/ld+json"]')) {
                for (const kayit of [JSON.parse(betik.textContent)].flat()) {
                    if (kayit?.['@type'] === 'Product' && kayit.offers) {
                        const fiyat = Number.parseFloat([kayit.offers].flat()[0]?.price);
                        if (!Number.isNaN(fiyat)) {
                            return Math.round(100 * fiyat) / 100;
                        }
                    }
                }
            }
        } catch {
            /* Şema okunamazsa fiyat yazılmaz */
        }
        return null;
    }

    function urunKalemi(no, urunSayfasi) {
        const kalem = { item_id: String(no), quantity: 1 };
        const adetAlani = document.querySelector(`div[data-product-id="${no}"]`)?.querySelector('.tb-pd-al input[name=quantity]');
        const adet = Number.parseInt(adetAlani?.value, 10);
        let ad = null;
        let fiyat = null;
        if (adet > 0) {
            kalem.quantity = adet;
        }
        if (urunSayfasi) {
            ad = document.querySelector('h1');
            fiyat = semaFiyati();
        } else {
            const kart = document.querySelector(`.card-product [data-favourite-product-id="${no}"]`)?.closest('.card-product');
            ad = kart?.querySelector('.title');
            fiyat = sayi(kart?.querySelector('.sale-price')?.textContent);
        }
        if (ad) {
            kalem.item_name = duzYazi(ad, 100);
        }
        if (fiyat !== null) {
            kalem.price = fiyat;
        }
        return kalem;
    }

    /* ---------- Olaylar ---------- */
    /* Platform ya da Google etiketi satın almayı zaten gönderdiyse temadan ikinci kez gönderilmez */
    function satinAlmaGonderilmis() {
        try {
            return [...(window.dataLayer || [])].some((kayit) => {
                if (!kayit) {
                    return false;
                }
                const veri = kayit[2] || {};
                if (kayit.event === 'purchase') {
                    return true;
                }
                if (kayit[0] !== 'event' || veri.tb_kaynak === 'tema') {
                    return false;
                }
                return kayit[1] === 'purchase' || (kayit[1] === 'conversion' && String(veri.send_to || '').startsWith('AW-'));
            });
        } catch {
            return false;
        }
    }

    function satinAlma() {
        const siparis = siparisVerisi();
        if (satinAlmaBitti || !siparis) {
            return;
        }
        satinAlmaBitti = true;
        const anahtar = `tbSatin_${siparis.no}`;
        if (bellekOku('localStorage', anahtar)) {
            return;
        }
        if (satinAlmaGonderilmis()) {
            bellekYaz('localStorage', anahtar, 'platform');
        } else {
            const ortak = { value: siparis.tutar, currency: siparis.para, transaction_id: siparis.no, tb_kaynak: 'tema' };
            gtagHazirla();
            window.gtag('event', 'purchase', { send_to: GA4, ...ortak });
            if (izinVar('targeting')) {
                window.gtag('event', 'conversion', { send_to: ADS_SATIN_ALMA, ...ortak });
            }
            bellekYaz('localStorage', anahtar, String(Date.now()));
        }
        bellekYaz('sessionStorage', ODEME_BASLADI, null);
    }

    function sepeteEkle(istek, ayar, yanit) {
        if (!izinVar('performance') || window[KAPALI] || String(ayar?.type).toUpperCase() !== 'POST') {
            return;
        }
        try {
            const adres = new URL(ayar.url, location.href);
            if (adres.origin !== location.origin || !/\/client\/Cart\/(add|addList)$/.test(adres.pathname)) {
                return;
            }
            const sonuc = typeof yanit === 'string' ? JSON.parse(yanit) : yanit || istek.responseJSON || JSON.parse(istek.responseText);
            const form = ayar.data;
            if (sonuc?.status !== 'success' || typeof form?.get !== 'function') {
                return;
            }
            if (adres.pathname.endsWith('/addList')) {
                const adetler = form.getAll('quantity_list[]');
                const kalemler = [];
                form.getAll('id_list[]').forEach((no, i) => {
                    if (/^\d+$/.test(String(no))) {
                        const adet = Number(adetler[i]);
                        kalemler.push(Number.isFinite(adet) && adet > 0 ? { item_id: String(no), quantity: adet } : { item_id: String(no) });
                    }
                });
                if (kalemler.length) {
                    gtagHazirla();
                    window.gtag('event', 'add_to_cart', { send_to: GA4, currency: 'TRY', items: kalemler });
                }
                return;
            }
            const no = form.get('id');
            if (!/^\d+$/.test(String(no))) {
                return;
            }
            const kalem = urunKalemi(no, !!document.querySelector(`.tb-pd[data-product-id="${no}"] .tb-pd-al`));
            const adet = Number(form.get('quantity'));
            if (Number.isFinite(adet) && adet > 0) {
                kalem.quantity = adet;
            }
            const olay = { send_to: GA4, currency: 'TRY', items: [kalem] };
            if (typeof kalem.price === 'number') {
                olay.value = Math.round(kalem.price * kalem.quantity * 100) / 100;
            }
            gtagHazirla();
            window.gtag('event', 'add_to_cart', olay);
        } catch {
            /* Ölçüm hatası sepete eklemeyi etkilemez */
        }
    }

    function odemeBasladi() {
        if (!odemeSayfasi() || bellekOku('sessionStorage', ODEME_BASLADI)) {
            return;
        }
        const tutar = genelToplam();
        gtagHazirla();
        window.gtag('event', 'begin_checkout', { send_to: GA4, currency: 'TRY', ...(tutar !== null && { value: tutar }) });
        bellekYaz('sessionStorage', ODEME_BASLADI, '1');
    }

    function adimOlayi(ad, alan, deger) {
        const anahtar = `${ad}|${deger}`;
        if (window[KAPALI] || !deger || !odemeSayfasi() || gonderilenAdimlar.has(anahtar)) {
            return;
        }
        gonderilenAdimlar.add(anahtar);
        const tutar = genelToplam();
        gtagHazirla();
        window.gtag('event', ad, { send_to: GA4, currency: 'TRY', [alan]: deger, ...(tutar !== null && { value: tutar }) });
    }

    function odemeAdimlari() {
        if (!odemeSayfasi()) {
            return;
        }
        document.addEventListener('change', (olay) => {
            if (olay.target?.name === 'shipment_method') {
                const satir = olay.target.closest('label') || olay.target.closest('tr') || olay.target.parentNode;
                adimOlayi('add_shipping_info', 'shipping_tier', satir ? duzYazi(satir, 60) : '');
            }
        }, true);
        document.addEventListener('click', (olay) => {
            const sekme = olay.target?.closest?.('.payment-form-methods .nav-link');
            if (!sekme) {
                return;
            }
            const yazi = (sekme.textContent || '').toLocaleUpperCase('tr-TR');
            const tahmin = /KAPI/.test(yazi) ? 'kapi' : /HAVALE|EFT/.test(yazi) ? 'havale' : 'kart';
            adimOlayi('add_payment_info', 'payment_type', sekme.getAttribute('data-tur') || tahmin);
        }, true);
    }

    function aramaOlayi() {
        const terim = (new URLSearchParams(location.search).get('k') || '').trim();
        if (!location.pathname.startsWith('/arama') || !terim) {
            return;
        }
        const bos = document.querySelector('.tb-kat-bos');
        const yazan = Number.parseInt(document.querySelector('.tb-kat-say')?.textContent.replace(/\D/g, ''), 10);
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
            event: 'view_search_results',
            search_term: terim,
            sonuc_sayisi: bos ? 0 : yazan || document.querySelectorAll('.tb-kat .card-product').length,
            sonucsuz: bos ? 1 : 0
        });
    }

    /* Bir sayfada bir kez kurulur: tercih penceresinin art arda gelen olayları aynı olayı ikinci kez yazdırmaz */
    function olaylariKur() {
        if (olaylarKuruldu) {
            return;
        }
        olaylarKuruldu = true;
        /* Platformun satın alma olayına öncelik tanınır */
        setTimeout(satinAlma, 1800);
        if (window.jQuery) {
            jQuery(document).on('ajaxSuccess.tbv14ga4', (olay, istek, ayar, yanit) => { sepeteEkle(istek, ayar, yanit); });
        }
        odemeBasladi();
        odemeAdimlari();
        aramaOlayi();
    }

    /* ---------- Etiket ---------- */
    function etiketiYukle() {
        window[KAPALI] = false;
        if (etiketHazir) {
            return;
        }
        etiketHazir = true;
        gtagHazirla();
        if ([...window.dataLayer].some((kayit) => kayit?.[0] === 'config' && kayit[1] === ADS)) {
            return;
        }
        const betik = document.createElement('script');
        betik.async = true;
        betik.src = `https://www.googletagmanager.com/gtag/js?id=${ADS}`;
        document.head.appendChild(betik);
        window.gtag('js', new Date());
        window.gtag('set', 'ads_data_redaction', !izinVar('targeting'));
        window.gtag('event', 'page_view', { send_to: GA4 });
    }

    function kapat() {
        window[KAPALI] = true;
        const alan = location.hostname;
        cerezler().map((c) => c.split('=')[0]).filter((ad) => ad === '_ga' || ad === '_gid' || ad.startsWith('_ga_')).forEach((ad) => {
            ['', alan, `.${alan}`, `.${alan.replace(/^www\./, '')}`].forEach((yer) => {
                document.cookie = `${ad}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${yer ? `; domain=${yer}` : ''}`;
            });
        });
    }

    function kontrol() {
        izinleriBildir();
        if (!izinVar('performance')) {
            kapat();
            return;
        }
        etiketiYukle();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', olaylariKur);
        } else {
            olaylariKur();
        }
    }

    function sirala() {
        if (!bekliyor) {
            bekliyor = true;
            setTimeout(() => {
                bekliyor = false;
                kontrol();
            }, 0);
        }
    }

    /* ?tbic=1 bu cihazı iç trafik yapar, ?tbic=0 kaldırır */
    const icSecim = location.search.match(/[?&]tbic=([01])/)?.[1];
    if (icSecim) {
        const bitis = icSecim === '1' ? new Date(Date.now() + 63072e6).toUTCString() : 'Thu, 01 Jan 1970 00:00:00 GMT';
        document.cookie = `${IC_CEREZ}=${icSecim === '1' ? '1' : ''}; expires=${bitis}; path=/; SameSite=Lax`;
    }
    window[KAPALI] = true;
    if (cerezler().some((c) => c.startsWith(`${IC_CEREZ}=1`))) {
        return;
    }
    TERCIH_OLAYLARI.forEach((ad) => {
        window.addEventListener(ad, sirala);
        document.addEventListener(ad, sirala);
    });
    /* Kayıtlı tercih varsa hemen, yoksa çerez penceresi (dosyanın sonu) hazır olunca */
    if (tercihAl()) {
        kontrol();
    }
})();


/* ==========================================================================
   ÇEREZ İZNİ PENCERESİ (tilbev20 assets/tb-cerez.js'ten taşındı · 20 Ara 2026 · okunur biçimde yeniden yazıldı 30 Ara 2026)
   Eski CookieScript arayüzünü (window.CookieScript.instance) ve CookieScriptConsent çerezini aynen sunar;
   footer'daki "Çerez Tercihleri" bağlantısı CookieScript.instance.show() çağırır. Görünüm: style.css → .tbcz
   ========================================================================== */
(() => {
    'use strict';

    if (window.CookieScript?.instance) {
        return;
    }

    const CEREZ = 'CookieScriptConsent';
    const KATEGORILER = ['performance', 'targeting', 'functionality'];
    const GOOGLE_ESLEME = {
        ad_storage: 'targeting',
        analytics_storage: 'performance',
        ad_user_data: 'targeting',
        ad_personalization: 'targeting'
    };
    const ACIKLAMA = {
        performance: ['Performans', 'Ziyaret ve sayfa istatistikleri (Google Analytics). Siteyi iyileştirmemize yardımcı olur.'],
        targeting: ['Hedefleme ve reklam', 'Reklam ölçümü ve sana uygun reklamlar (Google Ads, Meta).'],
        functionality: ['İşlevsel', 'Tercihlerini hatırlayan ek özellikler.']
    };
    let tercih = oku();
    let pencere = null;
    let liste = null;
    let tercihDugmesi = null;
    let oncekiOdak = null;

    function oku() {
        try {
            const kayit = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${CEREZ}=`));
            const { action, categories } = JSON.parse(decodeURIComponent(kayit.slice(CEREZ.length + 1)));
            let secilen = categories;
            if (typeof secilen === 'string') {
                try {
                    secilen = JSON.parse(secilen);
                } catch {
                    secilen = [];
                }
            }
            if (!['accept', 'reject'].includes(action) || !Array.isArray(secilen)) {
                return null;
            }
            return { action, categories: action === 'accept' ? KATEGORILER.filter((k) => secilen.includes(k)) : [] };
        } catch {
            return null;
        }
    }

    function olay(ad, detail) {
        [window, document].forEach((hedef) => { hedef.dispatchEvent(new CustomEvent(ad, { detail })); });
    }

    function kaydet(secilen, hepsiMi) {
        const categories = KATEGORILER.filter((k) => secilen.includes(k));
        const action = categories.length ? 'accept' : 'reject';
        const kayit = JSON.stringify({
            action,
            consenttime: Math.floor(Date.now() / 1000),
            categories: JSON.stringify(categories),
            googleconsentmap: GOOGLE_ESLEME
        });
        document.cookie = `${CEREZ}=${encodeURIComponent(kayit)}; Max-Age=15724800; path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
        tercih = { action, categories };
        const ayrinti = { categories: [...categories] };
        if (action === 'reject') {
            olay('CookieScriptReject', ayrinti);
        } else {
            olay(hepsiMi ? 'CookieScriptAcceptAll' : 'CookieScriptAccept', ayrinti);
            categories.forEach((k) => { olay(`CookieScriptCategory-${k}`, ayrinti); });
        }
        olay('CookieScriptConsentUpdated', ayrinti);
        gizle();
    }

    function yap(etiket, sinif, yazi) {
        const oge = document.createElement(etiket);
        if (sinif) {
            oge.className = sinif;
        }
        if (yazi) {
            oge.textContent = yazi;
        }
        return oge;
    }

    function dugme(yazi, is) {
        const oge = yap('button', 'tbcz-btn', yazi);
        oge.type = 'button';
        oge.addEventListener('click', is);
        return oge;
    }

    function satir(baslik, aciklama, deger) {
        const kap = yap('label', 'tbcz-k');
        const kutu = yap('input');
        const metin = yap('span', 'tbcz-kt');
        kutu.type = 'checkbox';
        if (deger) {
            kutu.value = deger;
            kutu.checked = !!tercih?.categories.includes(deger);
        } else {
            kutu.checked = true;
            kutu.disabled = true;
        }
        metin.append(yap('b', '', baslik), yap('small', '', aciklama));
        kap.append(kutu, metin);
        return kap;
    }

    function kur() {
        if (pencere) {
            return;
        }
        const ic = yap('div', 'tbcz-ic');
        const baslik = yap('p', 'tbcz-b', 'Çerez tercihin');
        const metin = yap('p', 'tbcz-m', 'Siteyi çalıştırmak için zorunlu çerezler kullanıyoruz. İzin verirsen ölçüm ve reklam çerezleri de kullanırız. Seçimini istediğin an sayfanın altındaki “Çerez Tercihleri”nden değiştirebilirsin. ');
        const politika = yap('a', 'tbcz-a', 'Çerez Politikası');
        const dugmeler = yap('div', 'tbcz-d');
        pencere = yap('div', 'tbcz');
        pencere.setAttribute('role', 'dialog');
        pencere.setAttribute('aria-labelledby', 'tbcz-b');
        pencere.setAttribute('aria-describedby', 'tbcz-m');
        baslik.id = 'tbcz-b';
        metin.id = 'tbcz-m';
        politika.href = document.querySelector('a[href*="cerez-politikasi"]')?.getAttribute('href') || '/cerez-politikasi';
        metin.append(politika);
        liste = yap('div', 'tbcz-l');
        liste.hidden = true;
        liste.append(satir('Zorunlu', 'Sepet, oturum ve güvenlik. Her zaman açık.'), ...KATEGORILER.map((k) => satir(...ACIKLAMA[k], k)));
        /* İlk basışta kategoriler açılır, ikinci basışta seçim kaydedilir */
        tercihDugmesi = dugme('Tercihler', () => {
            if (liste.hidden) {
                liste.hidden = false;
                tercihDugmesi.textContent = 'Kaydet';
                return;
            }
            const secilen = [...liste.querySelectorAll('input[value]')].filter((k) => k.checked).map((k) => k.value);
            kaydet(secilen, secilen.length === KATEGORILER.length);
        });
        dugmeler.append(dugme('Reddet', () => { kaydet([], false); }), tercihDugmesi, dugme('Kabul et', () => { kaydet(KATEGORILER, true); }));
        ic.append(baslik, metin, liste, dugmeler);
        pencere.append(ic);
        document.body.append(pencere);
    }

    /* ayrintili: footer'daki "Çerez Tercihleri" bağlantısı; kategoriler açık gelir ve odak pencereye geçer */
    function goster(ayrintili) {
        kur();
        pencere.hidden = false;
        if (!ayrintili) {
            return;
        }
        liste.hidden = false;
        tercihDugmesi.textContent = 'Kaydet';
        liste.querySelectorAll('input[value]').forEach((k) => { k.checked = !!tercih?.categories.includes(k.value); });
        oncekiOdak = document.activeElement;
        const baslik = pencere.querySelector('.tbcz-b');
        baslik.tabIndex = -1;
        baslik.focus({ preventScroll: true });
    }

    function gizle() {
        if (pencere) {
            pencere.hidden = true;
        }
        if (oncekiOdak && document.contains(oncekiOdak)) {
            oncekiOdak.focus?.({ preventScroll: true });
        }
        oncekiOdak = null;
    }

    function basla() {
        const ayrinti = { categories: [...(tercih?.categories || [])] };
        if (!tercih) {
            goster(false);
        }
        olay('CookieScriptLoaded', ayrinti);
        olay('CookieScriptCurrentState', ayrinti);
    }

    window.CookieScript = {
        instance: {
            currentState: () => ({ action: tercih?.action || '', categories: [...(tercih?.categories || [])] }),
            show: () => { goster(true); },
            hide: gizle,
            acceptAllAction: () => { kaydet(KATEGORILER, true); },
            rejectAllAction: () => { kaydet([], false); },
            /* Seçim verilmeden çağrılırsa bütün kategoriler kabul edilir */
            acceptAction: (...secim) => {
                const [secilen] = secim;
                kaydet(secim.length ? (Array.isArray(secilen) ? secilen : []) : KATEGORILER, !secim.length);
            },
            tilbe: true
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', basla);
    } else {
        basla();
    }
})();
