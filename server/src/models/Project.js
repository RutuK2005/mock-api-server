import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      maxlength: 40,
    },
    description: { type: String, trim: true, maxlength: 280, default: '' },
  },
  { timestamps: true },
);

export const Project = mongoose.model('Project', projectSchema);
