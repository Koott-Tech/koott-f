'use client';

import React, { useState, useEffect } from 'react';
import { psychologistApi } from '../../../lib/backendApi';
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

const NotificationsPage = () => {
  const { user, token } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' or 'unread'

  useEffect(() => {
    if (user && token) {
      fetchNotifications();
      fetchUnreadCount();
    }
  }, [user, token, filter]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filter === 'unread') {
        params.unread_only = true;
      }
      
      const response = await psychologistApi.getNotifications(params);
      if (response.success) {
        setNotifications(response.data.notifications);
      } else {
        setError('Failed to fetch notifications');
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
      setError('Failed to load notifications');
    } finally {
      setLoading(false);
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
      
      // Update unread count
      fetchUnreadCount();
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  };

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
      return `${diffMins} minutes ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hours ago`;
    } else {
      return `${diffDays} days ago`;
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
        <StatCard label="Total" value={notifications.length} />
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

      {/* Load More Button (for future pagination) */}
      {notifications.length > 0 && (
        <div className="flex justify-center">
          <Button variant="ghost">
            Load More Notifications
          </Button>
        </div>
      )}
    </KitPage>
  );
};

export default NotificationsPage;
