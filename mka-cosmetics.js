(function () {
    "use strict";

    const DB_URL = "https://ataturk-okey-default-rtdb.firebaseio.com";
    const CACHE_TTL_MS = 120000; // 2 dakika önbellek
    const FETCH_TIMEOUT_MS = 2500; // 2.5 sn zaman aşımı

    const TONE_CLASSES = ["tag-vip", "tag-special", "tag-admin", "tag-founder"];
    const GLOW_CLASSES = ["mka-name-glow-ruby", "mka-name-glow-gold", "mka-name-glow-neon"];
    const PLATE_CLASSES = ["plate-ruby-mist", "plate-velvet-crest", "plate-obsidian-rose"];

    let isSyncing = false;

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
            badgeEl.textContent = cosmetics.tag;
            applyClasses(badgeEl, TONE_CLASSES, cosmetics.tone);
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
