const router = require('express').Router();
const { User, AttendanceSummary } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET /api/users/my-team - Get team members for logged-in team lead
router.get('/my-team', authenticateToken, async (req, res) => {
  try {
    const teamMembers = await User.findAll({
      where: {
        reportingToId: req.user.id,
        isActive: true
      },
      attributes: ['id', 'username', 'firstName', 'lastName', 'email', 'department', 'designation', 'appRole'],
      include: [
        {
          model: AttendanceSummary,
          limit: 1,
          order: [['year', 'DESC'], ['month', 'DESC']],
          required: false
        }
      ],
      order: [['firstName', 'ASC']]
    });

    res.json({ teamMembers });
  } catch (error) {
    console.error('Error fetching team:', error);
    res.status(500).json({ error: 'Failed to fetch team members' });
  }
});

// GET /api/users/all - Get all users (HR & Admin only)
router.get('/all', authenticateToken, authorizeRoles('hr', 'super_admin'), async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'username', 'firstName', 'lastName', 'email', 'department', 'designation', 'appRole', 'isActive', 'reportingToId'],
      include: [
        {
          model: User,
          as: 'reportingTo',
          attributes: ['id', 'firstName', 'lastName'],
          required: false
        }
      ],
      order: [['department', 'ASC'], ['firstName', 'ASC']]
    });

    res.json({ users });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// GET /api/users/:id - Get single user details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id, {
      attributes: ['id', 'username', 'firstName', 'lastName', 'email', 'department', 'designation', 'appRole', 'reportingToId'],
      include: [
        {
          model: AttendanceSummary,
          order: [['year', 'DESC'], ['month', 'DESC']],
          limit: 6,
          required: false
        }
      ]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// GET /api/users/:id/attendance-daily - Get daily attendance for a user
router.get('/:id/attendance-daily', authenticateToken, async (req, res) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ error: 'Month and year required' });
    }

    // Get user's ShotGrid ID
    const user = await User.findByPk(req.params.id, { attributes: ['id', 'sgId', 'firstName', 'lastName'] });
    if (!user || !user.sgId) {
      return res.status(404).json({ error: 'User not found or not synced with ShotGrid' });
    }

    // Fetch from ShotGrid
    const axios = require('axios');
    const { exec } = require('child_process');
    const path = require('path');

    const scriptPath = path.join(__dirname, '..', 'scripts', 'get_daily_attendance.py');
    const venvPython = path.join(__dirname, '..', '..', 'venv', 'bin', 'python3');

    const cmd = `${venvPython} ${scriptPath} ${user.sgId} ${month} ${year}`;

    exec(cmd, {
      shell: '/bin/bash',
      timeout: 30000,
      env: {
        ...process.env,
        SG_URL: process.env.SG_URL,
        SG_SCRIPT_NAME: process.env.SG_SCRIPT_NAME,
        SG_SCRIPT_KEY: process.env.SG_SCRIPT_KEY
      }
    }, (error, stdout, stderr) => {
      if (error) {
        console.error('Daily attendance error:', stderr);
        return res.status(500).json({ error: 'Failed to fetch daily attendance' });
      }
      try {
        const data = JSON.parse(stdout);
        res.json(data);
      } catch (e) {
        console.error('Parse error:', stdout);
        res.status(500).json({ error: 'Failed to parse attendance data' });
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: 'Failed to fetch daily attendance' });
  }
});

module.exports = router;