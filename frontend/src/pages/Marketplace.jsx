import { useState } from 'react'
import { motion } from 'framer-motion'
import { ShoppingCart, Upload, RefreshCw, Package } from 'lucide-react'
import { marketplaceAPI } from '../services/api'
import { Card, Button, Input, Select } from '../components/UI'
import toast from 'react-hot-toast'

const Marketplace = () => {
    const [activeTab, setActiveTab] = useState('publish')
    const [loading, setLoading] = useState(false)

    const [publishForm, setPublishForm] = useState({
        sku: '',
        marketplace: 'mercadolivre',
    })

    const [inventoryForm, setInventoryForm] = useState({
        sku: '',
        stock: '',
    })

    const [syncMarketplace, setSyncMarketplace] = useState('mercadolivre')

    const handlePublishProduct = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            await marketplaceAPI.publishProduct(publishForm)
            toast.success('Product published successfully!')
            setPublishForm({ sku: '', marketplace: 'mercadolivre' })
        } catch (error) {
            toast.error(error.message || 'Failed to publish product')
        } finally {
            setLoading(false)
        }
    }

    const handleUpdateInventory = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            await marketplaceAPI.updateInventory(inventoryForm.sku, {
                stock: parseInt(inventoryForm.stock),
            })
            toast.success('Inventory updated across all marketplaces!')
            setInventoryForm({ sku: '', stock: '' })
        } catch (error) {
            toast.error(error.message || 'Failed to update inventory')
        } finally {
            setLoading(false)
        }
    }

    const handleImportOrders = async (marketplace) => {
        setLoading(true)

        try {
            const response = await marketplaceAPI.importOrders(marketplace)
            toast.success(`Imported ${response.data.imported} orders!`)
        } catch (error) {
            toast.error(error.message || 'Failed to import orders')
        } finally {
            setLoading(false)
        }
    }

    const handleSyncAll = async () => {
        setLoading(true)

        try {
            const response = await marketplaceAPI.syncAllProducts({
                marketplace: syncMarketplace,
            })
            toast.success(`Published ${response.data.published} products!`)
        } catch (error) {
            toast.error(error.message || 'Failed to sync products')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl">
            <div>
                <h1 className="font-display text-4xl font-bold mb-2">Marketplace Management</h1>
                <p className="text-slate-600">Manage products and orders across Mercado Livre & Shopee</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-slate-200 overflow-x-auto">
                {['publish', 'inventory', 'orders', 'sync'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-6 py-3 font-medium border-b-2 transition-colors whitespace-nowrap ${activeTab === tab
                                ? 'border-primary-600 text-primary-600'
                                : 'border-transparent text-slate-600 hover:text-slate-900'
                            }`}
                    >
                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                ))}
            </div>

            {/* Publish Product Tab */}
            {activeTab === 'publish' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center text-white">
                            <Upload className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Publish Product</h2>
                            <p className="text-sm text-slate-600">Publish a product to marketplace</p>
                        </div>
                    </div>

                    <form onSubmit={handlePublishProduct} className="space-y-6">
                        <Input
                            label="Product SKU"
                            placeholder="PROD-001"
                            value={publishForm.sku}
                            onChange={(e) => setPublishForm({ ...publishForm, sku: e.target.value })}
                            required
                        />

                        <Select
                            label="Marketplace"
                            value={publishForm.marketplace}
                            onChange={(e) => setPublishForm({ ...publishForm, marketplace: e.target.value })}
                            options={[
                                { value: 'mercadolivre', label: 'Mercado Livre' },
                                { value: 'shopee', label: 'Shopee' },
                            ]}
                        />

                        <Button type="submit" loading={loading}>
                            <Upload className="w-5 h-5 mr-2" />
                            Publish Product
                        </Button>
                    </form>
                </Card>
            )}

            {/* Inventory Tab */}
            {activeTab === 'inventory' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center text-white">
                            <Package className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Update Inventory</h2>
                            <p className="text-sm text-slate-600">Sync stock across all marketplaces</p>
                        </div>
                    </div>

                    <form onSubmit={handleUpdateInventory} className="space-y-6">
                        <Input
                            label="Product SKU"
                            placeholder="PROD-001"
                            value={inventoryForm.sku}
                            onChange={(e) => setInventoryForm({ ...inventoryForm, sku: e.target.value })}
                            required
                        />

                        <Input
                            label="New Stock Quantity"
                            type="number"
                            placeholder="50"
                            value={inventoryForm.stock}
                            onChange={(e) => setInventoryForm({ ...inventoryForm, stock: e.target.value })}
                            required
                        />

                        <Button type="submit" loading={loading}>
                            <RefreshCw className="w-5 h-5 mr-2" />
                            Update Inventory
                        </Button>
                    </form>
                </Card>
            )}

            {/* Orders Tab */}
            {activeTab === 'orders' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white">
                            <ShoppingCart className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Import Orders</h2>
                            <p className="text-sm text-slate-600">Fetch orders from marketplaces</p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <Button
                            onClick={() => handleImportOrders(null)}
                            loading={loading}
                            className="w-full"
                        >
                            Import from All Marketplaces
                        </Button>

                        <div className="text-center text-sm text-slate-600">or</div>

                        <div className="grid md:grid-cols-2 gap-4">
                            <Button
                                onClick={() => handleImportOrders('mercadolivre')}
                                loading={loading}
                                variant="secondary"
                                className="w-full"
                            >
                                Mercado Livre Only
                            </Button>
                            <Button
                                onClick={() => handleImportOrders('shopee')}
                                loading={loading}
                                variant="secondary"
                                className="w-full"
                            >
                                Shopee Only
                            </Button>
                        </div>
                    </div>
                </Card>
            )}

            {/* Bulk Sync Tab */}
            {activeTab === 'sync' && (
                <Card>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white">
                            <RefreshCw className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold">Bulk Sync Products</h2>
                            <p className="text-sm text-slate-600">Publish all active products to marketplace</p>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <Select
                            label="Target Marketplace"
                            value={syncMarketplace}
                            onChange={(e) => setSyncMarketplace(e.target.value)}
                            options={[
                                { value: 'mercadolivre', label: 'Mercado Livre' },
                                { value: 'shopee', label: 'Shopee' },
                            ]}
                        />

                        <div className="p-4 bg-warning-50 border border-warning-200 rounded-lg">
                            <p className="text-sm text-warning-800">
                                ⚠️ This will publish all active products with stock {'>'} 0 to the selected marketplace. This may take several minutes.
                            </p>
                        </div>

                        <Button onClick={handleSyncAll} loading={loading}>
                            <RefreshCw className="w-5 h-5 mr-2" />
                            Start Bulk Sync
                        </Button>
                    </div>
                </Card>
            )}
        </div>
    )
}

export default Marketplace
