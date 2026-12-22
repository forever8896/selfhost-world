import { ALL_MODELS } from './data/models';

export default function App() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <h1 className="font-serif text-4xl font-semibold">OpenWeights Wiki</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Scaffold ready — {ALL_MODELS.length} models loaded.
      </p>
    </main>
  );
}
