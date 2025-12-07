import { Link, Outlet, useLocation } from 'react-router-dom'
import {
    LayoutDashboard,
    CreditCard,
    Package,
    ShoppingCart,
    Database,
    Menu,
    X
} from 'lucide-react'
import { useState } from 'react'

const Layout = () => {
    const location = useLocation()
    const [sidebarOpen, setSidebarOpen] = useState(false)

    const navigation = [
        { name: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
        { name: 'Payments', path: '/payments', icon: <CreditCard className="w-5 h-5" /> },
        { name: 'Logistics', path: '/logistics', icon: <Package className="w-5 h-5" /> },
        { name: 'Marketplace', path: '/marketplace', icon: <ShoppingCart className="w-5 h-5" /> },
        { name: 'ERP Sync', path: '/erp-sync', icon: <Database className="w-5 h-5" /> },
    ]

    return (
        <div className="min-h-screen flex">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="p-6">
                    <Link to="/" className="flex items-center gap-2 font-display text-2xl font-bold bg-gradient-to-r from-primary-600 to-purple-600 bg-clip-text text-transparent">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-600 to-purple-600"></div>
                        E-commerce
                    </Link>
                </div>

                <nav className="px-4 space-y-1">
                    {navigation.map((item) => {
                        const isActive = location.pathname === item.path
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`flex items-center gap-3 px-4 py-3 rounded-lg font-medium transition-all ${isActive
                                        ? 'bg-primary-50 text-primary-700'
                                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                    }`}
                                onClick={() => setSidebarOpen(false)}
                            >
                                {item.icon}
                                {item.name}
                            </Link>
                        )
                    })}
                </nav>
            </aside>

            {/* Mobile overlay */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Main Content */}
            <div className="flex-1 lg:ml-64">
                {/* Top bar */}
                <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
                    <div className="flex items-center justify-between px-6 py-4">
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
                        >
                            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                        </button>

                        <div className="text-sm text-slate-600">
                            <span className="hidden sm:inline">Backend: </span>
                            <span className="font-medium text-success-600">● Connected</span>
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    )
}

export default Layout
