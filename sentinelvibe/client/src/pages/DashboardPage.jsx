import { Link } from 'react-router-dom';
import { Panel } from '../components/ui.jsx';

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Security Overview</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Manage verified projects and review deterministic security assessments.
        </p>
      </div>
      <Panel className="p-6">
        <p className="text-sm text-[#A1A1AA]">
          Full overview analytics are populated in Phase 5. Start by managing your{' '}
          <Link to="/projects" className="text-[#FAFAFA] underline">projects</Link>.
        </p>
      </Panel>
    </div>
  );
}
