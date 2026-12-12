import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AnnouncerProvider, PickerProvider, StoreProvider } from './state/store';
import { ActivityLogScreen } from './screens/ActivityLogScreen';
import { ApprovalDetailScreen, ApprovalsScreen } from './screens/ApprovalsScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { QueueScreen } from './screens/QueueScreen';
import { RulesScreen } from './screens/RulesScreen';
import { TicketScreen } from './screens/TicketScreen';

export function App() {
  return (
    <StoreProvider>
      <AnnouncerProvider>
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <PickerProvider>
            <Layout>
              <Routes>
                <Route path="/" element={<Navigate to="/queue" replace />} />
                <Route path="/queue" element={<QueueScreen />} />
                <Route path="/ticket/:id" element={<TicketScreen />} />
                <Route path="/approvals" element={<ApprovalsScreen />} />
                <Route path="/approvals/:approvalId" element={<ApprovalDetailScreen />} />
                <Route path="/log" element={<ActivityLogScreen />} />
                <Route path="/rules" element={<RulesScreen />} />
                <Route path="*" element={<NotFoundScreen />} />
              </Routes>
            </Layout>
          </PickerProvider>
        </HashRouter>
      </AnnouncerProvider>
    </StoreProvider>
  );
}
