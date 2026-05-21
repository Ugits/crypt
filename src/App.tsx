import GameBoard from './components/GameBoard'
import './styles.css'

function App() {
  return (
    <div className="app-layout">
      <header className="header">
        <h1 className="title">sphinx</h1>
      </header>
      <main className="main-content" style={{backgroundColor: 'Black'}}>
       <GameBoard />
      </main>
    </div>
  )
}

export default App

