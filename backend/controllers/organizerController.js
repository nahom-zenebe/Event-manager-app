const OrganizerProfile = require('../model/OrganizerProfile');
const User = require('../model/user');

exports.registerProfile = async (req, res) => {
  try {
    if (req.user.role !== 'organizer' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only organizers can create an organizer profile' });
    }

    let profile = await OrganizerProfile.findOne({ user: req.userId });
    if (profile) {
      return res.status(400).json({ message: 'Organizer profile already exists' });
    }

    const {
      businessName, taxId, description, website, phone, address,
      contactEmail,
    } = req.body;

    profile = await OrganizerProfile.create({
      user: req.userId,
      businessName, taxId, description, website, phone, address, contactEmail,
    });

    return res.status(201).json({ message: 'Organizer profile created', profile });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const profile = await OrganizerProfile.findOne({ user: req.userId });
    if (!profile) return res.status(404).json({ message: 'Organizer profile not found' });
    return res.status(200).json({ profile });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const profile = await OrganizerProfile.findOne({ user: req.userId });
    if (!profile) return res.status(404).json({ message: 'Organizer profile not found' });

    const {
      businessName, taxId, description, website, phone, address,
      contactEmail, logo,
    } = req.body;

    if (businessName !== undefined) profile.businessName = businessName;
    if (taxId !== undefined) profile.taxId = taxId;
    if (description !== undefined) profile.description = description;
    if (website !== undefined) profile.website = website;
    if (phone !== undefined) profile.phone = phone;
    if (address !== undefined) profile.address = address;
    if (contactEmail !== undefined) profile.contactEmail = contactEmail;
    if (logo !== undefined) profile.logo = logo;

    await profile.save();
    return res.status(200).json({ message: 'Profile updated', profile });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getVerificationStatus = async (req, res) => {
  try {
    const profile = await OrganizerProfile.findOne({ user: req.userId });
    if (!profile) return res.status(404).json({ message: 'Organizer profile not found' });
    return res.status(200).json({
      verificationStatus: profile.verificationStatus,
      documents: profile.verificationDocuments,
      submittedAt: profile.submittedAt,
      reviewedAt: profile.reviewedAt,
      rejectionReason: profile.rejectionReason,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Admin: review and approve/reject organizer verification
exports.reviewVerification = async (req, res) => {
  try {
    const { profileId } = req.params;
    const { status, rejectionReason } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be verified or rejected' });
    }

    const profile = await OrganizerProfile.findById(profileId);
    if (!profile) return res.status(404).json({ message: 'Organizer profile not found' });

    profile.verificationStatus = status;
    profile.reviewedAt = new Date();
    profile.reviewedBy = req.userId;
    if (status === 'rejected') profile.rejectionReason = rejectionReason || '';
    await profile.save();

    return res.status(200).json({ message: `Verification ${status}`, profile });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Public: list verified organizers (for collaboration discovery)
exports.listVerifiedOrganizers = async (req, res) => {
  try {
    const profiles = await OrganizerProfile.find({ verificationStatus: 'verified' })
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(profiles);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
