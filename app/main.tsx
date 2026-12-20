import { createRoot } from 'react-dom/client'
import { Component, type ReactNode } from 'react'
import { ClubProvider, useClub } from './state'
import { Header, Footer } from './Layout'
import { Home, Library } from './Home'
import { DrawPage } from './Draw'
import { Editor } from './Editor'
import { Wallet, Guide } from './Pages'
import { Admin } from './Admin'
import { Dialogs } from './Dialogs'
import { Spinner, Problem, Empty, Icon } from './ui'
import { demoMode } from './demo'
import { X } from 'lucide-react'
class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="frame panel gated">
        <Empty
          heading="Не удалось показать страницу"
          body="Обновите данные клуба, чтобы продолжить."
          action={
            <button className="btn sun" onClick={() => location.reload()}>
              Перезагрузить
            </button>
          }
        />
      </div>
    )
  }
}
export function Content() {
  const c = useClub(),
    { page } = c.query
  if (c.loading && !(page === 'home' && !demoMode && !c.data.list))
    return (
      <div className="screen-loading">
        <Spinner text={demoMode ? 'Готовим демонстрацию…' : 'Загружаем…'} />
      </div>
    )
  if (c.offline)
    return (
      <div className="gated panel">
        <Empty
          heading="Не удалось обновить данные"
          body={c.offline}
          action={
            <div className="row">
              <button className="btn" onClick={() => c.go('home')}>
                На главную
              </button>
              <button className="btn sun" onClick={c.reload}>
                Повторить
              </button>
            </div>
          }
        />
      </div>
    )
  switch (page) {
    case 'home':
      return <Home />
    case 'mine':
    case 'entries':
      return <Library key={page} />
    case 'draw':
      return <DrawPage key={c.query.id} />
    case 'create':
      return <Editor />
    case 'guide':
      return <Guide />
    case 'wallet':
      return <Wallet />
    case 'admin':
      return <Admin />
  }
}
export function Application() {
  const c = useClub()
  return (
    <div className="site">
      <Header />
      <main className="frame">
        {!c.dialog && c.issue && (
          <div className="problem-wrap">
            <Problem text={c.issue} />
            <Icon label="Скрыть ошибку" onClick={() => c.setIssue('')}>
              <X />
            </Icon>
          </div>
        )}
        <Content />
      </main>
      <Footer />
      <Dialogs />
      {c.toast && (
        <aside className="toast" role="status">
          {c.toast}
        </aside>
      )}
    </div>
  )
}
export function App() {
  return (
    <Boundary>
      <ClubProvider>
        <Application />
      </ClubProvider>
    </Boundary>
  )
}
const root = typeof document !== 'undefined' && document.getElementById('root')
if (root) createRoot(root).render(<App />)
