const router = require('express').Router();
const { Feedback, User, AuditLog } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { Op } = require('sequelize');

// POST /api/feedback - Submit or save draft feedback
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      artistId, month, year,
      workingPercentage, qualityRating, speedRating,
      communicationRating, initiativeRating, comment, status
    } = req.body;

    // Check if artist reports to this team lead
    const artist = await User.findByPk(artistId);
    if (!artist || artist.reportingToId !== req.user.id) {
      return res.status(403).json({ error: 'This artist is not in your team' });
    }

    // Check for existing feedback
    let feedback = await Feedback.findOne({
      where: {
        artistId,
        submittedById: req.user.id,
        month,
        year
      }
    });

    if (feedback && feedback.status === 'locked') {
      return res.status(403).json({ error: 'This feedback is locked and cannot be edited' });
    }

    const feedbackData = {
      artistId,
      submittedById: req.user.id,
      month,
      year,
      workingPercentage,
      qualityRating,
      speedRating,
      communicationRating,
      initiativeRating,
      comment,
      status: status || 'draft',
      submittedAt: status === 'submitted' ? new Date() : null
    };

    if (feedback) {
      await feedback.update(feedbackData);
    } else {
      feedback = await Feedback.create(feedbackData);
    }

    // Audit log
    await AuditLog.create({
      userId: req.user.id,
      action: status === 'submitted' ? 'feedback_submitted' : 'feedback_drafted',
      details: { feedbackId: feedback.id, artistId, month, year },
      ipAddress: req.ip
    });

    res.json({ message: 'Feedback saved successfully', feedback });
  } catch (error) {
    console.error('Error saving feedback:', error);
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

// GET /api/feedback/my-team - Get all feedback given by this team lead
router.get('/my-team', authenticateToken, async (req, res) => {
  try {
    const { month, year } = req.query;
    const where = { submittedById: req.user.id };

    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);

    const feedbacks = await Feedback.findAll({
      where,
      include: [
        {
          model: User,
          as: 'artist',
          attributes: ['id', 'firstName', 'lastName', 'department', 'designation']
        }
      ],
      order: [['year', 'DESC'], ['month', 'DESC'], ['createdAt', 'DESC']]
    });

    res.json({ feedbacks });
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// GET /api/feedback/all - Get all feedback (HR & Admin)
router.get('/all', authenticateToken, authorizeRoles('hr', 'super_admin'), async (req, res) => {
  try {
    const { month, year, department } = req.query;
    const where = {};

    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);

    const include = [
      {
        model: User,
        as: 'artist',
        attributes: ['id', 'firstName', 'lastName', 'department', 'designation'],
        where: department ? { department } : undefined
      },
      {
        model: User,
        as: 'submittedBy',
        attributes: ['id', 'firstName', 'lastName']
      }
    ];

    const feedbacks = await Feedback.findAll({
      where,
      include,
      order: [['year', 'DESC'], ['month', 'DESC']]
    });

    res.json({ feedbacks });
  } catch (error) {
    console.error('Error fetching all feedback:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// GET /api/feedback/artist/:artistId - Get feedback history for an artist
router.get('/artist/:artistId', authenticateToken, async (req, res) => {
  try {
    const feedbacks = await Feedback.findAll({
      where: { artistId: req.params.artistId },
      include: [
        {
          model: User,
          as: 'submittedBy',
          attributes: ['id', 'firstName', 'lastName']
        }
      ],
      order: [['year', 'DESC'], ['month', 'DESC']]
    });

    res.json({ feedbacks });
  } catch (error) {
    console.error('Error fetching artist feedback:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// GET /api/feedback/export - Export feedback as CSV (HR & Admin)
router.get('/export', authenticateToken, authorizeRoles('hr', 'super_admin'), async (req, res) => {
  try {
    const { month, year } = req.query;
    const where = {};
    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);

    const feedbacks = await Feedback.findAll({
      where,
      include: [
        {
          model: User,
          as: 'artist',
          attributes: ['firstName', 'lastName', 'department', 'designation']
        },
        {
          model: User,
          as: 'submittedBy',
          attributes: ['firstName', 'lastName']
        }
      ],
      order: [['year', 'DESC'], ['month', 'DESC']]
    });

    // Build CSV
    const headers = 'Artist,Department,Designation,Month,Year,Performance %,Quality,Speed,Communication,Initiative,Comment,Submitted By,Status\n';
    const rows = feedbacks.map(f => {
      return [
        `"${f.artist?.firstName} ${f.artist?.lastName}"`,
        `"${f.artist?.department}"`,
        `"${f.artist?.designation}"`,
        f.month,
        f.year,
        f.workingPercentage,
        f.qualityRating,
        f.speedRating,
        f.communicationRating,
        f.initiativeRating,
        `"${(f.comment || '').replace(/"/g, '""')}"`,
        `"${f.submittedBy?.firstName} ${f.submittedBy?.lastName}"`,
        f.status
      ].join(',');
    }).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=feedback_report.csv');
    res.send(headers + rows);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: 'Failed to export feedback' });
  }
});

// PUT /api/feedback/:id/lock - Lock feedback (HR & Admin)
router.put('/:id/lock', authenticateToken, authorizeRoles('hr', 'super_admin'), async (req, res) => {
  try {
    const feedback = await Feedback.findByPk(req.params.id);
    if (!feedback) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    await feedback.update({
      status: 'locked',
      lockedAt: new Date()
    });

    await AuditLog.create({
      userId: req.user.id,
      action: 'feedback_locked',
      details: { feedbackId: feedback.id },
      ipAddress: req.ip
    });

    res.json({ message: 'Feedback locked', feedback });
  } catch (error) {
    console.error('Lock error:', error);
    res.status(500).json({ error: 'Failed to lock feedback' });
  }
});
module.exports = router;