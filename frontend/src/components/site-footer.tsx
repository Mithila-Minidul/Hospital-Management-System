import { cacheLife } from "next/cache";

async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const year = await getCurrentYear();

  return (
    <footer id="contact" className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
        <div>
          <p className="text-lg font-semibold text-white">MediCore HMS</p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-slate-400">
            Hospital management system for appointments, medical records,
            laboratory, pharmacy and billing.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Contact</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-400">
            <li>123 Health Avenue, Colombo</li>
            <li>+94 11 234 5678</li>
            <li>support@medicore.test</li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-white">Emergency</p>
          <p className="mt-3 text-2xl font-bold text-teal-400">+94 11 999 0000</p>
          <p className="mt-1 text-sm text-slate-400">Open 24 hours, 7 days a week</p>
        </div>
      </div>

      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-500">
        © {year} MediCore Hospital. All rights reserved.
      </div>
    </footer>
  );
}