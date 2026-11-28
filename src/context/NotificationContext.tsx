import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { useAuth } from '@/src/context/AuthContext';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/src/services/notificationService';
import { fetchTotalUnreadMessages } from '@/src/services/messagingService';
import type { Notification } from '@/src/types/database';

interface NotificationContextValue {
  notifications: Notification[];
  unreadNotificationCount: number;
  unreadMessageCount: number;
  loading: boolean;
  refreshNotifications: () => Promise<void>;
  refreshUnreadMessages: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadMessageCount, setUnreadMessageCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const refreshNotifications = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setNotifications([]);
      return;
    }
    setLoading(true);
    try {
      const items = await fetchNotifications(user.id);
      setNotifications(items);
    } catch {
      // Fail silently on background poll
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const refreshUnreadMessages = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setUnreadMessageCount(0);
      return;
    }
    try {
      const count = await fetchTotalUnreadMessages(user.id);
      setUnreadMessageCount(count);
    } catch {
      // Ignore background count errors
    }
  }, [user?.id]);

  useEffect(() => {
    refreshNotifications();
    refreshUnreadMessages();
  }, [refreshNotifications, refreshUnreadMessages]);

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`user-alerts-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          refreshNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        () => {
          refreshUnreadMessages();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, refreshNotifications, refreshUnreadMessages]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await markNotificationRead(id);
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!user?.id) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await markAllNotificationsRead(user.id);
  }, [user?.id]);

  const unreadNotificationCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadNotificationCount,
        unreadMessageCount,
        loading,
        refreshNotifications,
        refreshUnreadMessages,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return ctx;
}
