/**
 * Water Shell Admin — Domain Types
 * Mirrors mobile types for admin panel use.
 */

import type { StockSchedule } from '../services/stockSchedule';
export type { StockSchedule };

export type UserRole = 'customer' | 'dealer' | 'admin';
export type DealerStatus = 'pending' | 'approved' | 'rejected';

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  email?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  dealerStatus?: DealerStatus;
  shopName?: string;
  shopAddress?: string;
  businessName?: string;
  gstNumber?: string | null;
  addresses: Address[];
  city?: string;
  pincode?: string;
  state?: string;
  whatsapp?: string;
  latitude?: number;
  longitude?: number;
  zone?: string;
  zoneId?: string;
  specialties?: string[];
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProductCategory =
  | 'ro-water-purifiers'
  | 'water-dispensers'
  | 'booster-pumps'
  | 'smps-power-units'
  | 'water-treatment-accessories-filters'
  | 'water-purifiers'
  | 'water-pumps'
  | 'filters-cartridges'
  | 'spare-parts-accessories'
  | 'bottles-storage'
  | 'purifiers'
  | 'dispensers'
  | 'pumps'
  | 'filters'
  | 'membranes'
  | 'spare-parts'
  | string;

export interface Product {
  id: string;
  name: string;
  slug: string;
  category?: string;
  categoryId: ProductCategory;
  description: string;
  price?: number;
  customerPrice: number;
  dealerPrice?: number;
  imageUrl: string;
  gallery?: string[];
  stock?: number;
  specifications: { label: string; value: string }[];
  stockStatus: 'in_stock' | 'out_of_stock' | 'limited';
  /** Pending scheduled stock changes (admin-managed; derived on read, applied by the admin screens and the scheduled function). */
  stockSchedules?: StockSchedule[];
  /** Earliest pending schedule time (ISO) or null; lets the scheduled function query due work. */
  nextStockScheduleAt?: string | null;
  active: boolean;
  imageSearchQuery?: string;
  imageNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'test_success'
  | 'failed'
  | 'cancelled'
  | 'demo';

export type OrderType = 'customer' | 'dealer';

export interface OrderItem {
  productId: string;
  name: string;
  imageUrl: string;
  price: number;
  quantity: number;
  fulfillmentMethod?: 'direct_delivery' | 'local_dealer_service';
}

export interface Order {
  id: string;
  orderNumber?: string;
  customerId?: string;
  customerEmail?: string;
  dealerId?: string;
  dealerEmail?: string;
  deliveredAt?: string;
  orderType: OrderType;
  items: OrderItem[];
  subtotal: number;
  total: number;
  shippingAddress: Address;
  deliveryZone?: string;
  baseOrigin?: string;
  fulfillmentType?: 'direct_delivery' | 'local_dealer_service' | 'mixed';
  fulfillmentSummary?: {
    fulfillmentType: 'direct_delivery' | 'local_dealer_service' | 'mixed';
    directDeliveryCount: number;
    dealerServiceCount: number;
    originBranch: string;
    matchedZone?: string;
  };
  paymentProvider: string;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  orderStatus: OrderStatus;
  expoPushToken?: string;
  pushNotificationsSent?: Partial<Record<OrderStatus, string>>;
  createdAt: string;
  updatedAt: string;
}

export type ServiceType =
  | 'leakage'
  | 'low_flow'
  | 'filter_change'
  | 'general_service';

export type LegacyServiceType =
  | 'installation'
  | 'maintenance'
  | 'repair'
  | 'filter_replacement'
  | 'general_inquiry';

export type AnyServiceType = ServiceType | LegacyServiceType | (string & {});

export type ServiceStatus =
  | 'requested'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ServiceBooking {
  id: string;
  userId: string;
  serviceType: ServiceType | LegacyServiceType | string;
  address: Address;
  preferredDate: string;
  preferredTime: string;
  notes?: string;
  deliveryZone?: string;
  baseOrigin?: string;
  assignedTechnician?: string;
  diagnosticNotes?: string;
  status: ServiceStatus;
  /** Written only by the backend booking trigger. */
  dealerAssignment?: {
    status: 'assigned' | 'no_match';
    dealerId?: string;
    matchedBy?: 'pincode' | 'zone';
    distanceKm?: number;
    reason?: string;
    evaluatedAt: string;
  };
  dealerSms?: { status: SmsStatus | 'skipped'; outboxId?: string; reason?: string; updatedAt: string };
  createdAt: string;
  updatedAt: string;
}

// ─── Legacy customers & SMS ──────────────────────────────────

/** Imported pre-app customer; stored separately from Firebase Auth users. */
export interface LegacyCustomer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  pincode?: string;
  installationDate?: string;
  lastFilterChangeDate?: string;
  lastServiceDate?: string;
  smsConsent: boolean;
  smsOptOut: boolean;
  source: 'csv_import';
  importBatchId: string;
  createdAt: string;
  updatedAt: string;
}

export type SmsStatus = 'queued' | 'not_configured' | 'sending' | 'sent' | 'failed';

export interface SmsReminder {
  id: string;
  subjectType: 'legacy_customer' | 'user';
  subjectId: string;
  subjectName?: string;
  type: 'filter_change' | 'annual_service';
  intervalMonths: number;
  anchorDate: string;
  anchorSource: 'installation_date' | 'last_filter_change' | 'last_service_completed';
  nextDueDate: string;
  /** `blocked`: parked by the backend (no consent, opted out, bad phone/dates); an admin resumes it after fixing the data. */
  status: 'active' | 'paused' | 'cancelled' | 'blocked';
  lastQueuedDueDate?: string;
  lastSkipReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SmsOutboxMessage {
  id: string;
  kind: 'filter_change_reminder' | 'annual_service_reminder' | 'dealer_booking_alert';
  to: string;
  status: SmsStatus;
  attempts: number;
  retryable?: boolean;
  lastErrorCode?: string | null;
  providerMessageId?: string | null;
  refs?: { reminderId?: string; bookingId?: string; dealerId?: string; subjectType?: string; subjectId?: string; dueDate?: string };
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
}
