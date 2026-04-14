import Sidebar from '@/components/Sidebar';
import AiAssistantCopilot from '@/components/AiAssistantCopilot';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-content">{children}</div>
      <AiAssistantCopilot />
    </div>
  );
}
