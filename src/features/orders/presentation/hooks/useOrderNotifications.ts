import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';

export interface NewOrderNotificationData {
  type?: string;
  orderId?: number;
  branchId?: number;
}

interface UseOrderNotificationsOptions {
  onNewOrder?: (payload: NewOrderNotificationData) => void;
}

export function useOrderNotifications({
  onNewOrder,
}: UseOrderNotificationsOptions = {}) {
  const handlerRef = useRef(onNewOrder);
  handlerRef.current = onNewOrder;

  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = notification.request.content
          .data as NewOrderNotificationData;
        if (data?.type === 'NEW_ORDER') {
          handlerRef.current?.(data);
        }
      },
    );

    const responseSub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content
          .data as NewOrderNotificationData;
        if (data?.type === 'NEW_ORDER') {
          handlerRef.current?.(data);
        }
      },
    );

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, []);
}