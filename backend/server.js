const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

mongoose.connect('mongodb://127.0.0.1:27017/messaging-app')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error', err));

app.get('/api/messages', async (req, res) => {
  try {
    const msgs = await Message.find({ room: 'general' }).sort({ timestamp: 1 });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: 'DB error' });
  }
});

const io = new Server(server, {
  cors: { origin: 'http://localhost:3000' }
});

const users = new Set();

io.on('connection', socket => {
  socket.on('join', username => {
    socket.username = username;
    users.add(username);
    io.emit('users_update', [...users]);
  });

  socket.on('send_message', async data => {
    const msg = new Message(data);
    await msg.save();
    io.emit('receive_message', msg);
  });

  socket.on('typing', data => {
    socket.broadcast.emit('user_typing', data);
  });

  socket.on('disconnect', () => {
    if (socket.username) {
      users.delete(socket.username);
      io.emit('users_update', [...users]);
    }
  });
});

server.listen(5000, () =>
  console.log('🚀 Backend running on port 5000')
);
