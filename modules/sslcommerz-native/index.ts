import { requireOptionalNativeModule } from 'expo-modules-core';

export interface SslcommerzPaymentRequest {
  storeId: string;
  storePassword?: string;
  amount: number;
  currency?: string;
  tranId: string;
  productCategory?: string;
  productName?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  customerCountry?: string;
  ipnUrl?: string;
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
      errorMessage: 'SslcommerzNative module is not linked in this binary.',
    };
  }
  return NativeModule.startPayment(params);
}
