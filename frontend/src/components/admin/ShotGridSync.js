import React, { useState, useEffect } from 'react';
import { Typography, Card, Button, message, Spin, Tag, Space, Alert } from 'antd';
import { SyncOutlined, CheckCircleOutlined, CloseCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import API from '../../services/api';

const { Title, Text, Paragraph } = Typography;

const ShotGridSync = ({ user }) => {
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    try {
      const response = await API.get('/shotgrid/sync-status');
      setSyncStatus(response.data);
      setSyncing(response.data.syncInProgress);
    } catch (error) {
      console.error('Failed to fetch sync status');
    } finally {
      setLoading(false);
    }
  };

  const triggerSync = async () => {
    try {
      setSyncing(true);
      await API.post('/shotgrid/sync');
      message.info('Sync started! This may take a minute...');

      // Poll for completion
      const interval = setInterval(async () => {
        try {
          const response = await API.get('/shotgrid/sync-status');
          setSyncStatus(response.data);
          if (!response.data.syncInProgress) {
            clearInterval(interval);
            setSyncing(false);
            if (response.data.lastSyncResult?.status === 'completed') {
              message.success('ShotGrid sync completed successfully!');
            } else {
              message.error('Sync failed. Check the output below.');
            }
          }
        } catch (e) {
          clearInterval(interval);
          setSyncing(false);
        }
      }, 3000);

    } catch (error) {
      setSyncing(false);
      if (error.response?.status === 409) {
        message.warning('Sync is already in progress');
      } else {
        message.error('Failed to start sync');
      }
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;
  }

  const lastResult = syncStatus?.lastSyncResult;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>ShotGrid Sync</Title>
        <Text type="secondary">Sync users, departments, and hierarchy from ShotGrid</Text>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Alert
            message="What does sync do?"
            description="Pulls all active users from ShotGrid People page, syncs departments, maps team lead hierarchy, and deactivates users no longer in ShotGrid."
            type="info"
            showIcon
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Button
              type="primary"
              icon={syncing ? <LoadingOutlined /> : <SyncOutlined />}
              onClick={triggerSync}
              loading={syncing}
              size="large"
              style={{ backgroundColor: '#e94560', borderColor: '#e94560' }}
            >
              {syncing ? 'Syncing...' : 'Run Sync Now'}
            </Button>

            <Button onClick={checkStatus}>
              Refresh Status
            </Button>
          </div>
        </Space>
      </Card>

      {/* Last Sync Result */}
      {lastResult && (
        <Card title="Last Sync Result">
          <Space style={{ marginBottom: 16 }}>
            <Text strong>Status:</Text>
            {lastResult.status === 'completed' && (
              <Tag icon={<CheckCircleOutlined />} color="success">Completed</Tag>
            )}
            {lastResult.status === 'failed' && (
              <Tag icon={<CloseCircleOutlined />} color="error">Failed</Tag>
            )}
            {lastResult.status === 'running' && (
              <Tag icon={<SyncOutlined spin />} color="processing">Running</Tag>
            )}

            {lastResult.completedAt && (
              <>
                <Text strong>Time:</Text>
                <Text>{new Date(lastResult.completedAt).toLocaleString()}</Text>
              </>
            )}
          </Space>

          {lastResult.output && (
            <div>
              <Text strong>Output:</Text>
              <pre style={{
                backgroundColor: '#1a1a2e',
                color: '#e6e6e6',
                padding: 16,
                borderRadius: 8,
                marginTop: 8,
                maxHeight: 400,
                overflow: 'auto',
                fontSize: 13,
                lineHeight: 1.5
              }}>
                {lastResult.output}
              </pre>
            </div>
          )}

          {lastResult.error && (
            <div style={{ marginTop: 8 }}>
              <Text strong type="danger">Error:</Text>
              <pre style={{
                backgroundColor: '#fff2f0',
                color: '#ff4d4f',
                padding: 16,
                borderRadius: 8,
                marginTop: 8,
                maxHeight: 200,
                overflow: 'auto',
                fontSize: 13
              }}>
                {lastResult.error}
              </pre>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default ShotGridSync;