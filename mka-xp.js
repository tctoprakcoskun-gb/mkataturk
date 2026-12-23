/* =========================================================
   MKA ORTAK XP, OTOMATİK KAZANMA YAKALAYICI VE SEVIYE SISTEMI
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
    var modDbCache = null;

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

    function normalizeKeyPart(val) {
        return String(val || "")
            .trim()
            .toLocaleLowerCase("tr-TR")
            .replace(/[^a-z0-9_-]/g, "_");
    }

    function buildUserKey(username, discordId) {
        var nameNorm = normalizeKeyPart(username);
        if (nameNorm) {
            return nameNorm;
        }
        var idStr = String(discordId || "").trim();
        if (idStr) {
            return "id_" + idStr.replace(/[^a-zA-Z0-9_-]/g, "_");
        }
        return "";
    }

    function resolveLeaderboardKey(adapter, username, discordId) {
        var nameStr = String(username || "").trim();
        var idStr = String(discordId || "").trim();
        var preferredKey = buildUserKey(nameStr, idStr);
        var idKey = idStr ? ("id_" + idStr.replace(/[^a-zA-Z0-9_-]/g, "_")) : "";
        var targetNameNorm = nameStr.toLocaleLowerCase("tr-TR");

        if (!adapter || typeof adapter.read !== "function") {
            return Promise.resolve(preferredKey || idKey);
        }

        return adapter.read("leaderboard").then(function (all) {
            if (!all || typeof all !== "object") {
                return preferredKey || idKey;
            }

            if (preferredKey && Object.prototype.hasOwnProperty.call(all, preferredKey)) {
                return preferredKey;
            }

            var matchedIdKey = "";
            var keys = Object.keys(all);
            for (var i = 0; i < keys.length; i++) {
                var k = keys[i];
                var entry = all[k];
                if (!entry || typeof entry !== "object") continue;

                var entryName = String(entry.username || "").trim().toLocaleLowerCase("tr-TR");
                var entryDiscordId = String(entry.discordId || "").trim();

                if (targetNameNorm && entryName === targetNameNorm) {
                    if (k.indexOf("id_") !== 0) {
                        return k;
                    }
                    if (!matchedIdKey) matchedIdKey = k;
                } else if (idStr && entryDiscordId === idStr && !matchedIdKey) {
                    matchedIdKey = k;
                }
            }

            if (matchedIdKey) return matchedIdKey;
            if (idKey && Object.prototype.hasOwnProperty.call(all, idKey)) return idKey;
            return preferredKey || idKey;
        }).catch(function () {
            return preferredKey || idKey;
        });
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

    function loadModularDb() {
        if (modDbCache) return Promise.resolve(modDbCache);
        return Promise.all([
            import("https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js"),
            import("https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js")
        ]).then(function (mods) {
            var appMod = mods[0];
            var dbMod = mods[1];
            var apps = appMod.getApps ? appMod.getApps() : [];
            if (!apps || !apps.length) return null;
            var dbInstance = dbMod.getDatabase(apps[0]);
            modDbCache = {
                db: dbInstance,
                ref: function (path) { return dbMod.ref(dbInstance, path); },
                get: dbMod.get,
                set: dbMod.set,
                update: dbMod.update,
                onValue: dbMod.onValue
            };
            return modDbCache;
        }).catch(function () {
            return null;
        });
    }

    function getDbAdapter(maxWaitMs) {
        if (window.MKA_DB_BRIDGE && typeof window.MKA_DB_BRIDGE.read === "function") {
            return Promise.resolve({
                mode: "bridge",
                read: window.MKA_DB_BRIDGE.read,
                write: window.MKA_DB_BRIDGE.write,
                watch: window.MKA_DB_BRIDGE.watch
            });
        }

        var limit = typeof maxWaitMs === "number" ? maxWaitMs : 4500;
        var start = Date.now();

        function checkNow() {
            if (window.db && typeof window.db.ref === "function") {
                var testRef = window.db.ref("_probe");
                if (testRef && typeof testRef.transaction === "function") {
                    return {
                        mode: "compat",
                        read: function (path) {
                            return window.db.ref(path).once("value").then(function (s) { return s.val(); });
                        },
                        write: function (path, val) {
                            return window.db.ref(path).set(val);
                        },
                        watch: function (path, cb) {
                            return window.db.ref(path).on("value", function (s) { cb(s.val()); });
                        }
                    };
                }
            }
            return null;
        }

        var immediate = checkNow();
        if (immediate) return Promise.resolve(immediate);

        return loadModularDb().then(function (m) {
            if (m && m.db) {
                return {
                    mode: "modular",
                    read: function (path) {
                        return m.get(m.ref(path)).then(function (snap) {
                            return snap && snap.exists() ? snap.val() : null;
                        });
                    },
                    write: function (path, val) {
                        return m.set(m.ref(path), val);
                    },
                    watch: function (path, cb) {
                        return m.onValue(m.ref(path), function (snap) {
                            cb(snap && snap.exists() ? snap.val() : null);
                        });
                    }
                };
            }

            return new Promise(function (resolve) {
                var timer = setInterval(function () {
                    var found = checkNow();
                    if (found) {
                        clearInterval(timer);
                        resolve(found);
                    } else if (Date.now() - start >= limit) {
                        clearInterval(timer);
                        resolve(null);
                    }
                }, 150);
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

    function ensureUserProfileInFirebase(userObj) {
        var ident = getCurrentUserIdentity();
        var username = (userObj && userObj.username) ? String(userObj.username).trim() : ident.username;
        var discordId = (userObj && userObj.id) ? String(userObj.id).trim() : ident.id;
        if (!username) return Promise.resolve(false);

        return getDbAdapter(4500).then(function (adapter) {
            if (!adapter) return false;
            return resolveLeaderboardKey(adapter, username, discordId).then(function (key) {
                if (!key) return false;
                var path = "leaderboard/" + key;
                return adapter.read(path).then(function (curr) {
                    var now = Date.now();
                    var prevXp = curr && typeof curr === "object" ? Math.max(0, Number(curr.xp) || 0) : 0;
                    var nextVal = (!curr || typeof curr !== "object")
                        ? {
                            username: username,
                            discordId: discordId || "",
                            xp: 0,
                            level: 1,
                            wins: 0,
                            joinedAt: now,
                            lastSeen: now
                        }
                        : {
                            username: curr.username || username,
                            discordId: discordId || curr.discordId || "",
                            xp: prevXp,
                            level: getLevelFromXp(prevXp),
                            wins: Math.max(0, Number(curr.wins) || 0),
                            joinedAt: curr.joinedAt || now,
                            lastSeen: now
                        };
                    return adapter.write(path, nextVal).then(function () { return true; });
                });
            }).catch(function () {
                return false;
            });
        });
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

        var amount = typeof customAmount === "number"
            ? customAmount
            : (GAME_XP_REWARDS[gameKey] || 0);

        if (!amount || amount <= 0) {
            return Promise.resolve({ ok: false, addedXp: 0 });
        }

        if (!targetName && !targetId) {
            return Promise.resolve({ ok: false, addedXp: amount, reason: "no_user" });
        }

        if (!targetUserObj) {
            matchAwardedLock = true;
        }

        return getDbAdapter(5000).then(function (adapter) {
            if (!adapter) {
                return { ok: false, addedXp: amount, reason: "no_db" };
            }

            return resolveLeaderboardKey(adapter, targetName, targetId).then(function (key) {
                if (!key) {
                    return { ok: false, addedXp: amount, reason: "no_user" };
                }

                var path = "leaderboard/" + key;
                return adapter.read(path).then(function (curr) {
                    var now = Date.now();
                    var prevXp = curr && typeof curr === "object" ? Math.max(0, Number(curr.xp) || 0) : 0;
                    var prevWins = curr && typeof curr === "object" ? Math.max(0, Number(curr.wins) || 0) : 0;
                    var totalXp = prevXp + amount;
                    var newLevel = getLevelFromXp(totalXp);

                    var nextVal = {
                        username: (curr && curr.username) || targetName || key,
                        discordId: targetId || (curr && curr.discordId) || "",
                        xp: totalXp,
                        level: newLevel,
                        wins: prevWins + 1,
                        joinedAt: (curr && curr.joinedAt) || now,
                        lastSeen: now
                    };

                    return adapter.write(path, nextVal).then(function () {
                        var gameTitle = GAME_LABELS[gameKey] || "Oyun";
                        if (
                            !targetUserObj ||
                            (targetName &&
                                ident.username &&
                                targetName.toLocaleLowerCase("tr-TR") === ident.username.toLocaleLowerCase("tr-TR"))
                        ) {
                            showToastNotification(
                                gameTitle + " galibiyeti: +" + amount + " XP (Toplam: " + totalXp + " XP • Sv. " + newLevel + ")",
                                true
                            );
                        }
                        return {
                            ok: true,
                            addedXp: amount,
                            totalXp: totalXp,
                            level: newLevel
                        };
                    });
                });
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
        getDbAdapter(4500).then(function (adapter) {
            if (!adapter || typeof adapter.watch !== "function") return;
            var ident = getCurrentUserIdentity();
            var myName = (ident.username || "").toLocaleLowerCase("tr-TR");
            var myId = String(ident.id || "").trim();

            adapter.watch("users", function (usersObj) {
                if (!usersObj || typeof usersObj !== "object") return;
                Object.keys(usersObj).forEach(function (uid) {
                    var u = usersObj[uid];
                    if (!u || !u.username) return;
                    var uName = String(u.username || "").trim().toLocaleLowerCase("tr-TR");
                    var uId = String(u.discordId || uid || "").trim();
                    if ((myName && uName === myName) || (myId && uId === myId)) {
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
