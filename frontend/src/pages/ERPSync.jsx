import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Database, RefreshCw, FileText, Package } from 'lucide-react'
import { Card, Button, StatusBadge } from '../components/UI'
import toast from 'react-hot-toast'

const ERPSync = () => {
    const [syncStatus, setSyncStatus] = useState({
        productSync: { lastRun: null, status: 'idle', itemsProcessed: 0 },
        orderSync: { lastRun: null, status: 'idle', itemsProcessed: 0 },
        inventorySync: { lastRun: null, status: 'idle', itemsProcessed: 0 },
    })

    const syncJobs = [
        {
            name: 'Product Sync',
            description: 'Sync products from Bling ERP to e-commerce',
            frequency: 'Every 30 minutes',
            icon: <Package className="w-6 h-6" />,
            color: 'from-blue-500 to-cyan-500',
            key: 'productSync',
        },
        {
            name: 'Inventory Sync',
            description: 'Update stock levels from ERP',
            frequency: 'Every 15 minutes',
            icon: <Database className="w-6 h-6" />,
            color: 'from-green-500 to-emerald-500',
            key: 'inventorySync',
        },
        {
            name: 'Order Sync',
            description: 'Push orders to Bling and fetch invoices',
            frequency: 'Every 5 minutes',
            icon: <FileText className="w-6 h-6" />,
            color: 'from-purple-500 to-pink-500',
            key: 'orderSync',
        },
    ]

    const handleManualSync = (jobKey) => {
        toast.success(`${jobKey} triggered manually`)
        setSyncStatus(prev => ({
            ...prev,
            [jobKey]: {
                ...prev[jobKey],
                status: 'running',
                lastRun: new Date(),
            }
        }))

        // Simulate sync completion
        setTimeout(() => {
            setSyncStatus(prev => ({
                ...prev,
                [jobKey]: {
                    ...prev[jobKey],
                    status: 'completed',
                    itemsProcessed: Math.floor(Math.random() * 50) + 10,
                }
            }))
            toast.success(`${jobKey} completed successfully!`)
        }, 3000)
    }

    return (
        <div className="space-y-8 animate-fade-in max-w-5xl">
            <div>
                <h1 className="font-display text-4xl font-bold mb-2">ERP Synchronization</h1>
                <p className="text-slate-600">Monitor and manage bidirectional sync with Bling ERP</p>
            </div>

            {/* Status Overview */}
            <div className="grid md:grid-cols-3 gap-6">
                <Card>
                    <div className="text-center">
                        <div className="w-16 h-16 mx-auto rounded-full bg-success-100 flex items-center justify-center text-success-600 mb-4">
                            <Database className="w-8 h-8" />
                        </div>
                        <p className="text-2xl font-bold">Connected</p>
                        <p className="text-sm text-slate-600 mt-1">Bling ERP Status</p>
                    </div>
                </Card>

                <Card>
                    <div className="text-center">
                        <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 flex items-center justify-center text-blue-600 mb-4">
                            <RefreshCw className="w-8 h-8" />
                        </div>
                        <p className="text-2xl font-bold">4</p>
                        <p className="text-sm text-slate-600 mt-1">Scheduled Jobs</p>
                    </div>
                </Card>

                <Card>
                    <div className="text-center">
                        <div className="w-16 h-16 mx-auto rounded-full bg-purple-100 flex items-center justify-center text-purple-600 mb-4">
                            <Package className="w-8 h-8" />
                        </div>
                        <p className="text-2xl font-bold">250+</p>
                        <p className="text-sm text-slate-600 mt-1">Items Synced Today</p>
                    </div>
                </Card>
            </div>

            {/* Sync Jobs */}
            <div>
                <h2 className="text-2xl font-bold mb-6">Automated Sync Jobs</h2>
                <div className="space-y-4">
                    {syncJobs.map((job, index) => (
                        <motion.div
                            key={job.key}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                        >
                            <Card>
                                <div className="flex items-start justify-between">
                                    <div className="flex gap-4 flex-1">
                                        <div className={`w-14 h-14 rounded-lg bg-gradient-to-br ${job.color} flex items-center justify-center text-white flex-shrink-0`}>
                                            {job.icon}
                                        </div>

                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="text-xl font-bold">{job.name}</h3>
                                                <StatusBadge status={syncStatus[job.key].status} />
                                            </div>
                                            <p className="text-slate-600 mb-2">{job.description}</p>
                                            <div className="flex gap-4 text-sm text-slate-500">
                                                <span>🕐 {job.frequency}</span>
                                                {syncStatus[job.key].lastRun && (
                                                    <span>Last run: {new Date(syncStatus[job.key].lastRun).toLocaleTimeString()}</span>
                                                )}
                                                {syncStatus[job.key].itemsProcessed > 0 && (
                                                    <span>Items: {syncStatus[job.key].itemsProcessed}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <Button
                                        onClick={() => handleManualSync(job.key)}
                                        loading={syncStatus[job.key].status === 'running'}
                                        variant="secondary"
                                        className="flex-shrink-0"
                                    >
                                        <RefreshCw className="w-4 h-4 mr-2" />
                                        Run Now
                                    </Button>
                                </div>
                            </Card>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Sync Features */}
            <Card>
                <h2 className="text-2xl font-bold mb-6">ERP Integration Features</h2>
                <div className="grid md:grid-cols-2 gap-6">
                    {[
                        {
                            title: 'Bidirectional Product Sync',
                            features: ['Product creation', 'Price updates', 'Description sync', 'Image sync']
                        },
                        {
                            title: 'Order Management',
                            features: ['Order push to ERP', 'Invoice fetching', 'Status updates', 'Customer data sync']
                        },
                        {
                            title: 'Inventory Control',
                            features: ['Real-time stock levels', 'Multi-warehouse support', 'Stock reservations', 'Low stock alerts']
                        },
                        {
                            title: 'Data Mapping',
                            features: ['Custom field mapping', 'Category mapping', 'Variant sync', 'Attribute mapping']
                        },
                    ].map((section, index) => (
                        <motion.div
                            key={section.title}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 + index * 0.1 }}
                            className="p-4 bg-slate-50 rounded-lg"
                        >
                            <h3 className="font-bold mb-3">{section.title}</h3>
                            <ul className="space-y-2">
                                {section.features.map(feature => (
                                    <li key={feature} className="flex items-center gap-2 text-sm text-slate-600">
                                        <div className="w-1.5 h-1.5 rounded-full bg-primary-600"></div>
                                        {feature}
                                    </li>
                                ))}
                            </ul>
                        </motion.div>
                    ))}
                </div>
            </Card>
        </div>
    )
}

export default ERPSync
