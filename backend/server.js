import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { createServer } from 'http'; 
import { Server } from 'socket.io';

import adminRoutes from './routes/admin.js';
import supervisorRoutes from './routes/supervisor.js';
import internRoutes from './routes/internRoutes.js';
import internshipRoutes from './routes/internship.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import notificationRoutes from './routes/notificationRoutes.js';
import messageRoutes from './routes/messages.js';
import availabilityRoutes from './routes/availability.js';
import resourceRoutes from './routes/resources.js';
import passwordResetRouter from './routes/passwordReset.js';
import inspoRouter from './routes/inspo.js';

const app = express();

// 1. Create HTTP server instead of using express directly
const httpServer = createServer(app);

// 2. Configure Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  },
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
    skipMiddlewares: true
  }
});

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Database connection with modern options
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Middleware
app.use(express.json());

// Routes with proper security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

// Route groups
app.use('/api/auth', authRoutes);
app.use('/api/supervisor', supervisorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/interns', internRoutes);
app.use('/api/internships', internshipRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', messageRoutes);
app.use('/api/availability', availabilityRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/uploads', express.static('uploads'));
app.use('/resources', express.static('uploads/resources'));
app.use('/api', passwordResetRouter);
app.use('/api/inspo', inspoRouter);


// 3. Socket.IO Connection Handler
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Join user-specific room
  socket.on('join-user-room', (userId) => {
    socket.join(userId);
    console.log(`User ${userId} joined their room`);
  });

  // Handle message events
  socket.on('message-sent', (message) => {
    // Broadcast to internship room and recipient
    socket.to(message.internship.toString()).emit('new-message', message);
    if (message.recipient) {
      socket.to(message.recipient.toString()).emit('new-message', message);
    }
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// 4. Make io accessible in routes
app.set('socketio', io);
// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    dbStatus: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

app.get('/api/admin/test', (req, res) => {
  res.json({ message: "Admin route works!" });
});

// Error handling middleware 
app.use((err, req, res, next) => {
  console.error('[ERROR]', new Date().toISOString(), err);
  res.status(err.statusCode || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Server error' : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// 404 handler 
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});


const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  console.log(`Socket.IO ready at ws://localhost:${PORT}`);
});
