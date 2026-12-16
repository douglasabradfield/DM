'use client'

import { useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import Cropper from 'react-easy-crop'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { BotaoRunico } from '@/components/ui/BotaoRunico'
import { CharacterAvatar } from '@/components/personagem/CharacterAvatar'
import { ImageLightbox } from '@/components/personagem/ImageLightbox'
import { ZoomIn } from 'lucide-react'
import {
  BUCKET_IMAGENS_PERSONAGEM, caminhoNoBucket, recortarParaWebp, redimensionarParaWebp,
  validarArquivoImagem, type AreaPixels,
} from '@/lib/imagem/processar'

type Campo = 'imagem_url' | 'portrait_url'

interface Props {
  personagemId: string
  nome: string
  imagemUrl: string | null
  portraitUrl: string | null
  /** false = só visualização (jogador em personagem alheio) */
  podeEditar: boolean
  onChange: (campos: Partial<Record<Campo, string | null>>) => void
}

// Upload de imagem do personagem (arte completa + retrato redondo).
// Persiste direto no banco/storage (não depende do botão "Salvar" da ficha) e
// apaga o arquivo anterior do bucket. A permissão é garantida pelas policies
// do bucket (dono do personagem ou DM da campanha).
export function CharacterImageUploader({ personagemId, nome, imagemUrl, portraitUrl, podeEditar, onChange }: Props) {
  const inputArteRef = useRef<HTMLInputElement>(null)
  const inputRetratoRef = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState<Campo | null>(null)
  const [link, setLink] = useState('')
  const [fonteRecorte, setFonteRecorte] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const fecharLightbox = useCallback(() => setLightbox(null), [])

  const supabase = createClient()

  async function enviarBlob(campo: Campo, blob: Blob, urlAntiga: string | null) {
    const prefixo = campo === 'imagem_url' ? 'art' : 'portrait'
    const caminho = `${personagemId}/${prefixo}-${Date.now()}.webp`
    const { error: erroUp } = await supabase.storage
      .from(BUCKET_IMAGENS_PERSONAGEM)
      .upload(caminho, blob, { contentType: 'image/webp', upsert: false })
    if (erroUp) throw new Error(erroUp.message)

    const { data } = supabase.storage.from(BUCKET_IMAGENS_PERSONAGEM).getPublicUrl(caminho)
    const { error: erroDb } = await supabase.from('personagens').update({ [campo]: data.publicUrl }).eq('id', personagemId)
    if (erroDb) {
      await supabase.storage.from(BUCKET_IMAGENS_PERSONAGEM).remove([caminho])
      throw new Error(erroDb.message)
    }
    onChange({ [campo]: data.publicUrl })
    await apagarAntigo(urlAntiga)
  }

  async function apagarAntigo(url: string | null) {
    const caminho = caminhoNoBucket(url)
    // só apaga arquivos do bucket e da pasta deste personagem; link externo = nada a apagar
    if (!caminho || !caminho.startsWith(`${personagemId}/`)) return
    const { error } = await supabase.storage.from(BUCKET_IMAGENS_PERSONAGEM).remove([caminho])
    if (error) console.error('Erro ao apagar imagem antiga:', error)
  }

  async function aoEscolherArte(arquivo: File | undefined) {
    if (!arquivo) return
    const erro = validarArquivoImagem(arquivo)
    if (erro) { toast.error(erro); return }
    setEnviando('imagem_url')
    try {
      const blob = await redimensionarParaWebp(arquivo, 1024, 0.85)
      await enviarBlob('imagem_url', blob, imagemUrl)
      toast.success('Imagem enviada!')
    } catch (e) {
      toast.error(`Erro ao enviar imagem: ${e instanceof Error ? e.message : 'tente novamente'}`)
    } finally {
      setEnviando(null)
    }
  }

  function aoEscolherRetrato(arquivo: File | undefined) {
    if (!arquivo) return
    const erro = validarArquivoImagem(arquivo)
    if (erro) { toast.error(erro); return }
    setFonteRecorte(URL.createObjectURL(arquivo))
  }

  async function usarArteComoBase() {
    if (!imagemUrl) return
    try {
      // fetch → blob evita canvas "tainted" por CORS; falha em links externos sem CORS
      const resp = await fetch(imagemUrl)
      if (!resp.ok) throw new Error()
      setFonteRecorte(URL.createObjectURL(await resp.blob()))
    } catch {
      toast.error('Não foi possível carregar a arte (link externo bloqueado). Envie o arquivo como retrato.')
    }
  }

  function fecharRecorte() {
    if (fonteRecorte) URL.revokeObjectURL(fonteRecorte)
    setFonteRecorte(null)
  }

  async function confirmarRecorte(area: AreaPixels) {
    if (!fonteRecorte) return
    setEnviando('portrait_url')
    try {
      const blob = await recortarParaWebp(fonteRecorte, area, 256, 0.85)
      await enviarBlob('portrait_url', blob, portraitUrl)
      toast.success('Retrato atualizado!')
      fecharRecorte()
    } catch (e) {
      toast.error(`Erro ao enviar retrato: ${e instanceof Error ? e.message : 'tente novamente'}`)
    } finally {
      setEnviando(null)
    }
  }

  async function aplicarLink() {
    const url = link.trim()
    if (!url) return
    if (!/^https?:\/\//i.test(url)) { toast.error('O link precisa começar com http:// ou https://'); return }
    setEnviando('imagem_url')
    try {
      const { error } = await supabase.from('personagens').update({ imagem_url: url }).eq('id', personagemId)
      if (error) throw new Error(error.message)
      onChange({ imagem_url: url })
      await apagarAntigo(imagemUrl)
      setLink('')
      toast.success('Link aplicado!')
    } catch (e) {
      toast.error(`Erro ao aplicar link: ${e instanceof Error ? e.message : 'tente novamente'}`)
    } finally {
      setEnviando(null)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {(portraitUrl || imagemUrl) ? (
          <button type="button" onClick={() => setLightbox(portraitUrl || imagemUrl)} aria-label="Ampliar retrato" className="rounded-full cursor-zoom-in">
            <CharacterAvatar nome={nome} retratoUrl={portraitUrl} artUrl={imagemUrl} tamanho={56} />
          </button>
        ) : (
          <CharacterAvatar nome={nome} tamanho={56} />
        )}
        <p className="text-[var(--text3)] text-xs font-crimson">
          Retrato redondo (mesa e batalha). Sem retrato, usa o topo da arte.
        </p>
      </div>

      {imagemUrl && (
        <button
          type="button"
          onClick={() => setLightbox(imagemUrl)}
          aria-label="Ampliar imagem"
          className="relative block w-full cursor-zoom-in rounded border border-[var(--border)] bg-[var(--bg3)] overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imagemUrl} alt={nome} className="w-full object-contain max-h-80 mx-auto" onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
          <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">
            <ZoomIn size={16} />
          </span>
        </button>
      )}

      {podeEditar && (
        <>
          <div className="flex flex-wrap gap-2">
            <BotaoRunico variante="secundario" tamanho="sm" carregando={enviando === 'imagem_url'} disabled={!!enviando} onClick={() => inputArteRef.current?.click()}>
              Enviar imagem
            </BotaoRunico>
            <BotaoRunico variante="secundario" tamanho="sm" carregando={enviando === 'portrait_url'} disabled={!!enviando} onClick={() => inputRetratoRef.current?.click()}>
              Enviar retrato
            </BotaoRunico>
            {imagemUrl && (
              <BotaoRunico variante="fantasma" tamanho="sm" disabled={!!enviando} onClick={usarArteComoBase}>
                Usar a arte como base
              </BotaoRunico>
            )}
          </div>
          <input ref={inputArteRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={e => { aoEscolherArte(e.target.files?.[0]); e.target.value = '' }} />
          <input ref={inputRetratoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
            onChange={e => { aoEscolherRetrato(e.target.files?.[0]); e.target.value = '' }} />

          <div>
            <label className="text-[var(--text3)] text-[9px] font-cinzel uppercase">ou colar link</label>
            <div className="flex gap-2 mt-1">
              <input type="url" value={link} onChange={e => setLink(e.target.value)} className="w-full input-dd text-sm" placeholder="https://..." />
              <BotaoRunico variante="fantasma" tamanho="sm" disabled={!link.trim() || !!enviando} onClick={aplicarLink}>Usar</BotaoRunico>
            </div>
          </div>
        </>
      )}

      {lightbox && <ImageLightbox src={lightbox} nome={nome} onFechar={fecharLightbox} />}

      {fonteRecorte && (
        <ModalRecorte
          src={fonteRecorte}
          salvando={enviando === 'portrait_url'}
          onCancelar={fecharRecorte}
          onConfirmar={confirmarRecorte}
        />
      )}
    </div>
  )
}

function ModalRecorte({ src, salvando, onCancelar, onConfirmar }: {
  src: string
  salvando: boolean
  onCancelar: () => void
  onConfirmar: (area: AreaPixels) => void
}) {
  const [posicao, setPosicao] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<AreaPixels | null>(null)
  const aoCompletar = useCallback((_: unknown, pixels: AreaPixels) => setArea(pixels), [])

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[var(--bg2)] border border-[var(--border)] rounded-lg p-4 w-full max-w-sm space-y-3">
        <h3 className="font-cinzel text-[var(--gold)] text-sm uppercase">Recortar retrato</h3>
        <div className="relative w-full h-72 bg-black rounded overflow-hidden">
          <Cropper
            image={src}
            crop={posicao}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setPosicao}
            onZoomChange={setZoom}
            onCropComplete={aoCompletar}
          />
        </div>
        <input type="range" min={1} max={3} step={0.05} value={zoom} onChange={e => setZoom(Number(e.target.value))} className="w-full" aria-label="Zoom" />
        <div className="flex justify-end gap-2">
          <BotaoRunico variante="fantasma" tamanho="sm" onClick={onCancelar} disabled={salvando}>Cancelar</BotaoRunico>
          <BotaoRunico variante="ouro" tamanho="sm" carregando={salvando} disabled={!area} onClick={() => area && onConfirmar(area)}>Salvar retrato</BotaoRunico>
        </div>
      </div>
    </div>,
    document.body,
  )
}
