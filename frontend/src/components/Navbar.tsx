import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { TicketIcon } from './icons';

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-ultra-soft text-ultra' : 'text-slate hover:text-ink'}`;

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3">
        <NavLink to="/" className="mr-3 flex items-center gap-2 font-display text-xl font-bold tracking-tight text-ultra">
          <TicketIcon width={24} height={24} />
          Gatepass
        </NavLink>
        {user && (
          <>
            <NavLink to="/" end className={link}>
              Events
            </NavLink>
            <NavLink to="/bookings" className={link}>
              My bookings
            </NavLink>
            {user.role === 'admin' && (
              <NavLink to="/admin" className={link}>
                Manage events
              </NavLink>
            )}
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden text-sm text-slate sm:inline">{user.name}</span>
              <button
                type="button"
                className="btn btn-ghost min-h-9 px-3"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                Log out
              </button>
            </div>
          </>
        )}
      </nav>
    </header>
  );
}
