const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment' },
  content: { type: String, required: true, trim: true },
  isReported: { type: Boolean, default: false },
}, { timestamps: true });

commentSchema.index({ event: 1, createdAt: -1 });
commentSchema.index({ parent: 1 });

const Comment = mongoose.model('Comment', commentSchema);
module.exports = Comment;
