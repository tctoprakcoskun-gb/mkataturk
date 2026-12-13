document.addEventListener("DOMContentLoaded", function () {
    const CLIENT_ID = "1581301184604405842";
    const GAMES_REDIRECT = ["https://", "tctoprakcoskun-gb.github.io", "/mkataturk/oyunlar.html"].join("");

    const authStyle = document.createElement("style");
    authStyle.innerHTML = `
        .nav-container {
            position: relative !important;
        }
        /* Atatürk fotoğrafını en soldaki MKA logosunun hemen soluna yerleştirir */
        .nav-ataturk-bar-img,
        .atam {
            position: absolute !important;
            right: calc(100% + 16px) !important;
            left: auto !important;
            top: 50% !important;
            transform: translateY(-50%) !important;
            width: 72px !important;
            height: 46px !important;
            border-radius: 8px;
            overflow: hidden;
            border: 1px solid #E30A17;
            box-shadow: 0 0 16px rgba(227, 10, 23, 0.55);
            z-index: 1002;
        }
        /* Oyunlar ve Eğlence butonunu Sunucuya Katıl butonunun hemen sağına koyar */
        .nav-outer-right {
            position: absolute;
            left: calc(100% + 16px);
            top: 50%;
            transform: translateY(-50%);
            display: flex;
            align-items: center;
            gap: 12px;
            z-index: 1002;
        }
        .nav-links a,
        .btn-discord-nav,
        .btn-games-nav {
            white-space: nowrap !important;
        }
        .btn-games-nav {
            background: linear-gradient(135deg, rgba(227, 10, 23, 0.25), rgba(20, 8, 11, 0.95));
            color: #fff;
            border: 1px solid #E30A17;
            padding: 10px 18px;
            border-radius: 6px;
            font-weight: 700;
            font-size: 0.9rem;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
            box-shadow: 0 0 16px rgba(227, 10, 23, 0.35);
            transition: all 0.3s ease;
        }
        .btn-games-nav:hover {
            background: #E30A17;
            box-shadow: 0 0 22px rgba(255, 42, 56, 0.7);
            transform: translateY(-1px);
        }
        @media (max-width: 1640px) {
            .nav-ataturk-bar-img,
            .atam,
            .nav-outer-right {
                display: none !important;
            }
        }
    `;
    document.head.appendChild(authStyle);

    // Discord OAuth2 Dönüş Token'ını Yakala
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");

    if (accessToken) {
        const userMeUrl = ["https://", "discord.com", "/api/users/@me"].join("");
        fetch(userMeUrl, {
            headers: { Authorization: "Bearer " + accessToken }
        })
            .then(function (res) { return res.json(); })
            .then(function (user) {
                if (user && user.id) {
                    const cdnUrl = ["https://", "cdn", ".discordapp.com"].join("");
                    const avatarUrl = user.avatar
                        ? cdnUrl + "/avatars/" + user.id + "/" + user.avatar + ".png"
                        : cdnUrl + "/embed/avatars/0.png";
                    const userData = {
                        id: user.id,
                        name: user.global_name || user.username,
                        avatar: avatarUrl
                    };
                    localStorage.setItem("mka_discord_user", JSON.stringify(userData));
                    history.replaceState(null, null, window.location.pathname);
                    window.dispatchEvent(new Event("mkaUserUpdated"));
                }
            });
    }

    // Üst Menü Yerleşimi
    const navContainer = document.querySelector(".nav-container");
    if (!navContainer) return;

    const ataturkPhoto = document.querySelector(".nav-ataturk-bar-img, .atam");
    if (ataturkPhoto && ataturkPhoto.parentElement !== navContainer) {
        navContainer.appendChild(ataturkPhoto);
    }

    let outerRight = navContainer.querySelector(".nav-outer-right");
    if (!outerRight) {
        outerRight = document.createElement("div");
        outerRight.className = "nav-outer-right";
        navContainer.appendChild(outerRight);
    }

    const savedUser = JSON.parse(localStorage.getItem("mka_discord_user") || "null");
    const oauthBase = ["https://", "discord.com", "/oauth2/authorize"].join("");
    const authUrl = oauthBase + "?client_id=" + CLIENT_ID + "&redirect_uri=" + encodeURIComponent(GAMES_REDIRECT) + "&response_type=token&scope=identify";

    // Giriş yapılmışsa direkt oyunlar.html'e, yapılmamışsa Discord yetkilendirme ekranına gider
    const targetHref = savedUser ? "oyunlar.html" : authUrl;

    outerRight.innerHTML =
        '<a href="' + targetHref + '" class="btn-games-nav">' +
            '<i class="fa-solid fa-gamepad"></i> Oyunlar ve Eğlence' +
        '</a>';
});
