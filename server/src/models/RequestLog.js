import mongoose from 'mongoose';

const requestLogSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  endpoint: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', default: null },
  method: { type: String, required: true },
  path: { type: String, required: true },
  query: { type: mongoose.Schema.Types.Mixed, default: {} },
  requestBody: { type: mongoose.Schema.Types.Mixed, default: null },
  status: { type: Number, required: true },
  outcome: { type: String, enum: ['matched', 'injected-failure', 'not-found', 'disabled'], required: true },
  delayMs: { type: Number, default: 0 },
  durationMs: { type: Number, required: true },
  // Logs are debugging data, so MongoDB deletes them automatically after a day.
  createdAt: { type: Date, default: Date.now, expires: '24h' },
});

requestLogSchema.index({ project: 1, createdAt: -1 });

export const RequestLog = mongoose.model('RequestLog', requestLogSchema);
