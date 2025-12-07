import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
    Activity,
    CreditCard,
    Package,
    ShoppingCart,
    TrendingUp,
    AlertCircle,
    CheckCircle2
} from 'lucide-react'
import { healthAPI } from '../services/api'
import { Card, StatusBadge } from '../components/UI'

const Dashboard = () => {
    const [health, setHealth] = useState(null)
    const [circuitBreakers, setCircuitBreakers] = useState(null)
    const [queues, setQueues] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadDashboardData()
        const interval = setInterval(loadDashboardData, 10000) // Refresh every 10s
        return () => clearInterval(interval)
    }, [])

    const loadDashboardData = async () => {
        try {
            const [healthData, cbData, queueData] = await Promise.all([
                healthAPI.getHealth(),
                healthAPI.getCircuitBreakers(),
                healthAPI.getQueueStats()
            ])
            setHealth(healthData)
            setCircuitBreakers(cbData)
            setQueues(queueData)
        } catch (error) {
            console.error('Failed to load dashboard:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <div className="animate-spin w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full"></div>
            </div>
        )
    }

    const stats = [
        {
            label: 'System Status',
            value: health?.status || 'Unknown',
            icon: <Activity className="w-6 h-6" />,
            color: 'from-green-500 to-emerald-500',
            change: '+100%'
        },
        {
            label: 'Active Integrations',
            value: '7',
            icon: <TrendingUp className="w-6 h-6" />,
            color: 'from-blue-500 to-cyan-500',
            change: '+2 this week'
        },
        {
            label: 'Queue Jobs',
            value: queues?.totalProcessed || '0',
            icon: <Package className="w-6 h-6" />,
            color: 'from-purple-500 to-pink-500',
            change: 'Processing'
        },
        {
            label: 'Circuit Breakers',
            value: circuitBreakers?.totalBreakers || '0',
            icon: <ShoppingCart className="w-6 h-6" />,
            color: 'from-orange-500 to-red-500',
            change: 'Healthy'
        }
    ]

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h1 className="font-display text-4xl font-bold mb-2">Dashboard</h1>
                <p className="text-slate-600">Overview of your e-commerce integration platform</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, index) => (
                    <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                    >
                        <Card className="relative overflow-hidden">
                            <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${stat.color} opacity-10 rounded-full -mr-12 -mt-12`}></div>
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-sm text-slate-600 mb-1">{stat.label}</p>
                                    <p className="text-3xl font-bold">{stat.value}</p>
                                    <p className="text-xs text-success-600 mt-2">{stat.change}</p>
                                </div>
                                <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center text-white`}>
                                    {stat.icon}
                                </div>
                            </div>
                        </Card>
                    </motion.div>
                ))}
            </div>

            {/* Services Status */}
            <Card>
                <h2 className="text-2xl font-bold mb-6">System Services</h2>
                <div className="grid md:grid-cols-3 gap-4">
                    {health?.services && Object.entries(health.services).map(([service, status]) => (
                        <div key={service} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                            <span className="capitalize font-medium">{service}</span>
                            <StatusBadge status={status} />
                        </div>
                    ))}
                </div>
            </Card>

            {/* Circuit Breakers */}
            <Card>
                <h2 className="text-2xl font-bold mb-6">Circuit Breakers</h2>
                <div className="space-y-3">
                    {circuitBreakers?.breakers?.map((breaker) => (
                        <div key={breaker.name} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                            <div>
                                <span className="font-medium">{breaker.name}</span>
                                <p className="text-sm text-slate-600">
                                    Failures: {breaker.failures} / {breaker.threshold}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {breaker.state === 'CLOSED' ? (
                                    <CheckCircle2 className="w-5 h-5 text-success-500" />
                                ) : (
                                    <AlertCircle className="w-5 h-5 text-warning-500" />
                                )}
                                <span className={`px-3 py-1 rounded-full text-sm font-medium ${breaker.state === 'CLOSED' ? 'bg-success-100 text-success-700' : 'bg-warning-100 text-warning-700'
                                    }`}>
                                    {breaker.state}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </Card>

            {/* Queue Statistics */}
            <Card>
                <h2 className="text-2xl font-bold mb-6">Queue Processing</h2>
                <div className="grid md:grid-cols-4 gap-4">
                    <div className="p-4 bg-blue-50 rounded-lg">
                        <p className="text-sm text-blue-600 mb-1">Waiting</p>
                        <p className="text-2xl font-bold text-blue-700">{queues?.waiting || 0}</p>
                    </div>
                    <div className="p-4 bg-yellow-50 rounded-lg">
                        <p className="text-sm text-yellow-600 mb-1">Active</p>
                        <p className="text-2xl font-bold text-yellow-700">{queues?.active || 0}</p>
                    </div>
                    <div className="p-4 bg-green-50 rounded-lg">
                        <p className="text-sm text-green-600 mb-1">Completed</p>
                        <p className="text-2xl font-bold text-green-700">{queues?.completed || 0}</p>
                    </div>
                    <div className="p-4 bg-red-50 rounded-lg">
                        <p className="text-sm text-red-600 mb-1">Failed</p>
                        <p className="text-2xl font-bold text-red-700">{queues?.failed || 0}</p>
                    </div>
                </div>
            </Card>
        </div>
    )
}

export default Dashboard
