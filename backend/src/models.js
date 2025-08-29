const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema(
    {
        roomId: { type: String, required: true, unique: true, index: true },
        content: { type: String, default: '' },
        language: { type: String, default: 'javascript' },
        createdBy: { type: String, required: true },
    },
    { timestamps: true }
);

const UserSchema = new mongoose.Schema(
    {
        roomId: { type: String, required: true, index: true },
        username: { type: String, required: true },
        isAdmin: { type: Boolean, default: false },
        canEdit: { type: Boolean, default: true },
        lastSeen: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

// Compound index to ensure unique username per room
UserSchema.index({ roomId: 1, username: 1 }, { unique: true });

const RoomSchema = new mongoose.Schema(
    {
        roomId: { type: String, required: true, unique: true, index: true },
        admin: { type: String, required: true },
        settings: {
            allowUserEdits: { type: Boolean, default: true },
            requirePermission: { type: Boolean, default: false },
            maxUsers: { type: Number, default: 50 },
        },
        createdAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

const DocumentModel = mongoose.model('Document', DocumentSchema);
const UserModel = mongoose.model('User', UserSchema);
const RoomModel = mongoose.model('Room', RoomSchema);

module.exports = { DocumentModel, UserModel, RoomModel };



