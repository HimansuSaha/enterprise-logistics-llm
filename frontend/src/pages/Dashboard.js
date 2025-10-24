import React from 'react';
import { useQuery } from 'react-query';
import { useNavigate } from 'react-router-dom';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  TrendingUp,
  ShoppingCart,
  LocalShipping,
  Receipt,
  AttachMoney,
  Psychology,
} from '@mui/icons-material';
import { ordersAPI, shipmentsAPI, invoicesAPI, llmAPI } from '../services/api';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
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

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

function StatCard({ title, value, icon, color, trend, onClick }) {
  return (
    <Card sx={{ cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}>
      <CardContent>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography color="textSecondary" gutterBottom variant="body2">
              {title}
            </Typography>
            <Typography variant="h4" component="div" sx={{ fontWeight: 600 }}>
              {value}
            </Typography>
            {trend && (
              <Box display="flex" alignItems="center" mt={1}>
                <TrendingUp fontSize="small" sx={{ color: 'success.main', mr: 0.5 }} />
                <Typography variant="body2" color="success.main">
                  {trend}
                </Typography>
              </Box>
            )}
          </Box>
          <Box
            sx={{
              backgroundColor: color || 'primary.main',
              borderRadius: 2,
              p: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();

  // Fetch analytics data
  const { data: orderAnalytics, isLoading: ordersLoading } = useQuery(
    'orderAnalytics',
    () => ordersAPI.getAnalytics().then((res) => res.data.data)
  );

  const { data: revenueAnalytics, isLoading: revenueLoading } = useQuery(
    'revenueAnalytics',
    () => invoicesAPI.getRevenueAnalytics().then((res) => res.data.data)
  );

  const { data: llmCostAnalytics, isLoading: llmLoading } = useQuery(
    'llmCostAnalytics',
    () => llmAPI.getCostAnalytics({ fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() })
      .then((res) => res.data.data)
  );

  const { data: budgetStatus } = useQuery('budgetStatus', () =>
    llmAPI.getBudgetStatus().then((res) => res.data.data)
  );

  if (ordersLoading || revenueLoading || llmLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  // Prepare chart data
  const orderStatusData = [
    { name: 'Pending', value: orderAnalytics?.pending_orders || 0 },
    { name: 'Confirmed', value: orderAnalytics?.confirmed_orders || 0 },
    { name: 'Shipped', value: orderAnalytics?.shipped_orders || 0 },
    { name: 'Delivered', value: orderAnalytics?.delivered_orders || 0 },
    { name: 'Cancelled', value: orderAnalytics?.cancelled_orders || 0 },
  ];

  const invoiceStatusData = [
    { name: 'Paid', value: revenueAnalytics?.paid_invoices || 0 },
    { name: 'Partial', value: revenueAnalytics?.partial_paid_invoices || 0 },
    { name: 'Pending', value: revenueAnalytics?.pending_invoices || 0 },
    { name: 'Overdue', value: revenueAnalytics?.overdue_invoices || 0 },
  ];

  const totalLLMCost = llmCostAnalytics?.reduce((sum, item) => sum + parseFloat(item.total_cost || 0), 0) || 0;
  const totalRequests = llmCostAnalytics?.reduce((sum, item) => sum + parseInt(item.request_count || 0), 0) || 0;
  const avgCacheHitRate = llmCostAnalytics?.reduce((sum, item) => sum + parseFloat(item.cache_hit_rate || 0), 0) / (llmCostAnalytics?.length || 1) || 0;

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 600 }}>
        Dashboard Overview
      </Typography>

      {/* Budget Warning */}
      {budgetStatus && budgetStatus.usage_percentage > 80 && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          LLM Budget Alert: {budgetStatus.usage_percentage.toFixed(1)}% of budget used
          (${budgetStatus.current_spend_usd} / ${budgetStatus.budget_limit_usd})
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Orders"
            value={orderAnalytics?.total_orders || 0}
            icon={<ShoppingCart sx={{ color: 'white' }} />}
            color="#1976d2"
            trend="+12% this month"
            onClick={() => navigate('/orders')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Shipments"
            value={orderAnalytics?.shipped_orders || 0}
            icon={<LocalShipping sx={{ color: 'white' }} />}
            color="#2e7d32"
            onClick={() => navigate('/shipments')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Revenue"
            value={`$${(revenueAnalytics?.total_collected || 0).toLocaleString()}`}
            icon={<AttachMoney sx={{ color: 'white' }} />}
            color="#ed6c02"
            trend="+8% this month"
            onClick={() => navigate('/invoices')}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="LLM Cost (30d)"
            value={`$${totalLLMCost.toFixed(2)}`}
            icon={<Psychology sx={{ color: 'white' }} />}
            color="#9c27b0"
            onClick={() => navigate('/cost-monitoring')}
          />
        </Grid>
      </Grid>

      {/* Charts Row 1 */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Order Status Distribution
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={orderStatusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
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

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Invoice Status
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={invoiceStatusData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="value" fill="#1976d2" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* LLM Metrics */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                LLM Requests (30d)
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'primary.main' }}>
                {totalRequests.toLocaleString()}
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                Average: {Math.round(totalRequests / 30)} per day
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cache Hit Rate
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'success.main' }}>
                {avgCacheHitRate.toFixed(1)}%
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                {avgCacheHitRate > 70 ? 'Excellent' : avgCacheHitRate > 50 ? 'Good' : 'Needs Improvement'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cost per Request
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'warning.main' }}>
                ${totalRequests > 0 ? (totalLLMCost / totalRequests).toFixed(4) : '0.0000'}
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                Last 30 days average
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Recent Activity */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Quick Stats
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="textSecondary">
                Avg Order Value
              </Typography>
              <Typography variant="h6">
                ${(orderAnalytics?.avg_order_value || 0).toFixed(2)}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="textSecondary">
                Outstanding Balance
              </Typography>
              <Typography variant="h6" color="error.main">
                ${(revenueAnalytics?.outstanding_balance || 0).toLocaleString()}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="textSecondary">
                Unique Customers
              </Typography>
              <Typography variant="h6">
                {orderAnalytics?.unique_customers || 0}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Typography variant="body2" color="textSecondary">
                Total Invoices
              </Typography>
              <Typography variant="h6">
                {revenueAnalytics?.total_invoices || 0}
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
}
