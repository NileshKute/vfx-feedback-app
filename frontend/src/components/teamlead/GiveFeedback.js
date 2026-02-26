import React, { useState, useEffect } from 'react';
import { Typography, Card, Select, Slider, Input, Button, Rate, Form, message, Space, DatePicker, Tag, Spin } from 'antd';
import { SaveOutlined, SendOutlined, UserOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import API from '../../services/api';

const { Title, Text } = Typography;
const { TextArea } = Input;

const GiveFeedback = ({ user }) => {
  const [teamMembers, setTeamMembers] = useState([]);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(dayjs());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingFeedback, setExistingFeedback] = useState(null);
  const [form] = Form.useForm();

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

  const handleArtistChange = async (artistId) => {
    setSelectedArtist(artistId);
    await checkExistingFeedback(artistId, selectedMonth);
  };

  const handleMonthChange = async (date) => {
    setSelectedMonth(date);
    if (selectedArtist) {
      await checkExistingFeedback(selectedArtist, date);
    }
  };

  const checkExistingFeedback = async (artistId, date) => {
    try {
      const month = date.month() + 1;
      const year = date.year();
      const response = await API.get(`/feedback/my-team?month=${month}&year=${year}`);
      const existing = response.data.feedbacks.find(f => f.artistId === artistId);

      if (existing) {
        setExistingFeedback(existing);
        form.setFieldsValue({
          workingPercentage: existing.workingPercentage,
          qualityRating: existing.qualityRating,
          speedRating: existing.speedRating,
          communicationRating: existing.communicationRating,
          initiativeRating: existing.initiativeRating,
          comment: existing.comment
        });
      } else {
        setExistingFeedback(null);
        form.resetFields();
      }
    } catch (error) {
      console.error('Error checking existing feedback:', error);
    }
  };

  const handleSubmit = async (status) => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      const payload = {
        artistId: selectedArtist,
        month: selectedMonth.month() + 1,
        year: selectedMonth.year(),
        workingPercentage: values.workingPercentage,
        qualityRating: values.qualityRating,
        speedRating: values.speedRating,
        communicationRating: values.communicationRating,
        initiativeRating: values.initiativeRating,
        comment: values.comment,
        status: status
      };

      await API.post('/feedback', payload);

      if (status === 'submitted') {
        message.success('Feedback submitted successfully!');
      } else {
        message.success('Draft saved!');
      }

      await checkExistingFeedback(selectedArtist, selectedMonth);
    } catch (error) {
      if (error.response) {
        message.error(error.response.data.error);
      } else if (error.errorFields) {
        message.error('Please fill all required fields');
      }
    } finally {
      setSaving(false);
    }
  };

  const getArtistName = (id) => {
    const artist = teamMembers.find(m => m.id === id);
    return artist ? `${artist.firstName} ${artist.lastName}` : '';
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <Title level={3} style={{ marginBottom: 4 }}>Give Feedback</Title>
        <Text type="secondary">Provide monthly performance feedback for your team members</Text>
      </div>

      {/* Artist & Month Selection */}
      <Card style={{ marginBottom: 16 }}>
        <Space size="large" wrap>
          <div>
            <Text strong>Select Artist:</Text>
            <br />
            <Select
              style={{ width: 250, marginTop: 8 }}
              placeholder="Choose team member"
              value={selectedArtist}
              onChange={handleArtistChange}
              options={teamMembers.map(m => ({
                value: m.id,
                label: `${m.firstName} ${m.lastName} — ${m.designation}`
              }))}
            />
          </div>
          <div>
            <Text strong>Select Month:</Text>
            <br />
            <DatePicker
              picker="month"
              value={selectedMonth}
              onChange={handleMonthChange}
              style={{ width: 200, marginTop: 8 }}
              disabledDate={(current) => current && current > dayjs().endOf('month')}
            />
          </div>
          {existingFeedback && (
            <div style={{ marginTop: 24 }}>
              <Tag color={
                existingFeedback.status === 'submitted' ? 'green' :
                existingFeedback.status === 'locked' ? 'red' :
                existingFeedback.status === 'reviewed' ? 'blue' : 'orange'
              }>
                {existingFeedback.status.toUpperCase()}
              </Tag>
            </div>
          )}
        </Space>
      </Card>

      {/* Feedback Form */}
      {selectedArtist && (
        <Card title={`Feedback for ${getArtistName(selectedArtist)} — ${selectedMonth.format('MMMM YYYY')}`}>
          <Form form={form} layout="vertical">

            {/* Working Percentage */}
            <Form.Item
              name="workingPercentage"
              label={<Text strong>Overall Working Performance (%)</Text>}
              rules={[{ required: true, message: 'Required' }]}
              initialValue={70}
            >
              <Slider
                min={0}
                max={100}
                marks={{
                  0: '0%',
                  25: '25%',
                  50: '50%',
                  75: '75%',
                  100: '100%'
                }}
                tooltip={{ formatter: (val) => `${val}%` }}
              />
            </Form.Item>

            {/* Ratings */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Form.Item
                name="qualityRating"
                label={<Text strong>Quality of Work</Text>}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Rate />
              </Form.Item>

              <Form.Item
                name="speedRating"
                label={<Text strong>Speed / Efficiency</Text>}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Rate />
              </Form.Item>

              <Form.Item
                name="communicationRating"
                label={<Text strong>Communication</Text>}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Rate />
              </Form.Item>

              <Form.Item
                name="initiativeRating"
                label={<Text strong>Initiative / Proactiveness</Text>}
                rules={[{ required: true, message: 'Required' }]}
              >
                <Rate />
              </Form.Item>
            </div>

            {/* Comment */}
            <Form.Item
              name="comment"
              label={<Text strong>Comments / Detailed Feedback</Text>}
              rules={[{ required: true, message: 'Please provide comments' }]}
            >
              <TextArea
                rows={4}
                placeholder="Provide detailed feedback about the artist's performance this month..."
                maxLength={2000}
                showCount
              />
            </Form.Item>

            {/* Action Buttons */}
            <Form.Item>
              <Space>
                <Button
                  icon={<SaveOutlined />}
                  onClick={() => handleSubmit('draft')}
                  loading={saving}
                  disabled={existingFeedback?.status === 'locked'}
                >
                  Save as Draft
                </Button>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={() => handleSubmit('submitted')}
                  loading={saving}
                  disabled={existingFeedback?.status === 'locked'}
                  style={{ backgroundColor: '#e94560', borderColor: '#e94560' }}
                >
                  Submit to HR
                </Button>
                {existingFeedback?.status === 'locked' && (
                  <Text type="danger">This feedback has been locked and cannot be edited.</Text>
                )}
              </Space>
            </Form.Item>
          </Form>
        </Card>
      )}
    </div>
  );
};

export default GiveFeedback;