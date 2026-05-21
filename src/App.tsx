import GameBoard from './components/GameBoard'
import './styles.css'

function App() {
  return (
    <div className="app-layout">
      <header className="header" style={{border: "1px solid white"}}>
        <h1 className="title" style={{border: "1px solid black"}}>sphinx</h1>
      </header>
      <main className="main-content" style={{backgroundColor: 'Black', opacity: '0.3'}}>
       <GameBoard />
      </main>
    </div>
  )
}

export default App

