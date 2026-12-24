// The sleeping pose uses the existing room and camera. Prevent walking an
// invisible actor out of bed while keeping the HUD, focus and bed usable.
addEventListener('keydown',event=>{
  if(/^(Arrow(Up|Down|Left|Right)|[wasde])$/i.test(event.key)&&
      document.querySelector('#placed [aria-label="Resting hero"]')){
    event.preventDefault()
    event.stopImmediatePropagation()
  }
},true)
