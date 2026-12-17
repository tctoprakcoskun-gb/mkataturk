(function () {
    "use strict";

    var STORAGE_KEY = "mka_satranc_lobiler_v1";

    var createLobbyBtn = document.getElementById("createLobbyBtn");
    var lobbyNameInput = document.getElementById("lobbyNameInput");
    var lobbySideSelect = document.getElementById("lobbySideSelect");
    var lobbyTimeSelect = document.getElementById("lobbyTimeSelect");
    var lobbyCodeInput = document.getElementById("lobbyCodeInput");
    var joinByCodeBtn = document.getElementById("joinByCodeBtn");
    var refreshLobbiesBtn = document.getElementById("refreshLobbiesBtn");
    var existingLobbiesList = document.getElementById("existingLobbiesList");
    var lobbyOpenCount = document.getElementById("lobbyOpenCount");

    function getUserName() {
        if (typeof window.getDiscordUsername === "function") {
            var fnUser = window.getDiscordUsername();
            if (fnUser && String(fnUser).trim()) return String(fnUser).trim();
        }
        var direct = localStorage.getItem("discordUsername") || sessionStorage.getItem("discordUsername");
        if (direct && direct.trim()) return direct.trim();
        return "MKA Oyuncu";
    }

    function readLobbies() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return [];
            var parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function saveLobbies(list) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (_) {}
    }

    function buildRoomCode() {
        var digits = Math.floor(1000 + Math.random() * 9000);
        return "MKA-" + digits;
    }

    function formatSideLabel(val) {
        if (val === "b" || val === "Siyah") return "Siyah";
        if (val === "random" || val === "Rastgele") return "Rastgele";
        return "Beyaz";
    }

    function openChessGamePage(params) {
        var query = new URLSearchParams(params);
        window.location.href = "satranc-oyun.html?" + query.toString();
    }

    function renderLobbies() {
        var lobbies = readLobbies();
        if (lobbyOpenCount) {
            lobbyOpenCount.textContent = lobbies.length + " Oda";
        }
        if (!existingLobbiesList) return;

        existingLobbiesList.innerHTML = "";
        if (!lobbies.length) {
            existingLobbiesList.innerHTML = '<div class="chess-empty-moves">Henüz açık oda yok. Sol taraftan oda kurabilirsin.</div>';
            return;
        }

        lobbies.forEach(function (room) {
            var card = document.createElement("div");
            card.className = "chess-room-card";
            card.innerHTML =
                "<div>" +
                    '<div class="chess-room-card-top">' +
                        '<span class="chess-room-code-tag">' + room.code + "</span>" +
                        '<span class="chess-room-seat-badge">' + (room.seats || "1/2 Oyuncu") + "</span>" +
                    "</div>" +
                    '<div class="chess-room-title">' + room.name + "</div>" +
                    '<div class="chess-room-sub">Kurucu: ' + (room.host || "MKA Oyuncu") + "</div>" +
                    '<div class="chess-room-tags">' +
                        '<span class="chess-room-pill">' + (room.time || "10+0") + "</span>" +
                        '<span class="chess-room-pill">' + formatSideLabel(room.side) + "</span>" +
                    "</div>" +
                "</div>" +
                '<button type="button" class="chess-btn chess-btn-primary chess-btn-sm chess-btn-full">Odaya Gir</button>';

            var joinBtn = card.querySelector("button");
            if (joinBtn) {
                joinBtn.addEventListener("click", function () {
                    openChessGamePage({
                        room: room.code,
                        name: room.name,
                        side: room.side || "w",
                        time: room.time || "10+0"
                    });
                });
            }

            existingLobbiesList.appendChild(card);
        });
    }

    function handleCreateLobby() {
        var nameVal = lobbyNameInput ? lobbyNameInput.value.trim() : "";
        if (!nameVal) {
            if (lobbyNameInput) lobbyNameInput.focus();
            return;
        }

        var sideVal = lobbySideSelect ? lobbySideSelect.value : "w";
        var timeVal = lobbyTimeSelect ? lobbyTimeSelect.value : "10+0";
        var code = buildRoomCode();
        var host = getUserName();

        var newRoom = {
            code: code,
            name: nameVal,
            side: sideVal,
            time: timeVal,
            host: host,
            seats: "1/2 Oyuncu"
        };

        var current = readLobbies();
        current.unshift(newRoom);
        saveLobbies(current);

        try {
            sessionStorage.setItem("mka_active_chess_lobby", JSON.stringify(newRoom));
        } catch (_) {}

        openChessGamePage({
            room: code,
            name: nameVal,
            side: sideVal,
            time: timeVal
        });
    }

    if (createLobbyBtn) {
        createLobbyBtn.addEventListener("click", handleCreateLobby);
    }

    if (lobbyNameInput) {
        lobbyNameInput.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                handleCreateLobby();
            }
        });
    }

    if (joinByCodeBtn && lobbyCodeInput) {
        joinByCodeBtn.addEventListener("click", function () {
            var code = lobbyCodeInput.value.trim().toUpperCase();
            if (!code) return;
            var found = readLobbies().find(function (r) {
                return String(r.code || "").toUpperCase() === code;
            });
            if (found) {
                openChessGamePage({
                    room: found.code,
                    name: found.name,
                    side: found.side || "w",
                    time: found.time || "10+0"
                });
            } else {
                openChessGamePage({ room: code });
            }
        });
    }

    if (refreshLobbiesBtn) {
        refreshLobbiesBtn.addEventListener("click", renderLobbies);
    }

    renderLobbies();
})();
