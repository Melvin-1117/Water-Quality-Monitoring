import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { OverviewPage } from '@/pages/OverviewPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route
            path="nodes"
            element={
              <PlaceholderPage
                title="Nodes"
                description="All ESP32 monitoring nodes and their latest communication status"
              />
            }
          />
          <Route
            path="nodes/:nodeId"
            element={
              <PlaceholderPage
                title="Node details"
                description="Parameter readings and history charts for this monitoring location"
              />
            }
          />
          <Route
            path="trends"
            element={
              <PlaceholderPage
                title="Trends"
                description="Compare water quality parameters across nodes and time ranges"
              />
            }
          />
          <Route
            path="alerts"
            element={
              <PlaceholderPage
                title="Alerts"
                description="Filterable log of detected abnormal patterns and node status events"
              />
            }
          />
          <Route
            path="federated-learning"
            element={
              <PlaceholderPage
                title="Federated learning"
                description="Flower FedAvg round history, participation, and model metrics"
              />
            }
          />
          <Route
            path="settings"
            element={
              <PlaceholderPage
                title="Settings"
                description="Alert thresholds per water quality parameter"
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
