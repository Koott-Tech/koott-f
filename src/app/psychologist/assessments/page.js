"use client";
import { useState, useEffect } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { psychologistApi } from "@/lib/api/staff";
import {
  Calendar,
  Trash2,
  Eye,
  CheckCircle2
} from "lucide-react";
import {
  RiCalendarLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiFolderOpenLine,
  RiMore2Fill,
  RiPhoneLine,
  RiTimeLine,
} from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { Chip } from "@/components/board/base/badges/chip";
import { EmptyState } from "@/components/admin/kit";
import { CARD, KitPage, PageSpinner } from "@/components/admin/kit/pageUi";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin/kit/RowMenu";
import SessionCompletionModal from "../../../components/staff/SessionCompletionModal";
import SessionDetailsModal from "../../../components/staff/SessionDetailsModal";
import ScheduleAssessmentSessionModal from "../../../components/staff/ScheduleAssessmentSessionModal";
import { useNotification } from "../../../contexts/NotificationContext";
import { loadAllPages } from '@/lib/loadAllPages';

export default function PsychologistAssessments() {
  const { user } = useAuth();
  const { showError, showSuccess } = useNotification();
  const [assessments, setAssessments] = useState([]);
  const [assessmentProgress, setAssessmentProgress] = useState({}); // { assessmentId: { completed: 1, total: 3, pending: [session1, session2] } }
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [completingSessions, setCompletingSessions] = useState(new Set());
  const [selectedSession, setSelectedSession] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [selectedCompleteSession, setSelectedCompleteSession] = useState(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedScheduleSession, setSelectedScheduleSession] = useState(null);

  const getPackageKey = (session) => {
    if (!session) return "";
    const { package_id, assessment_id, client_id, payment_id } = session;

    if (package_id) return `pkg_${package_id}`;
    if (payment_id) return `${assessment_id}_${payment_id}`;
    if (client_id) return `${assessment_id}_${client_id}`;

    return `${assessment_id || "assessment"}_${session.id}`;
  };

  const renderProgressBadge = (session) => {
    const packageKey = getPackageKey(session);
    const progress = assessmentProgress[packageKey];
    if (!progress) return null;
    return (
      <Chip color="lime">
        {progress.completed}/{progress.total} sessions
      </Chip>
    );
  };

  const hasPendingForNext = (session) => {
    if (session.status !== 'completed' || !session?.psychologist_id || !user?.id) return false;

    const packageKey = getPackageKey(session);
    const progress = assessmentProgress[packageKey];
    if (!progress || !Array.isArray(progress.allSessions) || progress.allSessions.length === 0) {
      return false;
    }

    // Only the psychologist who owned the completed session can move the flow forward
    if (String(session.psychologist_id) !== String(user.id)) {
      return false;
    }

    const sessionsOrdered = [...progress.allSessions];
    const currentIndex = sessionsOrdered.findIndex((s) => s.id === session.id);
    if (currentIndex === -1) return false;

    const nextSessions = sessionsOrdered.slice(currentIndex + 1);
    if (nextSessions.length === 0) return false;

    // If any later session is already scheduled (has date & time), this session shouldn't show "Book Next Session"
    const hasFutureScheduled = nextSessions.some(
      (s) => s.scheduled_date && s.scheduled_time
    );
    if (hasFutureScheduled) return false;

    // Allow booking next only when there's an actual pending session waiting to be scheduled
    const hasPendingToSchedule = nextSessions.some(
      (s) => s.status === 'pending' && (!s.scheduled_date || !s.scheduled_time)
    );

    return hasPendingToSchedule;
  };

  useEffect(() => {
    if (user) {
      loadAssessments();
    }
  }, [user]);

  /** `quiet`: under an open form, whose text has to stay. */
  const loadAssessments = async (quiet = false) => {
    try {
      if (!quiet) { setIsLoading(true); setError(null); }
      const allSessions = await loadAllPages((page, limit) => psychologistApi.getSessions({ page, limit }), { rowsOf: (data) => data.sessions || [], limit: 1000 });

      const assessmentSessionsAll = allSessions.filter(s => 
        s.session_type === 'assessment' || s.type === 'assessment'
      );

      const packages = new Map();
      assessmentSessionsAll.forEach(session => {
        if (!session.assessment_id || !session.client_id) return;
        const packageKey = getPackageKey(session);
        if (!packageKey) return;
        if (!packages.has(packageKey)) packages.set(packageKey, []);
        packages.get(packageKey).push(session);
      });

      const TOTAL_SESSIONS_PER_PACKAGE = 3;
      const visibleAssessmentSessions = [];
      const progressMap = {};

      packages.forEach((sessionsInPackage, packageKey) => {
        if (!sessionsInPackage.length) return;

        const sortedByNumber = [...sessionsInPackage].sort((a, b) => {
          const numA = typeof a.session_number === 'number' ? a.session_number : 99;
          const numB = typeof b.session_number === 'number' ? b.session_number : 99;
          if (numA !== numB) return numA - numB;
          const dateA = a.scheduled_date ? new Date(a.scheduled_date) : new Date(0);
          const dateB = b.scheduled_date ? new Date(b.scheduled_date) : new Date(0);
          return dateA - dateB;
        });

        const ownerSession = [...sortedByNumber]
          .reverse()
          .find(s => s.psychologist_id);

        const ownerPsychId = ownerSession?.psychologist_id || null;
        const isOwner = ownerPsychId === user.id;
        const hasAssignedToDoc = sortedByNumber.some(s => s.psychologist_id === user.id);

        if (!isOwner && !hasAssignedToDoc) {
          return;
        }

        let sessionsForDoc = sortedByNumber.filter(s => s.psychologist_id === user.id);

        // If no sessions directly assigned to the current psychologist but they are the owner,
        // fall back to showing only their most recent assigned session (if any) to preserve context.
        if (sessionsForDoc.length === 0 && isOwner) {
          const latestOwnedSession = [...sortedByNumber]
            .reverse()
            .find(s => s.psychologist_id === user.id);
          if (latestOwnedSession) {
            sessionsForDoc = [latestOwnedSession];
          }
        }

        visibleAssessmentSessions.push(...sessionsForDoc);

        const completedCount = sortedByNumber.filter(s => s.status === 'completed').length;
        const pendingForOwner = isOwner
          ? sortedByNumber.filter(s => s.status === 'pending' && (!s.scheduled_date || !s.scheduled_time))
          : [];

        const sample = sortedByNumber[0];
        progressMap[packageKey] = {
          completed: completedCount,
          total: TOTAL_SESSIONS_PER_PACKAGE,
          pending: pendingForOwner,
          allSessions: sortedByNumber,
          assessment_id: sample.assessment_id,
          client_id: sample.client_id,
          payment_id: sample.payment_id,
          owner_psychologist_id: ownerPsychId
        };
      });

      const sortedAssessments = visibleAssessmentSessions.sort((a, b) => {
        const dateA = a.scheduled_date ? new Date(a.scheduled_date) : new Date(0);
        const dateB = b.scheduled_date ? new Date(b.scheduled_date) : new Date(0);
        return dateB - dateA;
      });

      setAssessments(sortedAssessments);
      setAssessmentProgress(progressMap);
    } catch (err) {
      console.error('Error loading assessments:', err);
      if (!quiet) setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteSession = async (sessionId, sessionData) => {
    try {
      setError(null);
      setCompletingSessions(prev => new Set(prev).add(sessionId));
      
      const mappedData = {
        summary: sessionData.summary?.trim?.() || '',
        report: sessionData.report?.trim?.() || '',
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
      
      await psychologistApi.completeSession(sessionId, mappedData);
      showSuccess('Assessment session completed successfully!');
      
      await loadAssessments();
      setShowCompleteModal(false);
      setSelectedCompleteSession(null);
    } catch (err) {
      console.error('Error completing session:', err);
      // Not setError: it takes the page's place, and with it the form and what was typed in it.
      showError(`Failed to complete session: ${err.message}`, 'Completion Error');
      if (err?.code === 'SESSION_CHANGED') loadAssessments(true);
      throw err;
    } finally {
      setCompletingSessions(prev => {
        const newSet = new Set(prev);
        newSet.delete(sessionId);
        return newSet;
      });
    }
  };

  const handleScheduleSuccess = async () => {
    await loadAssessments();
    showSuccess('Assessment session scheduled successfully!');
  };

  const handleDeleteAssessmentSession = async (session) => {
    try {
      if (!confirm('Are you sure you want to delete this assessment session?')) return;
      await psychologistApi.deleteAssessmentSession(session.id);
      await loadAssessments();
      showSuccess('Assessment session deleted successfully');
    } catch (err) {
      console.error('Error deleting assessment session:', err);
      setError(err.message);
      showError(`Failed to delete assessment session: ${err.message}`, 'Delete Error');
    }
  };

  const openScheduleModal = (session) => {
    const packageKey = getPackageKey(session);
    const progress = assessmentProgress[packageKey];
    
    // Find the next pending session to schedule
    if (progress && progress.pending.length > 0) {
      // Sort pending sessions by created_at to get the next one
      const sortedPending = [...progress.pending].sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at) : new Date(0);
        const dateB = b.created_at ? new Date(b.created_at) : new Date(0);
        return dateA - dateB;
      });
      
      setSelectedScheduleSession(sortedPending[0]);
      setShowScheduleModal(true);
    } else {
      showError('No pending sessions to schedule', 'Schedule Error');
    }
  };

  const openCompleteSessionModal = (session) => {
    if (session.status === 'completed') {
      showError('This session is already completed', 'Session Status');
      return;
    }
    
    setSelectedCompleteSession(session);
    setShowCompleteModal(true);
  };

  const handleViewDetails = (session) => {
    setSelectedSession(session);
    setShowDetailsModal(true);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setSelectedSession(null);
  };

  const formatTime = (time) => {
    if (!time) return 'Not scheduled';
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not scheduled';
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getStatusBadge = (status) => {
    // BoardUI Chip colours
    const statusConfig = {
      booked: { color: 'blue', label: 'Booked' },
      pending: { color: 'orange', label: 'Pending' },
      completed: { color: 'lime', label: 'Completed' },
      reserved: { color: 'yellow', label: 'Reserved' }
    };
    
    const config = statusConfig[status] || { color: 'gray', label: status };
    return (
      <Chip color={config.color}>
        {config.label}
      </Chip>
    );
  };

  if (isLoading) {
    return (
      <KitPage>
        <PageSpinner label="Loading assessments" />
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

  // Upcoming assessments: booked/reserved sessions OR completed sessions that have pending sessions
  const upcomingAssessments = assessments.filter(a => {
    if (a.status === 'booked' || a.status === 'reserved') return true;
    // Also include completed sessions if there are pending sessions to schedule
    if (a.status === 'completed') {
      const progress = assessmentProgress[getPackageKey(a)];
      return progress && progress.pending.length > 0;
    }
    return false;
  });
  
  // Completed assessments: all 3 sessions are completed (no pending sessions)
  const completedAssessments = assessments.filter(a => {
    if (a.status !== 'completed') return false;
    const progress = assessmentProgress[getPackageKey(a)];
    // Show as completed only if all 3 sessions are completed (no pending sessions)
    return progress && progress.completed === 3 && progress.pending.length === 0;
  });

  // One assessment row: client, badges, title, date and time. `menu` is the row's action menu.
  const renderAssessmentRow = (session, { icon: Icon, iconClassName, showPhone, menu }) => (
    <li key={session.id} className="flex flex-col items-start justify-between gap-3 px-4 py-4 sm:flex-row">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-full ${iconClassName}`}>
          <Icon className="size-5" aria-hidden />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-body-medium text-text-primary">
              {session.client?.first_name} {session.client?.last_name}
            </p>
            {getStatusBadge(session.status)}
            <Chip color="purple">Assessment</Chip>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-body-regular text-text-secondary">
              {session.assessment_title || session.assessment?.hero_title || 'Assessment'}
            </p>
            {renderProgressBadge(session)}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-secondary">
            <span className="flex items-center gap-1">
              <RiCalendarLine className="size-4" aria-hidden />
              {formatDate(session.scheduled_date)}
            </span>
            <span className="flex items-center gap-1">
              <RiTimeLine className="size-4" aria-hidden />
              {formatTime(session.scheduled_time)}
            </span>
            {showPhone && session.client?.phone_number && (
              <span className="flex items-center gap-1">
                <RiPhoneLine className="size-4" aria-hidden />
                {session.client.phone_number}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-start">{menu}</div>
    </li>
  );

  const menuTrigger = (
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="small" iconOnly leadingIcon={RiMore2Fill} aria-label="More actions" />
    </DropdownMenuTrigger>
  );

  return (
    <KitPage title="Assessments">
      {/* Upcoming Assessments */}
      {upcomingAssessments.length > 0 && (
        <section aria-labelledby="upcoming-assessments-title" className={CARD}>
          <h2 id="upcoming-assessments-title" className="border-b border-separator-border px-4 py-3 text-body-semibold text-text-primary">
            Upcoming Assessments ({upcomingAssessments.length})
          </h2>
          <ul className="divide-y divide-separator-border">
            {upcomingAssessments.map((session) => renderAssessmentRow(session, {
              icon: RiFolderOpenLine,
              iconClassName: 'bg-status-purple-background text-status-purple-text',
              showPhone: true,
              menu: (
                <DropdownMenu>
                  {menuTrigger}
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => handleViewDetails(session)} className="cursor-pointer">
                      <Eye className="h-4 w-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    {session.status !== 'completed' && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={() => openCompleteSessionModal(session)}
                          disabled={completingSessions.has(session.id)}
                          className="cursor-pointer"
                        >
                          {completingSessions.has(session.id) ? (
                            <>
                              <div className="h-4 w-4 mr-2 border-2 border-separator-border-strong border-t-transparent rounded-full animate-spin" />
                              Completing...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-4 w-4 mr-2" />
                              Complete Session
                            </>
                          )}
                        </DropdownMenuItem>
                      </>
                    )}
                    {/* Show "Book Next Session" button ONLY if this session is completed AND there are pending sessions */}
                    {hasPendingForNext(session) && (
                      <>
                        <DropdownMenuItem 
                          onClick={() => openScheduleModal(session)} 
                          className="cursor-pointer"
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          Book Next Session
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    <DropdownMenuItem 
                      onClick={() => handleDeleteAssessmentSession(session)} 
                      className="cursor-pointer text-text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
            }))}
          </ul>
        </section>
      )}

      {/* Completed Assessments */}
      {completedAssessments.length > 0 && (
        <section aria-labelledby="completed-assessments-title" className={CARD}>
          <h2 id="completed-assessments-title" className="border-b border-separator-border px-4 py-3 text-body-semibold text-text-primary">
            Completed Assessments ({completedAssessments.length})
          </h2>
          <ul className="divide-y divide-separator-border">
            {completedAssessments.map((session) => renderAssessmentRow(session, {
              icon: RiCheckboxCircleLine,
              iconClassName: 'bg-background-tertiary-default text-text-secondary',
              showPhone: false,
              menu: (
                <DropdownMenu>
                  {menuTrigger}
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => handleViewDetails(session)} className="cursor-pointer">
                      <Eye className="h-4 w-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    {/* Show "Book Next Session" button ONLY if this session is completed AND there are pending sessions */}
                    {hasPendingForNext(session) && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={() => openScheduleModal(session)} 
                          className="cursor-pointer"
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          Book Next Session
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
            }))}
          </ul>
        </section>
      )}

      {/* Empty State */}
      {assessments.length === 0 && (
        <div className={CARD}>
          <EmptyState icon={RiFolderOpenLine} message="No assessment sessions. You don't have any assessment sessions yet." />
        </div>
      )}

      {/* Modals */}
      {showCompleteModal && selectedCompleteSession && (
        <SessionCompletionModal
          isOpen={showCompleteModal}
          onClose={() => {
            setShowCompleteModal(false);
            setSelectedCompleteSession(null);
          }}
          session={selectedCompleteSession}
          onSubmit={async (formData) => {
            await handleCompleteSession(selectedCompleteSession.id, formData);
          }}
        />
      )}

      {showDetailsModal && selectedSession && (
        <SessionDetailsModal
          isOpen={showDetailsModal}
          onClose={closeDetailsModal}
          session={selectedSession}
        />
      )}

      {showScheduleModal && selectedScheduleSession && (
        <ScheduleAssessmentSessionModal
          isOpen={showScheduleModal}
          onClose={() => {
            setShowScheduleModal(false);
            setSelectedScheduleSession(null);
          }}
          session={selectedScheduleSession}
          onScheduleSuccess={handleScheduleSuccess}
        />
      )}
    </KitPage>
  );
}

