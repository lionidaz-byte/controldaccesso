import mongoose from 'mongoose';

const credentialSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    holderName: { type: String, required: true, trim: true },
    holderDocument: { type: String, default: '', trim: true },
    type: { type: String, enum: ['tarjeta', 'qr', 'pin'], default: 'tarjeta' },
    status: { type: String, enum: ['activa', 'suspendida', 'revocada'], default: 'activa' },
    validFrom: { type: Date, default: null },
    validUntil: { type: Date, default: null },
    notes: { type: String, default: '', trim: true }
  },
  { timestamps: true }
);

credentialSchema.set('toJSON', { versionKey: false });

export const Credential = mongoose.model('Credential', credentialSchema);
