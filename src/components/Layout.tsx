import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Button } from './ui/button';
import { ModeToggle } from './mode-toggle';
import { 
  Activity, 
  Settings, 
  Tags, 
  BarChart3,
  Monitor
} from 'lucide-react';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const navItems = [
    { path: '/', label: 'Dashboard', icon: BarChart3 },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/keywords', label: 'Keywords', icon: Tags },
    { path: '/activity', label: 'Activity', icon: Activity },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center">
          <div className="flex items-center space-x-2">
            <Monitor className="h-6 w-6" />
            <span className="font-semibold">FWGS Monitor</span>
          </div>
          
          <nav className="ml-8 flex items-center space-x-4">
            {navItems.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) =>
                  `flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          
          <div className="ml-auto">
            <ModeToggle />
          </div>
        </div>
      </header>
      
      <main className="container py-6">
        {children}
      </main>
    </div>
  );
}