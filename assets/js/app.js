// If you want to use Phoenix channels, run `mix help phx.gen.channel`
// to get started and then uncomment the line below.
// import "./user_socket.js"

// You can include dependencies in two ways.
//
// The simplest option is to put them in assets/vendor and
// import them using relative paths:
//
//     import "../vendor/some-package.js"
//
// Alternatively, you can `npm install some-package --prefix assets` and import
// them using a path starting with the package name:
//
//     import "some-package"
//
// If you have dependencies that try to import CSS, esbuild will generate a separate `app.css` file.
// To load it, simply add a second `<link>` to your `root.html.heex` file.

// Include phoenix_html to handle method=PUT/DELETE in forms and buttons.
import "phoenix_html"
// Establish Phoenix Socket and LiveView configuration.
import {Socket} from "phoenix"
import {LiveSocket} from "phoenix_live_view"
import {hooks as colocatedHooks} from "phoenix-colocated/flamingo"
import topbar from "../vendor/topbar"
import AvatarCustomizer from "./hooks/avatar_customizer"
import CountdownTimer from "./hooks/countdown_timer"
import TurnDrain from "./hooks/turn_drain"
import DrawingCanvas from "./hooks/drawing_canvas"
import FinalDrawingShowcase from "./hooks/final_drawing_showcase"
import RevealLock from "./hooks/reveal_lock"
import SharedDrawing from "./hooks/shared_drawing"
import SoundManager from "./hooks/sound_manager"
import ArenaTour from "./hooks/arena_tour"
import SpellArena from "./hooks/spell_arena"
import ArenaGame from "./arena/game"
import HorseGame from "./horse/game"
import {ArenaPreload} from "./arena/scene"
import SpriteScrubber from "./hooks/sprite_scrubber"
import MapEditor, {MapArtUpload} from "./hooks/map_editor"
import {SpellCards} from "./hooks/spell_cards"

const clampStoredSoundVolume = (value) => {
  const volume = Number.parseInt(value, 10)
  if (!Number.isFinite(volume)) return 100
  return Math.min(100, Math.max(0, volume))
}

const storedSoundVolume = localStorage.getItem("flamingo_sound_volume")
window.__soundVolume = storedSoundVolume === null
  ? (localStorage.getItem("flamingo_sound_muted") === "true" ? 0 : 100)
  : clampStoredSoundVolume(storedSoundVolume)
window.__soundMuted = window.__soundVolume === 0

const csrfToken = document.querySelector("meta[name='csrf-token']").getAttribute("content")
const liveSocket = new LiveSocket("/live", Socket, {
  longPollFallbackMs: 2500,
  params: {_csrf_token: csrfToken},
  hooks: {AvatarCustomizer, ...colocatedHooks, CountdownTimer, DrawingCanvas, FinalDrawingShowcase, RevealLock, SharedDrawing, TurnDrain, SoundManager, SpellArena, ArenaGame, HorseGame, ArenaPreload, SpellCards, ArenaTour, SpriteScrubber, MapEditor, MapArtUpload},
})

// Show progress bar on live navigation and form submits
topbar.config({barColors: {0: "#29d"}, shadowColor: "rgba(0, 0, 0, .3)"})
window.addEventListener("phx:page-loading-start", _info => topbar.show(300))
window.addEventListener("phx:page-loading-stop", _info => topbar.hide())

// connect if there are any LiveViews on the page
liveSocket.connect()

// expose liveSocket on window for web console debug logs and latency simulation:
// >> liveSocket.enableDebug()
// >> liveSocket.enableLatencySim(1000)  // enabled for duration of browser session
// >> liveSocket.disableLatencySim()
window.liveSocket = liveSocket

// The lines below enable quality of life phoenix_live_reload
// development features:
//
//     1. stream server logs to the browser console
//     2. click on elements to jump to their definitions in your code editor
//
if (process.env.NODE_ENV === "development") {
  window.addEventListener("phx:live_reload:attached", ({detail: reloader}) => {
    // Enable server log streaming to client.
    // Disable with reloader.disableServerLogs()
    reloader.enableServerLogs()

    // Open configured PLUG_EDITOR at file:line of the clicked element's HEEx component
    //
    //   * click with "c" key pressed to open at caller location
    //   * click with "d" key pressed to open at function component definition location
    let keyDown
    window.addEventListener("keydown", e => keyDown = e.key)
    window.addEventListener("keyup", _e => keyDown = null)
    window.addEventListener("click", e => {
      if(keyDown === "c"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtCaller(e.target)
      } else if(keyDown === "d"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtDef(e.target)
      }
    }, true)

    window.liveReloader = reloader
  })
}
