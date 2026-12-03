(() => {
  const strings = {uz:['Internetga ulanish uzildi','Ilovani o‘rnatish','Yangilanishni qo‘llash'],ru:['Нет подключения к интернету','Установить приложение','Применить обновление'],en:['You are offline','Install app','Apply update']}
  const t = strings[document.documentElement.lang] || strings.uz
  const container = document.createElement('div')
  container.className = 'truckora-system'
  const status = document.createElement('p')
  status.setAttribute('role','status')
  status.textContent = t[0]
  function updateNetwork(){status.hidden = navigator.onLine}
  window.addEventListener('online',updateNetwork)
  window.addEventListener('offline',updateNetwork)
  updateNetwork()
  container.append(status)
  document.body.append(container)
  function action(label,click){
    const button = document.createElement('button')
    button.textContent = label
    button.type = 'button'
    button.addEventListener('click',click)
    container.append(button)
    return button
  }
  let install, installer
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault()
    install = event
    if(installer) return
    installer = action(t[1],async()=>{
      const current = install
      install = undefined
      installer.remove()
      installer = undefined
      if(current) {await current.prompt();await current.userChoice}
    })
  })
  window.addEventListener('appinstalled',()=>{install=undefined;installer?.remove();installer=undefined})
  if(!('serviceWorker' in navigator) || !window.isSecureContext) return
  let requestedUpdate = false
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(requestedUpdate) location.reload()})
  navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(registration=>{
    let update
    function show(){
      if(!registration.waiting || !navigator.serviceWorker.controller || update) return
      update = action(t[2],()=>{
        if(!registration.waiting) {update.remove();update=undefined;return}
        requestedUpdate = true
        registration.waiting.postMessage('activate-update')
      })
    }
    show()
    registration.addEventListener('updatefound',()=>{
      const pending = registration.installing
      pending?.addEventListener('statechange',show)
    })
  }).catch(()=>{}) // Browser privacy settings can disallow service workers; online dispatch still works.
})()
