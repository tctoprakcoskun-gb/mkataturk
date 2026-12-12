document.addEventListener("DOMContentLoaded", function () {
    const CLIENT_ID = "1581301184604405842";
    const REDIRECT_URI = "https://" + "tctoprakcoskun-gb.github.io/mkataturk/";

    // Giriş-Çıkış Butonları İçin Tema Uyumlu Stil
    const authStyle = document.createElement("style");
    authStyle.innerHTML = `
        .nav-right-group {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .btn-discord-login {
            background: rgba(227, 10, 23, 0.16);
            color: #fff;
            border: 1px solid #E30A17;
            padding: 9px 15px;
            border-radius: 6px;
            font-weight: 600;
            font-size: 0.88rem;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .btn-discord-login:hover {
            background: #E30A17;
            box-shadow: 0 0 15px rgba(227, 10, 23, 0.5);
        }
        .user-profile-pill {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            background: linear-gradient(135deg, rgba(227, 10, 23, 0.25), rgba(20, 8, 11, 0.95));
            border: 1px solid #E30A17;
            padding: 5px 10px 5px 6px;
            border-radius: 50px;
            box-shadow: 0 0 14px rgba(227, 10, 23, 0.3);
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
            background: rgba(255, 255, 255, 0.12);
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
        @media (max-width: 768px) {
            .btn-discord-nav {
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
        fetch("https://discord.com", {
            headers: { Authorization: "Bearer " + accessToken }
        })
            .then((res) => res.json())
            .then((user) => {
                if (user && user.id) {
                    const avatarUrl = user.avatar
                        ? `https://discordapp.com{user.id}/${user.avatar}.png`
                        : `https://discordapp.com`;
                    const userData = {
                        id: user.id,
                        name: user.global_name || user.username,
                        avatar: avatarUrl
                    };
                    localStorage.setItem("mka_discord_user", JSON.stringify(userData));
                    // Adres çubuğundaki uzun token'ı temizle
                    history.replaceState(null, null, window.location.pathname);
                    renderAuthUI();
                }
            })
            .catch(() => renderAuthUI());
    } else {
        renderAuthUI();
    }

    function renderAuthUI() {
        const joinBtn = document.querySelector(".btn-discord-nav");
        if (!joinBtn) return;

        let rightGroup = document.querySelector(".nav-right-group");
        if (!rightGroup) {
            rightGroup = document.createElement("div");
            rightGroup.className = "nav-right-group";
            joinBtn.parentNode.insertBefore(rightGroup, joinBtn);
            rightGroup.appendChild(joinBtn);
        }

        const existingAuth = rightGroup.querySelector(".mka-auth-slot");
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
            rightGroup.insertBefore(authSlot, joinBtn);
            document.getElementById("mkaLogoutBtn").onclick = function () {
                localStorage.removeItem("mka_discord_user");
                renderAuthUI();
            };
        } else {
            const authUrl = `https://discord.com{CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=token&scope=identify`;
            authSlot.innerHTML = `
                <a href="${authUrl}" class="btn-discord-login">
                    <i class="fa-solid fa-right-to-bracket"></i> Giriş Yap
                </a>
            `;
            rightGroup.insertBefore(authSlot, joinBtn);
        }
    }
});
