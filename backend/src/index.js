const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const { DocumentModel, UserModel, RoomModel } = require('./models');
const apiRoutes = require('./routes');

const app = express();
app.use(express.json());

const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: clientOrigin, credentials: true }));

app.use('/api', apiRoutes);

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: clientOrigin,
        methods: ['GET', 'POST'],
        credentials: true,
    },
});

// Map of socket.id -> { roomId, username, isAdmin, canEdit }
const socketToClientInfo = new Map();

// Map of roomId -> { admin: socketId, users: [socketId], permissions: {} }
const roomAdmins = new Map();

io.on('connection', async (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('register-user', async ({ roomId, username, isAdmin = false }) => {
        try {
            if (!roomId || !username) {
                socket.emit('registration-error', { message: 'Room ID and username are required' });
                return;
            }

            // Check if room exists, create if it doesn't
            let room = await RoomModel.findOne({ roomId });
            if (!room) {
                room = await RoomModel.create({
                    roomId,
                    admin: username,
                    createdAt: new Date(),
                    settings: { allowUserEdits: true }
                });
                isAdmin = true; // First user becomes admin
            }

            // Check if username is already taken in this room
            const existingUser = await UserModel.findOne({ roomId, username });
            if (existingUser && !isAdmin) {
                socket.emit('registration-error', { message: 'Username already taken in this room' });
                return;
            }

            // Create or update user
            const user = await UserModel.findOneAndUpdate(
                { roomId, username },
                {
                    roomId,
                    username,
                    isAdmin,
                    lastSeen: new Date(),
                    canEdit: room.settings.allowUserEdits || isAdmin
                },
                { upsert: true, new: true }
            );

            // Join the room
            socket.join(roomId);
            socketToClientInfo.set(socket.id, {
                roomId,
                username,
                isAdmin: user.isAdmin,
                canEdit: user.canEdit
            });

            // Update room admin if this is the first user
            if (user.isAdmin && !roomAdmins.has(roomId)) {
                roomAdmins.set(roomId, {
                    admin: socket.id,
                    users: [socket.id],
                    permissions: {}
                });
            } else if (roomAdmins.has(roomId)) {
                roomAdmins.get(roomId).users.push(socket.id);
            }

            // Load or create the document
            let doc = await DocumentModel.findOne({ roomId });
            if (!doc) {
                doc = await DocumentModel.create({
                    roomId,
                    content: '',
                    language: 'javascript',
                    createdBy: username
                });
            }

            // Send registration success and initial data
            socket.emit('registration-success', {
                username: user.username,
                isAdmin: user.isAdmin,
                canEdit: user.canEdit,
                roomSettings: room.settings
            });

            socket.emit('content-init', {
                content: doc.content || '',
                language: doc.language || 'javascript',
                readOnly: !user.canEdit
            });

            // Notify others about new user
            socket.to(roomId).emit('user-joined', {
                username: user.username,
                id: socket.id,
                isAdmin: user.isAdmin,
                timestamp: new Date().toISOString()
            });

            // Update presence count
            const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
            io.to(roomId).emit('presence', {
                count: clients.length,
                clients,
                roomInfo: {
                    admin: room.admin,
                    allowUserEdits: room.settings.allowUserEdits
                }
            });

            console.log(`${username} ${isAdmin ? '(ADMIN)' : ''} joined room ${roomId}`);
        } catch (error) {
            console.error('Error registering user:', error);
            socket.emit('registration-error', { message: 'Registration failed' });
        }
    });

    socket.on('request-edit-permission', async ({ roomId, username }) => {
        try {
            const room = roomAdmins.get(roomId);
            if (!room) {
                socket.emit('permission-error', { message: 'Room not found' });
                return;
            }

            // Notify admin about permission request
            const adminSocket = io.sockets.sockets.get(room.admin);
            if (adminSocket) {
                adminSocket.emit('edit-permission-request', {
                    username,
                    userId: socket.id,
                    timestamp: new Date().toISOString()
                });
            }
        } catch (error) {
            console.error('Error requesting edit permission:', error);
        }
    });

    socket.on('grant-edit-permission', async ({ roomId, username, canEdit }) => {
        try {
            // Update user permissions in database
            await UserModel.findOneAndUpdate(
                { roomId, username },
                { canEdit, updatedAt: new Date() }
            );

            // Update socket info
            const userSocket = Array.from(io.sockets.sockets.values())
                .find(s => socketToClientInfo.get(s.id)?.username === username);

            if (userSocket) {
                socketToClientInfo.get(userSocket.id).canEdit = canEdit;
                userSocket.emit('permission-updated', { canEdit });

                if (canEdit) {
                    userSocket.emit('content-init', {
                        content: '',
                        language: 'javascript',
                        readOnly: false
                    });
                }
            }

            // Notify all users in room about permission change
            io.to(roomId).emit('user-permission-changed', {
                username,
                canEdit,
                updatedBy: socketToClientInfo.get(socket.id)?.username,
                timestamp: new Date().toISOString()
            });

            console.log(`${username} edit permission ${canEdit ? 'granted' : 'revoked'} by admin`);
        } catch (error) {
            console.error('Error updating edit permission:', error);
        }
    });

    socket.on('content-change', async ({ roomId, content, language, cursorPosition }) => {
        try {
            const userInfo = socketToClientInfo.get(socket.id);
            if (!userInfo || !userInfo.canEdit) {
                socket.emit('permission-error', { message: 'You do not have permission to edit' });
                return;
            }

            // Broadcast to others with additional metadata
            socket.to(roomId).emit('content-update', {
                content,
                language,
                cursorPosition,
                updatedBy: userInfo.username,
                timestamp: new Date().toISOString()
            });

            // Persist to database
            await DocumentModel.findOneAndUpdate(
                { roomId },
                { content, language, updatedAt: new Date() },
                { upsert: true }
            );
        } catch (error) {
            console.error('Error saving content:', error);
        }
    });

    socket.on('language-change', ({ roomId, language }) => {
        const userInfo = socketToClientInfo.get(socket.id);
        if (!userInfo || !userInfo.canEdit) {
            socket.emit('permission-error', { message: 'You do not have permission to edit' });
            return;
        }

        // Broadcast language change to other users
        socket.to(roomId).emit('language-change', {
            language,
            updatedBy: userInfo.username,
            timestamp: new Date().toISOString()
        });

        // Update database
        DocumentModel.findOneAndUpdate(
            { roomId },
            { language, updatedAt: new Date() },
            { upsert: true }
        );
    });

    socket.on('code-execution', ({ roomId, code, language, result, output }) => {
        const userInfo = socketToClientInfo.get(socket.id);
        if (!userInfo || !userInfo.canEdit) {
            socket.emit('permission-error', { message: 'You do not have permission to execute code' });
            return;
        }

        // Broadcast code execution result to other users
        socket.to(roomId).emit('code-execution', {
            code,
            language,
            result,
            output,
            executedBy: userInfo.username,
            timestamp: new Date().toISOString()
        });
    });

    socket.on('update-room-settings', async ({ roomId, settings }) => {
        try {
            const userInfo = socketToClientInfo.get(socket.id);
            if (!userInfo || !userInfo.isAdmin) {
                socket.emit('permission-error', { message: 'Only admins can update room settings' });
                return;
            }

            // Update room settings in database
            await RoomModel.findOneAndUpdate(
                { roomId },
                { settings, updatedAt: new Date() }
            );

            // Update permissions for all users if allowUserEdits changed
            if (settings.allowUserEdits !== undefined) {
                await UserModel.updateMany(
                    { roomId, isAdmin: false },
                    { canEdit: settings.allowUserEdits }
                );

                // Update socket info for all non-admin users
                const roomSockets = await io.in(roomId).fetchSockets();
                roomSockets.forEach(roomSocket => {
                    const socketInfo = socketToClientInfo.get(roomSocket.id);
                    if (socketInfo && !socketInfo.isAdmin) {
                        socketInfo.canEdit = settings.allowUserEdits;
                        roomSocket.emit('permission-updated', { canEdit: settings.allowUserEdits });
                    }
                });
            }

            // Notify all users about settings change
            io.to(roomId).emit('room-settings-updated', {
                settings,
                updatedBy: userInfo.username,
                timestamp: new Date().toISOString()
            });

            console.log(`Room settings updated by ${userInfo.username} in ${roomId}`);
        } catch (error) {
            console.error('Error updating room settings:', error);
        }
    });

    socket.on('leave-room', async () => {
        try {
            const userInfo = socketToClientInfo.get(socket.id);
            if (!userInfo) return;

            const { roomId, username } = userInfo;

            // Remove from room admin tracking
            if (roomAdmins.has(roomId)) {
                const room = roomAdmins.get(roomId);
                room.users = room.users.filter(id => id !== socket.id);

                // If admin left, transfer admin to next user or close room
                if (room.admin === socket.id && room.users.length > 0) {
                    const newAdminId = room.users[0];
                    const newAdminInfo = socketToClientInfo.get(newAdminId);
                    if (newAdminInfo) {
                        room.admin = newAdminId;

                        // Update database
                        await UserModel.findOneAndUpdate(
                            { roomId, username: newAdminInfo.username },
                            { isAdmin: true }
                        );
                        await RoomModel.findOneAndUpdate(
                            { roomId },
                            { admin: newAdminInfo.username }
                        );

                        // Notify new admin
                        const newAdminSocket = io.sockets.sockets.get(newAdminId);
                        if (newAdminSocket) {
                            newAdminSocket.emit('admin-transferred', {
                                message: 'You are now the admin of this room'
                            });
                        }

                        console.log(`Admin transferred to ${newAdminInfo.username} in room ${roomId}`);
                    }
                } else if (room.users.length === 0) {
                    roomAdmins.delete(roomId);
                }
            }

            // Notify other users
            socket.to(roomId).emit('user-left', {
                username,
                id: socket.id,
                timestamp: new Date().toISOString()
            });

            // Update presence count
            const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
            io.to(roomId).emit('presence', {
                count: clients.length,
                clients
            });

            // Update user's last seen
            await UserModel.findOneAndUpdate(
                { roomId, username },
                { lastSeen: new Date() }
            );

            // Leave the room
            socket.leave(roomId);
            socketToClientInfo.delete(socket.id);

            // Send leave confirmation
            socket.emit('left-room', { message: 'Successfully left the room' });

            console.log(`${username} left room ${roomId}`);
        } catch (error) {
            console.error('Error handling leave room:', error);
        }
    });

    socket.on('send-message', ({ roomId, message, messageType = 'chat' }) => {
        try {
            const userInfo = socketToClientInfo.get(socket.id);
            if (!userInfo) return;

            const chatMessage = {
                id: Date.now().toString(),
                username: userInfo.username,
                message,
                messageType,
                timestamp: new Date().toISOString(),
                isAdmin: userInfo.isAdmin
            };

            // Broadcast message to all users in the room
            io.to(roomId).emit('new-message', chatMessage);

            console.log(`Message sent by ${userInfo.username} in room ${roomId}`);
        } catch (error) {
            console.error('Error sending message:', error);
        }
    });

    socket.on('disconnect', async () => {
        try {
            const userInfo = socketToClientInfo.get(socket.id);
            if (userInfo) {
                const { roomId, username } = userInfo;

                // Remove from room admin tracking
                if (roomAdmins.has(roomId)) {
                    const room = roomAdmins.get(roomId);
                    room.users = room.users.filter(id => id !== socket.id);

                    // If admin left, transfer admin to next user or close room
                    if (room.admin === socket.id && room.users.length > 0) {
                        const newAdminId = room.users[0];
                        const newAdminInfo = socketToClientInfo.get(newAdminId);
                        if (newAdminInfo) {
                            room.admin = newAdminId;

                            // Update database
                            await UserModel.findOneAndUpdate(
                                { roomId, username: newAdminInfo.username },
                                { isAdmin: true }
                            );
                            await RoomModel.findOneAndUpdate(
                                { roomId },
                                { admin: newAdminInfo.username }
                            );

                            // Notify new admin
                            const newAdminSocket = io.sockets.sockets.get(newAdminId);
                            if (newAdminSocket) {
                                newAdminSocket.emit('admin-transferred', {
                                    message: 'You are now the admin of this room'
                                });
                            }

                            console.log(`Admin transferred to ${newAdminInfo.username} in room ${roomId}`);
                        }
                    } else if (room.users.length === 0) {
                        roomAdmins.delete(roomId);
                    }
                }

                // Notify other users
                socket.to(roomId).emit('user-left', {
                    username,
                    id: socket.id,
                    timestamp: new Date().toISOString()
                });

                // Update presence count
                const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);
                io.to(roomId).emit('presence', {
                    count: clients.length,
                    clients
                });

                // Update user's last seen
                await UserModel.findOneAndUpdate(
                    { roomId, username },
                    { lastSeen: new Date() }
                );

                socketToClientInfo.delete(socket.id);
                console.log(`${username} left room ${roomId}`);
            }
        } catch (error) {
            console.error('Error handling disconnect:', error);
        }
        console.log('Client disconnected:', socket.id);
    });
});

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/collab_editor';

async function start() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(MONGO_URI, {
            dbName: 'collab_editor'
        });
        console.log('✅ Connected to MongoDB successfully!');

        server.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
            console.log(`📡 WebSocket server ready for connections`);
            console.log(`🌐 CORS enabled for: ${clientOrigin}`);
        });
    } catch (err) {
        console.error('❌ Failed to start server:', err.message);
        console.error('🔍 Check your MongoDB connection string and network connection');
        process.exit(1);
    }
}

start();
