const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');

let io = null;

function initSocket(httpServer, corsOrigins) {
  io = new Server(httpServer, {
    path: '/api/socket.io',
    cors: {
      origin: corsOrigins || '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use((socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

      if (!rawToken) {
        return next(new Error('UNAUTHORIZED: Missing token'));
      }

      const decoded = verifyAccessToken(rawToken);
      socket.user = decoded;
      return next();
    } catch (err) {
      return next(new Error(`UNAUTHORIZED: ${err.message || 'Invalid token'}`));
    }
  });

  io.on('connection', (socket) => {
    const { sub, role, warehouseId, customerId } = socket.user || {};

    if (sub) socket.join(`user:${sub}`);
    if (role === 'SUPER_ADMIN') socket.join('super_admin');
    if (warehouseId) socket.join(`warehouse:${warehouseId}`);
    if (customerId) socket.join(`customer:${customerId}`);

    console.log(
      `[socket] connected id=${socket.id} role=${role} warehouse=${warehouseId || '-'} customer=${customerId || '-'}`
    );

    socket.on('disconnect', (reason) => {
      console.log(`[socket] disconnected id=${socket.id} reason=${reason}`);
    });
  });

  return io;
}

function emitSyncEvent({
  warehouseId = null,
  customerId = null,
  entity,    // 'DISPATCH' | 'INVENTORY' | 'INVOICE' | 'NOTIFICATION'
  action,    // 'CREATED' | 'UPDATED' | 'ADJUSTED' | 'DELETED' | 'APPROVED' | 'REJECTED' | 'DISPATCHED' | 'CANCELLED' | 'PAID'
  recordId = null,
  updatedAt = new Date().toISOString(),
}) {
  if (!io) return;

  const payload = {
    entity,
    action,
    recordId,
    updatedAt,
  };

  io.to('super_admin').emit('sync:event', payload);

  if (warehouseId) {
    io.to(`warehouse:${warehouseId}`).emit('sync:event', payload);
  }

  if (customerId) {
    io.to(`customer:${customerId}`).emit('sync:event', payload);
  }
}

module.exports = {
  initSocket,
  emitSyncEvent,
};