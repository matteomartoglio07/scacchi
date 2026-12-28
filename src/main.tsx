import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/bricolage-grotesque/index.css'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'
import './style.css'
import { render } from 'preact'
import { App } from './ui/App'

render(<App />, document.getElementById('app')!)
