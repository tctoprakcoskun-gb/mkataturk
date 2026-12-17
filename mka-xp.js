/* =========================================================
   MKA ORTAK XP VE SEVIYE SISTEMI — mka-xp.js
   - Okey: +10 XP
   - Amiral Battı: +5 XP
   - Satranç: +15 XP
   - Adam Asmaca: +5 XP
   Her 100 XP = +1 Seviye (Sv. 1 başlangıç)
   ========================================================= */

(function () {
    "use strict";

    var XP_PER_LEVEL = 100;
    var matchAwardedLock = false;

    var GAME_XP_REWARDS = {
        okey: 10,
        amiralBatti: 5,
        satranc: 15,
        adamAsmaca: 5
    };

    var GAME_LABELS = {
        okey: "Okey",
        amiralBatti: "Amiral Battı",
        satranc: "Satranç",
        adamAsmaca: "Adam Asmaca"
    };

    function getLevelFromXp(xp) {
        var safeXp = Math.max(0, Number(xp) || 0);
        return Math.floor(safeXp / XP_PER_LEVEL) + 1;
    }

    function getLevelProgress(xp) {
        var safeXp = Math.max(0, Number(xp) || 0);
        var level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
        var inLevelXp = safeXp % XP_PER_LEVEL;
        return {
            level: level,
            xp: safeXp,
            inLevelXp: inLevelXp,
            neededForNext: XP_PER_LEVEL - inLevelXp,
            percent: Math.min(100, Math.round((inLevelXp / XP_PER_LEVEL) * 100))
        };
    }

    function buildUserKey(username, discordId) {
        var idStr = String(discordId || "").trim();
        var nameStr = String(username || "").trim();
        if (idStr) {
            return "id_" + idStr.replace(/[^a-zA-Z0-9_-]/g, "_");
        }
        if (nameStr) {
            return "user_" + encodeURIComponent(nameStr.toLocaleLowerCase("tr-TR")).replace(/%/g, "_");
        }
        return "";
    }

    function getCurrentUserIdentity() {
        var username = "";
        var discordId = "";

        try {
            if (typeof window.getDiscordUsername === "function") {
                var u = window.getDiscordUsername();
                if (u && String(u).trim()) username = String(u).trim();
            }
        } catch (_) {}

        try {
            if (!username) {
                username =
                    localStorage.getItem("discordUsername") ||
                    sessionStorage.getItem("discordUsername") ||
                    localStorage.getItem("mka_username") ||
                    "";
            }
            discordId =
                localStorage.getItem("discordId") ||
                sessionStorage.getItem("discordId") ||
                "";

            if (!username) {
                var rawKeys = ["mka_discord_user", "discordUser", "user"];
                for (var i = 0; i < rawKeys.length; i++) {
                    var raw = localStorage.getItem(rawKeys[i]) || sessionStorage.getItem(rawKeys[i]);
                    if (!raw) continue;
                    var parsed = JSON.parse(raw);
                    if (parsed && (parsed.username || parsed.name)) {
                        username = String(parsed.username || parsed.name).trim();
                        if (!discordId && parsed.id) discordId = String(parsed.id).trim();
                        break;
                    }
                }
            }
        } catch (_) {}

        username = String(username || "").trim();
        discordId = String(discordId || "").trim();

        return {
            id: discordId,
            username: username,
            key: buildUserKey(username, discordId)
        };
    }

    function waitForDb(maxWaitMs) {
        var limit = typeof maxWaitMs === "number" ? maxWaitMs : 5000;
        return new Promise(function (resolve) {
            if (window.db && typeof window.db.ref === "function") {
                resolve(window.db);
                return;
            }
            var start = Date.now();
            var timer = setInterval(function () {
                if (window.db && typeof window.db.ref === "function") {
                    clearInterval(timer);
                    resolve(window.db);
                } else if (Date.now() - start >= limit) {
                    clearInterval(timer);
                    resolve(null);
                }
            }, 120);
        });
    }

    function ensureUserProfileInFirebase(userObj) {
        var ident = getCurrentUserIdentity();
        var username = (userObj && userObj.username) ? String(userObj.username).trim() : ident.username;
        var discordId = (userObj && userObj.id) ? String(userObj.id).trim() : ident.id;
        if (!username) return Promise.resolve(false);

        var key = buildUserKey(username, discordId);
        if (!key) return Promise.resolve(false);

        return waitForDb(4500).then(function (db) {
            if (!db) return false;
            return db.ref("leaderboard/" + key).transaction(function (curr) {
                var now = Date.now();
                if (!curr || typeof curr !== "object") {
                    return {
                        username: username,
                        discordId: discordId || "",
                        xp: 0,
                        level: 1,
                        wins: 0,
                        joinedAt: now,
                        lastSeen: now
                    };
                }
                curr.username = username;
                if (discordId) curr.discordId = discordId;
                curr.xp = Math.max(0, Number(curr.xp) || 0);
                curr.level = getLevelFromXp(curr.xp);
                curr.wins = Math.max(0, Number(curr.wins) || 0);
                if (!curr.joinedAt) curr.joinedAt = now;
                curr.lastSeen = now;
                return curr;
            }).then(function () {
                return true;
            }).catch(function () {
                return false;
            });
        });
    }

    function showToastNotification(text, isSuccess) {
        try {
            var existing = document.getElementById("mkaXpToast");
            if (existing) existing.remove();

            var toast = document.createElement("div");
            toast.id = "mkaXpToast";
            toast.textContent = text;
            toast.style.cssText = [
                "position:fixed",
                "right:20px",
                "bottom:20px",
                "z-index:99999",
                "background:" + (isSuccess !== false ? "#240808" : "#3a1010"),
                "color:#fff",
                "border:1px solid " + (isSuccess !== false ? "#e02424" : "#b87a7a"),
                "padding:12px 16px",
                "border-radius:10px",
                "font-size:13px",
                "font-weight:700",
                "box-shadow:0 10px 26px rgba(0,0,0,0.5)",
                "transition:opacity 0.25s ease"
            ].join(";");

            document.body.appendChild(toast);
            setTimeout(function () {
                toast.style.opacity = "0";
                setTimeout(function () {
                    if (toast.parentNode) toast.parentNode.removeChild(toast);
                }, 260);
            }, 3400);
        } catch (_) {}
    }

    function resetMatchAwardLock() {
        matchAwardedLock = false;
    }

    function awardGameXp(gameKey, customAmount, targetUserObj) {
        if (matchAwardedLock && !targetUserObj) {
            return Promise.resolve({ ok: false, addedXp: 0, reason: "already_awarded" });
        }

        var ident = getCurrentUserIdentity();
        var targetName = (targetUserObj && targetUserObj.username)
            ? String(targetUserObj.username).trim()
            : ident.username;
        var targetId = (targetUserObj && targetUserObj.id)
            ? String(targetUserObj.id).trim()
            : ident.id;
        var key = buildUserKey(targetName, targetId);

        var amount = typeof customAmount === "number"
            ? customAmount
            : (GAME_XP_REWARDS[gameKey] || 0);

        if (!amount || amount <= 0) {
            return Promise.resolve({ ok: false, addedXp: 0 });
        }

        if (!targetName || !key) {
            return Promise.resolve({ ok: false, addedXp: amount, reason: "no_user" });
        }

        if (!targetUserObj) {
            matchAwardedLock = true;
        }

        return waitForDb(5000).then(function (db) {
            if (!db) {
                return { ok: false, addedXp: amount, reason: "no_db" };
            }

            var ref = db.ref("leaderboard/" + key);
            return ref.transaction(function (curr) {
                var now = Date.now();
                if (!curr || typeof curr !== "object") {
                    curr = {
                        username: targetName,
                        discordId: targetId || "",
                        xp: 0,
                        level: 1,
                        wins: 0,
                        joinedAt: now,
                        lastSeen: now
                    };
                }
                curr.username = targetName;
                if (targetId) curr.discordId = targetId;
                curr.xp = Math.max(0, Number(curr.xp) || 0) + amount;
                curr.level = getLevelFromXp(curr.xp);
                curr.wins = Math.max(0, Number(curr.wins) || 0) + 1;
                if (!curr.joinedAt) curr.joinedAt = now;
                curr.lastSeen = now;
                return curr;
            }).then(function (res) {
                var val = res && res.snapshot ? res.snapshot.val() : null;
                var totalXp = val ? (Number(val.xp) || 0) : amount;
                var newLevel = val ? (Number(val.level) || getLevelFromXp(totalXp)) : getLevelFromXp(totalXp);
                var gameTitle = GAME_LABELS[gameKey] || "Oyun";

                if (!targetUserObj || targetName.toLocaleLowerCase("tr-TR") === ident.username.toLocaleLowerCase("tr-TR")) {
                    showToastNotification(
                        gameTitle + " galibiyeti: +" + amount + " XP (Toplam: " + totalXp + " XP • Sv. " + newLevel + ")",
                        true
                    );
                }

                return {
                    ok: !!(res && res.committed),
                    addedXp: amount,
                    totalXp: totalXp,
                    level: newLevel
                };
            }).catch(function () {
                return { ok: false, addedXp: amount, reason: "error" };
            });
        });
    }

    function detectCurrentGameKey() {
        var path = (window.location.pathname || "").toLocaleLowerCase("tr-TR");
        if (path.indexOf("okey") !== -1) return "okey";
        if (path.indexOf("amiral") !== -1 || path.indexOf("battleship") !== -1) return "amiralBatti";
        if (path.indexOf("satranc") !== -1 || path.indexOf("santranc") !== -1 || path.indexOf("chess") !== -1) return "satranc";
        if (path.indexOf("adam-asmaca") !== -1 || path.indexOf("hangman") !== -1) return "adamAsmaca";
        return "";
    }

    function watchDomForWinBanner() {
        var gameKey = detectCurrentGameKey();
        if (!gameKey || gameKey === "adamAsmaca") return;

        var winPhrases = [
            "kazandın",
            "kazandi",
            "kazandı",
            "tebrikler",
            "galibiyet",
            "şah mat",
            "sah mat",
            "mat oldu"
        ];

        function checkNodeText(node) {
            if (matchAwardedLock || !node) return;
            var txt = (node.innerText || node.textContent || "").trim().toLocaleLowerCase("tr-TR");
            if (!txt || txt.length > 220) return;
            for (var i = 0; i < winPhrases.length; i++) {
                if (txt.indexOf(winPhrases[i]) !== -1) {
                    awardGameXp(gameKey);
                    break;
                }
            }
        }

        if (typeof MutationObserver === "function") {
            var observer = new MutationObserver(function (mutations) {
                if (matchAwardedLock) return;
                for (var i = 0; i < mutations.length; i++) {
                    var target = mutations[i].target;
                    if (target && target.nodeType === 1) {
                        checkNodeText(target);
                    }
                }
            });
            observer.observe(document.body || document.documentElement, {
                childList: true,
                subtree: true,
                characterData: true
            });
        }
    }

    function watchAllUsersToLeaderboard() {
        waitForDb(4500).then(function (db) {
            if (!db) return;
            db.ref("users").on("value", function (snap) {
                var usersObj = snap.val();
                if (!usersObj || typeof usersObj !== "object") return;
                Object.keys(usersObj).forEach(function (uid) {
                    var u = usersObj[uid];
                    if (u && u.username) {
                        ensureUserProfileInFirebase({
                            id: u.discordId || uid,
                            username: u.username
                        });
                    }
                });
            });
        });
    }

    window.MKA_XP = {
        xpPerLevel: XP_PER_LEVEL,
        rewards: GAME_XP_REWARDS,
        labels: GAME_LABELS,
        getLevelFromXp: getLevelFromXp,
        getLevelProgress: getLevelProgress,
        getCurrentUserIdentity: getCurrentUserIdentity,
        ensureUserProfileInFirebase: ensureUserProfileInFirebase,
        awardGameXp: awardGameXp,
        resetMatchLock: resetMatchAwardLock,
        showToast: showToastNotification
    };

    document.addEventListener("DOMContentLoaded", function () {
        ensureUserProfileInFirebase();
        watchAllUsersToLeaderboard();
        watchDomForWinBanner();
    });
})();
