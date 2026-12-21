import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acknowledgeAlert,
  DEMO_CONTROLS_ENABLED,
  getAlerts,
  getDashboardSummary,
  getLatestReadings,
  getNodeReadings,
  getNodes,
  getSimStatus,
  IS_MOCK_MODE,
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

export function useNodeReadings(nodeId: string, minutes = 15) {
  return useQuery({
    queryKey: ['readings', nodeId, minutes],
    queryFn: () => getNodeReadings(nodeId, { minutes }),
    refetchInterval: POLL_INTERVAL_MS,
    enabled: Boolean(nodeId),
  });
}

export function useMultiNodeReadings(nodeIds: string[], minutes = 15) {
  const uniqueIds = Array.from(new Set(nodeIds.filter(Boolean)));
  return useQueries({
    queries: uniqueIds.map((nodeId) => ({
      queryKey: ['readings', nodeId, minutes],
      queryFn: () => getNodeReadings(nodeId, { minutes }),
      refetchInterval: POLL_INTERVAL_MS,
      enabled: Boolean(nodeId),
    })),
    combine: (results) => ({
      data: results.reduce<Record<string, Reading[]>>((acc, result, index) => {
        acc[uniqueIds[index]] = result.data ?? [];
        return acc;
      }, {}),
      isLoading: results.some((r) => r.isLoading),
      isError: results.some((r) => r.isError),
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

export function useDashboardSummary() {
  return useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: getDashboardSummary,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useSimStatus() {
  return useQuery({
    queryKey: ['sim', 'status'],
    queryFn: getSimStatus,
    refetchInterval: 2_000,
    enabled: !IS_MOCK_MODE && DEMO_CONTROLS_ENABLED,
    retry: false,
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alertId: string) => acknowledgeAlert(alertId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
      queryClient.invalidateQueries({ queryKey: ['nodes'] });
    },
  });
}
