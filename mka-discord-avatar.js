(function () {
    "use strict";

    function resolveDiscordAvatarUrl(user) {
        var u = user || {};
        var direct = u.avatarUrl || u.avatar_url ||
            localStorage.getItem("discordAvatarUrl") ||
            sessionStorage.getItem("discordAvatarUrl") || "";
        if (direct) return String(direct).trim();

        var id = String(
            u.id || u.discordId ||
            localStorage.getItem("discordId") ||
            sessionStorage.getItem("discordId") || ""
        ).trim();

        var hash = String(
            u.avatar || u.discordAvatar ||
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

    function applyDiscordAvatarToBadge(badgeEl, username) {
        if (!badgeEl) return;
        var ident = (window.MKA_XP && typeof window.MKA_XP.getCurrentUserIdentity === "function")
            ? window.MKA_XP.getCurrentUserIdentity()
            : null;

        var url = resolveDiscordAvatarUrl(ident);
        var label = username || (ident && ident.username) || badgeEl.textContent || "Oyuncu";

        var img = badgeEl.querySelector("img.mka-discord-avatar");
        if (!url) {
            if (img) img.remove();
            return;
        }

        if (!img) {
            img = document.createElement("img");
            img.className = "mka-discord-avatar";
            img.alt = label;
            img.style.cssText = "width:20px;height:20px;border-radius:999px;object-fit:cover;margin-right:6px;vertical-align:middle;border:1px solid rgba(255,255,255,0.22);";
            img.onerror = function () { img.remove(); };
            badgeEl.prepend(img);
        } else {
            img.src = url;
            img.alt = label;
        }
        img.src = url;
    }

    window.MKA_DISCORD_AVATAR = {
        resolveUrl: resolveDiscordAvatarUrl,
        applyToBadge: applyDiscordAvatarToBadge
    };
})();
