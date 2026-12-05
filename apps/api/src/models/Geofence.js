import mongoose from 'mongoose';

const geofenceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    radiusM: { type: Number, required: true, min: 20, max: 50000 },
    color: { type: String, default: '#d6ff4a', trim: true },
    active: { type: Boolean, default: true },
    description: { type: String, default: '', trim: true }
  },
  { timestamps: true }
);

geofenceSchema.index({ active: 1, name: 1 });
geofenceSchema.set('toJSON', { versionKey: false });

export const Geofence = mongoose.model('Geofence', geofenceSchema);
