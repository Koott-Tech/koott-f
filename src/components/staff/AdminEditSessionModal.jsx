'use client';

import { useState, useEffect, useRef } from 'react';
import AdminFreeTimes, { kindForPackageType } from '@/components/admin/AdminFreeTimes';
import { X, Loader2, DollarSign, CreditCard, Save, User, UserCheck, Calendar, Clock, Tag, CheckCircle, AlertCircle, Search, RefreshCw } from 'lucide-react';
import { adminApi } from '@/lib/api/staff';
import { clientOption, clientOptions } from '@/lib/clientOptions';
import { useNotification } from '@/contexts/NotificationContext';
import { pickStatus } from '@/lib/cancelledPrice';

const ymdOf = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** The form's values for a session, as loaded. */
const valuesOf = (session) => {
  const time = String(session.scheduled_time || '').split(':'); // "HH:MM" or "HH:MM:SS"
  return {
    psychologistId: session.psychologist_id || session.psychologist?.id || '',
    clientId: session.client_id || session.client?.id || '',
    scheduledDate: ymdOf(session.scheduled_date),
    originalScheduledDate: ymdOf(session.original_scheduled_date || session.scheduled_date),
    scheduledTime: time.length >= 2 ? `${time[0].padStart(2, '0')}:${time[1].padStart(2, '0')}` : '',
    status: session.status || 'booked',
    price: session.price ?? '',
    therapistCommission: session.therapist_commission ?? '',
    sessionType: session.session_type || '',
    sessionCount: session.session_count || '',
    packageSessionNumber: session.package_session_number || '',
    packageGroupId: session.package_group_id || '',
    packageId: session.package_id || '',
    notes: session.notes || '',
    summary: session.summary || '',
    sessionNotes: session.session_notes || '',
    sessionSummary: session.session_summary || '',
    report: session.report || '',
    paymentMethod: session.payment?.payment_method || 'cash',
    transactionId: session.payment?.transaction_id || '',
    razorpayOrderId: session.payment?.razorpay_order_id || '',
    razorpayPaymentId: session.payment?.razorpay_payment_id || '',
  };
};

const amount = (v) => (v === '' ? null : parseFloat(v));
const whole = (v) => (v === '' || v === null ? null : parseInt(v, 10));
const text = (v) => v.trim() || null;
const fieldsOf = (v) => ({
  psychologist_id: v.psychologistId,
  client_id: v.clientId,
  scheduled_date: v.scheduledDate,
  scheduled_time: v.scheduledTime,
  status: v.status,
  price: amount(v.price),
  therapist_commission: amount(v.therapistCommission),
  payment_method: v.paymentMethod,
  transaction_id: text(v.transactionId),
  razorpay_order_id: text(v.razorpayOrderId),
  razorpay_payment_id: text(v.razorpayPaymentId),
  session_type: v.sessionType || null,
  session_count: whole(v.sessionCount),
  package_session_number: whole(v.packageSessionNumber),
  package_group_id: text(v.packageGroupId),
  package_id: text(v.packageId),
  notes: text(v.notes),
  summary: text(v.summary),
  session_notes: text(v.sessionNotes),
  session_summary: text(v.sessionSummary),
  report: text(v.report),
});
// koott-b reads each of these groups as one.
const TOGETHER = [
  ['scheduled_date', 'scheduled_time'],
  ['payment_method', 'transaction_id', 'razorpay_order_id', 'razorpay_payment_id'],
];

/**
 * What to save: only what was changed. Finance's session details leave fields out (the therapist's
 * amount, notes, the package group), and koott-b would save an empty box over what it has.
 */
function changesOf(values, session) {
  const [now, loaded] = [fieldsOf(values), fieldsOf(valuesOf(session))];
  const changed = new Set(Object.keys(now).filter((key) => now[key] !== loaded[key]));
  TOGETHER.forEach((group) => { if (group.some((key) => changed.has(key))) group.forEach((key) => changed.add(key)); });
  const body = Object.fromEntries(Object.entries(now).filter(([key]) => changed.has(key)));
  // A session that is moved for the first time keeps the date it had.
  const firstMove = changed.has('scheduled_date') && !session.original_scheduled_date;
  if (values.originalScheduledDate && (firstMove || values.originalScheduledDate !== ymdOf(session.original_scheduled_date || session.scheduled_date))) {
    body.original_scheduled_date = values.originalScheduledDate;
  }
  return body;
}

export default function AdminEditSessionModal({ 
  isOpen, 
  onClose, 
  session, 
  onUpdateSuccess,
  apiClient = adminApi
}) {
  const { showError, showSuccess } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [error, setError] = useState(null);
  const idsSetRef = useRef(false);
  // The Save button is at the foot of a long form: a refusal is brought into view, once, when it arrives.
  const errorRef = useRef(null);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [error]);
  // The client box: what is typed now, the pause before asking, and the newest question sent.
  const typedClientRef = useRef('');
  const clientTimerRef = useRef(null);
  const clientSeqRef = useRef(0);
  
  // Session fields state
  const [psychologistId, setPsychologistId] = useState('');
  const [clientId, setClientId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [originalScheduledDate, setOriginalScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [status, setStatus] = useState('');
  const [price, setPrice] = useState('');
  const [priceBefore, setPriceBefore] = useState(null); // see cancelledPrice.js
  const [therapistCommission, setTherapistCommission] = useState('');
  const [sessionType, setSessionType] = useState('');
  const [sessionCount, setSessionCount] = useState('');
  const [packageSessionNumber, setPackageSessionNumber] = useState('');
  const [packageGroupId, setPackageGroupId] = useState('');
  const [packageId, setPackageId] = useState('');
  const [notes, setNotes] = useState('');
  const [summary, setSummary] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [sessionSummary, setSessionSummary] = useState('');
  const [report, setReport] = useState('');
  
  // Payment details state
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [razorpayOrderId, setRazorpayOrderId] = useState('');
  const [razorpayPaymentId, setRazorpayPaymentId] = useState('');

  // Dropdown data
  const [psychologists, setPsychologists] = useState([]);
  const [clients, setClients] = useState([]);
  const [pickedClient, setPickedClient] = useState(null);
  const [clientsError, setClientsError] = useState('');
  const [psychologistsError, setPsychologistsError] = useState('');
  const [searchPsychologist, setSearchPsychologist] = useState('');
  const [searchClient, setSearchClient] = useState('');
  const [showDoctorDropdown, setShowDoctorDropdown] = useState(false);
  const [showClientDropdown, setShowClientDropdown] = useState(false);

  // Available statuses (only commonly used ones for admin)
  const availableStatuses = [
    { value: 'booked', label: 'Booked' },
    { value: 'pending', label: 'Pending' },
    { value: 'rescheduled', label: 'Reschedule' }, // renamed to match user request
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancellation' }, // renamed to match user request
    { value: 'no_show', label: 'No show' }, // renamed to match user request
    { value: 'refund_request', label: 'Refund Request' } // new status
  ];

  // Load initial data
  useEffect(() => {
    // Another session opened meanwhile must not get this one's fields.
    let live = true;
    let timer = null;
    if (isOpen && session) {
      idsSetRef.current = false; // Reset flag when opening new session
      // Reset IDs first
      setPsychologistId('');
      setClientId('');
      setClients([]);
      setPickedClient(null);
      typedClientRef.current = '';
      setSearchClient('');

      // Load dropdowns first, then set session data to ensure options are available
      const loadData = async () => {
        await Promise.all([loadPsychologists(), loadClients()]);
        // Wait a bit longer to ensure state is updated
        if (!live) return;
        timer = setTimeout(() => {
          loadSessionData();
        }, 200);
      };
      loadData();
    } else {
      // Reset form when modal closes
      setPsychologistId('');
      setClientId('');
      setSearchPsychologist('');
      setSearchClient('');
      setShowDoctorDropdown(false);
      idsSetRef.current = false;
    }
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(clientTimerRef.current);
      clientSeqRef.current += 1;
    };
  }, [isOpen, session]);

  const changeStatus = (value) => {
    const next = pickStatus({ price, price_before: priceBefore }, value);
    setStatus(next.status);
    setPrice(next.price);
    setPriceBefore(next.price_before);
  };

  // The specialist is set again once the list with that specialist is there. The client needs no
  // list: the session's own client is always among the options.
  useEffect(() => {
    if (!isOpen || !session || idsSetRef.current) return;
    const expectedPsychId = session.psychologist_id || session.psychologist?.id || '';
    if (expectedPsychId && psychologists.some(p => p.id === expectedPsychId)) {
      setPsychologistId(expectedPsychId);
      idsSetRef.current = true;
    }
  }, [isOpen, psychologists.length, session?.id]);

  const loadSessionData = () => {
    if (!session) return;

    const v = valuesOf(session);
    if (v.psychologistId) setPsychologistId(v.psychologistId);
    if (v.clientId) setClientId(v.clientId);
    setScheduledDate(v.scheduledDate);
    setOriginalScheduledDate(v.originalScheduledDate);
    setScheduledTime(v.scheduledTime);
    setStatus(v.status);
    setPrice(v.price);
    setPriceBefore(null);
    setTherapistCommission(v.therapistCommission);
    setSessionType(v.sessionType);
    setSessionCount(v.sessionCount);
    setPackageSessionNumber(v.packageSessionNumber);
    setPackageGroupId(v.packageGroupId);
    setPackageId(v.packageId);
    setNotes(v.notes);
    setSummary(v.summary);
    setSessionNotes(v.sessionNotes);
    setSessionSummary(v.sessionSummary);
    setReport(v.report);
    setPaymentMethod(v.paymentMethod);
    setTransactionId(v.transactionId);
    setRazorpayOrderId(v.razorpayOrderId);
    setRazorpayPaymentId(v.razorpayPaymentId);
    setError(null);
  };

  const loadPsychologists = async () => {
    try {
      setIsLoadingData(true);
      setPsychologistsError('');
      const response = await (apiClient.getPsychologists
        ? apiClient.getPsychologists({ limit: 1000 })
        : adminApi.getPsychologists({ limit: 1000 }));
      if (response?.success) {
        const list = Array.isArray(response.data)
          ? response.data
          : response.data?.psychologists || response.data?.users || [];
        setPsychologists(list);
      } else {
        setPsychologistsError('The specialists could not be loaded.');
      }
    } catch (err) {
      setPsychologistsError('The specialists could not be loaded.');
    } finally {
      setIsLoadingData(false);
    }
  };

  // Finance has a search over all clients (50 answers at most); the admin list has none and is
  // loaded once, then filtered here.
  const searchesClients = Boolean(apiClient.getClients);

  const loadClients = async (search = '') => {
    clientSeqRef.current += 1;
    const seq = clientSeqRef.current;
    // Only the newest question, and only while its text is still what is typed.
    const wanted = () => clientSeqRef.current === seq && (!searchesClients || typedClientRef.current.trim() === search);
    try {
      setClientsError('');
      const response = await (searchesClients
        ? apiClient.getClients({ search })
        : adminApi.getUsers({ role: 'client', limit: 1000 }));
      if (!response?.success) throw new Error(response?.message || 'no clients in the answer');
      if (!wanted()) return;
      setClients((response.data?.clients || response.data?.users || []).map(clientOption).filter(Boolean));
    } catch {
      if (wanted()) setClientsError('The clients could not be searched. The chosen client stays as it is.');
    }
  };

  const handleClientSearch = (value) => {
    setSearchClient(value);
    typedClientRef.current = value;
    if (!searchesClients) return;
    clearTimeout(clientTimerRef.current);
    clientTimerRef.current = setTimeout(() => loadClients(value.trim()), 300);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Validate required fields
    if (!psychologistId || !clientId || !scheduledDate || !scheduledTime || !status) {
      setError('Please fill in all required fields: Psychologist, Client, Date, Time, and Status');
      return;
    }

    // Check if doctor was changed
    const originalPsychId = session.psychologist_id || session.psychologist?.id || '';
    const doctorChanged = psychologistId !== originalPsychId;

    setIsLoading(true);

    try {
      const updateData = changesOf({
        psychologistId, clientId, scheduledDate, originalScheduledDate, scheduledTime, status,
        price, therapistCommission, sessionType, sessionCount, packageSessionNumber, packageGroupId, packageId,
        notes, summary, sessionNotes, sessionSummary, report,
        paymentMethod, transactionId, razorpayOrderId, razorpayPaymentId,
      }, session);
      if (!Object.keys(updateData).length) {
        onClose(); // nothing changed, nothing to save
        return;
      }
      if (doctorChanged) updateData.notify_doctor = true; // the new doctor is told

      const response = await apiClient.updateSession(session.id, updateData);

      if (response.success) {
        const successMsg = doctorChanged 
          ? 'Session updated successfully. Notification sent to the new doctor.'
          : 'Session updated successfully';
        showSuccess(successMsg, 'Update Success');
        if (onUpdateSuccess) {
          onUpdateSuccess(response.data);
        }
        onClose();
      } else {
        setError(response.message || 'Failed to update session');
      }
    } catch (err) {
      console.error('Error updating session:', err);
      setError(err.message || 'Failed to update session');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter psychologists based on search
  const filteredPsychologists = psychologists.filter(psych =>
    `${psych.first_name || ''} ${psych.last_name || ''} ${psych.email || ''}`.toLowerCase().includes(searchPsychologist.toLowerCase())
  );

  const ownClient = clientOption(session ? { ...session.client, id: session.client_id || session.client?.id, client_id: null } : null);
  const filteredClients = clientOptions(clients, searchClient, [pickedClient, ownClient]);

  if (!isOpen || !session) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-50 p-4 transition duration-300">
      <div className="bg-white rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.2)] max-w-5xl w-full max-h-[95vh] overflow-hidden flex flex-col transform transition duration-300 scale-100 border border-white/20">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100 bg-gradient-to-r from-[#025545] to-[#189e4f] flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md text-white shadow-inner">
              <Calendar className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xl font-bold text-white tracking-tight leading-tight" role="heading" aria-level={1}>
                Edit Session
              </div>
              <p className="text-xs text-white/70 mt-1 font-medium">
                Refine appointment details and payment parameters
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:block px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 text-[10px] font-bold text-white/90 uppercase tracking-widest">
              #{session.id?.slice(0, 8)}
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition duration-200 disabled:opacity-50"
              disabled={isLoading}
              aria-label="Close"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 bg-slate-50/20">
          {error && (
            <div role="alert" ref={errorRef} className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-800 text-sm font-semibold flex items-center gap-3 animate-pulse">
              <AlertCircle className="h-5 w-5 text-rose-500" />
              {error}
            </div>
          )}

          <div className="space-y-10">
            {/* Psychologist and Client Selection - Side by Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Psychologist Display with Assign Button */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <UserCheck className="h-4 w-4 text-[#025545]" />
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                    Assigned Specialist
                  </label>
                </div>
                
                {/* Current Doctor Display */}
                <div className="group relative">
                  <div className="w-full px-5 py-4 border border-slate-200 rounded-2xl bg-white text-slate-900 font-bold text-sm shadow-sm group-hover:border-[#025545]/30 transition">
                    {(() => {
                      if (psychologistId) {
                        const selectedPsych = psychologists.find(p => p.id === psychologistId);
                        if (selectedPsych) {
                          return `${selectedPsych.first_name || ''} ${selectedPsych.last_name || ''}`.trim() || selectedPsych.email || 'Unknown';
                        }
                      }
                      if (session.psychologist) {
                        return `${session.psychologist.first_name || ''} ${session.psychologist.last_name || ''}`.trim() || 
                               session.psychologist.email || 
                               'Specialist';
                      }
                      return 'No specialist assigned';
                    })()}
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => setShowDoctorDropdown(!showDoctorDropdown)}
                    className="mt-3 w-full px-4 py-2.5 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg active:scale-[0.98]"
                    disabled={isLoading || isLoadingData}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${showDoctorDropdown ? 'rotate-180' : ''} transition-transform duration-300`} />
                    {showDoctorDropdown ? 'Keep Current' : 'Reassign Specialist'}
                  </button>
                </div>

                {/* Doctor Dropdown (shown when button clicked) */}
                {showDoctorDropdown && (
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xl space-y-3 animate-in slide-in-from-top-2 duration-300">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Filter by name..."
                        value={searchPsychologist}
                        onChange={(e) => setSearchPsychologist(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-slate-100 rounded-xl bg-slate-50 focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition text-sm outline-none"
                      />
                    </div>
                    {psychologistsError && (
                      <div role="alert" className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
                        {psychologistsError}
                        <button type="button" className="underline shrink-0" onClick={() => loadPsychologists()}>Try again</button>
                      </div>
                    )}
                    <select
                      value={psychologistId}
                      onChange={(e) => {
                        setPsychologistId(e.target.value);
                        if (e.target.value) {
                          setShowDoctorDropdown(false);
                        }
                      }}
                      required
                      className="w-full px-3 py-3 border border-slate-200 rounded-xl bg-white focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition text-sm outline-none font-medium cursor-pointer"
                      disabled={isLoading || isLoadingData}
                    >
                      <option value="">Select Specialist</option>
                      {filteredPsychologists.map(psych => (
                        <option key={psych.id} value={psych.id}>
                          {psych.first_name} {psych.last_name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Client Display with Reassign Option */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <User className="h-4 w-4 text-[#025545]" />
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                    Client Reference
                  </label>
                </div>
                
                {/* Current Client Display */}
                <div className="group relative">
                  <div className="w-full px-5 py-4 border border-slate-200 rounded-2xl bg-white shadow-sm group-hover:border-[#025545]/30 transition">
                    <div className="text-sm font-bold text-slate-900">
                      {(() => {
                        if (pickedClient && pickedClient.id === clientId) return pickedClient.display_name;
                        if (session.client) {
                          const clientName = `${session.client.first_name || ''} ${session.client.last_name || ''}`.trim();
                          return clientName || session.client.email || 'Client';
                        }
                        return 'Client';
                      })()}
                    </div>
                    {session.client?.child_name && (
                      <div className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full inline-block mt-2">
                        Child: {session.client.child_name} {session.client.child_age ? `(${session.client.child_age}y)` : ''}
                      </div>
                    )}
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => setShowClientDropdown(!showClientDropdown)}
                    className="mt-3 w-full px-4 py-2.5 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition text-xs font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg active:scale-[0.98]"
                    disabled={isLoading || isLoadingData}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${showClientDropdown ? 'rotate-180' : ''} transition-transform duration-300`} />
                    {showClientDropdown ? 'Keep Current' : 'Reassign Client'}
                  </button>
                </div>

                {/* Client Dropdown */}
                {showClientDropdown && (
                  <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xl space-y-3 animate-in slide-in-from-top-2 duration-300">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Filter by name..."
                        value={searchClient}
                        onChange={(e) => handleClientSearch(e.target.value)}
                        className="w-full pl-10 pr-3 py-2.5 border border-slate-100 rounded-xl bg-slate-50 focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition text-sm outline-none"
                      />
                    </div>
                    {clientsError && (
                      <div role="alert" className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 text-xs font-semibold flex items-center justify-between gap-3">
                        {clientsError}
                        <button type="button" className="underline shrink-0" onClick={() => loadClients(searchClient.trim())}>Try again</button>
                      </div>
                    )}
                    <select
                      value={clientId}
                      onChange={(e) => {
                        setClientId(e.target.value);
                        setPickedClient(filteredClients.find(c => c.id === e.target.value) || null);
                        if (e.target.value) {
                          setShowClientDropdown(false);
                        }
                      }}
                      required
                      className="w-full px-3 py-3 border border-slate-200 rounded-xl bg-white focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition text-sm outline-none font-medium cursor-pointer"
                      disabled={isLoading || isLoadingData}
                    >
                      <option value="">Select Client</option>
                      {filteredClients.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.display_name} ({c.email})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Date and Time Group */}
            <div className="p-6 bg-white border border-slate-100 rounded-3xl shadow-sm space-y-6">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2 flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#025545]" />
                Schedule Settings
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Active Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type="date"
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Active Time
                  </label>
                  <div className="relative">
                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      required
                      className="w-full pl-12 pr-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Original Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 opacity-50" />
                    <input
                      type="date"
                      value={originalScheduledDate}
                      onChange={(e) => setOriginalScheduledDate(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold bg-slate-50 text-slate-500 focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>
              {/* The therapist's real free starts that day (IST, this session counted as free) */}
              {psychologistId && scheduledDate && (
                <div className="mt-4">
                  <AdminFreeTimes
                    suggestionsOnly
                    psychologistId={psychologistId}
                    date={scheduledDate}
                    kind={kindForPackageType(session?.package?.package_type, sessionType || session?.session_type)}
                    excludeSessionId={session?.id}
                    value={scheduledTime}
                    onChange={(t) => setScheduledTime(t)}
                  />
                </div>
              )}
            </div>

            {/* Session Type and Package Details Group */}
            <div className="p-6 bg-white border border-slate-100 rounded-3xl shadow-sm space-y-6">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2 flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-[#025545]" />
                Session &amp; Package Metadata
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Session Type
                  </label>
                  <select
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                  >
                    <option value="individual">Individual</option>
                    <option value="couple">Couple</option>
                    <option value="package">Package Session</option>
                    <option value="free_assessment">Free Assessment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Session Count (e.g. 3 for Package of 3)
                  </label>
                  <input
                    type="number"
                    value={sessionCount}
                    onChange={(e) => setSessionCount(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Package Session Number (e.g. 1, 2, 3)
                  </label>
                  <input
                    type="number"
                    value={packageSessionNumber}
                    onChange={(e) => setPackageSessionNumber(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-bold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Package Group ID
                  </label>
                  <input
                    type="text"
                    value={packageGroupId}
                    onChange={(e) => setPackageGroupId(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Package Catalog ID
                  </label>
                  <input
                    type="text"
                    value={packageId}
                    onChange={(e) => setPackageId(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-mono focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
              </div>
            </div>
            
            {/* Financial and Status Group */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <Tag className="h-4 w-4 text-[#025545]" />
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                    Life-cycle Status
                  </label>
                </div>
                <select
                  value={status}
                  onChange={(e) => changeStatus(e.target.value)}
                  required
                  className="w-full px-5 py-4 border border-slate-200 rounded-2xl bg-white shadow-sm font-bold text-sm focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none cursor-pointer"
                  disabled={isLoading}
                >
                  {availableStatuses.map(statusOption => (
                    <option key={statusOption.value} value={statusOption.value}>
                      {statusOption.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <DollarSign className="h-4 w-4 text-[#025545]" />
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                      Gross Price
                    </label>
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => { setPrice(e.target.value); setPriceBefore(null); }}
                      min="0"
                      step="0.01"
                      className="w-full pl-10 pr-4 py-4 border border-slate-200 rounded-2xl bg-white shadow-sm font-bold text-sm focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <UserCheck className="h-4 w-4 text-emerald-600" />
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                      Commission
                    </label>
                  </div>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      value={therapistCommission}
                      onChange={(e) => setTherapistCommission(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full pl-10 pr-4 py-4 border border-slate-200 rounded-2xl bg-white shadow-sm font-bold text-sm focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition outline-none"
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Details Section */}
            <div className="p-8 bg-[#025545]/5 border border-[#025545]/10 rounded-[2.5rem] space-y-8">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-[#025545] flex items-center gap-3">
                  <CreditCard className="h-5 w-5" />
                  Financial Records
                </div>
                <div className="px-3 py-1 bg-white border border-[#025545]/10 rounded-full text-[10px] font-bold text-[#025545] uppercase tracking-widest">
                  Secure Audit
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Funding Source
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-5 py-3.5 border border-slate-200 rounded-2xl bg-white shadow-sm font-semibold text-sm outline-none focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition"
                    disabled={isLoading}
                  >
                    <option value="cash">Cash Settlement</option>
                    <option value="card">Card Payment</option>
                    <option value="upi">UPI / Instant Transfer</option>
                    <option value="netbanking">Internet Banking</option>
                    <option value="bank_transfer">Direct Bank Deposit</option>
                    <option value="other">Alternative Method</option>
                  </select>
                </div>

                <div className="space-y-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Master Reference ID
                  </label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    className="w-full px-5 py-3.5 border border-slate-200 rounded-2xl bg-white shadow-sm font-bold text-sm outline-none focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition"
                    placeholder="Enter txn ID"
                    disabled={isLoading}
                  />
                </div>

                <div className="space-y-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Razorpay Order
                  </label>
                  <input
                    type="text"
                    value={razorpayOrderId}
                    onChange={(e) => setRazorpayOrderId(e.target.value)}
                    className="w-full px-5 py-3.5 border border-slate-200 rounded-2xl bg-white shadow-sm font-mono text-xs focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    placeholder="order_..."
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Razorpay Payment
                  </label>
                  <input
                    type="text"
                    value={razorpayPaymentId}
                    onChange={(e) => setRazorpayPaymentId(e.target.value)}
                    className="w-full px-5 py-3.5 border border-slate-200 rounded-2xl bg-white shadow-sm font-mono text-xs focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    placeholder="pay_..."
                    disabled={isLoading}
                  />
                </div>
              </div>
            </div>

            {/* Notes, Summary & Report Section */}
            <div className="p-6 bg-white border border-slate-100 rounded-3xl shadow-sm space-y-6">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.1em] mb-2 flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-[#025545]" />
                Notes, Summary &amp; Report
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Session Title/Summary (e.g. Google Calendar event title)
                  </label>
                  <input
                    type="text"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Booking Notes (checkout notes)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none min-h-[80px]"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Internal Psychologist Notes (Session notes)
                  </label>
                  <textarea
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none min-h-[100px]"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Client Summary/Feedback (Session summary shared with client)
                  </label>
                  <textarea
                    value={sessionSummary}
                    onChange={(e) => setSessionSummary(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none min-h-[100px]"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Report URL / PDF / Text
                  </label>
                  <input
                    type="text"
                    value={report}
                    onChange={(e) => setReport(e.target.value)}
                    className="w-full px-4 py-3 border border-slate-200 rounded-2xl text-sm font-semibold focus:ring-4 focus:ring-[#025545]/10 focus:border-[#025545] transition outline-none"
                    disabled={isLoading}
                    placeholder="None"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-4 px-8 py-6 border-t border-slate-100 bg-white flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:text-slate-900 transition disabled:opacity-50"
            disabled={isLoading}
          >
            Discard
          </button>
          <button
            type="submit"
            form={undefined /* attached via button below */}
            onClick={(e) => { e.preventDefault(); handleSubmit(e); }}
            disabled={isLoading || isLoadingData}
            className="px-10 py-3 bg-gradient-to-r from-[#025545] to-[#189e4f] text-white rounded-2xl hover:shadow-xl hover:shadow-[#025545]/20 transition disabled:opacity-50 disabled:scale-[0.98] flex items-center gap-3 text-sm font-bold active:scale-95 shadow-lg shadow-[#025545]/10"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Synchronizing...</span>
              </>
            ) : (
              <>
                <Save className="h-5 w-5" />
                <span>Push Updates</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
