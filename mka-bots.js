/* =========================================================
   MKA ORTAK BOT SİSTEMİ (Okey, Amiral Battı, Satranç)
   - Kullanıcının seviyesine göre zorluk otomatik ayarlanır:
     * Sv. 1 - 74   -> Kolay
     * Sv. 75 - 149 -> Orta
     * Sv. 150+     -> Zor
   ========================================================= */

(function () {
    "use strict";

    function resolveDifficultyByLevel(level) {
        var lv = Math.max(1, Number(level) || 1);
        if (lv >= 150) {
            return { key: "hard", label: "Zor", botCount: 3, smartChance: 0.9, delayMs: 650 };
        }
        if (lv >= 75) {
            return { key: "medium", label: "Orta", botCount: 3, smartChance: 0.55, delayMs: 850 };
        }
        return { key: "easy", label: "Kolay", botCount: 3, smartChance: 0.2, delayMs: 1100 };
    }

    function getPlayerLevelAsync() {
        return new Promise(function (resolve) {
            var fallbackLv = Number(localStorage.getItem("mka_user_level") || 1) || 1;
            var ident = (window.MKA_XP && typeof window.MKA_XP.getCurrentUserIdentity === "function")
                ? window.MKA_XP.getCurrentUserIdentity()
                : null;

            if (window.MKA_DB_BRIDGE && typeof window.MKA_DB_BRIDGE.read === "function" && ident && ident.key) {
                window.MKA_DB_BRIDGE.read("leaderboard/" + ident.key).then(function (data) {
                    if (data && (data.level || data.xp !== undefined)) {
                        var lv = Number(data.level) || (Math.floor((Number(data.xp) || 0) / 100) + 1);
                        localStorage.setItem("mka_user_level", String(lv));
                        resolve(lv);
                    } else {
                        resolve(fallbackLv);
                    }
                }).catch(function () {
                    resolve(fallbackLv);
                });
                return;
            }
            resolve(fallbackLv);
        });
    }

    function createBotSeats(gameType, level) {
        var diff = resolveDifficultyByLevel(level);
        var count = gameType === "okey" ? 3 : 1;
        var bots = [];
        for (var i = 1; i <= count; i++) {
            bots.push({
                id: "bot_" + i,
                name: "Bot " + i,
                isBot: true,
                difficulty: diff.key,
                difficultyLabel: diff.label,
                level: level
            });
        }
        return {
            level: level,
            difficulty: diff,
            bots: bots
        };
    }

    // Amiral Battı: hedef seçici
    function pickBattleshipTarget(boardState, diff) {
        var size = boardState.length;
        var candidates = [];
        var huntTargets = [];

        for (var r = 0; r < size; r++) {
            for (var c = 0; c < size; c++) {
                if (boardState[r][c] === 0) {
                    candidates.push({ r: r, c: c });
                } else if (boardState[r][c] === "hit") {
                    var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
                    for (var i = 0; i < dirs.length; i++) {
                        var nr = r + dirs[i][0];
                        var nc = c + dirs[i][1];
                        if (nr >= 0 && nr < size && nc >= 0 && nc < size && boardState[nr][nc] === 0) {
                            huntTargets.push({ r: nr, c: nc });
                        }
                    }
                }
            }
        }

        if (!candidates.length) return null;
        if (huntTargets.length && Math.random() < diff.smartChance) {
            return huntTargets[Math.floor(Math.random() * huntTargets.length)];
        }
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Satranç: hamle seçici
    function pickChessMove(moves, diff, scoreMoveFn) {
        if (!moves || !moves.length) return null;
        if (typeof scoreMoveFn !== "function" || Math.random() > diff.smartChance) {
            return moves[Math.floor(Math.random() * moves.length)];
        }
        var sorted = moves.slice().sort(function (a, b) {
            return scoreMoveFn(b) - scoreMoveFn(a);
        });
        var poolSize = diff.key === "hard" ? 1 : Math.min(3, sorted.length);
        return sorted[Math.floor(Math.random() * poolSize)];
    }

    // Okey: atılacak taşı seçici
    function pickOkeyDiscard(tiles, diff, scoreTileFn) {
        if (!tiles || !tiles.length) return null;
        if (typeof scoreTileFn !== "function" || Math.random() > diff.smartChance) {
            return tiles[Math.floor(Math.random() * tiles.length)];
        }
        var sorted = tiles.slice().sort(function (a, b) {
            return scoreTileFn(a) - scoreTileFn(b);
        });
        return sorted[0];
    }

    function mountLobbyBotButton(opts) {
        var container = opts && opts.container;
        var onStart = opts && opts.onStart;
        if (!container || typeof onStart !== "function") return;
        if (document.getElementById("mkaBotPlayBtn")) return;

        var wrap = document.createElement("div");
        wrap.id = "mkaBotPlayWrap";
        wrap.style.cssText = "display:inline-flex;align-items:center;gap:8px;margin-left:8px;";

        var btn = document.createElement("button");
        btn.id = "mkaBotPlayBtn";
        btn.type = "button";
        btn.textContent = "Botlarla Oyna";
        btn.style.cssText = "background:#b91c1c;color:#fff;border:1px solid #f87171;padding:6px 12px;border-radius:8px;font-weight:700;cursor:pointer;font-size:12px;";

        var badge = document.createElement("span");
        badge.id = "mkaBotDiffBadge";
        badge.style.cssText = "font-size:11px;opacity:0.85;";

        getPlayerLevelAsync().then(function (lv) {
            var d = resolveDifficultyByLevel(lv);
            badge.textContent = "Sv. " + lv + " • " + d.label;
        });

        btn.addEventListener("click", function () {
            getPlayerLevelAsync().then(function (lv) {
                var setup = createBotSeats(opts.gameType || "okey", lv);
                badge.textContent = "Sv. " + lv + " • " + setup.difficulty.label;
                onStart(setup);
            });
        });

        wrap.appendChild(btn);
        wrap.appendChild(badge);
        container.appendChild(wrap);
    }

    window.MKA_BOTS = {
        resolveDifficultyByLevel: resolveDifficultyByLevel,
        getPlayerLevelAsync: getPlayerLevelAsync,
        createBotSeats: createBotSeats,
        pickBattleshipTarget: pickBattleshipTarget,
        pickChessMove: pickChessMove,
        pickOkeyDiscard: pickOkeyDiscard,
        mountLobbyBotButton: mountLobbyBotButton
    };
})();
