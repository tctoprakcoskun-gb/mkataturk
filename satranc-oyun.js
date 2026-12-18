/* =========================================================
   MKA SATRANÇ MASA MOTORU VE CANLI SENKRONİZASYON (+ BOTLAR)
   Dosya: satranc-oyun.js
   ========================================================= */

(function () {
    "use strict";

    var PIECE_ICONS = {
        wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
        bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
    };

    var PIECE_VALUES = {
        P: 10,
        N: 30,
        B: 32,
        R: 50,
        Q: 90,
        K: 900
    };

    var FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
    var RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"];

    function getCurrentUser() {
        try {
            if (typeof window.getDiscordUsername === "function") {
                var u = window.getDiscordUsername();
                if (u && String(u).trim()) return String(u).trim();
            }
        } catch (_) {}
        try {
            var v =
                localStorage.getItem("discordUsername") ||
                sessionStorage.getItem("discordUsername") ||
                localStorage.getItem("mka_username") ||
                "";
            if (v && String(v).trim()) return String(v).trim();
        } catch (_) {}
        return "MKA Oyuncu";
    }

    function getQueryParams() {
        var params = new URLSearchParams(window.location.search || "");
        return {
            roomId: params.get("roomId") || localStorage.getItem("activeChessRoomId") || "",
            roomName: params.get("ad") || localStorage.getItem("activeChessRoom") || "Satranç Masası",
            roomCode: params.get("oda") || "#MKA000",
            side: params.get("renk") || "w",
            host: params.get("kurucu") || ""
        };
    }

    function createInitialBoard() {
        return [
            ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"],
            ["bP", "bP", "bP", "bP", "bP", "bP", "bP", "bP"],
            [null, null, null, null, null, null, null, null],
            [null, null, null, null, null, null, null, null],
            [null, null, null, null, null, null, null, null],
            [null, null, null, null, null, null, null, null],
            ["wP", "wP", "wP", "wP", "wP", "wP", "wP", "wP"],
            ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"]
        ];
    }

    function cloneBoard(b) {
        return b.map(function (row) {
            return row.slice();
        });
    }

    var currentUser = getCurrentUser();
    var meta = getQueryParams();
    var humanSideDefault = meta.side === "b" ? "b" : "w";

    var state = {
        board: createInitialBoard(),
        turn: "w",
        selected: null,
        flipped: humanSideDefault === "b",
        moves: [],
        chat: [],
        roomName: meta.roomName,
        roomCode: meta.roomCode,
        host: meta.host || currentUser,
        hostSide: humanSideDefault,
        whitePlayer: humanSideDefault === "b" ? "Rakip Bekleniyor..." : (meta.host || currentUser),
        blackPlayer: humanSideDefault === "b" ? (meta.host || currentUser) : "Rakip Bekleniyor...",
        mySide: humanSideDefault,
        online: false,
        // BOT DURUMU
        botActive: false,
        botSide: humanSideDefault === "w" ? "b" : "w",
        botName: "Bot 1",
        botDifficulty: null,
        botTimer: null
    };

    var dom = {};

    function cacheDom() {
        dom = {
            roomName: document.getElementById("tableRoomName"),
            roomCode: document.getElementById("tableRoomCode"),
            username: document.getElementById("tableUsername"),
            whiteName: document.getElementById("whitePlayerName"),
            blackName: document.getElementById("blackPlayerName"),
            whiteSlot: document.getElementById("whitePlayerSlot"),
            blackSlot: document.getElementById("blackPlayerSlot"),
            statusBox: document.getElementById("gameStatusBox"),
            boardEl: document.getElementById("chessboard"),
            topSide: document.getElementById("topSideLabel"),
            bottomSide: document.getElementById("bottomSideLabel"),
            turnText: document.getElementById("turnIndicatorText"),
            selectedLabel: document.getElementById("selectedPieceLabel"),
            movesList: document.getElementById("movesList"),
            chatMessages: document.getElementById("tableChatMessages"),
            chatForm: document.getElementById("tableChatForm"),
            chatInput: document.getElementById("tableChatInput"),
            resetBtn: document.getElementById("resetBoardBtn"),
            flipBtn: document.getElementById("flipBoardBtn"),
            copyCodeBtn: document.getElementById("copyCodeBtn")
        };
    }

    function toAlgebraic(r, c) {
        return FILES[c] + RANKS[r];
    }

    function inBounds(r, c) {
        return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    function isValidMove(fromR, fromC, toR, toC) {
        if (!inBounds(fromR, fromC) || !inBounds(toR, toC)) return false;
        if (fromR === toR && fromC === toC) return false;

        var piece = state.board[fromR][fromC];
        if (!piece) return false;

        var target = state.board[toR][toC];
        if (target && target.charAt(0) === piece.charAt(0)) return false;

        var color = piece.charAt(0);
        var type = piece.charAt(1);
        var dr = toR - fromR;
        var dc = toC - fromC;
        var absR = Math.abs(dr);
        var absC = Math.abs(dc);

        if (type === "P") {
            var dir = color === "w" ? -1 : 1;
            var startRow = color === "w" ? 6 : 1;
            if (dc === 0 && dr === dir && !target) return true;
            if (
                dc === 0 &&
                fromR === startRow &&
                dr === dir * 2 &&
                !target &&
                !state.board[fromR + dir][fromC]
            ) {
                return true;
            }
            if (absC === 1 && dr === dir && target) return true;
            return false;
        }

        if (type === "N") {
            return (absR === 2 && absC === 1) || (absR === 1 && absC === 2);
        }

        if (type === "K") {
            return absR <= 1 && absC <= 1;
        }

        if (type === "R" || type === "B" || type === "Q") {
            var straight = dr === 0 || dc === 0;
            var diagonal = absR === absC;
            if (type === "R" && !straight) return false;
            if (type === "B" && !diagonal) return false;
            if (type === "Q" && !straight && !diagonal) return false;

            var stepR = dr === 0 ? 0 : dr / absR;
            var stepC = dc === 0 ? 0 : dc / absC;
            var curR = fromR + stepR;
            var curC = fromC + stepC;
            while (curR !== toR || curC !== toC) {
                if (state.board[curR][curC]) return false;
                curR += stepR;
                curC += stepC;
            }
            return true;
        }

        return false;
    }

    function collectLegalMovesForColor(color) {
        var moves = [];
        for (var r = 0; r < 8; r++) {
            for (var c = 0; c < 8; c++) {
                var piece = state.board[r][c];
                if (!piece || piece.charAt(0) !== color) continue;
                for (var tr = 0; tr < 8; tr++) {
                    for (var tc = 0; tc < 8; tc++) {
                        if (isValidMove(r, c, tr, tc)) {
                            moves.push({ fromR: r, fromC: c, toR: tr, toC: tc });
                        }
                    }
                }
            }
        }
        return moves;
    }

    function scoreChessMove(move) {
        var piece = state.board[move.fromR][move.fromC];
        var target = state.board[move.toR][move.toC];
        var score = 0;

        if (target) {
            score += (PIECE_VALUES[target.charAt(1)] || 0) * 10;
        }
        if (piece && piece.charAt(1) === "P") {
            score += piece.charAt(0) === "b" ? move.toR * 2 : (7 - move.toR) * 2;
        }
        if (move.toR >= 3 && move.toR <= 4 && move.toC >= 3 && move.toC <= 4) {
            score += 6;
        }
        return score;
    }

    function clearBotTimer() {
        if (state.botTimer) {
            clearTimeout(state.botTimer);
            state.botTimer = null;
        }
    }

    function scheduleBotMoveIfNeeded() {
        clearBotTimer();
        if (!state.botActive || state.turn !== state.botSide) return;

        var delay = (state.botDifficulty && state.botDifficulty.delayMs) || 800;
        state.botTimer = setTimeout(function () {
            if (!state.botActive || state.turn !== state.botSide) return;
            var legalMoves = collectLegalMovesForColor(state.botSide);
            if (!legalMoves.length) return;

            var chosen = null;
            if (window.MKA_BOTS && typeof window.MKA_BOTS.pickChessMove === "function") {
                chosen = window.MKA_BOTS.pickChessMove(
                    legalMoves,
                    state.botDifficulty || { key: "easy", smartChance: 0.35 },
                    scoreChessMove
                );
            } else {
                chosen = legalMoves[Math.floor(Math.random() * legalMoves.length)];
            }

            if (chosen) {
                applyMove(chosen.fromR, chosen.fromC, chosen.toR, chosen.toC, state.botName);
            }
        }, delay);
    }

    function activateChessBot(setup) {
        var safeSetup = setup || window.__MKA_BOT_SETUP || {};
        window.__MKA_BOT_SETUP = Object.assign({}, safeSetup, { gameType: "chess" });

        state.botActive = true;
        state.botName = (safeSetup.bots && safeSetup.bots[0] && safeSetup.bots[0].name) || "Bot 1";
        state.botDifficulty = safeSetup.difficulty || { key: "easy", label: "Kolay", delayMs: 800 };

        var humanSide = state.mySide || state.hostSide || "w";
        state.botSide = humanSide === "w" ? "b" : "w";

        var botLabel = state.botName + (state.botDifficulty.label ? " (" + state.botDifficulty.label + ")" : "");
        if (state.botSide === "b") {
            state.blackPlayer = botLabel;
            state.whitePlayer = state.host || currentUser;
        } else {
            state.whitePlayer = botLabel;
            state.blackPlayer = state.host || currentUser;
        }

        renderAll();
        scheduleBotMoveIfNeeded();
    }

    function canControlTurn() {
        if (state.botActive) {
            return state.turn !== state.botSide;
        }
        if (!state.online || !state.mySide) return true;
        return state.mySide === state.turn;
    }

    function canSelectPiece(piece) {
        if (!piece) return false;
        if (piece.charAt(0) !== state.turn) return false;
        if (!canControlTurn()) return false;
        return true;
    }

    function getRoomRef() {
        if (!window.db || !meta.roomId) return null;
        return window.db.ref("chessRooms/" + meta.roomId);
    }

    function pushGameStateToFirebase() {
        if (state.botActive) return;
        var roomRef = getRoomRef();
        if (!roomRef) return;
        roomRef.child("game").set({
            board: state.board,
            turn: state.turn,
            moves: state.moves,
            updatedAt: Date.now()
        }).catch(function () {});
    }

    function applyMove(fromR, fromC, toR, toC, moverName) {
        var piece = state.board[fromR][fromC];
        if (!piece) return;

        var captured = state.board[toR][toC];
        state.board[toR][toC] = piece;
        state.board[fromR][fromC] = null;

        if (piece === "wP" && toR === 0) state.board[toR][toC] = "wQ";
        if (piece === "bP" && toR === 7) state.board[toR][toC] = "bQ";

        var notation = toAlgebraic(fromR, fromC) + " → " + toAlgebraic(toR, toC);
        if (captured) notation += " (x)";

        state.moves.unshift({
            side: piece.charAt(0) === "w" ? "Beyaz" : "Siyah",
            text: notation,
            by: moverName || currentUser
        });

        state.turn = state.turn === "w" ? "b" : "w";
        state.selected = null;

        renderAll();
        pushGameStateToFirebase();
        scheduleBotMoveIfNeeded();
    }

    function handleSquareClick(r, c) {
        if (!state.botActive && window.__MKA_BOT_SETUP) {
            activateChessBot(window.__MKA_BOT_SETUP);
        }

        var clickedPiece = state.board[r][c];

        if (state.selected) {
            if (state.selected.r === r && state.selected.c === c) {
                state.selected = null;
                renderBoard();
                updateStatusLabels();
                return;
            }

            if (canControlTurn() && isValidMove(state.selected.r, state.selected.c, r, c)) {
                applyMove(state.selected.r, state.selected.c, r, c, currentUser);
                return;
            }
        }

        if (canSelectPiece(clickedPiece)) {
            state.selected = { r: r, c: c };
        } else {
            state.selected = null;
        }

        renderBoard();
        updateStatusLabels();
    }

    function renderBoard() {
        if (!dom.boardEl) return;
        dom.boardEl.innerHTML = "";

        for (var visualR = 0; visualR < 8; visualR++) {
            for (var visualC = 0; visualC < 8; visualC++) {
                var r = state.flipped ? 7 - visualR : visualR;
                var c = state.flipped ? 7 - visualC : visualC;

                var sq = document.createElement("div");
                var isLight = (r + c) % 2 === 0;
                sq.className = "square " + (isLight ? "light" : "dark");

                var piece = state.board[r][c];
                if (piece) {
                    sq.classList.add(piece.charAt(0) === "w" ? "piece-white" : "piece-black");
                    sq.textContent = PIECE_ICONS[piece] || "";
                }

                if (state.selected && state.selected.r === r && state.selected.c === c) {
                    sq.classList.add("selected");
                } else if (state.selected && isValidMove(state.selected.r, state.selected.c, r, c)) {
                    sq.classList.add("valid-target");
                }

                if (visualC === 0) {
                    var rankSpan = document.createElement("span");
                    rankSpan.className = "coord-label coord-rank";
                    rankSpan.textContent = RANKS[r];
                    sq.appendChild(rankSpan);
                }

                if (visualR === 7) {
                    var fileSpan = document.createElement("span");
                    fileSpan.className = "coord-label coord-file";
                    fileSpan.textContent = FILES[c];
                    sq.appendChild(fileSpan);
                }

                (function (rr, cc) {
                    sq.addEventListener("click", function () {
                        handleSquareClick(rr, cc);
                    });
                })(r, c);

                dom.boardEl.appendChild(sq);
            }
        }
    }

    function renderMoves() {
        if (!dom.movesList) return;
        dom.movesList.innerHTML = "";

        if (!state.moves.length) {
            dom.movesList.innerHTML = '<div class="move-item"><span>Henüz hamle yapılmadı.</span></div>';
            return;
        }

        state.moves.forEach(function (m, idx) {
            var row = document.createElement("div");
            row.className = "move-item";
            row.innerHTML =
                "<span>#" + (state.moves.length - idx) + " • " + (m.side || "") + "</span>" +
                "<strong>" + (m.text || "") + "</strong>";
            dom.movesList.appendChild(row);
        });
    }

    function renderChat() {
        if (!dom.chatMessages) return;
        dom.chatMessages.innerHTML = "";

        if (!state.chat.length) {
            dom.chatMessages.innerHTML = '<div class="chat-msg">Masa sohbeti hazır.</div>';
            return;
        }

        state.chat.forEach(function (msg) {
            var div = document.createElement("div");
            div.className = "chat-msg";
            div.innerHTML = "<strong>" + (msg.author || "Oyuncu") + ":</strong> <span>" + (msg.text || "") + "</span>";
            dom.chatMessages.appendChild(div);
        });

        dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
    }

    function updateStatusLabels() {
        var turnLabel = state.turn === "w" ? "Beyaz" : "Siyah";

        if (dom.roomName) dom.roomName.textContent = state.roomName;
        if (dom.roomCode) dom.roomCode.textContent = state.roomCode;
        if (dom.username) dom.username.textContent = currentUser;
        if (dom.whiteName) dom.whiteName.textContent = state.whitePlayer || "Bekleniyor...";
        if (dom.blackName) dom.blackName.textContent = state.blackPlayer || "Bekleniyor...";
        if (dom.turnText) dom.turnText.textContent = "Sıra: " + turnLabel;

        if (dom.statusBox) {
            if (state.botActive && state.turn === state.botSide) {
                dom.statusBox.innerHTML = "<strong>" + state.botName + "</strong> hamle düşünüyor...";
            } else {
                var extra = "";
                if (state.online && state.mySide) {
                    extra = " • Senin taşın: <strong>" + (state.mySide === "w" ? "Beyaz" : "Siyah") + "</strong>";
                }
                dom.statusBox.innerHTML = "Hamle sırası: <strong>" + turnLabel + "</strong>" + extra;
            }
        }

        if (dom.whiteSlot) dom.whiteSlot.classList.toggle("active-turn", state.turn === "w");
        if (dom.blackSlot) dom.blackSlot.classList.toggle("active-turn", state.turn === "b");

        if (dom.topSide) dom.topSide.textContent = state.flipped ? "Üst Taraf: Beyaz" : "Üst Taraf: Siyah";
        if (dom.bottomSide) dom.bottomSide.textContent = state.flipped ? "Alt Taraf: Siyah" : "Alt Taraf: Beyaz";

        if (dom.selectedLabel) {
            dom.selectedLabel.textContent = state.selected
                ? "Seçili Kare: " + toAlgebraic(state.selected.r, state.selected.c).toUpperCase()
                : "Seçili Kare: Yok";
        }
    }

    function renderAll() {
        renderBoard();
        renderMoves();
        renderChat();
        updateStatusLabels();
    }

    function bindControls() {
        if (dom.resetBtn) {
            dom.resetBtn.addEventListener("click", function () {
                clearBotTimer();
                state.board = createInitialBoard();
                state.turn = "w";
                state.selected = null;
                state.moves = [];
                renderAll();
                pushGameStateToFirebase();
                scheduleBotMoveIfNeeded();
            });
        }

        if (dom.flipBtn) {
            dom.flipBtn.addEventListener("click", function () {
                state.flipped = !state.flipped;
                renderBoard();
                updateStatusLabels();
            });
        }

        if (dom.copyCodeBtn) {
            dom.copyCodeBtn.addEventListener("click", function () {
                var code = state.roomCode || "";
                if (navigator.clipboard && code) {
                    navigator.clipboard.writeText(code).catch(function () {});
                }
                if (dom.statusBox) {
                    dom.statusBox.innerHTML = "Oda kodu kopyalandı: <strong>" + code + "</strong>";
                }
            });
        }

        if (dom.chatForm) {
            dom.chatForm.addEventListener("submit", function (e) {
                e.preventDefault();
                if (!dom.chatInput) return;
                var text = dom.chatInput.value.trim();
                if (!text) return;

                var msgObj = { author: currentUser, text: text, time: Date.now() };
                dom.chatInput.value = "";

                var roomRef = getRoomRef();
                if (roomRef) {
                    roomRef.child("chat").push(msgObj).catch(function () {});
                } else {
                    state.chat.push(msgObj);
                    renderChat();
                }
            });
        }
    }

    function attachFirebaseSync() {
        var roomRef = getRoomRef();
        if (!roomRef) {
            state.online = false;
            return;
        }

        state.online = true;
        var seatClaimed = false;

        roomRef.on("value", function (snap) {
            if (state.botActive) return;

            var room = snap.val();
            if (!room) return;

            state.roomName = room.name || state.roomName;
            state.roomCode = room.code || state.roomCode;
            state.host = room.host || state.host;
            state.hostSide = room.side === "b" ? "b" : "w";

            var seats = room.seats || {};
            var s1 = seats.seat1 || "";
            var s2 = seats.seat2 || "";

            if (!seatClaimed && currentUser && s1 !== currentUser && s2 !== currentUser) {
                seatClaimed = true;
                if (!s1) {
                    roomRef.child("seats/seat1").set(currentUser).catch(function () {});
                    s1 = currentUser;
                } else if (!s2) {
                    roomRef.child("seats/seat2").set(currentUser).catch(function () {});
                    s2 = currentUser;
                }
            }

            var guestUser = s1 === state.host ? s2 : s1;
            var guestSide = state.hostSide === "w" ? "b" : "w";

            if (state.hostSide === "w") {
                state.whitePlayer = state.host || "Bekleniyor...";
                state.blackPlayer = guestUser || "Rakip Bekleniyor...";
            } else {
                state.blackPlayer = state.host || "Bekleniyor...";
                state.whitePlayer = guestUser || "Rakip Bekleniyor...";
            }

            if (currentUser === state.host) {
                state.mySide = state.hostSide;
            } else if (currentUser && currentUser === guestUser) {
                state.mySide = guestSide;
            } else {
                state.mySide = null;
            }

            if (state.mySide === "b") {
                state.flipped = true;
            } else if (state.mySide === "w") {
                state.flipped = false;
            }

            if (room.game) {
                if (Array.isArray(room.game.board) && room.game.board.length === 8) {
                    state.board = cloneBoard(room.game.board);
                }
                if (room.game.turn === "w" || room.game.turn === "b") {
                    state.turn = room.game.turn;
                }
                state.moves = Array.isArray(room.game.moves) ? room.game.moves : [];
            }

            if (room.chat && typeof room.chat === "object") {
                state.chat = Object.values(room.chat);
            }

            state.selected = null;
            renderAll();
        });
    }

    function bindBotIntegration() {
        window.addEventListener("mka:bot-start", function (ev) {
            var setup = (ev && ev.detail) || window.__MKA_BOT_SETUP;
            if (setup && setup.gameType && setup.gameType !== "chess") return;
            activateChessBot(setup);
        });

        if (window.__MKA_BOT_SETUP) {
            activateChessBot(window.__MKA_BOT_SETUP);
        }

        if (window.MKA_BOTS && !document.getElementById("mkaBotPlayBtn")) {
            var barEl =
                document.querySelector(".game-top-info, .chess-top-info, .room-header, .top-bar, header") ||
                (dom.whiteSlot && dom.whiteSlot.parentElement) ||
                document.body;

            window.MKA_BOTS.mountLobbyBotButton({
                gameType: "chess",
                container: barEl,
                onStart: function (setup) {
                    activateChessBot(setup);
                    window.dispatchEvent(new CustomEvent("mka:bot-start", { detail: window.__MKA_BOT_SETUP }));
                }
            });
        }
    }

    function boot() {
        cacheDom();
        bindControls();
        renderAll();
        attachFirebaseSync();
        bindBotIntegration();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
