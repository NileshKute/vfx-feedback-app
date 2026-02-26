import React, { useState, useEffect } from 'react';
import { Typography, Card, Row, Col, Statistic, Spin, message } from 'antd';
import { TeamOutlined, FormOutlined, CheckCircleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import API from '../../services/api';

const { Title, Text } = Typography;
const COLORS = ['#e94560', '#0f3460', '#16213e', '#533483', '#e94560', '#2ecc71', '#f39c12', '#e74c3c'];

const HRDashboard = ({ user }) => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [feedbackRes, usersRes] = await Promise.all([
        API.get('/feedback/all'),
        API.get('/users/all')
      ]);
      setFeedbacks(feedbackRes.data.feedbacks);
      setUsers(usersRes.data.users);
    } catch (error) {
      message.error('Failed to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;
  }

  // Stats
  const totalArtists = users.filter(u => u.appRole === 'artist').length;
  const totalTeamLeads = users.filter(u => u.appRole === 'team_lead').length;
  const submittedFeedbacks = feedbacks.filter(f => f.status === 'submitted').length;
  const draftFeedbacks = feedbacks.filter(f => f.status === 'draft').length;

  // Department-wise average performance
  const deptData = {};
  feedbacks.forEach(f => {
    const dept = f.artist?.department || 'Unknown';
    if (!deptData[dept]) {
      deptData[dept] = { total: 0, count: 0 };
    }
    if (f.workingPercentage) {
      deptData[dept].total += f.workingPercentage;
      deptData[dept].count += 1;
    }
  });
  const deptChartData = Object.entries(deptData).map(([dept, data]) => ({
    department: dept,
    avgPerformance: Math.round(data.total / data.count)
  }));

  // Status distribution
  const statusData = [
    { name: 'Submitted', value: submittedFeedbacks },
    { name: 'Draft', value: draftFeedbacks },
    { name: 'Reviewed', value: feedbacks.filter(f => f.status === 'reviewed').length },
    { name: 'Locked', value: feedbacks.filter(f => f.status === 'locked').length }
  ].filter(d => d.value > 0);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>HR Dashboard</Title>
        <Text type="secondary">Overview of all feedback and team performance</Text>
      </div>

      {/* Stats Cards */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="Total Artists"
              value={totalArtists}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#e94560' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Team Leads"
              value={totalTeamLeads}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#0f3460' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Submitted"
              value={submittedFeedbacks}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#2ecc71' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Pending (Draft)"
              value={draftFeedbacks}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#f39c12' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Charts */}
      <Row gutter={16}>
        <Col span={14}>
          <Card title="Department-wise Average Performance">
            {deptChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={deptChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="department" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip formatter={(val) => `${val}%`} />
                  <Bar dataKey="avgPerformance" fill="#e94560" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Text type="secondary">No feedback data yet</Text>
            )}
          </Card>
        </Col>
        <Col span={10}>
          <Card title="Feedback Status Distribution">
            {statusData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Text type="secondary">No feedback data yet</Text>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default HRDashboard;