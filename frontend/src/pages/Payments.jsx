import { useState } from 'react'
import { motion } from 'framer-motion'
import { CreditCard, DollarSign, RefreshCw, Search } from 'lucide-react'
import { paymentsAPI } from '../services/api'
import { Card, Button, Input, Select } from '../components/UI'
import toast from 'react-hot-toast'

const Payments = () => {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        amount: '',
        currency: 'BRL',
        method: 'credit_card',
        customerName: '',
        customerEmail: '',
        customerDocument: '',
    })

    const handleProcessPayment = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            const response = await paymentsAPI.processPayment({
                amount: parseFloat(formData.amount),
                currency: formData.currency,
                method: formData.method,
                customer: {
                    name: formData.customerName,
                    email: formData.customerEmail,
                    document: formData.customerDocument,
                },
            })

            toast.success('Payment processed successfully!')
            console.log('Payment response:', response)

            // Reset form
            setFormData({
                amount: '',
                currency: 'BRL',
                method: 'credit_card',
                customerName: '',
                customerEmail: '',
                customerDocument: '',
            })
        } catch (error) {
            toast.error(error.message || 'Failed to process payment')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl">
            <div>
                <h1 className="font-display text-4xl font-bold mb-2">Payment Processing</h1>
                <p className="text-slate-600">Process payments through multiple gateways with intelligent routing</p>
            </div>

            {/* Process Payment Form */}
            <Card>
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white">
                        <CreditCard className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold">Process New Payment</h2>
                        <p className="text-sm text-slate-600">Stripe & Mercado Pago with automatic fallback</p>
                    </div>
                </div>

                <form onSubmit={handleProcessPayment} className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                        <Input
                            label="Amount"
                            type="number"
                            step="0.01"
                            placeholder="100.00"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                            required
                        />
                        <Select
                            label="Currency"
                            value={formData.currency}
                            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                            options={[
                                { value: 'BRL', label: 'BRL - Brazilian Real' },
                                { value: 'USD', label: 'USD - US Dollar' },
                            ]}
                        />
                    </div>

                    <Select
                        label="Payment Method"
                        value={formData.method}
                        onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                        options={[
                            { value: 'credit_card', label: 'Credit Card' },
                            { value: 'pix', label: 'PIX' },
                            { value: 'boleto', label: 'Boleto' },
                        ]}
                    />

                    <div className="border-t border-slate-200 pt-6">
                        <h3 className="font-semibold mb-4">Customer Information</h3>
                        <div className="space-y-4">
                            <Input
                                label="Full Name"
                                placeholder="João Silva"
                                value={formData.customerName}
                                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                                required
                            />
                            <div className="grid md:grid-cols-2 gap-4">
                                <Input
                                    label="Email"
                                    type="email"
                                    placeholder="joao@example.com"
                                    value={formData.customerEmail}
                                    onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                                    required
                                />
                                <Input
                                    label="CPF/CNPJ"
                                    placeholder="12345678900"
                                    value={formData.customerDocument}
                                    onChange={(e) => setFormData({ ...formData, customerDocument: e.target.value })}
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <Button type="submit" loading={loading} className="w-full md:w-auto">
                        <DollarSign className="w-5 h-5 mr-2" />
                        Process Payment
                    </Button>
                </form>
            </Card>

            {/* Payment Features */}
            <div className="grid md:grid-cols-3 gap-6">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    <Card>
                        <div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center text-green-600 mb-4">
                            <RefreshCw className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold mb-2">Smart Routing</h3>
                        <p className="text-sm text-slate-600">Automatic gateway selection based on fees and availability</p>
                    </Card>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                >
                    <Card>
                        <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 mb-4">
                            <CreditCard className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold mb-2">Multiple Gateways</h3>
                        <p className="text-sm text-slate-600">Stripe & Mercado Pago with automatic fallback</p>
                    </Card>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <Card>
                        <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600 mb-4">
                            <Search className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold mb-2">Query & Refund</h3>
                        <p className="text-sm text-slate-600">Real-time transaction queries and refund processing</p>
                    </Card>
                </motion.div>
            </div>
        </div>
    )
}

export default Payments
