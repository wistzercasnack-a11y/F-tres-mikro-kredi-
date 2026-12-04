export const RECEIPT_MISMATCH_ERROR =
  'Kòd sa a pa koresponn ak foto resi a';

export interface ReceiptVerificationResult {
  verified: boolean;
  detectedProvider?: 'MonCash' | 'Natcash' | 'Unknown';
  message?: string;
  error?: string;
  isServiceError?: boolean;
}

export function buildReceiptVerifySignature(params: {
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode: string;
  receiptDataUrl: string;
  expectedAmount: number;
}): string {
  const code = (params.transactionCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const img = params.receiptDataUrl || '';
  return `${params.paymentMethod}|${params.expectedAmount}|${code}|${img.length}|${img.slice(0, 80)}|${img.slice(-40)}`;
}

export async function verifyReceiptWithVision(params: {
  receiptImageDataUrl: string;
  transactionCode: string;
  paymentMethod: 'MonCash' | 'Natcash';
  expectedAmount: number;
}): Promise<ReceiptVerificationResult> {
  const cleanCode = (params.transactionCode || '').trim().toUpperCase();
  const isStrictAlnum = /^[A-Z0-9]+$/.test(cleanCode);

  if (
    !params.receiptImageDataUrl ||
    !params.receiptImageDataUrl.startsWith('data:image/') ||
    !isStrictAlnum ||
    cleanCode.length < 6
  ) {
    return {
      verified: false,
      error: RECEIPT_MISMATCH_ERROR,
    };
  }

  try {
    const res = await fetch('/api/verify-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        receiptImageDataUrl: params.receiptImageDataUrl,
        transactionCode: cleanCode,
        paymentMethod: params.paymentMethod,
        expectedAmount: params.expectedAmount,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      detectedProvider?: 'MonCash' | 'Natcash' | 'Unknown';
      message?: string;
      error?: string;
    };

    if (res.status === 503 || res.status === 429 || res.status === 504 || res.status >= 500) {
      return {
        verified: false,
        error:
          data.error ||
          '⚠️ Sèvis verifikasyon otomatik resi pèman an okipe oswa gen ti pwoblèm momantanman. Tanpri tann kèk segonn epi re-eseye.',
        isServiceError: true,
      };
    }

    if (!res.ok || data.verified !== true) {
      return {
        verified: false,
        detectedProvider: data.detectedProvider,
        error: data.error || RECEIPT_MISMATCH_ERROR,
      };
    }

    return {
      verified: true,
      detectedProvider: data.detectedProvider,
      message:
        data.message ||
        `✅ Foto resi ${params.paymentMethod} la ak Kòd Tranzaksyon "${cleanCode}" verifye ak siksè !`,
    };
  } catch {
    return {
      verified: false,
      error:
        '⚠️ Koneksyon an koupe pandan verifikasyon foto resi a. Verifye entènèt ou epi re-eseye.',
      isServiceError: true,
    };
  }
}
