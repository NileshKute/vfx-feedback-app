const router = require('express').Router();
const { User, Feedback, AuditLog } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// PUT /api/admin/users/:id - Update user role and reporting
router.put('/users/:id', authenticateToken, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const { appRole, reportingToId, isActive } = req.body;
    const userId = req.params.id;

    const targetUser = await User.findByPk(userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updateData = {};
    const {department, designation } = req.body;

    if (appRole !== undefined) updateData.appRole = appRole;
    if (reportingToId !== undefined) updateData.reportingToId = reportingToId;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (department !== undefined) updateData.department = department;
    if (designation !== undefined) updateData.designation = designation;

    // Set hierarchy level based on role
    if (appRole) {
      const hierarchyMap = {
        'cco': 1,
        'supervisor': 3,
        'team_lead': 5,
        'associate_tl': 6,
        'artist': 7,
        'hr': 2,
        'super_admin': 0,
        'line_producer': 2,
        'prod_coordinator': 3
      };
      updateData.hierarchyLevel = hierarchyMap[appRole] || 7;
    }

    await targetUser.update(updateData);

    // Audit log
    await AuditLog.create({
      userId: req.user.id,
      action: 'user_updated',
      details: { targetUserId: userId, changes: updateData },
      ipAddress: req.ip
    });

    res.json({ message: 'User updated successfully', user: targetUser });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// GET /api/admin/audit-logs - Get audit logs
router.get('/audit-logs', authenticateToken, authorizeRoles('super_admin'), async (req, res) => {
  try {
    const logs = await AuditLog.findAll({
      include: [
        {
          model: User,
          attributes: ['id', 'firstName', 'lastName', 'username']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: 100
    });

    res.json({ logs });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// GET /api/admin/stats - Get overall stats
router.get('/stats', authenticateToken, authorizeRoles('super_admin', 'hr'), async (req, res) => {
  try {
    const totalUsers = await User.count({ where: { isActive: true } });
    const totalArtists = await User.count({ where: { appRole: 'artist', isActive: true } });
    const totalTeamLeads = await User.count({ where: { appRole: 'team_lead', isActive: true } });
    const totalFeedbacks = await Feedback.count();
    const submittedFeedbacks = await Feedback.count({ where: { status: 'submitted' } });
    const draftFeedbacks = await Feedback.count({ where: { status: 'draft' } });

    res.json({
      totalUsers,
      totalArtists,
      totalTeamLeads,
      totalFeedbacks,
      submittedFeedbacks,
      draftFeedbacks
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;