import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { auth } from '@/lib/api';

const SocketContext = createContext({
  connected: false,
  subscribe: () => () => {},
});

const SOCKET_URL = (process.env.REACT_APP_BACKEND_URL || 'http://127.0.0.1:5000').replace(/\/api\/?$/, '');
const SOCKET_PATH = '/api/socket.io';

// Map backend sync entities to @tanstack/react-query keys
const ENTITY_QUERY_KEYS = {
  DISPATCH: [
    ['dispatch-requests'],
    ['dispatch-detail'],
    ['wh-dispatch-pending'],
    ['wh-dispatch-recent'],
    ['inventory'],
    ['wh-inv-count'],
  ],
  INVENTORY: [
    ['inventory'],
    ['inventory-history'],
    ['customer-available-stock'],
    ['wh-inv-count'],
  ],
  INVOICE: [
    ['invoices'],
    ['wh-inv-unpaid'],
    ['platform-invoices'],
    ['admin', 'platform-invoices-summary'],
  ],
  NOTIFICATION: [
    ['notifications'],
  ],
};

export function SocketProvider({ children }) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [token, setToken] = useState(() => auth.getAccessToken());
  const listenersRef = useRef(new Set());
  const socketRef = useRef(null);
  const lastFocusSyncRef = useRef(0);

  // Stay in sync with login / logout / token refresh events from api.js
  useEffect(() => {
    const syncToken = () => setToken(auth.getAccessToken());
    window.addEventListener('wms:auth-changed', syncToken);
    return () => window.removeEventListener('wms:auth-changed', syncToken);
  }, []);

  // Connect Socket.IO whenever authenticated
  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return;
    }

    const socket = io(SOCKET_URL, {
      path: SOCKET_PATH,
      auth: { token },
      transports: ['websocket', 'polling'],
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
    });

    socket.on('connect', () => {
      setConnected(true);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] connect_error:', err?.message || err);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('sync:event', (payload) => {
      const keysToInvalidate = ENTITY_QUERY_KEYS[payload?.entity] || [];
      keysToInvalidate.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey });
      });

      listenersRef.current.forEach((cb) => {
        try {
          cb(payload);
        } catch (err) {
          console.error('[Socket] listener error:', err);
        }
      });
    });

    socketRef.current = socket;

    return () => {
      socket.off();
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [token, queryClient]);

  // Refresh active queries when returning to the browser tab (throttled to 10s)
  useEffect(() => {
    if (!token) return;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 10000) return;
      lastFocusSyncRef.current = now;
      queryClient.invalidateQueries({ refetchType: 'active' });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [token, queryClient]);

  const subscribe = (callback) => {
    listenersRef.current.add(callback);
    return () => listenersRef.current.delete(callback);
  };

  return (
    <SocketContext.Provider value={{ connected, subscribe }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}