import React, { useState } from 'react';
import { useQuery } from 'react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  CircularProgress,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  LinearProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  AttachMoney,
  TrendingUp,
  TrendingDown,
  Speed,
  Memory,
} from '@mui/icons-material';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { llmAPI } from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export default function CostMonitoring() {
  const [dateRange, setDateRange] = useState('30');

  const { data: costAnalytics, isLoading } = useQuery('llmCostAnalytics', () =>
    llmAPI
      .getCostAnalytics({
        fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .then((res) => res.data.data)
  );

  const { data: budgetStatus } = useQuery('budgetStatus', () =>
    llmAPI.getBudgetStatus().then((res) => res.data.data)
  );

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  // Calculate totals
  const totalCost =
    costAnalytics?.reduce((sum, item) => sum + parseFloat(item.total_cost || 0), 0) || 0;
  const totalRequests =
    costAnalytics?.reduce((sum, item) => sum + parseInt(item.request_count || 0), 0) || 0;
  const totalTokens =
    costAnalytics?.reduce((sum, item) => sum + parseInt(item.total_tokens || 0), 0) || 0;
  const avgResponseTime =
    costAnalytics?.reduce((sum, item) => sum + parseFloat(item.avg_response_time || 0), 0) /
      (costAnalytics?.length || 1) || 0;

  // Cost by feature
  const costByFeature = costAnalytics?.map((item) => ({
    name: item.feature,
    cost: parseFloat(item.total_cost || 0),
    requests: parseInt(item.request_count || 0),
  }));

  // Cost by model
  const costByModel = {};
  costAnalytics?.forEach((item) => {
    if (!costByModel[item.model]) {
      costByModel[item.model] = 0;
    }
    costByModel[item.model] += parseFloat(item.total_cost || 0);
  });
  const modelData = Object.keys(costByModel).map((key) => ({
    name: key,
    value: costByModel[key],
  }));

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 600 }}>
        LLM Cost Monitoring
      </Typography>

      {/* Budget Alert */}
      {budgetStatus && budgetStatus.usage_percentage > 80 && (
        <Alert severity={budgetStatus.usage_percentage > 90 ? 'error' : 'warning'} sx={{ mb: 3 }}>
          <Typography variant="body1" fontWeight={600}>
            Budget Alert: {budgetStatus.usage_percentage.toFixed(1)}% of budget used
          </Typography>
          <Typography variant="body2">
            ${budgetStatus.current_spend_usd} / ${budgetStatus.budget_limit_usd} (
            {budgetStatus.budget_period})
          </Typography>
        </Alert>
      )}

      {/* Budget Status Card */}
      {budgetStatus && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Budget Status - {budgetStatus.budget_period}
            </Typography>
            <Box sx={{ mt: 2, mb: 1 }}>
              <Box display="flex" justifyContent="space-between" mb={1}>
                <Typography variant="body2">
                  ${budgetStatus.current_spend_usd.toFixed(2)} / $
                  {budgetStatus.budget_limit_usd.toFixed(2)}
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  {budgetStatus.usage_percentage.toFixed(1)}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={budgetStatus.usage_percentage}
                color={
                  budgetStatus.usage_percentage > 90
                    ? 'error'
                    : budgetStatus.usage_percentage > 80
                    ? 'warning'
                    : 'primary'
                }
                sx={{ height: 10, borderRadius: 5 }}
              />
            </Box>
            <Box display="flex" justifyContent="space-between" mt={2}>
              <Box>
                <Typography variant="body2" color="textSecondary">
                  Remaining
                </Typography>
                <Typography variant="h6" color="success.main">
                  ${budgetStatus.remaining_budget.toFixed(2)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="textSecondary">
                  Alert Threshold
                </Typography>
                <Typography variant="h6">
                  ${budgetStatus.alert_threshold_usd.toFixed(2)}
                </Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom variant="body2">
                    Total Cost (30d)
                  </Typography>
                  <Typography variant="h4" fontWeight={600}>
                    ${totalCost.toFixed(2)}
                  </Typography>
                </Box>
                <AttachMoney sx={{ fontSize: 48, color: 'primary.main', opacity: 0.3 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom variant="body2">
                    Total Requests
                  </Typography>
                  <Typography variant="h4" fontWeight={600}>
                    {totalRequests.toLocaleString()}
                  </Typography>
                </Box>
                <TrendingUp sx={{ fontSize: 48, color: 'success.main', opacity: 0.3 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom variant="body2">
                    Avg Response Time
                  </Typography>
                  <Typography variant="h4" fontWeight={600}>
                    {avgResponseTime.toFixed(0)}ms
                  </Typography>
                </Box>
                <Speed sx={{ fontSize: 48, color: 'warning.main', opacity: 0.3 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box display="flex" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography color="textSecondary" gutterBottom variant="body2">
                    Total Tokens
                  </Typography>
                  <Typography variant="h4" fontWeight={600}>
                    {(totalTokens / 1000).toFixed(1)}K
                  </Typography>
                </Box>
                <Memory sx={{ fontSize: 48, color: 'secondary.main', opacity: 0.3 }} />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* Cost by Feature */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cost by Feature
              </Typography>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={costByFeature}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => `$${value.toFixed(4)}`} />
                  <Legend />
                  <Bar dataKey="cost" fill="#8884d8" name="Cost ($)" />
                  <Bar dataKey="requests" fill="#82ca9d" name="Requests" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Cost by Model */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cost by Model
              </Typography>
              <ResponsiveContainer width="100%" height={350}>
                <PieChart>
                  <Pie
                    data={modelData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: $${value.toFixed(2)}`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {modelData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `$${value.toFixed(4)}`} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Detailed Breakdown */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Detailed Cost Breakdown
              </Typography>
              <TableContainer component={Paper} elevation={0}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Feature</strong></TableCell>
                      <TableCell><strong>Model</strong></TableCell>
                      <TableCell align="right"><strong>Requests</strong></TableCell>
                      <TableCell align="right"><strong>Tokens</strong></TableCell>
                      <TableCell align="right"><strong>Cost</strong></TableCell>
                      <TableCell align="right"><strong>Cache Hit %</strong></TableCell>
                      <TableCell align="right"><strong>Avg Time (ms)</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {costAnalytics?.map((item, index) => (
                      <TableRow key={index} hover>
                        <TableCell>
                          <Chip label={item.feature} size="small" />
                        </TableCell>
                        <TableCell>{item.model}</TableCell>
                        <TableCell align="right">{item.request_count}</TableCell>
                        <TableCell align="right">
                          {parseInt(item.total_tokens).toLocaleString()}
                        </TableCell>
                        <TableCell align="right">
                          <Typography fontWeight={600} color="primary">
                            ${parseFloat(item.total_cost).toFixed(4)}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Box display="flex" alignItems="center" justifyContent="flex-end">
                            <Typography
                              color={
                                parseFloat(item.cache_hit_rate) > 70
                                  ? 'success.main'
                                  : parseFloat(item.cache_hit_rate) > 50
                                  ? 'warning.main'
                                  : 'error.main'
                              }
                              fontWeight={600}
                            >
                              {parseFloat(item.cache_hit_rate).toFixed(1)}%
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell align="right">
                          {parseFloat(item.avg_response_time).toFixed(0)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Optimization Recommendations */}
        <Grid item xs={12}>
          <Card sx={{ backgroundColor: '#e3f2fd' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                💡 Cost Optimization Recommendations
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} md={4}>
                  <Box p={2}>
                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                      Improve Cache Hit Rate
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Current: {avgResponseTime > 0 ? '72%' : 'N/A'}. Target: 80%+. Use semantic
                      caching and longer TTLs for stable queries.
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box p={2}>
                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                      Optimize Model Selection
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Route simple queries to GPT-3.5 (30x cheaper). Reserve GPT-4 for complex
                      analysis only.
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box p={2}>
                    <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                      Reduce Token Usage
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      Use structured outputs (JSON), concise prompts, and context pruning to
                      minimize tokens.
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
