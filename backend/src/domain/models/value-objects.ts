// Value Objects

export class Money {
    constructor(
        public readonly amount: number,
        public readonly currency: string = 'BRL'
    ) {
        if (amount < 0) throw new Error('Amount cannot be negative');
        if (!['BRL', 'USD', 'EUR'].includes(currency)) {
            throw new Error('Invalid currency');
        }
    }

    public add(other: Money): Money {
        if (this.currency !== other.currency) {
            throw new Error('Cannot add different currencies');
        }
        return new Money(this.amount + other.amount, this.currency);
    }

    public subtract(other: Money): Money {
        if (this.currency !== other.currency) {
            throw new Error('Cannot subtract different currencies');
        }
        return new Money(this.amount - other.amount, this.currency);
    }

    public toJSON() {
        return { amount: this.amount, currency: this.currency };
    }
}

export class Address {
    constructor(
        public readonly street: string,
        public readonly number: string,
        public readonly complement: string,
        public readonly neighborhood: string,
        public readonly city: string,
        public readonly state: string,
        public readonly zipCode: string,
        public readonly country: string = 'BR'
    ) { }

    public toJSON() {
        return {
            street: this.street,
            number: this.number,
            complement: this.complement,
            neighborhood: this.neighborhood,
            city: this.city,
            state: this.state,
            zipCode: this.zipCode,
            country: this.country,
        };
    }
}

export class Dimensions {
    constructor(
        public readonly length: number, // cm
        public readonly width: number,  // cm
        public readonly height: number, // cm
        public readonly weight: number  // kg
    ) {
        if (length <= 0 || width <= 0 || height <= 0 || weight <= 0) {
            throw new Error('Dimensions must be positive');
        }
    }

    public volumetricWeight(): number {
        // Cubic weight calculation (common in logistics)
        return (this.length * this.width * this.height) / 6000;
    }

    public toJSON() {
        return {
            length: this.length,
            width: this.width,
            height: this.height,
            weight: this.weight,
        };
    }
}
