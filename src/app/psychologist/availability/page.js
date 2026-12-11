"use client";
import { useState, useEffect } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { psychologistApi } from "../../../lib/backendApi";
import { useNotification } from "../../../contexts/NotificationContext";
import AvailabilityModal from "../../../components/AvailabilityModal";
import RecurringBlockModal from "../../../components/RecurringBlockModal";
import WheelPagination from "../../../components/ui/wheel-pagination";
import { getStoredToken } from "@/lib/api/session";
import {
  RiAddLine,
  RiCalendarCloseLine,
  RiCheckLine,
  RiCheckboxCircleLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiErrorWarningLine,
  RiLoader4Line,
  RiLockUnlockLine,
  RiPencilLine,
  RiRefreshLine,
  RiTimeLine,
} from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { Chip } from "@/components/board/base/badges/chip";
import { EmptyState } from "@/components/admin/kit";
import { FIELD, KitPage, LABEL, PageSpinner, Section } from "@/components/admin/kit/pageUi";

export default function PsychologistAvailability() {
  const { user } = useAuth();
  const { showError, showSuccess } = useNotification();
  const [availability, setAvailability] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 10;

  // Date filter state
  const [selectedDate, setSelectedDate] = useState('');
  
  // Availability management state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAvailability, setEditingAvailability] = useState(null);

  // Recurring blocks (e.g. block every Sunday)
  const [recurringBlocks, setRecurringBlocks] = useState([]);
  const [showRecurringBlockModal, setShowRecurringBlockModal] = useState(false);
  // Custom unblock confirm popup: { id, label } or null
  const [unblockConfirmBlock, setUnblockConfirmBlock] = useState(null);
  const [isUnblocking, setIsUnblocking] = useState(false);
  const [showUnblockAllConfirm, setShowUnblockAllConfirm] = useState(false);
  const [isUnblockingAll, setIsUnblockingAll] = useState(false);

  useEffect(() => {
    if (user) {
      loadAvailability();
    }
  }, [user, currentPage, selectedDate]);

  const loadRecurringBlocks = async () => {
    if (!user) return;
    try {
      const res = await psychologistApi.getRecurringBlocks();
      const data = res?.data ?? res;
      setRecurringBlocks(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading recurring blocks:', err);
    }
  };

  useEffect(() => {
    if (user) loadRecurringBlocks();
  }, [user]);

  const loadAvailability = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const params = {
        page: currentPage,
        limit: itemsPerPage
      };
      
      // Add date filter if selected
      if (selectedDate) {
        params.date = selectedDate;
      }
      
      const availabilityData = await psychologistApi.getAvailability(params);
      console.log('Raw availability data from backend:', availabilityData);
      
      // Handle both old format (array) and new format (object with availability and pagination)
      let availabilityList = [];
      if (Array.isArray(availabilityData.data)) {
        // Old format - just an array
        availabilityList = availabilityData.data;
        setTotalPages(1);
        setTotalCount(availabilityList.length);
      } else if (availabilityData.data?.availability) {
        // New format - object with availability and pagination
        availabilityList = availabilityData.data.availability || [];
        setTotalPages(availabilityData.data.pagination?.totalPages || 1);
        setTotalCount(availabilityData.data.pagination?.total || 0);
      } else {
        availabilityList = [];
        setTotalPages(1);
        setTotalCount(0);
      }
      
      // Clean up duplicate time slots for each date
      const cleanedAvailability = availabilityList.map(day => ({
        ...day,
        time_slots: Array.from(new Set(day.time_slots || [])).sort()
      }));
      
      console.log('Cleaned availability data:', cleanedAvailability);
      setAvailability(cleanedAvailability);
    } catch (err) {
      console.error('Error loading availability:', err);
      setError(err.message);
      showError(`Failed to load availability: ${err.message}`, 'Load Error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDateFilterChange = (date) => {
    setSelectedDate(date);
    setCurrentPage(1); // Reset to first page when date filter changes
  };

  const handleClearDateFilter = () => {
    setSelectedDate('');
    setCurrentPage(1); // Reset to first page when clearing filter
  };

  const handlePageChange = (page) => {
    setCurrentPage(page + 1); // WheelPagination is 0-indexed, API is 1-indexed
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Helper function to convert time to 24-hour format (HH:MM)
  const normalizeTimeTo24Hour = (timeStr) => {
    if (!timeStr) return null;
    
    const time = String(timeStr).trim();
    
    // If already in 24-hour format (HH:MM), return as-is
    const hhmmMatch = time.match(/^(\d{1,2}):(\d{2})$/);
    if (hhmmMatch) {
      const hours = hhmmMatch[1].padStart(2, '0');
      const minutes = hhmmMatch[2];
      return `${hours}:${minutes}`;
    }
    
    // If in 12-hour format (e.g., "2:30 PM" or "2:30PM")
    const ampmMatch = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (ampmMatch) {
      let hours = parseInt(ampmMatch[1], 10);
      const minutes = ampmMatch[2];
      const period = ampmMatch[3].toUpperCase();
      
      if (period === 'PM' && hours !== 12) {
        hours += 12;
      } else if (period === 'AM' && hours === 12) {
        hours = 0;
      }
      
      return `${String(hours).padStart(2, '0')}:${minutes}`;
    }
    
    // Try to extract HH:MM from any string
    const extractMatch = time.match(/(\d{1,2}):(\d{2})/);
    if (extractMatch) {
      const hours = extractMatch[1].padStart(2, '0');
      const minutes = extractMatch[2];
      return `${hours}:${minutes}`;
    }
    
    return null;
  };

  // Function to clean up duplicates in the database
  const cleanupDuplicates = async () => {
    try {
      // Fetch all availability (no pagination/date filter for cleanup)
      const availabilityData = await psychologistApi.getAvailability({ limit: 1000 });
      
      // Handle both old format (array) and new format (object with availability and pagination)
      let availabilityList = [];
      if (Array.isArray(availabilityData.data)) {
        availabilityList = availabilityData.data;
      } else if (availabilityData.data?.availability) {
        availabilityList = availabilityData.data.availability || [];
      }
      
      // Clean and normalize time slots to 24-hour format
      const cleanedData = availabilityList.map(day => {
        const normalizedSlots = (day.time_slots || [])
          .map(slot => normalizeTimeTo24Hour(slot))
          .filter(slot => slot !== null); // Remove invalid slots
        
        return {
        ...day,
          time_slots: Array.from(new Set(normalizedSlots)).sort()
        };
      });
      
      // Update each availability entry to remove duplicates
      for (const day of cleanedData) {
        if (day.time_slots && day.time_slots.length > 0 && day.date) {
          try {
          await psychologistApi.updateAvailability({
            date: day.date,
            time_slots: day.time_slots
          });
          } catch (updateErr) {
            console.error(`Error updating availability for ${day.date}:`, updateErr);
            // Continue with next entry instead of failing completely
          }
        }
      }
      
      // Reload the data
      await loadAvailability();
      showSuccess('Duplicates cleaned up successfully', 'Success');
      setError(null);
    } catch (err) {
      console.error('Error cleaning up duplicates:', err);
      setError('Failed to clean up duplicate time slots');
      showError('Failed to clean up duplicate time slots: ' + (err.message || 'Unknown error'), 'Cleanup Error');
    }
  };

  const handleAddAvailability = async (availabilityData, isUpdate = false) => {
    try {
      let response;
      if (isUpdate) {
        response = await psychologistApi.updateAvailability(availabilityData);
      } else {
        response = await psychologistApi.addAvailability(availabilityData);
      }

      // Check if any slots were blocked due to Google Calendar conflicts
      if (response.data?.blocked_count > 0) {
        showError(
          `⚠️ ${response.data.blocked_count} slot(s) were automatically blocked due to Google Calendar conflicts: ${response.data.blocked_slots.join(', ')}`,
          'Calendar Conflict Detected'
        );
      } else {
        showSuccess(isUpdate ? 'Availability updated successfully' : 'Availability added successfully', 'Success');
      }

      // Reload availability data
      await loadAvailability();
      
      setError(null);
    } catch (err) {
      console.error('Error adding availability:', err);
      setError(err.message);
      showError(err.message || 'Failed to add availability', 'Add Error');
      throw err; // Re-throw to let the modal handle the error
    }
  };

  const handleEditAvailability = async (updatedData) => {
    try {
      // Guard: require at least one time slot
      if (!updatedData.time_slots || updatedData.time_slots.length === 0) {
        setError('Please select at least one time slot');
        return;
      }

      // Normalize date to YYYY-MM-DD using local components (no timezone conversion)
      const normalizedDate = (() => {
        try {
          if (typeof updatedData.date === 'string' && /\d{4}-\d{2}-\d{2}/.test(updatedData.date)) {
            return updatedData.date;
          }
          const d = new Date(updatedData.date);
          if (Number.isNaN(d.getTime())) return updatedData.date; // fallback
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        } catch (_) {
          return updatedData.date;
        }
      })();

      // Sanitize time slots to HH:MM and ensure uniqueness
      const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
      const sanitizedSlots = Array.from(
        new Set(
          (updatedData.time_slots || [])
            .map((t) => (typeof t === 'string' ? t.trim() : String(t)))
            .filter((t) => timeRegex.test(t))
        )
      ).sort(); // Sort for consistent display

      if (sanitizedSlots.length === 0) {
        setError('Invalid time slots. Please pick valid HH:MM times.');
        return;
      }

      // Extract only the required fields for the API
      const availabilityData = {
        date: normalizedDate,
        time_slots: sanitizedSlots
      };
      // Debug payload
      console.log('Updating availability with payload:', availabilityData);
      
      const response = await psychologistApi.updateAvailability(availabilityData);
      
      // Check if any slots were blocked due to Google Calendar conflicts
      if (response.data?.blocked_count > 0) {
        showError(
          `⚠️ ${response.data.blocked_count} slot(s) were automatically blocked due to Google Calendar conflicts: ${response.data.blocked_slots.join(', ')}`,
          'Calendar Conflict Detected'
        );
      } else {
        showSuccess('Availability updated successfully', 'Success');
      }
      
      // Reset edit state and close modal
      setEditingAvailability(null);
      
      // Reload availability data
      await loadAvailability();
      
      setError(null);
    } catch (err) {
      console.error('Error updating availability (frontend catch):', err);
      setError(err.message);
      showError(err.message || 'Failed to update availability', 'Update Error');
    }
  };

  const handleDeleteAvailability = async (availabilityId) => {
    if (!confirm('Are you sure you want to delete this availability?')) {
      return;
    }

    try {
      await psychologistApi.deleteAvailability(availabilityId);
      
      // Reload availability data
      await loadAvailability();
      
      setError(null);
    } catch (err) {
      console.error('Error deleting availability:', err);
      setError(err.message);
    }
  };

  const openEditMode = (availability) => {
    setEditingAvailability(availability);
  };

  const closeEditMode = () => {
    setEditingAvailability(null);
    setError(null);
  };

  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const handleSaveRecurringBlock = async (data) => {
    await psychologistApi.addRecurringBlock(data);
    await loadRecurringBlocks();
    await loadAvailability();
  };

  const handleUnblockRecurringBlock = async (blockId) => {
    setIsUnblocking(true);
    try {
      await psychologistApi.deleteRecurringBlock(blockId);
      showSuccess('Recurring block removed – that day is available again');
      setUnblockConfirmBlock(null);
      await loadRecurringBlocks();
      await loadAvailability();
    } catch (err) {
      showError(err.message || 'Failed to unblock');
    } finally {
      setIsUnblocking(false);
    }
  };

  const handleUnblockAllRecurringBlocks = async () => {
    if (!recurringBlocks.length) return;
    setIsUnblockingAll(true);
    try {
      for (const block of recurringBlocks) {
        await psychologistApi.deleteRecurringBlock(block.id);
      }
      showSuccess(`All ${recurringBlocks.length} recurring block(s) removed – those days are available again`);
      setShowUnblockAllConfirm(false);
      await loadRecurringBlocks();
      await loadAvailability();
    } catch (err) {
      showError(err.message || 'Failed to unblock all');
    } finally {
      setIsUnblockingAll(false);
    }
  };

  const formatTimeForDisplay = (time) => {
    // If time already contains AM/PM, return as-is (already formatted)
    if (typeof time === 'string' && (time.includes('AM') || time.includes('PM') || time.includes('am') || time.includes('pm'))) {
      return time;
    }
    
    // Otherwise, convert from 24-hour format (HH:MM) to 12-hour format
    const timeStr = String(time).trim();
    const timeMatch = timeStr.match(/^(\d{1,2}):(\d{2})/);
    
    if (!timeMatch) {
      return timeStr; // Return as-is if format is unexpected
    }
    
    const hour = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2];
    
    // Convert to 12-hour format
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  // Format recurring block time: show range only if slots are continuous (e.g. 8,9,10,11); else list specific slots (e.g. 8, 9, 1 PM)
  const formatRecurringBlockTimeRange = (block) => {
    const slots = block?.time_slots || [];
    if (slots.length === 0) return '';
    const parseMinutes = (s) => {
      const m = String(s).trim().match(/^(\d{1,2}):(\d{2})/);
      return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : -1;
    };
    const withMins = slots.map((s) => ({ s, m: parseMinutes(s) })).filter((x) => x.m >= 0);
    if (withMins.length === 0) return '';
    withMins.sort((a, b) => a.m - b.m);
    const minutes = withMins.map((x) => x.m);
    const isContinuous = minutes.every((m, i) => i === 0 || m - minutes[i - 1] === 60);
    if (isContinuous && minutes.length > 0) {
      const firstSlot = withMins[0].s;
      const lastSlot = withMins[withMins.length - 1].s;
      const start = formatTimeForDisplay(firstSlot);
      const lastMatch = String(lastSlot).match(/^(\d{1,2}):(\d{2})/);
      const endHour = lastMatch ? parseInt(lastMatch[1], 10) + 1 : 0;
      const endStr = `${String(endHour).padStart(2, '0')}:${lastMatch ? lastMatch[2] : '00'}`;
      const end = formatTimeForDisplay(endStr);
      return `${start} – ${end}`;
    }
    return withMins.map((x) => formatTimeForDisplay(x.s)).join(', ');
  };

  if (isLoading) {
    return (
      <KitPage>
        <PageSpinner label="Loading availability" />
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

  const formatDayHeading = (date) => {
    const [yy, mm, dd] = String(date).split('-').map(Number);
    const localDate = !Number.isNaN(yy) && !Number.isNaN(mm) && !Number.isNaN(dd)
      ? new Date(yy, mm - 1, dd)
      : new Date(date);
    return localDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  };

  // The two confirm dialogs below (unblock one / unblock all) share this frame.
  const ConfirmFrame = ({ titleId, title, children, actions }) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="flex w-full max-w-[360px] flex-col gap-2 rounded-xl bg-background-full p-5 shadow-xl">
        <h2 id={titleId} className="text-body-semibold text-text-primary">{title}</h2>
        <p className="text-body-regular text-text-secondary">{children}</p>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">{actions}</div>
      </div>
    </div>
  );

  return (
    <KitPage
      title="Availability"
      actions={
        <>
          <Button variant="secondary" size="small" leadingIcon={RiCheckboxCircleLine} onClick={cleanupDuplicates}>
            Clean Duplicates
          </Button>
          <Button variant="secondary" size="small" leadingIcon={RiCalendarCloseLine} onClick={() => setShowRecurringBlockModal(true)}>
            Block recurring (e.g. leave every Sunday)
          </Button>
          <Button size="small" leadingIcon={RiAddLine} onClick={() => setShowAddModal(true)}>
            Add New Availability
          </Button>
        </>
      }
    >
      {/* Date Filter */}
      <Section title="Filter by date" description="Optional">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-2">
            <label htmlFor="date-filter" className="sr-only">Filter by Date (Optional)</label>
            <input
              id="date-filter"
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateFilterChange(e.target.value)}
              className={`${FIELD} w-full sm:w-auto`}
            />
            {selectedDate && (
              <Button variant="ghost" size="small" leadingIcon={RiCloseLine} onClick={handleClearDateFilter} title="Clear date filter">
                Clear
              </Button>
            )}
          </div>
          {selectedDate && (
            <p className="text-body-regular text-text-secondary">
              Showing availability for: <span className="text-body-medium text-text-primary">{new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </p>
          )}
        </div>
      </Section>

      {/* Availability List */}
      <Section
        title="Your Available Time Slots"
        actions={totalCount > 0 ? (
          <span className="text-caption-1-regular text-text-secondary">
            Showing {availability.length} of {totalCount} entries
          </span>
        ) : null}
      >
        {availability.length === 0 ? (
          <EmptyState
            icon={RiTimeLine}
            message="No availability set. Add your available time slots with Add New Availability."
            actionLabel="Add New Availability"
            onAction={() => setShowAddModal(true)}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {availability.map((day) => (
              <div key={day.id} className="rounded-xl border border-separator-border p-3 sm:p-4">
                {editingAvailability?.id === day.id ? (
                  // Edit Mode
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="min-w-0 text-body-medium text-text-primary">{formatDayHeading(day.date)}</p>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={RiCheckLine}
                          className="text-status-completed-text"
                          onClick={() => handleEditAvailability(editingAvailability)}
                          title="Save changes"
                          aria-label="Save changes"
                        />
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={RiCloseLine}
                          onClick={closeEditMode}
                          title="Cancel edit"
                          aria-label="Cancel edit"
                        />
                      </div>
                    </div>

                    {/* Time Slots Editor */}
                    <div>
                      <p className={`${LABEL} mb-2`}>Time Slots</p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                        {['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'].map((time) => {
                          const on = editingAvailability.time_slots.includes(time);
                          return (
                            <button
                              key={time}
                              type="button"
                              aria-pressed={on}
                              onClick={() => {
                                const slots = editingAvailability.time_slots.includes(time)
                                  ? editingAvailability.time_slots.filter(t => t !== time)
                                  : [...editingAvailability.time_slots, time];
                                setEditingAvailability({...editingAvailability, time_slots: slots});
                              }}
                              className={`rounded-lg border p-2 text-caption-1-medium transition-colors ${
                                on
                                  ? 'border-accent-700 bg-accent-700 text-text-white'
                                  : 'border-separator-border bg-background-full text-text-primary hover:border-accent-400'
                              }`}
                            >
                              {formatTimeForDisplay(time)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  // View Mode
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="min-w-0 text-body-medium text-text-primary">{formatDayHeading(day.date)}</p>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={RiPencilLine}
                          onClick={() => openEditMode(day)}
                          title="Edit availability"
                          aria-label="Edit availability"
                        />
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={RiDeleteBinLine}
                          className="text-text-destructive"
                          onClick={() => handleDeleteAvailability(day.id)}
                          title="Delete availability"
                          aria-label="Delete availability"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {day.time_slots.map((time, index) => (
                        <Chip key={index} color="lime">
                          {formatTimeForDisplay(time)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && availability.length > 0 && (
          <div className="mt-4 flex justify-center overflow-x-auto border-t border-separator-border pt-4">
            <WheelPagination
              totalPages={totalPages}
              visibleCount={7}
              currentPage={currentPage - 1} // Convert 1-indexed to 0-indexed
              onPageChange={handlePageChange}
              className="bg-background-full"
            />
          </div>
        )}
      </Section>

      {/* Add Availability Modal */}
      <AvailabilityModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAddAvailability={handleAddAvailability}
      />

      {/* Recurring blocks – add block or unblock to re-enable */}
      <Section
        title="Recurring blocks"
        description="Block the same day every week (e.g. leave every Sunday). Unblock to re-enable that day for future weeks."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiRefreshLine}
              onClick={() => { loadRecurringBlocks(); loadAvailability(); }}
              title="Refresh list of recurring blocks"
            >
              Refresh
            </Button>
            <Button variant="secondary" size="small" leadingIcon={RiAddLine} onClick={() => setShowRecurringBlockModal(true)}>
              Add recurring block
            </Button>
          </>
        }
      >
        {recurringBlocks.length === 0 ? (
          <p className="text-body-regular text-text-secondary">No recurring blocks. Add one to block a day every week (e.g. leave). Unblock later to re-enable.</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {recurringBlocks.map((block) => (
                <li
                  key={block.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-separator-border bg-background-secondary-default px-3 py-2"
                >
                  <span className="min-w-0 text-body-medium text-text-primary">
                    Every {DAY_NAMES[block.day_of_week] ?? block.day_of_week}
                    {block.block_entire_day
                      ? ' – Full day blocked'
                      : ` – ${formatRecurringBlockTimeRange(block)}`}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    leadingIcon={RiLockUnlockLine}
                    onClick={() => setUnblockConfirmBlock({ id: block.id, label: `Every ${DAY_NAMES[block.day_of_week] ?? block.day_of_week}${block.block_entire_day ? ' – Full day' : ` – ${formatRecurringBlockTimeRange(block)}`}` })}
                    title="Unblock – re-enable this day for future weeks"
                  >
                    Unblock
                  </Button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-end border-t border-separator-border pt-3">
              <Button
                type="button"
                variant="secondary"
                size="small"
                leadingIcon={RiLockUnlockLine}
                onClick={() => setShowUnblockAllConfirm(true)}
                title="Remove all recurring blocks – all those days will be available again"
              >
                Unblock all
              </Button>
            </div>
          </>
        )}
      </Section>

      {/* Recurring block modal */}
      <RecurringBlockModal
        isOpen={showRecurringBlockModal}
        onClose={() => setShowRecurringBlockModal(false)}
        onSave={handleSaveRecurringBlock}
      />

      {/* Unblock one recurring block confirm */}
      {unblockConfirmBlock && ConfirmFrame({
        titleId: 'unblock-confirm-title',
        title: 'Unblock recurring block?',
        children: <>&quot;{unblockConfirmBlock.label}&quot; will be removed. That day will be available again for future weeks.</>,
        actions: (
          <>
            <Button type="button" variant="secondary" disabled={isUnblocking} onClick={() => setUnblockConfirmBlock(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isUnblocking}
              leadingIcon={isUnblocking ? RiLoader4Line : undefined}
              className={isUnblocking ? '[&>svg]:animate-spin' : ''}
              onClick={() => handleUnblockRecurringBlock(unblockConfirmBlock.id)}
            >
              {isUnblocking ? 'Unblocking...' : 'Unblock'}
            </Button>
          </>
        ),
      })}

      {/* Unblock all recurring blocks confirm */}
      {showUnblockAllConfirm && ConfirmFrame({
        titleId: 'unblock-all-confirm-title',
        title: 'Unblock all recurring blocks?',
        children: <>All {recurringBlocks.length} block(s) will be removed. Those days will be available again for future weeks.</>,
        actions: (
          <>
            <Button type="button" variant="secondary" disabled={isUnblockingAll} onClick={() => setShowUnblockAllConfirm(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isUnblockingAll}
              leadingIcon={isUnblockingAll ? RiLoader4Line : undefined}
              className={isUnblockingAll ? '[&>svg]:animate-spin' : ''}
              onClick={handleUnblockAllRecurringBlocks}
            >
              {isUnblockingAll ? 'Unblocking all...' : 'Unblock all'}
            </Button>
          </>
        ),
      })}
    </KitPage>
  );
}
