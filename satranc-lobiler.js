(function () {
    "use strict";

    var ROOMS_STORAGE_KEY = "mka_satranc_odalar_v2";
    var FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
    var GLYPHS = {
        w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
        b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
    };

    function readDiscordUser() {
        if (typeof window.getDiscordUsername === "function") {
            var u = window.getDiscordUsername();
            if (u && String(u).trim()) return String(u).trim();
        }
        var direct = localStorage.getItem("discordUsername") || sessionStorage.getItem("discordUsername");
        if (direct && direct.trim()) return direct.trim();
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
        return "";
    }

    function injectMinimalRoomStyles() {
        if (document.getElementById("mkaChessRoomBarStyles")) return;
        var style = document.createElement("style");
        style.id = "mkaChessRoomBarStyles";
        style.textContent = [
            ".chess-room-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;padding:14px 18px;border-radius:14px;background:rgba(24,6,9,0.85);border:1px solid rgba(255,70,95,0.25)}",
            ".chess-room-bar-left{display:flex;flex-wrap:wrap;align-items:center;gap:10px}",
            ".chess-room-bar-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}",
            ".chess-inline-input{padding:9px 12px;border-radius:9px;border:1px solid rgba(255,255,255,0.16);background:rgba(12,3,5,0.9);color:#fff;font-size:0.9rem;min-width:170px}",
            ".chess-inline-select{padding:9px 10px;border-radius:9px;border:1px solid rgba(255,255,255,0.16);background:rgba(12,3,5,0.95);color:#fff;font-size:0.9rem}",
            ".chess-btn-danger{background:rgba(190,24,54,0.22);color:#ff8ea1;border:1px solid rgba(255,80,110,0.45)}",
            ".chess-btn-danger:hover{background:rgba(210,30,62,0.38);color:#fff}",
            ".chess-saved-rooms-strip{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:18px}",
            ".chess-room-chip{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(38,9,14,0.9);border:1px solid rgba(255,75,100,0.28);color:#f4d6dc;font-size:0.82rem}",
            ".chess-room-chip-btn{background:none;border:none;color:inherit;font:inherit;cursor:pointer;padding:0}",
            ".chess-room-chip-btn.active{color:#ff6b81;font-weight:700}",
            ".chess-room-chip-del{background:none;border:none;color:#ff7a90;cursor:pointer;font-size:0.85rem;padding:0 2px}"
        ].join("");
        document.head.appendChild(style);
    }

    function ensureRoomUIContainers() {
        var workspaceContainer = document.querySelector(".chess-workspace .container");
        var layoutEl = document.querySelector(".chess-layout");
        if (!workspaceContainer || !layoutEl) return;

        if (!document.getElementById("quickCreateRoomBtn")) {
            var bar = document.createElement("div");
            bar.className = "chess-room-bar";
            bar.id = "mkaChessRoomBar";
            bar.innerHTML = [
                '<div class="chess-room-bar-left">',
                '  <span class="chess-table-code-pill" id="activeRoomCodePill">ODA YOK</span>',
                '  <span class="chess-table-meta-text" id="activeRoomHostText">Kurucu: —</span>',
                '  <input type="text" id="quickRoomNameInput" class="chess-inline-input" placeholder="Yeni oda adı..." maxlength="28">',
                '  <select id="quickSideSelect" class="chess-inline-select" aria-label="Taş Rengin">',
                '    <option value="w">Beyaz</option>',
                '    <option value="b">Siyah</option>',
                '    <option value="random">Rastgele</option>',
                '  </select>',
                '</div>',
                '<div class="chess-room-bar-actions">',
                '  <button type="button" id="quickCreateRoomBtn" class="chess-btn chess-btn-accent chess-btn-sm"><i class="fa-solid fa-plus"></i> Oda Kur</button>',
                '  <button type="button" id="deleteRoomBtn" class="chess-btn chess-btn-danger chess-btn-sm" style="display:none;"><i class="fa-solid fa-trash"></i> Odayı Sil</button>',
                '</div>'
            ].join("");
            workspaceContainer.insertBefore(bar, layoutEl);
        }

        if (!document.getElementById("savedRoomsStrip")) {
            var strip = document.createElement("div");
            strip.className = "chess-saved-rooms-strip";
            strip.id = "savedRoomsStrip";
            workspaceContainer.insertBefore(strip, layoutEl);
        }
    }

    function init() {
        injectMinimalRoomStyles();
        ensureRoomUIContainers();

        var currentUser = readDiscordUser() || "MKA Oyuncu";
        var box = document.getElementById("discordUserBox");
        var nameEl = document.getElementById("discordUsernameDisplay");
        if (box && nameEl && readDiscordUser()) {
            nameEl.textContent = readDiscordUser();
            box.classList.remove("unauthenticated");
            box.style.display = "inline-flex";
        }

        var boardEl = document.getElementById("chessBoard");
        var moveListEl = document.getElementById("chessMoveList");
        var moveCountBadge = document.getElementById("moveCountBadge");
        var turnDot = document.getElementById("turnDot");
        var turnStatusText = document.getElementById("turnStatusText");
        var gameInfoBanner = document.getElementById("gameInfoBanner");
        var topCapturedEl = document.getElementById("topCapturedPieces");
        var bottomCapturedEl = document.getElementById("bottomCapturedPieces");
        var topPlayerName = document.getElementById("topPlayerName");
        var topPlayerStatus = document.getElementById("topPlayerStatus");
        var bottomPlayerName = document.getElementById("bottomPlayerName");
        var bottomPlayerStatus = document.getElementById("bottomPlayerStatus");
        var topPlayerStrip = document.getElementById("topPlayerStrip");
        var bottomPlayerStrip = document.getElementById("bottomPlayerStrip");
        var newGameBtn = document.getElementById("newGameBtn");
        var flipBoardBtn = document.getElementById("flipBoardBtn");
        var undoMoveBtn = document.getElementById("undoMoveBtn");
        var promotionModal = document.getElementById("promotionModal");
        var promotionChoices = document.getElementById("promotionChoices");

        var activeRoomCodePill = document.getElementById("activeRoomCodePill");
        var activeRoomHostText = document.getElementById("activeRoomHostText");
        var activeRoomSubtitle = document.getElementById("activeRoomSubtitle");
        var quickRoomNameInput = document.getElementById("quickRoomNameInput");
        var quickSideSelect = document.getElementById("quickSideSelect");
        var quickCreateRoomBtn = document.getElementById("quickCreateRoomBtn");
        var deleteRoomBtn = document.getElementById("deleteRoomBtn");
        var savedRoomsStrip = document.getElementById("savedRoomsStrip");

        var rooms = [];
        var activeRoomCode = null;
        var state = null;
        var selectedSquare = null;
        var legalMovesForSelected = [];
        var flipped = false;
        var pendingPromotion = null;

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

        function saveRooms() {
            try {
                localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
            } catch (_) {}
        }

        function getActiveRoom() {
            if (!activeRoomCode) return null;
            return rooms.find(function (r) { return r.code === activeRoomCode; }) || null;
        }

        function canDeleteRoom(room) {
            if (!room) return false;
            return room.host === currentUser;
        }

        function updateRoomHeaderUI() {
            var room = getActiveRoom();
            if (!room) {
                if (activeRoomCodePill) activeRoomCodePill.textContent = "ODA YOK";
                if (activeRoomHostText) activeRoomHostText.textContent = "Kurucu: —";
                if (activeRoomSubtitle) activeRoomSubtitle.textContent = "Oda kurarak masayı başlatabilirsin";
                if (deleteRoomBtn) deleteRoomBtn.style.display = "none";
            } else {
                if (activeRoomCodePill) activeRoomCodePill.textContent = room.code + " • " + room.name;
                if (activeRoomHostText) activeRoomHostText.textContent = "Kurucu: " + room.host;
                if (activeRoomSubtitle) activeRoomSubtitle.textContent = room.name + " (" + room.code + ")";
                if (deleteRoomBtn) {
                    deleteRoomBtn.style.display = canDeleteRoom(room) ? "inline-flex" : "none";
                }
            }
            renderSavedRoomsStrip();
        }

        function renderSavedRoomsStrip() {
            if (!savedRoomsStrip) return;
            savedRoomsStrip.innerHTML = "";
            if (!rooms.length) {
                savedRoomsStrip.innerHTML = '<span class="chess-table-meta-text">Açık oda bulunmuyor. Yukarıdan yeni oda kurabilirsin.</span>';
                return;
            }
            rooms.forEach(function (r) {
                var chip = document.createElement("div");
                chip.className = "chess-room-chip";

                var selectBtn = document.createElement("button");
                selectBtn.type = "button";
                selectBtn.className = "chess-room-chip-btn" + (r.code === activeRoomCode ? " active" : "");
                selectBtn.textContent = r.name + " (" + r.code + ")";
                selectBtn.addEventListener("click", function () {
                    activeRoomCode = r.code;
                    flipped = r.side === "b";
                    updateRoomHeaderUI();
                    render();
                });
                chip.appendChild(selectBtn);

                if (canDeleteRoom(r)) {
                    var delBtn = document.createElement("button");
                    delBtn.type = "button";
                    delBtn.className = "chess-room-chip-del";
                    delBtn.title = "Odayı Sil";
                    delBtn.innerHTML = "&times;";
                    delBtn.addEventListener("click", function (ev) {
                        ev.stopPropagation();
                        deleteRoomByCode(r.code);
                    });
                    chip.appendChild(delBtn);
                }

                savedRoomsStrip.appendChild(chip);
            });
        }

        function createNewRoom() {
            var rawName = quickRoomNameInput ? quickRoomNameInput.value.trim() : "";
            var roomName = rawName || (currentUser + " Masası");
            var side = quickSideSelect ? quickSideSelect.value : "w";
            if (side === "random") side = Math.random() < 0.5 ? "w" : "b";
            var code = "MKA-" + Math.floor(1000 + Math.random() * 9000);

            var created = {
                code: code,
                name: roomName,
                host: currentUser,
                side: side
            };

            rooms.unshift(created);
            activeRoomCode = code;
            saveRooms();
            if (quickRoomNameInput) quickRoomNameInput.value = "";
            flipped = side === "b";
            initGame();
            updateRoomHeaderUI();
        }

        function deleteRoomByCode(code) {
            var target = rooms.find(function (r) { return r.code === code; });
            if (!target || !canDeleteRoom(target)) return;

            rooms = rooms.filter(function (r) { return r.code !== code; });
            saveRooms();

            if (activeRoomCode === code) {
                activeRoomCode = rooms.length ? rooms[0].code : null;
                initGame();
            }
            updateRoomHeaderUI();
        }

        function createInitialBoard() {
            var backRank = ["r", "n", "b", "q", "k", "b", "n", "r"];
            var board = [];
            for (var r = 0; r < 8; r++) {
                var row = [];
                for (var c = 0; c < 8; c++) {
                    if (r === 0) row.push({ color: "b", type: backRank[c] });
                    else if (r === 1) row.push({ color: "b", type: "p" });
                    else if (r === 6) row.push({ color: "w", type: "p" });
                    else if (r === 7) row.push({ color: "w", type: backRank[c] });
                    else row.push(null);
                }
                board.push(row);
            }
            return board;
        }

        function cloneState(s) {
            return {
                board: s.board.map(function (row) {
                    return row.map(function (cell) {
                        return cell ? { color: cell.color, type: cell.type } : null;
                    });
                }),
                turn: s.turn,
                castling: {
                    w: { k: s.castling.w.k, q: s.castling.w.q },
                    b: { k: s.castling.b.k, q: s.castling.b.q }
                },
                enPassant: s.enPassant ? { r: s.enPassant.r, c: s.enPassant.c } : null,
                captured: {
                    w: s.captured.w.slice(),
                    b: s.captured.b.slice()
                },
                history: s.history.slice(),
                lastMove: s.lastMove ? {
                    fromR: s.lastMove.fromR,
                    fromC: s.lastMove.fromC,
                    toR: s.lastMove.toR,
                    toC: s.lastMove.toC
                } : null
            };
        }

        function initGame() {
            state = {
                board: createInitialBoard(),
                turn: "w",
                castling: {
                    w: { k: true, q: true },
                    b: { k: true, q: true }
                },
                enPassant: null,
                captured: { w: [], b: [] },
                history: [],
                lastMove: null
            };
            selectedSquare = null;
            legalMovesForSelected = [];
            pendingPromotion = null;
            if (promotionModal) promotionModal.classList.add("hidden");
            render();
        }

        function inBounds(r, c) {
            return r >= 0 && r < 8 && c >= 0 && c < 8;
        }

        function sqName(r, c) {
            return FILES[c] + (8 - r);
        }

        function findKing(board, color) {
            for (var r = 0; r < 8; r++) {
                for (var c = 0; c < 8; c++) {
                    var p = board[r][c];
                    if (p && p.color === color && p.type === "k") {
                        return { r: r, c: c };
                    }
                }
            }
            return null;
        }

        function isSquareAttacked(board, targetR, targetC, attackerColor) {
            var pawnDir = attackerColor === "w" ? 1 : -1;
            var pRow = targetR + pawnDir;
            if (inBounds(pRow, targetC - 1)) {
                var pLeft = board[pRow][targetC - 1];
                if (pLeft && pLeft.color === attackerColor && pLeft.type === "p") return true;
            }
            if (inBounds(pRow, targetC + 1)) {
                var pRight = board[pRow][targetC + 1];
                if (pRight && pRight.color === attackerColor && pRight.type === "p") return true;
            }

            var knightOffsets = [
                [-2, -1], [-2, 1], [-1, -2], [-1, 2],
                [1, -2], [1, 2], [2, -1], [2, 1]
            ];
            for (var i = 0; i < knightOffsets.length; i++) {
                var kr = targetR + knightOffsets[i][0];
                var kc = targetC + knightOffsets[i][1];
                if (inBounds(kr, kc)) {
                    var kp = board[kr][kc];
                    if (kp && kp.color === attackerColor && kp.type === "n") return true;
                }
            }

            for (var dr = -1; dr <= 1; dr++) {
                for (var dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    var nr = targetR + dr;
                    var nc = targetC + dc;
                    if (inBounds(nr, nc)) {
                        var kingP = board[nr][nc];
                        if (kingP && kingP.color === attackerColor && kingP.type === "k") return true;
                    }
                }
            }

            var orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            for (var d = 0; d < orthoDirs.length; d++) {
                var r = targetR + orthoDirs[d][0];
                var c = targetC + orthoDirs[d][1];
                while (inBounds(r, c)) {
                    var piece = board[r][c];
                    if (piece) {
                        if (piece.color === attackerColor && (piece.type === "r" || piece.type === "q")) {
                            return true;
                        }
                        break;
                    }
                    r += orthoDirs[d][0];
                    c += orthoDirs[d][1];
                }
            }

            var diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
            for (var g = 0; g < diagDirs.length; g++) {
                var drr = targetR + diagDirs[g][0];
                var dcc = targetC + diagDirs[g][1];
                while (inBounds(drr, dcc)) {
                    var dPiece = board[drr][dcc];
                    if (dPiece) {
                        if (dPiece.color === attackerColor && (dPiece.type === "b" || dPiece.type === "q")) {
                            return true;
                        }
                        break;
                    }
                    drr += diagDirs[g][0];
                    dcc += diagDirs[g][1];
                }
            }

            return false;
        }

        function isInCheck(board, color) {
            var kingPos = findKing(board, color);
            if (!kingPos) return false;
            var enemy = color === "w" ? "b" : "w";
            return isSquareAttacked(board, kingPos.r, kingPos.c, enemy);
        }

        function generatePseudoLegalMoves(s, r, c) {
            var piece = s.board[r][c];
            if (!piece) return [];
            var moves = [];
            var color = piece.color;
            var enemy = color === "w" ? "b" : "w";

            if (piece.type === "p") {
                var dir = color === "w" ? -1 : 1;
                var startRow = color === "w" ? 6 : 1;
                var promoRow = color === "w" ? 0 : 7;

                if (inBounds(r + dir, c) && !s.board[r + dir][c]) {
                    if (r + dir === promoRow) {
                        ["q", "r", "b", "n"].forEach(function (pr) {
                            moves.push({ fromR: r, fromC: c, toR: r + dir, toC: c, promotion: pr, capture: false });
                        });
                    } else {
                        moves.push({ fromR: r, fromC: c, toR: r + dir, toC: c, capture: false });
                    }

                    if (r === startRow && !s.board[r + dir * 2][c]) {
                        moves.push({
                            fromR: r,
                            fromC: c,
                            toR: r + dir * 2,
                            toC: c,
                            doublePawn: true,
                            capture: false
                        });
                    }
                }

                [-1, 1].forEach(function (dc) {
                    var nc = c + dc;
                    var nr = r + dir;
                    if (!inBounds(nr, nc)) return;
                    var target = s.board[nr][nc];
                    if (target && target.color === enemy) {
                        if (nr === promoRow) {
                            ["q", "r", "b", "n"].forEach(function (pr) {
                                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, promotion: pr, capture: true });
                            });
                        } else {
                            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
                        }
                    } else if (s.enPassant && s.enPassant.r === nr && s.enPassant.c === nc) {
                        moves.push({
                            fromR: r,
                            fromC: c,
                            toR: nr,
                            toC: nc,
                            enPassant: true,
                            capture: true
                        });
                    }
                });
            } else if (piece.type === "n") {
                var nOffsets = [
                    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
                    [1, -2], [1, 2], [2, -1], [2, 1]
                ];
                nOffsets.forEach(function (off) {
                    var nr = r + off[0];
                    var nc = c + off[1];
                    if (!inBounds(nr, nc)) return;
                    var t = s.board[nr][nc];
                    if (!t) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: false });
                    else if (t.color === enemy) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
                });
            } else if (piece.type === "b" || piece.type === "r" || piece.type === "q") {
                var dirs = [];
                if (piece.type === "b" || piece.type === "q") {
                    dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
                }
                if (piece.type === "r" || piece.type === "q") {
                    dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
                }
                dirs.forEach(function (d) {
                    var nr = r + d[0];
                    var nc = c + d[1];
                    while (inBounds(nr, nc)) {
                        var cell = s.board[nr][nc];
                        if (!cell) {
                            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: false });
                        } else {
                            if (cell.color === enemy) {
                                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
                            }
                            break;
                        }
                        nr += d[0];
                        nc += d[1];
                    }
                });
            } else if (piece.type === "k") {
                for (var dr = -1; dr <= 1; dr++) {
                    for (var dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        var kr = r + dr;
                        var kc = c + dc;
                        if (!inBounds(kr, kc)) continue;
                        var kCell = s.board[kr][kc];
                        if (!kCell) moves.push({ fromR: r, fromC: c, toR: kr, toC: kc, capture: false });
                        else if (kCell.color === enemy) moves.push({ fromR: r, fromC: c, toR: kr, toC: kc, capture: true });
                    }
                }

                var homeRow = color === "w" ? 7 : 0;
                if (r === homeRow && c === 4 && !isInCheck(s.board, color)) {
                    if (
                        s.castling[color].k &&
                        !s.board[homeRow][5] &&
                        !s.board[homeRow][6] &&
                        s.board[homeRow][7] &&
                        s.board[homeRow][7].color === color &&
                        s.board[homeRow][7].type === "r" &&
                        !isSquareAttacked(s.board, homeRow, 5, enemy) &&
                        !isSquareAttacked(s.board, homeRow, 6, enemy)
                    ) {
                        moves.push({
                            fromR: r,
                            fromC: c,
                            toR: homeRow,
                            toC: 6,
                            castle: "k",
                            capture: false
                        });
                    }
                    if (
                        s.castling[color].q &&
                        !s.board[homeRow][3] &&
                        !s.board[homeRow][2] &&
                        !s.board[homeRow][1] &&
                        s.board[homeRow][0] &&
                        s.board[homeRow][0].color === color &&
                        s.board[homeRow][0].type === "r" &&
                        !isSquareAttacked(s.board, homeRow, 3, enemy) &&
                        !isSquareAttacked(s.board, homeRow, 2, enemy)
                    ) {
                        moves.push({
                            fromR: r,
                            fromC: c,
                            toR: homeRow,
                            toC: 2,
                            castle: "q",
                            capture: false
                        });
                    }
                }
            }

            return moves;
        }

        function applyMoveToState(s, move) {
            var next = cloneState(s);
            var piece = next.board[move.fromR][move.fromC];
            var color = piece.color;
            var enemy = color === "w" ? "b" : "w";

            next.board[move.fromR][move.fromC] = null;

            if (move.enPassant) {
                var epCapturedRow = color === "w" ? move.toR + 1 : move.toR - 1;
                var epPiece = next.board[epCapturedRow][move.toC];
                next.board[epCapturedRow][move.toC] = null;
                if (epPiece) next.captured[color].push(epPiece.type);
                next.board[move.toR][move.toC] = piece;
            } else {
                var targetPiece = next.board[move.toR][move.toC];
                if (targetPiece) {
                    next.captured[color].push(targetPiece.type);
                }
                next.board[move.toR][move.toC] = {
                    color: color,
                    type: move.promotion || piece.type
                };
            }

            if (move.castle) {
                var rowIdx = color === "w" ? 7 : 0;
                if (move.castle === "k") {
                    var rookK = next.board[rowIdx][7];
                    next.board[rowIdx][7] = null;
                    next.board[rowIdx][5] = rookK;
                } else if (move.castle === "q") {
                    var rookQ = next.board[rowIdx][0];
                    next.board[rowIdx][0] = null;
                    next.board[rowIdx][3] = rookQ;
                }
            }

            if (piece.type === "k") {
                next.castling[color].k = false;
                next.castling[color].q = false;
            } else if (piece.type === "r") {
                if (move.fromR === 7 && move.fromC === 7) next.castling.w.k = false;
                if (move.fromR === 7 && move.fromC === 0) next.castling.w.q = false;
                if (move.fromR === 0 && move.fromC === 7) next.castling.b.k = false;
                if (move.fromR === 0 && move.fromC === 0) next.castling.b.q = false;
            }

            if (move.toR === 7 && move.toC === 7) next.castling.w.k = false;
            if (move.toR === 7 && move.toC === 0) next.castling.w.q = false;
            if (move.toR === 0 && move.toC === 7) next.castling.b.k = false;
            if (move.toR === 0 && move.toC === 0) next.castling.b.q = false;

            if (move.doublePawn) {
                next.enPassant = {
                    r: (move.fromR + move.toR) / 2,
                    c: move.fromC
                };
            } else {
                next.enPassant = null;
            }

            next.lastMove = {
                fromR: move.fromR,
                fromC: move.fromC,
                toR: move.toR,
                toC: move.toC
            };

            var label = formatMoveLabel(s, move);
            next.history.push(label);
            next.turn = enemy;
            return next;
        }

        function formatMoveLabel(s, move) {
            var piece = s.board[move.fromR][move.fromC];
            if (move.castle === "k") return "O-O";
            if (move.castle === "q") return "O-O-O";
            var prefix = piece.type === "p" ? "" : piece.type.toUpperCase();
            var cap = move.capture ? "x" : "";
            var dest = sqName(move.toR, move.toC);
            var promo = move.promotion ? "=" + move.promotion.toUpperCase() : "";
            if (piece.type === "p" && move.capture) {
                prefix = FILES[move.fromC];
            }
            return prefix + cap + dest + promo;
        }

        function getLegalMovesForSquare(s, r, c) {
            var piece = s.board[r][c];
            if (!piece || piece.color !== s.turn) return [];
            var pseudo = generatePseudoLegalMoves(s, r, c);
            return pseudo.filter(function (m) {
                var after = applyMoveToState(s, m);
                return !isInCheck(after.board, piece.color);
            });
        }

        function hasAnyLegalMove(s, color) {
            for (var r = 0; r < 8; r++) {
                for (var c = 0; c < 8; c++) {
                    var p = s.board[r][c];
                    if (p && p.color === color) {
                        var pseudo = generatePseudoLegalMoves(s, r, c);
                        for (var i = 0; i < pseudo.length; i++) {
                            var after = applyMoveToState(s, pseudo[i]);
                            if (!isInCheck(after.board, color)) return true;
                        }
                    }
                }
            }
            return false;
        }

        function commitMove(move) {
            state = applyMoveToState(state, move);
            selectedSquare = null;
            legalMovesForSelected = [];
            render();
        }

        function onSquareClick(r, c) {
            if (pendingPromotion) return;
            if (!hasAnyLegalMove(state, state.turn)) return;

            if (selectedSquare) {
                var matching = legalMovesForSelected.filter(function (m) {
                    return m.toR === r && m.toC === c;
                });

                if (matching.length > 0) {
                    if (matching[0].promotion) {
                        pendingPromotion = matching;
                        if (promotionModal) promotionModal.classList.remove("hidden");
                        return;
                    }
                    commitMove(matching[0]);
                    return;
                }
            }

            var clickedPiece = state.board[r][c];
            if (clickedPiece && clickedPiece.color === state.turn) {
                selectedSquare = { r: r, c: c };
                legalMovesForSelected = getLegalMovesForSquare(state, r, c);
            } else {
                selectedSquare = null;
                legalMovesForSelected = [];
            }
            render();
        }

        function renderBoard() {
            if (!boardEl) return;
            boardEl.innerHTML = "";

            var kingInCheckPos = isInCheck(state.board, state.turn) ? findKing(state.board, state.turn) : null;

            for (var dispR = 0; dispR < 8; dispR++) {
                for (var dispC = 0; dispC < 8; dispC++) {
                    var r = flipped ? 7 - dispR : dispR;
                    var c = flipped ? 7 - dispC : dispC;

                    var sqBtn = document.createElement("button");
                    sqBtn.type = "button";
                    var isLight = (r + c) % 2 === 0;
                    sqBtn.className = "chess-square " + (isLight ? "light" : "dark");
                    sqBtn.setAttribute("aria-label", sqName(r, c));

                    if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
                        sqBtn.classList.add("selected");
                    }

                    if (
                        state.lastMove &&
                        ((state.lastMove.fromR === r && state.lastMove.fromC === c) ||
                            (state.lastMove.toR === r && state.lastMove.toC === c))
                    ) {
                        sqBtn.classList.add("last-move");
                    }

                    if (kingInCheckPos && kingInCheckPos.r === r && kingInCheckPos.c === c) {
                        sqBtn.classList.add("in-check");
                    }

                    var moveTarget = legalMovesForSelected.find(function (m) {
                        return m.toR === r && m.toC === c;
                    });
                    if (moveTarget) {
                        sqBtn.classList.add(moveTarget.capture ? "valid-capture" : "valid-move");
                    }

                    var piece = state.board[r][c];
                    if (piece) {
                        var pSpan = document.createElement("span");
                        pSpan.className = "chess-piece " + (piece.color === "w" ? "white" : "black");
                        pSpan.textContent = GLYPHS[piece.color][piece.type];
                        sqBtn.appendChild(pSpan);
                    }

                    (function (rr, cc) {
                        sqBtn.addEventListener("click", function () {
                            onSquareClick(rr, cc);
                        });
                    })(r, c);

                    boardEl.appendChild(sqBtn);
                }
            }
        }

        function renderCapturedAndPlayers() {
            var topColor = flipped ? "w" : "b";
            var bottomColor = flipped ? "b" : "w";

            if (topPlayerName) topPlayerName.textContent = topColor === "w" ? "Beyaz Oyuncu" : "Rakip Bekleniyor...";
            if (topPlayerStatus) topPlayerStatus.textContent = topColor === "w" ? "Beyaz Taşlar" : "Siyah Taşlar";
            if (bottomPlayerName) bottomPlayerName.textContent = currentUser;
            if (bottomPlayerStatus) bottomPlayerStatus.textContent = bottomColor === "w" ? "Beyaz Taşlar" : "Siyah Taşlar";

            if (topPlayerStrip) topPlayerStrip.classList.toggle("active-turn", state.turn === topColor);
            if (bottomPlayerStrip) bottomPlayerStrip.classList.toggle("active-turn", state.turn === bottomColor);

            if (topCapturedEl) {
                var takenByTop = state.captured[topColor] || [];
                topCapturedEl.innerHTML = takenByTop.map(function (t) {
                    return "<span>" + GLYPHS[bottomColor][t] + "</span>";
                }).join("");
            }

            if (bottomCapturedEl) {
                var takenByBottom = state.captured[bottomColor] || [];
                bottomCapturedEl.innerHTML = takenByBottom.map(function (t) {
                    return "<span>" + GLYPHS[topColor][t] + "</span>";
                }).join("");
            }
        }

        function renderMoves() {
            if (moveCountBadge) {
                moveCountBadge.textContent = state.history.length + " Hamle";
            }
            if (!moveListEl) return;

            if (!state.history.length) {
                moveListEl.innerHTML = '<div class="chess-empty-moves">Henüz hamle yapılmadı.</div>';
                return;
            }

            var html = "";
            for (var i = 0; i < state.history.length; i += 2) {
                var num = Math.floor(i / 2) + 1;
                var wMove = state.history[i] || "";
                var bMove = state.history[i + 1] || "";
                html +=
                    '<div class="chess-move-row">' +
                        '<span class="chess-move-num">' + num + ".</span>" +
                        '<span class="chess-move-san">' + wMove + "</span>" +
                        '<span class="chess-move-san">' + bMove + "</span>" +
                    "</div>";
            }
            moveListEl.innerHTML = html;
            moveListEl.scrollTop = moveListEl.scrollHeight;
        }

        function renderStatus() {
            var turnName = state.turn === "w" ? "Beyaz" : "Siyah";
            if (turnStatusText) turnStatusText.textContent = "Sıra: " + turnName;
            if (turnDot) {
                turnDot.classList.toggle("white-turn", state.turn === "w");
                turnDot.classList.toggle("black-turn", state.turn === "b");
            }

            var inCheckNow = isInCheck(state.board, state.turn);
            var canMove = hasAnyLegalMove(state, state.turn);

            if (gameInfoBanner) {
                if (!canMove && inCheckNow) {
                    var winner = state.turn === "w" ? "Siyah" : "Beyaz";
                    gameInfoBanner.textContent = "Şah mat! " + winner + " kazandı.";
                } else if (!canMove) {
                    gameInfoBanner.textContent = "Pat! Oyun berabere bitti.";
                } else if (inCheckNow) {
                    gameInfoBanner.textContent = "Şah çekildi! " + turnName + " şahını korumalı.";
                } else {
                    gameInfoBanner.textContent = "Taşa tıklayıp hedef kareyi seçerek hamleni yapabilirsin.";
                }
            }
        }

        function render() {
            renderBoard();
            renderCapturedAndPlayers();
            renderMoves();
            renderStatus();
        }

        if (quickCreateRoomBtn) {
            quickCreateRoomBtn.addEventListener("click", createNewRoom);
        }
        if (quickRoomNameInput) {
            quickRoomNameInput.addEventListener("keydown", function (e) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    createNewRoom();
                }
            });
        }
        if (deleteRoomBtn) {
            deleteRoomBtn.addEventListener("click", function () {
                if (activeRoomCode) deleteRoomByCode(activeRoomCode);
            });
        }

        if (newGameBtn) newGameBtn.addEventListener("click", initGame);
        if (flipBoardBtn) {
            flipBoardBtn.addEventListener("click", function () {
                flipped = !flipped;
                render();
            });
        }
        if (undoMoveBtn) {
            undoMoveBtn.addEventListener("click", function () {
                if (!state || !state.history.length) return;
                initGame();
                if (gameInfoBanner) {
                    gameInfoBanner.textContent = "Tahta başlangıç konumuna sıfırlandı.";
                }
            });
        }

        if (promotionChoices) {
            promotionChoices.querySelectorAll(".chess-promo-btn").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    if (!pendingPromotion) return;
                    var chosenType = btn.getAttribute("data-piece") || "q";
                    var pickedMove = pendingPromotion.find(function (m) {
                        return m.promotion === chosenType;
                    }) || pendingPromotion[0];
                    pendingPromotion = null;
                    if (promotionModal) promotionModal.classList.add("hidden");
                    commitMove(pickedMove);
                });
            });
        }

        rooms = loadRooms();
        if (rooms.length) {
            activeRoomCode = rooms[0].code;
            flipped = rooms[0].side === "b";
        }
        updateRoomHeaderUI();
        initGame();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
