import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { demoMode, demoPhoto, getDemoPhoto } from './demo'
import { headers, decode } from './model'
async function compress(file: File) {
  if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error('Выберите JPG, WebP или PNG до 12 МБ.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    try {
      await image.decode()
    } catch {
      throw Error('Не удалось открыть фото. Попробуйте другое.')
    }
    const { naturalHeight: h, naturalWidth: w } = image
    if (Math.min(w, h) < 50 || w * h > 45000000)
      throw Error('Выберите фото от 50 пикселей по короткой стороне и до 45 мегапикселей.')
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1440 / Math.max(w, h))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    const context = canvas.getContext('2d')
    if (!context || Math.min(canvas.width, canvas.height) < 16) throw Error('Не удалось подготовить фото.')
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const q of [0.89, 0.78, 0.62, 0.48]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q))
      if (blob && blob.size <= 1024 * 1024) return blob
    }
    throw Error('Выберите фото меньшего размера.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
export async function upload(file: File) {
  const image = await compress(file)
  if (demoMode) return demoPhoto(image)
  const response = await fetch('/photo', {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'image/jpeg' },
    body: image,
    signal: AbortSignal.timeout(30000),
  })
  return (await decode<{ id: string }>(response)).id
}
export function Photo({ id, title = '', draw = '' }: { id: string; title?: string; draw?: string }) {
  const [url, set] = useState(''),
    [fail, setFail] = useState(false)
  useEffect(() => {
    set('')
    setFail(false)
    const controller = new AbortController()
    let address = ''
    async function fetchPhoto() {
      const blob = demoMode
        ? await getDemoPhoto(id)
        : await fetch('/media/' + id + (draw ? '?draw=' + encodeURIComponent(draw) : ''), {
            headers: headers(),
            signal: controller.signal,
          }).then((response) => (response.ok ? response.blob() : undefined))
      if (controller.signal.aborted) return
      if (!blob) {
        setFail(true)
        return
      }
      address = URL.createObjectURL(blob)
      set(address)
    }
    fetchPhoto().catch(() => {
      if (!controller.signal.aborted) setFail(true)
    })
    return () => {
      controller.abort()
      if (address) URL.revokeObjectURL(address)
    }
  }, [id, draw])
  if (fail)
    return (
      <span className="row no-photo">
        <ImageOff />
        Фото недоступно
      </span>
    )
  return url ? (
    <img className="prize-photo" src={url} alt={title} onError={() => setFail(true)} />
  ) : (
    <span className="photo-loader" aria-label="Загружаем фото" />
  )
}
