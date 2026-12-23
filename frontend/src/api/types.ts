export type ApiErrorBody = {
  code?: string;
  message?: string;
  data?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly isNetworkError: boolean;

  constructor(args: {
    message: string;
    status: number;
    code: string;
    details?: unknown;
    isNetworkError?: boolean;
  }) {
    super(args.message);
    this.name = 'ApiError';
    this.status = args.status;
    this.code = args.code;
    this.details = args.details;
    this.isNetworkError = args.isNetworkError ?? false;
  }
}

export type BrokerProfile = {
  broker_user_id?: number;
  phone?: string;
  email?: string;
  agency_name?: string;
  office_address?: string;
  verification_status?: string;
  account_status?: string;
  email_verified_at?: string | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  [key: string]: unknown;
};

export type LoginRequest = {
  identifier: string;
  password: string;
};

export type LoginResponse = {
  code: string;
  message: string;
  data?: {
    rest_nonce?: string;
    profile?: BrokerProfile;
  };
};

export type MeResponse = {
  code: string;
  message: string;
  data?: {
    profile?: BrokerProfile;
  };
};

export type LogoutResponse = {
  code: string;
  message: string;
};

export type NonceResponse = {
  success?: boolean;
  code: string;
  message: string;
  data?: {
    rest_nonce?: string;
  };
};

export type BrokerRegisterRequest = {
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  agency_name: string;
  office_address: string;
  accepted_terms: boolean;
  terms_version: string;
};

export type ApiMessageResponse = {
  code: string;
  message: string;
  data?: Record<string, unknown>;
};

export type VerifyEmailRequest = {
  token: string;
};

export type ResendVerificationRequest = {
  email: string;
};

export type PasswordResetRequestPayload = {
  email: string;
};

export type PasswordResetConfirmPayload = {
  token: string;
  login?: string;
  email?: string;
  new_password: string;
  new_password_confirmation: string;
};

export type ChangePasswordPayload = {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
};

export type BrokerListingOverviewCounts = {
  total: number;
  active: number;
  pending: number;
  rejected: number;
};

export type BrokerOverviewTopListing = {
  id: number;
  title: string;
  city: string;
  area_locality: string;
  moderation_status: string;
  publication_status: string;
  published_at: string | null;
  updated_at: string | null;
};

export type BrokerDashboardOverview = {
  listings: BrokerListingOverviewCounts;
  top_listings: BrokerOverviewTopListing[];
  featured_count: number | null;
  subscription: unknown | null;
  inquiries: unknown | null;
  qualified_leads: unknown | null;
  site_visits: unknown | null;
  views: unknown | null;
  conversion_rate: unknown | null;
};

export type BrokerDashboardOverviewResponse = {
  code: string;
  message: string;
  data?: BrokerDashboardOverview;
};

export type BrokerListing = {
  id: number;
  broker_user_id?: number;
  title: string;
  description?: string;
  property_type?: string;
  city?: string;
  area_locality?: string;
  approx_map_cell?: string;
  price_minor_units?: number | null;
  currency_code?: string;
  details_json?: unknown;
  moderation_status: string;
  publication_status: string;
  published_at?: string | null;
  expires_at?: string | null;
  renewal_count?: number;
  last_renewed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  moderation_rejection_reason?: string | null;
};

export type BrokerListingsResponse = {
  code: string;
  message: string;
  data?: {
    listings?: BrokerListing[];
    page?: number;
    per_page?: number;
  };
};

export type BrokerListingMutationRequest = {
  title: string;
  description: string;
  property_type: string;
  city: string;
  area_locality: string;
  approx_map_cell: string;
  price_minor_units: number | null;
  currency_code: 'INR';
  details_json: Record<string, unknown>;
};

export type BrokerListingMutationResponse = {
  code: string;
  message: string;
  data?: {
    listing?: BrokerListing;
  };
};

export type BrokerListingImage = {
  id: number;
  listing_id: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  mime_type: string;
  file_size_bytes: number;
  original_filename: string;
  alt_text: string | null;
  sort_order: number;
  submitted_at: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  file_url: string;
};

export type BrokerListingImagesResponse = {
  code: string;
  message: string;
  data?: {
    images?: BrokerListingImage[];
  };
};

export type BrokerListingImageUploadResponse = {
  code: string;
  message: string;
  data?: {
    image?: BrokerListingImage;
  };
};
