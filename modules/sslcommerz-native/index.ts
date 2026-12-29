import { requireOptionalNativeModule } from 'expo-modules-core';

/**
 * Parameters for native SSLCommerz checkout.
 * Note: store_passwd is NEVER transmitted to or stored in the mobile client;
 * sessions are initialized server-side via SSLCommerz's Session API.
 */
export interface SslcommerzPaymentRequest {
  sessionKey: string;
  gatewayPageUrl?: string;
  tranId: string;
  amount: number;
  currency?: string;
  productName?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  customerCountry?: string;
  isSandbox?: boolean;
}

export interface SslcommerzPaymentResult {
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'UNAVAILABLE';
  tranId?: string;
  valId?: string;
  amount?: string;
  cardType?: string;
  errorMessage?: string;
}

interface NativeSslcommerzModuleType {
  isSdkLinked(): boolean;
  startPayment(params: SslcommerzPaymentRequest): Promise<SslcommerzPaymentResult>;
}

const NativeModule = requireOptionalNativeModule<NativeSslcommerzModuleType>('SslcommerzNative');

export function isSslcommerzNativeAvailable(): boolean {
  if (!NativeModule) return false;
  try {
    return Boolean(NativeModule.isSdkLinked?.());
  } catch {
    return false;
  }
}

export async function startSslcommerzNativePayment(
  params: SslcommerzPaymentRequest
): Promise<SslcommerzPaymentResult> {
  if (!NativeModule) {
    return {
      status: 'UNAVAILABLE',
      tranId: params.tranId,
      errorMessage: 'SslcommerzNative module is not linked in this binary.',
    };
  }
  return NativeModule.startPayment(params);
}
