import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Chip,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  CircularProgress,
  Alert,
} from '@mui/material';
import { ArrowBack, Receipt, Psychology } from '@mui/icons-material';
import { invoicesAPI } from '../services/api';
import { format } from 'date-fns';

export default function InvoiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: invoice, isLoading } = useQuery(['invoice', id], () =>
    invoicesAPI.get(id).then((res) => res.data.data)
  );

  const { data: summary } = useQuery(
    ['invoiceSummary', id],
    () => invoicesAPI.getSummary(id).then((res) => res.data.data.summary),
    { enabled: !!invoice }
  );

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!invoice) {
    return <Alert severity="error">Invoice not found</Alert>;
  }

  return (
    <Box>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate('/invoices')}
        sx={{ mb: 2 }}
      >
        Back to Invoices
      </Button>

      <Grid container spacing={3}>
        {/* Invoice Header */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h5" fontWeight={600}>
                    {invoice.invoice_number}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Order: {invoice.order_number} | Customer: {invoice.company_name}
                  </Typography>
                </Box>
                <Chip
                  label={invoice.status.toUpperCase()}
                  color={invoice.status === 'paid' ? 'success' : 'warning'}
                  size="large"
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* AI Summary */}
        {summary && (
          <Grid item xs={12}>
            <Card sx={{ backgroundColor: '#f3e5f5' }}>
              <CardContent>
                <Box display="flex" alignItems="center" mb={2}>
                  <Psychology sx={{ mr: 1, color: 'secondary.main' }} />
                  <Typography variant="h6">AI-Generated Summary</Typography>
                </Box>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                  {summary}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        )}

        {/* Invoice Details */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Invoice Details
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Invoice Date
                  </Typography>
                  <Typography variant="body1" fontWeight={600}>
                    {format(new Date(invoice.invoice_date), 'MMMM dd, yyyy')}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Due Date
                  </Typography>
                  <Typography variant="body1" fontWeight={600} color="error.main">
                    {format(new Date(invoice.due_date), 'MMMM dd, yyyy')}
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" color="textSecondary">
                    Payment Terms
                  </Typography>
                  <Typography variant="body1">{invoice.payment_terms}</Typography>
                </Grid>
                {invoice.paid_date && (
                  <Grid item xs={12}>
                    <Typography variant="body2" color="textSecondary">
                      Paid Date
                    </Typography>
                    <Typography variant="body1" color="success.main" fontWeight={600}>
                      {format(new Date(invoice.paid_date), 'MMMM dd, yyyy')}
                    </Typography>
                  </Grid>
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Billing Address */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Billing Address
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Typography variant="body2">
                {invoice.billing_address_line1}
                {invoice.billing_address_line2 && `, ${invoice.billing_address_line2}`}
              </Typography>
              <Typography variant="body2">
                {invoice.billing_city}, {invoice.billing_state} {invoice.billing_postal_code}
              </Typography>
              <Typography variant="body2">{invoice.billing_country}</Typography>
            </CardContent>
          </Card>
        </Grid>

        {/* Line Items */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Line Items
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Description</strong></TableCell>
                    <TableCell align="center"><strong>Quantity</strong></TableCell>
                    <TableCell align="right"><strong>Unit Price</strong></TableCell>
                    <TableCell align="right"><strong>Total</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invoice.line_items?.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.description}</TableCell>
                      <TableCell align="center">{item.quantity}</TableCell>
                      <TableCell align="right">
                        ${parseFloat(item.unit_price).toFixed(2)}
                      </TableCell>
                      <TableCell align="right">
                        ${parseFloat(item.line_total).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                <Box sx={{ minWidth: 300 }}>
                  <Box display="flex" justifyContent="space-between" mb={1}>
                    <Typography>Subtotal:</Typography>
                    <Typography>${parseFloat(invoice.subtotal).toFixed(2)}</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between" mb={1}>
                    <Typography>Tax:</Typography>
                    <Typography>${parseFloat(invoice.tax_amount).toFixed(2)}</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between" mb={1}>
                    <Typography>Shipping:</Typography>
                    <Typography>${parseFloat(invoice.shipping_cost).toFixed(2)}</Typography>
                  </Box>
                  <Divider sx={{ my: 1 }} />
                  <Box display="flex" justifyContent="space-between" mb={2}>
                    <Typography variant="h6"><strong>Total:</strong></Typography>
                    <Typography variant="h6" color="primary">
                      <strong>${parseFloat(invoice.total_amount).toFixed(2)}</strong>
                    </Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between" mb={1}>
                    <Typography color="success.main">Amount Paid:</Typography>
                    <Typography color="success.main">
                      ${parseFloat(invoice.amount_paid || 0).toFixed(2)}
                    </Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography fontWeight={600} color="error">Balance Due:</Typography>
                    <Typography fontWeight={600} color="error">
                      ${(parseFloat(invoice.total_amount) - parseFloat(invoice.amount_paid || 0)).toFixed(2)}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Payment History */}
        {invoice.payments && invoice.payments.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Payment History
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Date</strong></TableCell>
                      <TableCell><strong>Method</strong></TableCell>
                      <TableCell><strong>Transaction ID</strong></TableCell>
                      <TableCell align="right"><strong>Amount</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {invoice.payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>
                          {format(new Date(payment.payment_date), 'MMM dd, yyyy HH:mm')}
                        </TableCell>
                        <TableCell>
                          <Chip label={payment.payment_method} size="small" />
                        </TableCell>
                        <TableCell>{payment.transaction_id || 'N/A'}</TableCell>
                        <TableCell align="right" sx={{ color: 'success.main', fontWeight: 600 }}>
                          ${parseFloat(payment.amount).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
