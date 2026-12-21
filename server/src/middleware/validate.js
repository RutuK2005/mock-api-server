import mongoose from 'mongoose';
import { HttpError } from '../lib/httpError.js';

export const validateBody = (schema) => (req, res, next) => {
  req.body = schema.parse(req.body ?? {});
  next();
};

export const validateObjectId = (...names) => (req, res, next) => {
  for (const name of names) {
    if (!mongoose.isValidObjectId(req.params[name])) {
      return next(new HttpError(400, `Invalid ${name}`));
    }
  }
  next();
};
