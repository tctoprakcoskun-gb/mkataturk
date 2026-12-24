(function () {
    "use strict";

    function resolveDiscordAvatarUrl(user, meta) {
        var u = user || {};
        var m = meta || {};

        var direct = m.avatarUrl || u.avatarUrl || u.avatar_url ||
            localStorage.getItem("discordAvatarUrl") ||
            sessionStorage.getItem("discordAvatarUrl") || "";
        if (direct) return String(direct).trim();

        var id = String(
            m.id || u.id || u.discordId ||
            localStorage.getItem("discordId") ||
            sessionStorage.getItem("discordId") || ""
        ).trim();

        var hash = String(
            m.avatar || u.avatar || u.discordAvatar ||
            localStorage.getItem("discordAvatar") ||
            sessionStorage.getItem("discordAvatar") || ""
        ).trim();

        try {
            var raw = localStorage.getItem("mka_discord_user");
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed) {
                    if (parsed.avatarUrl) return String(parsed.avatarUrl).trim();
                    if (!id && parsed.id) id = String(parsed.id).trim();
                    if (!hash && parsed.avatar) hash = String(parsed.avatar).trim();
                }
            }
        } catch (_) {}

        if (id && hash) {
            var ext = hash.indexOf("a_") === 0 ? "gif" : "png";
            return "https://cdn.discordapp.com/avatars/" + encodeURIComponent(id) + "/" + encodeURIComponent(hash) + "." + ext + "?size=64";
        }

        if (id) {
            var idx = 0;
            try {
                idx = Number((BigInt(id) >> 22n) % 6n);
            } catch (_) {
                idx = Number(id.slice(-1)) % 5;
            }
            return "https://cdn.discordapp.com/embed/avatars/" + idx + ".png";
        }

        return "";
    }

    function applyToBadge(targetEl, username, meta) {
        if (!targetEl) return;

        var ident = (window.MKA_XP && typeof window.MKA_XP.getCurrentUserIdentity === "function")
            ? window.MKA_XP.getCurrentUserIdentity()
            : null;

        var label = String(username || (ident && ident.username) || targetEl.textContent || "Oyuncu").trim();
        var url = resolveDiscordAvatarUrl(ident, meta);

        var img = targetEl.querySelector("img.mka-discord-avatar");
        if (!img) {
            img = document.createElement("img");
            img.className = "mka-discord-avatar";
            img.style.cssText =
                "width:22px;height:22px;border-radius:999px;object-fit:cover;margin-right:7px;" +
                "vertical-align:middle;border:1px solid rgba(255,255,255,0.25);flex-shrink:0;";
            targetEl.prepend(img);
        }

        img.alt = label;

        img.onerror = function () {
            // Kaybolmasın: varsayılan Discord avatarına düş, o da olmazsa gizlemeden baş harf rozeti göster
            if (!img.dataset.fallbackTried) {
                img.dataset.fallbackTried = "1";
                img.src = "https://cdn.discordapp.com/embed/avatars/0.png";
            } else {
                img.style.display = "none";
            }
        };

        img.onload = function () {
            img.style.display = "inline-block";
        };

        if (url) {
            delete img.dataset.fallbackTried;
            img.src = url;
        } else {
            img.dataset.fallbackTried = "1";
            img.src = "https://cdn.discordapp.com/embed/avatars/0.png";
        }
    }

    window.MKA_DISCORD_AVATAR = {
        resolveUrl: resolveDiscordAvatarUrl,
        applyToBadge: applyToBadge
    };
})();
