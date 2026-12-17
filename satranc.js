/* =========================================================
   MKA SATRANÇ MASASI — satranc.js
   ========================================================= */

(function () {
    "use strict";

    const PIECE_UNICODE = {
        w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
        b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
    };

    const PIECE_NAMES_TR = {
        k: "Şah",
        q: "Vezir",
        r: "Kale",
        b: "Fil",
        n: "At",
        p: "Piyon"
    };

    const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

    const state = {
        board: [],
        turn: "w",
        flipped: false,
        selected: null,
        legalMoves: [],
        lastMove: null,
        history: [],
        capturedByWhite: [],
        capturedByBlack: [],
        castling: {
            w: { kingSide: true, queenSide: true },
            b: { kingSide: true, queenSide: true }
        },
        enPassant: null,
        pendingPromotion: null,
        gameOver: false,
        statusText: "",
        roomCode: ""
    };

    const els = {
        board: document.getElementById("chessBoard"),
        turnDot: document.getElementById("turnDot"),
        turnStatusText: document.getElementById("turnStatusText"),
        gameInfoBanner: document.getElementById("gameInfoBanner"),
        moveCountBadge: document.getElementById("moveCountBadge"),
        moveList: document.getElementById("chessMoveList"),
        topCaptured: document.getElementById("topCapturedPieces"),
        bottomCaptured: document.getElementById("bottomCapturedPieces"),
        topPlayerStrip: document.getElementById("topPlayerStrip"),
        bottomPlayerStrip: document.getElementById("bottomPlayerStrip"),
        topPlayerName: document.getElementById("topPlayerName"),
        topPlayerStatus: document.getElementById("topPlayerStatus"),
        topPieceBadge: document.getElementById("topPieceBadge"),
        bottomPlayerName: document.getElementById("bottomPlayerName"),
        bottomPlayerStatus: document.getElementById("bottomPlayerStatus"),
        bottomPieceBadge: document.getElementById("bottomPieceBadge"),
        roomInput: document.getElementById("chessRoomCode"),
        joinRoomBtn: document.getElementById("joinRoomBtn"),
        newGameBtn: document.getElementById("newGameBtn"),
        flipBoardBtn: document.getElementById("flipBoardBtn"),
        undoMoveBtn: document.getElementById("undoMoveBtn"),
        promotionModal: document.getElementById("promotionModal"),
        promotionChoices: document.getElementById("promotionChoices")
    };

    function createInitialBoard() {
        const backRank = ["r", "n", "b", "q", "k", "b", "n", "r"];
        const grid = Array.from({ length: 8 }, () => Array(8).fill(null));

        for (let c = 0; c < 8; c++) {
            grid[0][c] = { color: "b", type: backRank[c], moved: false };
            grid[1][c] = { color: "b", type: "p", moved: false };
            grid[6][c] = { color: "w", type: "p", moved: false };
            grid[7][c] = { color: "w", type: backRank[c], moved: false };
        }
        return grid;
    }

    function cloneBoard(grid) {
        return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
    }

    function cloneStateSnapshot() {
        return {
            board: cloneBoard(state.board),
            turn: state.turn,
            lastMove: state.lastMove
                ? { from: { ...state.lastMove.from }, to: { ...state.lastMove.to } }
                : null,
            capturedByWhite: [...state.capturedByWhite],
            capturedByBlack: [...state.capturedByBlack],
            castling: {
                w: { ...state.castling.w },
                b: { ...state.castling.b }
            },
            enPassant: state.enPassant ? { ...state.enPassant } : null,
            gameOver: state.gameOver,
            statusText: state.statusText
        };
    }

    function inBounds(r, c) {
        return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    function squareToAlgebraic(r, c) {
        return `${FILES[c]}${8 - r}`;
    }

    function opponentColor(color) {
        return color === "w" ? "b" : "w";
    }

    function findKing(grid, color) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = grid[r][c];
                if (piece && piece.color === color && piece.type === "k") {
                    return { r, c };
                }
            }
        }
        return null;
    }

    function isSquareAttacked(grid, targetR, targetC, attackerColor) {
        const pawnDir = attackerColor === "w" ? -1 : 1;
        for (const dc of [-1, 1]) {
            const pr = targetR - pawnDir;
            const pc = targetC - dc;
            if (inBounds(pr, pc)) {
                const p = grid[pr][pc];
                if (p && p.color === attackerColor && p.type === "p") {
                    return true;
                }
            }
        }

        const knightJumps = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (const [dr, dc] of knightJumps) {
            const nr = targetR + dr;
            const nc = targetC + dc;
            if (inBounds(nr, nc)) {
                const p = grid[nr][nc];
                if (p && p.color === attackerColor && p.type === "n") {
                    return true;
                }
            }
        }

        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const kr = targetR + dr;
                const kc = targetC + dc;
                if (inBounds(kr, kc)) {
                    const p = grid[kr][kc];
                    if (p && p.color === attackerColor && p.type === "k") {
                        return true;
                    }
                }
            }
        }

        const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of straightDirs) {
            let nr = targetR + dr;
            let nc = targetC + dc;
            while (inBounds(nr, nc)) {
                const p = grid[nr][nc];
                if (p) {
                    if (p.color === attackerColor && (p.type === "r" || p.type === "q")) {
                        return true;
                    }
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }

        const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        for (const [dr, dc] of diagDirs) {
            let nr = targetR + dr;
            let nc = targetC + dc;
            while (inBounds(nr, nc)) {
                const p = grid[nr][nc];
                if (p) {
                    if (p.color === attackerColor && (p.type === "b" || p.type === "q")) {
                        return true;
                    }
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }

        return false;
    }

    function isKingInCheck(grid, color) {
        const kingPos = findKing(grid, color);
        if (!kingPos) return false;
        return isSquareAttacked(grid, kingPos.r, kingPos.c, opponentColor(color));
    }

    function generatePseudoLegalMoves(grid, r, c, castlingRights, epSquare) {
        const piece = grid[r][c];
        if (!piece) return [];

        const moves = [];
        const color = piece.color;
        const enemy = opponentColor(color);

        function addSlideMoves(dirs) {
            for (const [dr, dc] of dirs) {
                let nr = r + dr;
                let nc = c + dc;
                while (inBounds(nr, nc)) {
                    const occupant = grid[nr][nc];
                    if (!occupant) {
                        moves.push({
                            from: { r, c },
                            to: { r: nr, c: nc },
                            piece: { ...piece },
                            captured: null,
                            flags: {}
                        });
                    } else {
                        if (occupant.color === enemy) {
                            moves.push({
                                from: { r, c },
                                to: { r: nr, c: nc },
                                piece: { ...piece },
                                captured: { ...occupant },
                                flags: {}
                            });
                        }
                        break;
                    }
                    nr += dr;
                    nc += dc;
                }
            }
        }

        if (piece.type === "p") {
            const dir = color === "w" ? -1 : 1;
            const startRow = color === "w" ? 6 : 1;
            const promoRow = color === "w" ? 0 : 7;

            const oneR = r + dir;
            if (inBounds(oneR, c) && !grid[oneR][c]) {
                if (oneR === promoRow) {
                    for (const promoType of ["q", "r", "b", "n"]) {
                        moves.push({
                            from: { r, c },
                            to: { r: oneR, c },
                            piece: { ...piece },
                            captured: null,
                            promotion: promoType,
                            flags: { promotion: true }
                        });
                    }
                } else {
                    moves.push({
                        from: { r, c },
                        to: { r: oneR, c },
                        piece: { ...piece },
                        captured: null,
                        flags: {}
                    });

                    const twoR = r + dir * 2;
                    if (r === startRow && inBounds(twoR, c) && !grid[twoR][c]) {
                        moves.push({
                            from: { r, c },
                            to: { r: twoR, c },
                            piece: { ...piece },
                            captured: null,
                            flags: {
                                doublePawn: true,
                                epTarget: { r: r + dir, c }
                            }
                        });
                    }
                }
            }

            for (const dc of [-1, 1]) {
                const tr = r + dir;
                const tc = c + dc;
                if (!inBounds(tr, tc)) continue;

                const targetPiece = grid[tr][tc];
                if (targetPiece && targetPiece.color === enemy) {
                    if (tr === promoRow) {
                        for (const promoType of ["q", "r", "b", "n"]) {
                            moves.push({
                                from: { r, c },
                                to: { r: tr, c: tc },
                                piece: { ...piece },
                                captured: { ...targetPiece },
                                promotion: promoType,
                                flags: { promotion: true }
                            });
                        }
                    } else {
                        moves.push({
                            from: { r, c },
                            to: { r: tr, c: tc },
                            piece: { ...piece },
                            captured: { ...targetPiece },
                            flags: {}
                        });
                    }
                } else if (epSquare && epSquare.r === tr && epSquare.c === tc) {
                    const capturedPawn = grid[r][tc];
                    if (capturedPawn && capturedPawn.color === enemy && capturedPawn.type === "p") {
                        moves.push({
                            from: { r, c },
                            to: { r: tr, c: tc },
                            piece: { ...piece },
                            captured: { ...capturedPawn },
                            capturedPos: { r, c: tc },
                            flags: { enPassant: true }
                        });
                    }
                }
            }
        } else if (piece.type === "n") {
            const knightJumps = [
                [-2, -1], [-2, 1], [-1, -2], [-1, 2],
                [1, -2], [1, 2], [2, -1], [2, 1]
            ];
            for (const [dr, dc] of knightJumps) {
                const nr = r + dr;
                const nc = c + dc;
                if (!inBounds(nr, nc)) continue;
                const occupant = grid[nr][nc];
                if (!occupant || occupant.color === enemy) {
                    moves.push({
                        from: { r, c },
                        to: { r: nr, c: nc },
                        piece: { ...piece },
                        captured: occupant ? { ...occupant } : null,
                        flags: {}
                    });
                }
            }
        } else if (piece.type === "b") {
            addSlideMoves([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
        } else if (piece.type === "r") {
            addSlideMoves([[-1, 0], [1, 0], [0, -1], [0, 1]]);
        } else if (piece.type === "q") {
            addSlideMoves([
                [-1, -1], [-1, 1], [1, -1], [1, 1],
                [-1, 0], [1, 0], [0, -1], [0, 1]
            ]);
        } else if (piece.type === "k") {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    const nr = r + dr;
                    const nc = c + dc;
                    if (!inBounds(nr, nc)) continue;
                    const occupant = grid[nr][nc];
                    if (!occupant || occupant.color === enemy) {
                        moves.push({
                            from: { r, c },
                            to: { r: nr, c: nc },
                            piece: { ...piece },
                            captured: occupant ? { ...occupant } : null,
                            flags: {}
                        });
                    }
                }
            }

            const homeRow = color === "w" ? 7 : 0;
            const rights = castlingRights[color];
            if (r === homeRow && c === 4 && !isSquareAttacked(grid, homeRow, 4, enemy)) {
                if (
                    rights &&
                    rights.kingSide &&
                    !grid[homeRow][5] &&
                    !grid[homeRow][6] &&
                    grid[homeRow][7] &&
                    grid[homeRow][7].color === color &&
                    grid[homeRow][7].type === "r" &&
                    !isSquareAttacked(grid, homeRow, 5, enemy) &&
                    !isSquareAttacked(grid, homeRow, 6, enemy)
                ) {
                    moves.push({
                        from: { r: homeRow, c: 4 },
                        to: { r: homeRow, c: 6 },
                        piece: { ...piece },
                        captured: null,
                        flags: {
                            castle: "kingSide",
                            rookFrom: { r: homeRow, c: 7 },
                            rookTo: { r: homeRow, c: 5 }
                        }
                    });
                }

                if (
                    rights &&
                    rights.queenSide &&
                    !grid[homeRow][3] &&
                    !grid[homeRow][2] &&
                    !grid[homeRow][1] &&
                    grid[homeRow][0] &&
                    grid[homeRow][0].color === color &&
                    grid[homeRow][0].type === "r" &&
                    !isSquareAttacked(grid, homeRow, 3, enemy) &&
                    !isSquareAttacked(grid, homeRow, 2, enemy)
                ) {
                    moves.push({
                        from: { r: homeRow, c: 4 },
                        to: { r: homeRow, c: 2 },
                        piece: { ...piece },
                        captured: null,
                        flags: {
                            castle: "queenSide",
                            rookFrom: { r: homeRow, c: 0 },
                            rookTo: { r: homeRow, c: 3 }
                        }
                    });
                }
            }
        }

        return moves;
    }

    function applyMoveToBoard(grid, move, castlingRights) {
        const nextGrid = cloneBoard(grid);
        const nextCastling = {
            w: { ...castlingRights.w },
            b: { ...castlingRights.b }
        };

        const movingPiece = nextGrid[move.from.r][move.from.c];
        nextGrid[move.from.r][move.from.c] = null;

        if (move.flags && move.flags.enPassant && move.capturedPos) {
            nextGrid[move.capturedPos.r][move.capturedPos.c] = null;
        }

        const placedType = move.promotion || (movingPiece ? movingPiece.type : "p");
        nextGrid[move.to.r][move.to.c] = movingPiece
            ? { color: movingPiece.color, type: placedType, moved: true }
            : null;

        if (move.flags && move.flags.castle && move.flags.rookFrom && move.flags.rookTo) {
            const rook = nextGrid[move.flags.rookFrom.r][move.flags.rookFrom.c];
            nextGrid[move.flags.rookFrom.r][move.flags.rookFrom.c] = null;
            nextGrid[move.flags.rookTo.r][move.flags.rookTo.c] = rook
                ? { ...rook, moved: true }
                : null;
        }

        if (movingPiece) {
            if (movingPiece.type === "k") {
                nextCastling[movingPiece.color].kingSide = false;
                nextCastling[movingPiece.color].queenSide = false;
            } else if (movingPiece.type === "r") {
                if (movingPiece.color === "w" && move.from.r === 7 && move.from.c === 0) {
                    nextCastling.w.queenSide = false;
                } else if (movingPiece.color === "w" && move.from.r === 7 && move.from.c === 7) {
                    nextCastling.w.kingSide = false;
                } else if (movingPiece.color === "b" && move.from.r === 0 && move.from.c === 0) {
                    nextCastling.b.queenSide = false;
                } else if (movingPiece.color === "b" && move.from.r === 0 && move.from.c === 7) {
                    nextCastling.b.kingSide = false;
                }
            }
        }

        if (move.captured && move.captured.type === "r") {
            if (move.to.r === 7 && move.to.c === 0) nextCastling.w.queenSide = false;
            if (move.to.r === 7 && move.to.c === 7) nextCastling.w.kingSide = false;
            if (move.to.r === 0 && move.to.c === 0) nextCastling.b.queenSide = false;
            if (move.to.r === 0 && move.to.c === 7) nextCastling.b.kingSide = false;
        }

        const nextEp =
            move.flags && move.flags.doublePawn && move.flags.epTarget
                ? { ...move.flags.epTarget }
                : null;

        return { nextGrid, nextCastling, nextEp };
    }

    function getLegalMovesForSquare(r, c) {
        const piece = state.board[r][c];
        if (!piece || piece.color !== state.turn || state.gameOver) return [];

        const pseudo = generatePseudoLegalMoves(
            state.board,
            r,
            c,
            state.castling,
            state.enPassant
        );

        return pseudo.filter((move) => {
            const { nextGrid } = applyMoveToBoard(state.board, move, state.castling);
            return !isKingInCheck(nextGrid, piece.color);
        });
    }

    function hasAnyLegalMove(color) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = state.board[r][c];
                if (!piece || piece.color !== color) continue;
                const pseudo = generatePseudoLegalMoves(
                    state.board,
                    r,
                    c,
                    state.castling,
                    state.enPassant
                );
                for (const move of pseudo) {
                    const { nextGrid } = applyMoveToBoard(state.board, move, state.castling);
                    if (!isKingInCheck(nextGrid, color)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    function formatMoveNotation(move, givesCheck, isCheckmate) {
        const fromAlg = squareToAlgebraic(move.from.r, move.from.c);
        const toAlg = squareToAlgebraic(move.to.r, move.to.c);

        if (move.flags && move.flags.castle === "kingSide") {
            return "O-O" + (isCheckmate ? "#" : givesCheck ? "+" : "");
        }
        if (move.flags && move.flags.castle === "queenSide") {
            return "O-O-O" + (isCheckmate ? "#" : givesCheck ? "+" : "");
        }

        const pLetter = move.piece.type === "p" ? "" : move.piece.type.toUpperCase();
        const capMark = move.captured ? "x" : "-";
        const promoMark = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
        const checkMark = isCheckmate ? "#" : givesCheck ? "+" : "";

        return `${pLetter}${fromAlg}${capMark}${toAlg}${promoMark}${checkMark}`;
    }

    function commitMove(move) {
        const snapshot = cloneStateSnapshot();
        const { nextGrid, nextCastling, nextEp } = applyMoveToBoard(
            state.board,
            move,
            state.castling
        );

        const moverColor = state.turn;
        const nextTurn = opponentColor(moverColor);
        const givesCheck = isKingInCheck(nextGrid, nextTurn);

        state.board = nextGrid;
        state.castling = nextCastling;
        state.enPassant = nextEp;
        state.turn = nextTurn;
        state.lastMove = { from: { ...move.from }, to: { ...move.to } };
        state.selected = null;
        state.legalMoves = [];
        state.pendingPromotion = null;

        if (move.captured) {
            if (moverColor === "w") {
                state.capturedByWhite.push(move.captured);
            } else {
                state.capturedByBlack.push(move.captured);
            }
        }

        const hasMoves = hasAnyLegalMove(nextTurn);
        let isCheckmate = false;

        if (!hasMoves) {
            state.gameOver = true;
            if (givesCheck) {
                isCheckmate = true;
                const winnerText = moverColor === "w" ? "Beyaz" : "Siyah";
                state.statusText = `Şah Mat! ${winnerText} kazandı.`;
            } else {
                state.statusText = "Pat! Oyun berabere sonuçlandı.";
            }
        } else if (givesCheck) {
            const inCheckColorText = nextTurn === "w" ? "Beyaz" : "Siyah";
            state.statusText = `Şah! ${inCheckColorText} şah tehditi altında.`;
        } else {
            const pieceTr = PIECE_NAMES_TR[move.piece.type] || "";
            const toAlg = squareToAlgebraic(move.to.r, move.to.c);
            state.statusText = `${pieceTr} ${toAlg} karesine oynandı.`;
        }

        const notation = formatMoveNotation(move, givesCheck, isCheckmate);
        state.history.push({
            color: moverColor,
            notation,
            snapshot
        });

        closePromotionModal();
        renderAll();
    }

    function openPromotionModal(movesForTarget) {
        state.pendingPromotion = { moves: movesForTarget };
        if (els.promotionModal) {
            els.promotionModal.classList.remove("hidden");
        }
    }

    function closePromotionModal() {
        state.pendingPromotion = null;
        if (els.promotionModal) {
            els.promotionModal.classList.add("hidden");
        }
    }

    function handleSquareClick(r, c) {
        if (state.gameOver || state.pendingPromotion) return;

        if (state.selected) {
            const matchingMoves = state.legalMoves.filter(
                (m) => m.to.r === r && m.to.c === c
            );
            if (matchingMoves.length > 0) {
                if (matchingMoves.some((m) => m.promotion)) {
                    openPromotionModal(matchingMoves);
                    return;
                }
                commitMove(matchingMoves[0]);
                return;
            }
        }

        const clickedPiece = state.board[r][c];
        if (clickedPiece && clickedPiece.color === state.turn) {
            if (state.selected && state.selected.r === r && state.selected.c === c) {
                state.selected = null;
                state.legalMoves = [];
            } else {
                state.selected = { r, c };
                state.legalMoves = getLegalMovesForSquare(r, c);
            }
            renderBoard();
            return;
        }

        state.selected = null;
        state.legalMoves = [];
        renderBoard();
    }

    function resetGame() {
        state.board = createInitialBoard();
        state.turn = "w";
        state.selected = null;
        state.legalMoves = [];
        state.lastMove = null;
        state.history = [];
        state.capturedByWhite = [];
        state.capturedByBlack = [];
        state.castling = {
            w: { kingSide: true, queenSide: true },
            b: { kingSide: true, queenSide: true }
        };
        state.enPassant = null;
        state.pendingPromotion = null;
        state.gameOver = false;
        state.statusText = "Yeni oyun başladı. Hamleni yapabilirsin.";
        closePromotionModal();
        renderAll();
    }

    function undoLastMove() {
        if (state.history.length === 0 || state.pendingPromotion) return;
        const lastEntry = state.history.pop();
        const snap = lastEntry.snapshot;

        state.board = cloneBoard(snap.board);
        state.turn = snap.turn;
        state.lastMove = snap.lastMove
            ? { from: { ...snap.lastMove.from }, to: { ...snap.lastMove.to } }
            : null;
        state.capturedByWhite = [...snap.capturedByWhite];
        state.capturedByBlack = [...snap.capturedByBlack];
        state.castling = {
            w: { ...snap.castling.w },
            b: { ...snap.castling.b }
        };
        state.enPassant = snap.enPassant ? { ...snap.enPassant } : null;
        state.selected = null;
        state.legalMoves = [];
        state.gameOver = false;
        state.statusText = "Son hamle geri alındı.";

        renderAll();
    }

    function renderBoard() {
        if (!els.board) return;
        els.board.innerHTML = "";

        const kingInCheckPos = isKingInCheck(state.board, state.turn)
            ? findKing(state.board, state.turn)
            : null;

        for (let viewR = 0; viewR < 8; viewR++) {
            for (let viewC = 0; viewC < 8; viewC++) {
                const r = state.flipped ? 7 - viewR : viewR;
                const c = state.flipped ? 7 - viewC : viewC;

                const sqBtn = document.createElement("button");
                sqBtn.type = "button";
                const isLight = (r + c) % 2 === 0;
                sqBtn.className = `chess-square ${isLight ? "light" : "dark"}`;
                sqBtn.setAttribute("aria-label", squareToAlgebraic(r, c));

                if (state.selected && state.selected.r === r && state.selected.c === c) {
                    sqBtn.classList.add("selected");
                }

                if (
                    state.lastMove &&
                    ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
                        (state.lastMove.to.r === r && state.lastMove.to.c === c))
                ) {
                    sqBtn.classList.add("last-move");
                }

                if (kingInCheckPos && kingInCheckPos.r === r && kingInCheckPos.c === c) {
                    sqBtn.classList.add("in-check");
                }

                const movesToHere = state.legalMoves.filter(
                    (m) => m.to.r === r && m.to.c === c
                );
                if (movesToHere.length > 0) {
                    const isCaptureMove = movesToHere.some(
                        (m) => Boolean(m.captured) || Boolean(m.flags && m.flags.enPassant)
                    );
                    sqBtn.classList.add(isCaptureMove ? "valid-capture" : "valid-move");
                }

                const piece = state.board[r][c];
                if (piece) {
                    const pieceSpan = document.createElement("span");
                    pieceSpan.className = `chess-piece ${piece.color === "w" ? "white" : "black"}`;
                    pieceSpan.textContent = PIECE_UNICODE[piece.color][piece.type];
                    sqBtn.appendChild(pieceSpan);
                }

                sqBtn.addEventListener("click", () => handleSquareClick(r, c));
                els.board.appendChild(sqBtn);
            }
        }
    }

    function renderCapturedPieces() {
        function fillRow(container, pieces, capturedColor) {
            if (!container) return;
            container.innerHTML = "";
            for (const p of pieces) {
                const span = document.createElement("span");
                span.className = `chess-piece ${capturedColor === "w" ? "white" : "black"}`;
                span.textContent = PIECE_UNICODE[capturedColor][p.type];
                container.appendChild(span);
            }
        }

        if (!state.flipped) {
            fillRow(els.topCaptured, state.capturedByBlack, "w");
            fillRow(els.bottomCaptured, state.capturedByWhite, "b");
        } else {
            fillRow(els.topCaptured, state.capturedByWhite, "b");
            fillRow(els.bottomCaptured, state.capturedByBlack, "w");
        }
    }

    function renderPlayerStrips() {
        const isWhiteTurn = state.turn === "w";
        if (els.topPlayerStrip) {
            els.topPlayerStrip.classList.toggle("active-turn", state.flipped ? isWhiteTurn : !isWhiteTurn);
        }
        if (els.bottomPlayerStrip) {
            els.bottomPlayerStrip.classList.toggle("active-turn", state.flipped ? !isWhiteTurn : isWhiteTurn);
        }

        if (!state.flipped) {
            if (els.topPieceBadge) els.topPieceBadge.className = "chess-piece-indicator black-piece";
            if (els.topPlayerStatus) els.topPlayerStatus.textContent = "Siyah Taşlar";
            if (els.bottomPieceBadge) els.bottomPieceBadge.className = "chess-piece-indicator white-piece";
            if (els.bottomPlayerStatus) els.bottomPlayerStatus.textContent = "Beyaz Taşlar";
        } else {
            if (els.topPieceBadge) els.topPieceBadge.className = "chess-piece-indicator white-piece";
            if (els.topPlayerStatus) els.topPlayerStatus.textContent = "Beyaz Taşlar";
            if (els.bottomPieceBadge) els.bottomPieceBadge.className = "chess-piece-indicator black-piece";
            if (els.bottomPlayerStatus) els.bottomPlayerStatus.textContent = "Siyah Taşlar";
        }
    }

    function renderMoveHistory() {
        if (!els.moveList || !els.moveCountBadge) return;
        const totalMoves = state.history.length;
        els.moveCountBadge.textContent = `${totalMoves} Hamle`;

        if (totalMoves === 0) {
            els.moveList.innerHTML = '<div class="chess-empty-moves">Henüz hamle yapılmadı.</div>';
            return;
        }

        els.moveList.innerHTML = "";
        for (let i = 0; i < totalMoves; i += 2) {
            const row = document.createElement("div");
            row.className = "chess-move-row";

            const numSpan = document.createElement("span");
            numSpan.className = "chess-move-num";
            numSpan.textContent = `${Math.floor(i / 2) + 1}.`;

            const whiteMoveSpan = document.createElement("span");
            whiteMoveSpan.className = "chess-move-san";
            whiteMoveSpan.textContent = state.history[i] ? state.history[i].notation : "";

            const blackMoveSpan = document.createElement("span");
            blackMoveSpan.className = "chess-move-san";
            blackMoveSpan.textContent = state.history[i + 1] ? state.history[i + 1].notation : "";

            row.appendChild(numSpan);
            row.appendChild(whiteMoveSpan);
            row.appendChild(blackMoveSpan);
            els.moveList.appendChild(row);
        }

        els.moveList.scrollTop = els.moveList.scrollHeight;
    }

    function renderStatus() {
        if (els.turnStatusText) {
            els.turnStatusText.textContent = state.turn === "w" ? "Sıra: Beyaz" : "Sıra: Siyah";
        }
        if (els.turnDot) {
            els.turnDot.className = `chess-turn-dot ${state.turn === "w" ? "white-turn" : "black-turn"}`;
        }
        if (els.gameInfoBanner) {
            els.gameInfoBanner.textContent =
                state.statusText || "Taşa tıklayıp hedef kareyi seçerek hamleni yapabilirsin.";
        }
    }

    function renderAll() {
        renderBoard();
        renderCapturedPieces();
        renderPlayerStrips();
        renderMoveHistory();
        renderStatus();
    }

    function bindEvents() {
        if (els.newGameBtn) {
            els.newGameBtn.addEventListener("click", resetGame);
        }

        if (els.flipBoardBtn) {
            els.flipBoardBtn.addEventListener("click", () => {
                state.flipped = !state.flipped;
                renderAll();
            });
        }

        if (els.undoMoveBtn) {
            els.undoMoveBtn.addEventListener("click", undoLastMove);
        }

        if (els.joinRoomBtn && els.roomInput) {
            els.joinRoomBtn.addEventListener("click", () => {
                const code = els.roomInput.value.trim().toUpperCase();
                if (!code) {
                    state.statusText = "Lütfen geçerli bir masa kodu gir.";
                    renderStatus();
                    return;
                }
                state.roomCode = code;
                state.statusText = `Masa kodu aktif: ${code} (Yerel masa modu hazır).`;
                renderStatus();
            });
        }

        if (els.promotionChoices) {
            els.promotionChoices.querySelectorAll(".chess-promo-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    if (!state.pendingPromotion) return;
                    const chosenType = btn.getAttribute("data-piece") || "q";
                    const chosenMove =
                        state.pendingPromotion.moves.find((m) => m.promotion === chosenType) ||
                        state.pendingPromotion.moves[0];
                    if (chosenMove) {
                        commitMove(chosenMove);
                    }
                });
            });
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        bindEvents();
        resetGame();
    });
})();
