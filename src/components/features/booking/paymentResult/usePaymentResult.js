'use client';

/**
 * /payment/success's state and effects (story 4.2, requirement 5), moved from
 * app/payment/success/page.js with their code unchanged: the Razorpay ids from the
 * address (or the `razorpay_payment` sessionStorage backup an iPhone may need), the
 * `payment_init_<orderId>` localStorage time and the 10-minute revisit rule, the
 * polling (pollBookingStatus.js), the postMessage to a parent window, and the
 * scroll lock while the page settles. Only the old screen's own drawing state
 * (its animation and phone-width flags) is gone with that screen.
 *
 *   const r = usePaymentResult();
 *   r.loading                  the first pass has not run yet (draw nothing)
 *   r.bookedSessionId          the booking is confirmed: Booked, then the move-on
 *   r.error                    an outcome to show (still confirming, taken, failed)
 *   r.loadingSessionDetails    still checking: Confirming
 *   r.paymentData              { orderId, paymentId, status, amount? } for the reference line
 *   r.sessionDetails           an old payment's session, as the page read it (unused on screen)
 */

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { createBookingStatusPoller } from './pollBookingStatus';

export function usePaymentResult() {
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuth();
  const [paymentData, setPaymentData] = useState(null);
  const [sessionDetails, setSessionDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingSessionDetails, setLoadingSessionDetails] = useState(true);
  const [error, setError] = useState(null);
  const [bookedSessionId, setBookedSessionId] = useState(null);

  // Refs to prevent duplicate fetches
  const isFetchingSessionRef = useRef(false);
  const fetchAbortControllerRef = useRef(null);
  const hasCalledPaymentSuccessRef = useRef(false); // Track if we've already called /payment/success (only for retries)

  // The poller is made when the effect starts a poll (it reads the refs then, not while rendering).
  const pollBookingStatus = (...args) => createBookingStatusPoller({
    isFetchingSessionRef,
    fetchAbortControllerRef,
    setLoadingSessionDetails,
    setSessionDetails,
    setError,
    setPaymentData,
    onBooked: setBookedSessionId,
  })(...args);

  // Keep page at top; do NOT show celebration until booking is verified (avoids "success" then failure UX)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  // Scroll to top on page load and prevent unwanted scrolling
  useEffect(() => {
    // Scroll to top immediately and lock it
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    
    // Prevent scroll restoration
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    
    // Lock scroll position at top during initial load and animation
    const preventScroll = () => {
      if (window.scrollY > 0 || document.documentElement.scrollTop > 0 || document.body.scrollTop > 0) {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    };
    
    // Check scroll position frequently during animation phase
    const scrollCheck = setInterval(preventScroll, 50);
    
    // Keep locked until the (1 s) success animation completes
    const unlockTimer = setTimeout(() => {
      clearInterval(scrollCheck);
    }, 1200);
    
    return () => {
      clearInterval(scrollCheck);
      clearTimeout(unlockTimer);
    };
  }, []);

  useEffect(() => {
    // Get URL parameters from Razorpay
    const razorpay_order_id = searchParams.get('razorpay_order_id');
    const razorpay_payment_id = searchParams.get('razorpay_payment_id');
    const razorpay_signature = searchParams.get('razorpay_signature');
    const verification_error = searchParams.get('verification_error'); // Flag if verification failed


    // Set payment data from URL parameters
    const payload = {
      orderId: razorpay_order_id || 'N/A',
      paymentId: razorpay_payment_id || 'N/A',
      status: 'verifying'
    };

    setPaymentData(payload);
    
    // NEW SYSTEM: Poll booking status (sessions created by webhook, not frontend)
    // Webhook is the source of truth - frontend only polls for status
    if (razorpay_order_id && razorpay_order_id !== 'N/A' && !hasCalledPaymentSuccessRef.current) {
      hasCalledPaymentSuccessRef.current = true;
      
      // Check if this is a revisit (payment initiated more than 10 minutes ago)
      const paymentInitTimeKey = `payment_init_${razorpay_order_id}`;
      const storedInitTime = localStorage.getItem(paymentInitTimeKey);
      const now = Date.now();
      
      if (storedInitTime) {
        const minutesSinceInit = (now - parseInt(storedInitTime)) / (1000 * 60);
        if (minutesSinceInit > 10) {
          console.log(`⏰ Payment was initiated ${minutesSinceInit.toFixed(1)} minutes ago, checking status once without polling...`);
          // Check status once, but don't poll if it's old
          pollBookingStatus(razorpay_order_id, 0, true); // Pass skipPolling flag
          return;
        }
      } else {
        // Store current time as payment initiation time
        localStorage.setItem(paymentInitTimeKey, now.toString());
      }
      
      console.log('🔍 Starting booking status polling...', { orderId: razorpay_order_id?.substring(0, 10) + '...' });
      pollBookingStatus(razorpay_order_id);
    } else if (!razorpay_order_id && !hasCalledPaymentSuccessRef.current) {
      // Try to get order ID from sessionStorage (iPhone backup)
      try {
        const storedPayment = sessionStorage.getItem('razorpay_payment');
        if (storedPayment) {
          const paymentData = JSON.parse(storedPayment);
          if (paymentData.razorpay_order_id) {
            hasCalledPaymentSuccessRef.current = true;
            console.log('🔍 Found order ID in sessionStorage, starting polling...');
            pollBookingStatus(paymentData.razorpay_order_id);
          }
        }
      } catch (storageErr) {
        console.warn('⚠️ Could not read payment from sessionStorage:', storageErr);
      }
    }

    // Notify parent window when running inside iframe (modal checkout)
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'RAZORPAY_PAYMENT_RESULT',
          status: 'success',
          payload
        },
        window.location.origin
      );
    }

    setLoading(false);

    // Cleanup function to reset fetching state on unmount
    return () => {
      if (fetchAbortControllerRef.current) {
        fetchAbortControllerRef.current.abort();
        fetchAbortControllerRef.current = null;
      }
      isFetchingSessionRef.current = false;
      // Note: Don't reset hasCalledPaymentSuccessRef on unmount
      // It should persist for the component lifecycle to prevent duplicate calls
    };
  }, [searchParams, isAuthenticated]);

  return { paymentData, sessionDetails, loading, loadingSessionDetails, error, bookedSessionId };
}

export default usePaymentResult;
