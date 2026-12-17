/* =========================================================
   MKA SATRANÇ LOBİLERİ — santranc-lobiler.js (santranc.html)
   ========================================================= */

(function () {
    "use strict";

    var ROOMS_STORAGE_KEY = "mka_satranc_odalar_v1";
    var GAME_PAGE_URL = "santranc-oyun.html";

    function resolveCurrentUser() {
        try {
            if (typeof window.getDiscordUsername === "function") {
                var u = window.getDiscordUsername();
                if (u && String(u).trim()) return String(u).trim();
            }
        } catch (_) {}

        try {
            var direct =
                localStorage.getItem("discordUsername") ||
                sessionStorage.getItem("discordUsername") ||
                localStorage.getItem("mka_username") ||
                "";
            if (direct && String(direct).trim()) return String(direct).trim();
        } catch (_) {}

        try {
            var keys = ["mka_discord_user", "discordUser", "user"];
            for (var i = 0; i < keys.length; i++) {
                var raw = localStorage.getItem(keys[i]) || sessionStorage.getItem(keys[i]);
                if (!raw) continue;
                var parsed = JSON.parse(raw);
                if (parsed && (parsed.username || parsed.name)) {
                    return String(parsed.username || parsed.name).trim();
                }
            }
        } catch (_) {}

        return "MKA Oyuncu";
    }

    function loadRooms() {
        try {
            var raw = localStorage.getItem(ROOMS_STORAGE_KEY);
            if (!raw) return [];
            var parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function saveRooms(rooms) {
        try {
            localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
        } catch (_) {}
    }

    function buildGameRoomUrl(room) {
        var params = new URLSearchParams();
        if (room.code) params.set("oda", room.code);
        if (room.name) params.set("ad", room.name);
        if (room.side) params.set("renk", room.side);
        if (room.creator) params.set("kurucu", room.creator);
        return GAME_PAGE_URL + "?" + params.toString();
    }

    function injectLobbyStyles() {
        if (document.getElementById("mkaChessLobbyStyles")) return;
        var style = document.createElement("style");
        style.id = "mkaChessLobbyStyles";
        style.textContent = [
            ".mka-lobby-box{margin:18px 0;padding:16px 18px;border-radius:14px;background:rgba(24,6,9,0.88);border:1px solid rgba(255,70,95,0.28)}",
            ".mka-lobby-create{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}",
            ".mka-lobby-inputs{display:flex;flex-wrap:wrap;align-items:center;gap:10px}",
            ".mka-lobby-input{padding:9px 12px;border-radius:9px;border:1px solid rgba(255,255,255,0.16);background:rgba(12,3,5,0.92);color:#fff;font-size:0.9rem;min-width:180px}",
            ".mka-lobby-select{padding:9px 10px;border-radius:9px;border:1px solid rgba(255,255,255,0.16);background:rgba(12,3,5,0.95);color:#fff;font-size:0.9rem}",
            ".mka-lobby-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}",
            ".mka-room-card{display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:14px;border-radius:12px;background:rgba(38,9,14,0.92);border:1px solid rgba(255,75,100,0.28);color:#f8e6ea}",
            ".mka-room-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px}",
            ".mka-room-code{font-weight:700;font-size:0.8rem;padding:4px 8px;border-radius:999px;background:rgba(255,70,95,0.18);color:#ff7b90}",
            ".mka-room-title{margin:6px 0 4px;font-size:1rem;font-weight:700;color:#fff}",
            ".mka-room-meta{font-size:0.82rem;color:#d9b3ba}",
            ".mka-room-actions{display:flex;align-items:center;gap:8px;margin-top:4px}",
            ".mka-btn-enter{flex:1;padding:8px 12px;border-radius:8px;border:none;background:#e11d48;color:#fff;font-weight:600;cursor:pointer}",
            ".mka-btn-enter:hover{background:#be123c}",
            ".mka-btn-del{padding:8px 10px;border-radius:8px;border:1px solid rgba(255,90,115,0.45);background:rgba(190,24,54,0.2);color:#ff94a6;font-weight:600;cursor:pointer}",
            ".mka-btn-del:hover{background:rgba(210,30,62,0.4);color:#fff}"
        ].join("");
        document.head.appendChild(style);
    }

    function findLobbyMountTarget() {
        return (
            document.getElementById("chessRoomsContainer") ||
            document.getElementById("satrancOdalar") ||
            document.querySelector("[data-chess-rooms]") ||
            document.querySelector(".chess-rooms-section .container") ||
            document.querySelector(".chess-rooms-section") ||
            document.querySelector(".chess-lobby .container") ||
            document.querySelector(".chess-lobby") ||
            document.querySelector("main .container") ||
            document.querySelector("main") ||
            document.body
        );
    }

    function initLobby() {
        injectLobbyStyles();
        var mount = findLobbyMountTarget();
        if (!mount) return;

        var currentUser = resolveCurrentUser();
        var rooms = loadRooms();

        var box = document.createElement("div");
        box.className = "mka-lobby-box";
        box.id = "mkaChessLobbyBox";
        box.innerHTML = [
            '<div class="mka-lobby-create">',
            '  <div class="mka-lobby-inputs">',
            '    <input type="text" id="lobbyRoomNameInput" class="mka-lobby-input" placeholder="Oda adı gir..." maxlength="30">',
            '    <select id="lobbyRoomSideSelect" class="mka-lobby-select" aria-label="Taş Rengin">',
            '      <option value="w">Beyaz</option>',
            '      <option value="b">Siyah</option>',
            '      <option value="random">Rastgele</option>',
            "    </select>",
            "  </div>",
            '  <button type="button" id="lobbyCreateRoomBtn" class="mka-btn-enter" style="flex:0 0 auto;padding:10px 16px;">Oda Kur</button>',
            "</div>",
            '<div id="lobbyRoomsGrid" class="mka-lobby-grid"></div>'
        ].join("");

        mount.appendChild(box);

        var nameInput = document.getElementById("lobbyRoomNameInput");
        var sideSelect = document.getElementById("lobbyRoomSideSelect");
        var createBtn = document.getElementById("lobbyCreateRoomBtn");
        var gridEl = document.getElementById("lobbyRoomsGrid");

        function deleteRoom(roomId) {
            var target = rooms.find(function (r) { return r.id === roomId; });
            if (!target || target.creator !== currentUser) return;
            rooms = rooms.filter(function (r) { return r.id !== roomId; });
            saveRooms(rooms);
            renderRooms();
        }

        function createRoomAndGo() {
            var rawName = nameInput ? nameInput.value.trim() : "";
            var roomName = rawName || (currentUser + " Masası");
            var side = sideSelect ? sideSelect.value : "w";
            if (side === "random") {
                side = Math.random() < 0.5 ? "w" : "b";
            }
            var code = "MKA-" + Math.floor(1000 + Math.random() * 9000);
            var newRoom = {
                id: String(Date.now()) + "_" + Math.random().toString(36).slice(2, 7),
                code: code,
                name: roomName,
                creator: currentUser,
                side: side
            };

            rooms.unshift(newRoom);
            saveRooms(rooms);
            window.location.href = buildGameRoomUrl(newRoom);
        }

        function renderRooms() {
            if (!gridEl) return;
            gridEl.innerHTML = "";

            if (!rooms.length) {
                gridEl.innerHTML = '<div class="mka-room-meta">Henüz açık satranç odası yok. Yukarıdan yeni oda kurabilirsin.</div>';
                return;
            }

            rooms.forEach(function (room) {
                var card = document.createElement("div");
                card.className = "mka-room-card";

                var sideLabel = room.side === "b" ? "Siyah" : "Beyaz";

                var topRow = document.createElement("div");
                topRow.className = "mka-room-card-top";
                topRow.innerHTML =
                    '<span class="mka-room-code">' + room.code + "</span>" +
                    '<span class="mka-room-meta">Renk: ' + sideLabel + "</span>";
                card.appendChild(topRow);

                var infoDiv = document.createElement("div");
                infoDiv.innerHTML =
                    '<div class="mka-room-title">' + room.name + "</div>" +
                    '<div class="mka-room-meta">Kurucu: ' + room.creator + "</div>";
                card.appendChild(infoDiv);

                var actions = document.createElement("div");
                actions.className = "mka-room-actions";

                var enterBtn = document.createElement("button");
                enterBtn.type = "button";
                enterBtn.className = "mka-btn-enter";
                enterBtn.textContent = "Odaya Gir";
                enterBtn.addEventListener("click", function () {
                    window.location.href = buildGameRoomUrl(room);
                });
                actions.appendChild(enterBtn);

                if (room.creator === currentUser) {
                    var delBtn = document.createElement("button");
                    delBtn.type = "button";
                    delBtn.className = "mka-btn-del";
                    delBtn.textContent = "Odayı Sil";
                    delBtn.addEventListener("click", function () {
                        deleteRoom(room.id);
                    });
                    actions.appendChild(delBtn);
                }

                card.appendChild(actions);
                gridEl.appendChild(card);
            });
        }

        if (createBtn) {
            createBtn.addEventListener("click", createRoomAndGo);
        }
        if (nameInput) {
            nameInput.addEventListener("keydown", function (e) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    createRoomAndGo();
                }
            });
        }

        renderRooms();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initLobby);
    } else {
        initLobby();
    }
})();
