const Organization = require('../model/Organization');
const OrganizerProfile = require('../model/OrganizerProfile');
const OrganizationMember = require('../model/OrganizationMember');
const { createNotification } = require('../services/notificationService');

exports.createOrganization = async (req, res) => {
  try {
    if (req.user.role !== 'organizer' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only organizers can create organizations' });
    }

    const profile = await OrganizerProfile.findOne({ user: req.userId });
    if (!profile) {
      return res.status(400).json({ message: 'Create an organizer profile first' });
    }

    const { name, slug, description, email, phone, address, website } = req.body;
    if (!name || !slug) {
      return res.status(400).json({ message: 'Name and slug are required' });
    }

    const exists = await Organization.findOne({ slug });
    if (exists) {
      return res.status(400).json({ message: 'Organization slug already exists' });
    }

    const organization = await Organization.create({
      name, slug, description, owner: req.userId, organizerProfile: profile._id,
      email, phone, address, website,
    });

    await OrganizationMember.create({
      organization: organization._id, user: req.userId, role: 'owner', status: 'active',
      invitedBy: req.userId, joinedAt: new Date(),
    });

    return res.status(201).json({ message: 'Organization created', organization });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getMyOrganizations = async (req, res) => {
  try {
    const memberships = await OrganizationMember.find({
      user: req.userId,
      status: 'active',
    }).populate('organization');
    const organizations = memberships.map((m) => m.organization).filter(Boolean);
    return res.status(200).json(organizations);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getOrganization = async (req, res) => {
  try {
    const { id } = req.params;
    const organization = await Organization.findById(id).populate('owner organizerProfile');
    if (!organization) return res.status(404).json({ message: 'Organization not found' });

    const membership = await OrganizationMember.findOne({
      organization: id, user: req.userId, status: 'active',
    });
    if (!membership && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not a member of this organization' });
    }

    return res.status(200).json({ organization, myRole: membership ? membership.role : 'admin' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateOrganization = async (req, res) => {
  try {
    const { id } = req.params;
    const organization = await Organization.findById(id);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });

    const membership = await OrganizationMember.findOne({
      organization: id, user: req.userId, status: 'active',
    });
    const isOwner = organization.owner.toString() === req.userId;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin && !(membership && membership.role === 'admin')) {
      return res.status(403).json({ message: 'Not authorized to update this organization' });
    }

    const { name, description, email, phone, address, website, logo, isActive } = req.body;
    if (name !== undefined) organization.name = name;
    if (description !== undefined) organization.description = description;
    if (email !== undefined) organization.email = email;
    if (phone !== undefined) organization.phone = phone;
    if (address !== undefined) organization.address = address;
    if (website !== undefined) organization.website = website;
    if (logo !== undefined) organization.logo = logo;
    if (isActive !== undefined && (isOwner || isAdmin)) organization.isActive = isActive;

    await organization.save();
    return res.status(200).json({ message: 'Organization updated', organization });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteOrganization = async (req, res) => {
  try {
    const { id } = req.params;
    const organization = await Organization.findById(id);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });

    const isOwner = organization.owner.toString() === req.userId;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Only the owner or an admin can delete' });
    }

    await OrganizationMember.deleteMany({ organization: id });
    await organization.deleteOne();
    return res.status(200).json({ message: 'Organization deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
