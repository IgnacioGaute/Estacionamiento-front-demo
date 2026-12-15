export type FrequentCustomer = {
  licensePlateNormalized: string;
  licensePlateOriginal: string;
  lastNameCustomer: string | null;
  phoneCustomer: string | null;
  // DNI: el dato de contacto que pide la playa gratuita en lugar del teléfono.
  documentoCustomer?: string | null;
  vehicleType: string;
  visits: number;
  firstVisit: string;
  lastVisit: string;
  avgDaysBetweenVisits: number | null;
  medianDurationMinutes: number | null;
  minDurationMinutes: number | null;
  maxDurationMinutes: number | null;
  mostCommonBracket: string | null;
  totalSpent: number;
};
