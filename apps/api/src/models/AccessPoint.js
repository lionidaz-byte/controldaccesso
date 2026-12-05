import mongoose from 'mongoose';

const accessPointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    type: { type: String, enum: ['puerta', 'torniquete', 'barrera'], default: 'puerta' },
    status: {
      type: String,
      enum: ['en_linea', 'fuera_de_linea', 'mantenimiento'],
      default: 'en_linea'
    },
    description: { type: String, default: '', trim: true }
  },
  { timestamps: true }
);

accessPointSchema.set('toJSON', { versionKey: false });

export const AccessPoint = mongoose.model('AccessPoint', accessPointSchema);
