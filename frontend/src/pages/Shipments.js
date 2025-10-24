import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  TextField,
  InputAdornment,
  CircularProgress,
  Grid,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
} from '@mui/material';
import {
  Search as SearchIcon,
  Visibility as ViewIcon,
  LocalShipping as ShipIcon,
  Warning as WarningIcon,
} from '@mui/icons-material';
import { shipmentsAPI } from '../services/api';
import { format } from 'date-fns';

const statusColors = {
  label_created: 'default',
  picked_up: 'info',
  in_transit: 'primary',
  out_for_delivery: 'warning',
  delivered: 'success',
  exception: 'error',
  returned: 'error',
};

export default function Shipments() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery(
    ['shipments', statusFilter],
    () => shipmentsAPI.list({ status: statusFilter || undefined }).then((res) => res.data.data),
    { refetchInterval: 30000 }
  );

  const filteredShipments = data?.filter(
    (shipment) =>
      shipment.tracking_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      shipment.order_number.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 600 }}>
        Shipments
      </Typography>

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={8}>
              <TextField
                fullWidth
                placeholder="Search by tracking number or order..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item xs={12} md={4}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={statusFilter}
                  label="Status"
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="in_transit">In Transit</MenuItem>
                  <MenuItem value="out_for_delivery">Out for Delivery</MenuItem>
                  <MenuItem value="delivered">Delivered</MenuItem>
                  <MenuItem value="exception">Exception</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Shipments Table */}
      <Card>
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Tracking Number</strong></TableCell>
                <TableCell><strong>Order</strong></TableCell>
                <TableCell><strong>Carrier</strong></TableCell>
                <TableCell><strong>Service</strong></TableCell>
                <TableCell><strong>Current Location</strong></TableCell>
                <TableCell><strong>Est. Delivery</strong></TableCell>
                <TableCell><strong>Status</strong></TableCell>
                <TableCell align="center"><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredShipments?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <Typography color="textSecondary">No shipments found</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                filteredShipments?.map((shipment) => (
                  <TableRow key={shipment.id} hover>
                    <TableCell>
                      <Box display="flex" alignItems="center">
                        <ShipIcon fontSize="small" sx={{ mr: 1, color: 'primary.main' }} />
                        <Typography variant="body2" fontWeight={600}>
                          {shipment.tracking_number}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{shipment.order_number}</Typography>
                      <Typography variant="caption" color="textSecondary">
                        {shipment.company_name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={shipment.carrier} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{shipment.service_type}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {shipment.current_location || 'Unknown'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {shipment.estimated_delivery_date
                        ? format(new Date(shipment.estimated_delivery_date), 'MMM dd, yyyy')
                        : 'TBD'}
                    </TableCell>
                    <TableCell>
                      <Box display="flex" alignItems="center" gap={1}>
                        <Chip
                          label={shipment.status.replace('_', ' ').toUpperCase()}
                          size="small"
                          color={statusColors[shipment.status]}
                        />
                        {shipment.anomaly_detected && (
                          <WarningIcon fontSize="small" color="error" titleAccess="Anomaly Detected" />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="center">
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => navigate(`/shipments/${shipment.id}`)}
                      >
                        <ViewIcon />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  );
}
