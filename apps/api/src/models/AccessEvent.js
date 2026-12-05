import mongoose from 'mongoose';

const accessEventSchema = new mongoose.Schema(
  {
    credential: { type: mongoose.Schema.Types.ObjectId, ref: 'Credential', default: null },
    credentialCode: { type: String, default: '' },
    holderName: { type: String, default: 'Desconocido' },
    accessPoint: { type: mongoose.Schema.Types.ObjectId, ref: 'AccessPoint', default: null },
    accessPointName: { type: String, default: '' },
    result: { type: String, enum: ['concedido', 'denegado'], required: true },
    reason: { type: String, required: true },
    source: { type: String, enum: ['web', 'socket', 'movil'], default: 'web' },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    operatorName: { type: String, default: '' }
  },
  { timestamps: true }
);

accessEventSchema.index({ createdAt: -1 });
accessEventSchema.set('toJSON', { versionKey: false });

export const AccessEvent = mongoose.model('AccessEvent', accessEventSchema);
