import { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';

const QUEUE_KEY = 'mechanic_offline_queue';

function loadQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveQueue(queue) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function useOfflineQueue() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queue, setQueue] = useState(loadQueue);
  const [syncing, setSyncing] = useState(false);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Sync queue whenever we come back online
  useEffect(() => {
    if (isOnline && queue.length > 0) {
      syncQueue();
    }
  }, [isOnline]);

  const syncQueue = useCallback(async () => {
    if (syncing) return;
    const current = loadQueue();
    if (current.length === 0) return;

    setSyncing(true);
    const failed = [];

    for (const item of current) {
      try {
        await base44.entities.VehicleWalkAround.create(item.data);
      } catch {
        failed.push(item);
      }
    }

    saveQueue(failed);
    setQueue(failed);
    setSyncing(false);
  }, [syncing]);

  // Add an inspection to the offline queue
  const enqueue = useCallback((data) => {
    const item = { id: Date.now(), queuedAt: new Date().toISOString(), data };
    const updated = [...loadQueue(), item];
    saveQueue(updated);
    setQueue(updated);
  }, []);

  // Submit: online → direct API, offline → queue
  const submitInspection = useCallback(async (data) => {
    if (navigator.onLine) {
      await base44.entities.VehicleWalkAround.create(data);
      return { queued: false };
    } else {
      enqueue(data);
      return { queued: true };
    }
  }, [enqueue]);

  return { isOnline, queue, syncing, submitInspection, syncQueue };
}