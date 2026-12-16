'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface Props {
  src: string
  nome: string
  onFechar: () => void
}

// Visualização em tela cheia de uma imagem (sem cortar). Fecha ao clicar
// fora, no X ou com ESC; trava o scroll do body enquanto aberto.
export function ImageLightbox({ src, nome, onFechar }: Props) {
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) { if (e.key === 'Escape') onFechar() }
    document.addEventListener('keydown', aoTeclar)
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.body.style.overflow = overflowAnterior
    }
  }, [onFechar])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Imagem de ${nome}`}
      className="fixed inset-0 z-[110] bg-black/85 flex flex-col items-center justify-center gap-3 p-3 cursor-zoom-out"
      // não deixa o clique vazar para cartões/links ancestrais na árvore React
      onClick={e => { e.preventDefault(); e.stopPropagation(); onFechar() }}
    >
      <button
        type="button"
        onClick={e => { e.preventDefault(); e.stopPropagation(); onFechar() }}
        aria-label="Fechar"
        className="absolute top-3 right-3 w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center hover:bg-[var(--surface2)]"
      >
        <X size={24} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={nome}
        className="object-contain max-w-[96vw] max-h-[92vh] rounded cursor-default"
        style={{ maxHeight: 'calc(92vh - 2.5rem)' }}
        onClick={e => e.stopPropagation()}
      />
      <p className="font-cinzel text-[var(--gold)] text-sm text-center">{nome}</p>
    </div>,
    document.body,
  )
}
