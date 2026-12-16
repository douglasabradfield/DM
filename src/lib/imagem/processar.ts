// Processamento de imagem no cliente (canvas). Sem dependências.

export const BUCKET_IMAGENS_PERSONAGEM = 'character-images'
export const LIMITE_ARQUIVO_BYTES = 5 * 1024 * 1024
export const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp']

export interface AreaPixels { x: number; y: number; width: number; height: number }

export function validarArquivoImagem(arquivo: File): string | null {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) return 'Formato não suportado. Use JPG, PNG ou WebP.'
  if (arquivo.size > LIMITE_ARQUIVO_BYTES) {
    return `Arquivo muito grande (${(arquivo.size / 1024 / 1024).toFixed(1)} MB). O limite é 5 MB.`
  }
  return null
}

function carregarImagem(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    img.src = src
  })
}

function canvasParaWebp(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      b => (b ? resolve(b) : reject(new Error('Falha ao converter a imagem para WebP.'))),
      'image/webp',
      qualidade,
    )
  })
}

/** Redimensiona (lado maior = ladoMaior, sem ampliar) e converte para WebP. */
export async function redimensionarParaWebp(origem: Blob, ladoMaior = 1024, qualidade = 0.85): Promise<Blob> {
  const url = URL.createObjectURL(origem)
  try {
    const img = await carregarImagem(url)
    const escala = Math.min(1, ladoMaior / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await canvasParaWebp(canvas, qualidade)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Recorta a área (em pixels da imagem original) para um quadrado lado×lado em WebP. */
export async function recortarParaWebp(srcUrl: string, area: AreaPixels, lado = 256, qualidade = 0.85): Promise<Blob> {
  const img = await carregarImagem(srcUrl)
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = lado
  canvas.getContext('2d')!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, lado, lado)
  return canvasParaWebp(canvas, qualidade)
}

/** Extrai o caminho do objeto a partir da URL pública do NOSSO bucket (null para links externos). */
export function caminhoNoBucket(url: string | null | undefined): string | null {
  if (!url) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  const prefixo = `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET_IMAGENS_PERSONAGEM}/`
  if (!url.startsWith(prefixo)) return null
  return decodeURIComponent(url.slice(prefixo.length).split('?')[0])
}
