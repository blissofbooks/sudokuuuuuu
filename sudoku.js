// sudoku.js - CommonJS version
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
function valid(board, r, c, v) {
  for (let i = 0; i < 9; i++) if (board[r][i] === v) return false;
  for (let i = 0; i < 9; i++) if (board[i][c] === v) return false;
  const br = Math.floor(r/3)*3, bc = Math.floor(c/3)*3;
  for (let i = br; i < br+3; i++) for (let j = bc; j < bc+3; j++) if (board[i][j] === v) return false;
  return true;
}
function solve(board) {
  for (let r=0;r<9;r++) for (let c=0;c<9;c++) if (board[r][c] === 0) {
    for (let v=1; v<=9; v++) {
      if (valid(board,r,c,v)) {
        board[r][c] = v;
        if (solve(board)) return true;
        board[r][c] = 0;
      }
    }
    return false;
  }
  return true;
}
function generateFullBoard() {
  const board = Array.from({length:9}, ()=>Array(9).fill(0));
  const nums = [1,2,3,4,5,6,7,8,9];
  for (let k=0;k<9;k+=3) {
    shuffle(nums);
    for (let i=0;i<3;i++) for (let j=0;j<3;j++) board[k+i][k+j] = nums[i*3+j];
  }
  solve(board);
  return board;
}
function makePuzzle(difficulty='medium') {
  const full = generateFullBoard();
  const puzzle = full.map(row=>row.slice());
  let removals = {easy:30, medium:40, hard:50}[difficulty] || 40;
  while (removals>0) {
    const r = Math.floor(Math.random()*9);
    const c = Math.floor(Math.random()*9);
    if (puzzle[r][c] !== 0) {
      puzzle[r][c] = 0;
      removals--;
    }
  }
  return { full, puzzle };
}
function isMoveLegal(currentBoard, r, c, v) {
  if (v < 1 || v > 9) return false;
  for (let i=0;i<9;i++) if (currentBoard[r][i] === v && i !== c) return false;
  for (let i=0;i<9;i++) if (currentBoard[i][c] === v && i !== r) return false;
  const br = Math.floor(r/3)*3, bc = Math.floor(c/3)*3;
  for (let i=br;i<br+3;i++) for (let j=bc;j<bc+3;j++) if (!(i===r && j===c) && currentBoard[i][j] === v) return false;
  return true;
}
module.exports = { generateFullBoard, makePuzzle, isMoveLegal };
