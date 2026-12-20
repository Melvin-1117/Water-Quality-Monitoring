import { useQueries, useQuery } from '@tanstack/react-query';
import {
  getAlerts,
  getFLRounds,
  getFLStatus,
  getLatestReadings,
  getNodeReadings,
  getNodes,
} from '@/lib/api';
import { POLL_INTERVAL_MS } from '@/lib/constants';
import type { AlertSeverity, Reading } from '@/types';

export function useNodes() {
  return useQuery({
    queryKey: ['nodes'],
    queryFn: getNodes,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useLatestReadings() {
  return useQuery({
    queryKey: ['readings', 'latest'],
    queryFn: getLatestReadings,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useMultiNodeReadings(nodeIds: string[], fromIso?: string, toIso?: string) {
  return useQueries({
    queries: nodeIds.map((nodeId) => ({
      queryKey: ['readings', nodeId, fromIso ?? null, toIso ?? null],
      queryFn: () => getNodeReadings(nodeId, { from: fromIso, to: toIso }),
      refetchInterval: POLL_INTERVAL_MS,
      enabled: Boolean(nodeId),
    })),
    combine: (results) => ({
      data: results.reduce<Record<string, Reading[]>>((acc, result, index) => {
        acc[nodeIds[index]] = result.data ?? [];
        return acc;
      }, {}),
      isLoading: results.some((r) => r.isLoading),
    }),
  });
}

export function useAlerts(params?: {
  status?: 'open' | 'resolved' | 'all';
  severity?: AlertSeverity | 'all';
}) {
  return useQuery({
    queryKey: ['alerts', params?.status ?? 'all', params?.severity ?? 'all'],
    queryFn: () => getAlerts(params),
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useFLStatus() {
  return useQuery({
    queryKey: ['fl', 'status'],
    queryFn: getFLStatus,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useFLRounds() {
  return useQuery({
    queryKey: ['fl', 'rounds'],
    queryFn: getFLRounds,
    refetchInterval: POLL_INTERVAL_MS,
  });
}
