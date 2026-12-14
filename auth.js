document.addEventListener("DOMContentLoaded", function () {
    const CLIENT_ID = "1581301184604405842";
    const GAMES_REDIRECT = ["https://", "tctoprakcoskun-gb.github.io", "/mkataturk/oyunlar.html"].join("");

    const oldCenterBar = document.getElementById("playerProfileBar");
    if (oldCenterBar) oldCenterBar.remove();

    const authStyle = document.createElement("style");
    authStyle.innerHTML = `
        .nav-container {
            position: relative !important;
        }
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
        .nav-outer-right {
            position: absolute;
            left: calc(100% + 16px);
            top: 50%;
            transform: translateY(-50%);
            display: flex;
            align-items: center;
            gap: 10px;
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
            text-decoration: none;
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

    function renderGamesButton() {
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

        const targetLink = (savedUser && savedUser.id) ? "oyunlar.html" : authUrl;

        outerRight.innerHTML =
            '<a href="' + targetLink + '" class="btn-games-nav">' +
                '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
                    '<line x1="6" y1="12" x2="10" y2="12"></line>' +
                    '<line x1="8" y1="10" x2="8" y2="14"></line>' +
                    '<line x1="15" y1="13" x2="15.01" y2="13"></line>' +
                    '<line x1="18" y1="11" x2="18.01" y2="11"></line>' +
                    '<rect x="2" y="6" width="20" height="12" rx="4"></rect>' +
                '</svg>' +
                'Oyunlar ve Eğlence' +
            '</a>';
    }

    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");

    if (accessToken) {
        const apiMeUrl = ["https://", "discord.com", "/api/users/@me"].join("");
        fetch(apiMeUrl, {
            headers: { Authorization: "Bearer " + accessToken }
        })
            .then(function (res) { return res.json(); })
            .then(function (user) {
                if (user && user.id) {
                    const cdnBase = ["https://", "cdn", ".discordapp.com"].join("");
                    const avatarUrl = user.avatar
                        ? cdnBase + "/avatars/" + user.id + "/" + user.avatar + ".png"
                        : cdnBase + "/embed/avatars/0.png";
                    const userData = {
                        id: user.id,
                        name: user.global_name || user.username,
                        avatar: avatarUrl
                    };
                    localStorage.setItem("mka_discord_user", JSON.stringify(userData));
                    history.replaceState(null, null, window.location.pathname);
                    window.dispatchEvent(new Event("mkaUserUpdated"));
                }
                renderGamesButton();
            })
            .catch(function () {
                renderGamesButton();
            });
    } else {
        renderGamesButton();
    }
});
