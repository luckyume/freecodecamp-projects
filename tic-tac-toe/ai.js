'use strict';

/*
 * Tic Tac Toe rules and the computer player, kept separate from the page code.
 *
 * A board is an array of 9 cells, index 0 = top-left and 8 = bottom-right,
 * each holding 'X', 'O' or null.
 */
const TicTacToe = (() => {
  const LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
    [0, 4, 8], [2, 4, 6]             // diagonals
  ];

  const opponentOf = (mark) => (mark === 'X' ? 'O' : 'X');
  const pickRandom = (items) => items[Math.floor(Math.random() * items.length)];

  function findWinner(board) {
    for (const line of LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { mark: board[a], line };
      }
    }
    return null;
  }

  function emptyCells(board) {
    const cells = [];
    board.forEach((cell, index) => {
      if (!cell) cells.push(index);
    });
    return cells;
  }

  // Minimax: how good is this position for `me` if both sides play perfectly?
  // `depth` makes a quick win worth more than a slow one (and a slow loss less bad).
  function evaluate(board, toMove, me, depth) {
    const winner = findWinner(board);
    if (winner) return winner.mark === me ? 10 - depth : depth - 10;

    const free = emptyCells(board);
    if (free.length === 0) return 0; // draw

    const outcomes = free.map((index) => {
      board[index] = toMove;
      const outcome = evaluate(board, opponentOf(toMove), me, depth + 1);
      board[index] = null;
      return outcome;
    });
    return toMove === me ? Math.max(...outcomes) : Math.min(...outcomes);
  }

  // The strongest move for `me`; ties are broken at random so games vary.
  function bestMove(board, me) {
    const free = emptyCells(board);
    // Every first move draws with perfect play, so open in a corner or the centre.
    if (free.length === board.length) return pickRandom([0, 2, 4, 6, 8]);

    let bestScore = -Infinity;
    let choices = [];
    for (const index of free) {
      const trial = board.slice();
      trial[index] = me;
      const score = evaluate(trial, opponentOf(me), me, 1);
      if (score > bestScore) {
        bestScore = score;
        choices = [index];
      } else if (score === bestScore) {
        choices.push(index);
      }
    }
    return pickRandom(choices);
  }

  function randomMove(board) {
    return pickRandom(emptyCells(board));
  }

  return { LINES, opponentOf, findWinner, emptyCells, bestMove, randomMove };
})();
