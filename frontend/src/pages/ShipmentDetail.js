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
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  CircularProgress,
  Alert,
} from '@mui/material';
import { ArrowBack, LocalShipping, CheckCircle, Error } from '@mui/icons-material';
import { shipmentsAPI } from '../services/api';
import { format } from 'date-fns';

export default function ShipmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: shipment, isLoading } = useQuery(['shipment', id], () =>
    shipmentsAPI.get(id).then((res) => res.data.data)
  );

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!shipment) {
    return <Alert severity="error">Shipment not found</Alert>;
  }

  return (
    <Box>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate('/shipments')}
        sx={{ mb: 2 }}
      >
        Back to Shipments
      </Button>

      <Grid container spacing={3}>
        {/* Shipment Header */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box display="flex" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="h5" fontWeight={600}>
                    {shipment.tracking_number}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    Order: {shipment.order_number} | Customer: {shipment.company_name}
                  </Typography>
                </Box>
                <Box display="flex" gap={1}>
                  <Chip
                    label={shipment.status.replace('_', ' ').toUpperCase()}
                    color="primary"
                  />
                  {shipment.anomaly_detected && (
                    <Chip label="ANOMALY DETECTED" color="error" icon={<Error />} />
                  )}
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Shipment Details */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Shipment Details
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Carrier
                  </Typography>
                  <Typography variant="body1" fontWeight={600}>
                    {shipment.carrier_code}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Service Type
                  </Typography>
                  <Typography variant="body1" fontWeight={600}>
                    {shipment.service_type}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Weight
                  </Typography>
                  <Typography variant="body1">
                    {shipment.actual_weight_kg} kg
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="textSecondary">
                    Shipping Cost
                  </Typography>
                  <Typography variant="body1">
                    ${parseFloat(shipment.shipping_cost).toFixed(2)}
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" color="textSecondary">
                    Current Location
                  </Typography>
                  <Typography variant="body1">
                    {shipment.current_location || 'Unknown'}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Delivery Information */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Delivery Information
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Grid container spacing={2}>
                <Grid item xs={12}>
                  <Typography variant="body2" color="textSecondary">
                    Estimated Delivery
                  </Typography>
                  <Typography variant="body1" fontWeight={600}>
                    {format(
                      new Date(shipment.estimated_delivery_date),
                      'MMMM dd, yyyy'
                    )}
                  </Typography>
                </Grid>
                {shipment.actual_delivery_date && (
                  <Grid item xs={12}>
                    <Typography variant="body2" color="textSecondary">
                      Actual Delivery
                    </Typography>
                    <Typography variant="body1" fontWeight={600} color="success.main">
                      {format(
                        new Date(shipment.actual_delivery_date),
                        'MMMM dd, yyyy'
                      )}
                    </Typography>
                  </Grid>
                )}
                <Grid item xs={12}>
                  <Typography variant="body2" color="textSecondary">
                    Delivery Address
                  </Typography>
                  <Typography variant="body1">{shipment.delivery_address}</Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Tracking Timeline */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Tracking History
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Timeline position="right">
                {shipment.tracking_events?.map((event, index) => (
                  <TimelineItem key={event.id}>
                    <TimelineSeparator>
                      <TimelineDot
                        color={
                          event.event_type === 'delivered'
                            ? 'success'
                            : event.event_type === 'exception'
                            ? 'error'
                            : 'primary'
                        }
                      >
                        {event.event_type === 'delivered' ? (
                          <CheckCircle />
                        ) : event.event_type === 'exception' ? (
                          <Error />
                        ) : (
                          <LocalShipping />
                        )}
                      </TimelineDot>
                      {index < shipment.tracking_events.length - 1 && (
                        <TimelineConnector />
                      )}
                    </TimelineSeparator>
                    <TimelineContent>
                      <Box mb={2}>
                        <Typography variant="body2" fontWeight={600}>
                          {event.status}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {format(
                            new Date(event.event_timestamp),
                            'MMM dd, yyyy HH:mm'
                          )}
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 0.5 }}>
                          {event.location}
                        </Typography>
                        {event.description && (
                          <Typography variant="body2" color="textSecondary">
                            {event.description}
                          </Typography>
                        )}
                      </Box>
                    </TimelineContent>
                  </TimelineItem>
                ))}
              </Timeline>
            </CardContent>
          </Card>
        </Grid>

        {/* Anomaly Detection */}
        {shipment.anomaly_detected && (
          <Grid item xs={12}>
            <Card sx={{ backgroundColor: '#fff3e0' }}>
              <CardContent>
                <Box display="flex" alignItems="center" mb={2}>
                  <Error color="error" sx={{ mr: 1 }} />
                  <Typography variant="h6" color="error">
                    Anomaly Detected
                  </Typography>
                </Box>
                <Typography variant="body2">
                  <strong>Type:</strong> {shipment.anomaly_type}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  <strong>Description:</strong> {shipment.anomaly_description}
                </Typography>
                {shipment.llm_analysis && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    <Typography variant="body2">
                      {JSON.parse(shipment.llm_analysis).recommendation}
                    </Typography>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
