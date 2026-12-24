/**
 * /payment/success's booking-status polling (story 4.2, requirement 5), moved from
 * app/payment/success/page.js with its code unchanged: the same polling of
 * paymentApi.getBookingStatusByOrderId and its timings (600 ms while processing, up
 * to 20 tries, 3 more once the payment is over 2 minutes old; 2 s on an error, up to
 * 10), the same clientApi.getSession / getClientPackages reads, the package
 * branches, the "older than 5 / 10 minutes" rules, the `payment_init_<orderId>`
 * localStorage clean-up and the same outcomes (SLOT_TAKEN, FAILED / EXPIRED, the
 * risk-check line, "still confirming", "Could not verify").
 *
 * Two lines differ, both story 4.2's: where the page used to router.replace() to
 * the session at once, it hands the session id to `onBooked` (Booked, then
 * useBookedMoveOn moves on); and a payment over 10 minutes old whose session loads
 * hands its id over the same way. The block after the first COMPLETED return is
 * the previous confirmation screen's, left as it was (it does not run).
 *
 * While koott-b does not answer at all (a release pauses bookings for a moment, or the
 * visitor is offline) the page goes on confirming for up to three minutes. These tries do
 * not use up the others: the client has paid, and the booking is made as soon as koott-b
 * is back (parallel AWS story 9.2).
 *
 * createBookingStatusPoller(ctx) → pollBookingStatus(orderId, attempt = 0, skipPolling = false)
 *   ctx: { isFetchingSessionRef, fetchAbortControllerRef, setLoadingSessionDetails,
 *          setSessionDetails, setError, setPaymentData, onBooked }
 */

import { clientApi, paymentApi } from '@/lib/api/client';

const AWAY_LIMIT_MS = 3 * 60 * 1000;
const AWAY_PAUSE_MS = 3000;
/** No answer, or one from what stands in front of koott-b because koott-b is not there. */
const isAway = (error) => ['network', 'timeout'].includes(error?.code) || [502, 503, 504].includes(error?.status);

export function packageMetaFromSession(s) {
  const pkg = s?.package;
  if (!pkg) return { packageName: null, packageType: null };
  return {
    packageName: pkg.name || null,
    packageType: pkg.package_type || null
  };
}

export function createBookingStatusPoller({
  isFetchingSessionRef,
  fetchAbortControllerRef,
  setLoadingSessionDetails,
  setSessionDetails,
  setError,
  setPaymentData,
  onBooked,
}) {
  // Session details fetching only - no receipt fetching
  // Receipts are generated on sessions page and sent via WhatsApp/email only

  // Poll booking status (NEW: Uses webhook-based system)
  // This function polls the booking status endpoint which returns current state
  // Sessions are created by webhook, not by frontend
  let awaySince = null;
  const pollBookingStatus = async (orderId, attempt = 0, skipPolling = false) => {
    // Prevent duplicate fetches
    if (attempt === 0) {
      if (isFetchingSessionRef.current) {
        return;
      }
      isFetchingSessionRef.current = true;
      fetchAbortControllerRef.current = new AbortController();
      setLoadingSessionDetails(true);
    }

    try {
      // Spacing between polls is only the setTimeout in each branch below—do not add an extra
      // await here or each retry waits twice (e.g. 1s timer + 1s delay = 2s between checks).

      console.log(`🔍 Polling booking status (attempt ${attempt + 1})...`, { orderId: orderId?.substring(0, 10) + '...' });
      
      const statusResponse = await paymentApi.getBookingStatusByOrderId(orderId);
      awaySince = null;

      if (statusResponse.success && statusResponse.data) {
        const { status, session, message, payment, failureReason } = statusResponse.data;
        
        // Check if payment was completed long ago (more than 5 minutes)
        // If so, and session exists, fetch it immediately without polling
        if (payment?.completed_at || payment?.created_at) {
          const paymentTime = payment.completed_at ? new Date(payment.completed_at) : new Date(payment.created_at);
          const now = new Date();
          const minutesSincePayment = (now - paymentTime) / (1000 * 60);
          
          // If payment is older than 5 minutes and session exists, fetch immediately
          if (minutesSincePayment > 5 && status === 'COMPLETED' && session?.id) {
            console.log('⏰ Payment is older than 5 minutes, fetching session directly...');
            // Fetch session directly - will be handled below in the COMPLETED status block
          } else if (minutesSincePayment > 10) {
            // If payment is older than 10 minutes, stop polling and show message
            console.log('⏰ Payment is older than 10 minutes, stopping polling...');
            setLoadingSessionDetails(false);
            if (session?.id) {
              // Session exists, try to fetch it
              try {
                const sessionResponse = await clientApi.getSession(session.id);
                if (sessionResponse.success && sessionResponse.data) {
                  const fullSession = sessionResponse.data.session || sessionResponse.data;
                  // Story 4.2: a confirmed session, so Booked and the move-on to its page.
                  onBooked(session.id);
                  setSessionDetails({
                    psychologistName: fullSession.psychologist?.first_name || 'your therapist',
                    date: fullSession.scheduled_date,
                    time: fullSession.scheduled_time,
                    packageInfo: fullSession.package_id ? { hasPackage: true } : null,
                    sessionType: fullSession.package_id ? 'Package Session' : 'Individual Session',
                    ...packageMetaFromSession(fullSession)
                  });
                  setLoadingSessionDetails(false);
                  isFetchingSessionRef.current = false;
                  fetchAbortControllerRef.current = null;
                  return;
                }
              } catch (err) {
                console.error('Error fetching old session:', err);
              }
            }
            setError('This payment was completed some time ago. Please check your sessions page.');
            isFetchingSessionRef.current = false;
            fetchAbortControllerRef.current = null;
            return;
          }
        }
        
        // Update paymentData with amount if available
        if (payment && payment.amount) {
          setPaymentData(prev => ({
            ...prev,
            amount: payment.amount
          }));
        }

        console.log('📊 Booking status:', { status, hasSession: !!session, message });

        if (status === 'COMPLETED' && session?.id) {
          /* The booking is real: the Koott 2.0 design makes the session's own page
             the thing you land on afterwards ("Session Booked", the Join card, the
             pack and the billing), so go there rather than drawing a second,
             older confirmation screen here. The polling above stays — it is what
             covers the wait while the webhook writes the session. */
          // Story 4.2: Booked's own state first, then useBookedMoveOn replaces the page with
          // /profile/sessions/<id> after today's beats (700 ms + 1.4 s).
          onBooked(session.id);
          return;
        }

        // Below here is the previous confirmation screen. The redirect above returns,
        // so it no longer runs; it is left in place so the change is one line to undo.
        if (status === 'COMPLETED' && session?.id) {
          // Session created! Fetch full session details (require real session id — never trust placeholder objects)
          console.log('✅ Session created, fetching details...', { sessionId: session.id, hasSessionId: !!session.id, sessionType: session.session_type, packageId: session.package_id });
          
          // If we have a session ID, fetch full session details
          if (session.id) {
            try {
              const sessionResponse = await clientApi.getSession(session.id);
              console.log('📥 Full session response from API:', {
                success: sessionResponse.success,
                hasData: !!sessionResponse.data,
                data: sessionResponse.data,
                session: sessionResponse.data?.session,
                directData: sessionResponse.data
              });
              
              if (sessionResponse.success && sessionResponse.data) {
                const fullSession = sessionResponse.data.session || sessionResponse.data;
                
                console.log('📋 Parsed fullSession:', {
                  id: fullSession.id,
                  package_id: fullSession.package_id,
                  hasPackage: !!fullSession.package,
                  package: fullSession.package,
                  session_type: fullSession.session_type
                });
                
                let psychologistName = 'your therapist';
                if (fullSession.psychologist) {
                  if (fullSession.psychologist.first_name && fullSession.psychologist.last_name) {
                    psychologistName = `${fullSession.psychologist.first_name} ${fullSession.psychologist.last_name}`;
                  } else if (fullSession.psychologist.first_name) {
                    psychologistName = fullSession.psychologist.first_name;
                  }
                }
                
                const timeValue = fullSession.scheduled_time;
                const timeOnly = typeof timeValue === 'string' 
                  ? timeValue.split(' ')[0]
                  : timeValue;
                
                // Debug: Log full session to see what we have
                console.log('📋 Full session data:', {
                  hasPackage: !!fullSession.package,
                  package: fullSession.package,
                  package_id: fullSession.package_id,
                  session_type: fullSession.session_type,
                  fullSessionKeys: Object.keys(fullSession)
                });
                
                // Extract package info if available
                let packageInfo = null;
                if (fullSession.package) {
                  console.log('📦 Package data from API:', {
                    package: fullSession.package,
                    completed_sessions: fullSession.package.completed_sessions,
                    total_sessions: fullSession.package.total_sessions,
                    session_count: fullSession.package.session_count,
                    packageKeys: Object.keys(fullSession.package)
                  });
                  
                  // Try multiple ways to get totalSessions
                  let totalSessions = fullSession.package.total_sessions;
                  if (totalSessions === undefined || totalSessions === null) {
                    totalSessions = fullSession.package.session_count;
                  }
                  // If still undefined, try to get from the package object directly
                  if (totalSessions === undefined || totalSessions === null) {
                    totalSessions = fullSession.package.totalSessions;
                  }
                  
                  const completedSessions = fullSession.package.completed_sessions || fullSession.package.completedSessions || 0;
                  
                  console.log('🔍 Extracted values:', {
                    total_sessions: fullSession.package.total_sessions,
                    session_count: fullSession.package.session_count,
                    totalSessions: fullSession.package.totalSessions,
                    finalTotalSessions: totalSessions,
                    completedSessions: completedSessions,
                    totalSessionsType: typeof totalSessions,
                    totalSessionsValue: totalSessions,
                    packageObject: fullSession.package
                  });
                  
                  if (totalSessions !== undefined && totalSessions !== null) {
                    packageInfo = {
                      completedSessions: completedSessions,
                      totalSessions: totalSessions,
                      remainingSessions: Math.max(totalSessions - completedSessions, 0),
                      sessionNumber: fullSession.package.session_number || null,
                      packageType: fullSession.package.package_type || 'Package'
                    };
                    
                    console.log('✅ Extracted package info:', packageInfo);
                  } else {
                    console.warn('⚠️ Package object exists but totalSessions is invalid:', {
                      total_sessions: fullSession.package.total_sessions,
                      session_count: fullSession.package.session_count,
                      totalSessions: fullSession.package.totalSessions,
                      finalTotalSessions: totalSessions,
                      packageKeys: Object.keys(fullSession.package)
                    });
                    // Still mark as package even if count is missing
                    if (fullSession.package_id) {
                      packageInfo = {
                        hasPackage: true
                      };
                    }
                  }
                } else if (fullSession.package_id) {
                  // If package_id exists but package object is not populated, fetch it
                  console.log('⚠️ Package ID exists but package object not populated. Fetching package details...', fullSession.package_id);
                  try {
                    // Try to fetch package details from API
                    const packageResponse = await clientApi.getClientPackages();
                    if (packageResponse.success && packageResponse.data?.clientPackages) {
                      const matchingPackage = packageResponse.data.clientPackages.find(
                        pkg => pkg.package?.id === fullSession.package_id || pkg.id === fullSession.package_id
                      );
                      if (matchingPackage) {
                        const totalSessions = matchingPackage.total_sessions || matchingPackage.package?.session_count || 0;
                        if (totalSessions > 0) {
                          packageInfo = {
                            completedSessions: matchingPackage.completed_sessions || 0,
                            totalSessions: totalSessions,
                            remainingSessions: matchingPackage.remaining_sessions || 0,
                            packageType: matchingPackage.package?.package_type || 'Package'
                          };
                          console.log('✅ Fetched package info from client packages:', packageInfo);
                        }
                      }
                    }
                  } catch (packageError) {
                    console.error('❌ Error fetching package details:', packageError);
                  }
                  
                  // If still no package info, mark as package
                  if (!packageInfo) {
                    packageInfo = {
                      hasPackage: true
                    };
                  }
                }
                
                // Determine session type - check package_id first, then format session_type
                let sessionType = 'Individual Session';
                // If it has a package_id, it's definitely a package session
                if (fullSession.package_id || packageInfo || session.package_id) {
                  sessionType = 'Package Session';
                } else if (fullSession.session_type) {
                  // Format session_type for display
                  if (fullSession.session_type === 'therapy_session' || fullSession.session_type === 'individual_session') {
                    sessionType = 'Individual Session';
                  } else if (fullSession.session_type === 'package_session' || fullSession.session_type.includes('package')) {
                    sessionType = 'Package Session';
                  } else {
                    // Capitalize and format other session types
                    sessionType = fullSession.session_type.split('_').map(word => 
                      word.charAt(0).toUpperCase() + word.slice(1)
                    ).join(' ');
                  }
                } else if (session.session_type) {
                  if (session.session_type === 'therapy_session' || session.session_type === 'individual_session') {
                    sessionType = 'Individual Session';
                  } else if (session.session_type === 'package_session' || session.session_type.includes('package')) {
                    sessionType = 'Package Session';
                  } else {
                    sessionType = session.session_type.split('_').map(word => 
                      word.charAt(0).toUpperCase() + word.slice(1)
                    ).join(' ');
                  }
                }
                
                setSessionDetails({
                  psychologistName,
                  date: fullSession.scheduled_date,
                  time: timeOnly,
                  packageInfo: packageInfo,
                  sessionType: sessionType,
                  ...packageMetaFromSession(fullSession)
                });
                setLoadingSessionDetails(false);
                isFetchingSessionRef.current = false;
                fetchAbortControllerRef.current = null;
                
                // Clean up localStorage entry for this payment
                const paymentInitTimeKey = `payment_init_${orderId}`;
                localStorage.removeItem(paymentInitTimeKey);
                
                return;
              }
            } catch (sessionError) {
              console.error('❌ Error fetching session details:', sessionError);
              // Fall through to use basic info from status response
            }
          }
          
          // Use basic info from status response (fallback if session.id is null or fetch failed)
          console.log('📋 Using session details from status response:', {
            scheduledDate: session.scheduledDate,
            scheduledTime: session.scheduledTime,
            sessionType: session.session_type,
            packageId: session.package_id,
            fullSession: session,
            statusResponseSession: statusResponse.data?.session
          });
          
          // Try to extract package info from status response or fetch it
          let packageInfo = null;
          const packageId = session?.package_id || statusResponse.data?.session?.package_id;
          
          if (packageId) {
            console.log('📦 Package ID found in status response, fetching package details...', packageId);
            // Try to fetch package details
            try {
              // Fetch session again to get full details including package
              if (session?.id) {
                const retrySessionResponse = await clientApi.getSession(session.id);
                if (retrySessionResponse.success && retrySessionResponse.data) {
                  const retrySession = retrySessionResponse.data.session || retrySessionResponse.data;
                  if (retrySession.package) {
                    const totalSessions = retrySession.package.total_sessions || retrySession.package.session_count;
                    if (totalSessions && totalSessions > 0) {
                      packageInfo = {
                        completedSessions: retrySession.package.completed_sessions || 0,
                        totalSessions: totalSessions,
                        remainingSessions: retrySession.package.remaining_sessions || 0,
                        sessionNumber: retrySession.package.session_number || null,
                        packageType: retrySession.package.package_type || 'Package'
                      };
                      console.log('✅ Fetched package info from retry:', packageInfo);
                    }
                  }
                }
              }
            } catch (packageError) {
              console.error('❌ Error fetching package in fallback:', packageError);
            }
            
            // If still no package info, mark as package
            if (!packageInfo) {
              packageInfo = {
                hasPackage: true
              };
            }
          }
          
          // Determine session type from status response - check package_id first
          let sessionType = 'Individual Session';
          // If it has a package_id, it's definitely a package session
          if (packageId || packageInfo) {
            sessionType = 'Package Session';
          } else if (session?.session_type) {
            // Format session_type for display
            if (session.session_type === 'therapy_session' || session.session_type === 'individual_session') {
              sessionType = 'Individual Session';
            } else if (session.session_type === 'package_session' || session.session_type.includes('package')) {
              sessionType = 'Package Session';
            } else {
              sessionType = session.session_type.split('_').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1)
              ).join(' ');
            }
          } else if (statusResponse.data?.session?.session_type) {
            const rawType = statusResponse.data.session.session_type;
            if (rawType === 'therapy_session' || rawType === 'individual_session') {
              sessionType = 'Individual Session';
            } else if (rawType === 'package_session' || rawType.includes('package')) {
              sessionType = 'Package Session';
            } else {
              sessionType = rawType.split('_').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1)
              ).join(' ');
            }
          }
          
          setSessionDetails({
            psychologistName: 'your therapist',
            date: session?.scheduledDate || statusResponse.data.slotDetails?.scheduledDate,
            time: session?.scheduledTime || statusResponse.data.slotDetails?.scheduledTime,
            packageInfo: packageInfo,
            sessionType: sessionType,
            ...packageMetaFromSession(session)
          });
          setLoadingSessionDetails(false);
          isFetchingSessionRef.current = false;
          fetchAbortControllerRef.current = null;
          
          // Clean up localStorage entry for this payment
          const paymentInitTimeKey = `payment_init_${orderId}`;
          localStorage.removeItem(paymentInitTimeKey);
          
          return;
        } else if (status === 'SLOT_TAKEN') {
          // Paid after someone else booked the time: no session, the money goes back.
          setLoadingSessionDetails(false);
          setError(message || 'The time you picked was booked by someone else before your payment came through. Our team will refund you.');
          isFetchingSessionRef.current = false;
          fetchAbortControllerRef.current = null;
          return;
        } else if (status === 'FAILED' || status === 'EXPIRED') {
          setLoadingSessionDetails(false);
          let failMsg = message || 'Booking failed. Please contact support.';
          if (
            status === 'FAILED' &&
            failureReason === 'payment_risk_check_failed'
          ) {
            failMsg =
              'Your bank or Razorpay blocked this payment (risk check). No money was taken. Try another card, UPI, or network—or contact support with your order ID.';
          }
          setError(failMsg);
          isFetchingSessionRef.current = false;
          fetchAbortControllerRef.current = null;
          return;
        } else {
          // Still processing - continue polling
          // Don't poll if skipPolling flag is set (old payment revisit)
          if (skipPolling) {
            console.log('⏰ Skipping polling for old payment, redirecting to sessions page...');
            setLoadingSessionDetails(false);
            setError('Payment was completed earlier. Please check your sessions page for booking details.');
            isFetchingSessionRef.current = false;
            fetchAbortControllerRef.current = null;
            return;
          }
          
          // Reduce max attempts if payment is old (already processed)
          const maxAttempts = 20; // Poll for up to ~20 seconds
          
          // Check localStorage for payment initiation time
          const paymentInitTimeKey = `payment_init_${orderId}`;
          const storedInitTime = localStorage.getItem(paymentInitTimeKey);
          let adjustedMaxAttempts = maxAttempts;
          
          if (storedInitTime) {
            const minutesSinceInit = (Date.now() - parseInt(storedInitTime)) / (1000 * 60);
            if (minutesSinceInit > 2) {
              // If payment is older than 2 minutes, only poll 3 more times
              adjustedMaxAttempts = Math.min(attempt + 3, maxAttempts);
              console.log(`⏰ Payment is ${minutesSinceInit.toFixed(1)} minutes old, limiting polling attempts to ${adjustedMaxAttempts}`);
            }
          }
          
          // If payment is older than 2 minutes, reduce polling attempts
          if (payment?.completed_at || payment?.created_at) {
            const paymentTime = payment.completed_at ? new Date(payment.completed_at) : new Date(payment.created_at);
            const now = new Date();
            const minutesSincePayment = (now - paymentTime) / (1000 * 60);
            
            if (minutesSincePayment > 2) {
              // If payment is older than 2 minutes, only poll 3 more times
              adjustedMaxAttempts = Math.min(attempt + 3, maxAttempts);
              console.log(`⏰ Payment is ${minutesSincePayment.toFixed(1)} minutes old, limiting polling attempts to ${adjustedMaxAttempts}`);
            }
          }
          
          if (attempt < adjustedMaxAttempts) {
            setTimeout(() => {
              pollBookingStatus(orderId, attempt + 1, skipPolling);
            }, 600); // Tight poll while webhook/session finalize (spacing only; no duplicate delay inside pollBookingStatus)
          } else {
            // Timeout - show message but don't error (webhook might still process it)
            setLoadingSessionDetails(false);
            // Check if session might exist but status check failed
            if (payment?.status === 'success') {
              setError('Payment was successful. Please check your sessions page for booking details.');
            } else {
              setError('Booking is taking longer than expected. Please check your sessions page in a few minutes.');
            }
            isFetchingSessionRef.current = false;
            fetchAbortControllerRef.current = null;
          }
        }
      } else {
        // Error or not found
        const maxAttempts = 10;
        if (attempt < maxAttempts) {
          setTimeout(() => {
            pollBookingStatus(orderId, attempt + 1);
          }, 2000); // Retry after 2 seconds on error
        } else {
          setLoadingSessionDetails(false);
          setError('Could not verify booking status. Please contact support.');
          isFetchingSessionRef.current = false;
          fetchAbortControllerRef.current = null;
        }
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        // Intentional abort, ignore
        return;
      }

      console.error('❌ Error polling booking status:', error);

      if (isAway(error)) {
        awaySince ??= Date.now();
        if (Date.now() - awaySince < AWAY_LIMIT_MS) {
          // Never 0 again: that is the start of a new check, which one already running refuses.
          setTimeout(() => { pollBookingStatus(orderId, Math.max(attempt, 1), skipPolling); }, AWAY_PAUSE_MS);
        } else {
          setLoadingSessionDetails(false);
          setError('Booking is taking longer than expected. Please check your sessions page in a few minutes.');
          isFetchingSessionRef.current = false;
          fetchAbortControllerRef.current = null;
        }
        return;
      }
      
      const maxAttempts = 10;
      if (attempt < maxAttempts) {
        setTimeout(() => {
          pollBookingStatus(orderId, attempt + 1);
        }, 2000);
      } else {
        setLoadingSessionDetails(false);
        setError('Error checking booking status. Please contact support.');
        isFetchingSessionRef.current = false;
        fetchAbortControllerRef.current = null;
      }
    }
  };

  return pollBookingStatus;
}
