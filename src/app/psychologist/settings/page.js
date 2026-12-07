"use client";
import { useState, useEffect } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { psychologistApi } from "../../../lib/backendApi";
import TherapistTimeBlocking from "../../../components/TherapistTimeBlocking";
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCalendarCloseLine,
  RiCalendarLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiLoader4Line,
  RiMapPinLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { Chip } from "@/components/board/base/badges/chip";
import { EmptyState } from "@/components/admin/kit";
import { CARD, KitPage } from "@/components/admin/kit/pageUi";

export default function PsychologistSettings() {
  const { user, token } = useAuth();
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  // Google Calendar states
  const [isCalendarConnected, setIsCalendarConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [calendarError, setCalendarError] = useState(null);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Whether Google Calendar is connected drives the rest of this page, so it is
  // checked as soon as there is a signed-in therapist to check it for.
  useEffect(() => {
    if (user) checkCalendarStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const checkCalendarStatus = async () => {
    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';
      const url = backendUrl.endsWith('/api') 
        ? `${backendUrl}/psychologists/google-calendar/status`
        : `${backendUrl}/api/psychologists/google-calendar/status`;
        
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setIsCalendarConnected(data.connected || false);
        setLastSyncTime(data.lastSync ? new Date(data.lastSync) : null);
        
        // Fetch calendar events if connected
        if (data.connected) {
          fetchCalendarEvents();
        }
      }
    } catch (error) {
      console.error('Error checking calendar status:', error);
    }
  };
  
  const fetchCalendarEvents = async () => {
    try {
      setIsLoadingEvents(true);
      
      // Fetch next 60 days of events
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 60);
      
      // 1. Fetch Google Calendar events (ALL events from their Gmail calendar)
      let googleEvents = [];
      try {
        const googleData = await psychologistApi.getGoogleCalendarEvents({
          timeMin: startDate.toISOString(),
          timeMax: endDate.toISOString()
        });
        
        if (googleData.success) {
          googleEvents = (googleData.events || []).map(event => ({
            ...event,
            source: 'google_calendar',
            isExternal: true
          }));
        }
      } catch (error) {
        console.error('Error fetching Google events:', error);
      }
      
      // 2. Fetch Koott sessions (your platform bookings)
      let koottEvents = [];
      try {
        const sessionsData = await psychologistApi.getSessions();
        const sessions = sessionsData.data?.sessions || sessionsData.data || [];
        
        console.log('🔍 Raw sessions data:', sessions);
        
        // Convert sessions to calendar event format
        koottEvents = sessions
          .filter(session => session.status !== 'cancelled')
          .map(session => {
            // Parse time to add 1 hour for end time
            const [hours, minutes] = session.scheduled_time.split(':');
            const startDateTime = new Date(`${session.scheduled_date}T${session.scheduled_time}`);
            const endDateTime = new Date(startDateTime);
            endDateTime.setHours(endDateTime.getHours() + 1);
            
            return {
              summary: `Koott - ${session.client_name || 'Client'}`,
              start: {
                dateTime: `${session.scheduled_date}T${session.scheduled_time}`
              },
              end: {
                dateTime: endDateTime.toISOString()
              },
              description: `Status: ${session.status}${session.meeting_link ? '\n📹 Online Session' : ''}`,
              source: 'koott',
              isExternal: false,
              sessionId: session.id,
              status: session.status,
              clientName: session.client_name
            };
          });
      } catch (error) {
        console.error('Error fetching Koott sessions:', error);
      }
      
      // Combine both sources
      const allEvents = [...googleEvents, ...koottEvents];
      setCalendarEvents(allEvents);
      
      console.log('📅 Calendar Events Loaded:', {
        googleEvents: googleEvents.length,
        koottEvents: koottEvents.length,
        total: allEvents.length,
        sample: allEvents.slice(0, 2)
      });
      
    } catch (error) {
      console.error('Error fetching calendar events:', error);
    } finally {
      setIsLoadingEvents(false);
    }
  };
  
  // The Google sign-in URL comes from the backend, built with the same OAuth client
  // that later exchanges the code (/google-calendar/connect). Building it here with
  // NEXT_PUBLIC_GOOGLE_CLIENT_ID broke the flow: that client is a different Google
  // project (Google reports it deleted) and NEXT_PUBLIC_GOOGLE_REDIRECT_URI points at
  // the site-login callback, not /auth/google-calendar/callback.
  const handleConnectGoogleCalendar = async () => {
    setCalendarError(null);
    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';
      const base = backendUrl.endsWith('/api') ? backendUrl : `${backendUrl}/api`;
      const redirectUri = `${window.location.origin}/auth/google-calendar/callback`;
      const response = await fetch(
        `${base}/psychologists/google-calendar/auth-url?redirect_uri=${encodeURIComponent(redirectUri)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.data?.url) {
        setCalendarError(data?.message || 'Google Calendar integration is not configured. Please contact support.');
        return;
      }
      window.location.href = data.data.url;
    } catch (error) {
      console.error('Google Calendar connect failed:', error);
      setCalendarError('Could not start the Google Calendar connection. Please try again.');
    }
  };
  
  const handleDisconnectGoogleCalendar = async () => {
    try {
      setIsSyncing(true);
      setCalendarError(null);
      
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';
      const url = backendUrl.endsWith('/api') 
        ? `${backendUrl}/psychologists/google-calendar/disconnect`
        : `${backendUrl}/api/psychologists/google-calendar/disconnect`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        setIsCalendarConnected(false);
        setLastSyncTime(null);
        setSuccess('Google Calendar disconnected successfully');
      } else {
        const data = await response.json();
        setCalendarError(data.message || 'Failed to disconnect calendar');
      }
    } catch (error) {
      console.error('Error disconnecting calendar:', error);
      setCalendarError('Failed to disconnect Google Calendar');
    } finally {
      setIsSyncing(false);
    }
  };
  
  const handleSyncNow = async () => {
    try {
      setIsSyncing(true);
      setCalendarError(null);
      
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5001/api';
      const url = backendUrl.endsWith('/api') 
        ? `${backendUrl}/availability-controller/sync-google-calendar`
        : `${backendUrl}/api/availability-controller/sync-google-calendar`;
      
      // Set date range for sync (next 30 days)
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 30);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          psychologist_id: user.id,
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0]
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        setLastSyncTime(new Date());
        setSuccess(`Synced successfully! Processed ${data.data?.blockedSlots?.length || 0} external bookings.`);
        // Refresh calendar events after sync
        fetchCalendarEvents();
      } else {
        const data = await response.json();
        setCalendarError(data.message || 'Failed to sync calendar');
      }
    } catch (error) {
      console.error('Error syncing calendar:', error);
      setCalendarError('Failed to sync with Google Calendar');
    } finally {
      setIsSyncing(false);
    }
  };
  
  const formatEventTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };
  
  const getEventColor = (summary, source) => {
    // Koott events are always green
    // Theme tokens (BoardUI status colours)
    if (source === 'koott') {
      return 'bg-status-completed-bg text-status-completed-text';
    }
    
    // External events colored by type
    const lower = summary?.toLowerCase() || '';
    if (lower.includes('betterhelp') || lower.includes('therapy') || lower.includes('session')) {
      return 'bg-status-purple-background text-status-purple-text';
    }
    if (lower.includes('talkspace') || lower.includes('counseling')) {
      return 'bg-accent-50 text-accent-700';
    }
    if (lower.includes('meeting') || lower.includes('call')) {
      return 'bg-status-orange-background text-status-orange-text';
    }
    return 'bg-background-tertiary-default text-text-primary';
  };
  
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();
    
    return { daysInMonth, startingDayOfWeek, year, month };
  };
  
  const getEventsForDate = (date) => {
    const toYmdLocal = (d) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    const dateStr = toYmdLocal(date);
    return calendarEvents.filter(event => {
      const startStr = event.start?.dateTime || event.start?.date;
      if (!startStr) return false;
      const evDateStr = toYmdLocal(new Date(startStr));
      return evDateStr === dateStr;
    });
  };
  
  const navigateMonth = (direction) => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + direction);
    setCurrentMonth(newMonth);
  };

  if (!user) {
    return (
      <KitPage>
        <EmptyState icon={RiErrorWarningLine} message="User not found" />
      </KitPage>
    );
  }

  return (
    <KitPage title="Calendar & Availability" maxWidth="max-w-5xl">
      {/* Google Calendar Integration */}
      <section aria-labelledby="google-calendar-title" className={CARD}>
        <h2 id="google-calendar-title" className="flex items-center gap-2 border-b border-separator-border px-4 py-3 text-body-semibold text-text-primary sm:px-6">
          <RiCalendarLine className="size-5 text-foreground-icon-secondary" aria-hidden />
          Google Calendar
        </h2>
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
          <div className="flex flex-col gap-4">
            {!isCalendarConnected && (
              <p className="text-body-regular text-text-secondary">Busy times in your Google Calendar are blocked on Koott.</p>
            )}

            {isCalendarConnected ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 text-body-medium text-status-completed-text">
                  <RiCheckboxCircleLine className="size-5" aria-hidden />
                  Google Calendar Connected
                </div>

                {lastSyncTime && (
                  <p className="text-caption-1-regular text-text-secondary">
                    Last synced: {lastSyncTime.toLocaleString()}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    leadingIcon={isSyncing ? RiLoader4Line : RiRefreshLine}
                    className={isSyncing ? '[&>svg]:animate-spin' : ''}
                    onClick={handleSyncNow}
                    disabled={isSyncing}
                  >
                    {isSyncing ? 'Syncing...' : 'Sync Now'}
                  </Button>

                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleDisconnectGoogleCalendar}
                    disabled={isSyncing}
                  >
                    Disconnect Calendar
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <Button
                  type="button"
                  leadingIcon={RiCalendarLine}
                  onClick={handleConnectGoogleCalendar}
                >
                  Connect Google Calendar
                </Button>
              </div>
            )}

            {calendarError && (
              <div role="alert" className="rounded-lg bg-status-no-show-bg px-3 py-2 text-body-regular text-status-no-show-text">
                {calendarError}
              </div>
            )}
          </div>

          {/* Calendar Events Display */}
          {isCalendarConnected && (
            <div className="flex flex-col gap-4">
              {/* Month Calendar View */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-body-semibold text-text-primary">Your calendar</p>
                  <Button
                    variant="ghost"
                    size="small"
                    leadingIcon={isLoadingEvents ? RiLoader4Line : RiRefreshLine}
                    className={isLoadingEvents ? '[&>svg]:animate-spin' : ''}
                    onClick={fetchCalendarEvents}
                    disabled={isLoadingEvents}
                  >
                    {isLoadingEvents ? 'Loading...' : 'Refresh'}
                  </Button>
                </div>

                {/* Calendar Header */}
                <div className="mx-auto w-full max-w-2xl rounded-xl border border-separator-border p-2 sm:p-3">
                  <div className="mb-2 flex items-center justify-between sm:mb-3">
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowLeftSLine} aria-label="Previous month" onClick={() => navigateMonth(-1)} />
                    <p className="text-body-semibold text-text-primary">
                      {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </p>
                    <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowRightSLine} aria-label="Next month" onClick={() => navigateMonth(1)} />
                  </div>

                  {/* Calendar Grid */}
                  <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <div key={day} className="py-1 text-center text-caption-2-regular text-text-secondary sm:py-1.5 sm:text-caption-1-medium">
                        {day}
                      </div>
                    ))}

                    {(() => {
                      const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentMonth);
                      const days = [];

                      // Empty cells before first day
                      for (let i = 0; i < startingDayOfWeek; i++) {
                        days.push(
                          <div key={`empty-${i}`} className="aspect-square"></div>
                        );
                      }

                      // Days of month
                      for (let day = 1; day <= daysInMonth; day++) {
                        const date = new Date(year, month, day);
                        const eventsForDay = getEventsForDate(date);
                        const isToday = date.toDateString() === new Date().toDateString();
                        const isSelected = date.toDateString() === selectedDate.toDateString();

                        days.push(
                          <button
                            key={day}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedDate(date)}
                            className={`aspect-square rounded-lg text-caption-2-regular text-text-primary transition-colors sm:text-caption-1-regular ${
                              isToday ? 'bg-accent-50 font-semibold' : ''
                            } ${
                              isSelected ? 'ring-1 ring-inset ring-accent-700 sm:ring-2' : ''
                            } ${
                              eventsForDay.length > 0 ? 'bg-status-no-show-bg hover:bg-status-rose-background' : 'hover:bg-background-secondary-default'
                            }`}
                          >
                            <div className="flex h-full flex-col items-center justify-center">
                              <span className={eventsForDay.length > 0 ? 'font-semibold text-status-no-show-text' : ''}>{day}</span>
                              {eventsForDay.length > 0 && (
                                <div className="mt-0.5 flex gap-0.5">
                                  {eventsForDay.slice(0, 3).map((_, i) => (
                                    <div key={i} className="size-0.5 rounded-full bg-status-no-show-dot sm:size-1"></div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      }

                      return days;
                    })()}
                  </div>
                </div>
              </div>

              {/* Selected Date Events */}
              <div className="flex flex-col gap-3 rounded-xl border border-separator-border p-4">
                <p className="text-body-semibold text-text-primary">
                  Events for {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                </p>

                {(() => {
                  const dayEvents = getEventsForDate(selectedDate);
                  return dayEvents.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {dayEvents.map((event, index) => (
                        <div
                          key={index}
                          className={`rounded-lg p-3 ${getEventColor(event.summary, event.source)}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="break-words text-body-medium">{event.summary || 'Untitled Event'}</p>
                              <p className="mt-1 text-caption-1-regular opacity-80">
                                {new Date(event.start.dateTime || event.start.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                                {event.end && ` - ${new Date(event.end.dateTime || event.end.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`}
                              </p>
                              {event.location && (
                                <p className="mt-1 flex items-center gap-1 break-words text-caption-1-regular opacity-70">
                                  <RiMapPinLine className="size-3.5 shrink-0" aria-hidden />
                                  {event.location}
                                </p>
                              )}
                            </div>
                            <Chip color={event.source === 'koott' ? 'lime' : 'soft'} className="shrink-0">
                              {event.source === 'koott' ? 'Koott' : 'External'}
                            </Chip>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-background-secondary-default py-6 text-center text-body-regular text-text-secondary">
                      No events on this date
                    </p>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Blocking your own time */}
      <section aria-labelledby="block-time-title" className={CARD}>
        <h2 id="block-time-title" className="flex items-center gap-2 border-b border-separator-border px-4 py-3 text-body-semibold text-text-primary sm:px-6">
          <RiCalendarCloseLine className="size-5 text-foreground-icon-secondary" aria-hidden />
          Block your time
        </h2>
        <TherapistTimeBlocking calendarConnected={isCalendarConnected} />
      </section>

      {/* Error and Success Messages */}
      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-status-no-show-bg px-4 py-3 text-body-regular text-status-no-show-text">
          <RiErrorWarningLine className="size-5 shrink-0" aria-hidden />
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-3 rounded-xl bg-status-completed-bg px-4 py-3 text-body-regular text-status-completed-text">
          <RiCheckboxCircleLine className="size-5 shrink-0" aria-hidden />
          <p>{success}</p>
        </div>
      )}
    </KitPage>
  );
}
