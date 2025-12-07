import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Homepage from './pages/Homepage'
import Dashboard from './pages/Dashboard'
import Payments from './pages/Payments'
import Logistics from './pages/Logistics'
import Marketplace from './pages/Marketplace'
import ERPSync from './pages/ERPSync'

function App() {
    return (
        <Routes>
            <Route path="/" element={<Homepage />} />
            <Route path="/" element={<Layout />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="payments" element={<Payments />} />
                <Route path="logistics" element={<Logistics />} />
                <Route path="marketplace" element={<Marketplace />} />
                <Route path="erp-sync" element={<ERPSync />} />
            </Route>
        </Routes>
    )
}

export default App
