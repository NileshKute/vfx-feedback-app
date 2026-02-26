import React, { useState, useEffect } from 'react';
import { Table, Typography, Tag, Card, Avatar, Space, Spin, message, Progress, DatePicker, Modal, Button, Descriptions } from 'antd';
import { MailOutlined, ClockCircleOutlined, EyeOutlined, CalendarOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import API from '../../services/api';

const { Title, Text } = Typography;

const MyTeam = ({ user }) => {
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Monthly summary modal
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [monthlyModalVisible, setMonthlyModalVisible] = useState(false);

  // Daily detail modal
  const [dailyData, setDailyData] = useState([]);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyModalVisible, setDailyModalVisible] = useState(false);
  const [dailyMonth, setDailyMonth] = useState(dayjs());
  const [dailyArtist, setDailyArtist] = useState(null);

  useEffect(() => {
    fetchTeam();
  }, []);

  const fetchTeam = async () => {
    try {
      const response = await API.get('/users/my-team');
      setTeamMembers(response.data.teamMembers);
    } catch (error) {
      message.error('Failed to fetch team members');
    } finally {
      setLoading(false);
    }
  };

  const viewMonthlyHistory = async (artist) => {
    setSelectedArtist(artist);
    try {
      const response = await API.get(`/users/${artist.id}`);
      setAttendanceHistory(response.data.user.AttendanceSummaries || []);
      setMonthlyModalVisible(true);
    } catch (error) {
      message.error('Failed to fetch attendance');
    }
  };

  const viewDailyAttendance = async (artist, month) => {
    setDailyArtist(artist);
    setDailyMonth(month || dayjs());
    setDailyModalVisible(true);
    fetchDailyData(artist.id, month || dayjs());
  };

  const fetchDailyData = async (artistId, month) => {
    setDailyLoading(true);
    try {
      const response = await API.get(`/users/${artistId}/attendance-daily?month=${month.month() + 1}&year=${month.year()}`);
      setDailyData(response.data.dailyRecords || []);
    } catch (error) {
      message.error('Failed to fetch daily attendance');
      setDailyData([]);
    } finally {
      setDailyLoading(false);
    }
  };

  const handleDailyMonthChange = (date) => {
    setDailyMonth(date);
    if (dailyArtist) {
      fetchDailyData(dailyArtist.id, date);
    }
  };

  // Team table columns
  const columns = [
    {
      title: 'Artist',
      key: 'name',
      render: (_, record) => (
        <Space>
          <Avatar style={{ backgroundColor: '#e94560' }}>
            {record.firstName?.charAt(0)}
          </Avatar>
          <div>
            <Text strong>{record.firstName} {record.lastName}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              <MailOutlined /> {record.email}
            </Text>
          </div>
        </Space>
      )
    },
    {
      title: 'Designation',
      dataIndex: 'designation',
      key: 'designation',
      render: (text) => <Tag color="blue">{text || 'Artist'}</Tag>
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: (text) => <Tag color="purple">{text}</Tag>
    },
    {
      title: 'Days Present',
      key: 'daysPresent',
      render: (_, record) => {
        const att = record.AttendanceSummaries?.[0];
        if (!att) return <Text type="secondary">No data</Text>;
        const percent = Math.round((att.daysPresent / att.totalWorkingDays) * 100);
        return (
          <Progress
            percent={percent}
            size="small"
            status={percent >= 80 ? 'success' : percent >= 60 ? 'normal' : 'exception'}
            style={{ width: 100 }}
            format={() => `${att.daysPresent}/${att.totalWorkingDays}`}
          />
        );
      }
    },
    {
      title: 'Total Hours',
      key: 'totalHours',
      render: (_, record) => {
        const att = record.AttendanceSummaries?.[0];
        if (!att) return <Text type="secondary">—</Text>;
        return (
          <div>
            <Text strong>{att.totalHoursWorked?.toFixed(1)}h</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              <ClockCircleOutlined /> {att.avgHoursPerDay?.toFixed(1)}h/day
            </Text>
          </div>
        );
      }
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button size="small" icon={<CalendarOutlined />} onClick={() => viewDailyAttendance(record)}>
            Day View
          </Button>
          <Button size="small" icon={<EyeOutlined />} onClick={() => viewMonthlyHistory(record)}>
            Monthly
          </Button>
        </Space>
      )
    }
  ];

  // Daily attendance columns
  const dailyColumns = [
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      render: (text) => {
        const d = dayjs(text);
        const isWeekend = d.day() === 0;
        return (
          <Text style={{ color: isWeekend ? '#ff4d4f' : 'inherit' }}>
            {d.format('DD MMM (ddd)')}
          </Text>
        );
      }
    },
    {
      title: 'In Time',
      dataIndex: 'inTime',
      key: 'inTime',
      render: (text) => text ? (
        <Tag color="green">{text}</Tag>
      ) : (
        <Text type="secondary">—</Text>
      )
    },
    {
      title: 'Out Time',
      dataIndex: 'outTime',
      key: 'outTime',
      render: (text) => text ? (
        <Tag color="orange">{text}</Tag>
      ) : (
        <Text type="secondary">—</Text>
      )
    },
    {
      title: 'Work Hours',
      dataIndex: 'workHours',
      key: 'workHours',
      render: (val) => {
        if (!val) return <Text type="secondary">—</Text>;
        let color = 'red';
        if (val >= 9) color = 'green';
        else if (val >= 7) color = 'blue';
        else if (val >= 4) color = 'orange';
        return <Tag color={color}>{val.toFixed(1)}h</Tag>;
      }
    },
    {
      title: 'SG Hours',
      dataIndex: 'loggedHours',
      key: 'loggedHours',
      render: (val) => val ? <Text>{val.toFixed(1)}h</Text> : <Text type="secondary">—</Text>
    },
    {
      title: 'Mandays',
      dataIndex: 'mandays',
      key: 'mandays',
      render: (val) => val ? <Tag>{val}</Tag> : <Text type="secondary">—</Text>
    }
  ];

  // Calculate daily summary
  const dailySummary = {
    totalDays: dailyData.length,
    totalWorkHours: dailyData.reduce((sum, d) => sum + (d.workHours || 0), 0),
    totalLoggedHours: dailyData.reduce((sum, d) => sum + (d.loggedHours || 0), 0),
    avgWorkHours: dailyData.length > 0
      ? dailyData.reduce((sum, d) => sum + (d.workHours || 0), 0) / dailyData.length
      : 0
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>My Team</Title>
        <Text type="secondary">
          {teamMembers.length} artist{teamMembers.length !== 1 ? 's' : ''} reporting to you
        </Text>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={teamMembers}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'No team members found.' }}
        />
      </Card>

      {/* Monthly History Modal */}
      <Modal
        title={`Monthly Attendance — ${selectedArtist?.firstName} ${selectedArtist?.lastName}`}
        open={monthlyModalVisible}
        onCancel={() => setMonthlyModalVisible(false)}
        footer={null}
        width={700}
      >
        <Table
          columns={[
            {
              title: 'Month', key: 'month',
              render: (_, r) => <Text>{dayjs().month(r.month - 1).format('MMMM')} {r.year}</Text>
            },
            { title: 'Working Days', dataIndex: 'totalWorkingDays' },
            {
              title: 'Present', dataIndex: 'daysPresent',
              render: (v, r) => <Tag color={v >= r.totalWorkingDays * 0.8 ? 'green' : 'orange'}>{v} days</Tag>
            },
            {
              title: 'Absent', dataIndex: 'daysAbsent',
              render: (v) => <Tag color={v > 5 ? 'red' : 'default'}>{v} days</Tag>
            },
            {
              title: 'Total Hours', dataIndex: 'totalHoursWorked',
              render: (v) => <Text strong>{v?.toFixed(1)}h</Text>
            },
            {
              title: 'Avg/Day', dataIndex: 'avgHoursPerDay',
              render: (v) => <Tag color={v >= 9 ? 'green' : v >= 7 ? 'blue' : 'orange'}>{v?.toFixed(1)}h</Tag>
            }
          ]}
          dataSource={attendanceHistory}
          rowKey={(r) => `${r.month}-${r.year}`}
          pagination={false}
          locale={{ emptyText: 'No attendance data' }}
        />
      </Modal>

      {/* Daily Attendance Modal */}
      <Modal
        title={`Daily Attendance — ${dailyArtist?.firstName} ${dailyArtist?.lastName}`}
        open={dailyModalVisible}
        onCancel={() => setDailyModalVisible(false)}
        footer={null}
        width={850}
      >
        <Space style={{ marginBottom: 16 }}>
          <Text strong>Month:</Text>
          <DatePicker
            picker="month"
            value={dailyMonth}
            onChange={handleDailyMonthChange}
            disabledDate={(current) => current && current > dayjs().endOf('month')}
          />
        </Space>

        {!dailyLoading && dailyData.length > 0 && (
          <Descriptions bordered size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Days Present">{dailySummary.totalDays}</Descriptions.Item>
            <Descriptions.Item label="Total Work Hours">{dailySummary.totalWorkHours.toFixed(1)}h</Descriptions.Item>
            <Descriptions.Item label="Avg Hours/Day">{dailySummary.avgWorkHours.toFixed(1)}h</Descriptions.Item>
            <Descriptions.Item label="Total SG Logged">{dailySummary.totalLoggedHours.toFixed(1)}h</Descriptions.Item>
          </Descriptions>
        )}

        {dailyLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><Spin /></div>
        ) : (
          <Table
            columns={dailyColumns}
            dataSource={dailyData}
            rowKey="date"
            pagination={false}
            size="small"
            scroll={{ y: 400 }}
            locale={{ emptyText: 'No attendance data for this month' }}
          />
        )}
      </Modal>
    </div>
  );
};

export default MyTeam;