(function () {
    "use strict";

    function makeMonogramDataUrl(username) {
        var clean = String(username || "M").trim();
        var letter = (clean.charAt(0) || "M").toLocaleUpperCase("tr-TR");
        var svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
            '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#9f1239"/>' +
            '<stop offset="100%" stop-color="#3b0712"/>' +
            '</linearGradient></defs>' +
            '<circle cx="32" cy="32" r="31" fill="url(#g)" stroke="#fda4af" stroke-opacity="0.45" stroke-width="2"/>' +
            '<text x="32" y="40" text-anchor="middle" fill="#fff1f2" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="700">' +
            letter.replace(/[<>&"]/g, "") +
            "</text></svg>";
        return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
    }

    function readDiscordIdAndHash(user, meta) {
        var u = user || {};
        var m = meta || {};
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

        if (!id || !hash) {
            try {
                var raw = localStorage.getItem("mka_discord_user");
                if (raw) {
                    var parsed = JSON.parse(raw);
                    if (parsed) {
                        if (!id && parsed.id) id = String(parsed.id).trim();
                        if (!hash && parsed.avatar) hash = String(parsed.avatar).trim();
                    }
                }
            } catch (_) {}
        }
        return { id: id, hash: hash };
    }

    function buildCandidateUrls(user, meta) {
        var u = user || {};
        var m = meta || {};
        var list = [];

        var direct = String(
            m.avatarUrl || u.avatarUrl || u.avatar_url ||
            localStorage.getItem("discordAvatarUrl") ||
            sessionStorage.getItem("discordAvatarUrl") || ""
        ).trim();
        if (direct) list.push(direct);

        var info = readDiscordIdAndHash(user, meta);
        if (info.id && info.hash) {
            var ext = info.hash.indexOf("a_") === 0 ? "gif" : "png";
            var cdnUrl = "https://cdn.discordapp.com/avatars/" +
                encodeURIComponent(info.id) + "/" + encodeURIComponent(info.hash) + "." + ext + "?size=64";
            // 1) Proxy üzerinden dene (reklam engelleyici CDN'i keserse)
            list.push("https://images.weserv.nl/?url=" + encodeURIComponent(cdnUrl.replace(/^https?:\/\//, "")) + "&w=64&h=64&fit=cover");
            // 2) Doğrudan CDN dene
            list.push(cdnUrl);
        }
        return list;
    }

    function applyToBadge(targetEl, username, meta) {
        if (!targetEl) return;

        var ident = (window.MKA_XP && typeof window.MKA_XP.getCurrentUserIdentity === "function")
            ? window.MKA_XP.getCurrentUserIdentity()
            : null;

        var label = String(username || (ident && ident.username) || targetEl.textContent || "Oyuncu").trim();
        var fallbackSrc = makeMonogramDataUrl(label);
        var candidates = buildCandidateUrls(ident, meta);

        var img = targetEl.querySelector("img.mka-discord-avatar");
        if (!img) {
            img = document.createElement("img");
            img.className = "mka-discord-avatar";
            img.style.cssText =
                "width:22px;height:22px;border-radius:999px;object-fit:cover;margin-right:7px;" +
                "vertical-align:middle;border:1px solid rgba(253,164,175,0.4);flex-shrink:0;display:inline-block;";
            targetEl.prepend(img);
        }

        var idx = 0;
        img.alt = label;

        function tryNext() {
            clearTimeout(img._mkaAvatarTimer);
            if (idx >= candidates.length) {
                img.src = fallbackSrc;
                return;
            }
            var nextUrl = candidates[idx++];
            img._mkaAvatarTimer = setTimeout(function () {
                if (!img.complete || img.naturalWidth === 0) tryNext();
            }, 1500);
            img.src = nextUrl;
        }

        img.onerror = function () {
            tryNext();
        };
        img.onload = function () {
            clearTimeout(img._mkaAvatarTimer);
            img.style.display = "inline-block";
        };

        tryNext();
    }

    window.MKA_DISCORD_AVATAR = {
        resolveUrl: function (user, meta) { return buildCandidateUrls(user, meta)[0] || ""; },
        applyToBadge: applyToBadge,
        makeMonogramDataUrl: makeMonogramDataUrl
    };
})();
