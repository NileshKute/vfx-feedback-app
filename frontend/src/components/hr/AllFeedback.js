import React, { useState, useEffect } from 'react';
import { Typography, Card, Table, Tag, Rate, DatePicker, Space, Spin, message, Select, Progress, Input, Button } from 'antd';
import { SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import API from '../../services/api';

const { Title, Text } = Typography;

const AllFeedback = ({ user }) => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterMonth, setFilterMonth] = useState(null);
  const [filterDept, setFilterDept] = useState(null);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    fetchFeedbacks();
  }, [filterMonth, filterDept]);

  const fetchFeedbacks = async () => {
    try {
      setLoading(true);
      let url = '/feedback/all';
      const params = [];
      if (filterMonth) {
        params.push(`month=${filterMonth.month() + 1}`);
        params.push(`year=${filterMonth.year()}`);
      }
      if (filterDept) params.push(`department=${filterDept}`);
      if (params.length) url += '?' + params.join('&');

      const response = await API.get(url);
      setFeedbacks(response.data.feedbacks);
    } catch (error) {
      message.error('Failed to fetch feedback');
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

  const filteredFeedbacks = feedbacks.filter(f => {
    if (!searchText) return true;
    const name = `${f.artist?.firstName} ${f.artist?.lastName}`.toLowerCase();
    return name.includes(searchText.toLowerCase());
  });

  // Get unique departments
  const departments = [...new Set(feedbacks.map(f => f.artist?.department).filter(Boolean))];

  const columns = [
    {
      title: 'Artist',
      key: 'artist',
      render: (_, record) => (
        <div>
          <Text strong>{record.artist?.firstName} {record.artist?.lastName}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{record.artist?.designation}</Text>
        </div>
      )
    },
    {
      title: 'Department',
      key: 'department',
      render: (_, record) => <Tag color="purple">{record.artist?.department}</Tag>
    },
    {
      title: 'Month',
      key: 'month',
      render: (_, record) => (
        <Text>{dayjs().month(record.month - 1).format('MMM')} {record.year}</Text>
      )
    },
    {
      title: 'Submitted By',
      key: 'submittedBy',
      render: (_, record) => (
        <Text>{record.submittedBy?.firstName} {record.submittedBy?.lastName}</Text>
      )
    },
    {
      title: 'Performance',
      key: 'performance',
      sorter: (a, b) => a.workingPercentage - b.workingPercentage,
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
      sorter: (a, b) => a.qualityRating - b.qualityRating,
      render: (val) => <Rate disabled value={val} style={{ fontSize: 12 }} />
    },
    {
      title: 'Speed',
      dataIndex: 'speedRating',
      render: (val) => <Rate disabled value={val} style={{ fontSize: 12 }} />
    },
    {
      title: 'Comment',
      dataIndex: 'comment',
      ellipsis: true,
      width: 200
    },
    {
      title: 'Status',
      dataIndex: 'status',
      filters: [
        { text: 'Draft', value: 'draft' },
        { text: 'Submitted', value: 'submitted' },
        { text: 'Reviewed', value: 'reviewed' },
        { text: 'Locked', value: 'locked' }
      ],
      onFilter: (value, record) => record.status === value,
      render: (status) => <Tag color={statusColors[status]}>{status.toUpperCase()}</Tag>
    }
  ];

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>All Feedback</Title>
        <Text type="secondary">View and manage feedback across all departments</Text>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search artist..."
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <DatePicker
            picker="month"
            value={filterMonth}
            onChange={setFilterMonth}
            placeholder="Filter month"
            allowClear
            style={{ width: 180 }}
          />
          <Select
            placeholder="Filter department"
            value={filterDept}
            onChange={setFilterDept}
            allowClear
            style={{ width: 180 }}
            options={departments.map(d => ({ value: d, label: d }))}
          />
          <Text type="secondary">
            Showing {filteredFeedbacks.length} of {feedbacks.length} feedback(s)
          </Text>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => {
              let url = 'http://192.168.1.108:5000/api/feedback/export';
              const params = [];
              if (filterMonth) {
                params.push(`month=${filterMonth.month() + 1}`);
                params.push(`year=${filterMonth.year()}`);
              }
              if (params.length) url += '?' + params.join('&');
              window.open(url, '_blank');
            }}
          >
            Export CSV
          </Button>
        </Space>
      </Card>

      <Card>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>
        ) : (
          <Table
            columns={columns}
            dataSource={filteredFeedbacks}
            rowKey="id"
            pagination={{ pageSize: 15, showSizeChanger: true }}
            scroll={{ x: 1400 }}
            locale={{ emptyText: 'No feedback found' }}
          />
        )}
      </Card>
    </div>
  );
};

export default AllFeedback;