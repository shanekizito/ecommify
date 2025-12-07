// Reusable UI Components

export const Card = ({ children, className = '' }) => {
    return (
        <div className={`card ${className}`}>
            {children}
        </div>
    )
}

export const StatusBadge = ({ status }) => {
    const colors = {
        connected: 'bg-success-100 text-success-700',
        running: 'bg-success-100 text-success-700',
        healthy: 'bg-success-100 text-success-700',
        disconnected: 'bg-danger-100 text-danger-700',
        error: 'bg-danger-100 text-danger-700',
        pending: 'bg-warning-100 text-warning-700',
    }

    return (
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${colors[status.toLowerCase()] || 'bg-slate-100 text-slate-700'}`}>
            {status}
        </span>
    )
}

export const Button = ({ children, variant = 'primary', loading, onClick, className = '', ...props }) => {
    const variants = {
        primary: 'btn-primary',
        secondary: 'btn-secondary',
    }

    return (
        <button
            onClick={onClick}
            disabled={loading}
            className={`btn ${variants[variant]} ${loading ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
            {...props}
        >
            {loading ? (
                <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Loading...
                </div>
            ) : children}
        </button>
    )
}

export const Input = ({ label, error, ...props }) => {
    return (
        <div>
            {label && <label className="label">{label}</label>}
            <input className={`input ${error ? 'border-danger-500' : ''}`} {...props} />
            {error && <p className="text-sm text-danger-600 mt-1">{error}</p>}
        </div>
    )
}

export const Select = ({ label, options, error, ...props }) => {
    return (
        <div>
            {label && <label className="label">{label}</label>}
            <select className={`input ${error ? 'border-danger-500' : ''}`} {...props}>
                {options.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
            {error && <p className="text-sm text-danger-600 mt-1">{error}</p>}
        </div>
    )
}

export const Textarea = ({ label, error, ...props }) => {
    return (
        <div>
            {label && <label className="label">{label}</label>}
            <textarea className={`input min-h-[100px] ${error ? 'border-danger-500' : ''}`} {...props} />
            {error && <p className="text-sm text-danger-600 mt-1">{error}</p>}
        </div>
    )
}
