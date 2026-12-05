import mongoose from 'mongoose';

const permissionSchema = new mongoose.Schema(
  {
    credential: { type: mongoose.Schema.Types.ObjectId, ref: 'Credential', required: true },
    accessPoint: { type: mongoose.Schema.Types.ObjectId, ref: 'AccessPoint', required: true },
    days: { type: [Number], required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

permissionSchema.index({ credential: 1, accessPoint: 1 }, { unique: true });
permissionSchema.set('toJSON', { versionKey: false });

export const Permission = mongoose.model('Permission', permissionSchema);
