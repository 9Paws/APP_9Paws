declare module 'qrcode' {
  export interface QRCodeSegment {
    data: string;
    mode?: string;
  }
  export interface QRCodeOptions {
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' | 'low' | 'medium' | 'quartile' | 'high';
    version?: number;
  }
  export interface QRCodeBitMatrix {
    size: number;
    data: Uint8Array;
    get(row: number, col: number): number;
  }
  export interface QRCode {
    modules: QRCodeBitMatrix;
    version: number;
  }
  export function create(text: string | QRCodeSegment[], options?: QRCodeOptions): QRCode;
}
