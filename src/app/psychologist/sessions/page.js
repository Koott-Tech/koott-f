"use client";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { psychologistApi } from "@/lib/api/staff";
import { formatSessionDate } from "../../../lib/sessionDate";
import { sessionLength } from "../../../lib/sessionLengths";
import {
  Calendar,
  FileText,
  Eye,
  XCircle,
  History,
} from "lucide-react";
import {
  RiAttachment2,
  RiCalendarLine,
  RiChat3Line,
  RiCheckboxCircleLine,
  RiCheckDoubleLine,
  RiCloseCircleLine,
  RiCloseLine,
  RiErrorWarningLine,
  RiEyeOffLine,
  RiFileTextLine,
  RiHistoryLine,
  RiKey2Line,
  RiLoader4Line,
  RiLockLine,
  RiLockUnlockLine,
  RiMore2Fill,
  RiSearchLine,
  RiUserLine,
  RiVideoOnLine,
} from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { Chip } from "@/components/board/base/badges/chip";
import { Tabs, TabList, Tab } from "@/components/board/base/tabs/tabs";
import { EmptyState } from "@/components/admin/kit";
import { CARD, FIELD, KitPage, LABEL, PageSpinner, Section, TABLE, TableScroll } from "@/components/admin/kit/pageUi";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin/kit/RowMenu";

import SessionCompletionModal from "../../../components/staff/SessionCompletionModal";
import SessionDetailsModal from "../../../components/staff/SessionDetailsModal";
import SessionNotesModal from "../../../components/staff/SessionNotesModal";
import PrivateNotePasswordModal from "../../../components/staff/PrivateNotePasswordModal";
import PrivateNotesUnlockPrompt from "../../../components/staff/PrivateNotesUnlockPrompt";
import { hasPrivateNotes as sessionHasPrivateNotes, unlockPrivateNotes } from "@/lib/privateNotes";
import ScheduleAssessmentSessionModal from "../../../components/staff/ScheduleAssessmentSessionModal";
import { Pagination } from "@/components/board/base/pagination/pagination";
// Removed RescheduleRequestPopup import - reschedule requests are handled on rescheduling page
import { useNotification } from "../../../contexts/NotificationContext";
import { detailsKeptNote, isCoupleSession } from "@/lib/sessionCompletionAnswers";
import DateRangePicker from "@/components/admin/kit/RangePresetPicker";
import { hasDateRangeBounds } from "@/lib/dateRangeBounds";
import { formatIstCalendarYmd, istCalendarMonthBounds } from "@/lib/istCalendarDates";
import { sessionBookedAtIso, sessionBookingCreatedIstYmd } from "@/lib/sessionBookedAt";

const labelClass = "mb-1 block text-caption-1-medium text-text-secondary";
const valueBoxClass = "rounded-lg border border-separator-border bg-background-full px-3 py-2 text-body-regular text-text-primary";
// A block of the session history detail view; tone tints the heading.
const historyBlockClass = "rounded-xl border border-separator-border bg-background-secondary-default p-4";
const historyHeadingClass = "mb-3 text-caption-1-semibold text-text-secondary";
const ACTIVE_SESSION_STATUSES = new Set([
  'booked',
  'pending',
  'confirmed',
  'scheduled',
  'rescheduled',
  'reschedule_requested',
  'upcoming',
]);
const isAssessmentSession = (s) => s?.session_type === 'assessment' || s?.type === 'assessment';
const CLOSED_SESSION_STATUSES = new Set(['completed', 'cancelled', 'no_show', 'noshow']);

function parseTherapistReport(text) {
  if (!text) return { main: '', operations: '', clientStatement: '', attachments: [] };
  const opsMatch = text.match(/---\s*Message to Operations\s*---([\s\S]*?)(?:---|$)/);
  const clientMatch = text.match(/---\s*Client Opening Statement\s*---([\s\S]*?)(?:---|$)/);
  const attachMatch = text.match(/---\s*Operation Attachments\s*---([\s\S]*?)(?:---|$)/);
  const reportMatch = text.match(/---\s*Report\s*---([\s\S]*?)(?:---|$)/);
  let main = text.split(/---/)[0].trim();
  if (!main && reportMatch) main = reportMatch[1].trim();
  const attachLines = attachMatch ? attachMatch[1].trim().split('\n').filter(Boolean) : [];
  const attachments = attachLines.map(line => {
    const m = line.match(/^-\s*\[([^\]]+)\]:\s*(.+)$/);
    return m ? { name: m[1], url: m[2].trim() } : { name: line.replace(/^-\s*/, ''), url: null };
  });
  return {
    main,
    operations: opsMatch ? opsMatch[1].trim() : '',
    clientStatement: clientMatch ? clientMatch[1].trim() : '',
    attachments
  };
}

function SessionHistoryDetailView({ session, currentPsychologistId, formatTime, formatDate, privateUnlocked, privateNotes, hasPassword, onUnlockClick }) {
  const isOwnSession = session.psychologist_id === currentPsychologistId;
  // koott-b sends only has_private_notes; the notes come after the unlock (story 11.1).
  const hasPrivateNotes = isOwnSession && sessionHasPrivateNotes(session);
  const parsedReport = parseTherapistReport(session.report || session.session_notes);

  return (
    <div className="space-y-5">
      <div className={historyBlockClass}>
        <div className={historyHeadingClass} role="heading" aria-level={2}>Session</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Date</label>
            <div className={valueBoxClass}>{session.scheduled_date ? formatDate(session.scheduled_date) : "—"}</div>
          </div>
          <div>
            <label className={labelClass}>Time</label>
            <div className={valueBoxClass}>{session.scheduled_time ? formatTime(session.scheduled_time) : "—"}</div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Therapist</label>
            <div className={valueBoxClass}>{session.psychologist_name || "—"}</div>
          </div>
        </div>
      </div>
      {isOwnSession && session.summary && (
        <div className={historyBlockClass}>
          <div className={historyHeadingClass} role="heading" aria-level={2}>Visible to Client</div>
          <div className={`${valueBoxClass} whitespace-pre-wrap`}>{session.summary}</div>
        </div>
      )}
      {parsedReport.main && (
        <div className={historyBlockClass}>
          <div className={historyHeadingClass} role="heading" aria-level={2}>Message to other therapist</div>
          <div className={`${valueBoxClass} whitespace-pre-wrap`}>{parsedReport.main}</div>
        </div>
      )}
      {isOwnSession && parsedReport.clientStatement && (
        <div className={historyBlockClass}>
          <div className={`${historyHeadingClass} text-status-upcoming-text`} role="heading" aria-level={2}>Client Opening Statement</div>
          <div className={`${valueBoxClass} whitespace-pre-wrap`}>{parsedReport.clientStatement}</div>
        </div>
      )}
      {isOwnSession && parsedReport.operations && (
        <div className={historyBlockClass}>
          <div className={`${historyHeadingClass} text-status-needs-marking-text`} role="heading" aria-level={2}>Message to Operations</div>
          <div className={`${valueBoxClass} whitespace-pre-wrap`}>{parsedReport.operations}</div>
        </div>
      )}
      {isOwnSession && parsedReport.attachments && parsedReport.attachments.length > 0 && (
        <div className={historyBlockClass}>
          <div className={historyHeadingClass} role="heading" aria-level={2}>Attachments</div>
          <div className="flex flex-wrap gap-2">
            {parsedReport.attachments.map((att, idx) => {
              const targetUrl = att.url.startsWith('/') ? `${window.location.origin}${att.url}` : att.url;
              return (
                <a key={idx} href={targetUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-separator-border bg-background-full px-3 py-1.5 text-caption-1-medium text-text-secondary transition-colors hover:bg-background-secondary-default hover:text-text-primary">
                  <RiAttachment2 className="size-3.5" aria-hidden />
                  View Attachment {parsedReport.attachments.length > 1 ? idx + 1 : ''}
                </a>
              );
            })}
          </div>
        </div>
      )}
      {hasPrivateNotes && (
        <div className={historyBlockClass}>
          <div className={`${historyHeadingClass} flex items-center gap-1.5 text-status-purple-text`} role="heading" aria-level={2}>
            <RiEyeOffLine className="size-3.5" aria-hidden /> Private notes
          </div>
          {privateUnlocked ? (
            <>
              <div className={`${valueBoxClass} whitespace-pre-wrap`}>{privateNotes}</div>
              <p className="mt-2 text-caption-1-regular text-text-secondary">Visible only to you.</p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 py-6">
              <RiLockLine className="size-6 text-status-purple-text" aria-hidden />
              <p className="text-center text-caption-1-regular text-text-secondary">These notes are locked.</p>
              {hasPassword ? (
                <Button type="button" size="small" leadingIcon={RiLockUnlockLine} onClick={onUnlockClick}>
                  Unlock to view
                </Button>
              ) : (
                <p className="rounded-lg bg-status-needs-marking-bg px-2 py-1 text-caption-1-regular text-status-needs-marking-text">
                  Set your private-notes password first from the sessions header.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PsychologistSessions() {
  const { user } = useAuth();
  const { showError, showSuccess } = useNotification();
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [completingSessions, setCompletingSessions] = useState(new Set());
  const [markingNoShowSessions, setMarkingNoShowSessions] = useState(new Set());
  const [selectedSession, setSelectedSession] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  // Reschedule requests are now handled on the rescheduling page
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [selectedCompleteSession, setSelectedCompleteSession] = useState(null);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [selectedNotesSession, setSelectedNotesSession] = useState(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedScheduleSession, setSelectedScheduleSession] = useState(null);
  const [feedbackToView, setFeedbackToView] = useState(null);
  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming', 'completed', 'cancelled', or 'no_show'
  // Private notes password
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [hasPrivatePassword, setHasPrivatePassword] = useState(null);
  // Unlock state for the inline history view (the notes come from koott-b after the unlock)
  const [historyPrivateUnlocked, setHistoryPrivateUnlocked] = useState(false);
  const [historyPrivateNotes, setHistoryPrivateNotes] = useState(null);
  const [showHistoryUnlock, setShowHistoryUnlock] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRange, setDateRange] = useState(() => istCalendarMonthBounds(new Date()));
  const sessionsPerPage = 8;
  // Client session history (History in 3-dots)
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyClientId, setHistoryClientId] = useState(null);
  const [historyClientName, setHistoryClientName] = useState('');
  const [historySessions, setHistorySessions] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedHistorySession, setSelectedHistorySession] = useState(null);
  // Removed reschedule notification state - notifications are only handled on rescheduling page


  useEffect(() => {
    if (user) {
      loadSessions();
      // Load private-note password status
      psychologistApi.getPrivateNotePasswordStatus()
        .then((r) => setHasPrivatePassword(!!r?.data?.hasPassword))
        .catch(() => setHasPrivatePassword(false));
    }
  }, [user]);

  const refreshPrivatePasswordStatus = async () => {
    try {
      const r = await psychologistApi.getPrivateNotePasswordStatus();
      setHasPrivatePassword(!!r?.data?.hasPassword);
    } catch { /* noop */ }
  };

  // The history's "Unlock to view": the password is checked on the server, then this
  // session's notes are read. A NOTES_LOCKED answer keeps the prompt open.
  const handleHistoryUnlock = async (password) => {
    const r = await unlockPrivateNotes(password, selectedHistorySession?.id);
    if (r.locked) throw new Error(r.message || 'Incorrect password');
    setHistoryPrivateNotes(r.notes);
    setHistoryPrivateUnlocked(true);
    setShowHistoryUnlock(false);
  };

  const lockHistoryNotes = () => {
    setHistoryPrivateUnlocked(false);
    setHistoryPrivateNotes(null);
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, dateRange, activeTab]);

  /** `quiet`: under an open form, whose text and error have to stay. */
  const loadSessions = async (quiet = false) => {
    try {
      if (!quiet) { setIsLoading(true); setError(null); }
      // Request a high limit to ensure we get all sessions including pending ones
      const sessionsData = await psychologistApi.getSessions({ limit: 1000 });
      setSessions(sessionsData.data?.sessions || []);
      // Reset to first page when sessions are reloaded
      if (!quiet) setCurrentPage(1);
    } catch (err) {
      console.error('Error loading sessions:', err);
      if (!quiet) setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  /** Somebody else changed the session meanwhile, so the list shows an old one. */
  const readAgainIfChanged = (err) => { if (err?.code === 'SESSION_CHANGED') loadSessions(true); };

  // Removed loadRescheduleNotifications - notifications are only fetched on rescheduling page

  const handleUpdateSession = async (sessionId, updateData) => {
    try {
      await psychologistApi.updateSession(sessionId, updateData);
      await loadSessions(); // Reload sessions
    } catch (err) {
      console.error('Error updating session:', err);
      showError(`Failed to update session: ${err.message}`, 'Update Error');
      readAgainIfChanged(err);
    }
  };

  // The Complete Session window shows a failure itself and stays open: setting this page's
  // error would put the message in the page's place, and everything typed would be gone.
  const handleCompleteSession = async (sessionId, sessionData) => {
    try {
      setCompletingSessions(prev => new Set(prev).add(sessionId));
      
      // Map the form data from SessionCompletionModal to backend expected format
      const mappedData = {
        summary: sessionData.summary?.trim?.() || '',
        report: sessionData.report?.trim?.() || '',
        // The answers to the form's questions, without the empty ones (story 5.2).
        ...sessionData.answers,
      };
      // Private notes go only when the form had them unlocked (story 11.1): with none,
      // koott-b keeps what it has.
      const privateNotes = sessionData.summary_notes?.trim?.();
      if (privateNotes) mappedData.summary_notes = privateNotes;
      
      // Only the "Message to Team" (report) is required — it's sent to operations.
      // Client summary and therapist notes are optional.
      if (!mappedData.report) {
        throw new Error('Message to Team (report) is required.');
      }
      
      const res = await psychologistApi.completeSession(sessionId, mappedData);
      
      // Show success feedback
      // A detail someone else changed meanwhile stays as they left it (story 5.2): said here,
      // and for longer, as it asks for a look at the client's record.
      const kept = detailsKeptNote(res?.data?.details_kept, { couple: isCoupleSession(selectedCompleteSession) });
      const withKept = (message) => (kept ? `${message} ${kept}` : message);
      setSuccessMessage(withKept('Session finished successfully with summary and notes!'));
      showSuccess(withKept('Session completed successfully!'), undefined, kept ? { duration: 10000 } : undefined);
      setTimeout(() => setSuccessMessage(null), kept ? 10000 : 3000);
      
      // Reload sessions to update the UI. Not awaited: the window closes first, so it is
      // not drawn again, empty, for the session that was just completed.
      loadSessions();
    } catch (err) {
      readAgainIfChanged(err); // the window shows the message itself
      throw err;
    } finally {
      setCompletingSessions(prev => {
        const newSet = new Set(prev);
        newSet.delete(sessionId);
        return newSet;
      });
    }
  };

  const openCompleteSessionModal = (session) => {
    // Only allow finishing for non-completed sessions
    if (session.status === 'completed') {
      setError('This session is already completed');
      showWarning('This session is already completed', 'Session Status');
      return;
    }
    
    setSelectedCompleteSession(session);
    setShowCompleteModal(true);
  };

  const handleMarkAsNoShow = async (sessionId, reason = '') => {
    if (!confirm('Are you sure you want to mark this session as no-show? This action cannot be undone.')) {
      return;
    }

    try {
      setError(null);
      setMarkingNoShowSessions(prev => new Set(prev).add(sessionId));
      
      await psychologistApi.markSessionAsNoShow(sessionId, reason);
      
      showSuccess('Session marked as no-show successfully');
      setSuccessMessage('Session marked as no-show');
      setTimeout(() => setSuccessMessage(null), 3000);
      
      // Reload sessions to update the UI
      await loadSessions();
    } catch (err) {
      console.error('Error marking session as no-show:', err);
      showError(`Failed to mark session as no-show: ${err.message}`, 'No-Show Error');
      readAgainIfChanged(err);
    } finally {
      setMarkingNoShowSessions(prev => {
        const newSet = new Set(prev);
        newSet.delete(sessionId);
        return newSet;
      });
    }
  };

  const openSessionNotesModal = (session) => {
    setSelectedNotesSession(session);
    setShowNotesModal(true);
  };

  const getMeetLink = (session) =>
    session?.google_meet_link || session?.google_meet_join_url || session?.google_meet_start_url || session?.google_calendar_link;

  const handleJoinMeet = (session) => {
    const meetUrl = getMeetLink(session);
    if (!meetUrl) {
      alert('No Google Meet link is available for this session yet.');
      return;
    }
    if (typeof window !== 'undefined') {
      const url = meetUrl.startsWith('http') ? meetUrl : `https://${meetUrl}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };





  // Removed reschedule popup handlers - reschedule requests are now handled on the rescheduling page

  const handleViewDetails = (session) => {
    console.log('Session data for details:', session);
    console.log('Client data:', session.client);
    console.log('User email:', session.client?.user?.email);
    setSelectedSession(session);
    setShowDetailsModal(true);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setSelectedSession(null);
  };

  const openHistory = async (session) => {
    const cid = session.client_id ?? session.client?.id;
    if (!cid) {
      showError('Client not found for this session', 'History');
      return;
    }
    const name = [session.client?.first_name, session.client?.last_name].filter(Boolean).join(' ').trim() || 'Client';
    setHistoryClientId(cid);
    setHistoryClientName(name);
    setHistorySessions([]);
    setSelectedHistorySession(null);
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const res = await psychologistApi.getClientSessionHistory(cid);
      const list = res?.data?.sessions ?? [];
      setHistorySessions(list);
    } catch (err) {
      console.error('Load session history error:', err);
      showError(err.message || 'Failed to load session history', 'History');
      setHistorySessions([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const formatTime = (time) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Kolkata'
    });
  };


  const isAssignedToCurrentPsychologist = (session) => {
    // Regular therapy sessions always have psychologist_id; ensure it matches current user
    if (session.psychologist_id && session.psychologist_id !== user?.id) {
      return false;
    }
    // Assessment sessions that are still unassigned shouldn't appear in the main sessions list
    if ((session.session_type === 'assessment' || session.type === 'assessment') && !session.psychologist_id) {
      return false;
    }
    return true;
  };

  // Exclude free assessment items from psychologist panel
  const excludeFreeAssessment = (s) => s.session_type !== 'free_assessment';
  // Two filter views (consistent with dashboard stats):
  //   • Upcoming / Completed tabs use scheduled_date — "what's happening in this month"
  //   • Cancelled tab uses booking_created_at — cancellation is a booking-level event
  // This matches the rule used across admin/finance/therapist dashboards.
  const dateFilteredSessions = useMemo(() => {
    if (dateRange?.all) return sessions;
    if (!hasDateRangeBounds(dateRange)) return sessions;
    const fromYmd = formatIstCalendarYmd(dateRange.from);
    const toYmd = formatIstCalendarYmd(dateRange.to);
    if (!fromYmd || !toYmd) return sessions;
    const inRange = (ymd) => !!(ymd && ymd >= fromYmd && ymd <= toYmd);
    return sessions.filter((session) => {
      // Cancelled → by booking_created_at; everything else → by scheduled_date
      const ymd = session.status === 'cancelled'
        ? (sessionBookingCreatedIstYmd(session) || (session.scheduled_date ? String(session.scheduled_date).slice(0, 10) : null))
        : (session.scheduled_date ? String(session.scheduled_date).slice(0, 10) : null);
      return inRange(ymd);
    });
  }, [sessions, dateRange]);

  if (isLoading) {
    return (
      <KitPage>
        <PageSpinner label="Loading sessions" />
      </KitPage>
    );
  }

  if (error) {
    return (
      <KitPage>
        <EmptyState icon={RiErrorWarningLine} message={error} />
      </KitPage>
    );
  }

  const allUpcomingSessions = dateFilteredSessions.filter(s => {
    if (!isAssignedToCurrentPsychologist(s)) return false;
    if (!excludeFreeAssessment(s)) return false;
    const status = String(s.status || '').toLowerCase();
    if (CLOSED_SESSION_STATUSES.has(status)) return false;
    return ACTIVE_SESSION_STATUSES.has(status);
  });

  // Sort upcoming sessions by date/time (nearest first)
  const sortedUpcomingSessions = [...allUpcomingSessions].sort((a, b) => {
    // Sessions without scheduled_date/time go to the end
    if (!a.scheduled_date || !a.scheduled_time) return 1;
    if (!b.scheduled_date || !b.scheduled_time) return -1;
    
    const dateA = new Date(`${a.scheduled_date}T${a.scheduled_time}`);
    const dateB = new Date(`${b.scheduled_date}T${b.scheduled_time}`);
    return dateA - dateB; // Ascending order (nearest first)
  });

  const sortByDateDesc = (list) => [...list].sort((a, b) => {
    if (!a.scheduled_date || !a.scheduled_time) return 1;
    if (!b.scheduled_date || !b.scheduled_time) return -1;
    return new Date(`${b.scheduled_date}T${b.scheduled_time}`) - new Date(`${a.scheduled_date}T${a.scheduled_time}`);
  });

  const completedSessions = dateFilteredSessions.filter(s => s.status === 'completed' && excludeFreeAssessment(s) && isAssignedToCurrentPsychologist(s));
  const cancelledSessions = dateFilteredSessions.filter(s => s.status === 'cancelled' && excludeFreeAssessment(s) && isAssignedToCurrentPsychologist(s));
  const noShowSessions = dateFilteredSessions.filter(s => (s.status === 'no_show' || s.status === 'noshow') && excludeFreeAssessment(s) && isAssignedToCurrentPsychologist(s));

  // Keep pastSessions for any legacy references (completed + cancelled + no_show)
  const pastSessions = dateFilteredSessions.filter(s =>
    (s.status === 'completed' || s.status === 'cancelled' || s.status === 'no_show') &&
    excludeFreeAssessment(s) && isAssignedToCurrentPsychologist(s)
  );

  const sortedPastSessions = sortByDateDesc(pastSessions);
  const sortedCompletedSessions = sortByDateDesc(completedSessions);
  const sortedCancelledSessions = sortByDateDesc(cancelledSessions);
  const sortedNoShowSessions = sortByDateDesc(noShowSessions);

  // Filter by search (client name) — after sorted lists are defined
  const filterBySearch = (list) => {
    if (!searchTerm.trim()) return list;
    const q = searchTerm.trim().toLowerCase();
    return list.filter(s => {
      const name = `${s.client?.first_name || ''} ${s.client?.last_name || ''}`.trim().toLowerCase();
      return name.includes(q);
    });
  };
  const filteredUpcoming = filterBySearch(sortedUpcomingSessions);
  const filteredCompleted = filterBySearch(sortedCompletedSessions);
  const filteredCancelled = filterBySearch(sortedCancelledSessions);
  const filteredNoShow = filterBySearch(sortedNoShowSessions);
  const filteredPast = filteredCompleted; // keep for any remaining references

  // Pagination
  const totalUpcomingPages = Math.max(1, Math.ceil(filteredUpcoming.length / sessionsPerPage));
  const totalCompletedPages = Math.max(1, Math.ceil(filteredCompleted.length / sessionsPerPage));
  const totalCancelledPages = Math.max(1, Math.ceil(filteredCancelled.length / sessionsPerPage));
  const totalNoShowPages = Math.max(1, Math.ceil(filteredNoShow.length / sessionsPerPage));

  const upcomingStartIndex = (currentPage - 1) * sessionsPerPage;
  const paginatedUpcomingSessions = filteredUpcoming.slice(upcomingStartIndex, upcomingStartIndex + sessionsPerPage);

  const completedStartIndex = (currentPage - 1) * sessionsPerPage;
  const paginatedCompletedSessions = filteredCompleted.slice(completedStartIndex, completedStartIndex + sessionsPerPage);

  const cancelledStartIndex = (currentPage - 1) * sessionsPerPage;
  const paginatedCancelledSessions = filteredCancelled.slice(cancelledStartIndex, cancelledStartIndex + sessionsPerPage);

  const noShowStartIndex = (currentPage - 1) * sessionsPerPage;
  const paginatedNoShowSessions = filteredNoShow.slice(noShowStartIndex, noShowStartIndex + sessionsPerPage);

  const paginatedPastSessions = paginatedCompletedSessions; // keep for remaining references

  // Get current sessions based on active tab
  const currentSessions = activeTab === 'upcoming'
    ? paginatedUpcomingSessions
    : activeTab === 'cancelled'
      ? paginatedCancelledSessions
      : activeTab === 'no_show'
        ? paginatedNoShowSessions
        : paginatedCompletedSessions;
  const totalPages = activeTab === 'upcoming'
    ? totalUpcomingPages
    : activeTab === 'cancelled'
      ? totalCancelledPages
      : activeTab === 'no_show'
        ? totalNoShowPages
        : totalCompletedPages;
  const totalSessions = activeTab === 'upcoming'
    ? filteredUpcoming.length
    : activeTab === 'cancelled'
      ? filteredCancelled.length
      : activeTab === 'no_show'
        ? filteredNoShow.length
        : filteredCompleted.length;

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage); // Pagination is 1-indexed, like the API
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1); // Reset to first page when switching tabs
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };


  // Add minutes to time string (HH:mm or HH:mm:ss), return HH:mm:ss
  const addMinutesToTime = (timeStr, minutes) => {
    if (!timeStr || typeof timeStr !== 'string') return '00:00:00';
    const part = timeStr.trim().split(' ')[0];
    const [h, m, s] = part.split(':').map((x) => parseInt(x, 10) || 0);
    const totalMins = h * 60 + m + minutes;
    const nh = Math.floor(totalMins / 60) % 24;
    const nm = totalMins % 60;
    return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}:${String(s || 0).padStart(2, '0')}`;
  };

  // Session is ongoing if now is between session start and start + its own length
  const isSessionOngoing = (session) => {
    if (!session?.scheduled_date || !session?.scheduled_time) return false;
    if (session.status === 'completed' || session.status === 'no_show' || session.status === 'noshow') return false;
    const now = new Date();
    const timeOnly = String(session.scheduled_time).trim().split(' ')[0];
    const sessionStart = new Date(`${session.scheduled_date}T${timeOnly}+05:30`);
    const endTime = addMinutesToTime(timeOnly, sessionLength(session).minutes);
    const sessionEnd = new Date(`${session.scheduled_date}T${endTime}+05:30`);
    return sessionStart <= now && now < sessionEnd;
  };

  const getStatusBadge = (session) => {
    const now = new Date();
    const timeStr = session.scheduled_time ? String(session.scheduled_time).trim().split(' ')[0] : '';
    const sessionStart = session.scheduled_date && timeStr ? new Date(`${session.scheduled_date}T${timeStr}+05:30`) : null;
    const sessionEnd = sessionStart && timeStr ? new Date(`${session.scheduled_date}T${addMinutesToTime(timeStr, sessionLength(session).minutes)}+05:30`) : null;
    const isOngoing = isSessionOngoing(session);
    const isTimePassed = sessionEnd ? now >= sessionEnd : (session.scheduled_date && session.scheduled_time && new Date(`${session.scheduled_date}T${session.scheduled_time}`) < now);

    const rawStatus = String(session.status || '').toLowerCase();
    let status = rawStatus;
    let label = session.status;
    if (session.status === 'completed') {
      status = 'completed';
      label = 'Completed';
    } else if (session.status === 'cancelled') {
      status = 'cancelled';
      label = 'Cancelled';
    } else if (session.status === 'no_show' || session.status === 'noshow') {
      status = 'no_show';
      label = 'No Show';
    } else if (session.status === 'rescheduled') {
      status = 'rescheduled';
      label = 'Rescheduled';
    } else if (rawStatus === 'reschedule_requested') {
      status = 'rescheduled';
      label = 'Reschedule Requested';
    } else if (rawStatus === 'confirmed') {
      status = 'booked';
      label = 'Confirmed';
    } else if (rawStatus === 'scheduled' || rawStatus === 'upcoming') {
      status = 'booked';
      label = 'Scheduled';
    } else if (isOngoing) {
      status = 'ongoing';
      label = 'Ongoing';
    } else if ((session.status === 'booked' || session.status === 'pending') && isTimePassed) {
      status = 'pending';
      label = 'Pending';
    } else if (session.status === 'pending') {
      status = 'pending';
      label = 'Pending';
    } else if (session.status === 'booked') {
      status = 'booked';
      label = 'Booked';
    }

    // BoardUI Chip colours
    const colors = {
      completed: 'lime',
      cancelled: 'rose',
      no_show: 'orange',
      rescheduled: 'yellow',
      booked: 'blue',
      pending: 'gray',
      ongoing: 'cyan'
    };
    return { label, color: colors[status] || 'gray' };
  };

  return (
    <KitPage title="Sessions">
      {/* Success / Error */}
      {successMessage && (
        <div role="status" className="flex items-center gap-3 rounded-xl bg-status-completed-bg px-4 py-3 text-body-regular text-status-completed-text">
          <RiCheckboxCircleLine className="size-5 shrink-0" aria-hidden />
          <span>{successMessage}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-status-no-show-bg px-4 py-3 text-body-regular text-status-no-show-text">
          <RiErrorWarningLine className="size-5 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {/* Date range */}
      <Section title="Date range" bodyClassName="flex flex-wrap items-center gap-3">
        <DateRangePicker
          selectedRange={dateRange}
          onSelect={setDateRange}
        />
      </Section>

      {/* Tabs + search. The tab strip scrolls sideways on phones, with its underline. */}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 overflow-x-auto">
          <div className="min-w-max">
            <Tabs selectedKey={activeTab} onSelectionChange={(k) => handleTabChange(String(k))}>
              <TabList aria-label="Sessions">
                <Tab id="upcoming" count={sortedUpcomingSessions.length > 0 ? sortedUpcomingSessions.length : undefined}>Upcoming</Tab>
                <Tab id="completed" count={sortedCompletedSessions.length > 0 ? sortedCompletedSessions.length : undefined}>Completed</Tab>
                <Tab id="cancelled" count={sortedCancelledSessions.length > 0 ? sortedCancelledSessions.length : undefined}>Cancelled</Tab>
                <Tab id="no_show" count={sortedNoShowSessions.length > 0 ? sortedNoShowSessions.length : undefined}>No show</Tab>
              </TabList>
            </Tabs>
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap">
          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={RiKey2Line}
            onClick={() => setShowPasswordModal(true)}
            title={hasPrivatePassword ? "Change or reset private-notes password" : "Set your private-notes password"}
            className={hasPrivatePassword ? '' : 'animate-pulse text-status-needs-marking-text'}
          >
            {hasPrivatePassword ? 'Private Notes Password' : 'Set Notes Password'}
          </Button>
          <div className="relative min-w-0 flex-1 basis-56 lg:w-80 lg:flex-none xl:w-96">
            <RiSearchLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
            <input
              type="text"
              aria-label="Search by client name"
              placeholder="Search by client name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`${FIELD} w-full pl-9`}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className={CARD}>
        <TableScroll>
          <table className={TABLE}>
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Date</th>
                <th scope="col">Time</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentSessions.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    {activeTab === 'upcoming' ? (
                      <EmptyState icon={RiCalendarLine} message="No upcoming sessions. Scheduled sessions will appear here." />
                    ) : activeTab === 'cancelled' ? (
                      <EmptyState icon={RiCloseCircleLine} message="No cancelled sessions. Cancelled sessions for this period will appear here." />
                    ) : activeTab === 'no_show' ? (
                      <EmptyState icon={RiErrorWarningLine} message="No no-show sessions. Sessions marked as no-show will appear here." />
                    ) : (
                      <EmptyState icon={RiCheckboxCircleLine} message="No completed sessions. Completed sessions will appear here." />
                    )}
                  </td>
                </tr>
              ) : (
                currentSessions.map((session) => {
                  const statusBadge = getStatusBadge(session);
                  return (
                    <tr key={session.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700">
                            <RiUserLine className="size-4" aria-hidden />
                          </div>
                          <span className="whitespace-nowrap text-body-medium text-text-primary">
                            {session.client?.first_name} {session.client?.last_name}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {session.scheduled_date ? (
                          formatSessionDate(session.scheduled_date)
                        ) : (session.status === 'pending' && !session.scheduled_date) ? (
                          <span className="text-caption-1-medium text-status-needs-marking-text">Pending</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {session.scheduled_time ? (
                          formatTime(session.scheduled_time)
                        ) : (session.status === 'pending' && !session.scheduled_time) ? (
                          <span className="text-caption-1-medium text-status-needs-marking-text">Pending</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {(() => {
                          if (session.session_type === 'assessment' || session.type === 'assessment') {
                            return <Chip color="purple">Assessment</Chip>;
                          }
                          if (session.session_type === 'discovery') {
                            return <Chip color="cyan">Discovery</Chip>;
                          }
                          const p = session.package || {};
                          const idx = p.session_index ?? session.package_session_number ?? null;
                          const total = p.total_sessions ?? p.session_count ?? session.session_count ?? 0;
                          const isCouple = session.session_type === 'couple' || String(p.package_type || '').toLowerCase().includes('couple');
                          // A package = has a package link, an explicit 'package' type, OR more than one session.
                          const isPackage = !!(session.package_id || session.package || session.session_type === 'package' || Number(total) > 1);
                          // Numbered suffix (e.g. " 2/3") when we know the position + total.
                          const suffix = (Number(total) > 0 && idx != null) ? ` ${idx}/${total}` : (Number(total) > 1 ? ` (${total})` : '');
                          if (isPackage) {
                            const base = isCouple ? 'Couple' : 'Package';
                            // "Couple 2/3" / "Package 1/3"; when the position isn't known: "Couple Package" / "Package".
                            const text = suffix ? `${base}${suffix}` : (isCouple ? 'Couple Package' : 'Package');
                            return <Chip color={isCouple ? 'rose' : 'lime'}>{text}</Chip>;
                          }
                          if (isCouple) {
                            return <Chip color="rose">Couple</Chip>;
                          }
                          return <Chip color="gray">Individual</Chip>;
                        })()}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1">
                          <Chip color={statusBadge.color}>{statusBadge.label}</Chip>
                          {session.status === 'reschedule_requested' && (
                            <span className="text-caption-1-regular text-status-needs-marking-text">Reschedule requested</span>
                          )}
                        </div>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Primary Actions for Upcoming/Ongoing Sessions */}
                          {session.status !== 'completed' && session.status !== 'cancelled' && session.status !== 'no_show' && session.status !== 'noshow' && (
                            <>
                              {getMeetLink(session) && (
                                <Button
                                  size="small"
                                  leadingIcon={RiVideoOnLine}
                                  onClick={() => handleJoinMeet(session)}
                                  title="Join Google Meet"
                                >
                                  Join
                                </Button>
                              )}
                              <Button
                                variant="secondary"
                                size="small"
                                leadingIcon={completingSessions.has(session.id) ? RiLoader4Line : RiCheckDoubleLine}
                                className={completingSessions.has(session.id) ? '[&>svg]:animate-spin' : ''}
                                onClick={() => openCompleteSessionModal(session)}
                                disabled={completingSessions.has(session.id)}
                                title="Mark session as complete"
                              >
                                Finish
                              </Button>
                            </>
                          )}

                          {session.status === 'completed' && (session.feedback || session.rating || session.client_feedback) && (
                            <Button
                              variant="ghost"
                              size="small"
                              iconOnly
                              leadingIcon={RiChat3Line}
                              aria-label="View feedback"
                              title="View feedback"
                              onClick={() => setFeedbackToView(session)}
                            />
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => handleViewDetails(session)} className="cursor-pointer">
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openHistory(session)} className="cursor-pointer">
                                <History className="h-4 w-4 mr-2" />
                                History
                              </DropdownMenuItem>
                              
                              {session.status === 'pending' && (session.session_type === 'assessment' || session.type === 'assessment') && (!session.scheduled_date || !session.scheduled_time) && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => { setSelectedScheduleSession(session); setShowScheduleModal(true); }} className="cursor-pointer">
                                    <Calendar className="h-4 w-4 mr-2" />
                                    Schedule Session
                                  </DropdownMenuItem>
                                </>
                              )}
                              
                              <DropdownMenuSeparator />
                              
                              {session.status !== 'completed' && session.status !== 'cancelled' && session.status !== 'no_show' && session.status !== 'noshow' && (
                                <DropdownMenuItem onClick={() => handleMarkAsNoShow(session.id)} disabled={markingNoShowSessions.has(session.id)} className="cursor-pointer text-status-orange-text">
                                  {markingNoShowSessions.has(session.id) ? (
                                    <span className="flex items-center gap-2">
                                      <span className="h-4 w-4 border-2 border-status-orange-text border-t-transparent rounded-full animate-spin" /> 
                                      Marking...
                                    </span>
                                  ) : (
                                    <>
                                      <XCircle className="h-4 w-4 mr-2" /> 
                                      Mark No Show
                                    </>
                                  )}
                                </DropdownMenuItem>
                              )}
                              
                              {session.status === 'completed' && (
                                <DropdownMenuItem onClick={() => openSessionNotesModal(session)} className="cursor-pointer">
                                  <FileText className="h-4 w-4 mr-2" />
                                  View Notes
                                </DropdownMenuItem>
                              )}
                              
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableScroll>
        {totalSessions > sessionsPerPage && (
          <div className="flex justify-center overflow-x-auto border-t border-separator-border px-4 py-4">
            <Pagination page={currentPage} totalPages={totalPages} onChange={handlePageChange} />
          </div>
        )}
      </div>

      {/* Complete Session Modal */}
      <SessionCompletionModal
        session={selectedCompleteSession}
        isOpen={showCompleteModal}
        onClose={() => {
          setShowCompleteModal(false);
          setSelectedCompleteSession(null);
        }}
        onSubmit={(formData) => handleCompleteSession(selectedCompleteSession?.id, formData)}
        // An assessment session (its own table) has no columns for the answers.
        askQuestions={!isAssessmentSession(selectedCompleteSession)}
        wide
      />

      {/* Session Notes Modal */}
      <SessionNotesModal
        isOpen={showNotesModal}
        onClose={() => {
          setShowNotesModal(false);
          setSelectedNotesSession(null);
        }}
        session={selectedNotesSession}
      />

      {/* Schedule Assessment Session Modal */}
      <ScheduleAssessmentSessionModal
        isOpen={showScheduleModal}
        onClose={() => {
          setShowScheduleModal(false);
          setSelectedScheduleSession(null);
        }}
        session={selectedScheduleSession}
        onScheduleSuccess={() => {
          loadSessions(); // Reload sessions after scheduling
        }}
      />

      {/* Client Session History Modal (list + detail) */}
      {historyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="session-history-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-background-full shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-separator-border bg-background-full px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700">
                  <RiHistoryLine className="size-4" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h2 id="session-history-title" className="text-body-semibold text-text-primary">
                    {selectedHistorySession ? 'Session details' : 'Session history'}
                  </h2>
                  <p className="truncate text-caption-1-regular text-text-secondary">{historyClientName}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {selectedHistorySession && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="small"
                    onClick={() => setSelectedHistorySession(null)}
                  >
                    Back
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  iconOnly
                  leadingIcon={RiCloseLine}
                  aria-label="Close"
                  onClick={() => {
                    setHistoryModalOpen(false);
                    setHistoryClientId(null);
                    setHistoryClientName('');
                    setHistorySessions([]);
                    setSelectedHistorySession(null);
                    lockHistoryNotes();
                  }}
                />
              </div>
            </div>
            <div className="p-5">
              {selectedHistorySession ? (
                <SessionHistoryDetailView
                  session={selectedHistorySession}
                  currentPsychologistId={user?.id}
                  formatTime={formatTime}
                  formatDate={formatDate}
                  privateUnlocked={historyPrivateUnlocked}
                  privateNotes={historyPrivateNotes}
                  hasPassword={hasPrivatePassword}
                  onUnlockClick={() => setShowHistoryUnlock(true)}
                />
              ) : historyLoading ? (
                <PageSpinner label="Loading session history" className="py-12" />
              ) : historySessions.length === 0 ? (
                <EmptyState icon={RiFileTextLine} message="No completed sessions. Past finished sessions for this client will appear here." />
              ) : (
                <ul className="flex flex-col gap-2">
                  {historySessions.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-separator-border p-3 sm:p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-50 text-accent-700">
                          <RiCalendarLine className="size-4" aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-body-medium text-text-primary">
                            {formatSessionDate(s.scheduled_date)} at {s.scheduled_time ? formatTime(s.scheduled_time) : '—'}
                          </p>
                          <p className="text-caption-1-regular text-text-secondary">with {s.psychologist_name || 'Psychologist'}</p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="small"
                        className="shrink-0"
                        onClick={() => { setSelectedHistorySession(s); lockHistoryNotes(); }}
                      >
                        View
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History private notes: the password prompt */}
      <PrivateNotesUnlockPrompt
        open={historyModalOpen && showHistoryUnlock}
        onCancel={() => setShowHistoryUnlock(false)}
        onUnlock={handleHistoryUnlock}
      />

      {/* Feedback Modal */}
      {feedbackToView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="session-feedback-title" className="w-full max-w-lg rounded-xl bg-background-full shadow-xl">
            <div className="flex items-center justify-between border-b border-separator-border px-5 py-4">
              <h2 id="session-feedback-title" className="text-body-semibold text-text-primary">Client Feedback</h2>
              <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={() => setFeedbackToView(null)} />
            </div>
            <div className="flex flex-col gap-3 px-5 py-4">
              {feedbackToView.rating && (
                <div className="flex flex-col gap-1">
                  <p className={LABEL}>Rating</p>
                  <p className="text-body-regular text-text-primary">
                    {feedbackToView.rating} out of 5 stars
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-1">
                <p className={LABEL}>Submitted Feedback</p>
                <p className="whitespace-pre-line text-body-regular text-text-primary">
                  {feedbackToView.feedback || 'No feedback provided.'}
                </p>
              </div>
            </div>
            <div className="flex justify-end border-t border-separator-border px-5 py-4">
              <Button variant="secondary" onClick={() => setFeedbackToView(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Session Details Modal */}
      <SessionDetailsModal
        session={selectedSession}
        isOpen={showDetailsModal}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedSession(null);
        }}
        isPsychologist={true}
      />

      {/* Private Note Password Modal */}
      <PrivateNotePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSuccess={() => {
          setShowPasswordModal(false);
          setHasPrivatePassword(true);
        }}
      />

      {/* Reschedule requests are now handled on the rescheduling page */}
    </KitPage>
  );
}
