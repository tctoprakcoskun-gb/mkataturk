/* =========================================================
   MKA ORTAK BOT SİSTEMİ (Okey, Amiral Battı, Satranç)
   - Seviye / XP eşiğine göre bot zekası ve taş baskısı artar:
     * sv1 (1 - 49)     -> Kolay
     * sv2 (50 - 100)   -> Orta
     * sv3 (101 - 150)  -> Zor
     * sv4 (151 - 200)  -> Çok Zor
     * sv5 (201+)       -> Profesyonel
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
            drawDiscardChance: 0.15,
            pressureBias: 0.1,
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
            smartChance: 0.48,
            drawDiscardChance: 0.35,
            pressureBias: 0.32,
            delayMs: 920,
            poolSize: 3
        },
        {
            tier: "sv3",
            minLevel: 101,
            maxLevel: 150,
            key: "hard",
            label: "Zor",
            botCount: 3,
            smartChance: 0.72,
            drawDiscardChance: 0.58,
            pressureBias: 0.56,
            delayMs: 740,
            poolSize: 2
        },
        {
            tier: "sv4",
            minLevel: 151,
            maxLevel: 200,
            key: "very_hard",
            label: "Çok Zor",
            botCount: 3,
            smartChance: 0.89,
            drawDiscardChance: 0.78,
            pressureBias: 0.78,
            delayMs: 580,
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
            drawDiscardChance: 0.92,
            pressureBias: 0.95,
            delayMs: 440,
            poolSize: 1
        }
    ];

    function resolveDifficultyByLevel(level) {
        var lv = Math.max(1, Number(level) || 1);
        for (var i = 0; i < BOT_TIERS.length; i++) {
            var t = BOT_TIERS[i];
            if (lv >= t.minLevel && lv <= t.maxLevel) {
                return Object.assign({}, t);
            }
        }
        return Object.assign({}, BOT_TIERS[0]);
    }

    function computeEffectiveLevel(data) {
        if (!data) return 1;
        var xp = Number(data.xp) || 0;
        var rawLv = Number(data.level) || 0;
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

    function tileKey(tile) {
        if (!tile) return "";
        if (tile.isFakeOkey) return "fake_okey";
        return String(tile.color || "") + "_" + String(tile.value || "");
    }

    function isJokerTile(tile, okeyTile) {
        if (!tile || !okeyTile) return false;
        return !tile.isFakeOkey && tile.color === okeyTile.color && tile.value === okeyTile.value;
    }

    // Okey: taşları zorluğa göre dağıt (toplam taş ve okey bütünlüğü korunur)
    function dealOkeyHandsByTier(deck, diff, opts) {
        var options = opts || {};
        var handSizes = Array.isArray(options.handSizes) ? options.handSizes : [15, 14, 14, 14];
        var okeyTile = options.okeyTile || null;
        var bias = diff && typeof diff.pressureBias === "number" ? diff.pressureBias : 0.1;

        var pool = Array.isArray(deck) ? deck.slice() : [];
        var hands = handSizes.map(function () { return []; });

        function popBestForBot(handIndex) {
            if (!pool.length) return null;
            if (Math.random() > bias) {
                var rIdx = Math.floor(Math.random() * pool.length);
                return pool.splice(rIdx, 1)[0];
            }

            var currentHand = hands[handIndex];
            var bestIdx = 0;
            var bestScore = -999;

            for (var i = 0; i < pool.length; i++) {
                var t = pool[i];
                var score = 0;
                if (isJokerTile(t, okeyTile)) score += 30;
                for (var j = 0; j < currentHand.length; j++) {
                    var h = currentHand[j];
                    if (h.color === t.color && Math.abs(Number(h.value) - Number(t.value)) === 1) score += 8;
                    if (Number(h.value) === Number(t.value) && h.color !== t.color) score += 7;
                    if (tileKey(h) === tileKey(t)) score += 10;
                }
                if (score > bestScore) {
                    bestScore = score;
                    bestIdx = i;
                }
            }
            return pool.splice(bestIdx, 1)[0];
        }

        function popHarshForPlayer(handIndex) {
            if (!pool.length) return null;
            if (Math.random() > bias * 0.85) {
                var rIdx = Math.floor(Math.random() * pool.length);
                return pool.splice(rIdx, 1)[0];
            }

            var currentHand = hands[handIndex];
            var worstIdx = 0;
            var worstScore = 999;

            for (var i = 0; i < pool.length; i++) {
                var t = pool[i];
                var score = 0;
                if (isJokerTile(t, okeyTile)) score -= 50;
                for (var j = 0; j < currentHand.length; j++) {
                    var h = currentHand[j];
                    if (h.color === t.color && Math.abs(Number(h.value) - Number(t.value)) === 1) score += 6;
                    if (Number(h.value) === Number(t.value) && h.color !== t.color) score += 5;
                }
                if (score < worstScore) {
                    worstScore = score;
                    worstIdx = i;
                }
            }
            return pool.splice(worstIdx, 1)[0];
        }

        var maxLen = Math.max.apply(null, handSizes);
        for (var round = 0; round < maxLen; round++) {
            for (var p = 0; p < hands.length; p++) {
                if (hands[p].length >= handSizes[p] || !pool.length) continue;
                var picked = p === 0 ? popHarshForPlayer(p) : popBestForBot(p);
                if (picked) hands[p].push(picked);
            }
        }

        return {
            hands: hands,
            remainingDeck: pool
        };
    }

    // Okey: yerdeki atılan taşı alma kararı
    function shouldBotDrawDiscard(hand, discardTile, diff, okeyTile) {
        if (!discardTile || !Array.isArray(hand)) return false;
        var chance = diff && typeof diff.drawDiscardChance === "number" ? diff.drawDiscardChance : 0.2;
        if (isJokerTile(discardTile, okeyTile)) return true;

        var synergy = 0;
        for (var i = 0; i < hand.length; i++) {
            var h = hand[i];
            if (tileKey(h) === tileKey(discardTile)) synergy += 2;
            if (h.color === discardTile.color && Math.abs(Number(h.value) - Number(discardTile.value)) === 1) synergy += 1;
            if (Number(h.value) === Number(discardTile.value) && h.color !== discardTile.color) synergy += 1;
        }
        return synergy >= 2 && Math.random() < chance;
    }

    // Okey: atılacak taşı seç (yüksek seviyede okeyi korur, kopuk taş atar)
    function pickOkeyDiscard(tiles, diff, scoreTileFn, okeyTile) {
        if (!tiles || !tiles.length) return null;
        var smartChance = diff && typeof diff.smartChance === "number" ? diff.smartChance : 0.2;
        if (Math.random() > smartChance) {
            var safePool = tiles.filter(function (t) { return !isJokerTile(t, okeyTile); });
            var src = safePool.length ? safePool : tiles;
            return src[Math.floor(Math.random() * src.length)];
        }

        var scored = tiles.map(function (t, idx) {
            var base = typeof scoreTileFn === "function" ? Number(scoreTileFn(t)) || 0 : 0;
            var synergy = 0;
            for (var i = 0; i < tiles.length; i++) {
                if (i === idx) continue;
                var o = tiles[i];
                if (tileKey(o) === tileKey(t)) synergy += 14;
                else if (o.color === t.color && Math.abs(Number(o.value) - Number(t.value)) === 1) synergy += 9;
                else if (Number(o.value) === Number(t.value)) synergy += 7;
            }
            if (isJokerTile(t, okeyTile)) synergy += 999;
            return { tile: t, weight: base + synergy };
        });

        scored.sort(function (a, b) { return a.weight - b.weight; });
        var sliceLimit = diff && diff.tier === "sv5" ? 1 : Math.min(2, scored.length);
        return scored[Math.floor(Math.random() * sliceLimit)].tile;
    }

    // Amiral Battı: vuruş sonrası komşu/hat odaklı hedef seçici
    function pickBattleshipTarget(boardState, diff) {
        var size = boardState.length;
        var candidates = [];
        var huntTargets = [];
        var parityTargets = [];
        var smartChance = diff && typeof diff.smartChance === "number" ? diff.smartChance : 0.2;

        for (var r = 0; r < size; r++) {
            for (var c = 0; c < size; c++) {
                if (boardState[r][c] === 0) {
                    candidates.push({ r: r, c: c });
                    if ((r + c) % 2 === 0) parityTargets.push({ r: r, c: c });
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
        if (huntTargets.length && Math.random() < Math.min(0.99, smartChance + 0.1)) {
            return huntTargets[Math.floor(Math.random() * huntTargets.length)];
        }
        if (parityTargets.length && Math.random() < smartChance) {
            return parityTargets[Math.floor(Math.random() * parityTargets.length)];
        }
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Satranç: yüksek seviyede en iyi hamle havuzunu daralt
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
        dealOkeyHandsByTier: dealOkeyHandsByTier,
        shouldBotDrawDiscard: shouldBotDrawDiscard,
        pickBattleshipTarget: pickBattleshipTarget,
        pickChessMove: pickChessMove,
        pickOkeyDiscard: pickOkeyDiscard,
        mountLobbyBotButton: mountLobbyBotButton
    };
})();
