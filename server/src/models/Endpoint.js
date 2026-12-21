import mongoose from 'mongoose';

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const endpointSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    method: { type: String, enum: HTTP_METHODS, required: true },
    path: { type: String, required: true, trim: true },
    description: { type: String, trim: true, maxlength: 280, default: '' },
    status: { type: Number, min: 100, max: 599, default: 200 },
    // Stored as any JSON value so arrays, objects and primitives all round-trip.
    body: { type: mongoose.Schema.Types.Mixed, default: null },
    delayMs: { type: Number, min: 0, max: 10000, default: 0 },
    failureRate: { type: Number, min: 0, max: 100, default: 0 },
    failureStatus: { type: Number, min: 400, max: 599, default: 500 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true, minimize: false },
);

endpointSchema.index({ project: 1, method: 1, path: 1 }, { unique: true });

export const Endpoint = mongoose.model('Endpoint', endpointSchema);
