const router = require('express').Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { exec } = require('child_process');
const path = require('path');

let syncInProgress = false;
let lastSyncResult = null;

// POST /api/shotgrid/sync - Trigger sync
router.post('/sync', authenticateToken, authorizeRoles('super_admin'), async (req, res) => {
  if (syncInProgress) {
    return res.status(409).json({ error: 'Sync already in progress' });
  }

  syncInProgress = true;
  lastSyncResult = { status: 'running', startedAt: new Date() };

  res.json({ message: 'Sync started' });

  // Run Python sync script
  const scriptPath = path.join(__dirname, '..', 'scripts', 'sync_shotgrid.py');
  const venvPython = path.join(__dirname, '..', '..', 'venv', 'bin', 'python3');
  const envFile = path.join(__dirname, '..', '.env');

  const cmd = `set -a && source ${envFile} && set +a && ${venvPython} ${scriptPath}`;

  exec(cmd, { shell: '/bin/bash', timeout: 120000 }, (error, stdout, stderr) => {
    syncInProgress = false;
    if (error) {
      lastSyncResult = {
        status: 'failed',
        error: stderr || error.message,
        output: stdout,
        completedAt: new Date()
      };
      console.error('Sync failed:', stderr || error.message);
    } else {
      lastSyncResult = {
        status: 'completed',
        output: stdout,
        completedAt: new Date()
      };
      console.log('Sync completed:', stdout);
    }
  });
});

// GET /api/shotgrid/sync-status - Check sync status
router.get('/sync-status', authenticateToken, authorizeRoles('super_admin'), async (req, res) => {
  res.json({
    syncInProgress,
    lastSyncResult
  });
});

module.exports = router;