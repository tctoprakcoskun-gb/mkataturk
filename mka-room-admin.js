/* =========================================================
   MKA EĞLENCE LOBİLERİ - KURUCU / ODA SAHİBİ SİLME YÖNETİCİSİ
   Dosya: mka-room-admin.js
   ========================================================= */
(function () {
    "use strict";

    var SITE_ADMINS = ["huso_0502"];

    function normalizeName(val) {
        return String(val || "").trim().toLowerCase();
    }

    function getCurrentUsername() {
        try {
            if (typeof window.getDiscordUsername === "function") {
                var u = window.getDiscordUsername();
                if (u && String(u).trim()) return normalizeName(u);
            }
        } catch (_) {}

        try {
            var raw =
                localStorage.getItem("discordUsername") ||
                sessionStorage.getItem("discordUsername") ||
                localStorage.getItem("mka_username") ||
                "";
            return normalizeName(raw);
        } catch (_) {
            return "";
        }
    }

    function canDeleteRoom(room) {
        var me = getCurrentUsername();
        if (!me) return false;

        var isAdmin = SITE_ADMINS.some(function (admin) {
            return normalizeName(admin) === me;
        });
        if (isAdmin) return true;

        var host = room && (room.host || room.kurucu || room.owner || room.createdBy);
        return Boolean(host && normalizeName(host) === me);
    }

    function resolveDbPath(gameKey, roomId) {
        var map = {
            okey: "okeyRooms",
            "amiral-batti": "battleshipRooms",
            battleship: "battleshipRooms",
            satranc: "chessRooms",
            chess: "chessRooms"
        };
        var root = map[String(gameKey || "").toLowerCase()] || "okeyRooms";
        return root + "/" + roomId;
    }

    function deleteRoom(opts) {
        var gameKey = opts && opts.gameKey;
        var roomId = opts && opts.roomId;
        var roomName = (opts && opts.roomName) || "Bu oda";
        var dbPath = (opts && opts.dbPath) || resolveDbPath(gameKey, roomId);

        if (!roomId) return Promise.resolve(false);
        if (!confirm('"' + roomName + '" odasını kalıcı olarak silmek istiyor musun?')) {
            return Promise.resolve(false);
        }

        if (typeof opts.onDelete === "function") {
            return Promise.resolve(opts.onDelete(roomId, dbPath));
        }

        if (!window.db || typeof window.db.ref !== "function") {
            console.warn("Firebase db bulunamadı:", dbPath);
            return Promise.resolve(false);
        }

        return window.db
            .ref(dbPath)
            .remove()
            .then(function () {
                return true;
            })
            .catch(function (err) {
                console.error("Oda silinemedi:", err);
                return false;
            });
    }

    function createDeleteButton(opts) {
        var room = opts.room || {};
        if (!canDeleteRoom(room)) return null;

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = opts.className || "mka-delete-room-btn";
        btn.textContent = opts.label || "Sil";
        btn.style.cssText =
            opts.styleText ||
            "margin-left:8px;padding:6px 10px;border-radius:6px;border:1px solid #ff5a5f;background:#4a1114;color:#fff;font-weight:700;cursor:pointer;";

        btn.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            deleteRoom({
                gameKey: opts.gameKey,
                roomId: opts.roomId || room.id,
                roomName: room.name || room.ad || "Bu oda",
                dbPath: opts.dbPath,
                onDelete: opts.onDelete
            });
        });

        return btn;
    }

    window.MKA_ROOM_ADMIN = {
        admins: SITE_ADMINS,
        getCurrentUsername: getCurrentUsername,
        canDeleteRoom: canDeleteRoom,
        resolveDbPath: resolveDbPath,
        deleteRoom: deleteRoom,
        createDeleteButton: createDeleteButton
    };
})();
