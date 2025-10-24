import React, { useState } from 'react';
import { useQuery } from 'react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  TextField,
  Grid,
  Paper,
  Chip,
  CircularProgress,
  Divider,
} from '@mui/material';
import {
  Psychology as AIIcon,
  Send as SendIcon,
  Code as CodeIcon,
  AttachMoney as CostIcon,
} from '@mui/icons-material';
import { llmAPI } from '../services/api';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';

export default function LLMPlayground() {
  const [prompt, setPrompt] = useState('');
  const [feature, setFeature] = useState('general');
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);

  const { data: budgetStatus } = useQuery('budgetStatus', () =>
    llmAPI.getBudgetStatus().then((res) => res.data.data)
  );

  const handleQuery = async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt');
      return;
    }

    setLoading(true);
    try {
      const result = await llmAPI.query({
        prompt,
        feature,
        maxTokens: 500,
        temperature: 0.7,
      });
      setResponse(result.data.data);
      toast.success('Query completed successfully!');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to process query');
    } finally {
      setLoading(false);
    }
  };

  const examplePrompts = [
    'Analyze order trends for the last 30 days',
    'What are the top performing products?',
    'Summarize shipping delays and their causes',
    'Generate a customer satisfaction report',
    'Recommend inventory optimization strategies',
  ];

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 600 }}>
        LLM Playground
        <AIIcon sx={{ ml: 1, verticalAlign: 'middle' }} />
      </Typography>

      {/* Budget Status */}
      {budgetStatus && (
        <Card sx={{ mb: 3, backgroundColor: budgetStatus.usage_percentage > 80 ? '#fff3e0' : 'inherit' }}>
          <CardContent>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={3}>
                <Typography variant="body2" color="textSecondary">
                  Budget Status
                </Typography>
                <Typography variant="h6">
                  ${budgetStatus.current_spend_usd} / ${budgetStatus.budget_limit_usd}
                </Typography>
              </Grid>
              <Grid item xs={12} md={3}>
                <Typography variant="body2" color="textSecondary">
                  Usage
                </Typography>
                <Typography variant="h6" color={budgetStatus.usage_percentage > 80 ? 'error' : 'primary'}>
                  {budgetStatus.usage_percentage.toFixed(1)}%
                </Typography>
              </Grid>
              <Grid item xs={12} md={3}>
                <Typography variant="body2" color="textSecondary">
                  Remaining
                </Typography>
                <Typography variant="h6" color="success.main">
                  ${budgetStatus.remaining_budget.toFixed(2)}
                </Typography>
              </Grid>
              <Grid item xs={12} md={3}>
                <Typography variant="body2" color="textSecondary">
                  Period
                </Typography>
                <Typography variant="h6">{budgetStatus.budget_period}</Typography>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      <Grid container spacing={3}>
        {/* Input Section */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Your Prompt
              </Typography>
              <TextField
                fullWidth
                multiline
                rows={10}
                placeholder="Enter your prompt here..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                sx={{ mb: 2 }}
              />

              <Box display="flex" gap={1} mb={2}>
                <Button
                  variant="contained"
                  startIcon={loading ? <CircularProgress size={20} /> : <SendIcon />}
                  onClick={handleQuery}
                  disabled={loading}
                  fullWidth
                >
                  {loading ? 'Processing...' : 'Send Query'}
                </Button>
              </Box>

              <Typography variant="body2" color="textSecondary" gutterBottom>
                Example Prompts:
              </Typography>
              {examplePrompts.map((example, index) => (
                <Chip
                  key={index}
                  label={example}
                  onClick={() => setPrompt(example)}
                  sx={{ mr: 1, mb: 1 }}
                  size="small"
                />
              ))}
            </CardContent>
          </Card>
        </Grid>

        {/* Response Section */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                AI Response
              </Typography>
              {response ? (
                <>
                  <Paper
                    elevation={0}
                    sx={{
                      p: 2,
                      mb: 2,
                      backgroundColor: '#f5f5f5',
                      maxHeight: 400,
                      overflow: 'auto',
                    }}
                  >
                    <ReactMarkdown>{response.content}</ReactMarkdown>
                  </Paper>

                  <Divider sx={{ my: 2 }} />

                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <Box display="flex" alignItems="center">
                        <CodeIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                        <Box>
                          <Typography variant="caption" color="textSecondary">
                            Model
                          </Typography>
                          <Typography variant="body2">{response.model}</Typography>
                        </Box>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Box display="flex" alignItems="center">
                        <CostIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                        <Box>
                          <Typography variant="caption" color="textSecondary">
                            Cost
                          </Typography>
                          <Typography variant="body2">
                            ${response.cost.toFixed(4)}
                          </Typography>
                        </Box>
                      </Box>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="textSecondary">
                        Tokens Used
                      </Typography>
                      <Typography variant="body2">{response.tokensUsed}</Typography>
                    </Grid>
                    <Grid item xs={6}>
                      <Typography variant="caption" color="textSecondary">
                        Cached
                      </Typography>
                      <Chip
                        label={response.cached ? 'Yes' : 'No'}
                        size="small"
                        color={response.cached ? 'success' : 'default'}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <Typography variant="caption" color="textSecondary">
                        Processing Time
                      </Typography>
                      <Typography variant="body2">
                        {response.processingTime}ms
                      </Typography>
                    </Grid>
                  </Grid>
                </>
              ) : (
                <Box
                  display="flex"
                  justifyContent="center"
                  alignItems="center"
                  minHeight={200}
                >
                  <Typography color="textSecondary">
                    Response will appear here...
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Features Guide */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Available Features
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Semantic Search
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Search across orders, shipments, and invoices using natural language
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Anomaly Detection
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Identify unusual patterns in shipment tracking and delivery times
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Route Optimization
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Get AI-powered carrier recommendations based on cost and performance
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Invoice Summaries
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Generate concise summaries of invoice status and payment history
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Document Generation
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Create packing slips, shipping labels, and reports automatically
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" color="primary">
                Analytics & Insights
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Get business insights and trend analysis from your logistics data
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
}
