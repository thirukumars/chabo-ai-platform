import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, MessageSquareText, LogOut } from 'lucide-react';

export default function Layout({ onLogout }: { onLogout: () => void }) {
    const location = useLocation();

    const navLinks = [
        { name: 'Dashboard', path: '/', icon: LayoutDashboard },
        { name: 'Chat Logs', path: '/logs', icon: MessageSquareText },
    ];

    return (
        <div className="flex h-screen bg-slate-50 text-slate-800">
            {/* Sidebar */}
            <div className="w-64 bg-white border-r border-slate-200 p-6 flex flex-col">
                <div className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600 mb-10">
                    Chabo SaaS
                </div>
                <nav className="flex-1 space-y-2">
                    {navLinks.map((link) => {
                        const isActive = location.pathname === link.path;
                        const Icon = link.icon;

                        return (
                            <Link
                                key={link.name}
                                to={link.path}
                                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg font-medium transition-colors ${isActive
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                <Icon size={18} />
                                {link.name}
                            </Link>
                        )
                    })}
                </nav>

                <div className="mt-auto pt-6 border-t border-slate-200">
                    <button
                        onClick={onLogout}
                        className="flex items-center gap-3 px-4 py-2 text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-lg w-full transition-colors text-sm font-medium"
                    >
                        <LogOut size={16} />
                        Sign Out
                    </button>
                    <div className="text-xs text-slate-400 mt-4 px-4">v1.0.0 - Beta Dash</div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className="bg-white border-b border-slate-200 px-8 py-4 flex justify-between items-center z-10 sticky top-0">
                    <h1 className="text-xl font-semibold capitalize flex items-center gap-4">
                        {location.pathname === '/' ? 'Dashboard Overview' : location.pathname.substring(1)}

                        {location.pathname === '/' && (
                            <button
                                className="text-xs tracking-wider bg-blue-600 hover:bg-blue-700 text-white font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5 transition-all shadow-sm"
                                onClick={() => {
                                    // Expose imperative modal call to the child context easily for the MVP by clicking a hidden id
                                    const btn = document.getElementById('new-tenant-trigger');
                                    if (btn) btn.click();
                                }}
                            >
                                <Users size={14} /> NEW BUSINESS
                            </button>
                        )}
                    </h1>
                    <div className="flex items-center gap-4">
                        <span className="text-xs font-semibold tracking-wide uppercase bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                            Live System
                        </span>
                        <div className="w-9 h-9 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-full text-white flex items-center justify-center font-bold shadow-sm border border-blue-700/50">
                            AD
                        </div>
                    </div>
                </header>

                {/* Dynamic Content */}
                <main className="flex-1 overflow-y-auto p-8 bg-slate-50/50">
                    <div className="max-w-7xl mx-auto">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    );
}
