import { CharacterAvatar } from '@/components/personagem/CharacterAvatar'

// Wrapper de compatibilidade: a mesa continua usando <Avatar>, que agora
// prefere o retrato redondo (retratoUrl) e cai para a arte (imagemUrl).
export function Avatar({ nome, imagemUrl, retratoUrl, tamanho = 44 }: {
  nome: string; imagemUrl?: string | null; retratoUrl?: string | null; tamanho?: number
}) {
  return <CharacterAvatar nome={nome} artUrl={imagemUrl} retratoUrl={retratoUrl} tamanho={tamanho} />
}
