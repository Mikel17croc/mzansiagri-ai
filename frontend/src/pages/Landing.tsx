import { Bot, CalendarHeart, HeartPulse, PiggyBank, Sprout, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

const features = [
  { icon: Sprout, title: "Livestock records", text: "Register every goat with breed, parentage, weight and a full history." },
  { icon: CalendarHeart, title: "Breeding calendar", text: "Record matings and see estimated kidding dates (about 150 days) with reminders." },
  { icon: HeartPulse, title: "Health tracking", text: "Vaccinations, deworming and vet visits, with follow-up reminders." },
  { icon: PiggyBank, title: "Farm finances", text: "Track income and expenses in rand and see your real profit." },
  { icon: Bot, title: "AI farming assistant", text: "Ask questions about your own farm data in plain language." },
  { icon: TrendingUp, title: "Clear analytics", text: "Dashboards built from your records, never made-up numbers." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4 sm:p-6">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Account">
          <Button asChild variant="ghost"><Link to="/login">Log in</Link></Button>
          <Button asChild><Link to="/register">Get started free</Link></Button>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-16">
        <p className="mb-4 inline-block rounded-full bg-gold-100 px-4 py-1 text-sm font-semibold text-gold-600">Made for South African goat farmers</p>
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-tight text-forest sm:text-6xl">Smart Farming. Better Decisions. <span className="text-field">Stronger Farmers.</span></h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-600">Replace paper notebooks and scattered spreadsheets with one simple platform for your livestock, breeding, health and finances.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild variant="gold" className="px-8"><Link to="/register">Create your free account</Link></Button>
          <Button asChild variant="outline" className="px-8"><Link to="/login">I already have an account</Link></Button>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold">Everything you need to run a better farm</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl border border-gray-200 p-6">
                <div className="mb-4 inline-flex rounded-lg bg-forest-50 p-3"><Icon className="h-6 w-6 text-forest" aria-hidden /></div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm text-gray-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl bg-forest p-8 text-center text-white sm:p-12">
          <h2 className="text-3xl font-extrabold">Start free today</h2>
          <p className="mx-auto mt-3 max-w-xl text-forest-100">Set up your farm and add your first animal in minutes.</p>
          <Button asChild variant="gold" className="mt-6 px-8"><Link to="/register">Get started</Link></Button>
        </div>
      </section>
      <footer className="border-t border-gray-200 py-6 text-center text-sm text-gray-500">© {new Date().getFullYear()} MzansiAgri AI. AI guidance is general information, not veterinary advice.</footer>
    </div>
  );
}
