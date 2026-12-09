// A title's first details backdrop read into the browser's cache ahead, so its page has the picture as it opens.
// Only the bytes: nothing is decoded or uploaded here. One read at a time, and the latest list replaces the one waiting.
const read = new Set()
let queue = []
let busy = false

const next = () => {
  const url = queue.shift()
  busy = !!url
  if (!url) return
  fetch(url)
    .then((res) => res.blob().then(() => res.ok && read.add(url)))
    .catch(() => {})
    .then(next)
}

export const warmBytes = (urls) => {
  queue = urls.filter((url, i) => url && !read.has(url) && urls.indexOf(url) === i)
  if (!busy) next()
}
