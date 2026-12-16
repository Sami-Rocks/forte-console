import { Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from '@/components/layout/Shell';
import { Activity, AppDetail, Finances, Overview, Uptime } from '@/pages/dashboard/views/Dashboard';

export default function Main() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Overview />} />
        <Route path="uptime" element={<Uptime />} />
        <Route path="finances" element={<Finances />} />
        <Route path="activity" element={<Activity />} />
        <Route path="apps/:appId" element={<AppDetail />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
