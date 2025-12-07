import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
    CreditCard,
    Package,
    ShoppingCart,
    Database,
    Zap,
    Shield,
    ArrowRight,
    CheckCircle2
} from 'lucide-react'

const Homepage = () => {
    const features = [
        {
            icon: <CreditCard className="w-8 h-8" />,
            title: 'Payment Processing',
            description: 'Multi-gateway routing with Stripe & Mercado Pago',
            color: 'from-blue-500 to-cyan-500'
        },
        {
            icon: <Package className="w-8 h-8" />,
            title: 'Logistics Management',
            description: 'Freight quotes, labels & tracking with Correios & Melhor Envio',
            color: 'from-purple-500 to-pink-500'
        },
        {
            icon: <ShoppingCart className="w-8 h-8" />,
            title: 'Marketplace Integration',
            description: 'Product publishing & order sync for Mercado Livre & Shopee',
            color: 'from-orange-500 to-red-500'
        },
        {
            icon: <Database className="w-8 h-8" />,
            title: 'ERP Synchronization',
            description: 'Bidirectional sync with Bling for products, orders & inventory',
            color: 'from-green-500 to-emerald-500'
        }
    ]

    const stats = [
        { label: 'Orchestrators', value: '3', suffix: '' },
        { label: 'Integrations', value: '7', suffix: '+' },
        { label: 'API Endpoints', value: '16', suffix: '+' },
        { label: 'Uptime', value: '99.9', suffix: '%' }
    ]

    return (
        <div className="min-h-screen">
            {/* Hero Section */}
            <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-primary-900 to-slate-900">
                {/* Animated background */}
                <div className="absolute inset-0 opacity-20">
                    <div className="absolute top-10 left-10 w-72 h-72 bg-primary-500 rounded-full filter blur-3xl animate-pulse-slow"></div>
                    <div className="absolute bottom-10 right-10 w-96 h-96 bg-purple-500 rounded-full filter blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }}></div>
                </div>

                <div className="relative max-w-7xl mx-auto px-6 py-24">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8 }}
                        className="text-center"
                    >
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500/20 backdrop-blur-sm border border-primary-400/30 rounded-full text-primary-300 mb-8"
                        >
                            <Zap className="w-4 h-4" />
                            <span className="text-sm font-medium">Production-Ready Integration Platform</span>
                        </motion.div>

                        <h1 className="font-display text-6xl md:text-7xl font-bold text-white mb-6">
                            E-commerce Integration
                            <span className="block bg-gradient-to-r from-primary-400 to-purple-400 bg-clip-text text-transparent">
                                Made Simple
                            </span>
                        </h1>

                        <p className="text-xl text-slate-300 max-w-3xl mx-auto mb-12 leading-relaxed">
                            Orchestrate payments, logistics, marketplaces, and ERP with a unified platform built on Clean Architecture principles
                        </p>

                        <div className="flex gap-4 justify-center">
                            <Link to="/dashboard">
                                <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    className="btn btn-primary text-lg px-8 py-4 shadow-xl shadow-primary-500/30 flex items-center gap-2"
                                >
                                    Get Started
                                    <ArrowRight className="w-5 h-5" />
                                </motion.button>
                            </Link>
                            <motion.a
                                href="https://github.com/yourusername/ecommerce-integration"
                                target="_blank"
                                rel="noopener noreferrer"
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className="btn bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm border border-white/20 text-lg px-8 py-4"
                            >
                                View Docs
                            </motion.a>
                        </div>
                    </motion.div>

                    {/* Stats */}
                    <motion.div
                        initial={{ opacity: 0, y: 40 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.4 }}
                        className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-20"
                    >
                        {stats.map((stat, index) => (
                            <motion.div
                                key={stat.label}
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.5, delay: 0.6 + index * 0.1 }}
                                className="text-center"
                            >
                                <div className="text-5xl font-bold bg-gradient-to-r from-primary-400 to-purple-400 bg-clip-text text-transparent">
                                    {stat.value}{stat.suffix}
                                </div>
                                <div className="text-slate-400 mt-2 font-medium">{stat.label}</div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </div>

            {/* Features Section */}
            <div className="max-w-7xl mx-auto px-6 py-24">
                <motion.div
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                    className="text-center mb-16"
                >
                    <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">
                        Powerful Features
                    </h2>
                    <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                        Everything you need to manage e-commerce integrations in one platform
                    </p>
                </motion.div>

                <div className="grid md:grid-cols-2 gap-8">
                    {features.map((feature, index) => (
                        <motion.div
                            key={feature.title}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.5, delay: index * 0.1 }}
                            whileHover={{ y: -5 }}
                            className="card group cursor-pointer"
                        >
                            <div className={`w-16 h-16 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center text-white mb-6 group-hover:scale-110 transition-transform duration-300`}>
                                {feature.icon}
                            </div>
                            <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
                            <p className="text-slate-600 leading-relaxed">{feature.description}</p>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Technical Stack */}
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 py-24">
                <div className="max-w-7xl mx-auto px-6">
                    <motion.div
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: true }}
                        className="text-center mb-16"
                    >
                        <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">
                            Built with Modern Tech
                        </h2>
                        <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                            Enterprise-grade infrastructure with resilience patterns
                        </p>
                    </motion.div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {[
                            {
                                title: 'Clean Architecture',
                                items: ['Domain Models', 'Use Cases', 'Adapters', 'API Layer']
                            },
                            {
                                title: 'Resilience',
                                items: ['Circuit Breakers', 'Retry Engine', 'Rate Limiting', 'Caching']
                            },
                            {
                                title: 'Async Processing',
                                items: ['Redis Queues', 'Bull Jobs', 'Cron Scheduler', 'Webhooks']
                            }
                        ].map((section, index) => (
                            <motion.div
                                key={section.title}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: index * 0.1 }}
                                className="card"
                            >
                                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                                    <Shield className="w-6 h-6 text-primary-600" />
                                    {section.title}
                                </h3>
                                <ul className="space-y-3">
                                    {section.items.map(item => (
                                        <li key={item} className="flex items-center gap-2 text-slate-600">
                                            <CheckCircle2 className="w-5 h-5 text-success-500" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </div>

            {/* CTA Section */}
            <div className="max-w-7xl mx-auto px-6 py-24">
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    className="card bg-gradient-to-br from-primary-600 to-purple-600 text-white text-center"
                >
                    <h2 className="font-display text-4xl font-bold mb-4">
                        Ready to Get Started?
                    </h2>
                    <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
                        Start managing your e-commerce integrations with our powerful platform
                    </p>
                    <Link to="/dashboard">
                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="btn bg-white text-primary-600 hover:bg-slate-100 text-lg px-8 py-4"
                        >
                            Open Dashboard
                        </motion.button>
                    </Link>
                </motion.div>
            </div>
        </div>
    )
}

export default Homepage
