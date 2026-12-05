export {};

declare global {
  interface SerialPort {
    open(options: {
      baudRate: number;
      dataBits?: number;
      stopBits?: number;
      parity?: "none" | "even" | "odd";
      bufferSize?: number;
      flowControl?: "none" | "hardware";
    }): Promise<void>;
    close(): Promise<void>;
    readonly readable: ReadableStream<Uint8Array> | null;
    readonly writable: WritableStream<Uint8Array> | null;
    getInfo(): { usbVendorId?: number; usbProductId?: number };
  }

  interface Serial {
    requestPort(options?: { filters?: Array<{ usbVendorId?: number; usbProductId?: number }> }): Promise<SerialPort>;
    getPorts(): Promise<SerialPort[]>;
  }

  interface Navigator {
    readonly serial?: Serial;
  }
}
