function App() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-neutral-950 px-6 text-center text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(168,85,247,0.25),transparent_60%)]" />

      <p className="relative mb-4 text-xs font-medium uppercase tracking-[0.3em] text-purple-400">
        Under construction
      </p>

      <h1 className="relative text-4xl font-semibold tracking-tight sm:text-6xl">
        Coming Soon
      </h1>

      <p className="relative mt-4 max-w-md text-balance text-neutral-400">
        We&apos;re building something new. Check back soon.
      </p>

      <div className="relative mt-10 h-px w-24 bg-gradient-to-r from-transparent via-neutral-600 to-transparent" />
    </main>
  )
}

export default App
