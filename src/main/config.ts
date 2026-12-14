/**
 * Endereço e chave PÚBLICA do Supabase (instalado na VPS da FW Cred).
 *
 * A chave pública (anon / publishable) foi feita para ficar dentro de apps:
 * sozinha ela não dá acesso a nada. Quem protege os dados é o login + RLS
 * (ver supabase/migrations/001_inicial.sql).
 *
 * NUNCA coloque aqui a senha do banco nem a chave secreta (service_role / sb_secret_...):
 * o código e o instalador são públicos.
 */
export const SUPABASE_URL = 'https://banco.disparador.fwcred.com.br'
export const SUPABASE_KEY = 
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk3MjcxMDM0LCJleHAiOjIxMTI2MzEwMzR9.LyLjjJTaQGbvgP-HlCgzFugElgN2_IAeJWqhdnHhasc'

/** Bucket privado do Storage com as mídias das campanhas. */
export const MEDIA_BUCKET = 'midias'

/**
 * De onde o app baixa as atualizações: a VPS da FW Cred, que copia do GitHub Releases
 * cada versão publicada (confere a cada 5 minutos).
 */
export const UPDATE_URL = 'https://disparador.fwcred.com.br/atualizacoes'
