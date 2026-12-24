(function () {
    "use strict";

    const DB_URL = "https://ataturk-okey-default-rtdb.firebaseio.com";
    const TONE_CLASSES = ["tag-vip", "tag-special", "tag-admin", "tag-founder"];
    const GLOW_CLASSES = ["mka-name-glow-ruby", "mka-name-glow-gold", "mka-name-glow-neon"];
    const PLATE_CLASSES = ["plate-ruby-mist", "plate-velvet-crest", "plate-obsidian-rose"];

    function readDiscordId() {
        try {
            const direct = String(localStorage.getItem("discordId") || sessionStorage.getItem("discordId") || "").trim();
            if (direct) return direct;
            const raw = localStorage.getItem("mka_discord_user") || sessionStorage.getItem("mka_discord_user");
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
            locked: false
        };
    }

    async function fetchRemoteCosmetics(discordId) {
        if (!discordId) return null;
        try {
            const res = await fetch(`${DB_URL}/cosmetics/${encodeURIComponent(discordId)}.json`, {
                cache: "no-store"
            });
            if (!res.ok) return null;
            const data = await res.json();
            return data && typeof data === "object" ? data : null;
        } catch (_) {
            return null;
        }
    }

    function applyToHeaderBox(cosmetics) {
        const box = document.getElementById("discordUserBox");
        if (!box) return;

        const nameEl = document.getElementById("discordUsernameDisplay") || box;
        GLOW_CLASSES.forEach((c) => nameEl.classList.remove(c));
        if (GLOW_CLASSES.includes(cosmetics.glow)) nameEl.classList.add(cosmetics.glow);

        PLATE_CLASSES.forEach((c) => box.classList.remove(c));
        if (PLATE_CLASSES.includes(cosmetics.plate)) box.classList.add(cosmetics.plate);

        let tagEl = box.querySelector(".mka-name-tag");
        if (cosmetics.tag) {
            if (!tagEl) {
                tagEl = document.createElement("span");
                tagEl.className = "mka-name-tag";
                box.appendChild(tagEl);
            }
            tagEl.textContent = cosmetics.tag;
            TONE_CLASSES.forEach((c) => tagEl.classList.remove(c));
            if (TONE_CLASSES.includes(cosmetics.tone)) tagEl.classList.add(cosmetics.tone);
        } else if (tagEl) {
            tagEl.remove();
        }
    }

    function applyToProfilePage(cosmetics) {
        const roleEl = document.getElementById("profileRole");
        const anchor =
            roleEl?.parentElement ||
            document.querySelector(".hero-meta .hero-sub") ||
            document.querySelector(".hero-meta");
        if (!anchor) return;

        let badgeEl = anchor.querySelector(".mka-profile-cosmetic-tag");
        if (cosmetics.tag) {
            if (!badgeEl) {
                badgeEl = document.createElement("span");
                badgeEl.className = "mka-name-tag mka-profile-cosmetic-tag";
                if (roleEl && roleEl.nextSibling) {
                    anchor.insertBefore(badgeEl, roleEl.nextSibling);
                } else {
                    anchor.appendChild(badgeEl);
                }
            }
            badgeEl.textContent = cosmetics.tag;
            TONE_CLASSES.forEach((c) => badgeEl.classList.remove(c));
            if (TONE_CLASSES.includes(cosmetics.tone)) badgeEl.classList.add(cosmetics.tone);
        } else if (badgeEl) {
            badgeEl.remove();
        }

        const nameEl = document.getElementById("profileName");
        if (nameEl) {
            GLOW_CLASSES.forEach((c) => nameEl.classList.remove(c));
            if (GLOW_CLASSES.includes(cosmetics.glow)) nameEl.classList.add(cosmetics.glow);
        }

        const heroCard = document.querySelector(".profile-hero");
        if (heroCard) {
            PLATE_CLASSES.forEach((c) => heroCard.classList.remove(c));
            if (PLATE_CLASSES.includes(cosmetics.plate)) heroCard.classList.add(cosmetics.plate);
        }
    }

    async function refreshAll() {
        const id = readDiscordId();
        const localCos = readLocalCosmetics();
        const remoteCos = await fetchRemoteCosmetics(id);

        const active = remoteCos
            ? {
                tag: String(remoteCos.tag || "").trim(),
                tone: String(remoteCos.tone || "").trim(),
                glow: String(remoteCos.glow || "").trim(),
                plate: String(remoteCos.plate || "").trim(),
                locked: Boolean(remoteCos.locked)
            }
            : localCos;

        if (remoteCos) {
            try {
                localStorage.setItem("mka_remote_cosmetics_locked", active.locked ? "1" : "0");
                localStorage.setItem("mka_active_tag", active.tag);
                localStorage.setItem("mka_active_tag_tone", active.tone);
                localStorage.setItem("mka_active_style", active.glow);
                localStorage.setItem("mka_active_plate", active.plate);
            } catch (_) {}
        } else {
            try { localStorage.setItem("mka_remote_cosmetics_locked", "0"); } catch (_) {}
        }

        applyToHeaderBox(active);
        applyToProfilePage(active);
        window.__mkaActiveCosmetics = active;
    }

    window.mkaSyncCosmetics = refreshAll;
    window.mkaRefreshUserCosmetics = function () {
        applyToHeaderBox(window.__mkaActiveCosmetics || readLocalCosmetics());
        applyToProfilePage(window.__mkaActiveCosmetics || readLocalCosmetics());
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", refreshAll, { once: true });
    } else {
        refreshAll();
    }
})();
