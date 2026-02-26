import React, { useState, useEffect } from 'react';
import { Layout, Menu, Typography, Button, Avatar, Dropdown, Card, Row, Col, Statistic, Spin } from 'antd';
import {
  LogoutOutlined,
  TeamOutlined,
  FormOutlined,
  HistoryOutlined,
  DashboardOutlined,
  UserOutlined,
  SettingOutlined,
  FileTextOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined
} from '@ant-design/icons';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { logout } from '../../services/auth';
import API from '../../services/api';

import MyTeam from '../teamlead/MyTeam';
import GiveFeedback from '../teamlead/GiveFeedback';
import FeedbackHistory from '../teamlead/FeedbackHistory';
import HRDashboard from '../hr/HRDashboard';
import AllFeedback from '../hr/AllFeedback';
import AdminPanel from '../admin/AdminPanel';
import ShotGridSync from '../admin/ShotGridSync';

const { Header, Sider, Content } = Layout;
const { Title, Text } = Typography;

const Dashboard = ({ user }) => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const getMenuItems = () => {
    const items = [];

    items.push({
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard'
    });

    if (['team_lead', 'associate_tl', 'supervisor', 'cco', 'super_admin'].includes(user.appRole)) {
      items.push({
        key: '/dashboard/my-team',
        icon: <TeamOutlined />,
        label: 'My Team'
      });
      items.push({
        key: '/dashboard/give-feedback',
        icon: <FormOutlined />,
        label: 'Give Feedback'
      });
      items.push({
        key: '/dashboard/feedback-history',
        icon: <HistoryOutlined />,
        label: 'Feedback History'
      });
    }

    if (['hr', 'super_admin'].includes(user.appRole)) {
      items.push({ type: 'divider' });
      items.push({
        key: '/dashboard/hr',
        icon: <FileTextOutlined />,
        label: 'HR Dashboard'
      });
      items.push({
        key: '/dashboard/all-feedback',
        icon: <FormOutlined />,
        label: 'All Feedback'
      });
    }

    if (user.appRole === 'super_admin') {
      items.push({ type: 'divider' });
      items.push({
        key: '/dashboard/admin',
        icon: <SettingOutlined />,
        label: 'Admin Panel'
      });
      items.push({
        key: '/dashboard/sync',
        icon: <SyncOutlined />,
        label: 'ShotGrid Sync'
      });
    }

    return items;
  };

  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: `${user.firstName} ${user.lastName}`
    },
    {
      key: 'role',
      label: `Role: ${user.appRole}`,
      disabled: true
    },
    {
      key: 'dept',
      label: `Dept: ${user.department}`,
      disabled: true
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
      danger: true
    }
  ];

  const handleUserMenuClick = ({ key }) => {
    if (key === 'logout') {
      logout();
    }
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        style={{ backgroundColor: '#1a1a2e' }}
        theme="dark"
      >
        <div style={{
          padding: '16px',
          textAlign: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.1)'
        }}>
          {!collapsed ? (
            <Title level={5} style={{ color: '#e94560', margin: 0 }}>
              🎬 Redchillies VFX
            </Title>
          ) : (
            <span style={{ color: '#e94560', fontSize: 20 }}>🎬</span>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={getMenuItems()}
          onClick={({ key }) => navigate(key)}
          style={{ backgroundColor: '#1a1a2e', marginTop: 8 }}
        />
      </Sider>

      <Layout>
        <Header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#fff',
          padding: '0 24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
        }}>
          <Text strong style={{ fontSize: 18 }}>
            Feedback Management System
          </Text>
          <Dropdown
            menu={{ items: userMenuItems, onClick: handleUserMenuClick }}
            placement="bottomRight"
          >
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar style={{ backgroundColor: '#e94560' }}>
                {user.firstName?.charAt(0)}
              </Avatar>
              <Text>{user.firstName}</Text>
            </div>
          </Dropdown>
        </Header>

        <Content style={{ margin: 24, padding: 24, backgroundColor: '#fff', borderRadius: 8, minHeight: 360 }}>
          <Routes>
            <Route path="/" element={<WelcomeCard user={user} />} />
            <Route path="/my-team" element={<MyTeam user={user} />} />
            <Route path="/give-feedback" element={<GiveFeedback user={user} />} />
            <Route path="/feedback-history" element={<FeedbackHistory user={user} />} />
            <Route path="/hr" element={<HRDashboard user={user} />} />
            <Route path="/all-feedback" element={<AllFeedback user={user} />} />
            <Route path="/admin" element={<AdminPanel user={user} />} />
            <Route path="/sync" element={<ShotGridSync user={user} />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

const WelcomeCard = ({ user }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        if (['super_admin', 'hr'].includes(user.appRole)) {
          const res = await API.get('/admin/stats');
          setStats(res.data);
        } else if (['team_lead', 'associate_tl'].includes(user.appRole)) {
          const [teamRes, fbRes] = await Promise.all([
            API.get('/users/my-team'),
            API.get('/feedback/my-team')
          ]);
          setStats({
            teamSize: teamRes.data.teamMembers.length,
            totalFeedbacks: fbRes.data.feedbacks.length,
            submitted: fbRes.data.feedbacks.filter(f => f.status === 'submitted').length,
            drafts: fbRes.data.feedbacks.filter(f => f.status === 'draft').length
          });
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [user]);

  if (loading) return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;

  return (
    <div>
      <Title level={2}>Welcome back, {user.firstName}! 👋</Title>
      <Text type="secondary" style={{ fontSize: 16 }}>
        {user.designation} — {user.department} Department
      </Text>

      {stats && ['team_lead', 'associate_tl'].includes(user.appRole) && (
        <Row gutter={16} style={{ marginTop: 24 }}>
          <Col span={6}>
            <Card><Statistic title="Team Members" value={stats.teamSize} prefix={<TeamOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Total Feedback" value={stats.totalFeedbacks} prefix={<FormOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Submitted" value={stats.submitted} valueStyle={{ color: '#2ecc71' }} prefix={<CheckCircleOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Drafts" value={stats.drafts} valueStyle={{ color: '#f39c12' }} prefix={<ClockCircleOutlined />} /></Card>
          </Col>
        </Row>
      )}

      {stats && ['super_admin', 'hr'].includes(user.appRole) && (
        <Row gutter={16} style={{ marginTop: 24 }}>
          <Col span={6}>
            <Card><Statistic title="Total Users" value={stats.totalUsers} prefix={<TeamOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Artists" value={stats.totalArtists} prefix={<UserOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Submitted" value={stats.submittedFeedbacks} valueStyle={{ color: '#2ecc71' }} prefix={<CheckCircleOutlined />} /></Card>
          </Col>
          <Col span={6}>
            <Card><Statistic title="Drafts" value={stats.draftFeedbacks} valueStyle={{ color: '#f39c12' }} prefix={<ClockCircleOutlined />} /></Card>
          </Col>
        </Row>
      )}
    </div>
  );
};

export default Dashboard;