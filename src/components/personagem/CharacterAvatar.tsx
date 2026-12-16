// Avatar circular do personagem. Prioridade: retrato → arte completa
// (cover, ancorada no topo) → iniciais do nome.
export function CharacterAvatar({
  nome, retratoUrl, artUrl, tamanho = 44,
}: { nome: string; retratoUrl?: string | null; artUrl?: string | null; tamanho?: number }) {
  const src = retratoUrl || artUrl
  const usandoArte = !retratoUrl && !!artUrl
  return (
    <div
      className="rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 relative"
      style={{ width: tamanho, height: tamanho, backgroundColor: 'var(--surface2)' }}
    >
      <span
        className="text-[var(--text2)] font-cinzel font-bold absolute inset-0 flex items-center justify-center"
        style={{ fontSize: tamanho * 0.4 }}
      >
        {nome.charAt(0).toUpperCase()}
      </span>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={nome}
          className="w-full h-full object-cover relative"
          style={{ objectPosition: usandoArte ? 'top' : 'center' }}
          onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
        />
      )}
    </div>
  )
}
