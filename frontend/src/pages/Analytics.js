import React, { useState } from 'react';
import { useQuery } from 'react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ordersAPI, invoicesAPI } from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#FF6B9D'];

export default function Analytics() {
  const [dateRange, setDateRange] = useState('30');

  const { data: orderAnalytics, isLoading: ordersLoading } = useQuery(
    ['orderAnalytics', dateRange],
    () => ordersAPI.getAnalytics().then((res) => res.data.data)
  );

  const { data: revenueAnalytics, isLoading: revenueLoading } = useQuery(
    ['revenueAnalytics', dateRange],
    () => invoicesAPI.getRevenueAnalytics().then((res) => res.data.data)
  );

  if (ordersLoading || revenueLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  // Prepare data for charts
  const orderStatusData = [
    { name: 'Pending', value: parseInt(orderAnalytics?.pending_orders || 0) },
    { name: 'Confirmed', value: parseInt(orderAnalytics?.confirmed_orders || 0) },
    { name: 'Shipped', value: parseInt(orderAnalytics?.shipped_orders || 0) },
    { name: 'Delivered', value: parseInt(orderAnalytics?.delivered_orders || 0) },
    { name: 'Cancelled', value: parseInt(orderAnalytics?.cancelled_orders || 0) },
  ];

  const revenueData = [
    { name: 'Total Billed', value: parseFloat(revenueAnalytics?.total_billed || 0) },
    { name: 'Total Collected', value: parseFloat(revenueAnalytics?.total_collected || 0) },
    { name: 'Outstanding', value: parseFloat(revenueAnalytics?.outstanding_balance || 0) },
  ];

  const invoiceStatusData = [
    { name: 'Paid', value: parseInt(revenueAnalytics?.paid_invoices || 0) },
    { name: 'Partial', value: parseInt(revenueAnalytics?.partial_paid_invoices || 0) },
    { name: 'Pending', value: parseInt(revenueAnalytics?.pending_invoices || 0) },
    { name: 'Overdue', value: parseInt(revenueAnalytics?.overdue_invoices || 0) },
  ];

  // Mock trend data (in production, this would come from API)
  const trendData = [
    { month: 'Jan', orders: 45, revenue: 12500 },
    { month: 'Feb', orders: 52, revenue: 15200 },
    { month: 'Mar', orders: 61, revenue: 18900 },
    { month: 'Apr', orders: 58, revenue: 17100 },
    { month: 'May', orders: 67, revenue: 21300 },
    { month: 'Jun', orders: 72, revenue: 23800 },
  ];

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" sx={{ fontWeight: 600 }}>
          Analytics & Reports
        </Typography>
        <FormControl sx={{ minWidth: 150 }}>
          <InputLabel>Date Range</InputLabel>
          <Select
            value={dateRange}
            label="Date Range"
            onChange={(e) => setDateRange(e.target.value)}
          >
            <MenuItem value="7">Last 7 days</MenuItem>
            <MenuItem value="30">Last 30 days</MenuItem>
            <MenuItem value="90">Last 90 days</MenuItem>
            <MenuItem value="365">Last year</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Orders
              </Typography>
              <Typography variant="h4" fontWeight={600}>
                {orderAnalytics?.total_orders || 0}
              </Typography>
              <Typography variant="body2" color="success.main">
                {orderAnalytics?.unique_customers || 0} customers
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Total Revenue
              </Typography>
              <Typography variant="h4" fontWeight={600}>
                ${(revenueAnalytics?.total_collected || 0).toLocaleString()}
              </Typography>
              <Typography variant="body2" color="primary">
                {revenueAnalytics?.total_invoices || 0} invoices
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Avg Order Value
              </Typography>
              <Typography variant="h4" fontWeight={600}>
                ${(orderAnalytics?.avg_order_value || 0).toFixed(2)}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Per order
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                Outstanding
              </Typography>
              <Typography variant="h4" fontWeight={600} color="error.main">
                ${(revenueAnalytics?.outstanding_balance || 0).toLocaleString()}
              </Typography>
              <Typography variant="body2" color="error">
                {revenueAnalytics?.overdue_invoices || 0} overdue
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* Order Trends */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Order & Revenue Trends
              </Typography>
              <ResponsiveContainer width="100%" height={350}>
                <AreaChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="orders"
                    stroke="#8884d8"
                    fill="#8884d8"
                    fillOpacity={0.6}
                    name="Orders"
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="revenue"
                    stroke="#82ca9d"
                    fill="#82ca9d"
                    fillOpacity={0.6}
                    name="Revenue ($)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Order Status Distribution */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Order Status
              </Typography>
              <ResponsiveContainer width="100%" height={350}>
                <PieChart>
                  <Pie
                    data={orderStatusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      `${name}: ${(percent * 100).toFixed(0)}%`
                    }
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {orderStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Revenue Breakdown */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Revenue Breakdown
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={revenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                  <Bar dataKey="value" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Invoice Status */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Invoice Status Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={invoiceStatusData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="name" type="category" />
                  <Tooltip />
                  <Bar dataKey="value" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Performance Metrics */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Performance Metrics
              </Typography>
              <Grid container spacing={3}>
                <Grid item xs={12} sm={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="primary" fontWeight={600}>
                      {((parseFloat(orderAnalytics?.delivered_orders || 0) /
                        parseFloat(orderAnalytics?.total_orders || 1)) *
                        100).toFixed(1)}
                      %
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Delivery Success Rate
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="success.main" fontWeight={600}>
                      {((parseFloat(revenueAnalytics?.total_collected || 0) /
                        parseFloat(revenueAnalytics?.total_billed || 1)) *
                        100).toFixed(1)}
                      %
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Collection Rate
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Box textAlign="center" p={2}>
                    <Typography variant="h3" color="warning.main" fontWeight={600}>
                      {((parseFloat(orderAnalytics?.cancelled_orders || 0) /
                        parseFloat(orderAnalytics?.total_orders || 1)) *
                        100).toFixed(1)}
                      %
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Cancellation Rate
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
