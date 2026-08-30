import { io } from 'socket.io-client';
import { API_BASE_URL } from './api';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socket;
}

export function subscribeToExecution(executionId) {
  const s = getSocket();
  s.emit('subscribe:execution', executionId);
  return () => s.emit('unsubscribe:execution', executionId);
}

export function subscribeToUser(userId) {
  const s = getSocket();
  if (userId) s.emit('subscribe:user', userId);
}
