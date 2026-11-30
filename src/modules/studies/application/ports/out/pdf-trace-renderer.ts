/** Imagen PNG de la zona del trazado de un PDF original, sin identificadores. */
export interface PdfTraceRenderer {
  // null: no se pudo obtener una imagen segura (formato no reconocido o servicio no disponible).
  render(input: { bytes: Uint8Array }): Promise<Uint8Array | null>;
}
