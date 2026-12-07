import { createEffect, createSignal, onCleanup } from 'solid-js'

import { exifOrientation, needsRedraw, orientationMatrix } from './avatarOrientation.js'

// A profile picture, turned the right way up. Jellyfin 12 sends the file as it was uploaded, flag and all, at any size (one of the
// user's was 5.9 MB for a circle of 64 px), and the renderer decodes pictures with the flag ignored on every engine. So the picture
// is fetched once, drawn turned and cut to a small square, and that is what the screen shows. When anything fails the original is used.

const SIZE = 256
const HEAD_BYTES = 64 * 1024
// A picture that has not come out in this long is shown as it is, so one stuck on a slow set does not hold the others behind it.
const GIVE_UP_MS = 8000

const done = new Map()
const pending = new Map()
// A phone photo takes a big decode, so they come one at a time.
let line = Promise.resolve()

const load = (url) =>
  new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })

const render = async (url) => {
  const response = await fetch(url)
  if (!response.ok) return url
  const blob = await response.blob()
  const head = new Uint8Array(await new Response(blob.slice(0, HEAD_BYTES)).arrayBuffer())
  const orientation = exifOrientation(head)
  if (!needsRedraw(orientation, blob.type, blob.size)) return url

  const source = URL.createObjectURL(blob)
  try {
    const img = await load(source)
    const upright = orientationMatrix(orientation, img.naturalWidth, img.naturalHeight)
    const scale = SIZE / Math.min(upright.width, upright.height)
    const canvas = document.createElement('canvas')
    canvas.width = SIZE
    canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    ctx.setTransform(scale, 0, 0, scale, (SIZE - upright.width * scale) / 2, (SIZE - upright.height * scale) / 2)
    ctx.transform(...upright.matrix)
    ctx.drawImage(img, 0, 0)
    const small = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    return small ? URL.createObjectURL(small) : url
  } finally {
    URL.revokeObjectURL(source)
  }
}

export const uprightAvatar = (url) => {
  if (done.has(url)) return Promise.resolve(done.get(url))
  if (!pending.has(url)) {
    const job = line
      .then(() => Promise.race([render(url), new Promise((resolve) => setTimeout(() => resolve(url), GIVE_UP_MS))]))
      .catch(() => url)
      .then((result) => {
        done.set(url, result)
        pending.delete(url)
        return result
      })
    pending.set(url, job)
    line = job
  }
  return pending.get(url)
}

// The picture at [url()] the right way up, or '' while it is being made (the initial shows meanwhile).
export const useUprightAvatar = (url) => {
  const [shown, setShown] = createSignal('')
  createEffect(() => {
    const src = url()
    if (!src) return setShown('')
    if (done.has(src)) return setShown(done.get(src))
    setShown('')
    let live = true
    uprightAvatar(src).then((result) => live && setShown(result))
    onCleanup(() => {
      live = false
    })
  })
  return shown
}
