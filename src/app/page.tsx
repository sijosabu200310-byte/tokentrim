import WorkloadForm from "../components/WorkloadForm";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-16">
      <section className="animate-enter mb-10 max-w-3xl sm:mb-14" aria-labelledby="home-title">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-900">LLM spend, made legible</p>
        <h1 id="home-title" className="mt-4 max-w-2xl text-4xl font-semibold leading-[1.08] text-stone-950 sm:text-5xl">See your LLM spend. Find room to trim.</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-stone-600">Estimate monthly API costs and spot practical savings across your workload.</p>
      </section>

      <WorkloadForm />
    </main>
  );
}