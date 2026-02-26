import React, { useState, useEffect } from 'react';
import { Typography, Card, Table, Tag, Select, Button, Space, Spin, message, Modal, Popconfirm, Input, Row, Col, Statistic, Tabs } from 'antd';
import { UserOutlined, SyncOutlined, EditOutlined, CheckCircleOutlined, StopOutlined, SearchOutlined, TeamOutlined, FilterOutlined } from '@ant-design/icons';
import API from '../../services/api';

const { Title, Text } = Typography;

const AdminPanel = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState(null);
  const [editRole, setEditRole] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editReportingTo, setEditReportingTo] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filterDept, setFilterDept] = useState(null);
  const [filterRole, setFilterRole] = useState(null);
  const [filterStatus, setFilterStatus] = useState('active');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await API.get('/users/all');
      setUsers(response.data.users);
    } catch (error) {
      message.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (record) => {
    setEditingUser(record);
    setEditRole(record.appRole);
    setEditDepartment(record.department || '');
    setEditDesignation(record.designation || '');
    setEditReportingTo(record.reportingToId);
    setModalVisible(true);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await API.put(`/admin/users/${editingUser.id}`, {
        appRole: editRole,
        reportingToId: editReportingTo,
        department: editDepartment,
        designation: editDesignation
      });
      message.success('User updated successfully');
      setModalVisible(false);
      fetchUsers();
    } catch (error) {
      message.error(error.response?.data?.error || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (userId, currentStatus) => {
    try {
      await API.put(`/admin/users/${userId}`, {
        isActive: !currentStatus
      });
      message.success(`User ${currentStatus ? 'deactivated' : 'activated'}`);
      fetchUsers();
    } catch (error) {
      message.error('Failed to update user status');
    }
  };

  const roleColors = {
    super_admin: 'red',
    hr: 'purple',
    cco: 'gold',
    supervisor: 'blue',
    team_lead: 'green',
    associate_tl: 'cyan',
    artist: 'default',
    line_producer: 'orange',
    prod_coordinator: 'lime'
  };

  const roleLabels = {
    super_admin: 'Super Admin',
    hr: 'HR',
    cco: 'CCO / Head',
    supervisor: 'Supervisor',
    team_lead: 'Team Lead',
    associate_tl: 'Associate TL',
    artist: 'Artist',
    line_producer: 'Line Producer',
    prod_coordinator: 'Prod Coordinator'
  };

  const roleOptions = Object.entries(roleLabels).map(([value, label]) => ({ value, label }));

  // Get unique departments and managers
  const departments = [...new Set(users.map(u => u.department).filter(Boolean))].sort();
  const managers = users.filter(u =>
    ['team_lead', 'associate_tl', 'supervisor', 'cco', 'super_admin'].includes(u.appRole) && u.isActive
  );

  // Filter users
  const filteredUsers = users.filter(u => {
    if (searchText) {
      const search = searchText.toLowerCase();
      const match = `${u.firstName} ${u.lastName} ${u.username} ${u.email}`.toLowerCase().includes(search);
      if (!match) return false;
    }
    if (filterDept && u.department !== filterDept) return false;
    if (filterRole && u.appRole !== filterRole) return false;
    if (filterStatus === 'active' && !u.isActive) return false;
    if (filterStatus === 'inactive' && u.isActive) return false;
    return true;
  });

  // Stats
  const activeUsers = users.filter(u => u.isActive);
  const deptStats = {};
  activeUsers.forEach(u => {
    const dept = u.department || 'Unassigned';
    deptStats[dept] = (deptStats[dept] || 0) + 1;
  });

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 60,
      sorter: (a, b) => a.id - b.id
    },
    {
      title: 'Name',
      key: 'name',
      sorter: (a, b) => (a.firstName || '').localeCompare(b.firstName || ''),
      render: (_, record) => (
        <div>
          <Text strong>{record.firstName} {record.lastName}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{record.username}</Text>
        </div>
      )
    },
    {
      title: 'Email',
      dataIndex: 'email',
      key: 'email',
      ellipsis: true
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: (text) => text ? <Tag color="purple">{text}</Tag> : <Text type="secondary">—</Text>
    },
    {
      title: 'Designation',
      dataIndex: 'designation',
      key: 'designation',
      ellipsis: true
    },
    {
      title: 'App Role',
      dataIndex: 'appRole',
      key: 'appRole',
      render: (role) => <Tag color={roleColors[role]}>{roleLabels[role] || role}</Tag>
    },
    {
      title: 'Reports To',
      key: 'reportsTo',
      render: (_, record) => {
        if (record.reportingTo) {
          return <Text>{record.reportingTo.firstName} {record.reportingTo.lastName}</Text>;
        }
        return <Text type="secondary">—</Text>;
      }
    },
    {
      title: 'Status',
      key: 'status',
      width: 80,
      render: (_, record) => (
        record.isActive ?
          <Tag color="green">Active</Tag> :
          <Tag color="red">Inactive</Tag>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            Edit
          </Button>
          <Popconfirm
            title={`${record.isActive ? 'Deactivate' : 'Activate'} this user?`}
            onConfirm={() => handleToggleActive(record.id, record.isActive)}
          >
            <Button
              size="small"
              danger={record.isActive}
              icon={record.isActive ? <StopOutlined /> : <CheckCircleOutlined />}
            >
              {record.isActive ? 'Off' : 'On'}
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>Admin Panel — User Management</Title>
        <Text type="secondary">Manage users, roles, departments, and reporting hierarchy</Text>
      </div>

      {/* Stats Row */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={4}>
          <Card size="small"><Statistic title="Total Active" value={activeUsers.length} prefix={<TeamOutlined />} /></Card>
        </Col>
        <Col span={4}>
          <Card size="small"><Statistic title="Artists" value={activeUsers.filter(u => u.appRole === 'artist').length} /></Card>
        </Col>
        <Col span={4}>
          <Card size="small"><Statistic title="Team Leads" value={activeUsers.filter(u => u.appRole === 'team_lead').length} /></Card>
        </Col>
        <Col span={4}>
          <Card size="small"><Statistic title="Supervisors" value={activeUsers.filter(u => ['supervisor', 'cco'].includes(u.appRole)).length} /></Card>
        </Col>
        <Col span={4}>
          <Card size="small"><Statistic title="Production" value={activeUsers.filter(u => ['line_producer', 'prod_coordinator'].includes(u.appRole)).length} /></Card>
        </Col>
        <Col span={4}>
          <Card size="small"><Statistic title="Departments" value={departments.length} /></Card>
        </Col>
      </Row>

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <Space wrap size="middle">
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search name, username, email..."
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            style={{ width: 280 }}
            allowClear
          />
          <Select
            placeholder="Department"
            value={filterDept}
            onChange={setFilterDept}
            allowClear
            style={{ width: 180 }}
            options={departments.map(d => ({ value: d, label: d }))}
            showSearch
          />
          <Select
            placeholder="Role"
            value={filterRole}
            onChange={setFilterRole}
            allowClear
            style={{ width: 180 }}
            options={roleOptions}
          />
          <Select
            value={filterStatus}
            onChange={setFilterStatus}
            style={{ width: 120 }}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]}
          />
          <Text type="secondary">
            Showing {filteredUsers.length} of {users.length} users
          </Text>
        </Space>
      </Card>

      {/* Users Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredUsers}
          rowKey="id"
          pagination={{ pageSize: 20, showSizeChanger: true, pageSizeOptions: ['10', '20', '50', '100'] }}
          scroll={{ x: 1400 }}
          size="middle"
        />
      </Card>

      {/* Edit Modal */}
      <Modal
        title={`Edit: ${editingUser?.firstName} ${editingUser?.lastName} (${editingUser?.username})`}
        open={modalVisible}
        onOk={handleSave}
        onCancel={() => setModalVisible(false)}
        confirmLoading={saving}
        okText="Save Changes"
        width={500}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
          <div>
            <Text strong>App Role:</Text>
            <Select
              style={{ width: '100%', marginTop: 4 }}
              value={editRole}
              onChange={setEditRole}
              options={roleOptions}
            />
          </div>
          <div>
            <Text strong>Department:</Text>
            <Select
              style={{ width: '100%', marginTop: 4 }}
              value={editDepartment}
              onChange={setEditDepartment}
              showSearch
              options={departments.map(d => ({ value: d, label: d }))}
            />
          </div>
          <div>
            <Text strong>Designation:</Text>
            <Input
              style={{ marginTop: 4 }}
              value={editDesignation}
              onChange={e => setEditDesignation(e.target.value)}
            />
          </div>
          <div>
            <Text strong>Reports To:</Text>
            <Select
              style={{ width: '100%', marginTop: 4 }}
              value={editReportingTo}
              onChange={setEditReportingTo}
              allowClear
              showSearch
              placeholder="Select manager"
              filterOption={(input, option) =>
                (option?.label || '').toLowerCase().includes(input.toLowerCase())
              }
              options={managers
                .filter(m => m.id !== editingUser?.id)
                .map(m => ({
                  value: m.id,
                  label: `${m.firstName} ${m.lastName} — ${m.department} (${roleLabels[m.appRole] || m.appRole})`
                }))
              }
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminPanel;