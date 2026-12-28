/** Os estados da reserva, como a API manda, em palavras de gente. */
export const statusNames: Record<string, string> = {
  AguardandoComprovante: 'Aguardando comprovante',
  EmAnalise: 'Comprovante em análise',
  Confirmada: 'Confirmada',
  Recusada: 'Comprovante recusado',
  Expirada: 'Expirada',
};
