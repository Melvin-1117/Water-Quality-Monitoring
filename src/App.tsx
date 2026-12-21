import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AlertsPage } from '@/pages/AlertsPage';
import { NodeDetailPage } from '@/pages/NodeDetailPage';
import { NodesPage } from '@/pages/NodesPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { TrendsPage } from '@/pages/TrendsPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="nodes" element={<NodesPage />} />
          <Route path="nodes/:nodeId" element={<NodeDetailPage />} />
          <Route path="trends" element={<TrendsPage />} />
          <Route path="alerts" element={<AlertsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
