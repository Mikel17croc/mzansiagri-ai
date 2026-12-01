import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-forest p-10 text-white lg:flex">
        <Link to="/"><Logo light /></Link>
        <div>
          <h2 className="font-display text-3xl font-extrabold leading-tight">Smart Farming.<br />Better Decisions.<br /><span className="text-gold">Stronger Farmers.</span></h2>
          <p className="mt-4 max-w-md text-forest-100">Livestock records, breeding, health and finances in one place, with an AI assistant that understands your farm.</p>
        </div>
        <p className="text-sm text-forest-100">Built for South African farmers</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-gray-600">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
