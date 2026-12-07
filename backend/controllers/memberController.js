const User = require('../model/user');
const Organization = require('../model/Organization');
const OrganizationMember = require('../model/OrganizationMember');
const { createNotification } = require('../services/notificationService');

async function assertCanManageMembership(req, organization) {
  const isOwner = organization.owner.toString() === req.userId;
  const isAdmin = req.user.role === 'admin';
  const membership = await OrganizationMember.findOne({
    organization: organization._id, user: req.userId, status: 'active',
  });
  const isOrgAdmin = isOwner || isAdmin || (membership && membership.role === 'admin');
  if (!isOrgAdmin) {
    throw new Error('Not authorized to manage members of this organization');
  }
  return membership;
}

exports.inviteMember = async (req, res) => {
  try {
    const { organizationId } = req.params;
    const { email, role = 'member' } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });
    if (!['owner', 'admin', 'member', 'staff'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const organization = await Organization.findById(organizationId);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });
    await assertCanManageMembership(req, organization);

    const invitedUser = await User.findOne({ email });
    if (!invitedUser) {
      return res.status(404).json({ message: 'User not found. They must have an account first.' });
    }
    if (invitedUser._id.toString() === req.userId) {
      return res.status(400).json({ message: 'Cannot invite yourself' });
    }

    let membership = await OrganizationMember.findOne({
      organization: organizationId, user: invitedUser._id,
    });
    if (membership && membership.status === 'active') {
      return res.status(400).json({ message: 'User is already a member' });
    }

    if (membership) {
      membership.role = role;
      membership.status = 'pending';
      membership.invitedBy = req.userId;
      membership.invitedAt = new Date();
      membership.joinedAt = undefined;
      await membership.save();
    } else {
      membership = await OrganizationMember.create({
        organization: organizationId, user: invitedUser._id, role, status: 'pending',
        invitedBy: req.userId, invitedAt: new Date(),
      });
    }

    await createNotification({
      user: invitedUser._id, type: 'invitation',
      title: `Invitation to join ${organization.name}`,
      message: `You have been invited to join ${organization.name} as a ${role}.`,
      data: { organizationId: organization._id.toString(), membershipId: membership._id.toString() },
    });

    return res.status(201).json({ message: 'Member invited', membership });
  } catch (error) {
    if (error.message.includes('Not authorized')) {
      return res.status(403).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.listMembers = async (req, res) => {
  try {
    const { organizationId } = req.params;
    const organization = await Organization.findById(organizationId);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });

    const membership = await OrganizationMember.findOne({
      organization: organizationId, user: req.userId, status: 'active',
    });
    const isOwner = organization.owner.toString() === req.userId;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && isAdmin !== true && !(membership && membership.role === 'admin')) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const members = await OrganizationMember.find({ organization: organizationId, status: 'active' })
      .populate('user', 'name email role')
      .populate('invitedBy', 'name');
    return res.status(200).json(members);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};


exports.updateMemberRole = async (req, res) => {
  try {
    const { organizationId, userId } = req.params;
    const { role } = req.body;
    if (!['owner', 'admin', 'member', 'staff'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const organization = await Organization.findById(organizationId);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });
    await assertCanManageMembership(req, organization);

    if (organization.owner.toString() === userId && role !== 'owner') {
      return res.status(400).json({ message: 'The organization owner must keep the owner role' });
    }

    const membership = await OrganizationMember.findOne({
      organization: organizationId, user: userId, status: 'active',
    });
    if (!membership) return res.status(404).json({ message: 'Member not found' });

    membership.role = role;
    await membership.save();
    return res.status(200).json({ message: 'Member role updated', membership });
  } catch (error) {
    if (error.message.includes('Not authorized')) return res.status(403).json({ message: error.message });
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.removeMember = async (req, res) => {
  try {
    const { organizationId, userId } = req.params;
    const organization = await Organization.findById(organizationId);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });
    await assertCanManageMembership(req, organization);

    if (organization.owner.toString() === userId) {
      return res.status(400).json({ message: 'Remove the organization or transfer ownership instead' });
    }

    const membership = await OrganizationMember.findOne({
      organization: organizationId, user: userId, status: 'active',
    });
    if (!membership) return res.status(404).json({ message: 'Member not found' });

    membership.status = 'left';
    membership.joinedAt = undefined;
    await membership.save();

    return res.status(200).json({ message: 'Member removed' });
  } catch (error) {
    if (error.message.includes('Not authorized')) return res.status(403).json({ message: error.message });
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.respondToInvitation = async (req, res) => {
  try {
    const { membershipId } = req.params;
    const { accept } = req.body;
    if (accept === undefined) return res.status(400).json({ message: 'accept is required' });

    const membership = await OrganizationMember.findById(membershipId);
    if (!membership) return res.status(404).json({ message: 'Invitation not found' });
    if (membership.user.toString() !== req.userId) {
      return res.status(403).json({ message: 'Not your invitation' });
    }
    if (membership.status !== 'pending') {
      return res.status(400).json({ message: 'Invitation already handled' });
    }

    if (accept) {
      membership.status = 'active';
      membership.joinedAt = new Date();
    } else {
      membership.status = 'removed';
    }
    await membership.save();
    return res.status(200).json({ message: accept ? 'Invitation accepted' : 'Invitation declined', membership });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getMyInvitations = async (req, res) => {
  try {
    const memberships = await OrganizationMember.find({
      user: req.userId, status: 'pending',
    }).populate('organization').populate('invitedBy', 'name email');
    return res.status(200).json(memberships);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
