const Follow = require('../model/Follow');
const Like = require('../model/Like');
const Comment = require('../model/Comment');
const Review = require('../model/Review');
const Report = require('../model/Report');
const Event = require('../model/Event');
const User = require('../model/user');
const { createNotification } = require('../services/notificationService');

exports.followUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.userId) return res.status(400).json({ message: 'Cannot follow yourself' });
    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    const follow = await Follow.findOne({ follower: req.userId, following: userId });
    if (follow) return res.status(400).json({ message: 'Already following this user' });

    await Follow.create({ follower: req.userId, following: userId });
    await createNotification({
      user: userId, type: 'follow',
      title: 'New follower',
      message: 'Someone started following you.',
      data: { followerId: req.userId },
    });
    return res.status(201).json({ message: 'Following this user' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.unfollowUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await Follow.findOneAndDelete({ follower: req.userId, following: userId });
    return res.status(200).json({ message: 'Unfollowed' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getFollowers = async (req, res) => {
  try {
    const { userId } = req.params;
    const follows = await Follow.find({ following: userId }).populate('follower', 'name email role');
    return res.status(200).json(follows.map((f) => f.follower));
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getFollowing = async (req, res) => {
  try {
    const { userId } = req.params;
    const follows = await Follow.find({ follower: userId }).populate('following', 'name email role');
    return res.status(200).json(follows.map((f) => f.following));
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.isFollowing = async (req, res) => {
  try {
    const { userId } = req.params;
    const follow = await Follow.findOne({ follower: req.userId, following: userId });
    return res.status(200).json({ following: !!follow });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};


exports.likeEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const existing = await Like.findOne({ user: req.userId, event: eventId });
    if (existing) return res.status(400).json({ message: 'Already liked' });

    await Like.create({ user: req.userId, event: eventId });
    if (event.orgnaizer.toString() !== req.userId) {
      await createNotification({
        user: event.orgnaizer, type: 'like',
        title: 'New like on your event',
        message: 'Someone liked your event.',
        data: { eventId, userId: req.userId },
      });
    }
    return res.status(201).json({ message: 'Event liked' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.unlikeEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    await Like.findOneAndDelete({ user: req.userId, event: eventId });
    return res.status(200).json({ message: 'Unliked' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getEventLikes = async (req, res) => {
  try {
    const { eventId } = req.params;
    const count = await Like.countDocuments({ event: eventId });
    const likes = await Like.find({ event: eventId }).populate('user', 'name email').sort({ createdAt: -1 });
    const userLiked = req.userId ? await Like.findOne({ user: req.userId, event: eventId }) : null;
    return res.status(200).json({ count, userLiked: !!userLiked, likes });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getComments = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { parent } = req.query;
    const filter = { event: eventId };
    if (parent === undefined) filter.parent = null;
    else if (parent) filter.parent = parent;
    const comments = await Comment.find(filter)
      .populate('user', 'name email role')
      .sort({ createdAt: -1 });
    return res.status(200).json(comments);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.createComment = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { content, parent } = req.body;
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Content is required' });
    }
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const comment = await Comment.create({
      event: eventId, user: req.userId,
      parent: parent || undefined, content: content.trim(),
    });
    const populated = await Comment.findById(comment._id).populate('user', 'name email role');

    if (event.orgnaizer.toString() !== req.userId) {
      await createNotification({
        user: event.orgnaizer, type: 'comment',
        title: 'New comment on your event',
        message: 'Someone commented on your event.',
        data: { eventId, commentId: comment._id.toString() },
      });
    }
    return res.status(201).json({ message: 'Comment added', comment: populated });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const comment = await Comment.findById(commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    if (comment.user.toString() !== req.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await Comment.deleteMany({ $or: [{ _id: commentId }, { parent: commentId }] });
    return res.status(200).json({ message: 'Comment deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
