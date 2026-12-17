(function () {
    "use strict";

    var createLobbyBtn = document.getElementById("createLobbyBtn");
    var lobbyNameInput = document.getElementById("lobbyNameInput");
    var lobbySideSelect = document.getElementById("lobbySideSelect");
    var lobbyTimeSelect = document.getElementById("lobbyTimeSelect");
    var lobbyCodeInput = document.getElementById("lobbyCodeInput");
    var joinByCodeBtn = document.getElementById("joinByCodeBtn");
    var refreshLobbiesBtn = document.getElementById("refreshLobbiesBtn");
    var existingLobbiesList = document.getElementById("existingLobbiesList");
    var lobbyOpenCount = document.getElementById("lobbyOpenCount");

    function buildRoomCode() {
        var digits = Math.floor(1000 + Math.random() * 9000);
        return "MKA-" + digits;
    }

    function openChessGamePage(params) {
        var query = new URLSearchParams(params);
        window.location.href = "satranc-oyun.html?" + query.toString();
    }

    function handleCreateLobby() {
        var rawName = lobbyNameInput ? lobbyNameInput.value.trim() : "";
        var roomName = rawName || "MKA Satranç Odası";
        var side = lobbySideSelect ? lobbySideSelect.value : "w";
        var timeControl = lobbyTimeSelect ? lobbyTimeSelect.value : "10+0";
        var code = buildRoomCode();

        try {
            sessionStorage.setItem("mka_active_chess_lobby", JSON.stringify({
                code: code,
                name: roomName,
                side: side,
                time: timeControl
            }));
        } catch (_) {}

        openChessGamePage({
            room: code,
            name: roomName,
            side: side,
            time: timeControl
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
            openChessGamePage({ room: code });
        });
    }

    var sampleLobbies = [
        { code: "MKA-1923", name: "MKA Yıldırım Odası", side: "Beyaz", time: "10 Dakika", seats: "1/2 Oyuncu" },
        { code: "MKA-1881", name: "Atatürk Kupası Masası", side: "Siyah", time: "5+3 Blitz", seats: "1/2 Oyuncu" },
        { code: "MKA-1938", name: "Çankaya Rapid", side: "Rastgele", time: "3 Dakika", seats: "1/2 Oyuncu" },
        { code: "MKA-2026", name: "Serbest Masa", side: "Beyaz", time: "Süresiz", seats: "1/2 Oyuncu" }
    ];

    function renderSampleLobbies() {
        if (!existingLobbiesList) return;
        existingLobbiesList.innerHTML = "";
        if (lobbyOpenCount) {
            lobbyOpenCount.textContent = sampleLobbies.length + " Oda";
        }
        sampleLobbies.forEach(function (room) {
            var card = document.createElement("div");
            card.className = "chess-room-card";
            card.innerHTML =
                "<div>" +
                    '<div class="chess-room-card-top">' +
                        '<span class="chess-room-code-tag">' + room.code + "</span>" +
                        '<span class="chess-room-seat-badge">' + room.seats + "</span>" +
                    "</div>" +
                    '<div class="chess-room-title">' + room.name + "</div>" +
                    '<div class="chess-room-sub">Kurucu: MKA Üyesi</div>' +
                    '<div class="chess-room-tags">' +
                        '<span class="chess-room-pill">' + room.time + "</span>" +
                        '<span class="chess-room-pill">' + room.side + "</span>" +
                    "</div>" +
                "</div>" +
                '<button type="button" class="chess-btn chess-btn-primary chess-btn-sm chess-btn-full">Odaya Gir</button>';

            var joinBtn = card.querySelector("button");
            if (joinBtn) {
                joinBtn.addEventListener("click", function () {
                    openChessGamePage({ room: room.code, name: room.name, time: room.time });
                });
            }
            existingLobbiesList.appendChild(card);
        });
    }

    if (refreshLobbiesBtn) {
        refreshLobbiesBtn.addEventListener("click", renderSampleLobbies);
    }

    renderSampleLobbies();
})();
