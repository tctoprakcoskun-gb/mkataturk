document.addEventListener("DOMContentLoaded", function () {
    const CLIENT_ID = "1581301184604405842";
    const REDIRECT_URI = "https://" + "tctoprakcoskun-gb.github.io/mkataturk/";

    const authStyle = document.createElement("style");
    authStyle.innerHTML = `
        .nav-container {
            position: relative !important;
        }
        /* Sunucuya Katıl butonunun hemen 16px sağına yerleşir, orta menüyü bozmaz */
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
        .nav-ataturk-bar-img,
        .atam {
            position: static !important;
            transform: none !important;
            left: auto !important;
            right: auto !important;
            top: auto !important;
            width: 72px !important;
            height: 46px !important;
            flex-shrink: 0;
        }
        .nav-links a,
        .btn-discord-nav,
        .btn-discord-login {
            white-space: nowrap !important;
        }
        .btn-discord-login {
            background: rgba(227, 10, 23, 0.18);
            color: #fff;
            border: 1px solid #E30A17;
            padding: 10px 16px;
            border-radius: 6px;
            font-weight: 700;
            font-size: 0.9rem;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .btn-discord-login:hover {
            background: #E30A17;
            box-shadow: 0 0 16px rgba(227, 10, 23, 0.55);
        }
        .user-profile-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: linear-gradient(135deg, rgba(227, 10, 23, 0.28), rgba(20, 8, 11, 0.95));
            border: 1px solid #E30A17;
            padding: 5px 10px 5px 6px;
            border-radius: 50px;
            box-shadow: 0 0 14px rgba(227, 10, 23, 0.35);
            white-space: nowrap;
        }
        .user-profile-pill img {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            object-fit: cover;
            border: 1px solid #ff6670;
        }
        .user-profile-name {
            color: #fff;
            font-weight: 700;
            font-size: 0.84rem;
            max-width: 110px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .btn-logout {
            background: rgba(255, 255, 255, 0.14);
            color: #ffadb2;
            border: none;
            padding: 4px 8px;
            border-radius: 50px;
            font-size: 0.74rem;
            font-weight: 700;
            cursor: pointer;
            transition: 0.2s;
        }
        .btn-logout:hover {
            background: #E30A17;
            color: #fff;
        }
        @media (max-width: 1620px) {
            .nav-outer-right {
                display: none;
            }
        }
    `;
    document.head.appendChild(authStyle);

    // Discord OAuth2 Dönüş Token'ını Yakala
    const hash = window.location.hash.substring(1);
    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");

    if (accessToken) {
        const apiUrl = "https://" + "https://discord.com";
        fetch(apiUrl, {
            headers: { Authorization: "Bearer " + accessToken }
        })
            .then((res) => res.json())
            .then((user) => {
                if (user && user.id) {
                    const cdnBase = "https://" + "https://discordapp.com";
                    const avatarUrl = user.avatar
                        ? `${cdnBase}/avatars/${user.id}/${user.avatar}.png`
                        : `${cdnBase}/embed/avatars/0.png`;
                    const userData = {
                        id: user.id,
                        name: user.global_name || user.username,
                        avatar: avatarUrl
                    };
                    localStorage.setItem("mka_discord_user", JSON.stringify(userData));
                    history.replaceState(null, null, window.location.pathname);
                    renderAuthUI();
                }
            })
            .catch(() => renderAuthUI());
    } else {
        renderAuthUI();
    }

    function renderAuthUI() {
        const navContainer = document.querySelector(".nav-container");
        if (!navContainer) return;

        let outerRight = navContainer.querySelector(".nav-outer-right");
        if (!outerRight) {
            outerRight = document.createElement("div");
            outerRight.className = "nav-outer-right";
            navContainer.appendChild(outerRight);
        }

        const ataturkPhoto = document.querySelector(".nav-ataturk-bar-img, .atam");
        if (ataturkPhoto && ataturkPhoto.parentElement !== outerRight) {
            outerRight.appendChild(ataturkPhoto);
        }

        const existingAuth = outerRight.querySelector(".mka-auth-slot");
        if (existingAuth) existingAuth.remove();

        const authSlot = document.createElement("div");
        authSlot.className = "mka-auth-slot";

        const savedUser = JSON.parse(localStorage.getItem("mka_discord_user") || "null");

        if (savedUser) {
            authSlot.innerHTML = `
                <div class="user-profile-pill">
                    <img src="${savedUser.avatar}" alt="${savedUser.name}">
                    <span class="user-profile-name">${savedUser.name}</span>
                    <button class="btn-logout" id="mkaLogoutBtn" title="Çıkış Yap"><i class="fa-solid fa-right-from-bracket"></i> Çıkış</button>
                </div>
            `;
            outerRight.insertBefore(authSlot, ataturkPhoto || null);
            document.getElementById("mkaLogoutBtn").onclick = function () {
                localStorage.removeItem("mka_discord_user");
                renderAuthUI();
            };
        } else {
            const oauthUrl = "https://" + "https://discord.com";
            const authUrl = `${oauthUrl}?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=token&scope=identify`;
            authSlot.innerHTML = `
                <a href="${authUrl}" class="btn-discord-login">
                    <i class="fa-solid fa-right-to-bracket"></i> Giriş Yap
                </a>
            `;
            outerRight.insertBefore(authSlot, ataturkPhoto || null);
        }
    }
});
