import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceKey: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracy: { type: Number, default: null },
    heading: { type: Number, default: null },
    speed: { type: Number, default: null },
    source: { type: String, enum: ['web', 'movil'], default: 'web' },
    lastSeen: { type: Date, required: true },
    insideGeofences: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Geofence' }]
  },
  { timestamps: true }
);

deviceSchema.index({ lastSeen: -1 });
deviceSchema.set('toJSON', { versionKey: false });

export const Device = mongoose.model('Device', deviceSchema);
