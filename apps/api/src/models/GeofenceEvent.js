import mongoose from 'mongoose';

const geofenceEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['enter', 'exit'], required: true },
    geofence: { type: mongoose.Schema.Types.ObjectId, ref: 'Geofence', required: true },
    geofenceName: { type: String, required: true, trim: true },
    deviceKey: { type: String, required: true, trim: true },
    deviceName: { type: String, required: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    userName: { type: String, default: '', trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    source: { type: String, enum: ['web', 'movil'], default: 'web' }
  },
  { timestamps: true }
);

geofenceEventSchema.index({ createdAt: -1 });
geofenceEventSchema.index({ geofence: 1, createdAt: -1 });
geofenceEventSchema.set('toJSON', { versionKey: false });

export const GeofenceEvent = mongoose.model('GeofenceEvent', geofenceEventSchema);
