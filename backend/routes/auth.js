const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { authenticateUser } = require('../config/ldap');

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required' });
    }

    let ldapUser = null;

    // Try LDAP authentication
    try {
      ldapUser = await authenticateUser(username, password);
    } catch (ldapError) {
      console.error('LDAP auth failed:', ldapError.message);

      // In development, allow fallback login
      if (process.env.NODE_ENV === 'development') {
        console.log('DEV MODE: Falling back to local auth');
        ldapUser = {
          username: username,
          email: `${username}@redchillies.com`,
          displayName: username,
          firstName: username.charAt(0).toUpperCase() + username.slice(1),
          lastName: '',
          department: 'General',
          title: 'Artist'
        };
      } else {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
    }

    // Find or create user in database
    let user = await User.findOne({ where: { username: ldapUser.username } });

    if (!user) {
      user = await User.create({
        username: ldapUser.username,
        email: ldapUser.email,
        firstName: ldapUser.firstName || ldapUser.displayName.split(' ')[0] || username,
        lastName: ldapUser.lastName || ldapUser.displayName.split(' ').slice(1).join(' ') || '',
        department: ldapUser.department,
        designation: ldapUser.title,
        appRole: 'artist'
      });
    } else {
      // Update user info from LDAP on each login
      await user.update({
        email: ldapUser.email || user.email,
        firstName: ldapUser.firstName || user.firstName,
        lastName: ldapUser.lastName || user.lastName,
        department: ldapUser.department || user.department,
        designation: ldapUser.title || user.designation
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const token = jwt.sign(
      { userId: user.id, username: user.username, appRole: user.appRole },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        department: user.department,
        designation: user.designation,
        appRole: user.appRole
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

router.get('/me', authenticateToken, async (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      firstName: req.user.firstName,
      lastName: req.user.lastName,
      email: req.user.email,
      department: req.user.department,
      designation: req.user.designation,
      appRole: req.user.appRole
    }
  });
});

// POST /api/auth/refresh - Refresh token on activity
router.post('/refresh', authenticateToken, async (req, res) => {
  const token = jwt.sign(
    { userId: req.user.id, username: req.user.username, appRole: req.user.appRole },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '5m' }
  );
  res.json({ token });
});
module.exports = router;