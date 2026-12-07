'use client';

import { useState, useEffect, useMemo } from 'react';
import { RiDownloadLine, RiLineChartLine } from '@remixicon/react';
import { StatCard } from '@/components/admin/kit';
import { CARD, FinancePage, PageSpinner, Section, TABLE, TableScroll } from '@/components/finance/financeUi';
import { Button } from '@/components/board/base/buttons/button';
import { useRouter } from 'next/navigation';
import { CheckCircle, Clock, RefreshCcw } from 'lucide-react';
import * as XLSX from 'xlsx';
import Image from 'next/image';
import { financeApi } from '@/lib/backendApi';
import { useAuth } from '@/contexts/AuthContext';
import { normalizeImageUrl } from '@/utils/urlNormalizer';
import { PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import DateRangePicker from '@/components/ui/date-range-picker';
import { hasDateRangeBounds } from '@/lib/dateRangeBounds';
import RazorpaySettlementPanel from '@/components/finance/RazorpaySettlement';
import ForecastTargetCard from '@/components/finance/ForecastTargetCard';
import { cachedRequest } from '@/lib/requestCache';
import {
  formatIstCalendarYmd,
  istCalendarMonthBounds,
  istWeekMondayBounds,
  istYearBounds,
} from '@/lib/istCalendarDates';

/** When range is incomplete: IST month-start -> IST today. */
function financeApiFallbackDateStrings() {
  const { from } = istCalendarMonthBounds(new Date());
  return { from: formatIstCalendarYmd(from), to: formatIstCalendarYmd(new Date()) };
}

export default function FinanceDashboard() {
  const { user, isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCharts, setShowCharts] = useState(false);
  const [isLoadingCharts, setIsLoadingCharts] = useState(false);
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));
  // Months the date filter covers, for the target & forecast card ("All time" → this month).
  const forecastMonths = useMemo(() => {
    const cur = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7);
    if (!dateRange || dateRange.all || !hasDateRangeBounds(dateRange)) return { from: cur, to: cur };
    const f = (formatIstCalendarYmd(dateRange.from) || '').slice(0, 7) || cur;
    const t = (formatIstCalendarYmd(dateRange.to) || '').slice(0, 7) || f;
    return { from: f, to: t };
  }, [dateRange]);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.push('/');
        return;
      }
      
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) {
        router.push('/');
        return;
      }
      
    }
  }, [authLoading, isAuthenticated, hasRole, router]);

  // Load dashboard data when date range changes (includes initial load) - without charts
  useEffect(() => {
    if (!authLoading && (hasRole('finance') || hasRole('admin') || hasRole('superadmin'))) {
      // Start the cards' requests now, alongside the dashboard's own (they reuse these answers).
      cachedRequest(`forecast:${forecastMonths.from}:${forecastMonths.to}`, () => financeApi.getForecast(forecastMonths));
      cachedRequest('razorpay-summary', () => financeApi.getRazorpaySettlementSummary());
      // Always load - loadDashboardData has fallback for dates
      loadDashboardData(false); // Don't include charts on initial load
      setShowCharts(false); // Reset charts visibility when date range changes
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, authLoading]);

  const loadDashboardData = async (includeCharts = false) => {
    try {
      setIsLoading(true);
      setError(null);

      const boundary = (d) => formatIstCalendarYmd(d) || financeApiFallbackDateStrings().from;

      const allTime = !!(dateRange && dateRange.all);
      let dateFrom;
      let dateTo;

      if (allTime) {
        dateFrom = undefined;
        dateTo = undefined;
      } else if (hasDateRangeBounds(dateRange)) {
        dateFrom = boundary(dateRange.from);
        dateTo = boundary(dateRange.to);
      } else {
        const fb = financeApiFallbackDateStrings();
        dateFrom = fb.from;
        dateTo = fb.to;
      }

      if (!allTime) {
        if (!dateFrom || !dateTo || typeof dateFrom !== 'string' || typeof dateTo !== 'string') {
          console.error('CRITICAL ERROR: Dates validation failed!', { dateFrom, dateTo, dateRange, dateFromType: typeof dateFrom, dateToType: typeof dateTo });
          const fb = financeApiFallbackDateStrings();
          dateFrom = fb.from;
          dateTo = fb.to;
        }

        if (dateFrom === undefined || dateTo === undefined) {
          console.error('FATAL ERROR: Dates are still undefined!', { dateFrom, dateTo });
          const fb = financeApiFallbackDateStrings();
          dateFrom = fb.from;
          dateTo = fb.to;
        }
      }

      console.log('Finance dashboard FINAL dates being sent:', { dateFrom, dateTo, dateRange, allTime });

      const response = await financeApi.getDashboard(
        allTime
          ? { allTime: true, includeCharts }
          : { dateFrom, dateTo, includeCharts }
      );
      
      console.log('Finance dashboard API response:', response);
      
      if (response && response.success) {
        console.log('Finance dashboard data received:', response.data);
        setDashboardData(response.data);
      } else {
        console.error('Finance dashboard API error:', response);
        setError(response?.message || 'Failed to load dashboard data');
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      console.error('Error details:', err.response || err.message);
      setError(`Failed to load dashboard data: ${err.message || 'Please try again.'}`);
    } finally {
      setIsLoading(false);
    }
  };

  const loadChartsData = async () => {
    if (dashboardData?.charts) {
      // Charts already loaded, just show them
      setShowCharts(true);
      return;
    }

    try {
      setIsLoadingCharts(true);
      
      const boundaryCharts = (d) => formatIstCalendarYmd(d) || financeApiFallbackDateStrings().from;

      const allTime = !!(dateRange && dateRange.all);
      let dateFrom;
      let dateTo;

      if (allTime) {
        dateFrom = undefined;
        dateTo = undefined;
      } else if (hasDateRangeBounds(dateRange)) {
        dateFrom = boundaryCharts(dateRange.from);
        dateTo = boundaryCharts(dateRange.to);
      } else {
        const fb = financeApiFallbackDateStrings();
        dateFrom = fb.from;
        dateTo = fb.to;
      }

      if (!allTime) {
        if (!dateFrom || !dateTo || typeof dateFrom !== 'string' || typeof dateTo !== 'string') {
          console.error('CRITICAL: Charts dates validation failed!', { dateFrom, dateTo, dateRange });
          const fb = financeApiFallbackDateStrings();
          dateFrom = fb.from;
          dateTo = fb.to;
        }
      }

      console.log('Finance charts FINAL dates being sent:', { dateFrom, dateTo, allTime });

      const response = await financeApi.getDashboard(
        allTime
          ? { allTime: true, includeCharts: true }
          : { dateFrom, dateTo, includeCharts: true }
      );
      
      if (response.success && response.data?.charts) {
        // Merge charts data into existing dashboard data
        setDashboardData(prev => ({
          ...prev,
          charts: response.data.charts
        }));
        setShowCharts(true);
      }
    } catch (err) {
      console.error('Failed to load charts data:', err);
    } finally {
      setIsLoadingCharts(false);
    }
  };

  // Full-page spinner only for the very first load; changing the dates keeps the page on screen.
  if (authLoading || (isLoading && !dashboardData)) {
    return (
      <FinancePage title="Finance overview">
        <PageSpinner />
      </FinancePage>
    );
  }

  if (error) {
    return (
      <FinancePage title="Finance overview">
        <div role="alert" className={`${CARD} flex flex-col items-start gap-3 p-4`}>
          <p className="text-body-regular text-text-primary">{error}</p>
          <Button variant="secondary" size="small" onClick={() => loadDashboardData(false)}>
            Try again
          </Button>
        </div>
      </FinancePage>
    );
  }

  const stats = dashboardData?.summary || {};
  const recentSessions = dashboardData?.recent_sessions || [];
  const topDoctors = dashboardData?.top_doctors || [];
  const monthlyRevenue = dashboardData?.monthly_revenue || [];
  const charts = dashboardData?.charts || null;
  
  // Prepare chart data (only if charts are loaded)
  const revenueByTypeData = charts?.revenueByType ? [
    { name: 'Individual', value: charts.revenueByType.individual || 0 },
    { name: 'Package', value: charts.revenueByType.package || 0 }
  ].filter(item => item.value > 0) : [];
  
  const commissionBreakdownData = charts?.commissionBreakdown ? [
    { name: 'Company Commission', value: charts.commissionBreakdown.company || 0 },
    { name: 'Therapist wallet', value: charts.commissionBreakdown.doctor || 0 }
  ].filter(item => item.value > 0) : [];
  
  const expenseByCategoryData = charts?.expenseByCategory || [];
  
  const monthlyRevenueChart = charts?.monthlyRevenue || [];
  const monthlyExpensesChart = charts?.monthlyExpenses || [];
  const monthlyCommissionChart = charts?.monthlyCommission || [];
  const monthlyDoctorWalletChart = charts?.monthlyDoctorWallet || [];
  
  // Combine monthly data for comparison chart
  const monthlyComparisonData = monthlyRevenueChart.length > 0 ? monthlyRevenueChart.map((rev, idx) => ({
    month: rev.month,
    revenue: rev.revenue,
    expenses: monthlyExpensesChart[idx]?.expenses || 0,
    commission: monthlyCommissionChart[idx]?.commission || 0,
    doctorWallet: monthlyDoctorWalletChart[idx]?.wallet || 0
  })) : [];
  
  // Chart colors
  // Chart colours are theme tokens (src/styles/board/theme.css, koott-theme.css).
  const TICK = { fontSize: 12, fill: 'var(--color-text-tertiary)' };
  const TOOLTIP = { contentStyle: { borderRadius: 8, border: '1px solid var(--color-separator-border)', background: 'var(--color-background-full)', fontSize: 12 } };
  const COLORS = ['var(--color-chart-1)', 'var(--color-chart-2)', 'var(--color-chart-4)', 'var(--color-chart-3)', 'var(--color-chart-5)', 'var(--color-chart-6)'];

  // Export functionality
  const exportToExcel = async (period) => {
    try {
      const exportLoading = true; // Don't use setIsLoading to avoid affecting dashboard
      
      // Calculate date range based on period
      let dateFrom;
      let dateTo;

      if (period === 'weekly') {
        const { from } = istWeekMondayBounds(new Date());
        dateFrom = formatIstCalendarYmd(from);
        dateTo = formatIstCalendarYmd(new Date());
      } else if (period === 'monthly') {
        const { from, to } = istCalendarMonthBounds(new Date());
        dateFrom = formatIstCalendarYmd(from);
        dateTo = formatIstCalendarYmd(to);
      } else if (period === 'yearly') {
        const { from, to } = istYearBounds(new Date());
        dateFrom = formatIstCalendarYmd(from);
        dateTo = formatIstCalendarYmd(to);
      } else {
        if (hasDateRangeBounds(dateRange)) {
          dateFrom = formatIstCalendarYmd(dateRange.from);
          dateTo = formatIstCalendarYmd(dateRange.to);
        } else if (dateRange?.all) {
          dateFrom = null;
          dateTo = null;
        } else {
          const fb = financeApiFallbackDateStrings();
          dateFrom = fb.from;
          dateTo = fb.to;
        }
      }

      // Fetch all sessions for the period (no pagination limit)
      let allSessions = [];
      let page = 1;
      const limit = 1000; // Fetch in batches
      let hasMore = true;

      while (hasMore) {
        try {
          const sessionParams = { page, limit };
          if (dateFrom && dateTo) {
            sessionParams.dateFrom = dateFrom;
            sessionParams.dateTo = dateTo;
          }
          const response = await financeApi.getSessions(sessionParams);

          if (response.success && response.data?.sessions) {
            // Validate and clean session data
            const validSessions = response.data.sessions.filter(s => s && s.id);
            allSessions = [...allSessions, ...validSessions];
            const total = response.data.pagination?.total || 0;
            hasMore = allSessions.length < total && validSessions.length > 0;
            page++;
          } else {
            console.warn('API response issue:', response);
            hasMore = false;
          }
        } catch (error) {
          console.error('Error fetching sessions for export:', error);
          hasMore = false;
        }
      }

      // Log summary of fetched data
      console.log(`Fetched ${allSessions.length} sessions for export`);
      if (allSessions.length > 0) {
        const sessionsWithClient = allSessions.filter(s => s.client).length;
        const sessionsWithCommission = allSessions.filter(s => s.commission_amount > 0).length;
        console.log(`Sessions with client data: ${sessionsWithClient}/${allSessions.length}`);
        console.log(`Sessions with commission: ${sessionsWithCommission}/${allSessions.length}`);
      }

      // Helper function to convert 24-hour time to 12-hour format with AM/PM
      const convertTo12Hour = (time24) => {
        if (!time24 || typeof time24 !== 'string') return '';
        const [hours, minutes] = time24.split(':');
        if (!hours || !minutes) return time24;
        const hour24 = parseInt(hours, 10);
        if (isNaN(hour24)) return time24;
        const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
        const ampm = hour24 >= 12 ? 'PM' : 'AM';
        return `${hour12}:${minutes} ${ampm}`;
      };

      // Helper function to get client name properly
      const getClientName = (session) => {
        // Check multiple possible locations for client data
        const client = session.client || session.client_data || null;
        if (!client) {
          // Try to get from nested structure
          if (session.client_id && typeof session.client_id === 'object') {
            return session.client_id.child_name || 
                   `${session.client_id.first_name || ''} ${session.client_id.last_name || ''}`.trim() || 
                   'N/A';
          }
          return 'N/A';
        }
        
        // Prefer child_name, then first_name + last_name
        if (client.child_name && client.child_name.trim() !== '' && client.child_name !== 'null') {
          return client.child_name.trim();
        }
        const firstName = client.first_name || '';
        const lastName = client.last_name || '';
        const fullName = `${firstName} ${lastName}`.trim();
        return fullName || 'N/A';
      };

      // Helper function to get commission status
      const getCommissionStatus = (session) => {
        // Check if commission exists and has payment_status
        const paymentStatus = session.commission_payment_status || session.payment_status || null;
        if (paymentStatus) {
          return paymentStatus === 'paid' ? 'Payout' : 'Pending';
        }
        // If commission_amount exists but no status, assume pending
        const commissionAmount = session.commission_amount || session.commission || 0;
        if (commissionAmount && parseFloat(commissionAmount) > 0) {
          return 'Pending';
        }
        return 'N/A';
      };


      // Comprehensive data analysis - check what's missing
      if (allSessions.length > 0) {
        console.log('=== EXPORT DATA ANALYSIS ===');
        console.log(`Total sessions fetched: ${allSessions.length}`);
        
        // Analyze each field
        const analysis = {
          sessionsWithClient: 0,
          sessionsWithClientName: 0,
          sessionsWithChildName: 0,
          sessionsWithPsychologist: 0,
          sessionsWithPsychologistName: 0,
          sessionsWithCommission: 0,
          sessionsWithCommissionStatus: 0,
          sessionsWithDate: 0,
          sessionsWithTime: 0,
          sessionsWithAmount: 0,
          sessionsWithStatus: 0,
          sessionsWithSessionType: 0,
          sessionsWithPaymentId: 0,
          emptyFields: {
            client: [],
            psychologist: [],
            commission: [],
            date: [],
            time: [],
            amount: [],
            status: [],
            sessionType: []
          }
        };

        allSessions.forEach((session, index) => {
          // Client analysis
          if (session.client) {
            analysis.sessionsWithClient++;
            if (session.client.child_name && session.client.child_name.trim() && session.client.child_name !== 'null') {
              analysis.sessionsWithChildName++;
            } else if (session.client.first_name || session.client.last_name) {
              analysis.sessionsWithClientName++;
            } else {
              analysis.emptyFields.client.push({ index, sessionId: session.id, client: session.client });
            }
          } else {
            analysis.emptyFields.client.push({ index, sessionId: session.id, reason: 'No client object' });
          }

          // Psychologist analysis
          if (session.psychologist) {
            analysis.sessionsWithPsychologist++;
            if (session.psychologist.first_name || session.psychologist.last_name) {
              analysis.sessionsWithPsychologistName++;
            } else {
              analysis.emptyFields.psychologist.push({ index, sessionId: session.id, psychologist: session.psychologist });
            }
          } else {
            analysis.emptyFields.psychologist.push({ index, sessionId: session.id, reason: 'No psychologist object' });
          }

          // Commission analysis
          if (session.commission_amount && parseFloat(session.commission_amount) > 0) {
            analysis.sessionsWithCommission++;
          } else {
            analysis.emptyFields.commission.push({ 
              index, 
              sessionId: session.id, 
              commission_amount: session.commission_amount,
              commission_payment_status: session.commission_payment_status,
              company_revenue: session.company_revenue
            });
          }

          if (session.commission_payment_status) {
            analysis.sessionsWithCommissionStatus++;
          }

          // Date/Time analysis
          if (session.session_date || session.scheduled_date) {
            analysis.sessionsWithDate++;
          } else {
            analysis.emptyFields.date.push({ index, sessionId: session.id });
          }

          if (session.scheduled_time) {
            analysis.sessionsWithTime++;
          } else {
            analysis.emptyFields.time.push({ index, sessionId: session.id });
          }

          // Amount analysis
          if (session.amount || session.price) {
            analysis.sessionsWithAmount++;
          } else {
            analysis.emptyFields.amount.push({ index, sessionId: session.id, amount: session.amount, price: session.price });
          }

          // Status analysis
          if (session.status) {
            analysis.sessionsWithStatus++;
          } else {
            analysis.emptyFields.status.push({ index, sessionId: session.id });
          }

          // Session type analysis
          if (session.session_type) {
            analysis.sessionsWithSessionType++;
          } else {
            analysis.emptyFields.sessionType.push({ index, sessionId: session.id });
          }

          // Payment ID
          if (session.payment_id) {
            analysis.sessionsWithPaymentId++;
          }
        });

        console.log('=== FIELD COMPLETENESS ===');
        console.log(`Client data: ${analysis.sessionsWithClient}/${allSessions.length} (${Math.round(analysis.sessionsWithClient/allSessions.length*100)}%)`);
        console.log(`  - With child_name: ${analysis.sessionsWithChildName}`);
        console.log(`  - With first/last name: ${analysis.sessionsWithClientName}`);
        console.log(`Psychologist data: ${analysis.sessionsWithPsychologist}/${allSessions.length} (${Math.round(analysis.sessionsWithPsychologist/allSessions.length*100)}%)`);
        console.log(`Commission data: ${analysis.sessionsWithCommission}/${allSessions.length} (${Math.round(analysis.sessionsWithCommission/allSessions.length*100)}%)`);
        console.log(`Commission status: ${analysis.sessionsWithCommissionStatus}/${allSessions.length}`);
        console.log(`Date: ${analysis.sessionsWithDate}/${allSessions.length}`);
        console.log(`Time: ${analysis.sessionsWithTime}/${allSessions.length}`);
        console.log(`Amount: ${analysis.sessionsWithAmount}/${allSessions.length}`);
        console.log(`Status: ${analysis.sessionsWithStatus}/${allSessions.length}`);
        console.log(`Session Type: ${analysis.sessionsWithSessionType}/${allSessions.length}`);
        console.log(`Payment ID: ${analysis.sessionsWithPaymentId}/${allSessions.length}`);

        // Show sample of empty fields
        console.log('=== EMPTY FIELD SAMPLES (first 5 of each) ===');
        Object.keys(analysis.emptyFields).forEach(field => {
          if (analysis.emptyFields[field].length > 0) {
            console.log(`${field} empty in ${analysis.emptyFields[field].length} sessions:`, analysis.emptyFields[field].slice(0, 5));
          }
        });

        // Show first 3 full session objects for detailed inspection
        console.log('=== FULL SESSION DATA (first 3) ===');
        allSessions.slice(0, 3).forEach((s, i) => {
          console.log(`Session ${i + 1} (ID: ${s.id}):`, JSON.stringify(s, null, 2));
        });
      }

      // Validate and prepare data for Excel
      const excelData = allSessions.map((session, index) => {
        if (!session) {
          return {
            'Session ID': 'N/A',
            'Date': 'N/A',
            'Time': 'N/A',
            'Client Name': 'N/A',
            'Psychologist': 'N/A',
            'Session Type': 'N/A',
            'Status': 'N/A',
            'Amount (₹)': '0.00',
            'Commission (₹)': '0.00',
            'Commission Status': 'N/A',
            'Company Revenue (₹)': '0.00',
            'Net Company Revenue (₹)': '0.00',
            'Payment ID': 'N/A'
          };
        }

        // Get client name with comprehensive fallback
        let clientName = 'N/A';
        const client = session.client || null;
        if (client) {
          // Check child_name first (for child clients)
          if (client.child_name && 
              typeof client.child_name === 'string' && 
              client.child_name.trim() !== '' && 
              client.child_name.toLowerCase() !== 'null' && 
              client.child_name.toLowerCase() !== 'pending' &&
              client.child_name !== 'undefined') {
            clientName = client.child_name.trim();
          } 
          // Fallback to first_name + last_name
          else {
            const firstName = (client.first_name || '').trim();
            const lastName = (client.last_name || '').trim();
            const fullName = `${firstName} ${lastName}`.trim();
            if (fullName && 
                fullName.toLowerCase() !== 'pending' && 
                fullName.toLowerCase() !== 'null' &&
                fullName !== 'undefined') {
              clientName = fullName;
            }
          }
        }

        // Get psychologist name
        let psychologistName = 'N/A';
        const psychologist = session.psychologist || null;
        if (psychologist) {
          const firstName = (psychologist.first_name || '').trim();
          const lastName = (psychologist.last_name || '').trim();
          const fullName = `Dr. ${firstName} ${lastName}`.trim();
          if (fullName && fullName !== 'Dr.') {
            psychologistName = fullName;
          }
        }

        // Get session date
        const sessionDate = session.session_date || session.scheduled_date || '';
        
        // Get session time
        const sessionTime = convertTo12Hour(session.scheduled_time || '');
        
        // Get session type
        const sessionType = session.session_type || 'Individual';
        
        // Get status
        const status = session.status || '';
        
        // Get amount/price
        const amount = parseFloat(session.amount || session.price || 0);
        
        // Get payment ID
        const paymentId = session.payment_id || '';
        
        // Calculate payout amounts based on commission payment status
        // Upcoming Payout: commission_amount where payment_status is 'pending' or null
        // Payout: commission_amount where payment_status is 'paid'
        let upcomingPayout = 0;
        let payout = 0;
        
        const commissionAmount = parseFloat(session.commission_amount || 0);
        const paymentStatus = session.commission_payment_status || session.payment_status || null;
        
        if (commissionAmount > 0) {
          if (paymentStatus === 'paid') {
            payout = commissionAmount;
          } else {
            // pending, null, or any other status means upcoming
            upcomingPayout = commissionAmount;
          }
        }

        // Track missing data for this session
        const missingFields = [];
        if (clientName === 'N/A') missingFields.push('Client Name');
        if (psychologistName === 'N/A') missingFields.push('Psychologist');
        if (!sessionDate) missingFields.push('Date');
        if (!sessionTime) missingFields.push('Time');
        if (amount === 0) missingFields.push('Amount');
        if (!status) missingFields.push('Status');
        if (!sessionType) missingFields.push('Session Type');
        if (!paymentId) missingFields.push('Payment ID');

        // Log if this session has missing critical fields (first 10 only to avoid spam)
        if (missingFields.length > 0 && index < 10) {
          console.warn(`Session ${session.id} missing fields:`, missingFields, {
            hasClient: !!session.client,
            client: session.client,
            hasPsychologist: !!session.psychologist,
            psychologist: session.psychologist,
            commission_amount: session.commission_amount,
            commission_payment_status: session.commission_payment_status
          });
        }

        return {
          'Session ID': session.id || '',
          'Date': sessionDate,
          'Time': sessionTime,
          'Client Name': clientName,
          'Psychologist': psychologistName,
          'Session Type': sessionType,
          'Status': status,
          'Amount (₹)': amount.toFixed(2),
          'Upcoming Payout (₹)': upcomingPayout.toFixed(2),
          'Payout (₹)': payout.toFixed(2),
          'Payment ID': paymentId
        };
      });

      // Final summary before export
      const totalRows = excelData.length;
      const rowsWithAllFields = excelData.filter(row => 
        row['Client Name'] !== 'N/A' && 
        row['Psychologist'] !== 'N/A' && 
        row['Date'] !== '' && 
        row['Time'] !== '' &&
        row['Amount (₹)'] !== '0.00'
      ).length;
      
      console.log('=== EXPORT SUMMARY ===');
      console.log(`Total rows: ${totalRows}`);
      console.log(`Rows with all critical fields: ${rowsWithAllFields} (${Math.round(rowsWithAllFields/totalRows*100)}%)`);
      console.log(`Rows missing data: ${totalRows - rowsWithAllFields}`);
      
      if (rowsWithAllFields < totalRows) {
        console.warn('⚠️ Some rows have missing data. Check the warnings above for details.');
      }

      // Create workbook and worksheet
      const ws = XLSX.utils.json_to_sheet(excelData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sessions');

      // Set column widths
      const colWidths = [
        { wch: 15 }, // Session ID
        { wch: 12 }, // Date
        { wch: 12 }, // Time
        { wch: 20 }, // Client Name
        { wch: 25 }, // Psychologist
        { wch: 15 }, // Session Type
        { wch: 12 }, // Status
        { wch: 12 }, // Amount
        { wch: 18 }, // Upcoming Payout
        { wch: 15 }, // Payout
        { wch: 15 }  // Payment ID
      ];
      ws['!cols'] = colWidths;

      // Generate filename
      const periodLabel = period === 'weekly' ? 'Weekly' : period === 'monthly' ? 'Monthly' : period === 'yearly' ? 'Yearly' : 'Custom';
      const rangeLabel = dateFrom && dateTo ? `${dateFrom}_to_${dateTo}` : 'all-dates';
      const filename = `Finance_Sessions_${periodLabel}_${rangeLabel}.xlsx`;

      // Download file
      XLSX.writeFile(wb, filename);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export data. Please try again.');
    }
  };

  // Export Button Component
  const ExportButton = ({ dateRange }) => {
    const [showMenu, setShowMenu] = useState(false);

    return (
      <div className="relative">
        <Button variant="secondary" size="small" leadingIcon={RiDownloadLine} aria-expanded={showMenu}
          onClick={() => setShowMenu(!showMenu)}>
          Export CSV
        </Button>
        
        {showMenu && (
          <>
            <div 
              className="fixed inset-0 z-10" 
              onClick={() => setShowMenu(false)}
            />
            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-separator-border bg-background-full shadow-lg z-20">
              <div className="py-1">
                <button
                  onClick={() => {
                    exportToExcel('weekly');
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-body-regular text-text-primary hover:bg-dropdown-item-hover-background"
                >
                  Weekly Export
                </button>
                <button
                  onClick={() => {
                    exportToExcel('monthly');
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-body-regular text-text-primary hover:bg-dropdown-item-hover-background"
                >
                  Monthly Export
                </button>
                <button
                  onClick={() => {
                    exportToExcel('yearly');
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-body-regular text-text-primary hover:bg-dropdown-item-hover-background"
                >
                  Yearly Export
                </button>
                <button
                  onClick={() => {
                    exportToExcel('custom');
                    setShowMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-body-regular text-text-primary hover:bg-dropdown-item-hover-background border-t border-separator-border"
                >
                  Custom Range Export
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <FinancePage
      maxWidth="max-w-7xl"
      title="Finance overview"
      description={<>Overview of financial performance and key metrics{isLoading && <span className="ml-2 text-accent-700" role="status">· Updating…</span>}</>}
      actions={<ExportButton dateRange={dateRange} />}
    >
        {/* Date Range Filter */}
        <div className={`${CARD} p-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body-medium text-text-secondary">Date range</span>
            <DateRangePicker
              selectedRange={dateRange}
              onSelect={setDateRange}
            />
          </div>
        </div>

        {/* Row 1: Session Status Counts */}
        <section aria-label="Sessions" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard label="Total sessions" value={stats.total_sessions || 0} />
          <StatCard label="Pending" value={stats.pending_sessions || 0} valueClassName="text-amber-800" />
          <StatCard label="Completed" value={stats.completed_sessions || 0} valueClassName="text-accent-700" />
          <StatCard label="Rescheduled" value={stats.rescheduled_sessions || 0} />
          <StatCard label="No show" value={stats.no_show_sessions || 0} valueClassName="text-text-destructive" />
        </section>

        {/* Row 2: Revenue, Profit, Doctor Wallet */}
        <section aria-label="Revenue" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Total revenue" value={`₹${Math.round(stats.total_revenue || 0).toLocaleString('en-IN')}`} />
          <StatCard
            label="Net profit"
            value={`${(stats.net_profit || 0) < 0 ? '−' : ''}₹${Math.abs(Math.round(stats.net_profit || 0)).toLocaleString('en-IN')}`}
            valueClassName={(stats.net_profit || 0) < 0 ? 'text-text-destructive' : 'text-accent-700'}
          />
          <StatCard label="Therapist total wallet" value={`₹${Math.round(stats.total_doctor_wallet || 0).toLocaleString('en-IN')}`} />
        </section>

        {/* Target & forecast for the months the filter covers (default: this month) */}
        <ForecastTargetCard {...forecastMonths} />

        {/* Row 3: Payouts, Refunds and Expenses */}
        <section aria-label="Payouts, refunds and expenses" className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Pending payout" value={`₹${Math.round(stats.pending_payouts || 0).toLocaleString('en-IN')}`} valueClassName="text-orange-800" />
          <StatCard label="Payout" value={`₹${Math.round(stats.payout || 0).toLocaleString('en-IN')}`} valueClassName="text-accent-700" />
          <StatCard label="Refund" value={`₹${Math.round(stats.refund_total || 0).toLocaleString('en-IN')}`} valueClassName="text-text-destructive" />
          <StatCard label="Total expenses" value={`₹${Math.round(stats.total_expenses || 0).toLocaleString('en-IN')}`} valueClassName="text-text-destructive" />
        </section>

        {/* Razorpay payouts so far (fees are recorded as expenses when Razorpay settles) */}
        <RazorpaySettlementPanel compact />

        {/* Row 4: how the money came in — Razorpay (fee kept, rest settled later) vs direct */}
        <Section
          title="How the money came in"
          description="Razorpay's fee reaches net profit as an expense when the payout is recorded. Therapist shares don't change."
        >
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Direct to bank / UPI" value={`₹${Math.round(stats.revenue_direct || 0).toLocaleString('en-IN')}`} valueClassName="text-accent-700" hint="No fee" />
            <StatCard label="Through Razorpay" value={`₹${Math.round(stats.revenue_razorpay || 0).toLocaleString('en-IN')}`} valueClassName="text-accent-700" hint="Website checkout + payment links" />
            <StatCard
              label="Razorpay fees (this period)"
              value={`₹${Math.round(stats.razorpay_fees_recorded || 0).toLocaleString('en-IN')}`}
              valueClassName="text-amber-800"
              hint={`Recorded as expenses · expected ₹${Math.round(stats.razorpay_fees || 0).toLocaleString('en-IN')}${stats.razorpay_fees_estimated > 0 ? ` (part estimated at ${stats.razorpay_fee_percent ?? 2.36}%)` : ''}`}
            />
            <StatCard label="Expected from Razorpay" value={`₹${Math.round(Math.max(0, (stats.revenue_razorpay || 0) - (stats.razorpay_fees || 0))).toLocaleString('en-IN')}`} hint="After fees, settled in a few days" />
          </div>
          {stats.revenue_no_payment > 0 && (
            <p className="mt-3 text-caption-1-regular text-text-secondary">₹{Math.round(stats.revenue_no_payment).toLocaleString('en-IN')} of revenue has no payment record (for example older package sessions), so it isn&apos;t in either group.</p>
          )}
        </Section>

        {/* Charts Section Toggle */}
        {!showCharts && (
          <div className={`${CARD} p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="mb-0.5 text-body-semibold text-text-primary">Charts & Graphs</h2>
                <p className="text-caption-1-regular text-text-secondary">View detailed analytics and visualizations</p>
              </div>
              <Button variant="secondary" size="small" leadingIcon={RiLineChartLine}
                onClick={loadChartsData}
                disabled={isLoadingCharts}>
                {isLoadingCharts ? 'Loading...' : 'Show Graphs'}
              </Button>
            </div>
          </div>
        )}

        {/* Pie Charts Row */}
        {showCharts && dashboardData?.charts && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Revenue by Type Pie Chart */}
          <div className={`${CARD} p-4 overflow-hidden min-h-[240px]`}>
            <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Revenue by Type</div>
            {revenueByTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220} minHeight={220} className="overflow-visible">
                <PieChart margin={{ top: 10, right: 60, bottom: 10, left: 60 }}>
                  <Pie
                    data={revenueByTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={{ strokeWidth: 1 }}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={70}
                    fill="var(--color-chart-1)"
                    dataKey="value"
                  >
                    {revenueByTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP} formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-body-regular text-text-secondary">No revenue data</p>
            )}
          </div>

          {/* Commission Breakdown Pie Chart */}
          <div className={`${CARD} p-4 overflow-hidden min-h-[240px]`}>
            <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Commission Breakdown</div>
            {commissionBreakdownData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220} minHeight={220} className="overflow-visible">
                <PieChart margin={{ top: 10, right: 60, bottom: 10, left: 60 }}>
                  <Pie
                    data={commissionBreakdownData}
                    cx="50%"
                    cy="50%"
                    labelLine={{ strokeWidth: 1 }}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={70}
                    fill="var(--color-chart-1)"
                    dataKey="value"
                  >
                    {commissionBreakdownData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP} formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-body-regular text-text-secondary">No commission data</p>
            )}
          </div>

          {/* Expense by Category Pie Chart */}
          <div className={`${CARD} p-4 overflow-hidden min-h-[240px]`}>
            <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Expenses by Category</div>
            {expenseByCategoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220} minHeight={220} className="overflow-visible">
                <PieChart margin={{ top: 10, right: 60, bottom: 10, left: 60 }}>
                  <Pie
                    data={expenseByCategoryData}
                    cx="50%"
                    cy="50%"
                    labelLine={{ strokeWidth: 1 }}
                    label={({ category, percent }) => `${category}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={70}
                    fill="var(--color-chart-1)"
                    dataKey="amount"
                    nameKey="category"
                  >
                    {expenseByCategoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP} formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-body-regular text-text-secondary">No expense data</p>
            )}
          </div>
        </div>
        )}

        {/* Line/Bar Charts Row */}
        {showCharts && dashboardData?.charts && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Monthly Revenue vs Expenses Line Chart */}
          <div className={`${CARD} p-4`}>
            <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Revenue vs Expenses Trend</div>
            {monthlyComparisonData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250} className="sm:h-[300px]">
                <LineChart data={monthlyComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-separator-border)" vertical={false} />
                  <XAxis dataKey="month" tick={TICK} tickLine={false} axisLine={false} />
                  <YAxis tick={TICK} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="revenue" stroke="var(--color-accent-700)" strokeWidth={2} name="Revenue" />
                  <Line type="monotone" dataKey="expenses" stroke="var(--color-rose-500)" strokeWidth={2} name="Expenses" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-body-regular text-text-secondary">No data available</p>
            )}
          </div>

          {/* Monthly Commission vs Doctor Wallet Bar Chart */}
          <div className={`${CARD} p-4`}>
            <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Commission vs therapist wallet</div>
            {monthlyComparisonData.length > 0 ? (
              <ResponsiveContainer width="100%" height={250} className="sm:h-[300px]">
                <BarChart data={monthlyComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-separator-border)" vertical={false} />
                  <XAxis dataKey="month" tick={TICK} tickLine={false} axisLine={false} />
                  <YAxis tick={TICK} tickLine={false} axisLine={false} />
                  <Tooltip {...TOOLTIP} formatter={(value) => `₹${value.toLocaleString('en-IN')}`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="commission" fill="var(--color-accent-700)" radius={[3, 3, 0, 0]} name="Company Commission" />
                  <Bar dataKey="doctorWallet" fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} name="Therapist wallet" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-body-regular text-text-secondary">No data available</p>
            )}
          </div>
        </div>
        )}

        {/* Top Doctors */}
        <div className={`${CARD} p-4`}>
          <div role="heading" aria-level="3" className="text-body-semibold text-text-primary mb-4">Top earning therapists</div>
          {topDoctors.length > 0 ? (
            <div className="space-y-2">
              {topDoctors.map((doctor, index) => (
                <div key={doctor.id || index} className="flex items-center justify-between gap-3 rounded-lg bg-background-secondary-default p-3">
                  <div className="flex min-w-0 items-center">
                    <div className="mr-3 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-100 text-body-semibold text-accent-700">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-text-primary">
                        {doctor.first_name} {doctor.last_name}
                      </p>
                      <p className="text-body-regular text-text-secondary">{doctor.session_count || 0} sessions</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-text-primary">₹{(doctor.total_commission || 0).toLocaleString('en-IN')}</p>
                    <p className="text-caption-1-regular text-text-secondary">Commission</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-body-regular text-text-secondary">No therapist data available</p>
          )}
        </div>

        {/* Recent Bookings */}
        <div className={`${CARD} p-4`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
            <div role="heading" aria-level="3" className="text-body-regular font-medium text-text-primary">Recent Bookings</div>
            <a
              href="/finance/sessions"
              className="text-body-regular text-accent-700 hover:underline font-medium"
            >
              View All
            </a>
          </div>
          {recentSessions.length > 0 ? (
            <TableScroll className="-mx-4">
                <table className={TABLE}>
                  <thead>
                    <tr>
                      <th>Session Details</th>
                      <th>Therapist</th>
                      <th className="hidden sm:table-cell">Client</th>
                      <th className="text-right!">Price</th>
                      <th className="text-right!">Comm.</th>
                      <th className="text-center!">Status</th>
                  </tr>
                </thead>
                  <tbody>
                  {recentSessions.map((session) => (
                      <tr key={session.id} className="hover:bg-background-secondary-hover">
                        <td className="whitespace-nowrap">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-1.5">
                              <span className="text-caption-1-regular font-bold text-text-primary">
                                {`ID: ${session.id?.slice(0, 6)}`}
                              </span>
                              
                            </div>
                            <div className="text-caption-2-regular text-text-secondary mt-1">
                              {new Date(session.session_date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} at {session.scheduled_time?.slice(0, 5)}
                            </div>
                            <div className="mt-1">
                              {session.package_session_number ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-caption-2-regular font-medium bg-accent-100 text-accent-700">
                                  {session.package_session_number} of {session.session_count || '?'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-caption-2-regular font-medium bg-background-tertiary-default text-text-primary uppercase">
                                  {session.session_type || 'Individual'}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap text-text-primary">
                          {session.psychologist?.first_name} {session.psychologist?.last_name}
                        </td>
                        <td className="whitespace-nowrap text-text-primary hidden sm:table-cell">
                          {session.client?.first_name} {session.client?.last_name}
                        </td>
                        <td className="whitespace-nowrap text-right font-bold text-text-primary">
                          ₹{(session.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap text-right text-text-secondary">
                          ₹{(session.commission_amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap text-center">
                          {session.status === 'completed' ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-caption-1-regular font-medium bg-accent-100 text-accent-700">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Completed
                            </span>
                          ) : session.status === 'refunded' ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-caption-1-regular font-medium bg-rose-100 text-rose-800">
                              <RefreshCcw className="h-3 w-3 mr-1" />
                              Refunded
                            </span>
                          ) : session.status === 'pending' || session.status === 'booked' ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-caption-1-regular font-medium bg-amber-50 text-amber-800">
                              <Clock className="h-3 w-3 mr-1" />
                              {session.status === 'booked' ? 'Booked' : 'Pending'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-caption-1-regular font-medium bg-background-tertiary-default text-text-primary uppercase">
                              {session.status}
                            </span>
                          )}
                        </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          ) : (
            <p className="py-8 text-center text-body-regular text-text-secondary">No recent bookings</p>
          )}
        </div>
    </FinancePage>
  );
}
