// server.js - CommonJS, serves frontend and Socket.IO backend with room codes
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const sudoku = require('./sudoku.js');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname,'public')));
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'public','index.html')));

// simple room code generator: 6 uppercase letters
function makeRoomCode() {
  return crypto.randomBytes(3).toString('base64').replace(/[^A-Z]/g,'A').slice(0,6);
}

const rooms = {}; // roomId -> { id, difficulty, full, puzzle, board, players, chat, created }

io.on('connection', socket => {
  console.log('conn', socket.id);

  socket.on('listRooms', ()=>{
    const list = Object.values(rooms).map(r => ({ id: r.id, players: Object.keys(r.players).length, difficulty: r.difficulty }));
    socket.emit('roomsList', list);
  });

  socket.on('createRoom', ({ roomId, difficulty='medium', name }) => {
    const id = (roomId && String(roomId).trim()) || makeRoomCode();
    if (rooms[id]) return socket.emit('errorMsg','Room already exists');
    const { full, puzzle } = sudoku.makePuzzle(difficulty);
    rooms[id] = { id, difficulty, full, puzzle, board: puzzle.map(r=>r.slice()), players: {}, chat: [], created: Date.now() };
    socket.emit('roomCreated', { id });
  });

  socket.on('join', ({ roomId, name }) => {
    if (!rooms[roomId]) return socket.emit('errorMsg','Room not found');
    socket.join(roomId);
    const colors = ['#e54b4b','#4b9be5','#4be59a','#e5d54b','#a64be5','#e58b4b'];
    const color = colors[Object.keys(rooms[roomId].players).length % colors.length];
    rooms[roomId].players[socket.id] = { name: name||'Anon', color, score:0, startTs: Date.now() };
    socket.emit('init', { room: rooms[roomId], yourId: socket.id });
    io.to(roomId).emit('presence', Object.values(rooms[roomId].players));
  });

  socket.on('place', ({ roomId, r, c, v }) => {
    const room = rooms[roomId];
    if (!room) return;
    r = Number(r); c = Number(c);
    if (v === '' || v === null) {
      room.board[r][c] = 0;
      io.to(roomId).emit('update', { r,c,v:0 });
      return;
    }
    v = Number(v);
    if (room.puzzle[r][c] !== 0) {
      return socket.emit('invalid',{r,c,reason:'immutable'});
    }
    if (!sudoku.isMoveLegal(room.board, r, c, v)) {
      return socket.emit('invalid',{r,c,reason:'conflict'});
    }
    room.board[r][c] = v;
    const player = room.players[socket.id];
    if (room.full[r][c] === v) {
      player.score = (player.score||0) + 10;
    } else {
      player.score = (player.score||0) - 2;
    }
    io.to(roomId).emit('update', { r,c,v });
    io.to(roomId).emit('scoreboard', Object.values(room.players).map(p=>({name:p.name,color:p.color,score:p.score})));

    let done = true;
    for (let i=0;i<9;i++) for (let j=0;j<9;j++) if (room.board[i][j] === 0) done = false;
    if (done) io.to(roomId).emit('gameComplete', { scores: Object.values(room.players) });
  });

  socket.on('chat', ({ roomId, msg }) => {
    if (!rooms[roomId]) return;
    const p = rooms[roomId].players[socket.id] || { name: 'Anon' };
    const entry = { name: p.name, msg, ts: Date.now() };
    rooms[roomId].chat.push(entry);
    if (rooms[roomId].chat.length > 200) rooms[roomId].chat.shift();
    io.to(roomId).emit('chat', entry);
  });

  socket.on('newPuzzle', ({ roomId, difficulty='medium' }) => {
    if (!rooms[roomId]) return;
    const { full, puzzle } = sudoku.makePuzzle(difficulty);
    rooms[roomId].full = full; rooms[roomId].puzzle = puzzle; rooms[roomId].board = puzzle.map(r=>r.slice());
    Object.values(rooms[roomId].players).forEach(p=>{ p.score = 0; p.startTs = Date.now(); });
    io.to(roomId).emit('init', { room: rooms[roomId] });
  });

  socket.on('disconnecting', () => {
    for (const roomId of socket.rooms) {
      if (!rooms[roomId]) continue;
      delete rooms[roomId].players[socket.id];
      io.to(roomId).emit('presence', Object.values(rooms[roomId].players));
    }
  });

});

const PORT = process.env.PORT || 3000;
server.listen(PORT, ()=> console.log('listening', PORT));
