import { SignupWindow } from './components/SignupWindow'

function App() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-neutral-950 px-6 py-16 text-center text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(168,85,247,0.25),transparent_60%)]" />

      <h1 className="relative mb-12 text-5xl font-semibold tracking-[-0.02em] sm:text-6xl">
        Tracaura
      </h1>

      <div className="relative w-full">
        <SignupWindow />
      </div>
    </main>
  )
}

export default App
