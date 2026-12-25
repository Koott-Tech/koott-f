'use client';

import React, { useState, useEffect, useRef } from 'react';
import { psychologistApi } from '@/lib/api/staff';
import { useAuth } from '../../../contexts/AuthContext';
import {
  RiCalendarLine,
  RiCheckDoubleLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiNotification3Line,
  RiTimeLine,
  RiUserLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { Tabs, TabList, Tab } from '@/components/board/base/tabs/tabs';
import { EmptyState, StatCard } from '@/components/admin/kit';
import { CARD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';

const PER_PAGE = 20;

const NotificationsPage = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' or 'unread'
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadSeq = useRef(0); // an answer that comes late belongs to another tab

  useEffect(() => {
    if (user) {
      fetchNotifications();
      fetchUnreadCount();
    }
  }, [user, filter]);

  /** How many of these rows koott-b still has in this tab: on Unread, one that was read here stays in view. */
  const counted = (rows) => (filter === 'unread' ? rows.filter((n) => !n.is_read).length : rows.length);

  /** The next page goes below the rows that are there. */
  const fetchNotifications = async (after = []) => {
    loadSeq.current += 1;
    const seq = loadSeq.current;
    const more = after.length > 0;
    try {
      if (more) setLoadingMore(true);
      else setLoading(true);
      // One that was read or deleted here moves the later ones up: then the last page is read once more.
      const params = { page: Math.floor(counted(after) / PER_PAGE) + 1, limit: PER_PAGE };
      if (filter === 'unread') {
        params.unread_only = true;
      }
      
      const response = await psychologistApi.getNotifications(params);
      if (loadSeq.current !== seq) return;
      if (response.success) {
        const rows = response.data.notifications;
        const there = new Set(after.map((n) => n.id));
        setNotifications((now) => (more ? [...now, ...rows.filter((n) => !there.has(n.id))] : rows));
        setTotal(response.data.pagination?.total ?? rows.length);
      } else {
        setError('Failed to fetch notifications');
      }
    } catch (error) {
      if (loadSeq.current !== seq) return;
      console.error('Error fetching notifications:', error);
      if (!more) setError('Failed to load notifications'); // the rows that are there stay, and the button too
    } finally {
      if (loadSeq.current === seq) { setLoading(false); setLoadingMore(false); }
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await psychologistApi.getUnreadNotificationCount();
      if (response.success) {
        setUnreadCount(response.data.unread_count);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await psychologistApi.markNotificationAsRead(notificationId);
      
      // Update local state
      setNotifications(prev => 
        prev.map(notification => 
          notification.id === notificationId 
            ? { ...notification, is_read: true }
            : notification
        )
      );
      
      if (filter === 'unread') setTotal((count) => Math.max(0, count - 1));

      // Update unread count
      fetchUnreadCount();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await psychologistApi.markAllNotificationsAsRead();
      
      // Update local state
      setNotifications(prev => 
        prev.map(notification => ({ ...notification, is_read: true }))
      );
      
      if (filter === 'unread') setTotal(0);
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      await psychologistApi.deleteNotification(notificationId);
      
      // Remove from local state
      setNotifications(prev => 
        prev.filter(notification => notification.id !== notificationId)
      );
      const gone = notifications.filter((n) => n.id === notificationId);
      setTotal((count) => Math.max(0, count - counted(gone)));
      
      // Update unread count
      fetchUnreadCount();
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

  const ago = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

  const formatDateTime = (dateTimeString) => {
    const date = new Date(dateTimeString);
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTimeAgo = (dateTimeString) => {
    const now = new Date();
    const notificationTime = new Date(dateTimeString);
    const diffMs = now - notificationTime;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 60) {
      return ago(diffMins, 'minute');
    } else if (diffHours < 24) {
      return ago(diffHours, 'hour');
    } else {
      return ago(diffDays, 'day');
    }
  };

  if (loading) {
    return (
      <KitPage title="Notifications" maxWidth="max-w-4xl">
        <PageSpinner label="Loading notifications" />
      </KitPage>
    );
  }

  if (error) {
    return (
      <KitPage title="Notifications" maxWidth="max-w-4xl">
        <div role="alert" className="rounded-xl bg-status-no-show-bg px-4 py-3 text-body-regular text-status-no-show-text">
          {error}
        </div>
      </KitPage>
    );
  }

  return (
    <KitPage
      title="Notifications"
      maxWidth="max-w-4xl"
      actions={unreadCount > 0 ? (
        <Button size="small" leadingIcon={RiCheckDoubleLine} onClick={markAllAsRead}>
          Mark All Read
        </Button>
      ) : null}
    >
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label="Total" value={total} />
        <StatCard label="Unread" value={unreadCount} valueClassName={unreadCount > 0 ? 'text-status-needs-marking-text' : 'text-text-primary'} />
      </div>

      {/* Filter */}
      <Tabs selectedKey={filter} onSelectionChange={(k) => setFilter(String(k))}>
        <TabList aria-label="Notifications">
          <Tab id="all">All</Tab>
          <Tab id="unread" count={unreadCount > 0 ? unreadCount : undefined}>Unread</Tab>
        </TabList>
      </Tabs>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <div className={CARD}>
          <EmptyState
            icon={RiNotification3Line}
            message={filter === 'unread'
              ? 'No unread notifications. You\'re all caught up!'
              : 'No notifications yet. Notifications about session reschedules will appear here.'}
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={`${CARD} p-4 ${!notification.is_read ? 'border-l-4 border-l-accent-700' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body-semibold text-text-primary">
                      {notification.title}
                    </p>
                    {!notification.is_read && (
                      <Chip color="lime">New</Chip>
                    )}
                  </div>

                  <p className="break-words text-body-regular text-text-secondary">
                    {notification.message}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption-1-regular text-text-tertiary">
                    <span className="flex items-center gap-1"><RiCalendarLine className="size-3.5" aria-hidden />{formatDateTime(notification.created_at)}</span>
                    <span className="flex items-center gap-1"><RiTimeLine className="size-3.5" aria-hidden />{getTimeAgo(notification.created_at)}</span>
                    {notification.client_name && (
                      <span className="flex items-center gap-1"><RiUserLine className="size-3.5" aria-hidden />{notification.client_name}</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 gap-1">
                  {!notification.is_read && (
                    <Button
                      variant="ghost"
                      size="small"
                      iconOnly
                      leadingIcon={RiCheckLine}
                      onClick={() => markAsRead(notification.id)}
                      title="Mark as read"
                      aria-label="Mark as read"
                    />
                  )}

                  <Button
                    variant="ghost"
                    size="small"
                    iconOnly
                    leadingIcon={RiDeleteBinLine}
                    className="text-text-destructive"
                    onClick={() => deleteNotification(notification.id)}
                    title="Delete notification"
                    aria-label="Delete notification"
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {counted(notifications) < total && (
        <div className="flex justify-center">
          <Button variant="ghost" disabled={loadingMore} onClick={() => fetchNotifications(notifications)}>
            Load More Notifications
          </Button>
        </div>
      )}
    </KitPage>
  );
};

export default NotificationsPage;
