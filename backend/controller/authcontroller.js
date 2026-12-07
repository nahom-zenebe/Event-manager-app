
const jwt = require('jsonwebtoken');
const User = require('../model/user');


require('dotenv').config()



const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
};


exports.register = async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    user = new User({ name, email, password, role });
    await user.save();

    const token = generateToken(user._id);
    
   
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' })
      .status(201)
      .json({
        message: 'User registered successfully',
        user: {
          id:user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};



exports.login = async (req, res) => {
  const { email, password } = req.body;

  try {
    let user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' })
      .status(200)
      .json({ message: 'Logged in successfully', user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token,
      }, });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};


exports.logout = (req, res) => {
  res.clearCookie('token')
     .status(200)
     .json({ message: 'Logged out successfully' });
};

exports.saveEvent = async (req, res) => {
  try {
    const { eventId } = req.body;
    await User.findByIdAndUpdate(req.userId, { $addToSet: { savedEvents: eventId } });
    res.status(200).json({ message: 'Event saved' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.unsaveEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    await User.findByIdAndUpdate(req.userId, { $pull: { savedEvents: eventId } });
    res.status(200).json({ message: 'Event removed from saved' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getSavedEvents = async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate('savedEvents');
    res.status(200).json(user.savedEvents);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
