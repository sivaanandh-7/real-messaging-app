import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import './App.css';

const SOCKET_URL = 'http://localhost:5000';
const API_URL = 'http://localhost:5000';

function App() {
  const [socket, setSocket] = useState(null);
  const [username, setUsername] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [activeUsers, setActiveUsers] = useState([]);
  const [typingUser, setTypingUser] = useState('');
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    const newSocket = io(SOCKET_URL);
    setSocket(newSocket);
    return () => newSocket.close();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on('receive_message', (message) => {
      setMessages((prev) => [...prev, message]);
    });

    socket.on('users_update', (users) => {
      setActiveUsers(users);
    });

    socket.on('user_joined', (user) => {
      setMessages((prev) => [
        ...prev,
        {
          _id: Date.now(),
          content: `${user} joined the chat`,
          username: 'System',
          timestamp: new Date().toISOString()
        }
      ]);
    });

    socket.on('user_left', (user) => {
      setMessages((prev) => [
        ...prev,
        {
          _id: Date.now(),
          content: `${user} left the chat`,
          username: 'System',
          timestamp: new Date().toISOString()
        }
      ]);
    });

    socket.on('user_typing', (data) => {
      setTypingUser(data.username);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        setTypingUser('');
      }, 2000);
    });

    return () => {
      socket.off('receive_message');
      socket.off('users_update');
      socket.off('user_joined');
      socket.off('user_left');
      socket.off('user_typing');
    };
  }, [socket]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const joinChat = async () => {
    if (!username.trim() || !socket) return;

    socket.emit('join', username);
    setIsJoined(true);

    try {
      const response = await axios.get(`${API_URL}/api/messages?room=general`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    }
  };

  const sendMessage = () => {
    if (!newMessage.trim() || !socket) return;

    socket.emit('send_message', {
      username,
      content: newMessage,
      room: 'general'
    });
    setNewMessage('');
  };

  const handleTyping = () => {
    if (socket && username) {
      socket.emit('typing', { username });
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (!isJoined) {
    return (
      <div className="login-container">
        <div className="login-box">
          <h1>Welcome to ChatApp</h1>
          <input
            type="text"
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && joinChat()}
          />
          <button onClick={joinChat}>Join Chat</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="sidebar">
        <h2>Online Users ({activeUsers.length})</h2>
        <div className="users-list">
          {activeUsers.map((user, index) => (
            <div key={index} className="user-item">
              <span className="status-dot" />
              {user}
            </div>
          ))}
        </div>
      </div>

      <div className="chat-container">
        <div className="chat-header">
          <h2>General Chat</h2>
          <span className="current-user">Logged in as: {username}</span>
        </div>

        <div className="messages-container">
          {messages.map((msg) => (
            <div
              key={msg._id}
              className={`message ${
                msg.username === username ? 'own-message' : ''
              } ${msg.username === 'System' ? 'system-message' : ''}`}
            >
              {msg.username !== 'System' && (
                <div className="message-header">
                  <span className="message-username">{msg.username}</span>
                  <span className="message-time">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
              )}
              <div className="message-content">{msg.content}</div>
            </div>
          ))}
          {typingUser && (
            <div className="typing-indicator">{typingUser} is typing...</div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="message-input-container">
          <input
            type="text"
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTyping();
            }}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          />
          <button onClick={sendMessage}>Send</button>
        </div>
      </div>
    </div>
  );
}

export default App;
