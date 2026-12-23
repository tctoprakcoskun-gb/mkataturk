(function () {
    "use strict";

    var STORAGE_KEY = "mka_hangman_used_words_v2";

    var WORD_BANK = {
        "Tarih & Cumhuriyet": [
            "ANITKABIR", "CUMHURİYET", "İNKILAP", "SAKARYA", "DUMLUPINAR",
            "LOZAN", "MECLİS", "İSTİKLAL", "SELANİK", "SAMSUN",
            "ÇANAKKALE", "AMASYA", "ERZURUM", "SİVAS", "KONGRESİ",
            "BAYRAK", "MÜDAFAA", "KUVAYI", "GAZİANTEP", "KAHRAMANMARAŞ",
            "ŞANLIURFA", "İZMİR", "ANKARA", "TEŞKİLAT", "MAARİF",
            "HARF", "KADIN", "SEÇİM", "ANAYASA", "EGEMENLİK"
        ],
        "Futbol & Spor": [
            "DERBİ", "PENALTI", "OFSAYT", "TRANSFER", "STADYUM",
            "ŞAMPİYONLUK", "ANTRENÖR", "KORNER", "KAPTAN", "TURNUVA",
            "GALATASARAY", "FENERBAHÇE", "BEŞİKTAŞ", "TRABZONSPOR", "MİLLİ",
            "FRİKİK", "VOLLEY", "KALE", "DEFANS", "FORVET",
            "ORTASAHA", "HAKEM", "KART", "UZATMA", "GOL",
            "BASKETBOL", "VOLEYBOL", "YÜZME", "ATLETİZM", "OLİMPİYAT",
            "MADALYA", "REKOR", "ANTRENMAN", "FORMA", "TARAFTAR"
        ],
        "Yazılım & Teknoloji": [
            "ALGORİTMA", "VERİTABANI", "TARAYICI", "SUNUCU", "FONKSİYON",
            "DEĞİŞKEN", "SENKRON", "PROTOKOL", "DERLEYİCİ", "KÜTÜPHANE",
            "JAVASCRIPT", "PYTHON", "HTML", "CSS", "FİREBASE",
            "API", "WEBHOOK", "ENDPOINT", "JSON", "TOKEN",
            "DEBUG", "COMMIT", "BRANCH", "DOCKER", "LİNUX",
            "İŞLEMCİ", "EKRAN", "KLAVYE", "DOSYA", "KLASÖR",
            "ŞİFRELEME", "BULUT", "AĞ", "YAZILIM", "DONANIM"
        ],
        "Coğrafya & Türkiye": [
            "BOĞAZİÇİ", "KAPADOKYA", "TOROSLAR", "EGE", "KARADENİZ",
            "VOLKAN", "PLATO", "TAKIMADA", "MERİDYEN", "EKVATOR",
            "İSTANBUL", "ANTALYA", "BURSA", "ADANA", "TRABZON",
            "ESKİŞEHİR", "MARDİN", "GAZİANTEP", "KONYA", "SİVAS",
            "PAMUKKALE", "NEMRUT", "Uzungöl", "VAN", "FIRAT",
            "DİCLE", "KIZILIRMAK", "ARAS", "YARIMADA", "BOĞAZ"
        ],
        "Bilim & Uzay": [
            "GALAKSİ", "NEBULA", "YERÇEKİMİ", "ATOM", "MOLEKÜL",
            "TELESKOP", "YÖRÜNGE", "FOTON", "KUANTUM", "ASTEROİT",
            "GEZEGEN", "YILDIZ", "KARADELİK", "SAMANYOLU", "MARS",
            "SATÜRN", "JÜPİTER", "VENÜS", "NEPTÜN", "URANÜS",
            "ELEKTRON", "PROTON", "NÖTRON", "HİDROJEN", "OKSİJEN",
            "ENERJİ", "ENTROPİ", "EVRİM", "GENETİK", "HÜCRE"
        ],
        "Sinema, Dizi & Kültür": [
            "SENARYO", "YAPIMCI", "KURGU", "FRAGMAN", "KARAKTER",
            "DUBLAJ", "KAMERA", "SEZON", "FİNAL", "YÖNETMEN",
            "TİYATRO", "SAHNE", "PERDE", "DİYALOG", "OST",
            "BELGESEL", "ANİMASYON", "KISA", "GİŞE", "AFİŞ",
            "EDEBİYAT", "ROMAN", "ŞİİR", "HİKAYE", "DENEME",
            "MÜZE", "SERGİ", "HEYKEL", "RESİM", "MÜZİK"
        ],
        "Günlük Yaşam & Doğa": [
            "ORMAN", "ŞELALE", "DERE", "VADİ", "OVALAR",
            "YAĞMUR", "KAR", "RÜZGAR", "FIRTINA", "GÖKKUŞAĞI",
            "KAHVE", "ÇAY", "EKMEK", "ZEYTİN", "PEYNİR",
            "KİTAP", "DEFTER", "KALEM", "MASA", "LAMBA",
            "YOLCULUK", "BİLET", "VALİZ", "OTEL", "HARİTA",
            "DOSTLUK", "SABIR", "UMUT", "CESARET", "BAŞARI"
        ]
    };

    function normalizeTrWord(word) {
        return String(word || "")
            .trim()
            .toLocaleUpperCase("tr-TR")
            .replace(/[^A-ZÇĞİÖŞÜ]/g, "");
    }

    function loadUsedSet() {
        try {
            var arr = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            return new Set(Array.isArray(arr) ? arr : []);
        } catch (_) {
            return new Set();
        }
    }

    function saveUsedSet(set) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set).slice(-400)));
        } catch (_) {}
    }

    function buildPool(category) {
        var list = [];
        var cats = category && category !== "Tümü" && WORD_BANK[category]
            ? [category]
            : Object.keys(WORD_BANK);

        cats.forEach(function (cat) {
            WORD_BANK[cat].forEach(function (raw) {
                var clean = normalizeTrWord(raw);
                if (clean.length >= 2) {
                    list.push({ word: clean, category: cat });
                }
            });
        });
        return list;
    }

    function pickNextWord(options) {
        var opts = options || {};
        var category = opts.category || "Tümü";
        var used = loadUsedSet();
        var pool = buildPool(category);

        var fresh = pool.filter(function (item) {
            return !used.has(item.word);
        });

        if (!fresh.length) {
            pool.forEach(function (item) {
                used.delete(item.word);
            });
            fresh = pool;
        }

        var chosen = fresh[Math.floor(Math.random() * fresh.length)] || {
            word: "CUMHURİYET",
            category: "Tarih & Cumhuriyet"
        };

        used.add(chosen.word);
        saveUsedSet(used);
        return Promise.resolve(chosen);
    }

    function getCategories() {
        return ["Tümü"].concat(Object.keys(WORD_BANK));
    }

    function getTotalCount() {
        return buildPool("Tümü").length;
    }

    window.MKA_HANGMAN_WORDS = {
        WORD_BANK: WORD_BANK,
        pickNextWord: pickNextWord,
        getCategories: getCategories,
        getTotalCount: getTotalCount,
        resetHistory: function () {
            localStorage.removeItem(STORAGE_KEY);
        }
    };
})();
