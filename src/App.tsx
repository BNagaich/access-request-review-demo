import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AnnouncerProvider, PickerProvider, StoreProvider } from './state/store';
import { AssistantHistoryProvider } from './state/assistantHistory';
import { ActivityLogScreen } from './screens/ActivityLogScreen';
import { ApprovalDetailScreen, ApprovalsScreen } from './screens/ApprovalsScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { QueueScreen } from './screens/QueueScreen';
import { ReferenceScreen } from './screens/ReferenceScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { AssistantScreen } from './screens/AssistantScreen';
import { TicketScreen } from './screens/TicketScreen';

export function App() {
  return (
    <StoreProvider>
      <AnnouncerProvider>
        <AssistantHistoryProvider>
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <PickerProvider>
            <Layout>
              <Routes>
                <Route path="/" element={<DashboardScreen />} />
                <Route path="/queue" element={<QueueScreen />} />
                <Route path="/ticket/:id" element={<TicketScreen />} />
                <Route path="/approvals" element={<ApprovalsScreen />} />
                <Route path="/approvals/:approvalId" element={<ApprovalDetailScreen />} />
                <Route path="/log" element={<ActivityLogScreen />} />
                <Route path="/reference" element={<ReferenceRedirect />} />
                <Route path="/reference/:tab" element={<ReferenceScreen />} />
                <Route path="/rules" element={<RulesRedirect />} />
                <Route path="/assistant" element={<Navigate to="/assistant/check" replace />} />
                <Route path="/assistant/:mode" element={<AssistantScreen />} />
                <Route path="*" element={<NotFoundScreen />} />
              </Routes>
            </Layout>
          </PickerProvider>
        </HashRouter>
        </AssistantHistoryProvider>
      </AnnouncerProvider>
    </StoreProvider>
  );
}

/** Old #/rules links keep working. */
function RulesRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/reference/rules${search}`} replace />;
}

function ReferenceRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/reference/rules${search}`} replace />;
}
