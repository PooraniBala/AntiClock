import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ActivityFeedPage } from './features/activity/pages/ActivityFeedPage';
import { TaskBoardPage } from './features/activity/pages/TaskBoardPage';
import { CalendarPage } from './features/activity/pages/CalendarPage';
import { LeadListPage } from './features/lead/pages/LeadListPage';
import { LeadFormPage } from './features/lead/pages/LeadFormPage';
import { LeadKanbanPage } from './features/lead/pages/LeadKanbanPage';
import { LeadDetailPage } from './features/lead/pages/LeadDetailPage';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './features/auth/pages/LoginPage';
import { RegisterPage } from './features/auth/pages/RegisterPage';
import { TwoFAPage } from './features/auth/pages/TwoFAPage';
import { ForgotPasswordPage } from './features/auth/pages/ForgotPasswordPage';
import { AccountListPage } from './features/account/pages/AccountListPage';
import { AccountFormPage } from './features/account/pages/AccountFormPage';
import { Account360Page } from './features/account/pages/Account360Page';
import { ContactListPage } from './features/contact/pages/ContactListPage';
import { ContactFormPage } from './features/contact/pages/ContactFormPage';
import { PipelineKanbanPage } from './features/pipeline/pages/PipelineKanbanPage';
import { DealListPage } from './features/pipeline/pages/DealListPage';
import { DealFormPage } from './features/pipeline/pages/DealFormPage';
import { DealDetailPage } from './features/pipeline/pages/DealDetailPage';
import { ProposalBuilderPage } from './features/pipeline/pages/ProposalBuilderPage';
import { KbListPage } from './features/kb/pages/KbListPage';
import { ArticleEditorPage } from './features/kb/pages/ArticleEditorPage';
import { ArticleViewPage } from './features/kb/pages/ArticleViewPage';
import { SlaConfigPage } from './features/sla/pages/SlaConfigPage';
import { SlaCompliancePage } from './features/sla/pages/SlaCompliancePage';
import { TicketQueuePage } from './features/ticket/pages/TicketQueuePage';
import { TicketFormPage } from './features/ticket/pages/TicketFormPage';
import { TicketDetailPage } from './features/ticket/pages/TicketDetailPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000,
    },
  },
});

function App(): React.ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/2fa" element={<TwoFAPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Protected routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Activity routes */}
            <Route path="/activities" element={<ProtectedRoute><ActivityFeedPage /></ProtectedRoute>} />
            <Route path="/tasks" element={<ProtectedRoute><TaskBoardPage /></ProtectedRoute>} />
            <Route path="/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />

            {/* Lead routes */}
            <Route path="/leads" element={<ProtectedRoute><LeadListPage /></ProtectedRoute>} />
            <Route path="/leads/new" element={<ProtectedRoute><LeadFormPage /></ProtectedRoute>} />
            <Route path="/leads/kanban" element={<ProtectedRoute><LeadKanbanPage /></ProtectedRoute>} />
            <Route path="/leads/:id" element={<ProtectedRoute><LeadDetailPage /></ProtectedRoute>} />
            <Route path="/leads/:id/edit" element={<ProtectedRoute><LeadFormPage /></ProtectedRoute>} />

            {/* Account routes */}
            <Route path="/accounts" element={<ProtectedRoute><AccountListPage /></ProtectedRoute>} />
            <Route path="/accounts/new" element={<ProtectedRoute><AccountFormPage /></ProtectedRoute>} />
            <Route path="/accounts/:id" element={<ProtectedRoute><Account360Page /></ProtectedRoute>} />
            <Route path="/accounts/:id/edit" element={<ProtectedRoute><AccountFormPage /></ProtectedRoute>} />

            {/* Contact routes */}
            <Route path="/contacts" element={<ProtectedRoute><ContactListPage /></ProtectedRoute>} />
            <Route path="/contacts/new" element={<ProtectedRoute><ContactFormPage /></ProtectedRoute>} />
            <Route path="/contacts/:id/edit" element={<ProtectedRoute><ContactFormPage /></ProtectedRoute>} />

            {/* Pipeline routes */}
            <Route path="/pipeline" element={<ProtectedRoute><PipelineKanbanPage /></ProtectedRoute>} />
            <Route path="/pipeline/deals" element={<ProtectedRoute><DealListPage /></ProtectedRoute>} />
            <Route path="/pipeline/deals/new" element={<ProtectedRoute><DealFormPage /></ProtectedRoute>} />
            <Route path="/pipeline/deals/:id" element={<ProtectedRoute><DealDetailPage /></ProtectedRoute>} />
            <Route path="/pipeline/deals/:id/edit" element={<ProtectedRoute><DealFormPage /></ProtectedRoute>} />
            <Route path="/pipeline/deals/:id/proposals" element={<ProtectedRoute><ProposalBuilderPage /></ProtectedRoute>} />

            {/* Ticket routes */}
            <Route path="/tickets" element={<ProtectedRoute><TicketQueuePage /></ProtectedRoute>} />
            <Route path="/tickets/new" element={<ProtectedRoute><TicketFormPage /></ProtectedRoute>} />
            <Route path="/tickets/:id" element={<ProtectedRoute><TicketDetailPage /></ProtectedRoute>} />

            {/* SLA routes */}
            <Route path="/sla/config" element={<ProtectedRoute><SlaConfigPage /></ProtectedRoute>} />
            <Route path="/sla/compliance" element={<ProtectedRoute><SlaCompliancePage /></ProtectedRoute>} />

            {/* Knowledge Base routes */}
            <Route path="/kb" element={<ProtectedRoute><KbListPage /></ProtectedRoute>} />
            <Route path="/kb/new" element={<ProtectedRoute><ArticleEditorPage /></ProtectedRoute>} />
            <Route path="/kb/:id" element={<ProtectedRoute><ArticleViewPage /></ProtectedRoute>} />
            <Route path="/kb/:id/edit" element={<ProtectedRoute><ArticleEditorPage /></ProtectedRoute>} />

            {/* 404 */}
            <Route
              path="*"
              element={
                <div className="flex items-center justify-center min-h-screen bg-[#f4f5f0]">
                  <div className="text-center">
                    <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
                    <p className="text-gray-500">Page not found</p>
                  </div>
                </div>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
