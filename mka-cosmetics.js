(function () {
    "use strict";

    const DB_URL = "https://ataturk-okey-default-rtdb.firebaseio.com";
    const CACHE_TTL_MS = 120000; // 2 dakika önbellek
    const FETCH_TIMEOUT_MS = 2500; // 2.5 sn zaman aşımı
    const ROLE_STYLE_ID = "mka-role-cosmetics-style";

    const TONE_CLASSES = ["tag-vip", "tag-special", "tag-admin", "tag-founder"];
    const GLOW_CLASSES = ["mka-name-glow-ruby", "mka-name-glow-gold", "mka-name-glow-neon"];
    const PLATE_CLASSES = ["plate-ruby-mist", "plate-velvet-crest", "plate-obsidian-rose"];

    let isSyncing = false;

    function ensureRoleStyles() {
        if (document.getElementById(ROLE_STYLE_ID)) return;
        const style = document.createElement("style");
        style.id = ROLE_STYLE_ID;
        style.textContent = `
            @keyframes mkaPureGoldWave {
                0% {
                    background-position: 0% 50%;
                }
                100% {
                    background-position: 200% 50%;
                }
            }

            @keyframes mkaVampireRedWave {
                0% {
                    background-position: 0% 50%;
                }
                100% {
                    background-position: 200% 50%;
                }
            }

            .mka-kurucu-inner-box {
                position: relative !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                min-width: 124px !important;
                padding: 4px 16px !important;
                margin: 0 10px !important;
                border-radius: 5px !important;
                border: 1.5px solid #fff2a6 !important;
                background: linear-gradient(
                    90deg,
                    #c78500 0%,
                    #f7be00 20%,
                    #ffe047 38%,
                    #fff5b8 50%,
                    #ffc800 66%,
                    #e09a00 84%,
                    #c78500 100%
                ) !important;
                background-size: 200% 100% !important;
                box-shadow:
                    0 0 0 1.5px rgba(255, 244, 172, 0.9),
                    0 0 16px rgba(255, 198, 20, 0.55) !important;
                overflow: hidden !important;
                vertical-align: middle !important;
                animation: mkaPureGoldWave 2.8s linear infinite !important;
            }

            .mka-kurucu-inner-box::before,
            .mka-kurucu-inner-box::after {
                content: none !important;
                display: none !important;
            }

            .mka-kurucu-inner-txt {
                position: relative !important;
                z-index: 1 !important;
                color: #1c0e00 !important;
                font-size: 11.5px !important;
                font-weight: 950 !important;
                letter-spacing: 0.19em !important;
                text-transform: uppercase !important;
                text-shadow: 0 1px 0 rgba(255, 252, 220, 0.8) !important;
            }

            .mka-admin-inner-box {
                position: relative !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                min-width: 118px !important;
                padding: 4px 16px !important;
                margin: 0 10px !important;
                border-radius: 5px !important;
                border: 1.5px solid #ff7a8a !important;
                background: linear-gradient(
                    90deg,
                    #2b0208 0%,
                    #690613 18%,
                    #b81226 36%,
                    #3b040c 52%,
                    #8a0a1a 70%,
                    #2b0208 88%,
                    #690613 100%
                ) !important;
                background-size: 200% 100% !important;
                box-shadow:
                    0 0 0 1.5px rgba(255, 92, 112, 0.55),
                    0 0 16px rgba(185, 16, 36, 0.65),
                    inset 0 0 10px rgba(255, 70, 95, 0.22) !important;
                overflow: hidden !important;
                vertical-align: middle !important;
                animation: mkaVampireRedWave 2.8s linear infinite !important;
            }

            .mka-admin-inner-box::before,
            .mka-admin-inner-box::after {
                content: none !important;
                display: none !important;
            }

            .mka-admin-inner-txt {
                position: relative !important;
                z-index: 1 !important;
                color: #fff2f4 !important;
                font-size: 11.5px !important;
                font-weight: 950 !important;
                letter-spacing: 0.19em !important;
                text-transform: uppercase !important;
                text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85) !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function isKurucuTag(cosmetics) {
        const tagUpper = String(cosmetics && cosmetics.tag ? cosmetics.tag : "").trim().toUpperCase();
        const tone = String(cosmetics && cosmetics.tone ? cosmetics.tone : "").trim();
        return tagUpper === "KURUCU" || tone === "tag-founder";
    }

    function isAdminTag(cosmetics) {
        const tagUpper = String(cosmetics && cosmetics.tag ? cosmetics.tag : "").trim().toUpperCase();
        const tone = String(cosmetics && cosmetics.tone ? cosmetics.tone : "").trim();
        return tagUpper === "ADMİN" || tagUpper === "ADMIN" || tone === "tag-admin";
    }

    function readDiscordId() {
        try {
            const direct = String(
                localStorage.getItem("discordId") || sessionStorage.getItem("discordId") || ""
            ).trim();
            if (direct) return direct;

            const raw =
                localStorage.getItem("mka_discord_user") ||
                sessionStorage.getItem("mka_discord_user");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.id || parsed.discordId)) {
                    return String(parsed.id || parsed.discordId).trim();
                }
            }
        } catch (_) {}
        return "";
    }

    function readLocalCosmetics() {
        return {
            tag: String(localStorage.getItem("mka_active_tag") || "").trim(),
            tone: String(localStorage.getItem("mka_active_tag_tone") || "").trim(),
            glow: String(localStorage.getItem("mka_active_style") || "").trim(),
            plate: String(localStorage.getItem("mka_active_plate") || "").trim(),
            locked: localStorage.getItem("mka_remote_cosmetics_locked") === "1"
        };
    }

    function readCachedRemote(discordId) {
        try {
            const ts = Number(localStorage.getItem(`mka_cos_ts_${discordId}`) || 0);
            if (Date.now() - ts >= CACHE_TTL_MS) return null;
            const raw = localStorage.getItem(`mka_cos_cache_${discordId}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : null;
        } catch (_) {
            return null;
        }
    }

    function writeCachedRemote(discordId, data) {
        try {
            localStorage.setItem(`mka_cos_cache_${discordId}`, JSON.stringify(data));
            localStorage.setItem(`mka_cos_ts_${discordId}`, String(Date.now()));
        } catch (_) {}
    }

    async function fetchRemoteCosmetics(discordId, forceRefresh) {
        if (!discordId) return null;

        if (!forceRefresh) {
            const cached = readCachedRemote(discordId);
            if (cached) return cached;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

        try {
            const res = await fetch(
                `${DB_URL}/cosmetics/${encodeURIComponent(discordId)}.json`,
                { signal: controller.signal }
            );
            if (!res.ok) return null;
            const data = await res.json();
            if (data && typeof data === "object") {
                writeCachedRemote(discordId, data);
                return data;
            }
            return null;
        } catch (_) {
            return readCachedRemote(discordId);
        } finally {
            clearTimeout(timer);
        }
    }

    function applyClasses(el, allClasses, activeClass) {
        if (!el) return;
        allClasses.forEach((cls) => el.classList.remove(cls));
        if (activeClass && allClasses.includes(activeClass)) {
            el.classList.add(activeClass);
        }
    }

    function upsertTag(container, selector, cosmetics, insertBeforeNode) {
        if (!container) return;
        let badgeEl = container.querySelector(selector);

        if (cosmetics.tag) {
            if (!badgeEl) {
                badgeEl = document.createElement("span");
                badgeEl.className = selector.startsWith(".") ? selector.slice(1) : "mka-name-tag";
                if (selector.includes("mka-profile-cosmetic-tag")) {
                    badgeEl.classList.add("mka-name-tag");
                }
                if (insertBeforeNode && insertBeforeNode.parentNode === container) {
                    container.insertBefore(badgeEl, insertBeforeNode);
                } else {
                    container.appendChild(badgeEl);
                }
            }

            if (isKurucuTag(cosmetics)) {
                ensureRoleStyles();
                badgeEl.classList.remove("mka-admin-inner-box");
                badgeEl.classList.add("mka-kurucu-inner-box");
                TONE_CLASSES.forEach((cls) => badgeEl.classList.remove(cls));

                let label = badgeEl.querySelector(".mka-kurucu-inner-txt");
                if (!label) {
                    label = document.createElement("b");
                    label.className = "mka-kurucu-inner-txt";
                    badgeEl.replaceChildren(label);
                }
                label.textContent = cosmetics.tag;
            } else if (isAdminTag(cosmetics)) {
                ensureRoleStyles();
                badgeEl.classList.remove("mka-kurucu-inner-box");
                badgeEl.classList.add("mka-admin-inner-box");
                TONE_CLASSES.forEach((cls) => badgeEl.classList.remove(cls));

                let label = badgeEl.querySelector(".mka-admin-inner-txt");
                if (!label) {
                    label = document.createElement("b");
                    label.className = "mka-admin-inner-txt";
                    badgeEl.replaceChildren(label);
                }
                label.textContent = cosmetics.tag;
            } else {
                badgeEl.classList.remove("mka-kurucu-inner-box", "mka-admin-inner-box");
                badgeEl.textContent = cosmetics.tag;
                applyClasses(badgeEl, TONE_CLASSES, cosmetics.tone);
            }
        } else if (badgeEl) {
            badgeEl.remove();
        }
    }

    function applyToHeaderBox(cosmetics) {
        const box = document.getElementById("discordUserBox");
        if (!box) return;

        const nameEl = document.getElementById("discordUsernameDisplay") || box;
        applyClasses(nameEl, GLOW_CLASSES, cosmetics.glow);
        applyClasses(box, PLATE_CLASSES, cosmetics.plate);
        upsertTag(box, ".mka-name-tag", cosmetics, null);
    }

    function applyToProfilePage(cosmetics) {
        const roleEl = document.getElementById("profileRole");
        const anchor =
            roleEl?.parentElement ||
            document.querySelector(".hero-meta .hero-sub") ||
            document.querySelector(".hero-meta");

        if (anchor) {
            const nextSibling = roleEl ? roleEl.nextSibling : null;
            upsertTag(anchor, ".mka-profile-cosmetic-tag", cosmetics, nextSibling);
        }

        const nameEl = document.getElementById("profileName");
        applyClasses(nameEl, GLOW_CLASSES, cosmetics.glow);

        const heroCard = document.querySelector(".profile-hero");
        applyClasses(heroCard, PLATE_CLASSES, cosmetics.plate);
    }

    function normalizeCosmetics(raw, fallback) {
        if (!raw) return fallback;
        return {
            tag: String(raw.tag || "").trim(),
            tone: String(raw.tone || "").trim(),
            glow: String(raw.glow || "").trim(),
            plate: String(raw.plate || "").trim(),
            locked: Boolean(raw.locked)
        };
    }

    async function refreshAll(options) {
        const forceRefresh = Boolean(options && options.force);
        if (isSyncing) return window.__mkaActiveCosmetics || readLocalCosmetics();
        isSyncing = true;

        try {
            const id = readDiscordId();
            const localCos = readLocalCosmetics();

            // Önce yerel/önbellekteki veriyi anında bas (sayfa açılışını bekletme)
            const initialActive = normalizeCosmetics(id ? readCachedRemote(id) : null, localCos);
            applyToHeaderBox(initialActive);
            applyToProfilePage(initialActive);
            window.__mkaActiveCosmetics = initialActive;

            const remoteCos = await fetchRemoteCosmetics(id, forceRefresh);
            const active = normalizeCosmetics(remoteCos, localCos);

            if (remoteCos) {
                try {
                    localStorage.setItem("mka_remote_cosmetics_locked", active.locked ? "1" : "0");
                    localStorage.setItem("mka_active_tag", active.tag);
                    localStorage.setItem("mka_active_tag_tone", active.tone);
                    localStorage.setItem("mka_active_style", active.glow);
                    localStorage.setItem("mka_active_plate", active.plate);
                } catch (_) {}
            } else {
                try {
                    localStorage.setItem("mka_remote_cosmetics_locked", "0");
                } catch (_) {}
            }

            applyToHeaderBox(active);
            applyToProfilePage(active);
            window.__mkaActiveCosmetics = active;
            return active;
        } finally {
            isSyncing = false;
        }
    }

    window.mkaSyncCosmetics = function (force) {
        return refreshAll({ force: Boolean(force) });
    };

    window.mkaRefreshUserCosmetics = function () {
        const active = window.__mkaActiveCosmetics || readLocalCosmetics();
        applyToHeaderBox(active);
        applyToProfilePage(active);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () {
            refreshAll({ force: false });
        }, { once: true });
    } else {
        refreshAll({ force: false });
    }
})();
