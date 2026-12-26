import { ArrowRight, BarChart3, CheckCircle2, Fingerprint, Headphones, LayoutDashboard, Rocket, ShieldCheck, Users, Wrench, LifeBuoy, type LucideIcon } from 'lucide-react';

export type AdminWorkspace = 'overview' | 'people' | 'content' | 'launch' | 'didit' | 'contributors' | 'finance' | 'security' | 'assistance' | 'tools' | 'intelligence';

type Props = {
  active: AdminWorkspace;
  onChange: (workspace: AdminWorkspace) => void;
  pendingApplications: number;
  pendingImages: number;
  pendingScripts: number;
  openAlerts: number;
};

const sections: { id: AdminWorkspace; label: string; detail: string; icon: LucideIcon }[] = [
  { id: 'intelligence', label: 'Intelligence', detail: 'Business analytics and governance', icon: BarChart3 },
  { id: 'overview', label: 'Overview', detail: 'What needs attention', icon: LayoutDashboard },
  { id: 'people', label: 'People', detail: 'Accounts and testers', icon: Users },
  { id: 'content', label: 'Content', detail: 'Approvals and moderation', icon: Headphones },
  { id: 'launch', label: 'Launch', detail: 'Release readiness', icon: Rocket },
  { id: 'didit', label: 'Didit', detail: 'Age checks and dashboard', icon: Fingerprint },
  { id: 'contributors', label: 'Contributors', detail: 'Commitments and equal-share pool', icon: Users },
  { id: 'finance', label: 'Finance', detail: 'Revenue and payouts', icon: BarChart3 },
  { id: 'security', label: 'Safety', detail: 'Alerts and activity', icon: ShieldCheck },
  { id: 'assistance', label: 'Assistance', detail: 'Accounts and recovery', icon: LifeBuoy },
  { id: 'tools', label: 'Tools', detail: 'Mail, previews and branding', icon: Wrench },
];

export default function AdminWorkspaceTabs({ active, onChange, pendingApplications, pendingImages, pendingScripts, openAlerts }: Props) {
  const count = (id: AdminWorkspace) => id === 'content' ? pendingApplications + pendingImages + pendingScripts : id === 'security' ? openAlerts : 0;

  return (
    <nav className={active === 'overview' ? 'nj-owner-workspaces' : 'nj-owner-workspaces nj-owner-workspaces-compact'} aria-label="Administrator workspaces">
      {sections.map((section) => {
        const Icon = section.icon;
        const pending = count(section.id);
        return (
          <button
            type="button"
            key={section.id}
            className={active === section.id ? 'nj-owner-workspace active' : 'nj-owner-workspace'}
            aria-current={active === section.id ? 'page' : undefined}
            onClick={() => onChange(section.id)}
          >
            <span className="nj-owner-workspace-icon"><Icon size={19} aria-hidden="true"/></span>
            <span className="nj-owner-workspace-copy"><strong>{section.label}</strong><small>{section.detail}</small></span>
            {pending > 0 ? <span className="nj-owner-workspace-count" aria-label={pending + ' items requiring review'}>{pending > 99 ? '99+' : pending}</span> : active === section.id ? <CheckCircle2 size={15} className="nj-owner-workspace-selected" aria-hidden="true"/> : <ArrowRight size={14} className="nj-owner-workspace-arrow" aria-hidden="true"/>}
          </button>
        );
      })}
    </nav>
  );
}
