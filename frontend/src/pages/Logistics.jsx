import { useState } from 'react'
import { motion } from 'framer-motion'
import { Package, Truck, MapPin } from 'lucide-react'
import { logisticsAPI } from '../services/api'
import { Card, Button, Input } from '../components/UI'
import toast from 'react-hot-toast'

const Logistics = () => {
    const [activeTab, setActiveTab] = useState('quotes')
    const [loading, setLoading] = useState(false)
    const [quotes, setQuotes] = useState(null)
    const [trackingData, setTrackingData] = useState(null)

    const [quoteForm, setQuoteForm] = useState({
        originZipCode: '',
        destinationZipCode: '',
        length: '',
        width: '',
        height: '',
        weight: '',
    })

    const [trackingCode, setTrackingCode] = useState('')

    const handleGetQuotes = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            const response = await logisticsAPI.getFreightQuotes({
                origin: {
                    zipCode: quoteForm.originZipCode,
                    street: 'Rua Principal',
                    number: '100',
                    neighborhood: 'Centro',
                    city: 'São Paulo',
                    state: 'SP',
                },
                destination: {
                    zipCode: quoteForm.destinationZipCode,
                    street: 'Av Central',
                    number: '200',
                    neighborhood: 'Centro',
                    city: 'Rio de Janeiro',
                    state: 'RJ',
                },
                dimensions: {
                    length: parseFloat(quoteForm.length),
                    width: parseFloat(quoteForm.width),
                    height: parseFloat(quoteForm.height),
                    weight: parseFloat(quoteForm.weight),
                },
            })

            setQuotes(response.data)
            toast.success('Freight quotes retrieved successfully!')
        } catch (error) {
            toast.error(error.message || 'Failed to get quotes')
        } finally {
            setLoading(false)
        }
    }

    const handleTrackShipment = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            const response = await logisticsAPI.trackShipment(trackingCode)
            setTrackingData(response.data)
            toast.success('Tracking info retrieved!')
        } catch (error) {
            toast.error(error.message || 'Failed to track shipment')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl">
            <div>
                <h1 className="font-display text-4xl font-bold mb-2">Logistics Management</h1>
                <p className="text-slate-600">Manage freight quotes, shipping labels, and tracking</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-slate-200">
                <button
                    onClick={() => setActiveTab('quotes')}
                    className={`px-6 py-3 font-medium border-b-2 transition-colors ${activeTab === 'quotes'
                            ? 'border-primary-600 text-primary-600'
                            : 'border-transparent text-slate-600 hover:text-slate-900'
                        }`}
                >
                    Freight Quotes
                </button>
                <button
                    onClick={() => setActiveTab('tracking')}
                    className={`px-6 py-3 font-medium border-b-2 transition-colors ${activeTab === 'tracking'
                            ? 'border-primary-600 text-primary-600'
                            : 'border-transparent text-slate-600 hover:text-slate-900'
                        }`}
                >
                    Track Shipment
                </button>
            </div>

            {/* Freight Quotes Tab */}
            {activeTab === 'quotes' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white">
                            <Package className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Get Freight Quotes</h2>
                            <p className="text-sm text-slate-600">Compare rates from Correios & Melhor Envio</p>
                        </div>
                    </div>

                    <form onSubmit={handleGetQuotes} className="space-y-6">
                        <div className="grid md:grid-cols-2 gap-4">
                            <Input
                                label="Origin ZIP Code"
                                placeholder="01310-100"
                                value={quoteForm.originZipCode}
                                onChange={(e) => setQuoteForm({ ...quoteForm, originZipCode: e.target.value })}
                                required
                            />
                            <Input
                                label="Destination ZIP Code"
                                placeholder="22070-002"
                                value={quoteForm.destinationZipCode}
                                onChange={(e) => setQuoteForm({ ...quoteForm, destinationZipCode: e.target.value })}
                                required
                            />
                        </div>

                        <div className="border-t border-slate-200 pt-6">
                            <h3 className="font-semibold mb-4">Package Dimensions</h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <Input
                                    label="Length (cm)"
                                    type="number"
                                    placeholder="30"
                                    value={quoteForm.length}
                                    onChange={(e) => setQuoteForm({ ...quoteForm, length: e.target.value })}
                                    required
                                />
                                <Input
                                    label="Width (cm)"
                                    type="number"
                                    placeholder="20"
                                    value={quoteForm.width}
                                    onChange={(e) => setQuoteForm({ ...quoteForm, width: e.target.value })}
                                    required
                                />
                                <Input
                                    label="Height (cm)"
                                    type="number"
                                    placeholder="15"
                                    value={quoteForm.height}
                                    onChange={(e) => setQuoteForm({ ...quoteForm, height: e.target.value })}
                                    required
                                />
                                <Input
                                    label="Weight (kg)"
                                    type="number"
                                    step="0.1"
                                    placeholder="2.5"
                                    value={quoteForm.weight}
                                    onChange={(e) => setQuoteForm({ ...quoteForm, weight: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <Button type="submit" loading={loading}>
                            <Truck className="w-5 h-5 mr-2" />
                            Get Quotes
                        </Button>
                    </form>

                    {/* Quotes Results */}
                    {quotes && quotes.length > 0 && (
                        <div className="mt-8 space-y-4">
                            <h3 className="font-bold text-lg">Available Options:</h3>
                            {quotes.map((quote, index) => (
                                <motion.div
                                    key={index}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.1 }}
                                    className="p-4 bg-slate-50 rounded-lg flex justify-between items-center"
                                >
                                    <div>
                                        <p className="font-semibold">{quote.carrier} - {quote.service}</p>
                                        <p className="text-sm text-slate-600">Delivery: {quote.deliveryDays} days</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-2xl font-bold text-primary-600">
                                            R$ {quote.price.toFixed(2)}
                                        </p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </Card>
            )}

            {/* Tracking Tab */}
            {activeTab === 'tracking' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white">
                            <MapPin className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Track Shipment</h2>
                            <p className="text-sm text-slate-600">Real-time tracking for your packages</p>
                        </div>
                    </div>

                    <form onSubmit={handleTrackShipment} className="flex gap-4">
                        <Input
                            placeholder="Tracking code (e.g., BR123456789BR)"
                            value={trackingCode}
                            onChange={(e) => setTrackingCode(e.target.value)}
                            required
                            className="flex-1"
                        />
                        <Button type="submit" loading={loading}>
                            Track
                        </Button>
                    </form>

                    {/* Tracking Results */}
                    {trackingData && (
                        <div className="mt-8">
                            <h3 className="font-bold text-lg mb-4">Tracking History:</h3>
                            <div className="space-y-3">
                                {trackingData.events?.map((event, index) => (
                                    <motion.div
                                        key={index}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.05 }}
                                        className="flex gap-4 p-4 bg-slate-50 rounded-lg"
                                    >
                                        <div className="w-2 h-2 rounded-full bg-primary-600 mt-2"></div>
                                        <div className="flex-1">
                                            <p className="font-semibold">{event.status}</p>
                                            <p className="text-sm text-slate-600">{event.description}</p>
                                            <p className="text-xs text-slate-500 mt-1">{new Date(event.date).toLocaleString()}</p>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>
            )}
        </div>
    )
}

export default Logistics
