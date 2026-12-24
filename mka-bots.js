/* =========================================================
   MKA ORTAK BOT SİSTEMİ (Okey, Amiral Battı, Satranç)
   - Kullanıcının seviyesine göre zorluk otomatik ayarlanır:
     * sv1 (Sv. 1)       -> Kolay
     * sv2 (Sv. 2 / 50+) -> Orta
     * sv3 (Sv. 3+)      -> Zor
     * sv4 (Sv. 4+)      -> Çok Zor
     * sv5 (Sv. 5+)      -> Profesyonel
   ========================================================= */

(function () {
    "use strict";

    var BOT_TIERS = [
        {
            tier: "sv1",
            minLevel: 1,
            maxLevel: 49,
            key: "easy",
            label: "Kolay",
            botCount: 3,
            smartChance: 0.2,
            delayMs: 1150,
            poolSize: 5
        },
        {
            tier: "sv2",
            minLevel: 50,
            maxLevel: 100,
            key: "medium",
            label: "Orta",
            botCount: 3,
            smartChance: 0.45,
            delayMs: 950,
            poolSize: 3
        },
        {
            tier: "sv3",
            minLevel: 101,
            maxLevel: 150,
            key: "hard",
            label: "Zor",
            botCount: 3,
            smartChance: 0.7,
            delayMs: 780,
            poolSize: 2
        },
        {
            tier: "sv4",
            minLevel: 151,
            maxLevel: 200,
            key: "very_hard",
            label: "Çok Zor",
            botCount: 3,
            smartChance: 0.88,
            delayMs: 620,
            poolSize: 1
        },
        {
            tier: "sv5",
            minLevel: 201,
            maxLevel: Infinity,
            key: "professional",
            label: "Profesyonel",
            botCount: 3,
            smartChance: 0.98,
            delayMs: 480,
            poolSize: 1
        }
    ];

    function resolveDifficultyByLevel(level) {
        var lv = Math.max(1, Number(level) || 1);
        for (var i = 0; i < BOT_TIERS.length; i++) {
            var t = BOT_TIERS[i];
            if (lv >= t.minLevel && lv <= t.maxLevel) {
                return {
                    tier: t.tier,
                    key: t.key,
                    label: t.label,
                    botCount: t.botCount,
                    smartChance: t.smartChance,
                    delayMs: t.delayMs,
                    poolSize: t.poolSize
                };
            }
        }
        var fallback = BOT_TIERS[0];
        return {
            tier: fallback.tier,
            key: fallback.key,
            label: fallback.label,
            botCount: fallback.botCount,
            smartChance: fallback.smartChance,
            delayMs: fallback.delayMs,
            poolSize: fallback.poolSize
        };
    }

    function computeEffectiveLevel(data) {
        if (!data) return 1;
        var xp = Number(data.xp) || 0;
        var rawLv = Number(data.level) || 0;
        // Firebase'de level alanı 1 kalsa bile XP 50+ ise Orta (sv2) eşiğine taşı
        if (xp >= 50 && rawLv <= 1) {
            return Math.max(50, xp);
        }
        if (rawLv > 1) return rawLv;
        return Math.floor(xp / 100) + 1;
    }

    function getPlayerLevelAsync() {
        return new Promise(function (resolve) {
            var fallbackLv = Number(localStorage.getItem("mka_user_level") || 1) || 1;
            var ident = (window.MKA_XP && typeof window.MKA_XP.getCurrentUserIdentity === "function")
                ? window.MKA_XP.getCurrentUserIdentity()
                : null;

            if (window.MKA_DB_BRIDGE && typeof window.MKA_DB_BRIDGE.read === "function" && ident && ident.key) {
                window.MKA_DB_BRIDGE.read("leaderboard/" + ident.key).then(function (data) {
                    if (data && (data.level !== undefined || data.xp !== undefined)) {
                        var lv = computeEffectiveLevel(data);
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
                tier: diff.tier,
                difficulty: diff.key,
                difficultyLabel: diff.label,
                level: level
            });
        }
        return {
            level: level,
            tier: diff.tier,
            difficulty: diff,
            bots: bots
        };
    }

    // Amiral Battı: hedef seçici
    function pickBattleshipTarget(boardState, diff) {
        var size = boardState.length;
        var candidates = [];
        var huntTargets = [];
        var smartChance = diff && typeof diff.smartChance === "number" ? diff.smartChance : 0.2;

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
        if (huntTargets.length && Math.random() < smartChance) {
            return huntTargets[Math.floor(Math.random() * huntTargets.length)];
        }
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Satranç: hamle seçici
    function pickChessMove(moves, diff, scoreMoveFn) {
        if (!moves || !moves.length) return null;
        var smartChance = diff && typeof diff.smartChance === "number" ? diff.smartChance : 0.2;
        if (typeof scoreMoveFn !== "function" || Math.random() > smartChance) {
            return moves[Math.floor(Math.random() * moves.length)];
        }
        var sorted = moves.slice().sort(function (a, b) {
            return scoreMoveFn(b) - scoreMoveFn(a);
        });
        var poolSize = diff && diff.poolSize ? diff.poolSize : Math.min(3, sorted.length);
        return sorted[Math.floor(Math.random() * Math.min(poolSize, sorted.length))];
    }

    // Okey: atılacak taşı seçici
    function pickOkeyDiscard(tiles, diff, scoreTileFn) {
        if (!tiles || !tiles.length) return null;
        var smartChance = diff && typeof diff.smartChance === "number" ? diff.smartChance : 0.2;
        if (typeof scoreTileFn !== "function" || Math.random() > smartChance) {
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
        BOT_TIERS: BOT_TIERS,
        resolveDifficultyByLevel: resolveDifficultyByLevel,
        getPlayerLevelAsync: getPlayerLevelAsync,
        createBotSeats: createBotSeats,
        pickBattleshipTarget: pickBattleshipTarget,
        pickChessMove: pickChessMove,
        pickOkeyDiscard: pickOkeyDiscard,
        mountLobbyBotButton: mountLobbyBotButton
    };
})();
