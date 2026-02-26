import React, { useState, useEffect } from 'react';
import { Typography, Card, Table, Tag, Rate, Select, DatePicker, Space, Spin, message, Progress } from 'antd';
import dayjs from 'dayjs';
import API from '../../services/api';

const { Title, Text } = Typography;

const FeedbackHistory = ({ user }) => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterMonth, setFilterMonth] = useState(null);

  useEffect(() => {
    fetchFeedbacks();
  }, [filterMonth]);

  const fetchFeedbacks = async () => {
    try {
      setLoading(true);
      let url = '/feedback/my-team';
      const params = [];
      if (filterMonth) {
        params.push(`month=${filterMonth.month() + 1}`);
        params.push(`year=${filterMonth.year()}`);
      }
      if (params.length) url += '?' + params.join('&');

      const response = await API.get(url);
      setFeedbacks(response.data.feedbacks);
    } catch (error) {
      message.error('Failed to fetch feedback history');
    } finally {
      setLoading(false);
    }
  };

  const statusColors = {
    draft: 'orange',
    submitted: 'green',
    reviewed: 'blue',
    locked: 'red'
  };

  const columns = [
    {
      title: 'Artist',
      key: 'artist',
      render: (_, record) => (
        <Text strong>{record.artist?.firstName} {record.artist?.lastName}</Text>
      )
    },
    {
      title: 'Month',
      key: 'month',
      render: (_, record) => (
        <Text>{dayjs().month(record.month - 1).format('MMMM')} {record.year}</Text>
      )
    },
    {
      title: 'Performance',
      key: 'workingPercentage',
      render: (_, record) => (
        <Progress
          percent={record.workingPercentage}
          size="small"
          status={record.workingPercentage >= 75 ? 'success' : record.workingPercentage >= 50 ? 'normal' : 'exception'}
          style={{ width: 120 }}
        />
      )
    },
    {
      title: 'Quality',
      dataIndex: 'qualityRating',
      key: 'quality',
      render: (val) => <Rate disabled value={val} style={{ fontSize: 14 }} />
    },
    {
      title: 'Speed',
      dataIndex: 'speedRating',
      key: 'speed',
      render: (val) => <Rate disabled value={val} style={{ fontSize: 14 }} />
    },
    {
      title: 'Communication',
      dataIndex: 'communicationRating',
      key: 'communication',
      render: (val) => <Rate disabled value={val} style={{ fontSize: 14 }} />
    },
    {
      title: 'Initiative',
      dataIndex: 'initiativeRating',
      key: 'initiative',
      render: (val) => <Rate disabled value={val} style={{ fontSize: 14 }} />
    },
    {
      title: 'Comment',
      dataIndex: 'comment',
      key: 'comment',
      ellipsis: true,
      width: 200,
      render: (text) => <Text type="secondary">{text}</Text>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={statusColors[status]}>{status.toUpperCase()}</Tag>
      )
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>Feedback History</Title>
        <Text type="secondary">View all feedback you have submitted</Text>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space>
          <Text strong>Filter by Month:</Text>
          <DatePicker
            picker="month"
            value={filterMonth}
            onChange={setFilterMonth}
            placeholder="All months"
            allowClear
            style={{ width: 200 }}
          />
          <Text type="secondary">Total: {feedbacks.length} feedback(s)</Text>
        </Space>
      </Card>

      <Card>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>
        ) : (
          <Table
            columns={columns}
            dataSource={feedbacks}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1200 }}
            locale={{ emptyText: 'No feedback submitted yet' }}
          />
        )}
      </Card>
    </div>
  );
};

export default FeedbackHistory;