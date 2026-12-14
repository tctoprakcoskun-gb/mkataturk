document.addEventListener("DOMContentLoaded", function () {
    const CLIENT_ID = "1581301184604405842";
    const GAMES_REDIRECT = ["https://", "tctoprakcoskun-gb.github.io", "/mkataturk/oyunlar.html"].join("");

    // Eğer sayfa içinde eski ortadaki profil çubuğu kaldıysa otomatik gizle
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
        .btn-games-nav,
        .nav-user-box {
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
        .nav-user-box {
            display: inline-flex;
            align-items: center;
            gap: 9px;
            background: linear-gradient(135deg, rgba(227, 10, 23, 0.25), rgba(20, 8, 11, 0.95));
            border: 1px solid #E30A17;
            padding: 5px 10px 5px 6px;
            border-radius: 50px;
            box-shadow: 0 0 16px rgba(227, 10, 23, 0.35);
        }
        .nav-user-box img {
            width: 30px;
            height: 30px;
            border-radius: 50%;
            border: 1px solid #ff2a38;
            object-fit: cover;
        }
        .nav-user-name {
            color: #fff;
            font-size: 0.84rem;
            font-weight: 700;
            text-decoration: none;
        }
        .btn-nav-logout {
            background: #E30A17;
            color: #fff;
            border: none;
            padding: 5px 11px;
            border-radius: 50px;
            font-size: 0.76rem;
            font-weight: 700;
            cursor: pointer;
            transition: 0.2s;
        }
        .btn-nav-logout:hover {
            background: #ff2a38;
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

    function renderNavbarAuth() {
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

        if (savedUser) {
            outerRight.innerHTML =
                '<div class="nav-user-box">' +
                    '<img src="' + savedUser.avatar + '" alt="Avatar">' +
                    '<a href="oyunlar.html" class="nav-user-name">' + savedUser.name + '</a>' +
                    '<button type="button" class="btn-nav-logout" id="globalNavLogoutBtn">Çıkış Yap</button>' +
                '</div>';

            const logoutBtn = document.getElementById("globalNavLogoutBtn");
            if (logoutBtn) {
                logoutBtn.onclick = function () {
                    localStorage.removeItem("mka_discord_user");
                    window.location.href = "index.html";
                };
            }
        } else {
            outerRight.innerHTML =
                '<a href="' + authUrl + '" class="btn-games-nav">' +
                    '<i class="fa-solid fa-gamepad"></i> Oyunlar ve Eğlence' +
                '</a>';
        }
    }

    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");

    if (accessToken) {
        const apiMe = ["https://", "discord.com", "/api/users/@me"].join("");
        fetch(apiMe, {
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
                renderNavbarAuth();
            })
            .catch(function () { renderNavbarAuth(); });
    } else {
        renderNavbarAuth();
    }
});
