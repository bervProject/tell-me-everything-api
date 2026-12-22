import { useCallback, useEffect, useRef, useState } from 'react';
import feathersClient from '../feathersClient';

/**
 * Returns the number of unread messages for the signed-in user.
 * Loads on mount and refetches on `message` created/patched events.
 * A failed request keeps the previous count.
 */
export default function useUnreadCount(): number {
  const [count, setCount] = useState(0);
  const mounted = useRef(true);

  const refetch = useCallback(async () => {
    try {
      const result: { total?: number } | undefined = await feathersClient
        .service('message')
        .find({ query: { openedAt: null, $limit: 0 } });
      const total = result && result.total;
      if (mounted.current && typeof total === 'number') {
        setCount(total);
      }
    } catch {
      // keep the previous count
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const service = feathersClient.service('message');
    const handler = () => {
      refetch();
    };
    refetch();
    service.on('created', handler);
    service.on('patched', handler);
    return () => {
      mounted.current = false;
      service.removeListener('created', handler);
      service.removeListener('patched', handler);
    };
  }, [refetch]);

  return count;
}

export { useUnreadCount };
