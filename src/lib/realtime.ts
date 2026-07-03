// Helpers compartidos de Realtime: el nombre del canal debe ser idéntico en
// el admin y en el participante, así que se define en un solo lugar.

/** Canal único por workshop. Admin y participantes se suscriben acá. */
export function workshopChannel(workshopId: string): string {
  return `workshop:${workshopId}`
}

/** Genera un código de acceso legible tipo "TALLER-4821". */
export function generateAccessCode(): string {
  // 4 dígitos (1000–9999): fácil de dictar en voz alta en un taller en vivo.
  // crypto.getRandomValues evita el Math.random prohibido y da mejor entropía.
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000
  return `TALLER-${n}`
}
