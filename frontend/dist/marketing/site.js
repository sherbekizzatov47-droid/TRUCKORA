(() => {
  const video = document.querySelector('.film video')
  const button = document.querySelector('.video-control')
  if (!video || !button) return
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let userPaused = false
  function sync() {
    button.textContent = video.paused ? button.dataset.play : button.dataset.pause
    button.setAttribute('aria-pressed', String(!video.paused))
  }
  video.addEventListener('play',sync)
  video.addEventListener('pause',sync)
  button.addEventListener('click',() => {
    if (video.paused) { userPaused = false; video.play().catch(sync) }
    else { userPaused = true; video.pause() }
  })
  function visibility() {
    if (motion.matches || document.hidden) video.pause()
    else if (!userPaused) video.play().catch(sync)
  }
  video.addEventListener('error',() => {button.hidden = true})
  motion.addEventListener('change',visibility)
  document.addEventListener('visibilitychange',visibility)
  button.hidden = false
  sync()
  visibility()
})()
